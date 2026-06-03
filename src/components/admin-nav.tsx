import Link from "next/link";
import { BrandMark } from "./brand-mark";

type AdminNavKey = "archive" | "audit" | "access" | "system";

const adminNavItems = [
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
      </nav>
    </header>
  );
}
