import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import { BrandMark } from "./brand-mark";

type AdminNavKey = "console" | "archive" | "audit" | "access" | "system";

const adminNavItems = [
  { key: "console", label: "Console", href: "/admin/representative" },
  { key: "archive", label: "Archive", href: "/archive?from=admin" },
  { key: "audit", label: "Audit", href: "/admin/archive-audit" },
  { key: "access", label: "Access", href: "/admin/access" },
  { key: "system", label: "System", href: "/admin/system" },
] satisfies { key: AdminNavKey; label: string; href: string }[];

export function AdminNav({ active }: { active?: AdminNavKey }) {
  return (
    <header className="mx-auto mb-6 flex w-full max-w-[1920px] items-center justify-between gap-4">
      <BrandMark compact />
      <nav
        aria-label="Admin navigation"
        className="flex flex-wrap items-center justify-end gap-2"
      >
        {adminNavItems.map((item) => {
          const selected = item.key === active;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={selected ? "page" : undefined}
              className={`brand-display border px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] transition ${
                selected
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-300 bg-white text-zinc-500 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        <form action={logoutAction}>
          <button
            type="submit"
            className="brand-display inline-flex h-[34px] items-center gap-2 border border-zinc-300 bg-white px-3 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            <LockKeyhole size={14} />
            Logout
          </button>
        </form>
      </nav>
    </header>
  );
}
