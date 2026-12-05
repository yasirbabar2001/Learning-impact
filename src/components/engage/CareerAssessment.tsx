"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { careerAction } from "@/lib/actions/engage";
import type { CareerResult } from "@/lib/engage/career";
import { CONFIDENCE, GOALS, INTERESTS, SKILLS, STAGES, TIME, type CareerAnswers } from "@/lib/engage/career-questions";

const STEPS = ["Where you are", "Your goal", "Your interests", "Your confidence", "Your time"] as const;
const ACCESS = { free: "100% free", "basic-free": "Free Basic level", paid: "Certification" } as const;

/** Five short steps, then focus areas and courses (free first). Answers stay in the browser until submitted. */
export function CareerAssessment({ signedIn }: { signedIn: boolean }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState<CareerAnswers>({ stage: "", goal: "", interests: [], skills: {}, time: "" });
  const [result, setResult] = useState<CareerResult | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const ready = [Boolean(a.stage), Boolean(a.goal), a.interests.length > 0, SKILLS.every((s) => a.skills[s.id]), Boolean(a.time)][step];
  const next = () => {
    if (step < STEPS.length - 1) return setStep(step + 1);
    start(async () => {
      const r = await careerAction(a);
      if (r.ok && r.result) {
        setResult(r.result);
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setError(r.error ?? "Something went wrong.");
    });
  };

  if (result) {
    return (
      <div className="career-result" role="status">
        <p className="pill-eyebrow">Your results</p>
        <h2 className="h3">Your three focus areas</h2>
        <ol className="career-areas">
          {result.areas.map((ar, i) => (
            <li key={ar.id}>
              <span className="career-areas__n">{i + 1}</span>
              <div>
                <b>{ar.title}</b>
                <p className="muted">{ar.why}</p>
              </div>
            </li>
          ))}
        </ol>
        <h2 className="h3">Recommended courses</h2>
        <div className="career-courses">
          {result.courses.map((c) => (
            <Link key={c.slug} href={`/certifications/${c.slug}`} className="career-course" style={{ ["--c" as string]: c.color }}>
              <span className={`career-course__access is-${c.access}`}>{ACCESS[c.access]}</span>
              <b>{c.title}</b>
              <small>{c.area}</small>
              <span className="career-course__go">Start →</span>
            </Link>
          ))}
        </div>
        <div className="career-plan">
          <b>Your plan</b>
          <p>{result.plan}</p>
          <div className="career-plan__ctas">
            <Link href="/30-day-challenge" className="btn btn--primary btn--sm">
              <span className="btn__label">Join the 30-Day Learning Challenge</span>
              <span className="btn__arrow">→</span>
            </Link>
            <Link href="/daily-challenge" className="btn btn--ghost btn--sm">
              <span className="btn__label">Play today&apos;s challenge</span>
            </Link>
          </div>
        </div>
        {!signedIn && (
          <p className="career-save">
            <Link href="/register?next=/career-assessment" className="inline-link">
              Create a free account
            </Link>{" "}
            to save your results to your dashboard and earn the Career Compass badge.
          </p>
        )}
        <p className="muted career-note">
          These suggestions are guidance based on your answers, not a guarantee of a job or a particular result. Talk to a mentor or careers adviser for
          decisions about your future.
        </p>
        <button
          type="button"
          className="inline-link career-again"
          onClick={() => {
            setResult(null);
            setStep(0);
          }}
        >
          Take the assessment again
        </button>
      </div>
    );
  }

  return (
    <div className="career">
      <div className="career__progress" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={i < step ? "is-done" : i === step ? "is-now" : ""} />
        ))}
      </div>
      <p className="career__step">
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>

      {step === 0 && (
        <fieldset className="career__q">
          <legend>Which best describes you right now?</legend>
          <div className="career__choices">
            {STAGES.map((s) => (
              <label key={s.id} className={`choice ${a.stage === s.id ? "is-on" : ""}`}>
                <input type="radio" name="stage" checked={a.stage === s.id} onChange={() => setA({ ...a, stage: s.id })} />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {step === 1 && (
        <fieldset className="career__q">
          <legend>What is your main goal for the next six months?</legend>
          <div className="career__choices">
            {GOALS.map((g) => (
              <label key={g.id} className={`choice ${a.goal === g.id ? "is-on" : ""}`}>
                <input type="radio" name="goal" checked={a.goal === g.id} onChange={() => setA({ ...a, goal: g.id })} />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {step === 2 && (
        <fieldset className="career__q">
          <legend>What interests you most? Choose up to three.</legend>
          <div className="career__choices career__choices--grid">
            {INTERESTS.map((i) => {
              const on = a.interests.includes(i.id);
              return (
                <label key={i.id} className={`choice ${on ? "is-on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!on && a.interests.length >= 3}
                    onChange={() => setA({ ...a, interests: on ? a.interests.filter((x) => x !== i.id) : [...a.interests, i.id] })}
                  />
                  <span aria-hidden="true">{i.icon}</span> {i.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {step === 3 && (
        <fieldset className="career__q">
          <legend>How confident do you feel today?</legend>
          <div className="career__skills">
            {SKILLS.map((s) => (
              <div key={s.id} className="career__skill" role="radiogroup" aria-label={s.label}>
                <span>{s.label}</span>
                <div>
                  {CONFIDENCE.map((c, i) => (
                    <label key={c} className={`seg ${a.skills[s.id] === i + 1 ? "is-on" : ""}`}>
                      <input type="radio" name={`skill-${s.id}`} checked={a.skills[s.id] === i + 1} onChange={() => setA({ ...a, skills: { ...a.skills, [s.id]: i + 1 } })} />
                      {c}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      )}
      {step === 4 && (
        <fieldset className="career__q">
          <legend>How much time can you give to learning?</legend>
          <div className="career__choices">
            {TIME.map((t) => (
              <label key={t.id} className={`choice ${a.time === t.id ? "is-on" : ""}`}>
                <input type="radio" name="time" checked={a.time === t.id} onChange={() => setA({ ...a, time: t.id })} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {error && <p className="form-alert">{error}</p>}
      <div className="career__nav">
        {step > 0 && (
          <button type="button" className="btn btn--ghost" onClick={() => setStep(step - 1)}>
            <span className="btn__label">← Back</span>
          </button>
        )}
        <button type="button" className="btn btn--primary" disabled={!ready || pending} onClick={next}>
          <span className="btn__label">{step < STEPS.length - 1 ? "Next" : pending ? "Working out your results…" : "See my results"}</span>
          <span className="btn__arrow">→</span>
        </button>
      </div>
    </div>
  );
}
