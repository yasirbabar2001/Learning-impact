"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCourse } from "../courses/catalog";
import { one, run } from "../db";
import { readSheet, sheetDate } from "../xlsx-read";
import { requireUser } from "../portal/auth";
import {
  addPathCourse,
  assignCourse,
  assignPath,
  assessmentState,
  createPath,
  createSession,
  deleteDepartment,
  deletePath,
  deleteSession,
  departmentId,
  importMembers,
  markAttendance,
  memberById,
  membersOf,
  openAssessment,
  removeAssignment,
  removePathCourse,
  renameDepartment,
  requireLms,
  sendTrainingReminders,
  sessionById,
  setMemberStatus,
  submitAssessment,
  targetMembers,
  upsertMember,
  MANAGERS,
  type AssignOutcome,
  type Assessment,
  type LmsRole,
} from "../portal/lms";

export type LmsState = { ok?: boolean; message?: string; errors?: string[] };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const list = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);
const refresh = () => revalidatePath("/company", "layout");

const outcomeText = (o: AssignOutcome) =>
  `${o.assigned} assignment(s) saved: ${o.enrolled} ready to start${o.invited ? `, ${o.invited} invited by e-mail (not registered yet)` : ""}${o.needsSeat ? `, ${o.needsSeat} waiting for a seat (buy more seats in Settings)` : ""}.`;

// ---------------------------------------------------------------- employees

export async function saveEmployee(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { message: "Enter a valid e-mail address." };
  if (name.length < 2) return { message: "Enter the employee's name." };
  let role = str(fd, "role") as LmsRole;
  if (!["employee", "trainer", "hr"].includes(role)) role = "employee";
  if (role === "hr" && a.role !== "admin") role = "employee"; // only the Company Admin appoints HR Managers
  const outcome = upsertMember(
    a.company.id,
    {
      email,
      name,
      employee_no: str(fd, "employee_no"),
      job_title: str(fd, "job_title"),
      department: str(fd, "department"),
      role,
      is_new_hire: fd.get("is_new_hire") === "on",
      hire_date: str(fd, "hire_date"),
    },
    a.user.id,
  );
  refresh();
  return { ok: true, message: outcome === "created" ? `${name} added.` : `${name} updated.` };
}

export async function setEmployeeStatus(fd: FormData) {
  const a = await requireLms(MANAGERS);
  setMemberStatus(a.company.id, str(fd, "id"), str(fd, "status") === "left" ? "left" : "active");
  refresh();
}

export async function changeEmployee(fd: FormData) {
  const a = await requireLms(MANAGERS);
  const m = memberById(a.company.id, str(fd, "id"));
  if (!m) return;
  let role = (str(fd, "role") || m.role) as LmsRole;
  if (m.role === "admin") role = "admin";
  else if (role === "admin" || (role === "hr" && a.role !== "admin")) role = m.role;
  const dept = fd.has("department_id") ? str(fd, "department_id") || null : m.department_id;
  run("UPDATE company_members SET role = ?, department_id = ? WHERE id = ?", role, dept, m.id);
  refresh();
}

export async function importEmployees(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { message: "Choose an Excel (.xlsx) or CSV file." };
  if (file.size > 5 * 1024 * 1024) return { message: "The file is larger than 5 MB." };
  let rows: string[][];
  try {
    rows = readSheet(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch {
    return { message: "We could not read this file. Save it as .xlsx or .csv and try again." };
  }
  const r = importMembers(a.company.id, rows, a.user.id, sheetDate);
  refresh();
  return {
    ok: r.created + r.updated > 0,
    message: `${r.created} employee(s) added, ${r.updated} updated${r.errors.length ? `, ${r.errors.length} row(s) skipped` : ""}.`,
    errors: r.errors.slice(0, 20),
  };
}

// ---------------------------------------------------------------- departments

export async function addDepartment(fd: FormData) {
  const a = await requireLms(MANAGERS);
  departmentId(a.company.id, str(fd, "name"));
  refresh();
}
export async function renameDepartmentAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  renameDepartment(a.company.id, str(fd, "id"), str(fd, "name"));
  refresh();
}
export async function deleteDepartmentAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  deleteDepartment(a.company.id, str(fd, "id"));
  refresh();
}

// ---------------------------------------------------------------- assignments

export async function assignTraining(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const slug = str(fd, "slug");
  if (!getCourse(slug)) return { message: "Choose a course." };
  const ids = targetMembers(a.company.id, list(fd, "members"), list(fd, "departments"), fd.get("everyone") === "on");
  if (!ids.length) return { message: "Choose at least one employee or department." };
  const due = str(fd, "due");
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { message: "Enter a valid due date." };
  const o = assignCourse(a, ids, slug, { mandatory: str(fd, "mandatory") !== "optional", dueDate: due });
  refresh();
  return { ok: true, message: outcomeText(o) };
}

export async function unassign(fd: FormData) {
  const a = await requireLms(MANAGERS);
  removeAssignment(a.company.id, str(fd, "id"));
  refresh();
}

export async function remindNow(): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const r = await sendTrainingReminders(a.company.id);
  refresh();
  return { ok: true, message: r.sent ? `${r.sent} reminder e-mail(s) sent.` : "No reminders due right now (each employee is reminded at most every 3 days)." };
}

// ---------------------------------------------------------------- learning paths

