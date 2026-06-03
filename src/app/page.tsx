import { redirect } from "next/navigation";
import { IntranetDashboard } from "@/components/intranet-dashboard";
import { isRepresentativeRoot } from "@/lib/admin-policy";
import { getCurrentArchiveEntryTarget } from "@/lib/archive-entry-target";
import { listIntranetContent } from "@/lib/intranet-store";
import { getSession } from "@/lib/session";

export default async function Home() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  if (await isRepresentativeRoot(user)) {
    redirect("/admin/representative");
  }

  const archiveEntry = getCurrentArchiveEntryTarget();
  const intranetContent = await listIntranetContent();

  return (
    <IntranetDashboard
      archiveEntryTarget={archiveEntry.target}
      user={user}
      initialTeacherEvents={intranetContent.events}
      initialTeacherPosts={intranetContent.posts}
      initialTeacherResources={intranetContent.resources}
    />
  );
}
