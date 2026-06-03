import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityHeartbeat } from "@/components/activity-heartbeat";
import { BrandMark } from "@/components/brand-mark";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { recordSessionActivity } from "@/lib/activity-store";
import {
  listArchiveAccessRequests,
  listArchiveAuditEvents,
  recordArchiveAuditEvent,
} from "@/lib/archive-store";
import { listSessionActivity } from "@/lib/activity-store";
import { getRepresentativeAuthority } from "@/lib/representative-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";
import {
  decideArchiveAccessRequestAction,
  transferRepresentativeAuthorityAction,
} from "./actions";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

function minutesAgo(value: string) {
  return Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60_000));
}

function activityState(value: string) {
  const minutes = minutesAgo(value);

  if (minutes <= 2) {
    return { label: "active", className: "bg-emerald-100 text-emerald-700" };
  }

  if (minutes <= 15) {
    return { label: "idle", className: "bg-amber-100 text-amber-700" };
  }

  return { label: "offline", className: "bg-zinc-100 text-zinc-500" };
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

const transferMessages: Record<string, { title: string; body: string }> = {
  "invalid-confirmation": {
    title: "이전 확인 문구가 맞지 않습니다.",
    body: "대표 권한 이전은 Confirm 칸에 TRANSFER를 정확히 입력해야 실행됩니다.",
  },
  "missing-account": {
    title: "이전 대상 계정을 찾을 수 없습니다.",
    body: "새 대표 이메일은 먼저 회원가입 또는 운영 계정 등록을 통해 로그인 가능한 계정이어야 합니다.",
  },
};

export default async function RepresentativeConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ transfer?: string }>;
}) {
  const user = await getSession();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    redirect("/login");
  }

  const context = await getRequestAuditContext();
  await Promise.all([
    recordSessionActivity(user, context, "/admin/representative"),
    recordArchiveAuditEvent({
      eventType: "representative.console.view",
      actor: user,
      context,
      metadata: { page: "/admin/representative" },
    }),
  ]);

  const [authority, requests, activities, events] = await Promise.all([
    getRepresentativeAuthority(),
    listArchiveAccessRequests(200),
    listSessionActivity(200),
    listArchiveAuditEvents(80),
  ]);
  const pendingRequests = requests.filter((request) => request.status === "pending");
  const recentDecisions = requests.filter((request) => request.status !== "pending");
  const params = await searchParams;
  const transferMessage = params.transfer
    ? transferMessages[params.transfer]
    : null;
  const activeCount = activities.filter(
    (activity) => activityState(activity.lastSeenAt).label === "active",
  ).length;

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] px-4 py-6 text-zinc-950 md:px-8 2xl:px-10">
      <ActivityHeartbeat page="/admin/representative" />
      <header className="mx-auto mb-6 flex w-full max-w-[1920px] items-center justify-between gap-4">
        <BrandMark compact />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {[
            ["Intranet", "/"],
            ["Archive", "/archive"],
            ["Audit", "/admin/archive-audit"],
            ["Access", "/admin/access"],
            ["System", "/admin/system"],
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
            Representative Control Plane
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-normal">
            대표 운영 콘솔
          </h1>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-zinc-600">
            {authority.name} 대표 계정은 일반 인트라넷 사용과 별개로 모든 아카이브 문서,
            승인 요청, 접근자 활성 상태, 감사 기록을 확인할 수 있습니다.
          </p>
        </div>

        <div className="grid gap-4 border-b border-zinc-200 p-5 md:grid-cols-4">
          {[
            ["대기 승인", pendingRequests.length],
            ["활성 사용자", activeCount],
            ["기록된 세션", activities.length],
            ["최근 이벤트", events.length],
          ].map(([label, value]) => (
            <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-4">
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
                {label}
              </div>
              <div className="mt-3 text-3xl font-black">{value}</div>
            </div>
          ))}
        </div>

        <section className="grid gap-5 border-b border-zinc-200 p-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="border border-zinc-200 bg-[#fbfcfe] p-5">
            <p className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
              Representative authority
            </p>
            <h2 className="mt-3 text-2xl font-black">현재 대표 권한</h2>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4 border-b border-zinc-100 pb-3">
                <span className="font-semibold text-zinc-500">대표 이름</span>
                <span className="font-black">{authority.name}</span>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-zinc-100 pb-3">
                <span className="font-semibold text-zinc-500">대표 이메일</span>
                <span className="font-mono text-xs font-black">
                  {authority.email ?? "name fallback"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-zinc-500">마지막 이전</span>
                <span className="text-xs text-zinc-500">
                  {formatDate(authority.updatedAt)}
                </span>
              </div>
            </div>
          </div>

          <form
            action={transferRepresentativeAuthorityAction}
            className="border border-zinc-200 bg-white p-5"
          >
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
              <div>
                <p className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
                  Succession
                </p>
                <h2 className="mt-3 text-2xl font-black">대표 권한 이전</h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
                  새 대표의 계정은 다음 로그인부터 전체 문서, 감사, 승인 콘솔에
                  접근합니다. 이전 대상 이메일은 먼저 로그인 가능한 계정이어야 하며,
                  이전 실행 후 현재 세션은 로그인 화면으로 이동합니다.
                </p>
              </div>
              <span className="shrink-0 bg-amber-50 px-3 py-2 text-xs font-black uppercase tracking-[0.16em] text-amber-700">
                irreversible
              </span>
            </div>
            {transferMessage ? (
              <div className="mt-5 border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
                <div className="font-black">{transferMessage.title}</div>
                <div className="mt-1">{transferMessage.body}</div>
              </div>
            ) : null}
            <div className="mt-5 grid gap-3 md:grid-cols-[minmax(180px,0.7fr)_minmax(220px,1fr)_minmax(140px,0.5fr)]">
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  Name
                </span>
                <input
                  name="name"
                  required
                  className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                  placeholder="새 대표 이름"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  Email
                </span>
                <input
                  name="email"
                  type="email"
                  required
                  className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                  placeholder="new-representative@example.com"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                  Confirm
                </span>
                <input
                  name="confirm"
                  required
                  className="h-11 w-full border border-zinc-300 px-3 text-sm font-black outline-none focus:border-zinc-950"
                  placeholder="TRANSFER"
                />
              </label>
            </div>
            <button
              type="submit"
              className="brand-display mt-4 h-11 bg-zinc-950 px-5 text-[10px] font-black uppercase tracking-[0.16em] text-white transition hover:bg-zinc-800"
            >
              Transfer Representative Authority
            </button>
          </form>
        </section>

        <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black">고등급 문서 승인 요청</h2>
              <span className="text-xs text-zinc-500">
                A6 이상은 대표 승인 후 표시
              </span>
            </div>
            <div className="space-y-3">
              {pendingRequests.length ? (
                pendingRequests.map((request) => (
                  <article
                    key={request.id}
                    className="border border-zinc-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="brand-display text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
                          A{request.archiveLevel} approval
                        </div>
                        <h3 className="mt-2 text-lg font-black">
                          {request.title}
                        </h3>
                        <div className="mt-2 text-sm text-zinc-500">
                          {request.requesterName} · {request.requesterEmail}
                        </div>
                      </div>
                      <div className="text-right text-xs text-zinc-500">
                        <div>{formatDate(request.createdAt)}</div>
                        <div className="mt-1 font-mono">{request.ipAddress}</div>
                      </div>
                    </div>
                    <div className="mt-3 text-xs leading-5 text-zinc-500">
                      {locationSummary(request)}
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {[
                        ["approved", "Approve"],
                        ["denied", "Deny"],
                      ].map(([decision, label]) => (
                        <form
                          key={decision}
                          action={decideArchiveAccessRequestAction}
                        >
                          <input
                            type="hidden"
                            name="requestId"
                            value={request.id}
                          />
                          <input
                            type="hidden"
                            name="decision"
                            value={decision}
                          />
                          <button
                            type="submit"
                            className={`brand-display h-10 w-full text-[10px] font-black uppercase tracking-[0.16em] transition ${
                              decision === "approved"
                                ? "bg-zinc-950 text-white hover:bg-zinc-800"
                                : "border border-zinc-300 bg-white text-zinc-600 hover:border-zinc-950 hover:text-zinc-950"
                            }`}
                          >
                            {label}
                          </button>
                        </form>
                      ))}
                    </div>
                  </article>
                ))
              ) : (
                <div className="border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500">
                  현재 대표 승인을 기다리는 고등급 문서 요청이 없습니다.
                </div>
              )}
            </div>
          </section>

          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-black">실시간 활성 상태</h2>
              <span className="text-xs text-zinc-500">25초 heartbeat</span>
            </div>
            <div className="max-h-[640px] overflow-auto border border-zinc-200 thin-scrollbar">
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                    <th className="px-3 py-3">상태</th>
                    <th className="px-3 py-3">사용자</th>
                    <th className="px-3 py-3">현재 위치</th>
                    <th className="px-3 py-3">IP / 위치</th>
                    <th className="px-3 py-3">마지막 활동</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((activity) => {
                    const state = activityState(activity.lastSeenAt);

                    return (
                      <tr key={activity.userId} className="border-b border-zinc-100">
                        <td className="px-3 py-3">
                          <span
                            className={`px-2 py-1 text-xs font-black uppercase tracking-[0.12em] ${state.className}`}
                          >
                            {state.label}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold">{activity.name}</div>
                          <div className="text-xs text-zinc-500">
                            {activity.email}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          {activity.page}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-mono text-xs">
                            {activity.ipAddress}
                          </div>
                          <div className="mt-1 text-xs text-zinc-500">
                            {locationSummary(activity)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-500">
                          {formatDate(activity.lastSeenAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="grid gap-6 border-t border-zinc-200 p-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <section>
            <h2 className="text-xl font-black">최근 승인 결정</h2>
            <div className="mt-3 max-h-[420px] space-y-2 overflow-auto thin-scrollbar">
              {recentDecisions.length ? (
                recentDecisions.slice(0, 24).map((request) => (
                  <div
                    key={request.id}
                    className="border border-zinc-100 bg-zinc-50 p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{request.title}</span>
                      <span
                        className={`px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${
                          request.status === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-zinc-200 text-zinc-600"
                        }`}
                      >
                        {request.status}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-zinc-500">
                      {request.requesterName} · {request.decidedAt ? formatDate(request.decidedAt) : "-"}
                    </div>
                  </div>
                ))
              ) : (
                <div className="border border-dashed border-zinc-300 bg-white p-5 text-sm text-zinc-500">
                  아직 승인 또는 거절된 요청이 없습니다.
                </div>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-xl font-black">최근 감사 이벤트</h2>
            <div className="mt-3 max-h-[420px] overflow-auto border border-zinc-200 thin-scrollbar">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                    <th className="px-3 py-3">시간</th>
                    <th className="px-3 py-3">이벤트</th>
                    <th className="px-3 py-3">접근자</th>
                    <th className="px-3 py-3">문서</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-b border-zinc-100">
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-500">
                        {formatDate(event.createdAt)}
                      </td>
                      <td className="px-3 py-3 font-semibold">
                        {event.eventType}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold">
                          {event.actorName ?? "Anonymous"}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {event.actorEmail ?? "no session"}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-zinc-500">
                        {event.documentId ?? "-"}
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
