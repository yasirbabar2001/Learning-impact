import "server-only";
import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { catalogEntry, getCourse, studentCatalog } from "../courses/catalog";
import type { Course } from "../courses/schema";
import { all, now, one, run, tx } from "../db";
import { SITE_URL } from "../site";
import { companyOf, newId, requireUser, type Company, type User } from "./auth";
import { acceptInvitation, createInvitation, enroll, seatsFree, type Invitation } from "./commerce";
import { button, esc, sendMail } from "./mail";

/**
 * Corporate LMS, built on the existing company account, seats, invitations, enrolments, progress and certificates.
 * - company_members is the roster: every employee (registered or not yet), with a role, department and new-hire flag.
 * - An assignment gives a roster member a course (mandatory or optional, with a due date). Paid courses use the
 *   company's seats through the existing invitation flow; completely free courses are enrolled directly.
 * - Completion is read from the existing certificates (all stages passed, or the final exam).
 */

export type LmsRole = "admin" | "hr" | "trainer" | "employee";
export const ROLE_LABELS: Record<LmsRole, string> = { admin: "Company Admin", hr: "HR Manager", trainer: "Trainer", employee: "Employee" };
export const MANAGERS: LmsRole[] = ["admin", "hr"];

export type Member = {
  id: string;
  company_id: string;
  user_id: string | null;
  email: string;
  name: string;
  employee_no: string;
  job_title: string;
  department_id: string | null;
  role: LmsRole;
  is_new_hire: number;
  hire_date: string;
  status: "active" | "left";
  created_at: string;
};
export type Department = { id: string; company_id: string; name: string; created_at: string };

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// ---------------------------------------------------------------- access

/** The roster entry of a signed-in person: by account, else by e-mail (linking the account the first time). */
export function memberOfUser(user: User): Member | null {
  const linked = one<Member>("SELECT * FROM company_members WHERE user_id = ? AND status = 'active' ORDER BY created_at LIMIT 1", user.id);
  if (linked) return linked;
  const byEmail = one<Member>("SELECT * FROM company_members WHERE email = ? AND user_id IS NULL AND status = 'active' ORDER BY created_at LIMIT 1", user.email);
  if (!byEmail) return null;
  if (user.company_id && user.company_id !== byEmail.company_id) return null; // belongs to another company
  run("UPDATE company_members SET user_id = ? WHERE id = ?", user.id, byEmail.id);
  if (!user.company_id) run("UPDATE users SET company_id = ?, company_role = COALESCE(company_role, 'member') WHERE id = ?", byEmail.company_id, user.id);
  return { ...byEmail, user_id: user.id };
}

export type LmsAccess = { user: User; company: Company; member: Member; role: LmsRole };

/** Who this person is in their company's LMS (null for people outside any approved company). */
export function lmsAccessFor(user: User): LmsAccess | null {
  let member = memberOfUser(user);
  if (user.account_type === "company" && user.company_role === "manager" && user.company_id) {
    // The company account owner is always its Company Admin.
    if (!member || member.company_id !== user.company_id) {
      run(
        "INSERT OR IGNORE INTO company_members (id, company_id, user_id, email, name, job_title, role, created_at) VALUES (?, ?, ?, ?, ?, ?, 'admin', ?)",
        newId(),
        user.company_id,
        user.id,
        user.email,
        user.name,
        user.designation,
        now(),
      );
      run("UPDATE company_members SET user_id = ?, role = 'admin', status = 'active' WHERE company_id = ? AND email = ?", user.id, user.company_id, user.email);
      member = one<Member>("SELECT * FROM company_members WHERE company_id = ? AND email = ?", user.company_id, user.email)!;
    }
  }
  if (!member) return null;
  const company = one<Company>("SELECT * FROM companies WHERE id = ?", member.company_id);
  if (!company || company.status !== "approved") return null;
  return { user, company, member, role: member.role };
}

/** Page guard: signed in, in an approved company, with one of these roles. */
export async function requireLms(roles: LmsRole[], next = "/company"): Promise<LmsAccess> {
  const user = await requireUser(next);
  const access = lmsAccessFor(user);
  if (!access) {
    if (user.account_type === "company" && !user.company_id) redirect("/company/setup");
    if (user.account_type === "company" && companyOf(user)?.status !== "approved") redirect("/company/pending");
    redirect("/learn");
  }
  if (!roles.includes(access.role)) redirect(access.role === "trainer" ? "/company/trainer" : "/learn");
  return access;
}

/** Where a company person lands. */
export const lmsHome = (role: LmsRole) => (role === "trainer" ? "/company/trainer" : role === "employee" ? "/learn" : "/company");

// ---------------------------------------------------------------- departments

export const departmentsOf = (companyId: string) => all<Department>("SELECT * FROM departments WHERE company_id = ? ORDER BY name", companyId);

export function departmentId(companyId: string, name: string): string | null {
  const n = name.trim();
  if (!n) return null;
  const found = one<Department>("SELECT * FROM departments WHERE company_id = ? AND name = ?", companyId, n);
  if (found) return found.id;
  const id = newId();
  run("INSERT INTO departments (id, company_id, name, created_at) VALUES (?, ?, ?, ?)", id, companyId, n, now());
  return id;
}

export function renameDepartment(companyId: string, id: string, name: string) {
  if (name.trim()) run("UPDATE departments SET name = ? WHERE id = ? AND company_id = ?", name.trim(), id, companyId);
}

