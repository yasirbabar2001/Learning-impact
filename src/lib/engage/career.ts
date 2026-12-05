import "server-only";
import { all, now, run } from "../db";
import { catalogEntry } from "../courses/catalog";
import { newId } from "../portal/auth";
import { awardXp, grantBadge } from "../portal/game";
import { AREAS, GOALS, INTERESTS, SKILLS, STAGES, TIME, type CareerAnswers } from "./career-questions";

const GOAL_AREAS: Record<string, string[]> = {
  "first-job": ["career", "communication"],
  grades: ["study"],
  grow: ["communication", "digital"],
  switch: ["career", "digital"],
  "earn-online": ["freelance", "creative"],
  lead: ["leadership", "composure"],
};
const INTEREST_AREAS: Record<string, string[]> = {
  communication: ["communication"],
  creative: ["creative"],
  digital: ["digital"],
  ai: ["ai"],
  sales: ["sales"],
  leadership: ["leadership"],
  banking: ["banking"],
  people: ["people"],
  study: ["study"],
};

export type CareerCourse = { slug: string; title: string; color: string; access: "free" | "basic-free" | "paid"; area: string };
export type CareerResult = {
  areas: { id: string; title: string; why: string }[];
  courses: CareerCourse[];
  plan: string;
};

/** Checks the submitted answers against the known options. */
export function validAnswers(a: CareerAnswers): boolean {
  return (
    STAGES.some((s) => s.id === a.stage) &&
    GOALS.some((g) => g.id === a.goal) &&
    Array.isArray(a.interests) &&
    a.interests.length >= 1 &&
    a.interests.length <= 3 &&
    a.interests.every((i) => INTERESTS.some((x) => x.id === i)) &&
    SKILLS.every((s) => Number.isInteger(a.skills?.[s.id]) && a.skills[s.id] >= 1 && a.skills[s.id] <= 4) &&
    TIME.some((t) => t.id === a.time)
  );
}

/** Scores interests, goal, stage and confidence into three focus areas and the courses that teach them, free first. */
export function scoreCareer(a: CareerAnswers): CareerResult {
  const score = new Map<string, number>();
  const add = (area: string, n: number) => score.set(area, (score.get(area) ?? 0) + n);
  for (const i of a.interests) for (const area of INTEREST_AREAS[i] ?? []) add(area, 3);
  for (const area of GOAL_AREAS[a.goal] ?? []) add(area, 3);
  for (const s of SKILLS) if (a.skills[s.id] <= 2) add(s.area, a.skills[s.id] === 1 ? 2 : 1);
  if (a.stage === "school" || a.stage === "university") add("study", 1);
  if (a.stage === "university" || a.stage === "graduate") add("career", 2);
  if (a.stage === "experienced") add("leadership", 1);
  if (a.stage === "independent") add("freelance", 1);
  const order = Object.keys(AREAS);
  const top = [...score.entries()].sort((x, y) => y[1] - x[1] || order.indexOf(x[0]) - order.indexOf(y[0])).slice(0, 3).map(([id]) => id);

  const student = a.stage === "school" || a.stage === "university";
  const seen = new Set<string>();
  const courses: CareerCourse[] = [];
  for (const area of top) {
    for (const slug of AREAS[area].courses) {
      if (seen.has(slug)) continue;
      const e = catalogEntry(slug);
      if (!e?.available || !e.course) continue;
      seen.add(slug);
      const access = e.course.allFree ? "free" : e.course.freeStages ? "basic-free" : "paid";
      courses.push({ slug, title: e.title, color: e.color, access, area: AREAS[area].title });
    }
  }
  // Free first; students see the completely free Students courses at the very top.
  const rank = (c: CareerCourse) => (c.access === "free" ? (student ? 0 : 1) : c.access === "basic-free" ? 1 : 2);
  courses.sort((x, y) => rank(x) - rank(y));

  const plan =
    a.time === "light"
      ? "Start small: play Today's Learning Challenge each day and finish one stage of your first course every week or two."
      : a.time === "steady"
        ? "A good rhythm: one course stage a week, Today's Learning Challenge daily, and the 30-Day Learning Challenge to build the habit."
        : "You have time to move quickly: two stages a week, the 30-Day Learning Challenge, and a free webinar from the Learning Community when one is scheduled.";

  return { areas: top.map((id) => ({ id, title: AREAS[id].title, why: AREAS[id].why })), courses: courses.slice(0, 6), plan };
}

/** Stores the outcome for analytics (and the learner's dashboard when signed in). Raw answers are not kept. */
export function saveCareerResult(userId: string | null, a: CareerAnswers, r: CareerResult) {
  run(
    "INSERT INTO career_results (id, user_id, stage, areas, courses, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId(),
    userId,
    a.stage,
    JSON.stringify(r.areas.map((x) => x.id)),
    JSON.stringify(r.courses.map((c) => c.slug)),
    now(),
  );
  if (userId) {
    awardXp(userId, "career-assessment", "Completed the free Career Assessment", 50);
    grantBadge(userId, "career-compass");
  }
}

/** The learner's latest recommended focus areas, if they have taken the assessment while signed in. */
export function latestCareer(userId: string) {
  const r = all<{ areas: string; courses: string; created_at: string }>("SELECT areas, courses, created_at FROM career_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 1", userId)[0];
  if (!r) return null;
  return { areas: (JSON.parse(r.areas) as string[]).filter((id) => AREAS[id]).map((id) => ({ id, title: AREAS[id].title })), courses: JSON.parse(r.courses) as string[], at: r.created_at };
}