export async function createPathAction(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const name = str(fd, "name");
  if (name.length < 3) return { message: "Give the learning path a name." };
  const id = createPath(a.company.id, {
    name,
    description: str(fd, "description"),
    kind: str(fd, "kind") === "onboarding" ? "onboarding" : "custom",
    autoNewHires: fd.get("auto") === "on",
    dueDays: Number(str(fd, "due_days")) || 30,
  });
  for (const slug of list(fd, "courses")) addPathCourse(a.company.id, id, slug, true);
  refresh();
  return { ok: true, message: `Learning path "${name}" created.` };
}

export async function addPathCourseAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  addPathCourse(a.company.id, str(fd, "path"), str(fd, "slug"), str(fd, "mandatory") !== "optional");
  refresh();
}
export async function removePathCourseAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  removePathCourse(a.company.id, str(fd, "path"), str(fd, "slug"));
  refresh();
}
export async function deletePathAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  deletePath(a.company.id, str(fd, "path"));
  refresh();
}

export async function assignPathAction(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const ids = targetMembers(a.company.id, list(fd, "members"), list(fd, "departments"), fd.get("everyone") === "on");
  if (fd.get("newhires") === "on") {
    for (const m of membersOf(a.company.id)) if (m.is_new_hire) ids.push(m.id);
  }
  if (!ids.length) return { message: "Choose employees, departments or new hires." };
  const o = assignPath(a, str(fd, "path"), ids);
  refresh();
  return { ok: true, message: outcomeText(o) };
}

// ---------------------------------------------------------------- live sessions and attendance

export async function createSessionAction(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(MANAGERS);
  const title = str(fd, "title");
  const date = str(fd, "date");
  if (title.length < 3) return { message: "Give the session a title." };
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return { message: "Choose the session date." };
  const ids = targetMembers(a.company.id, list(fd, "members"), list(fd, "departments"), fd.get("everyone") === "on");
  const mode = (["onsite", "virtual", "hybrid"].includes(str(fd, "mode")) ? str(fd, "mode") : "onsite") as "onsite" | "virtual" | "hybrid";
  createSession(a.company.id, {
    title,
    courseSlug: getCourse(str(fd, "slug")) ? str(fd, "slug") : "",
    trainerMemberId: memberById(a.company.id, str(fd, "trainer")) ? str(fd, "trainer") : null,
    startsAt: `${date}${str(fd, "time") ? `T${str(fd, "time")}` : ""}`,
    mode,
    location: str(fd, "location"),
    memberIds: ids,
  });
  refresh();
  return { ok: true, message: `Session "${title}" scheduled with ${ids.length} participant(s).` };
}

/** Trainers mark attendance for their own sessions; Company Admins and HR Managers for any. */
export async function saveAttendance(fd: FormData) {
  const a = await requireLms(["admin", "hr", "trainer"]);
  const s = sessionById(a.company.id, str(fd, "session"));
  if (!s || (a.role === "trainer" && s.trainer_member_id !== a.member.id)) return;
  const marks: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("m:")) marks[k.slice(2)] = String(v);
  markAttendance(s.id, marks);
  refresh();
}

export async function deleteSessionAction(fd: FormData) {
  const a = await requireLms(MANAGERS);
  deleteSession(a.company.id, str(fd, "session"));
  refresh();
}

// ---------------------------------------------------------------- company profile (Company Admin)

export async function saveCompanyProfile(_: LmsState, fd: FormData): Promise<LmsState> {
  const a = await requireLms(["admin"]);
  const name = str(fd, "name");
  if (name.length < 2) return { message: "Enter the company name." };
  run(
    "UPDATE companies SET name = ?, industry = ?, city = ?, address = ?, employees = ?, phone = ? WHERE id = ?",
    name,
    str(fd, "industry"),
    str(fd, "city"),
    str(fd, "address"),
    str(fd, "employees"),
    str(fd, "phone"),
    a.company.id,
  );
  refresh();
  return { ok: true, message: "Company profile saved." };
}

// ---------------------------------------------------------------- employee: pre / post assessments

export async function startAssessment(fd: FormData) {
  const slug = str(fd, "slug");
  const kind = str(fd, "kind") === "post" ? "post" : "pre";
  const user = await requireUser(`/learn/${slug}/assessment/${kind}`);
  const course = getCourse(slug);
  if (!course) redirect("/learn");
  const st = assessmentState(user.id, course);
  if ((kind === "pre" && !st.canPre) || (kind === "post" && !st.canPost)) redirect(`/learn/${slug}`);
  openAssessment(user.id, course, kind);
  redirect(`/learn/${slug}/assessment/${kind}`);
}

export async function finishAssessment(fd: FormData) {
  const slug = str(fd, "slug");
  const kind = str(fd, "kind") === "post" ? "post" : "pre";
  const user = await requireUser(`/learn/${slug}`);
  const course = getCourse(slug);
  if (!course) redirect("/learn");
  const a = one<Assessment>("SELECT * FROM assessments WHERE user_id = ? AND course_slug = ? AND kind = ? AND submitted_at IS NULL", user.id, slug, kind);
  if (a) {
    const answers: Record<string, number> = {};
    for (const id of JSON.parse(a.question_ids) as string[]) {
      const v = fd.get(`q:${id}`);
      if (v !== null && /^[0-3]$/.test(String(v))) answers[id] = Number(v);
    }
    submitAssessment(a, course, answers);
  }
  redirect(`/learn/${slug}/assessment/${kind}?done=1`);
}
