import type { Metadata } from "next";
import { LmsNav } from "@/components/lms/LmsNav";
import { requireLms, ROLE_LABELS } from "@/lib/portal/lms";

export const metadata: Metadata = { title: { default: "Company learning", template: "%s | Company learning" } };

/** The corporate LMS area: Company Admins and HR Managers manage it, Trainers have their own desk. */
export default async function LmsLayout({ children }: { children: React.ReactNode }) {
  const a = await requireLms(["admin", "hr", "trainer"]);
  return (
    <div className="container lms">
      <LmsNav role={a.role} company={a.company.name} roleLabel={ROLE_LABELS[a.role]} />
      {children}
    </div>
  );
}
