"use client";

import { useActionState } from "react";
import { ambassadorAction, type AmbassadorState } from "@/lib/actions/engage";

export function AmbassadorForm({ program }: { program: string }) {
  const [state, action, pending] = useActionState<AmbassadorState, FormData>(ambassadorAction, {});
  if (state.ok) return <p className="form-ok" role="status">{state.message}</p>;
  return (
    <form action={action} className="amb-form">
      <label>
        <span>School, college or university</span>
        <input name="institution" required maxLength={160} aria-invalid={Boolean(state.errors?.institution)} />
        {state.errors?.institution && <small className="field-error">{state.errors.institution}</small>}
      </label>
      <label>
        <span>Degree or programme</span>
        <input name="program" maxLength={160} defaultValue={program} />
      </label>
      <label>
        <span>City</span>
        <input name="city" maxLength={80} />
      </label>
      <label>
        <span>LinkedIn profile (optional)</span>
        <input name="linkedin" type="url" maxLength={200} placeholder="https://www.linkedin.com/in/…" aria-invalid={Boolean(state.errors?.linkedin)} />
        {state.errors?.linkedin && <small className="field-error">{state.errors.linkedin}</small>}
      </label>
      <label className="amb-form__wide">
        <span>Why would you like to be a Learning Impact ambassador?</span>
        <textarea name="motivation" rows={4} required maxLength={1200} aria-invalid={Boolean(state.errors?.motivation)} />
        {state.errors?.motivation && <small className="field-error">{state.errors.motivation}</small>}
      </label>
      <label className="amb-form__wide amb-form__check">
        <input type="checkbox" name="show_publicly" /> If I am approved, show my first name, last initial, institution and city on the Community page.
      </label>
      <button className="btn btn--primary" disabled={pending}>
        <span className="btn__label">{pending ? "Sending…" : "Apply to be an ambassador"}</span>
        <span className="btn__arrow">→</span>
      </button>
    </form>
  );
}
