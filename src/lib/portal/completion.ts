import "server-only";
import { all, now, one, run } from "../db";
import type { Course } from "../courses/schema";
import { newId } from "./auth";
import { certCode } from "./exam";
import { awardXp, grantBadge, XP } from "./game";

/** How many opening stages of a course are free (1 for most; the Basic level of a Free & Premium course). */
export const freeStagesOf = (course: Pick<Course, "freeStages">) => course.freeStages ?? 1;

/** True for courses whose Basic level is free with a certificate, and whose Advanced level is the Premium upgrade. */
export const isFreePremium = (course: Pick<Course, "freeStages"> | null | undefined) => Boolean(course?.freeStages);

type Row = { session_id: string; quiz_best: number; quiz_passed_at: string | null };

/** The learner's stage-test results for a course, keyed by stage id. */
function stageResults(userId: string, slug: string) {
  return new Map(
    all<Row>("SELECT session_id, quiz_best, quiz_passed_at FROM session_progress WHERE user_id = ? AND course_slug = ?", userId, slug).map((r) => [r.session_id, r]),
  );
}

/** Issues a certificate of the given kind unless the learner already has one. Score: average of best stage-test results. */
function issue(userId: string, course: Course, kind: "completion" | "course", stages: Course["sessions"], results: Map<string, Row>): string | null {
  if (stages.some((s) => !results.get(s.id)?.quiz_passed_at)) return null;
  if (one<{ id: string }>("SELECT id FROM certificates WHERE user_id = ? AND course_slug = ? AND kind = ?", userId, course.slug, kind)) return null;
  const holder = one<{ name: string }>("SELECT name FROM users WHERE id = ?", userId)?.name ?? "";
  const best = stages.reduce((n, s) => n + (results.get(s.id)?.quiz_best ?? 0), 0);
  const total = stages.reduce((n, s) => n + s.quiz.length, 0);
  const percent = Math.min(100, Math.round((best / Math.max(1, total)) * 100));
  const code = certCode();
  run(
    "INSERT INTO certificates (id, code, user_id, course_slug, attempt_id, holder_name, percent, issued_at, kind) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)",
    newId(),
    code,
    userId,
    course.slug,
    holder,
    percent,
    now(),
    kind,
  );
  const label = kind === "course" ? "Certificate of Completion (all stages)" : "Certificate of Completion";
  awardXp(userId, `${kind}:${course.slug}`, `${label}: ${course.title}`, XP.quizPass);
  grantBadge(userId, "boss-slayer");
  return code;
}

/**
 * Issues the certificates a learner has earned, with no approval step:
 * - Free & Premium courses: the Basic-level Certificate of Completion once every free stage test is passed;
 * - every course: the Certificate of Completion (all stages) once every stage test is passed.
 * The final exam still awards the separate verified certificate. Returns the newest code issued, if any.
 */
export function issueCompletionIfDone(userId: string, course: Course): string | null {
  const results = stageResults(userId, course.slug);
  let code: string | null = null;
  if (course.freeStages) code = issue(userId, course, "completion", course.sessions.slice(0, course.freeStages), results) ?? code;
  code = issue(userId, course, "course", course.sessions, results) ?? code;
  return code;
}
