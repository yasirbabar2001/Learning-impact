"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser, requireUser } from "@/lib/portal/auth";
import { rateLimited } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/site";
import { answerDaily, dailyQuestion, dailyStreak } from "@/lib/engage/daily";
import { saveCareerResult, scoreCareer, validAnswers, type CareerResult } from "@/lib/engage/career";
import type { CareerAnswers } from "@/lib/engage/career-questions";
import { completeDay, startChallenge } from "@/lib/engage/challenge";
import { CHALLENGE_DAYS } from "@/lib/engage/challenge-days";
import { applyAmbassador, itemById, register, unregister } from "@/lib/engage/community";
import { logEvent } from "@/lib/engage/events";
import { ownsAchievement, shareFor, unshare, type ShareKind } from "@/lib/engage/shares";

const signedIn = async () => {
  const u = await currentUser();
  return u && u.email_verified_at && u.status === "active" ? u : null;
};

// ---------------------------------------------------------------- Today's Learning Challenge

export type DailyResult = { ok: boolean; correct?: boolean; answer?: number; choice?: number; explanation?: string; xp?: number; streak?: number; signedIn?: boolean; already?: boolean; error?: string };

/** Checks today's answer. Visitors see the answer and explanation too; signed-in learners also get XP and a streak. */
export async function answerDailyAction(ref: string, choice: number): Promise<DailyResult> {
  const q = dailyQuestion();
  if (!q || q.ref !== ref) return { ok: false, error: "A new question is ready. Please reload the page." };
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return { ok: false, error: "Choose one of the answers." };
  const user = await signedIn();
  if (!user) {
    if (!(await rateLimited("daily-guest", 30, 60 * 60_000))) logEvent("daily.guest", q.ref);
    return { ok: true, correct: choice === q.answer, answer: q.answer, choice, explanation: q.explanation, xp: 0, signedIn: false };
  }
  const r = answerDaily(user.id, q, choice);
  logEvent("daily.play", r.correct ? "correct" : "wrong", user.id);
  revalidatePath("/learn");
  return { ok: true, correct: r.correct, answer: q.answer, choice: r.choice, explanation: q.explanation, xp: r.xp, streak: dailyStreak(user.id), signedIn: true, already: r.already };
}


// ---------------------------------------------------------------- Career Assessment

export async function careerAction(answers: CareerAnswers): Promise<{ ok: boolean; result?: CareerResult; error?: string }> {
  if (!validAnswers(answers)) return { ok: false, error: "Please answer every question (choose one to three interests)." };
  if (await rateLimited("career", 20, 60 * 60_000)) return { ok: false, error: "Please try again in a little while." };
  const user = await signedIn();
  const result = scoreCareer(answers);
  saveCareerResult(user?.id ?? null, answers, result);
  logEvent("career.complete", result.areas.map((a) => a.id).join(","), user?.id ?? null);
  return { ok: true, result };
}

// ---------------------------------------------------------------- 30-Day Learning Challenge

export async function startChallengeAction() {
  const user = await requireUser("/30-day-challenge");
  startChallenge(user.id);
  revalidatePath("/30-day-challenge");
  redirect("/30-day-challenge#today");
}

export type DayResult = { ok: boolean; correct?: boolean; answer?: number; explanation?: string; xp?: number; certificate?: string | null; error?: string };

export async function completeDayAction(day: number, choice: number, reflection: string): Promise<DayResult> {
  const user = await signedIn();
  if (!user) return { ok: false, error: "Please sign in to save your progress." };
  const d = CHALLENGE_DAYS.find((x) => x.day === day);
  if (!d || !Number.isInteger(choice) || choice < 0 || choice > 2) return { ok: false, error: "Choose one of the answers." };
  const r = completeDay(user.id, day, choice, String(reflection ?? ""));
  if (!r.ok) return { ok: false, error: r.error };
  revalidatePath("/30-day-challenge");
  revalidatePath("/learn");
  return { ok: true, correct: r.correct, answer: d.answer, explanation: d.explanation, xp: r.xp, certificate: r.certificate };
}

// ---------------------------------------------------------------- Learning Community

export async function registerAction(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const user = await requireUser(`/community#e-${id}`);
  const item = itemById(id);
  if (!item || !item.published || item.kind === "announcement") return;
  if (fd.get("cancel")) unregister(id, user.id);
  else if (register(id, user.id)) logEvent("community.register", id, user.id);
  revalidatePath("/community");
}

export type AmbassadorState = { ok?: boolean; message?: string; errors?: Partial<Record<"institution" | "motivation" | "linkedin", string>> };

const ambassadorSchema = z.object({
  institution: z.string().trim().min(2, "Enter your school, college or university.").max(160),
  program: z.string().trim().max(160),
  city: z.string().trim().max(80),
  motivation: z.string().trim().min(30, "Tell us in at least 30 characters why you would like to be an ambassador.").max(1200),
  linkedin: z
    .string()
    .trim()
    .max(200)
    .refine((v) => !v || /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(v), "Use your LinkedIn profile link (https://www.linkedin.com/in/…) or leave it empty."),
});

export async function ambassadorAction(_: AmbassadorState, fd: FormData): Promise<AmbassadorState> {
  const user = await requireUser("/community#ambassadors");
  const parsed = ambassadorSchema.safeParse({
    institution: fd.get("institution") ?? "",
    program: fd.get("program") ?? user.study_program ?? "",
    city: fd.get("city") ?? "",
    motivation: fd.get("motivation") ?? "",
    linkedin: fd.get("linkedin") ?? "",
  });
  if (!parsed.success) {
    const errors: AmbassadorState["errors"] = {};
    for (const i of parsed.error.issues) errors[i.path[0] as keyof NonNullable<AmbassadorState["errors"]>] ??= i.message;
    return { errors };
  }
  if (!applyAmbassador(user.id, { ...parsed.data, show_publicly: fd.get("show_publicly") === "on" })) return { ok: true, message: "We already have your application." };
  logEvent("ambassador.apply", "", user.id);
  revalidatePath("/community");
  return { ok: true, message: "Thank you! Your application is with our team. We will e-mail you once it has been reviewed." };
}

// ---------------------------------------------------------------- Shareable achievements

const KINDS: ShareKind[] = ["badge", "course", "challenge", "streak"];

export async function shareAction(kind: string, ref: string): Promise<{ ok: boolean; url?: string; error?: string }> {
  const user = await signedIn();
  if (!user) return { ok: false, error: "Please sign in." };
  if (!KINDS.includes(kind as ShareKind) || !ownsAchievement(user.id, kind as ShareKind, ref)) return { ok: false, error: "This achievement could not be found." };
  const code = shareFor(user.id, kind as ShareKind, ref);
  logEvent("share.create", kind, user.id);
  revalidatePath("/learn/achievements");
  return { ok: true, url: `${SITE_URL}/a/${code}` };
}

export async function unshareAction(code: string) {
  const user = await signedIn();
  if (!user) return;
  unshare(user.id, code);
  revalidatePath("/learn/achievements");
}

const NETWORKS = ["linkedin", "whatsapp", "facebook", "x", "copy", "native", "linkedin-profile"];

/** Counts which network a learner chose to share on (for Admin › Engagement). */
export async function trackShareAction(network: string, kind: string) {
  if (!NETWORKS.includes(network)) return;
  const user = await currentUser();
  logEvent("share.click", `${network}:${String(kind).slice(0, 20)}`, user?.id ?? null);
}
