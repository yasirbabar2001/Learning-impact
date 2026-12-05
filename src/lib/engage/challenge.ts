import "server-only";
import { all, now, one, run, tx } from "../db";
import { newId } from "../portal/auth";
import { certCode } from "../portal/exam";
import { awardXp, grantBadge } from "../portal/game";
import { CHALLENGE_DAYS, CHALLENGE_SLUG, CHALLENGE_TITLE } from "./challenge-days";
import { logEvent } from "./events";
import { pkDay } from "./daily";

export const CHALLENGE_XP = { day: 15, finish: 300 } as const;

type Run = { user_id: string; started_at: string; completed_at: string | null; certificate_code: string | null };
type DoneDay = { day: number; choice: number; correct: number; reflection: string; done_at: string };

export const challengeRun = (userId: string) => one<Run>("SELECT * FROM challenge_runs WHERE user_id = ?", userId) ?? null;

/** Days since the learner started, counted in Pakistan calendar days (day 1 = the start date). */
function calendarDay(startedAt: string) {
  const start = Date.parse(`${pkDay(Date.parse(startedAt))}T00:00:00Z`);
  const today = Date.parse(`${pkDay()}T00:00:00Z`);
  return Math.floor((today - start) / 864e5) + 1;
}

export function challengeState(userId: string) {
  const r = challengeRun(userId);
  if (!r) return null;
  const done = all<DoneDay>("SELECT day, choice, correct, reflection, done_at FROM challenge_days WHERE user_id = ? ORDER BY day", userId);
  const doneSet = new Set(done.map((d) => d.day));
  // One new day unlocks each calendar day; missed days stay open to catch up, so nobody is locked out.
  const unlocked = Math.min(30, Math.max(1, calendarDay(r.started_at)));
  const next = CHALLENGE_DAYS.find((d) => !doneSet.has(d.day) && d.day <= unlocked)?.day ?? null;
  const today = pkDay();
  return {
    run: r,
    done,
    doneSet,
    unlocked,
    next,
    count: done.length,
    doneToday: done.some((d) => pkDay(Date.parse(d.done_at)) === today),
    correct: done.filter((d) => d.correct).length,
  };
}

export function startChallenge(userId: string) {
  if (challengeRun(userId)) return false;
  run("INSERT OR IGNORE INTO challenge_runs (user_id, started_at) VALUES (?, ?)", userId, now());
  logEvent("challenge.start", "", userId);
  return true;
}

/** Marks a day done (the check question can be right or wrong; the explanation teaches either way). */
export function completeDay(userId: string, day: number, choice: number, reflection: string) {
  const s = challengeState(userId);
  const d = CHALLENGE_DAYS.find((x) => x.day === day);
  if (!s || !d) return { ok: false as const, error: "Start the challenge first." };
  if (day > s.unlocked) return { ok: false as const, error: `Day ${day} opens on day ${day} of your challenge.` };
  if (s.doneSet.has(day)) return { ok: true as const, correct: s.done.find((x) => x.day === day)!.correct === 1, xp: 0, certificate: s.run.certificate_code };
  const correct = choice === d.answer;
  run(
    "INSERT OR IGNORE INTO challenge_days (user_id, day, choice, correct, reflection, done_at) VALUES (?, ?, ?, ?, ?, ?)",
    userId,
    day,
    choice,
    correct ? 1 : 0,
    reflection.trim().slice(0, 600),
    now(),
  );
  const xp = awardXp(userId, `challenge30:${day}`, `30-Day Learning Challenge: day ${day}`, CHALLENGE_XP.day);
  logEvent("challenge.day", String(day), userId);
  const certificate = finishIfDone(userId);
  return { ok: true as const, correct, xp, certificate };
}

/** After day 30 (all days done), issues the challenge certificate: no approval step. */
function finishIfDone(userId: string): string | null {
  return tx(() => {
    const r = challengeRun(userId);
    if (!r) return null;
    if (r.certificate_code) return r.certificate_code;
    const n = one<{ n: number; right: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(correct), 0) AS right FROM challenge_days WHERE user_id = ?", userId);
    if ((n?.n ?? 0) < CHALLENGE_DAYS.length) return null;
    const holder = one<{ name: string }>("SELECT name FROM users WHERE id = ?", userId)?.name ?? "";
    const existing = one<{ code: string }>("SELECT code FROM certificates WHERE user_id = ? AND course_slug = ? AND kind = 'challenge'", userId, CHALLENGE_SLUG);
    const code = existing?.code ?? certCode();
    if (!existing) {
      run(
        "INSERT INTO certificates (id, code, user_id, course_slug, attempt_id, holder_name, percent, issued_at, kind) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'challenge')",
        newId(),
        code,
        userId,
        CHALLENGE_SLUG,
        holder,
        Math.round(((n?.right ?? 0) / CHALLENGE_DAYS.length) * 100),
        now(),
      );
    }
    run("UPDATE challenge_runs SET completed_at = ?, certificate_code = ? WHERE user_id = ?", now(), code, userId);
    awardXp(userId, "challenge30:finish", `${CHALLENGE_TITLE} completed`, CHALLENGE_XP.finish);
    grantBadge(userId, "challenge-30");
    logEvent("challenge.complete", "", userId);
    return code;
  });
}
