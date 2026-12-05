"use client";

import { useActionState, useState } from "react";
import { saveItemAction, type ItemState } from "@/app/admin/engage-actions";

type Item = { id: string; kind: string; title: string; body: string; startsLocal: string; duration_min: number; host: string; link: string; published: number };

/** Add or edit a webinar, live session or announcement (times in Pakistan time). */
export function CommunityItemForm({ item }: { item?: Item }) {
  const [state, action, pending] = useActionState<ItemState, FormData>(saveItemAction, {});
  const [kind, setKind] = useState(item?.kind ?? "webinar");
  return (
    <form action={action} className="lms-form comm-admin-form" key={!item && state.ok ? state.message : undefined}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="lms-form__row">
        <label>
          <span>Type</span>
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="webinar">Free webinar</option>
            <option value="session">Live session</option>
            <option value="announcement">Announcement</option>
          </select>
        </label>
        <label className="grow">
          <span>Title</span>
          <input name="title" required minLength={3} maxLength={160} defaultValue={item?.title} />
        </label>
      </div>
      {kind !== "announcement" && (
        <div className="lms-form__row">
          <label>
            <span>Date and time (PKT)</span>
            <input type="datetime-local" name="starts_at" required defaultValue={item?.startsLocal} />
          </label>
          <label>
            <span>Minutes</span>
            <input type="number" name="duration_min" min={10} max={600} defaultValue={item?.duration_min ?? 60} />
          </label>
          <label className="grow">
            <span>Host / trainer</span>
            <input name="host" maxLength={120} defaultValue={item?.host} />
          </label>
        </div>
      )}
      <label>
        <span>Description</span>
        <textarea name="body" rows={3} maxLength={1500} defaultValue={item?.body} />
      </label>
      <label>
        <span>{kind === "announcement" ? "Link (optional)" : "Join link (shown only to registered learners)"}</span>
        <input name="link" maxLength={400} placeholder="https://…" defaultValue={item?.link} />
      </label>
      <label className="chip-check">
        <input type="checkbox" name="published" defaultChecked={item ? Boolean(item.published) : true} /> Published on the Community page
      </label>
      <div className="lms-form__foot">
        <button className="btn btn--primary btn--sm" disabled={pending}>
          <span className="btn__label">{pending ? "Saving…" : item ? "Save changes" : "Add to Community"}</span>
        </button>
        {state.message && (
          <p className={`lms-form__msg ${state.ok ? "is-ok" : "is-err"}`} role="status">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
