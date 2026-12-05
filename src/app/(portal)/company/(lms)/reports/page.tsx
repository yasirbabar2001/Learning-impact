import { departmentsOf, requireLms, MANAGERS } from "@/lib/portal/lms";

export const metadata = { title: "Reports" };

const REPORTS = [
  { kind: "progress", icon: "📊", title: "Training progress", text: "Every assignment: employee, department, course, due date, status, stages, scores, certificate." },
  { kind: "compliance", icon: "✅", title: "Mandatory compliance", text: "Mandatory training only, with overdue flags: ready for audit and management review." },
  { kind: "certificates", icon: "🎓", title: "Certification records", text: "Every certificate earned by your employees, with codes and verification links." },
  { kind: "attendance", icon: "📅", title: "Attendance register", text: "Live sessions and each participant's attendance." },
  { kind: "assessments", icon: "📈", title: "Pre vs post assessment", text: "Before- and after-training scores and the gain per employee and course." },
  { kind: "employees", icon: "👥", title: "Employee roster", text: "Everyone on your roster with department, role, new-hire status and account status." },
];

/** Downloadable management reports (Excel), for the whole company or one department. */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ department?: string }> }) {
  const a = await requireLms(MANAGERS);
  const { department = "" } = await searchParams;
  const depts = departmentsOf(a.company.id);
  const q = department ? `?department=${department}` : "";
  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Management reports</h1>
          <p className="muted">Download up-to-date Excel reports, with filters and frozen headers, ready to share with management.</p>
        </div>
      </div>
      <form className="lms-filters">
        <select name="department" defaultValue={department} aria-label="Department">
          <option value="">Whole company</option>
          {depts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <button className="btn btn--ghost btn--sm">
          <span className="btn__label">Apply</span>
        </button>
      </form>
      <div className="report-grid">
        {REPORTS.map((r) => (
          <a key={r.kind} href={`/company/reports/${r.kind}${q}`} className="report lms-card" download>
            <span className="report__icon" aria-hidden="true">
              {r.icon}
            </span>
            <b>{r.title}</b>
            <span className="muted">{r.text}</span>
            <span className="report__dl">⬇ Download Excel</span>
          </a>
        ))}
      </div>
    </>
  );
}
