import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { ChallengeDayCard } from "@/components/engage/ChallengeDayCard";
import { ShareMenu } from "@/components/engage/ShareMenu";
import { startChallengeAction } from "@/lib/actions/engage";
import { catalogEntry } from "@/lib/courses/catalog";
import { currentUser } from "@/lib/portal/auth";
import { challengeState, CHALLENGE_XP } from "@/lib/engage/challenge";
import { CHALLENGE_DAYS, CHALLENGE_WEEKS } from "@/lib/engage/challenge-days";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "30-Day Learning Challenge",
  description: "A free 30-day learning campaign: one short lesson, one practical action and one question a day, with a certificate of completion at the end.",
  alternates: { canonical: "/30-day-challenge" },
};
export const dynamic = "force-dynamic";

export default async function ChallengePage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const user = await currentUser();
  const me = user?.email_verified_at ? user : null;
  const s = me ? challengeState(me.id) : null;
  const pick = Number((await searchParams).day);
  const showDay = s ? (Number.isInteger(pick) && pick >= 1 && pick <= s.unlocked ? pick : (s.next ?? null)) : null;
  const d = showDay ? CHALLENGE_DAYS.find((x) => x.day === showDay)! : null;
  const doneRow = d && s ? s.done.find((x) => x.day === d.day) : null;
  const course = d?.course ? catalogEntry(d.course) : null;

  return (
    <>
      <PageHero eyebrow="Free · 15 minutes a day" title="The 30-Day Learning" highlight="Challenge.">
        <p>One short lesson, one practical action and one question a day for 30 days. Finish all 30 and receive a Certificate of Completion you can verify and share.</p>
      </PageHero>

      <section className="container section--tight">
        <div className="cweeks">
          {CHALLENGE_WEEKS.map((w, i) => (
            <Reveal key={w.title} delay={i * 0.06} className="cweek">
              <span aria-hidden="true">{w.icon}</span>
              <small>
                Days {w.from}–{w.to}
              </small>
              <b>{w.title}</b>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container section--tight" id="today">
        {!me ? (
          <Reveal className="cstart glass">
            <h2 className="h3">Join free in under a minute</h2>
            <p className="muted">Create a free account so we can save your days, your XP and your certificate. Already have one? Log in.</p>
            <div className="cstart__ctas">
              <Link href="/register?next=/30-day-challenge" className="btn btn--primary">
                <span className="btn__label">Create my free account</span>
                <span className="btn__arrow">→</span>
              </Link>
              <Link href="/login?next=/30-day-challenge" className="btn btn--ghost">
                <span className="btn__label">Log in</span>
              </Link>
            </div>
          </Reveal>
        ) : !s ? (
          <Reveal className="cstart glass">
            <h2 className="h3">Ready when you are, {me.name.split(" ")[0]}</h2>
            <ul className="ticks">
              <li>A new day unlocks every day; missed days stay open to catch up</li>
              <li>+{CHALLENGE_XP.day} XP a day and +{CHALLENGE_XP.finish} XP for finishing</li>
              <li>Certificate of Completion and the 30-Day Finisher badge on day 30</li>
            </ul>
            <form action={startChallengeAction}>
              <button className="btn btn--primary btn--lg">
                <span className="btn__label">Start my 30-day challenge</span>
                <span className="btn__arrow">→</span>
              </button>
            </form>
          </Reveal>
        ) : (
          <div className="crun">
            <div className="crun__top">
              <div>
                <p className="pill-eyebrow">Your challenge</p>
                <h2 className="h3">
                  {s.count} of 30 days complete{s.run.completed_at ? " 🎉" : ""}
                </h2>
              </div>
              <div className="crun__bar" role="progressbar" aria-valuemin={0} aria-valuemax={30} aria-valuenow={s.count} aria-label="Days complete">
                <i style={{ width: `${(s.count / 30) * 100}%` }} />
              </div>
            </div>
            {s.run.certificate_code && (
              <div className="cert-ready">
                <span className="cert-ready__icon">🏅</span>
                <div>
                  <b>You completed the 30-Day Learning Challenge!</b>
                  <p className="muted">Your Certificate of Completion is ready, with a QR code anyone can verify.</p>
                </div>
                <div className="lesson__actions">
                  <a href={`/api/certificates/${s.run.certificate_code}`} target="_blank" rel="noopener" className="btn btn--primary btn--sm">
                    <span className="btn__label">Download certificate</span>
                  </a>
                  <ShareMenu url={`${SITE_URL}/verify/${s.run.certificate_code}`} text="I completed the 30-Day Learning Challenge on Learning Impact! 🏅" kind="challenge" />
                </div>
              </div>
            )}
            <div className="cgrid" aria-label="Your 30 days">
              {CHALLENGE_DAYS.map((x) => {
                const done = s.doneSet.has(x.day);
                const open = x.day <= s.unlocked;
                const cls = `cgrid__day ${done ? "is-done" : open ? "is-open" : "is-locked"} ${x.day === showDay ? "is-current" : ""}`;
                return open ? (
                  <Link key={x.day} href={`/30-day-challenge?day=${x.day}#today`} className={cls} aria-label={`Day ${x.day}${done ? ", complete" : ""}`}>
                    {done ? "✓" : x.day}
                  </Link>
                ) : (
                  <span key={x.day} className={cls} aria-label={`Day ${x.day}, opens later`}>
                    {x.day}
                  </span>
                );
              })}
            </div>
            {d ? (
              <ChallengeDayCard
                key={d.day}
                d={{ day: d.day, title: d.title, lesson: d.lesson, action: d.action, question: d.question, options: d.options, course: course?.available ? { slug: course.slug, title: course.title } : null }}
                done={doneRow ? { choice: doneRow.choice, correct: Boolean(doneRow.correct), answer: d.answer, explanation: d.explanation } : null}
              />
            ) : (
              !s.run.completed_at && (
                <p className="muted cwait">
                  ✓ You are up to date. Day {Math.min(30, s.unlocked + 1)} opens tomorrow. Meanwhile, try{" "}
                  <Link href="/daily-challenge" className="inline-link">
                    Today&apos;s Learning Challenge
                  </Link>
                  .
                </p>
              )
            )}
          </div>
        )}
      </section>
    </>
  );
}
