import { redirect } from "next/navigation";
import { IntranetDashboard } from "@/components/intranet-dashboard";
import { listIntranetContent } from "@/lib/intranet-store";
import { getSession } from "@/lib/session";

export default async function Home() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  const intranetContent = await listIntranetContent();

  return (
    <IntranetDashboard
      user={user}
      initialTeacherEvents={intranetContent.events}
      initialTeacherPosts={intranetContent.posts}
      initialTeacherResources={intranetContent.resources}
    />
  );
}
