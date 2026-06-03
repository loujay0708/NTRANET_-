import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { ArchiveWorkspace } from "@/components/archive-workspace";
import { archivePolicy, canAccess } from "@/lib/access-policy";
import { isRepresentativeRoot } from "@/lib/admin-policy";
import { recordSessionActivity } from "@/lib/activity-store";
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

function requestOriginFromHeaders(headerStore: Headers) {
  const forwardedProto = headerStore.get("x-forwarded-proto");
  const forwardedHost = headerStore.get("x-forwarded-host");
  const host = forwardedHost ?? headerStore.get("host");

  if (!host) {
    return null;
  }

  const protocol =
    forwardedProto ??
    (host.startsWith("localhost") ||
    host.startsWith("127.") ||
    host.startsWith("[::1]")
      ? "http"
      : "https");

  return `${protocol}://${host}`;
}

function isTrustedArchiveEntryReferer(value: string | null, expectedOrigin: string | null) {
  if (!value) {
    return false;
  }

  try {
    const referer = new URL(value);
    if (expectedOrigin && referer.origin !== expectedOrigin) {
      return false;
    }

    return referer.pathname.startsWith("/admin/") || referer.pathname === "/archive";
  } catch {
    return false;
  }
}

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const user = await getSession();
  const requestContext = await getRequestAuditContext();
  const params = await searchParams;
  const headerStore = await headers();
  const requestOrigin = requestOriginFromHeaders(headerStore);

  if (!user) {
    await recordArchiveAuditEvent({
      eventType: "archive.access.denied.anonymous",
      actor: null,
      context: requestContext,
      metadata: { reason: "missing-session" },
    });
    redirect("/login");
  }

  await recordSessionActivity(user, requestContext, "/archive");

  const isRoot = await isRepresentativeRoot(user);
  const returnToAdmin =
    params.from === "admin" &&
    isRoot &&
    isTrustedArchiveEntryReferer(headerStore.get("referer"), requestOrigin);
  const gateAccepted = returnToAdmin || (await hasValidArchiveGate(user));

  if (!gateAccepted) {
    await recordArchiveAuditEvent({
      eventType: "archive.access.denied.gate",
      actor: user,
      context: requestContext,
      metadata: { reason: "missing-or-expired-archive-gate" },
    });
    redirect("/login");
  }

  const sourcePolicy = archivePolicy.find((item) => item.id === "source-document");
  const baseCanReadSource = sourcePolicy ? canAccess(user, sourcePolicy) : false;
  const hasSourceApproval =
    isRoot || (await hasApprovedArchiveAccess(user, "source-full"));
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
  const revisions = canReadSource ? await listArchiveRevisions() : [];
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
      assistantAvailable={assistantProvider.available}
      assistantProviderLabel={assistantProvider.label}
      assistantUnavailableReason={assistantProvider.unavailableReason}
      returnHref={returnToAdmin ? "/admin/representative" : "/"}
      returnLabel={returnToAdmin ? "관리자 콘솔로 돌아가기" : "인트라넷으로 돌아가기"}
      user={user}
    />
  );
}
