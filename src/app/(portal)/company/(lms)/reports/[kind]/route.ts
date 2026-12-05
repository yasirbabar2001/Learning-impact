import { currentUser } from "@/lib/portal/auth";
import { all } from "@/lib/db";
import { assignmentRows, lmsAccessFor, membersOf, sessionsOf, MANAGERS, ROLE_LABELS } from "@/lib/portal/lms";
import { xlsx, type Cell } from "@/lib/xlsx";

export const dynamic = "force-dynamic";

const STATUS = { completed: "Completed", in_progress: "In progress", not_started: "Not started" } as const;
const d = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso) : null);

/** Management reports as Excel files, optionally for one department. */
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const user = await currentUser();
  const a = user ? lmsAccessFor(user) : null;
  if (!a || !MANAGERS.includes(a.role)) return new Response("Unauthorized", { status: 401 });
  const { kind } = await params;
  const department = new URL(req.url).searchParams.get("department") ?? "";
  const f = department ? { department } : {};
  let name = "";
  let header: string[] = [];
  let rows: Cell[][] = [];

  if (kind === "progress" || kind === "compliance") {
    let rs = assignmentRows(a.company.id, f);
    if (kind === "compliance") rs = rs.filter((r) => r.mandatory);
    name = kind === "progress" ? "Training progress" : "Mandatory compliance";
    header = ["Employee", "E-mail", "Employee ID", "Department", "Job title", "Course", "Type", "Learning path", "Assigned", "Due", "Status", "Overdue", "Stages passed", "Stages", "Progress %", "Stage tests %", "Final exam %", "Certificate", "Completed on", "Last active"];
    rows = rs.map((r) => [
      r.name, r.email, r.employee_no, r.department ?? "", r.job_title, r.course, r.mandatory ? "Mandatory" : "Optional", r.path ?? "", d(r.created_at), d(r.due_date),
      r.needs_seat ? "Needs a seat" : STATUS[r.status], r.overdue ? "Yes" : "No", r.stages_passed, r.stages_total, r.percent, r.stage_avg, r.exam_best, r.certificate ?? "", d(r.completed_at), d(r.last_active_day),
    ]);
  } else if (kind === "certificates") {
    name = "Certification records";
    const ids = membersOf(a.company.id, f).filter((m) => m.user_id).map((m) => m.user_id!);
    header = ["Employee", "E-mail", "Department", "Course", "Certificate", "Type", "Score %", "Issued", "Verification link"];
    const marks = ids.map(() => "?").join(",") || "''";
    const certs = all<{ user_id: string; course_slug: string; code: string; kind: string; percent: number; issued_at: string }>(
      `SELECT user_id, course_slug, code, kind, percent, issued_at FROM certificates WHERE revoked_at IS NULL AND user_id IN (${marks}) ORDER BY issued_at DESC`,
      ...ids,
    );
    const ms = membersOf(a.company.id);
    const { getCourse } = await import("@/lib/courses/catalog");
    const { SITE_URL } = await import("@/lib/site");
    rows = certs.map((c) => {
      const m = ms.find((x) => x.user_id === c.user_id);
      return [m?.name ?? "", m?.email ?? "", m?.department ?? "", getCourse(c.course_slug)?.title ?? c.course_slug, c.code, c.kind === "verified" ? "Verified (final exam)" : c.kind === "course" ? "Completion (all stages)" : "Completion (Basic)", c.percent, d(c.issued_at), `${SITE_URL}/verify/${c.code}`];
    });
  } else if (kind === "attendance") {
    name = "Attendance register";
    header = ["Session", "Date", "Format", "Location", "Trainer", "Employee", "E-mail", "Department", "Attendance"];
    for (const s of sessionsOf(a.company.id)) {
      const list = all<{ name: string; email: string; department: string | null; status: string; department_id: string | null }>(
        `SELECT m.name, m.email, dp.name AS department, m.department_id, at.status FROM attendance at JOIN company_members m ON m.id = at.member_id LEFT JOIN departments dp ON dp.id = m.department_id WHERE at.session_id = ? ORDER BY m.name`,
        s.id,
      );
      for (const p of list) if (!department || p.department_id === department) rows.push([s.title, d(s.starts_at), s.mode, s.location, s.trainer ?? "", p.name, p.email, p.department ?? "", p.status === "invited" ? "Not marked" : p.status[0].toUpperCase() + p.status.slice(1)]);
    }
  } else if (kind === "assessments") {
    name = "Pre vs post assessment";
    header = ["Employee", "E-mail", "Department", "Course", "Before training %", "After training %", "Gain (points)", "Stage tests %", "Final exam %"];
    rows = assignmentRows(a.company.id, f).map((r) => [r.name, r.email, r.department ?? "", r.course, r.pre, r.post, r.pre != null && r.post != null ? r.post - r.pre : null, r.stage_avg, r.exam_best]);
  } else if (kind === "employees") {
    name = "Employee roster";
    header = ["Name", "E-mail", "Employee ID", "Department", "Job title", "Role", "New hire", "Hire date", "Account", "Last active"];
    rows = membersOf(a.company.id, f).map((m) => [m.name, m.email, m.employee_no, m.department ?? "", m.job_title, ROLE_LABELS[m.role], m.is_new_hire ? "Yes" : "No", d(m.hire_date), m.registered ? "Registered" : "Not yet", d(m.last_active_day)]);
  } else return new Response("Not found", { status: 404 });

  const file = xlsx(name.slice(0, 31), header, rows);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${a.company.name.replace(/[^\w]+/g, "-")}-${name.replace(/\s+/g, "-")}-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
