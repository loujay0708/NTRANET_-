import Link from "next/link";
import { redirect } from "next/navigation";
import { AuditLocationMap } from "@/components/audit-location-map";
import { BrandMark } from "@/components/brand-mark";
import { canInspectArchiveAudit } from "@/lib/admin-policy";
import {
  listArchiveAuditEvents,
  listArchiveRevisions,
  recordArchiveAuditEvent,
} from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";
import { revertRevisionFromAuditAction } from "./actions";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

function locationSummary(item: {
  locationLabel: string;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
}) {
  const coord =
    item.latitude && item.longitude ? ` (${item.latitude}, ${item.longitude})` : "";
  const timezone = item.timezone ? ` · ${item.timezone}` : "";

  return `${item.locationLabel}${coord}${timezone}`;
}

export default async function ArchiveAuditPage() {
  const user = await getSession();

  if (!(await canInspectArchiveAudit(user))) {
    redirect("/login");
  }

  await recordArchiveAuditEvent({
    eventType: "archive.audit.view",
    actor: user,
    context: await getRequestAuditContext(),
    metadata: { page: "/admin/archive-audit" },
  });

  const [events, revisions] = await Promise.all([
    listArchiveAuditEvents(250),
    listArchiveRevisions(250),
  ]);
  const locationPoints = events.map((event) => ({
    id: event.id,
    name: event.actorName ?? "Unknown",
    email: event.actorEmail ?? "no session",
    eventType: event.eventType,
    ipAddress: event.ipAddress,
    locationLabel: locationSummary(event),
    latitude: event.latitude,
    longitude: event.longitude,
    createdAt: event.createdAt,
  }));

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] px-4 py-6 text-zinc-950 md:px-8 2xl:px-10">
      <header className="mx-auto mb-6 flex w-full max-w-[1920px] items-center justify-between gap-4">
        <BrandMark compact />
        <div className="flex items-center gap-2">
          <Link
            href="/archive?from=admin"
            className="brand-display border border-zinc-300 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            Archive
          </Link>
          <Link
            href="/admin/representative"
            className="brand-display border border-zinc-300 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            Console
          </Link>
        </div>
      </header>

      <AuditLocationMap points={locationPoints} />

      <section className="mx-auto w-full max-w-[1920px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
        <div className="border-b border-zinc-200 p-5 md:p-6">
          <div className="brand-gradient mb-5 h-1.5 w-20" />
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Representative Audit Console
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-normal">
            아카이브 접근 및 수정 감사
          </h1>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-zinc-600">
            김안석 대표 관리자 전용 화면입니다. 접근자 이름, 이메일, IP, 위치
            헤더, 문서 버전, 복원 기록을 함께 확인합니다. 접속자 위치 지도는 이 화면 상단의
            “지도 열기” 버튼으로 확인합니다.
          </p>
        </div>

        <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black">접근 이벤트</h2>
              <span className="text-xs text-zinc-500">{events.length} rows</span>
            </div>
            <div className="max-h-[720px] overflow-auto border border-zinc-200 thin-scrollbar">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                    <th className="px-3 py-3">시간</th>
                    <th className="px-3 py-3">이벤트</th>
                    <th className="px-3 py-3">접근자</th>
                    <th className="px-3 py-3">IP</th>
                    <th className="px-3 py-3">위치</th>
                    <th className="px-3 py-3">문서</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-b border-zinc-100">
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-500">
                        {formatDate(event.createdAt)}
                      </td>
                      <td className="px-3 py-3 font-semibold">{event.eventType}</td>
                      <td className="px-3 py-3">
                        <div className="font-bold">
                          {event.actorName ?? "Anonymous"}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {event.actorEmail ?? "no session"}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">
                        {event.ipAddress}
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600">
                        {locationSummary(event)}
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-500">
                        {event.documentId ?? "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black">문서 버전 기록</h2>
              <span className="text-xs text-zinc-500">
                {revisions.length} rows
              </span>
            </div>
            <div className="max-h-[720px] overflow-auto border border-zinc-200 thin-scrollbar">
              <table className="w-full min-w-[1100px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                    <th className="px-3 py-3">버전</th>
                    <th className="px-3 py-3">문서</th>
                    <th className="px-3 py-3">작성자</th>
                    <th className="px-3 py-3">IP / 위치</th>
                    <th className="px-3 py-3">시간</th>
                    <th className="px-3 py-3">복원</th>
                  </tr>
                </thead>
                <tbody>
                  {revisions.map((revision) => (
                    <tr key={revision.id} className="border-b border-zinc-100">
                      <td className="px-3 py-3">
                        <div className="font-mono font-black">
                          v{revision.version}
                        </div>
                        <div className="text-xs uppercase text-zinc-500">
                          {revision.action}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="max-w-72 truncate font-bold">
                          {revision.title}
                        </div>
                        <div className="font-mono text-xs text-zinc-500">
                          {revision.documentId}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold">
                          {revision.actorName ?? "Unknown"}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {revision.actorEmail ?? "-"}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono text-xs">
                          {revision.ipAddress}
                        </div>
                        <div className="mt-1 text-xs text-zinc-500">
                          {locationSummary(revision)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-500">
                        {formatDate(revision.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <form action={revertRevisionFromAuditAction}>
                          <input
                            type="hidden"
                            name="documentId"
                            value={revision.documentId}
                          />
                          <input
                            type="hidden"
                            name="revisionId"
                            value={revision.id}
                          />
                          <button
                            type="submit"
                            className="brand-display h-9 bg-zinc-950 px-3 text-[10px] font-black uppercase tracking-[0.14em] text-white transition hover:bg-zinc-800"
                          >
                            Restore
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
