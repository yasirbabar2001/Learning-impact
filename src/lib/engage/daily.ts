import "server-only";
import { all, now, one, run } from "../db";
import { freeCatalog, studentCatalog } from "../courses/catalog";
import { awardXp, grantBadge } from "../portal/game";

/** Today's Learning Challenge: one question a day, the same for everyone, drawn from the free courses' lesson checks. */
export const DAILY_XP = { correct: 20, tried: 5 } as const;

export type DailyQuestion = {
  ref: string;
  day: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  course: { slug: string; title: string; stage: string; color: string };
};

/** Pakistan date (YYYY-MM-DD), so the question changes at local midnight. */
export const pkDay = (at = Date.now()) => new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

function pool(): DailyQuestion[] {
  const out: DailyQuestion[] = [];
  for (const c of [...studentCatalog(), ...freeCatalog()]) {
    if (!c.available || !c.course) continue;
    c.course.sessions.forEach((s, si) =>
      s.cards.forEach((card, ci) => {
        if (card.type !== "check") return;
        out.push({
          ref: `${c.slug}:${s.id}:${ci}`,
          day: "",
          question: card.question,
          options: card.options,
          answer: card.answer,
          explanation: card.explanation,
          course: { slug: c.slug, title: c.title, stage: `Stage ${si + 1}: ${s.title}`, color: c.color },
        });
      }),
    );
  }
  return out.sort((a, b) => a.ref.localeCompare(b.ref));
}

/** The question for a given day. A large prime step walks the whole pool before any question repeats. */
export function dailyQuestion(day = pkDay()): DailyQuestion | null {
  const qs = pool();
  if (!qs.length) return null;
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5);
  let step = 7919 % qs.length || 1;
  while (gcd(step, qs.length) !== 1) step++;
  return { ...qs[(n * step) % qs.length], day };
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Strips the answer so the question can be sent to the browser before it is answered. */
export const publicQuestion = (q: DailyQuestion) => ({ ref: q.ref, day: q.day, question: q.question, options: q.options, course: q.course });

export type DailyAnswer = { day: string; question_ref: string; choice: number; correct: number; created_at: string };

export const dailyAnswerOf = (userId: string, day = pkDay()) => one<DailyAnswer>("SELECT * FROM daily_answers WHERE user_id = ? AND day = ?", userId, day) ?? null;

/** Consecutive days (ending today, or yesterday if today is not played yet) on which the learner played. */
export function dailyStreak(userId: string): number {
  const days = new Set(all<{ day: string }>("SELECT day FROM daily_answers WHERE user_id = ? ORDER BY day DESC LIMIT 400", userId).map((r) => r.day));
  let at = Date.now();
  if (!days.has(pkDay(at))) at -= 864e5;
  let n = 0;
  while (days.has(pkDay(at))) {
    n++;
    at -= 864e5;
  }
  return n;
}

export function dailyStats(userId: string) {
  const r = one<{ played: number; right: number }>("SELECT COUNT(*) AS played, COALESCE(SUM(correct), 0) AS right FROM daily_answers WHERE user_id = ?", userId);
  return { played: r?.played ?? 0, correct: r?.right ?? 0, streak: dailyStreak(userId) };
}

/** Records a signed-in learner's answer (once a day), awards XP and keeps the learning streak. */
export function answerDaily(userId: string, q: DailyQuestion, choice: number) {
  const existing = dailyAnswerOf(userId, q.day);
  if (existing) return { already: true, correct: Boolean(existing.correct), choice: existing.choice, xp: 0 };
  const correct = choice === q.answer;
  run("INSERT OR IGNORE INTO daily_answers (user_id, day, question_ref, choice, correct, created_at) VALUES (?, ?, ?, ?, ?, ?)", userId, q.day, q.ref, choice, correct ? 1 : 0, now());
  const xp = awardXp(userId, `daily:${q.day}`, correct ? "Today's Learning Challenge: correct answer" : "Today's Learning Challenge: played", correct ? DAILY_XP.correct : DAILY_XP.tried);
  if (dailyStreak(userId) >= 7) grantBadge(userId, "daily-7");
  return { already: false, correct, choice, xp };
}
