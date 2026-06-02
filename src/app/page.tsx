import { redirect } from "next/navigation";
import { IntranetDashboard } from "@/components/intranet-dashboard";
import { getSession } from "@/lib/session";

export default async function Home() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  return <IntranetDashboard user={user} />;
}
