import type { ReactNode } from "react";

/**
 * Dashboard charts for the corporate LMS. Server-rendered HTML/SVG, no chart library.
 * Colours (validated for colour-blind separation on white): completed = teal, in progress = blue,
 * not started / before training = amber. Overdue is a status (red, always with an icon and a label).
 */
export const C = { done: "#0d9488", progress: "#4f6bd8", todo: "#d97706", single: "#4f6bd8" };

/** A KPI tile: one number, a label, an optional delta or note. */
export function Kpi({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "good" | "warn" }) {
  return (
    <div className={`kpi ${tone ? `kpi--${tone}` : ""}`}>
      <span className="kpi__value">{value}</span>
      <span className="kpi__label">{label}</span>
      {note && <span className="kpi__note">{note}</span>}
    </div>
  );
}

/** A thin progress bar with its percentage. */
export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <span className="pbar2" title={label ?? `${value}%`}>
      <span className="pbar2__track">
        <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </span>
      <b>{value}%</b>
    </span>
  );
}

/** Horizontal bars, one series (e.g. completion % by department). Value label at each bar's tip. */
export function HBars({ rows, unit = "%", max = 100, empty }: { rows: { label: string; value: number; hint?: string; href?: string }[]; unit?: string; max?: number; empty: string }) {
  if (!rows.length) return <p className="muted chart-empty">{empty}</p>;
  const top = Math.max(max, ...rows.map((r) => r.value));
  return (
    <div className="hbars">
      {rows.map((r) => {
        const body = (
          <>
            <span className="hbars__label">{r.label}</span>
            <span className="hbars__track">
              <i style={{ width: `${(r.value / top) * 100}%`, background: C.single }} />
              <b>
                {r.value}
                {unit}
              </b>
            </span>
          </>
        );
        return r.href ? (
          <a key={r.label} className="hbars__row" href={r.href} title={r.hint ?? `${r.label}: ${r.value}${unit}`}>
            {body}
          </a>
        ) : (
          <div key={r.label} className="hbars__row" title={r.hint ?? `${r.label}: ${r.value}${unit}`}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** One segmented bar: completed / in progress / not started, with a legend and counts. */
export function StatusBar({ completed, inProgress, notStarted, overdue }: { completed: number; inProgress: number; notStarted: number; overdue: number }) {
  const total = completed + inProgress + notStarted;
  const segs = [
    { k: "Completed", n: completed, c: C.done },
    { k: "In progress", n: inProgress, c: C.progress },
    { k: "Not started", n: notStarted, c: C.todo },
  ];
  return (
    <div className="sbar">
      {total ? (
        <div className="sbar__bar" role="img" aria-label={segs.map((s) => `${s.k} ${s.n}`).join(", ")}>
          {segs
            .filter((s) => s.n)
            .map((s) => (
              <span key={s.k} style={{ flex: s.n, background: s.c }} title={`${s.k}: ${s.n} (${Math.round((s.n / total) * 100)}%)`} />
            ))}
        </div>
      ) : (
        <div className="sbar__bar sbar__bar--empty" />
      )}
      <ul className="legend">
        {segs.map((s) => (
          <li key={s.k}>
            <i style={{ background: s.c }} />
            {s.k} <b>{s.n}</b>
          </li>
        ))}
        <li className="legend__status">
          ⚠ Overdue <b>{overdue}</b>
        </li>
      </ul>
    </div>
  );
}

/** Columns over time (one series): e.g. completions per week. */
export function Columns({ data, empty }: { data: { label: string; n: number }[]; empty: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  if (!data.some((d) => d.n)) return <p className="muted chart-empty">{empty}</p>;
  const W = 520;
  const H = 170;
  const band = W / data.length;
  const bw = Math.min(24, band * 0.5);
  return (
    <svg className="cols" viewBox={`0 0 ${W} ${H + 26}`} role="img" aria-label={data.map((d) => `${d.label}: ${d.n}`).join(", ")}>
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1="0" x2={W} y1={H - t * (H - 20)} y2={H - t * (H - 20)} stroke="#e5e9f2" strokeWidth="1" />
      ))}
      {data.map((d, i) => {
        const h = (d.n / max) * (H - 20);
        const x = i * band + (band - bw) / 2;
        return (
          <g key={d.label}>
            <title>{`Week of ${d.label}: ${d.n} completion${d.n === 1 ? "" : "s"}`}</title>
            <rect x={i * band} y="0" width={band} height={H} fill="transparent" />
            {d.n > 0 && <path d={`M${x} ${H} V${H - h + 4} q0 -4 4 -4 h${bw - 8} q4 0 4 4 V${H} Z`} fill={C.single} />}
            {d.n > 0 && (
              <text x={x + bw / 2} y={H - h - 6} textAnchor="middle" className="cols__v">
                {d.n}
              </text>
            )}
            <text x={i * band + band / 2} y={H + 18} textAnchor="middle" className="cols__l">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Pre vs post training: one row per course, a dot before (amber) and after (teal) joined by a line. */
export function PrePost({ rows, empty }: { rows: { label: string; pre: number | null; post: number | null; n: number }[]; empty: string }) {
  const data = rows.filter((r) => r.pre != null && r.post != null);
  if (!data.length) return <p className="muted chart-empty">{empty}</p>;
  return (
    <div className="prepost">
      <ul className="legend">
        <li>
          <i style={{ background: C.todo }} />
          Before training
        </li>
        <li>
          <i style={{ background: C.done }} />
          After training
        </li>
      </ul>
      {data.map((r) => {
        const lo = Math.min(r.pre!, r.post!);
        const hi = Math.max(r.pre!, r.post!);
        const delta = r.post! - r.pre!;
        return (
          <div key={r.label} className="prepost__row" title={`${r.label}: ${r.pre}% → ${r.post}% (${delta >= 0 ? "+" : ""}${delta} points, ${r.n} employee${r.n === 1 ? "" : "s"})`}>
            <span className="prepost__label">{r.label}</span>
            <span className="prepost__track">
              <span className="prepost__line" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
              <i style={{ left: `${r.pre}%`, background: C.todo }} />
              <i style={{ left: `${r.post}%`, background: C.done }} />
            </span>
            <b className={delta >= 0 ? "up" : "down"}>
              {delta >= 0 ? "+" : ""}
              {delta}
            </b>
          </div>
        );
      })}
      <div className="prepost__axis">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

/** Status pill for an assignment. */
export function StatusPill({ status, overdue, needsSeat }: { status: "completed" | "in_progress" | "not_started"; overdue?: boolean; needsSeat?: boolean }) {
  if (needsSeat) return <span className="spill spill--seat">Needs a seat</span>;
  if (overdue) return <span className="spill spill--over">⚠ Overdue</span>;
  return <span className={`spill spill--${status}`}>{status === "completed" ? "✓ Completed" : status === "in_progress" ? "In progress" : "Not started"}</span>;
}
