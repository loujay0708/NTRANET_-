import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityHeartbeat } from "@/components/activity-heartbeat";
import { BrandMark } from "@/components/brand-mark";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { getCurrentArchiveEntryTarget } from "@/lib/archive-entry-target";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import {
  getRuntimeHints,
  getSystemStatuses,
  type IntegrationStatus,
} from "@/lib/system-status";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";
import { probeConfidentialDocumentSource } from "@/server/vault";

const stateCopy = {
  ready: {
    label: "정상",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  partial: {
    label: "부분",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  missing: {
    label: "없음",
    className: "border-rose-200 bg-rose-50 text-rose-800",
  },
} satisfies Record<IntegrationStatus["state"], { label: string; className: string }>;

const impactCopy = {
  critical: {
    label: "필수",
    className: "border-zinc-950 bg-zinc-950 text-white",
  },
  recommended: {
    label: "권장",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  optional: {
    label: "선택",
    className: "border-zinc-200 bg-zinc-50 text-zinc-600",
  },
} satisfies Record<IntegrationStatus["impact"], { label: string; className: string }>;

function statusCount(
  statuses: IntegrationStatus[],
  state: IntegrationStatus["state"],
) {
  return statuses.filter((item) => item.state === state).length;
}

export default async function AdminSystemPage() {
  const user = await getSession();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    redirect("/login");
  }

  const context = await getRequestAuditContext();
  const statuses = getSystemStatuses();
  const runtime = getRuntimeHints();
  const archiveEntry = getCurrentArchiveEntryTarget();
  const archiveProbe = await probeConfidentialDocumentSource()
    .then((metadata) => ({ ok: true as const, metadata }))
    .catch((error: unknown) => ({
      ok: false as const,
      error: error instanceof Error ? error.message : "unknown archive probe error",
    }));

  await recordArchiveAuditEvent({
    eventType: "admin.system.view",
    actor: user,
    context,
    metadata: {
      page: "/admin/system",
      archiveSourceProbe: archiveProbe.ok
        ? {
            source: archiveProbe.metadata.source,
            contentBytes: archiveProbe.metadata.contentBytes,
          }
        : { error: archiveProbe.error },
      archiveEntryTarget: {
        targetId: archiveEntry.target.id,
        dateKey: archiveEntry.rotation.dateKey,
      },
    },
  });

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] px-4 py-6 text-zinc-950 md:px-8 2xl:px-10">
      <ActivityHeartbeat page="/admin/system" />
      <header className="mx-auto mb-6 flex w-full max-w-[1920px] items-center justify-between gap-4">
        <BrandMark compact />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {[
            ["대표 콘솔", "/admin/representative"],
            ["아카이브", "/archive?from=admin"],
            ["감사 기록", "/admin/archive-audit"],
            ["접근 권한", "/admin/access"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="brand-display border border-zinc-300 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              {label}
            </Link>
          ))}
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1920px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
        <div className="border-b border-zinc-200 p-5 md:p-6">
          <div className="brand-gradient mb-5 h-1.5 w-20" />
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Admin System Status
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-normal">
            연동 상태 점검
          </h1>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-zinc-600">
            Google 로그인, 아카이브 원문 import, Claude 편집, 운영 저장소,
            이메일, Cron 상태를 대표 관리자만 확인합니다. secret 값은 표시하지 않고
            env 이름, 준비 상태, 원문 로더의 실제 probe 결과만 보여줍니다.
          </p>
        </div>

        <div className="grid gap-4 border-b border-zinc-200 p-5 md:grid-cols-4">
          {[
            ["정상", statusCount(statuses, "ready")],
            ["부분", statusCount(statuses, "partial")],
            ["미설정", statusCount(statuses, "missing")],
            ["배포 환경", runtime.vercelEnv],
          ].map(([label, value]) => (
            <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-4">
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
                {label}
              </div>
              <div className="mt-3 text-3xl font-black">{value}</div>
            </div>
          ))}
        </div>

        <section className="grid gap-4 border-b border-zinc-200 p-5 xl:grid-cols-2">
          {statuses.map((item) => {
            const tone = stateCopy[item.state];
            const impact = impactCopy[item.impact];

            return (
              <article key={item.id} className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="brand-display text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                      {item.id}
                    </div>
                    <h2 className="mt-2 text-2xl font-black">{item.title}</h2>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <span
                      className={`border px-3 py-2 text-xs font-black uppercase tracking-[0.14em] ${impact.className}`}
                    >
                      {impact.label}
                    </span>
                    <span
                      className={`border px-3 py-2 text-xs font-black uppercase tracking-[0.14em] ${tone.className}`}
                    >
                      {tone.label}
                    </span>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-6 text-zinc-600">
                  {item.summary}
                </p>

                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <div className="border border-zinc-100 bg-zinc-50 p-3">
                    <div className="mb-2 text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                      Present
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.present.length ? (
                        item.present.map((key) => (
                          <span
                            key={key}
                            className="border border-emerald-100 bg-white px-2 py-1 font-mono text-[11px] font-bold text-emerald-700"
                          >
                            {key}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-400">none</span>
                      )}
                    </div>
                  </div>
                  <div className="border border-zinc-100 bg-zinc-50 p-3">
                    <div className="mb-2 text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                      Missing
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.missing.length ? (
                        item.missing.map((key) => (
                          <span
                            key={key}
                            className="border border-rose-100 bg-white px-2 py-1 font-mono text-[11px] font-bold text-rose-700"
                          >
                            {key}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-400">none</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border border-zinc-200 bg-[#fbfcfe] p-3 text-sm leading-6 text-zinc-600">
                  <b className="text-zinc-950">다음 작업:</b> {item.nextAction}
                </div>
              </article>
            );
          })}
        </section>

        <section className="border-b border-zinc-200 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-black">Archive source probe</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500">
                이 값은 env 추정이 아니라 서버가 원문을 실제로 한 번 읽은 결과입니다.
                문서 본문은 표시하지 않고 로드 경로와 크기만 남깁니다.
              </p>
            </div>
            <Link
              href="/api/archive/source-probe"
              className="brand-display inline-flex h-10 items-center justify-center border border-zinc-300 bg-white px-3 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              Open probe API
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(archiveProbe.ok
              ? [
                  ["ACTUAL_SOURCE", archiveProbe.metadata.source],
                  ["CONTENT_BYTES", archiveProbe.metadata.contentBytes.toLocaleString()],
                  ["LOADED_AT", archiveProbe.metadata.loadedAt],
                  [
                    "SOURCE_ID",
                    archiveProbe.metadata.documentId ??
                      archiveProbe.metadata.vaultSourceDocumentId ??
                      "none",
                  ],
                ]
              : [
                  ["ACTUAL_SOURCE", "unavailable"],
                  ["PROBE_ERROR", archiveProbe.error],
                ]
            ).map(([label, value]) => (
              <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-3">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  {label}
                </div>
                <div className="mt-2 break-all font-mono text-xs font-bold">
                  {value}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-b border-zinc-200 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-black">Archive entry target</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500">
                숨겨진 아카이브 진입 요소는 KST 날짜 기준으로 회전합니다.
                현재 target은 대표 계정에서만 확인할 수 있습니다.
              </p>
            </div>
            <Link
              href="/api/archive/entry-target"
              className="brand-display inline-flex h-10 items-center justify-center border border-zinc-300 bg-white px-3 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              Open target API
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              ["TARGET_ID", archiveEntry.target.id],
              ["TARGET_LABEL", archiveEntry.target.label],
              ["CLICK_COUNT", String(archiveEntry.target.clickCount)],
              ["NEXT_ROTATION", archiveEntry.rotation.nextRotationAt],
            ].map(([label, value]) => (
              <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-3">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  {label}
                </div>
                <div className="mt-2 break-all font-mono text-xs font-bold">
                  {value}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 border border-zinc-100 bg-zinc-50 p-3 text-sm leading-6 text-zinc-600">
            {archiveEntry.target.description}
          </div>
        </section>

        <section className="p-5">
          <h2 className="text-xl font-black">Runtime hints</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              ["NTRANET_PUBLIC_URL", runtime.publicUrl],
              ["GOOGLE_REDIRECT_URI", runtime.googleRedirectUri],
              ["ARCHIVE_SOURCE_MODE", runtime.archiveSourceMode],
              ["ARCHIVE_SOURCE_NOTE", runtime.archiveSourceSummary],
              ["NODE_ENV", runtime.nodeEnv],
              ["VERCEL_ENV", runtime.vercelEnv],
              ["LOCAL_LLM_URL", runtime.localLlmUrl],
              ["COMFYUI_API_URL", runtime.comfyUrl],
            ].map(([label, value]) => (
              <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-3">
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  {label}
                </div>
                <div className="mt-2 break-all font-mono text-xs font-bold">
                  {value}
                </div>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
