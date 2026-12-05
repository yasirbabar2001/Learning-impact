import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { DailyChallenge } from "@/components/engage/DailyChallenge";
import { currentUser } from "@/lib/portal/auth";
import { dailyAnswerOf, dailyQuestion, dailyStats, publicQuestion } from "@/lib/engage/daily";

export const metadata: Metadata = {
  title: "Today's Learning Challenge",
  description: "One free question a day from Learning Impact's free courses. See the answer and why, earn XP and build a learning streak.",
  alternates: { canonical: "/daily-challenge" },
};
export const dynamic = "force-dynamic";

export default async function DailyPage() {
  const q = dailyQuestion();
  const user = await currentUser();
  const me = user?.email_verified_at ? user : null;
  const mine = me && q ? dailyAnswerOf(me.id, q.day) : null;
  const stats = me ? dailyStats(me.id) : null;
  return (
    <>
      <PageHero eyebrow="Free · a new question every day" title="Today's Learning" highlight="Challenge.">
        <p>One question a day from our free courses. Answer it, see why, and come back tomorrow. Signed-in learners earn XP and keep a streak.</p>
      </PageHero>
      <section className="container section--tight daily-page">
        {q ? (
          <DailyChallenge
            q={publicQuestion(q)}
            signedIn={Boolean(me)}
            initial={mine ? { ok: true, correct: Boolean(mine.correct), choice: mine.choice, answer: q.answer, explanation: q.explanation, signedIn: true, already: true, streak: stats?.streak } : null}
          />
        ) : (
          <p className="muted">Today&apos;s question is being prepared. Please check back soon.</p>
        )}
        <Reveal className="daily-side">
          {stats ? (
            <div className="daily-stats">
              <span>
                <b>{stats.streak}</b> day streak
              </span>
              <span>
                <b>{stats.played}</b> played
              </span>
              <span>
                <b>{stats.correct}</b> correct
              </span>
            </div>
          ) : (
            <div className="daily-why">
              <h2 className="h3">Why a daily question?</h2>
              <p className="muted">A few minutes of recall every day helps knowledge stick far better than cramming. It is free, and you can play without an account.</p>
            </div>
          )}
          <ul className="ticks">
            <li>+20 XP for a correct answer, +5 for playing</li>
            <li>Play 7 days in a row for the Daily Learner badge</li>
            <li>Every question links to the free course it comes from</li>
          </ul>
          <Link href="/30-day-challenge" className="inline-link">
            Want more? Join the free 30-Day Learning Challenge →
          </Link>
        </Reveal>
      </section>
    </>
  );
}