export function deleteDepartment(companyId: string, id: string) {
  tx(() => {
    run("UPDATE company_members SET department_id = NULL WHERE department_id = ? AND company_id = ?", id, companyId);
    run("DELETE FROM departments WHERE id = ? AND company_id = ?", id, companyId);
  });
}

// ---------------------------------------------------------------- roster

export type MemberInput = {
  email: string;
  name: string;
  employee_no?: string;
  job_title?: string;
  department?: string;
  role?: LmsRole;
  is_new_hire?: boolean;
  hire_date?: string;
};

export type MemberRow = Member & { department: string | null; registered: number; last_active_day: string | null };

export function membersOf(companyId: string, f: { q?: string; department?: string; role?: string; status?: string } = {}): MemberRow[] {
  const where = ["m.company_id = ?"];
  const args: string[] = [companyId];
  if (f.q) {
    where.push("(m.name LIKE ? OR m.email LIKE ? OR m.employee_no LIKE ? OR m.job_title LIKE ?)");
    args.push(...Array(4).fill(`%${f.q.trim()}%`));
  }
  if (f.department === "none") where.push("m.department_id IS NULL");
  else if (f.department) {
    where.push("m.department_id = ?");
    args.push(f.department);
  }
  if (f.role) {
    where.push("m.role = ?");
    args.push(f.role);
  }
  where.push(f.status === "left" ? "m.status = 'left'" : f.status === "all" ? "1 = 1" : "m.status = 'active'");
  return all<MemberRow>(
    `SELECT m.*, d.name AS department, (m.user_id IS NOT NULL) AS registered, u.last_active_day
     FROM company_members m LEFT JOIN departments d ON d.id = m.department_id LEFT JOIN users u ON u.id = m.user_id
     WHERE ${where.join(" AND ")} ORDER BY d.name IS NULL, d.name, m.name`,
    ...args,
  ).map((r) => ({ ...r })); // plain objects: these rows are passed to client components (the employee picker)
}

export const memberById = (companyId: string, id: string) => one<Member>("SELECT * FROM company_members WHERE id = ? AND company_id = ?", id, companyId) ?? null;

