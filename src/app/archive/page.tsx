import { redirect } from "next/navigation";
import { ArchiveWorkspace } from "@/components/archive-workspace";
import { archivePolicy, canAccess } from "@/lib/access-policy";
import { isRepresentativeRoot } from "@/lib/admin-policy";
import {
  collapseSessionActivityByPerson,
  listSessionActivity,
  recordSessionActivity,
} from "@/lib/activity-store";
import { hasValidArchiveGate } from "@/lib/archive-gate";
import {
  filterArchiveDocsForPoliciesAndUser,
  splitSourceDocument,
} from "@/lib/archive-documents";
import {
  ensureArchiveAccessRequest,
  hasApprovedArchiveAccess,
  listArchiveRevisions,
  recordArchiveAuditEvent,
} from "@/lib/archive-store";
import { getArchiveAssistantProvider } from "@/lib/archive-assistant-provider";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";
import { readConfidentialDocumentWithMetadata } from "@/server/vault";

const fallbackArchiveSourceDocumentId =
  "1PP57KtEJQCUatPNGnps-NtGWqwbOoGeL6oTCRzU6cvk";

function isActiveArchiveActivity(
  activity: { email: string; page: string; lastSeenAt: string },
  userEmail: string,
) {
  const isSelf = activity.email.toLowerCase() === userEmail.toLowerCase();
  const isArchivePage = activity.page.startsWith("/archive");
  const activeMs = Date.now() - new Date(activity.lastSeenAt).getTime();

  return !isSelf && isArchivePage && activeMs >= 0 && activeMs <= 120_000;
}

function getArchiveSourceDocumentId() {
  return (
    process.env.NTRANET_GOOGLE_DOCS_DOCUMENT_ID ??
    process.env.NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL?.match(
      /\/document\/d\/([^/]+)/,
    )?.[1] ??
    fallbackArchiveSourceDocumentId
  );
}

export default async function ArchivePage() {
  const user = await getSession();
  const requestContext = await getRequestAuditContext();

  if (!user) {
    await recordArchiveAuditEvent({
      eventType: "archive.access.denied.anonymous",
      actor: null,
      context: requestContext,
      metadata: { reason: "missing-session" },
    });
    redirect("/login?error=archive-gate");
  }

  await recordSessionActivity(user, requestContext, "/archive");

  const isRoot = await isRepresentativeRoot(user);
  const returnToAdmin = isRoot;
  const gateAccepted = isRoot || (await hasValidArchiveGate(user));

  if (!gateAccepted) {
    await recordArchiveAuditEvent({
      eventType: "archive.access.denied.gate",
      actor: user,
      context: requestContext,
      metadata: { reason: "missing-or-expired-archive-gate" },
    });
    redirect("/login?error=archive-gate");
  }

  const sourcePolicy = archivePolicy.find((item) => item.id === "source-document");
  const baseCanReadSource = sourcePolicy ? canAccess(user, sourcePolicy) : false;
  const levelFiveSourceClearance = user.level >= 5 && baseCanReadSource;
  const hasSourceApproval =
    isRoot ||
    levelFiveSourceClearance ||
    (await hasApprovedArchiveAccess(user, "source-full"));
  const canReadSource = baseCanReadSource && hasSourceApproval;
  const sourceApprovalPending = baseCanReadSource && !hasSourceApproval;

  if (sourceApprovalPending) {
    await ensureArchiveAccessRequest(
      {
        documentId: "source-full",
        title: "대외비 원문 전체",
        archiveLevel: 6,
        reason: "A6 source document gateway reached",
      },
      user,
      requestContext,
    );
  }

  const visiblePolicies = archivePolicy
    .filter((item) => {
      if (!canAccess(user, item)) {
        return false;
      }

      if (item.archiveLevel >= 7 && !isRoot) {
        return false;
      }

      if (item.archiveLevel >= 6 && !hasSourceApproval) {
        return false;
      }

      return true;
    })
    .map((item) => ({
      ...item,
      granted: true,
    }));
  const sourceRead =
    canReadSource || visiblePolicies.length
      ? await readConfidentialDocumentWithMetadata()
      : null;
  const sourceText = sourceRead?.content ?? null;
  const initialDocuments = sourceText
    ? filterArchiveDocsForPoliciesAndUser(
        splitSourceDocument(sourceText),
        visiblePolicies,
        user,
      )
    : [];
  const documentText = canReadSource ? sourceText : null;
  const [revisions, activityRecords] = await Promise.all([
    canReadSource ? listArchiveRevisions() : Promise.resolve([]),
    listSessionActivity(80),
  ]);
  const activeArchiveUsers = collapseSessionActivityByPerson(
    activityRecords.filter((activity) => isActiveArchiveActivity(activity, user.email)),
  )
    .map((activity) => ({
      userId: activity.userId,
      name: activity.name,
      email: activity.email,
      role: activity.role,
      page: activity.page,
      lastSeenAt: activity.lastSeenAt,
    }));
  const assistantProvider = getArchiveAssistantProvider();

  await recordArchiveAuditEvent({
    eventType: canReadSource ? "archive.access.source" : "archive.access.gateway",
    actor: user,
    context: requestContext,
    metadata: {
      canReadSource,
      gateBypass: returnToAdmin ? "representative-root-admin-entry" : null,
      grantedPolicyIds: visiblePolicies.map((item) => item.id),
      archiveSource: sourceRead?.metadata.source ?? null,
      archiveSourceBytes: sourceRead?.metadata.contentBytes ?? null,
      visibleDocumentCount: initialDocuments.length,
    },
  });

  return (
    <ArchiveWorkspace
      documentText={documentText}
      initialDocuments={initialDocuments}
      sourceApprovalPending={sourceApprovalPending}
      policies={visiblePolicies}
      revisions={revisions}
      activeUsers={activeArchiveUsers}
      assistantAvailable={assistantProvider.available}
      assistantProviderLabel={assistantProvider.label}
      assistantUnavailableReason={assistantProvider.unavailableReason}
      sourceDocumentId={canReadSource ? getArchiveSourceDocumentId() : null}
      returnHref={returnToAdmin ? "/admin/representative" : "/"}
      returnLabel={returnToAdmin ? "관리자 콘솔로 돌아가기" : "인트라넷으로 돌아가기"}
      user={user}
    />
  );
}
