"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { completeDayAction, type DayResult } from "@/lib/actions/engage";

type Day = { day: number; title: string; lesson: string; action: string; question: string; options: string[]; course?: { slug: string; title: string } | null };

/** One day of the 30-Day Learning Challenge: read, do, answer, reflect (optional), then mark the day done. */
export function ChallengeDayCard({ d, done }: { d: Day; done?: { choice: number; correct: boolean; answer: number; explanation: string } | null }) {
  const [choice, setChoice] = useState<number | null>(done?.choice ?? null);
  const [reflection, setReflection] = useState("");
  const [res, setRes] = useState<DayResult | null>(done ? { ok: true, correct: done.correct, answer: done.answer, explanation: done.explanation } : null);
  const [pending, start] = useTransition();
  const finished = Boolean(res?.ok);

  return (
    <article className={`cday ${finished ? "is-done" : ""}`} id={`day-${d.day}`}>
      <header className="cday__head">
        <span className="cday__n">Day {d.day}</span>
        <h3>{d.title}</h3>
      </header>
      <p className="cday__lesson">{d.lesson}</p>
      <div className="cday__action">
        <b>Today&apos;s action</b>
        <p>{d.action}</p>
      </div>
      <fieldset className="cday__q" disabled={finished || pending}>
        <legend>{d.question}</legend>
        {d.options.map((o, i) => {
          const state = !finished ? (choice === i ? "is-on" : "") : i === res?.answer ? "is-right" : i === choice ? "is-wrong" : "is-dim";
          return (
            <label key={i} className={`choice ${state}`}>
              <input type="radio" name={`d${d.day}`} checked={choice === i} onChange={() => setChoice(i)} />
              {o}
            </label>
          );
        })}
      </fieldset>
      {!finished && (
        <>
          <label className="cday__reflect">
            <span>Reflection (optional, private to you)</span>
            <textarea rows={2} maxLength={600} value={reflection} onChange={(e) => setReflection(e.target.value)} placeholder="One thing I will do differently…" />
          </label>
          <button
            type="button"
            className="btn btn--primary"
            disabled={choice === null || pending}
            onClick={() => start(async () => setRes(await completeDayAction(d.day, choice!, reflection)))}
          >
            <span className="btn__label">{pending ? "Saving…" : `Complete day ${d.day}`}</span>
            <span className="btn__arrow">✓</span>
          </button>
        </>
      )}
      {res && !res.ok && <p className="form-alert">{res.error}</p>}
      {finished && res && (
        <div className={`daily__result ${res.correct ? "is-right" : "is-wrong"}`} role="status">
          <p className="daily__verdict">{res.correct ? "✓ Correct. Day complete!" : "Day complete. Here is the answer:"}</p>
          <p>{res.explanation}</p>
          {res.xp ? <p className="daily__xp"><b>+{res.xp} XP</b></p> : null}
          {res.certificate && (
            <p className="cday__cert">
              🏅 You finished all 30 days!{" "}
              <Link href="/learn/certificates" className="inline-link">
                Get your certificate →
              </Link>
            </p>
          )}
        </div>
      )}
      {d.course && (
        <Link href={`/certifications/${d.course.slug}`} className="inline-link cday__deeper">
          Go deeper, free: {d.course.title} →
        </Link>
      )}
    </article>
  );
}
