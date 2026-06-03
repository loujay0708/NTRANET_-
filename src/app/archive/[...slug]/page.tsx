import { redirect } from "next/navigation";

export default function ArchiveUnknownPathPage() {
  redirect("/login?error=archive-gate");
}