/** Adds an employee, or updates the one with this e-mail. New hires get the company's onboarding paths. */
export function upsertMember(companyId: string, input: MemberInput, assignedBy: string | null): "created" | "updated" {
  const email = input.email.trim().toLowerCase();
  const existing = one<Member>("SELECT * FROM company_members WHERE company_id = ? AND email = ?", companyId, email);
  const dept = input.department !== undefined ? departmentId(companyId, input.department) : undefined;
  const user = one<{ id: string; company_id: string | null }>("SELECT id, company_id FROM users WHERE email = ?", email);
  const userId = user && (!user.company_id || user.company_id === companyId) ? user.id : null;
  if (existing) {
    run(
      `UPDATE company_members SET name = ?, employee_no = COALESCE(?, employee_no), job_title = COALESCE(?, job_title),
         department_id = CASE WHEN ? THEN ? ELSE department_id END, role = CASE WHEN role = 'admin' THEN role ELSE COALESCE(?, role) END,
         is_new_hire = COALESCE(?, is_new_hire), hire_date = COALESCE(?, hire_date), status = 'active', user_id = COALESCE(user_id, ?)
       WHERE id = ?`,
      input.name.trim() || existing.name,
      input.employee_no ?? null,
      input.job_title ?? null,
      dept !== undefined ? 1 : 0,
      dept ?? null,
      input.role ?? null,
      input.is_new_hire === undefined ? null : input.is_new_hire ? 1 : 0,
      input.hire_date ?? null,
      userId,
      existing.id,
    );
    if (input.is_new_hire && !existing.is_new_hire) applyOnboarding(companyId, existing.id, assignedBy);
    return "updated";
  }
  const id = newId();
  run(
    `INSERT INTO company_members (id, company_id, user_id, email, name, employee_no, job_title, department_id, role, is_new_hire, hire_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    companyId,
    userId,
    email,
    input.name.trim(),
    input.employee_no ?? "",
    input.job_title ?? "",
    dept ?? null,
    input.role ?? "employee",
    input.is_new_hire ? 1 : 0,
    input.hire_date ?? "",
    now(),
  );
  if (userId && !user?.company_id) run("UPDATE users SET company_id = ?, company_role = COALESCE(company_role, 'member') WHERE id = ?", companyId, userId);
  if (input.is_new_hire) applyOnboarding(companyId, id, assignedBy);
  return "created";
}

export function setMemberStatus(companyId: string, id: string, status: "active" | "left") {
  run("UPDATE company_members SET status = ? WHERE id = ? AND company_id = ? AND role != 'admin'", status, id, companyId);
}

const HEADERS: Record<string, keyof MemberInput> = {
  name: "name",
  "full name": "name",
  "employee name": "name",
  email: "email",
  "e-mail": "email",
  "email address": "email",
  "work email": "email",
  "employee id": "employee_no",
  "employee no": "employee_no",
  "employee number": "employee_no",
  "staff id": "employee_no",
  department: "department",
  dept: "department",
  "job title": "job_title",
  designation: "job_title",
  title: "job_title",
  role: "role",
  "new hire": "is_new_hire",
  "hire date": "hire_date",
  "joining date": "hire_date",
};

export type ImportResult = { created: number; updated: number; errors: string[] };

/** Bulk registration from the first sheet of an Excel or CSV file (header row first). */
export function importMembers(companyId: string, rows: string[][], assignedBy: string | null, dateOf: (v: string) => string): ImportResult {
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  if (!rows.length) return { ...result, errors: ["The file is empty."] };
  const keys = rows[0].map((h) => HEADERS[h.trim().toLowerCase()]);
  if (!keys.includes("email") || !keys.includes("name")) return { ...result, errors: ["The first row must contain the column titles, including Name and Email (see the template)."] };
  rows.slice(1, 2001).forEach((r, i) => {
    if (!r.some(Boolean)) return;
    const v: Record<string, string> = {};
    keys.forEach((k, c) => k && (v[k] = (r[c] ?? "").trim()));
    const line = i + 2;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email ?? "")) return result.errors.push(`Row ${line}: "${v.email ?? ""}" is not a valid e-mail.`);
    if (!v.name) return result.errors.push(`Row ${line}: the name is missing.`);
    const role = (v.role ?? "").toLowerCase();
    const r2: LmsRole | undefined = role.startsWith("hr") ? "hr" : role.startsWith("train") ? "trainer" : role ? "employee" : undefined;
    const outcome = upsertMember(
      companyId,
      {
        email: v.email,
        name: v.name,
        employee_no: v.employee_no,
        job_title: v.job_title,
        department: v.department,
        role: r2,
        is_new_hire: v.is_new_hire !== undefined ? /^(y|yes|true|1)$/i.test(v.is_new_hire) : undefined,
        hire_date: v.hire_date !== undefined ? dateOf(v.hire_date) : undefined,
      },
      assignedBy,
    );
    result[outcome]++;
  });
  return result;
}

// ---------------------------------------------------------------- courses a company can assign

/** Courses with seats bought by the company, plus every completely free course. */
export function assignableCourses(companyId: string) {
  const seats = all<{ course_slug: string; total: number }>("SELECT course_slug, SUM(total) AS total FROM seat_pools WHERE company_id = ? GROUP BY course_slug", companyId);
  const list = seats
    .map((s) => ({ slug: s.course_slug, title: catalogEntry(s.course_slug)?.title ?? s.course_slug, free: false, seatsLeft: seatsFree(companyId, s.course_slug) }))
    .filter((c) => getCourse(c.slug));
  const known = new Set(list.map((c) => c.slug));
  for (const c of studentCatalog()) if (c.course?.allFree && c.available && !known.has(c.slug)) list.push({ slug: c.slug, title: c.title, free: true, seatsLeft: Infinity });
  return list;
}

// ---------------------------------------------------------------- assignments

export type AssignOutcome = { assigned: number; enrolled: number; invited: number; needsSeat: number };

/** Gives the course to the member: direct enrolment (free course), an accepted seat (registered member) or an e-mailed invitation. */
function provision(companyId: string, member: Member, slug: string, companyName: string, by: string): "enrolled" | "invited" | "needsSeat" | "none" {
  const course = getCourse(slug);
  if (!course) return "none";
  if (member.user_id && one("SELECT 1 FROM enrollments WHERE user_id = ? AND course_slug = ?", member.user_id, slug)) return "enrolled";
  if (course.allFree) {
    if (member.user_id) {
      enroll(member.user_id, slug, "company", null, companyId);
      return "enrolled";
    }
    void sendMail(member.email, `${companyName} has assigned you ${course.title}`, assignedMail(member, course.title, companyName, by, `${SITE_URL}/register?next=${encodeURIComponent(`/learn/${slug}`)}`));
    return "invited";
  }
  let inv = one<Invitation>("SELECT * FROM invitations WHERE company_id = ? AND course_slug = ? AND email = ? AND status IN ('pending', 'accepted')", companyId, slug, member.email);
  let url = "";
  if (!inv) {
    const token = createInvitation(companyId, slug, member.email);
    if (!token) return "needsSeat";
    url = `${SITE_URL}/invite/${token}`;
    inv = one<Invitation>("SELECT * FROM invitations WHERE company_id = ? AND course_slug = ? AND email = ? AND status = 'pending'", companyId, slug, member.email)!;
  }
  if (inv.status === "pending" && member.user_id) {
    const u = one<{ company_id: string | null }>("SELECT company_id FROM users WHERE id = ?", member.user_id);
    if (!u?.company_id || u.company_id === companyId) {
      acceptInvitation(inv, member.user_id);
      return "enrolled";
    }
  }
  if (url) void sendMail(member.email, `${companyName} has assigned you ${course.title}`, assignedMail(member, course.title, companyName, by, url));
  return inv.status === "accepted" ? "enrolled" : "invited";
}

const assignedMail = (m: Member, title: string, company: string, by: string, url: string) =>
  `<p>Assalam-o-Alaikum ${esc(m.name.split(" ")[0])},</p><p><b>${esc(by)}</b> from <b>${esc(company)}</b> has assigned you the <b>${esc(title)}</b> training on Learning Impact.</p>${button(url, "Start my training")}<p>Use this e-mail address (${esc(m.email)}) to log in or create your account.</p>`;

export function assignCourse(
  access: Pick<LmsAccess, "company" | "user">,
  memberIds: string[],
  slug: string,
  opts: { mandatory: boolean; dueDate: string; pathId?: string | null },
): AssignOutcome {
  const out: AssignOutcome = { assigned: 0, enrolled: 0, invited: 0, needsSeat: 0 };
  if (!getCourse(slug)) return out;
  for (const id of [...new Set(memberIds)]) {
    const m = memberById(access.company.id, id);
    if (!m || m.status !== "active") continue;
    run(
      `INSERT INTO assignments (id, company_id, member_id, course_slug, mandatory, due_date, path_id, assigned_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (member_id, course_slug) DO UPDATE SET mandatory = excluded.mandatory, due_date = excluded.due_date, path_id = COALESCE(excluded.path_id, assignments.path_id)`,
      newId(),
      access.company.id,
      m.id,
      slug,
      opts.mandatory ? 1 : 0,
      opts.dueDate,
      opts.pathId ?? null,
      access.user.id,
      now(),
    );
    out.assigned++;
    const r = provision(access.company.id, m, slug, access.company.name, access.user.name);
    if (r === "enrolled") out.enrolled++;
    else if (r === "invited") out.invited++;
    else if (r === "needsSeat") out.needsSeat++;
  }
  return out;
}

export function removeAssignment(companyId: string, id: string) {
  run("DELETE FROM assignments WHERE id = ? AND company_id = ?", id, companyId);
}

/** Members chosen directly or through their departments. */
export function targetMembers(companyId: string, memberIds: string[], departmentIds: string[], everyone = false): string[] {
  const ids = new Set(memberIds);
  const active = membersOf(companyId);
  for (const m of active) if (everyone || (m.department_id && departmentIds.includes(m.department_id))) ids.add(m.id);
  return [...ids].filter((id) => active.some((m) => m.id === id));
}

/** When an employee signs in: enrol them in assigned free courses and accept their company seats automatically. */
export function syncMemberAssignments(user: User) {
  const member = memberOfUser(user);
  if (!member) return;
  const rows = all<{ course_slug: string }>("SELECT course_slug FROM assignments WHERE member_id = ?", member.id);
  const company = one<Company>("SELECT * FROM companies WHERE id = ?", member.company_id);
  if (!company || company.status !== "approved") return;
  for (const r of rows) provision(company.id, { ...member, user_id: user.id }, r.course_slug, company.name, company.name);
}

export type AssignmentStatus = "completed" | "in_progress" | "not_started";
export type AssignmentRow = {
  id: string;
  member_id: string;
  name: string;
  email: string;
  employee_no: string;
  job_title: string;
  department: string | null;
  department_id: string | null;
  user_id: string | null;
  course_slug: string;
  course: string;
  mandatory: number;
  due_date: string;
  path: string | null;
  created_at: string;
  stages_passed: number;
  stages_total: number;
  percent: number;
  exam_best: number | null;
  stage_avg: number | null;
  certificate: string | null;
  completed_at: string | null;
  last_active_day: string | null;
  enrolled: number;
  invited: number;
  status: AssignmentStatus;
  overdue: boolean;
  needs_seat: boolean;
  pre: number | null;
  post: number | null;
};

export type AssignFilter = { department?: string; course?: string; status?: string; mandatory?: string; q?: string; member?: string; trainerCourses?: string[] };

/** Every assignment with live progress, completion (from certificates), scores and pre/post results. */
export function assignmentRows(companyId: string, f: AssignFilter = {}): AssignmentRow[] {
  const where = ["a.company_id = ?", "m.status = 'active'"];
  const args: string[] = [companyId];
  if (f.department === "none") where.push("m.department_id IS NULL");
  else if (f.department) {
    where.push("m.department_id = ?");
    args.push(f.department);
  }
  if (f.course) {
    where.push("a.course_slug = ?");
    args.push(f.course);
  }
  if (f.member) {
    where.push("a.member_id = ?");
    args.push(f.member);
  }
  if (f.mandatory === "1" || f.mandatory === "0") {
    where.push("a.mandatory = ?");
    args.push(f.mandatory);
  }
  if (f.q) {
    where.push("(m.name LIKE ? OR m.email LIKE ? OR m.employee_no LIKE ?)");
    args.push(...Array(3).fill(`%${f.q.trim()}%`));
  }
  if (f.trainerCourses) {
    if (!f.trainerCourses.length) return [];
    where.push(`a.course_slug IN (${f.trainerCourses.map(() => "?").join(",")})`);
    args.push(...f.trainerCourses);
  }
  const raw = all<Omit<AssignmentRow, "course" | "stages_total" | "percent" | "status" | "overdue" | "needs_seat">>(
    `SELECT a.id, a.member_id, m.name, m.email, m.employee_no, m.job_title, d.name AS department, m.department_id, m.user_id, a.course_slug, a.mandatory,
       a.due_date, p.name AS path, a.created_at, u.last_active_day,
       (SELECT COUNT(*) FROM session_progress s WHERE s.user_id = m.user_id AND s.course_slug = a.course_slug AND s.quiz_passed_at IS NOT NULL) AS stages_passed,
       (SELECT ROUND(AVG(s.quiz_best) * 10) FROM session_progress s WHERE s.user_id = m.user_id AND s.course_slug = a.course_slug AND s.quiz_attempts > 0) AS stage_avg,
       (SELECT MAX(x.percent) FROM exam_attempts x WHERE x.user_id = m.user_id AND x.course_slug = a.course_slug AND x.submitted_at IS NOT NULL) AS exam_best,
       (SELECT c.code FROM certificates c WHERE c.user_id = m.user_id AND c.course_slug = a.course_slug AND c.kind IN ('verified', 'course') AND c.revoked_at IS NULL
          ORDER BY c.kind = 'verified' DESC LIMIT 1) AS certificate,
       (SELECT MIN(c.issued_at) FROM certificates c WHERE c.user_id = m.user_id AND c.course_slug = a.course_slug AND c.kind IN ('verified', 'course') AND c.revoked_at IS NULL) AS completed_at,
       (SELECT COUNT(*) FROM enrollments e WHERE e.user_id = m.user_id AND e.course_slug = a.course_slug) AS enrolled,
       (SELECT COUNT(*) FROM invitations i WHERE i.company_id = a.company_id AND i.course_slug = a.course_slug AND i.email = m.email AND i.status IN ('pending', 'accepted')) AS invited,
       (SELECT s.percent FROM assessments s WHERE s.user_id = m.user_id AND s.course_slug = a.course_slug AND s.kind = 'pre' AND s.submitted_at IS NOT NULL ORDER BY s.submitted_at LIMIT 1) AS pre,
       (SELECT MAX(s.percent) FROM assessments s WHERE s.user_id = m.user_id AND s.course_slug = a.course_slug AND s.kind = 'post' AND s.submitted_at IS NOT NULL) AS post
     FROM assignments a JOIN company_members m ON m.id = a.member_id
     LEFT JOIN departments d ON d.id = m.department_id LEFT JOIN users u ON u.id = m.user_id LEFT JOIN learning_paths p ON p.id = a.path_id
     WHERE ${where.join(" AND ")} ORDER BY a.due_date = '', a.due_date, m.name`,
    ...args,
  );
  const t = today();
  const rows = raw.map((r) => {
    const course = getCourse(r.course_slug);
    const total = course?.sessions.length ?? 0;
    const started = r.user_id ? Boolean(one("SELECT 1 FROM session_progress WHERE user_id = ? AND course_slug = ? LIMIT 1", r.user_id, r.course_slug)) : false;
    const status: AssignmentStatus = r.certificate ? "completed" : started ? "in_progress" : "not_started";
    return {
      ...r,
      course: course?.title ?? r.course_slug,
      stages_total: total,
      percent: r.certificate ? 100 : total ? Math.round((r.stages_passed / total) * 100) : 0,
      status,
      overdue: status !== "completed" && Boolean(r.due_date) && r.due_date < t,
      needs_seat: !course?.allFree && !r.enrolled && !r.invited,
    };
  });
  if (f.status === "overdue") return rows.filter((r) => r.overdue);
  if (f.status) return rows.filter((r) => r.status === f.status);
  return rows;
}

// ---------------------------------------------------------------- learning paths

export type PathRow = { id: string; name: string; description: string; kind: "onboarding" | "custom"; auto_new_hires: number; due_days: number; courses: { slug: string; title: string; mandatory: number }[]; members: number };

export function pathsOf(companyId: string): PathRow[] {
  return all<Omit<PathRow, "courses" | "members">>("SELECT id, name, description, kind, auto_new_hires, due_days FROM learning_paths WHERE company_id = ? ORDER BY kind = 'onboarding' DESC, name", companyId).map((p) => ({
    ...p,
    courses: all<{ course_slug: string; mandatory: number }>("SELECT course_slug, mandatory FROM path_courses WHERE path_id = ? ORDER BY position, course_slug", p.id).map((c) => ({
      slug: c.course_slug,
      title: getCourse(c.course_slug)?.title ?? c.course_slug,
      mandatory: c.mandatory,
    })),
    members: one<{ n: number }>("SELECT COUNT(DISTINCT member_id) AS n FROM assignments WHERE path_id = ?", p.id)?.n ?? 0,
  }));
}

export function createPath(companyId: string, p: { name: string; description: string; kind: "onboarding" | "custom"; autoNewHires: boolean; dueDays: number }) {
  const id = newId();
  run(
    "INSERT INTO learning_paths (id, company_id, name, description, kind, auto_new_hires, due_days, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    id,
    companyId,
    p.name.trim(),
    p.description.trim(),
    p.kind,
    p.autoNewHires ? 1 : 0,
    Math.max(1, Math.min(365, p.dueDays || 30)),
    now(),
  );
  return id;
}

const pathOf = (companyId: string, id: string) => one<{ id: string; due_days: number }>("SELECT id, due_days FROM learning_paths WHERE id = ? AND company_id = ?", id, companyId);

export function addPathCourse(companyId: string, pathId: string, slug: string, mandatory: boolean) {
  if (!pathOf(companyId, pathId) || !getCourse(slug)) return;
  const pos = one<{ n: number }>("SELECT COUNT(*) AS n FROM path_courses WHERE path_id = ?", pathId)?.n ?? 0;
  run("INSERT INTO path_courses (path_id, course_slug, position, mandatory) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET mandatory = excluded.mandatory", pathId, slug, pos, mandatory ? 1 : 0);
}

export function removePathCourse(companyId: string, pathId: string, slug: string) {
  if (pathOf(companyId, pathId)) run("DELETE FROM path_courses WHERE path_id = ? AND course_slug = ?", pathId, slug);
}

export function deletePath(companyId: string, pathId: string) {
  if (pathOf(companyId, pathId)) run("DELETE FROM learning_paths WHERE id = ?", pathId);
}

/** Assigns every course of a path (each with its own mandatory flag), due after the path's number of days. */
export function assignPath(access: Pick<LmsAccess, "company" | "user">, pathId: string, memberIds: string[]): AssignOutcome {
  const total: AssignOutcome = { assigned: 0, enrolled: 0, invited: 0, needsSeat: 0 };
  const p = pathOf(access.company.id, pathId);
  if (!p) return total;
  const due = addDays(p.due_days);
  for (const c of all<{ course_slug: string; mandatory: number }>("SELECT course_slug, mandatory FROM path_courses WHERE path_id = ? ORDER BY position", pathId)) {
    const r = assignCourse(access, memberIds, c.course_slug, { mandatory: Boolean(c.mandatory), dueDate: due, pathId });
    total.assigned += r.assigned;
    total.enrolled += r.enrolled;
    total.invited += r.invited;
    total.needsSeat += r.needsSeat;
  }
  return total;
}

/** New hires automatically get every onboarding path marked "assign to new hires". */
function applyOnboarding(companyId: string, memberId: string, by: string | null) {
  const company = one<Company>("SELECT * FROM companies WHERE id = ?", companyId);
  const user = by ? one<User>("SELECT * FROM users WHERE id = ?", by) : null;
  if (!company) return;
  for (const p of all<{ id: string }>("SELECT id FROM learning_paths WHERE company_id = ? AND kind = 'onboarding' AND auto_new_hires = 1", companyId))
    assignPath({ company, user: user ?? ({ id: null, name: company.name } as unknown as User) }, p.id, [memberId]);
}

// ---------------------------------------------------------------- live sessions and attendance

export type SessionRow = {
  id: string;
  title: string;
  course_slug: string;
  course: string | null;
  trainer_member_id: string | null;
  trainer: string | null;
  starts_at: string;
  mode: "onsite" | "virtual" | "hybrid";
  location: string;
  invited: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
};

export function sessionsOf(companyId: string, trainerMemberId?: string): SessionRow[] {
  return all<Omit<SessionRow, "course">>(
    `SELECT s.id, s.title, s.course_slug, s.trainer_member_id, t.name AS trainer, s.starts_at, s.mode, s.location,
       (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS invited,
       (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'present') AS present,
       (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'late') AS late,
       (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'absent') AS absent,
       (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'excused') AS excused
     FROM training_sessions s LEFT JOIN company_members t ON t.id = s.trainer_member_id
     WHERE s.company_id = ? ${trainerMemberId ? "AND s.trainer_member_id = ?" : ""} ORDER BY s.starts_at DESC`,
    companyId,
    ...(trainerMemberId ? [trainerMemberId] : []),
  ).map((s) => ({ ...s, course: s.course_slug ? (getCourse(s.course_slug)?.title ?? s.course_slug) : null }));
}

export function createSession(companyId: string, s: { title: string; courseSlug: string; trainerMemberId: string | null; startsAt: string; mode: SessionRow["mode"]; location: string; memberIds: string[] }) {
  const id = newId();
  tx(() => {
    run(
      "INSERT INTO training_sessions (id, company_id, title, course_slug, trainer_member_id, starts_at, mode, location, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id,
      companyId,
      s.title.trim(),
      s.courseSlug,
      s.trainerMemberId,
      s.startsAt,
      s.mode,
      s.location.trim(),
      now(),
    );
    for (const m of s.memberIds) run("INSERT OR IGNORE INTO attendance (session_id, member_id) VALUES (?, ?)", id, m);
  });
  return id;
}

export const sessionById = (companyId: string, id: string) => one<{ id: string; trainer_member_id: string | null; title: string }>("SELECT id, trainer_member_id, title FROM training_sessions WHERE id = ? AND company_id = ?", id, companyId) ?? null;

export function attendanceOf(sessionId: string) {
  return all<{ member_id: string; name: string; email: string; department: string | null; status: string }>(
    `SELECT a.member_id, m.name, m.email, d.name AS department, a.status FROM attendance a JOIN company_members m ON m.id = a.member_id
     LEFT JOIN departments d ON d.id = m.department_id WHERE a.session_id = ? ORDER BY m.name`,
    sessionId,
  );
}

export function markAttendance(sessionId: string, marks: Record<string, string>) {
  tx(() => {
    for (const [memberId, status] of Object.entries(marks))
      if (["invited", "present", "late", "absent", "excused"].includes(status))
        run("UPDATE attendance SET status = ?, marked_at = ? WHERE session_id = ? AND member_id = ?", status, now(), sessionId, memberId);
  });
}

export function deleteSession(companyId: string, id: string) {
  run("DELETE FROM training_sessions WHERE id = ? AND company_id = ?", id, companyId);
}

/** A member's sessions (upcoming and past) with their attendance. */
export function memberSessions(memberId: string) {
  return all<{ id: string; title: string; starts_at: string; mode: string; location: string; status: string; trainer: string | null }>(
    `SELECT s.id, s.title, s.starts_at, s.mode, s.location, a.status, t.name AS trainer FROM attendance a JOIN training_sessions s ON s.id = a.session_id
     LEFT JOIN company_members t ON t.id = s.trainer_member_id WHERE a.member_id = ? ORDER BY s.starts_at DESC`,
    memberId,
  );
}

// ---------------------------------------------------------------- pre / post assessments

export const ASSESSMENT_QUESTIONS = 10;
export type Assessment = { id: string; user_id: string; course_slug: string; kind: "pre" | "post"; question_ids: string; answers: string; correct: number | null; total: number; percent: number | null; created_at: string; submitted_at: string | null };

/** The pre-training check is taken once, before the training; the post-training check after every stage is passed. */
export function assessmentState(userId: string, course: Course) {
  const pre = one<Assessment>("SELECT * FROM assessments WHERE user_id = ? AND course_slug = ? AND kind = 'pre' AND submitted_at IS NOT NULL ORDER BY submitted_at LIMIT 1", userId, course.slug) ?? null;
  const post = one<Assessment>("SELECT * FROM assessments WHERE user_id = ? AND course_slug = ? AND kind = 'post' AND submitted_at IS NOT NULL ORDER BY percent DESC LIMIT 1", userId, course.slug) ?? null;
  const passed = one<{ n: number }>("SELECT COUNT(*) AS n FROM session_progress WHERE user_id = ? AND course_slug = ? AND quiz_passed_at IS NOT NULL", userId, course.slug)?.n ?? 0;
  return { pre, post, canPre: !pre, canPost: passed >= course.sessions.length };
}

/** Opens (or resumes) an assessment: questions drawn from the course's exam bank. */
export function openAssessment(userId: string, course: Course, kind: "pre" | "post"): Assessment {
  const open = one<Assessment>("SELECT * FROM assessments WHERE user_id = ? AND course_slug = ? AND kind = ? AND submitted_at IS NULL", userId, course.slug, kind);
  if (open) return open;
  const bank = [...course.exam.bank];
  for (let i = bank.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }
  const ids = bank.slice(0, Math.min(ASSESSMENT_QUESTIONS, bank.length)).map((q) => q.id);
  const id = newId();
  run("INSERT INTO assessments (id, user_id, course_slug, kind, question_ids, total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", id, userId, course.slug, kind, JSON.stringify(ids), ids.length, now());
  return one<Assessment>("SELECT * FROM assessments WHERE id = ?", id)!;
}

export function submitAssessment(a: Assessment, course: Course, answers: Record<string, number>) {
  if (a.submitted_at) return a;
  const ids: string[] = JSON.parse(a.question_ids);
  const byId = new Map(course.exam.bank.map((q) => [q.id, q]));
  const correct = ids.filter((id) => answers[id] !== undefined && answers[id] === byId.get(id)?.answer).length;
  const percent = Math.round((correct / ids.length) * 100);
  run("UPDATE assessments SET answers = ?, correct = ?, percent = ?, submitted_at = ? WHERE id = ? AND submitted_at IS NULL", JSON.stringify(answers), correct, percent, now(), a.id);
  return one<Assessment>("SELECT * FROM assessments WHERE id = ?", a.id)!;
}

// ---------------------------------------------------------------- analytics

export type Overview = ReturnType<typeof overview>;

export function overview(companyId: string, f: { department?: string; course?: string } = {}) {
  const rows = assignmentRows(companyId, f);
  const members = membersOf(companyId, { department: f.department });
  const depts = departmentsOf(companyId);
  const completed = rows.filter((r) => r.status === "completed");
  const scores = rows.map((r) => r.exam_best ?? r.stage_avg).filter((x): x is number => x != null);
  const pairs = rows.filter((r) => r.pre != null && r.post != null);
  const weekAgo30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const memberIds = members.map((m) => m.id);
  const att = memberIds.length
    ? (one<{ marked: number; attended: number }>(
        `SELECT SUM(status != 'invited') AS marked, SUM(status IN ('present', 'late')) AS attended FROM attendance WHERE member_id IN (${memberIds.map(() => "?").join(",")})`,
        ...memberIds,
      ) ?? { marked: 0, attended: 0 })
    : { marked: 0, attended: 0 };

  const byDept = [...depts.filter((d) => !f.department || d.id === f.department).map((d) => ({ id: d.id, name: d.name })), ...(!f.department || f.department === "none" ? [{ id: "none", name: "No department" }] : [])]
    .map((d) => {
      const rs = rows.filter((r) => (d.id === "none" ? !r.department_id : r.department_id === d.id));
      const done = rs.filter((r) => r.status === "completed").length;
      return { ...d, assigned: rs.length, completed: done, overdue: rs.filter((r) => r.overdue).length, pct: rs.length ? Math.round((done / rs.length) * 100) : 0, people: members.filter((m) => (d.id === "none" ? !m.department_id : m.department_id === d.id)).length };
    })
    .filter((d) => d.assigned > 0 || d.people > 0);

  // Completions per week for the last 8 weeks (Monday-based weeks).
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = new Date(Date.now() - (7 - i) * 7 * 864e5);
    const start = new Date(end.getTime() - 7 * 864e5);
    const label = start.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const n = completed.filter((r) => r.completed_at && r.completed_at >= start.toISOString() && r.completed_at < end.toISOString()).length;
    return { label, n };
  });

  const courses = [...new Set(rows.map((r) => r.course_slug))].map((slug) => {
    const rs = rows.filter((r) => r.course_slug === slug);
    const pp = rs.filter((r) => r.pre != null && r.post != null);
    return {
      slug,
      title: rs[0].course,
      assigned: rs.length,
      completed: rs.filter((r) => r.status === "completed").length,
      pre: pp.length ? Math.round(pp.reduce((n, r) => n + (r.pre ?? 0), 0) / pp.length) : null,
      post: pp.length ? Math.round(pp.reduce((n, r) => n + (r.post ?? 0), 0) / pp.length) : null,
      pairs: pp.length,
    };
  });

  const kpis = {
    employees: members.length,
    registered: members.filter((m) => m.registered).length,
    active30: members.filter((m) => m.last_active_day && m.last_active_day >= weekAgo30).length,
    assignments: rows.length,
    completed: completed.length,
    completionRate: rows.length ? Math.round((completed.length / rows.length) * 100) : 0,
    inProgress: rows.filter((r) => r.status === "in_progress").length,
    notStarted: rows.filter((r) => r.status === "not_started").length,
    overdue: rows.filter((r) => r.overdue).length,
    mandatoryOverdue: rows.filter((r) => r.overdue && r.mandatory).length,
    avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    improvement: pairs.length ? Math.round(pairs.reduce((n, r) => n + ((r.post ?? 0) - (r.pre ?? 0)), 0) / pairs.length) : null,
    certificates: completed.length,
    attendanceRate: att.marked ? Math.round(((att.attended ?? 0) / att.marked) * 100) : null,
    needsSeat: rows.filter((r) => r.needs_seat).length,
  };

  const insights: { tone: "good" | "warn" | "info"; text: string; href?: string; cta?: string }[] = [];
  if (kpis.mandatoryOverdue) insights.push({ tone: "warn", text: `${kpis.mandatoryOverdue} mandatory training${kpis.mandatoryOverdue === 1 ? " is" : "s are"} overdue.`, href: "/company/assign?status=overdue", cta: "Review and send reminders" });
  const weakest = byDept.filter((d) => d.assigned >= 2).sort((a, b) => a.pct - b.pct)[0];
  if (weakest && weakest.pct < 50) insights.push({ tone: "warn", text: `${weakest.name} has the lowest completion rate (${weakest.pct}%).`, href: `/company?department=${weakest.id}`, cta: "Focus on this department" });
  if (kpis.notStarted >= 3) insights.push({ tone: "info", text: `${kpis.notStarted} assigned trainings have not been started yet.`, href: "/company/assign?status=not_started", cta: "See who" });
  const unregistered = members.filter((m) => !m.registered).length;
  if (unregistered) insights.push({ tone: "info", text: `${unregistered} employee${unregistered === 1 ? " has" : "s have"} not created an account yet.`, href: "/company/employees?registered=0", cta: "View list" });
  if (kpis.needsSeat) insights.push({ tone: "warn", text: `${kpis.needsSeat} assignment${kpis.needsSeat === 1 ? " is" : "s are"} waiting for a seat.`, href: "/company/settings#seats", cta: "Buy seats" });
  const newHires = members.filter((m) => m.is_new_hire && !rows.some((r) => r.member_id === m.id)).length;
  if (newHires) insights.push({ tone: "info", text: `${newHires} new hire${newHires === 1 ? " has" : "s have"} no training assigned.`, href: "/company/paths", cta: "Set up onboarding" });
  if (kpis.improvement != null && kpis.improvement > 0) insights.push({ tone: "good", text: `Assessment scores improve by ${kpis.improvement} points on average after training.`, href: "/company/assessments", cta: "See the comparison" });
  const best = byDept.filter((d) => d.assigned >= 2).sort((a, b) => b.pct - a.pct)[0];
  if (best && best.pct >= 70) insights.push({ tone: "good", text: `${best.name} leads with ${best.pct}% completion.` });
  if (!rows.length) insights.push({ tone: "info", text: "No training assigned yet. Add your employees, then assign a course or an onboarding path.", href: "/company/employees", cta: "Add employees" });

  return { kpis, byDept, weeks, courses, insights, rows };
}

// ---------------------------------------------------------------- reminders

/**
 * E-mails employees about pending assigned training: overdue, due within 7 days, or mandatory and not started for 7
 * days. At most one reminder per assignment every 3 days. With a company id, only that company (the "Send reminders
 * now" button); otherwise every company (the daily cron job).
 */
export async function sendTrainingReminders(companyId?: string) {
  const threeDaysAgo = new Date(Date.now() - 3 * 864e5).toISOString();
  const soon = addDays(7);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const companies = companyId ? [companyId] : all<{ id: string }>("SELECT DISTINCT company_id AS id FROM assignments").map((c) => c.id);
  let sent = 0;
  for (const id of companies) {
    const company = one<Company>("SELECT * FROM companies WHERE id = ?", id);
    if (!company || company.status !== "approved") continue;
    const due = assignmentRows(id).filter(
      (r) =>
        r.status !== "completed" &&
        (r.overdue || (r.due_date && r.due_date <= soon) || (r.mandatory && r.status === "not_started" && r.created_at < weekAgo)) &&
        !one("SELECT 1 FROM assignments WHERE id = ? AND last_reminded_at > ?", r.id, threeDaysAgo),
    );
    for (const r of due) {
      const when = r.overdue ? `was due on <b>${r.due_date}</b>` : r.due_date ? `is due on <b>${r.due_date}</b>` : "is waiting for you";
      const ok = await sendMail(
        r.email,
        `${r.overdue ? "Overdue" : "Reminder"}: ${r.course}`,
        `<p>Assalam-o-Alaikum ${esc(r.name.split(" ")[0])},</p><p>Your ${r.mandatory ? "<b>mandatory</b> " : ""}training <b>${esc(r.course)}</b> from <b>${esc(company.name)}</b> ${when}. You have completed ${r.stages_passed} of ${r.stages_total} stages.</p>${button(`${SITE_URL}/learn/${r.course_slug}`, "Continue my training")}`,
      );
      run("UPDATE assignments SET last_reminded_at = ? WHERE id = ?", now(), r.id);
      if (ok) sent++;
    }
  }
  return { sent };
}

/** The employee's view: their assignments (with status) and onboarding paths. */
export function myTraining(user: User) {
  const member = memberOfUser(user);
  if (!member) return null;
  const company = one<Company>("SELECT * FROM companies WHERE id = ?", member.company_id);
  if (!company || company.status !== "approved") return null;
  return { member, company, rows: assignmentRows(company.id, { member: member.id }), sessions: memberSessions(member.id) };
}
