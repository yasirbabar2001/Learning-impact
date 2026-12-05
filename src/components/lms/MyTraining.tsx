import Link from "next/link";
import { Progress, StatusPill } from "@/components/lms/Charts";
import { getCourse } from "@/lib/courses/catalog";
import type { User } from "@/lib/portal/auth";
import { assessmentState, lmsHome, myTraining, ROLE_LABELS } from "@/lib/portal/lms";
import { MODES, when } from "@/lib/portal/lms-format";

/** Employee view: training assigned by their company (mandatory first), onboarding path, checks and live sessions. */
export function MyTraining({ user }: { user: User }) {
  const t = myTraining(user);
  if (!t) return null;
  const { member, company, rows, sessions } = t;
  const sorted = [...rows].sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.mandatory - a.mandatory || (a.due_date || "9").localeCompare(b.due_date || "9"));
  const done = rows.filter((r) => r.status === "completed").length;
  const pct = rows.length ? Math.round((done / rows.length) * 100) : 0;
  const paths = [...new Set(rows.map((r) => r.path).filter(Boolean))] as string[];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = sessions.filter((s) => s.starts_at.slice(0, 10) >= today).reverse();
  const attended = sessions.filter((s) => s.status === "present" || s.status === "late").length;
  const markedN = sessions.filter((s) => s.status !== "invited").length;

  return (
    <section className="mytrain" aria-labelledby="mytrain-title">
      <div className="mytrain__head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__dot" /> {company.name}
          </p>
          <h2 className="h3" id="mytrain-title">
            My company training
          </h2>
          <p className="muted">
            {done} of {rows.length} completed{rows.some((r) => r.overdue) ? ` · ${rows.filter((r) => r.overdue).length} overdue` : ""}
            {markedN ? ` · attended ${attended} of ${markedN} sessions` : ""}
          </p>
        </div>
        <div className="mytrain__ring">
          <Progress value={pct} label="Company training completed" />
          {member.role !== "employee" && (
            <Link href={lmsHome(member.role)} className="btn btn--primary btn--sm">
              <span className="btn__label">{ROLE_LABELS[member.role]} dashboard →</span>
            </Link>
          )}
        </div>
      </div>

      {paths.map((p) => {
        const rs = rows.filter((r) => r.path === p);
        const d = rs.filter((r) => r.status === "completed").length;
        return (
          <div key={p} className="mytrain__path">
            <b>🧭 {p}</b>
            <span className="muted">
              {d} of {rs.length} courses
            </span>
            <Progress value={Math.round((d / rs.length) * 100)} />
          </div>
        );
      })}

      {rows.length === 0 ? (
        <p className="muted">No training has been assigned to you yet.</p>
      ) : (
        <ul className="mytrain__list">
          {sorted.map((r) => {
            const course = getCourse(r.course_slug);
            const st = course ? assessmentState(user.id, course) : null;
            const started = r.status !== "not_started";
            return (
              <li key={r.id} className={r.overdue ? "is-overdue" : ""}>
                <div className="mytrain__main">
                  <b>{r.course}</b>
                  <span className="mytrain__meta">
                    <span className={`tag ${r.mandatory ? "tag--mand" : "tag--opt"}`}>{r.mandatory ? "Mandatory" : "Optional"}</span>
                    {r.due_date && <span className="muted">Due {r.due_date}</span>}
                    <StatusPill status={r.status} overdue={r.overdue} needsSeat={r.needs_seat} />
                  </span>
                  <Progress value={r.percent} label={`${r.stages_passed} of ${r.stages_total} stages`} />
                </div>
                <div className="mytrain__acts">
                  {st?.canPre && !started && (
                    <Link href={`/learn/${r.course_slug}/assessment/pre`} className="btn btn--ghost btn--sm">
                      <span className="btn__label">📝 Pre-training check</span>
                    </Link>
                  )}
                  {st?.canPost && !st.post && (
                    <Link href={`/learn/${r.course_slug}/assessment/post`} className="btn btn--ghost btn--sm">
                      <span className="btn__label">📈 Post-training check</span>
                    </Link>
                  )}
                  {st && (st.pre || st.post) && (
                    <span className="muted mytrain__scores">
                      {st.pre ? `Before ${st.pre.percent}%` : ""}
                      {st.pre && st.post ? " → " : ""}
                      {st.post ? `After ${st.post.percent}%` : ""}
                    </span>
                  )}
                  {r.needs_seat ? (
                    <span className="muted">Your company is arranging a seat.</span>
                  ) : (
                    <Link href={`/learn/${r.course_slug}`} className="btn btn--primary btn--sm">
                      <span className="btn__label">{r.status === "completed" ? "Review" : started ? "Continue" : "Start"}</span>
                      <span className="btn__arrow">→</span>
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {sessions.length > 0 && (
        <div className="mytrain__sessions">
          <b>📅 Live sessions</b>
          <ul>
            {[...upcoming, ...sessions.filter((s) => s.starts_at.slice(0, 10) < today)].slice(0, 6).map((s) => (
              <li key={s.id}>
                <span>{when(s.starts_at)}</span>
                <span>
                  {s.title} <small className="muted">· {MODES[s.mode as keyof typeof MODES] ?? s.mode}{s.location ? ` · ${s.location}` : ""}</small>
                </span>
                <span className={`spill spill--att-${s.status}`}>{s.status === "invited" ? (s.starts_at.slice(0, 10) >= today ? "Upcoming" : "Not marked") : s.status[0].toUpperCase() + s.status.slice(1)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
