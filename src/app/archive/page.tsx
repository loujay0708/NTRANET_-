import Link from "next/link";
import { redirect } from "next/navigation";
import { ArchiveWorkspace } from "@/components/archive-workspace";
import { archivePolicy, canAccess } from "@/lib/access-policy";
import { getSession } from "@/lib/session";
import { readConfidentialDocument } from "@/server/vault";

export default async function ArchivePage() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  const sourcePolicy = archivePolicy.find((item) => item.id === "source-document");
  const canReadSource = sourcePolicy ? canAccess(user, sourcePolicy) : false;
  const visiblePolicies = archivePolicy.map((item) => ({
    ...item,
    granted: canAccess(user, item),
  }));
  const documentText = canReadSource ? await readConfidentialDocument() : null;

  if (!visiblePolicies.some((item) => item.granted)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-white">
        <section className="max-w-lg border border-white/15 bg-white/5 p-6">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-200">
            Archive Gateway
          </p>
          <h1 className="mt-4 text-3xl font-black">접근 권한 없음</h1>
          <p className="mt-4 text-sm leading-6 text-white/70">
            현재 세션은 대외비 아카이브 컴파트먼트에 배정되어 있지
            않습니다. 인트라넷 사용은 계속 가능합니다.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center justify-center bg-white px-4 text-sm font-bold text-zinc-950"
          >
            Back to intranet
          </Link>
        </section>
      </main>
    );
  }

  return (
    <ArchiveWorkspace
      documentText={documentText}
      policies={visiblePolicies}
      user={user}
    />
  );
}
