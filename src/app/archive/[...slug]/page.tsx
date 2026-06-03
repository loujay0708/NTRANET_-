import { redirect } from "next/navigation";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

export default async function ArchiveUnknownPathPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const [context, user, resolvedParams] = await Promise.all([
    getRequestAuditContext(),
    getSession(),
    params,
  ]);

  await recordArchiveAuditEvent({
    eventType: user
      ? "archive.access.denied.unknown-path"
      : "archive.access.denied.anonymous-unknown-path",
    actor: user,
    context,
    metadata: {
      reason: user ? "unknown-archive-path" : "missing-session",
      requestedPath: `/archive/${(resolvedParams.slug ?? []).join("/")}`,
    },
  });

  redirect("/login?error=archive-gate");
}
