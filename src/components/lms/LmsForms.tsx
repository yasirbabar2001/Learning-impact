"use client";

import { useActionState, useMemo, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { LmsState } from "@/lib/actions/lms";

function Submit({ label, pendingLabel }: { label: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn--primary btn--sm" disabled={pending}>
      <span className="btn__label">{pending ? (pendingLabel ?? "Saving…") : label}</span>
    </button>
  );
}

/** A form bound to a server action, showing its result message (and row errors for imports). */
export function ActionForm({
  action,
  submit,
  pendingLabel,
  children,
  className = "",
  encType,
  resetOnSuccess = true,
}: {
  action: (s: LmsState, fd: FormData) => Promise<LmsState>;
  submit: string;
  pendingLabel?: string;
  children: ReactNode;
  className?: string;
  encType?: "multipart/form-data";
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={`lms-form ${className}`} encType={encType} key={resetOnSuccess && state.ok ? state.message : undefined}>
      {children}
      <div className="lms-form__foot">
        <Submit label={submit} pendingLabel={pendingLabel} />
        {state.message && (
          <p className={`lms-form__msg ${state.ok ? "is-ok" : "is-err"}`} role="status">
            {state.message}
          </p>
        )}
      </div>
      {state.errors && state.errors.length > 0 && (
        <ul className="lms-form__errors">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </form>
  );
}

/** A single button bound to an action with a result message (e.g. "Send reminders now"). */
export function ActionButton({ action, label, pendingLabel }: { action: () => Promise<LmsState>; label: string; pendingLabel?: string }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="lms-inline">
      <Submit label={label} pendingLabel={pendingLabel} />
      {state.message && <span className={`lms-form__msg ${state.ok ? "is-ok" : "is-err"}`}>{state.message}</span>}
    </form>
  );
}

export type PickMember = { id: string; name: string; email: string; department: string | null; department_id: string | null; is_new_hire: number };

/** Choose who: everyone, whole departments, and/or individual employees (searchable). */
export function TargetPicker({ members, departments, newHires = false }: { members: PickMember[]; departments: { id: string; name: string; count: number }[]; newHires?: boolean }) {
  const [q, setQ] = useState("");
  const [everyone, setEveryone] = useState(false);
  const [depts, setDepts] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return members.filter((m) => !s || m.name.toLowerCase().includes(s) || m.email.toLowerCase().includes(s) || (m.department ?? "").toLowerCase().includes(s)).slice(0, 200);
  }, [q, members]);
  const covered = (m: PickMember) => everyone || (m.department_id ? depts.includes(m.department_id) : false);
  const count = everyone ? members.length : new Set([...picked, ...members.filter(covered).map((m) => m.id)]).size;
  return (
    <fieldset className="picker">
      <legend>
        Who <span className="picker__count">{count} selected</span>
      </legend>
      <div className="picker__quick">
        <label className="chip-check">
          <input type="checkbox" name="everyone" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} /> Everyone ({members.length})
        </label>
        {newHires && (
          <label className="chip-check">
            <input type="checkbox" name="newhires" /> All new hires ({members.filter((m) => m.is_new_hire).length})
          </label>
        )}
        {departments.map((d) => (
          <label key={d.id} className="chip-check">
            <input type="checkbox" name="departments" value={d.id} checked={depts.includes(d.id)} onChange={(e) => setDepts((x) => (e.target.checked ? [...x, d.id] : x.filter((y) => y !== d.id)))} />
            {d.name} ({d.count})
          </label>
        ))}
      </div>
      <input className="picker__search" type="search" placeholder="Search employees by name, e-mail or department…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search employees" />
      <div className="picker__list">
        {shown.map((m) => (
          <label key={m.id} className={`picker__row ${covered(m) ? "is-covered" : ""}`}>
            <input
              type="checkbox"
              name="members"
              value={m.id}
              checked={covered(m) || picked.includes(m.id)}
              disabled={covered(m)}
              onChange={(e) => setPicked((x) => (e.target.checked ? [...x, m.id] : x.filter((y) => y !== m.id)))}
            />
            <span>
              <b>{m.name}</b> <small>{m.email}</small>
            </span>
            <em>{m.department ?? "No department"}</em>
          </label>
        ))}
        {!shown.length && <p className="muted">No employees match.</p>}
      </div>
    </fieldset>
  );
}
