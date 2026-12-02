import "server-only";
import { getCourse } from "../courses/catalog";
import { all } from "../db";
import type { User } from "./auth";
import { syncCertificates } from "./learning";

export type ProgressRow = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  organisation: string;
  slug: string;
  course: string;
  color: string;
  total: number;
  lessons: number;
  passed: number;
  stages: { title: string; lesson: boolean; passed: boolean; best: number; of: number }[];
  access: "Enrolled" | "Team" | "Free / trial" | "Free (students)";
  lastActive: string;
  examBest: number | null;
  examAttempts: number;
  certificates: { code: string; kind: string; percent: number; issued_at: string }[];
};

export type ProgressFilter = { q?: string; course?: string; status?: string };

/**
 * Every learner's progress, one row per learner and course they have started: stages passed, stage-test scores, exam
 * results and certificates. Opening the page also issues any Certificate of Completion already earned.
 */
export function adminProgress(f: ProgressFilter): ProgressRow[] {
  const like = `%${(f.q ?? "").trim()}%`;
  const pairs = all<{ user_id: string; course_slug: string; last: string }>(
    `SELECT p.user_id, p.course_slug, MAX(p.updated_at) AS last FROM session_progress p JOIN users u ON u.id = p.user_id
     WHERE (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.organisation LIKE ?) ${f.course ? "AND p.course_slug = ?" : ""}
     GROUP BY p.user_id, p.course_slug ORDER BY last DESC LIMIT 500`,
    like,
    like,
    like,
    like,
    ...(f.course ? [f.course] : []),
  );
  if (!pairs.length) return [];
  const ids = [...new Set(pairs.map((p) => p.user_id))];
  const marks = ids.map(() => "?").join(",");
  const users = new Map(all<User>(`SELECT * FROM users WHERE id IN (${marks})`, ...ids).map((u) => [u.id, u]));

  // Catch up certificates for learners who have passed every stage (no approval step), before reading them.
  for (const u of users.values()) syncCertificates(u);

  const progress = all<{ user_id: string; course_slug: string; session_id: string; lesson_done_at: string | null; quiz_best: number; quiz_passed_at: string | null }>(
    `SELECT user_id, course_slug, session_id, lesson_done_at, quiz_best, quiz_passed_at FROM session_progress WHERE user_id IN (${marks})`,
    ...ids,
  );
  const enrolled = all<{ user_id: string; course_slug: string; source: string }>(`SELECT user_id, course_slug, source FROM enrollments WHERE user_id IN (${marks})`, ...ids);
  const exams = all<{ user_id: string; course_slug: string; best: number | null; n: number }>(
    `SELECT user_id, course_slug, MAX(percent) AS best, COUNT(*) AS n FROM exam_attempts WHERE submitted_at IS NOT NULL AND user_id IN (${marks}) GROUP BY user_id, course_slug`,
    ...ids,
  );
  const certs = all<{ user_id: string; course_slug: string; code: string; kind: string; percent: number; issued_at: string }>(
    `SELECT user_id, course_slug, code, kind, percent, issued_at FROM certificates WHERE revoked_at IS NULL AND user_id IN (${marks}) ORDER BY issued_at`,
    ...ids,
  );
  const key = (u: string, c: string) => `${u}|${c}`;

  const rows: ProgressRow[] = [];
  for (const pair of pairs) {
    const u = users.get(pair.user_id);
    const course = getCourse(pair.course_slug);
    if (!u || !course) continue;
    const mine = progress.filter((p) => p.user_id === u.id && p.course_slug === course.slug);
    const stages = course.sessions.map((s) => {
      const r = mine.find((p) => p.session_id === s.id);
      return { title: s.stage, lesson: Boolean(r?.lesson_done_at), passed: Boolean(r?.quiz_passed_at), best: r?.quiz_best ?? 0, of: s.quiz.length };
    });
    const enr = enrolled.find((e) => e.user_id === u.id && e.course_slug === course.slug);
    const exam = exams.find((e) => key(e.user_id, e.course_slug) === key(u.id, course.slug));
    rows.push({
      userId: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      organisation: u.organisation,
      slug: course.slug,
      course: course.title,
      color: course.quest.color,
      total: stages.length,
      lessons: stages.filter((s) => s.lesson).length,
      passed: stages.filter((s) => s.passed).length,
      stages,
      access: course.allFree ? "Free (students)" : enr ? (enr.source === "admin" && u.is_team ? "Team" : "Enrolled") : "Free / trial",
      lastActive: pair.last,
      examBest: exam?.best ?? null,
      examAttempts: exam?.n ?? 0,
      certificates: certs.filter((c) => c.user_id === u.id && c.course_slug === course.slug),
    });
  }
  if (f.status === "done") return rows.filter((r) => r.passed === r.total);
  if (f.status === "active") return rows.filter((r) => r.passed < r.total);
  if (f.status === "certified") return rows.filter((r) => r.certificates.length > 0);
  return rows;
}
