"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LmsRole } from "@/lib/portal/lms";

const TABS: { href: string; label: string; icon: string; roles: LmsRole[] }[] = [
  { href: "/company", label: "Overview", icon: "📊", roles: ["admin", "hr"] },
  { href: "/company/employees", label: "Employees", icon: "👥", roles: ["admin", "hr"] },
  { href: "/company/assign", label: "Assign & track", icon: "🎯", roles: ["admin", "hr"] },
  { href: "/company/paths", label: "Learning paths", icon: "🧭", roles: ["admin", "hr"] },
  { href: "/company/sessions", label: "Sessions & attendance", icon: "📅", roles: ["admin", "hr"] },
  { href: "/company/assessments", label: "Assessments", icon: "📈", roles: ["admin", "hr"] },
  { href: "/company/reports", label: "Reports", icon: "⬇️", roles: ["admin", "hr"] },
  { href: "/company/trainer", label: "Trainer desk", icon: "🎤", roles: ["admin", "hr", "trainer"] },
  { href: "/company/settings", label: "Company & seats", icon: "⚙️", roles: ["admin"] },
];

/** Tabs of the company learning area, by role (Company Admin, HR Manager, Trainer). */
export function LmsNav({ role, company, roleLabel }: { role: LmsRole; company: string; roleLabel: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/company" ? path === "/company" : path.startsWith(href));
  return (
    <div className="lmsnav">
      <div className="lmsnav__head">
        <span className="lmsnav__company">{company}</span>
        <span className={`lmsnav__role lmsnav__role--${role}`}>{roleLabel}</span>
        <Link href="/learn" className="lmsnav__me">
          My own learning →
        </Link>
      </div>
      <nav className="lmsnav__tabs" aria-label="Company learning">
        {TABS.filter((t) => t.roles.includes(role)).map((t) => (
          <Link key={t.href} href={t.href} className={`lmsnav__tab ${active(t.href) ? "is-active" : ""}`} aria-current={active(t.href) ? "page" : undefined}>
            <span aria-hidden="true">{t.icon}</span> {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
