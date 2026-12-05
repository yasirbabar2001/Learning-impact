"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { answerDailyAction, type DailyResult } from "@/lib/actions/engage";
import { ShareMenu } from "./ShareMenu";

type Q = { ref: string; day: string; question: string; options: string[]; course: { slug: string; title: string; stage: string; color: string } };

/** Today's Learning Challenge: answer once, see the right answer and why, earn XP and keep the streak when signed in. */
export function DailyChallenge({ q, initial, signedIn, compact = false }: { q: Q; initial?: DailyResult | null; signedIn: boolean; compact?: boolean }) {
  const [res, setRes] = useState<DailyResult | null>(initial ?? null);
  const [pending, start] = useTransition();
  const answered = Boolean(res?.ok);
  const dateLabel = new Date(`${q.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const choose = (i: number) => {
    if (answered || pending) return;
    start(async () => setRes(await answerDailyAction(q.ref, i)));
  };

  return (
    <section className={`daily ${compact ? "daily--compact" : ""}`} aria-labelledby="daily-q" style={{ ["--c" as string]: q.course.color }}>
      <div className="daily__head">
        <span className="daily__tag">⚡ Today&apos;s Learning Challenge</span>
        <span className="daily__date">{dateLabel}</span>
      </div>
      <h2 id="daily-q" className="daily__q">
        {q.question}
      </h2>
      <div className="daily__options" role="group" aria-label="Answers">
        {q.options.map((o, i) => {
          const state = !answered ? "" : i === res?.answer ? "is-right" : i === res?.choice ? "is-wrong" : "is-dim";
          return (
            <button key={i} type="button" className={`daily__opt ${state}`} onClick={() => choose(i)} disabled={answered || pending} aria-pressed={res?.choice === i}>
              <b>{"ABCD"[i]}</b>
              <span>{o}</span>
              {answered && i === res?.answer && <i aria-hidden="true">✓</i>}
              {answered && i === res?.choice && i !== res?.answer && <i aria-hidden="true">✕</i>}
            </button>
          );
        })}
      </div>
      {pending && <p className="muted daily__wait">Checking…</p>}
      {res && !res.ok && <p className="form-alert">{res.error}</p>}
      {answered && res && (
        <div className={`daily__result ${res.correct ? "is-right" : "is-wrong"}`} role="status">
          <p className="daily__verdict">{res.correct ? "🎉 Correct!" : "Not quite, but now you know."}</p>
          <p>{res.explanation}</p>
          {res.signedIn ? (
            <p className="daily__xp">
              {res.xp ? <b>+{res.xp} XP</b> : res.already ? <b>Already played today</b> : null}
              {res.streak ? <span>🔥 {res.streak}-day challenge streak</span> : null}
              <span className="muted">Come back tomorrow for a new question.</span>
            </p>
          ) : (
            <p className="daily__xp">
              <Link href="/register?next=/daily-challenge" className="btn btn--primary btn--sm">
                <span className="btn__label">Sign up free to earn XP and keep a streak</span>
                <span className="btn__arrow">→</span>
              </Link>
            </p>
          )}
          <div className="daily__more">
            <Link href={`/certifications/${q.course.slug}`} className="inline-link">
              Learn more: {q.course.title} →
            </Link>
            {!compact && <ShareMenu url="/daily-challenge" text={`I just answered today's Learning Challenge on Learning Impact. Can you get it right?`} kind="daily" label="Challenge a friend" />}
          </div>
        </div>
      )}
      {!answered && (
        <p className="daily__foot muted">
          From the free course <b>{q.course.title}</b> · {signedIn ? "+20 XP for a correct answer, +5 for playing" : "Free to play, no account needed"}
        </p>
      )}
    </section>
  );
}
