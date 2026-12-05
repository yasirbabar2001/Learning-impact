import Link from "next/link";
import { Columns, HBars, Kpi, PrePost, Progress, StatusBar, StatusPill } from "@/components/lms/Charts";
import { ActionButton } from "@/components/lms/LmsForms";
import { remindNow } from "@/lib/actions/lms";
import { leaderboard, publicName } from "@/lib/portal/game";
import { departmentsOf, MANAGERS, overview, requireLms } from "@/lib/portal/lms";

export const metadata = { title: "Overview" };

/** Company Admin / HR Manager: the whole workforce development journey on one screen. */
export default async function LmsOverview({ searchParams }: { searchParams: Promise<{ department?: string; course?: string }> }) {
  const a = await requireLms(MANAGERS);
  const f = await searchParams;
  const o = overview(a.company.id, f);
  const all = f.department || f.course ? overview(a.company.id) : o;
  const depts = departmentsOf(a.company.id);
  const k = o.kpis;
  const board = leaderboard({ companyId: a.company.id, days: 30, limit: 5 });
  const attention = o.rows.filter((r) => r.overdue || r.needs_seat).slice(0, 8);

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Workforce learning</h1>
          <p className="muted">Training progress, scores and compliance across {a.company.name}.</p>
        </div>
        <ActionButton action={remindNow} label="🔔 Send reminders now" pendingLabel="Sending…" />
      </div>

      <form className="lms-filters" aria-label="Filter the dashboard">
        <select name="department" defaultValue={f.department ?? ""} aria-label="Department">
          <option value="">All departments</option>
          {depts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          <option value="none">No department</option>
        </select>
        <select name="course" defaultValue={f.course ?? ""} aria-label="Course">
          <option value="">All courses</option>
          {all.courses.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
        <button className="btn btn--ghost btn--sm">
          <span className="btn__label">Apply</span>
        </button>
        {(f.department || f.course) && (
          <Link href="/company" className="inline-link">
            Clear filters
          </Link>
        )}
      </form>

      <div className="kpis">
        <Kpi label="Employees" value={k.employees} note={`${k.registered} registered · ${k.active30} active in 30 days`} />
        <Kpi label="Completion rate" value={`${k.completionRate}%`} note={<Progress value={k.completionRate} />} tone={k.completionRate >= 70 ? "good" : undefined} />
        <Kpi label="Trainings assigned" value={k.assignments} note={`${k.completed} completed · ${k.inProgress} in progress`} />
        <Kpi label="Overdue" value={k.overdue} note={`${k.mandatoryOverdue} mandatory`} tone={k.overdue ? "warn" : "good"} />
        <Kpi label="Average score" value={k.avgScore != null ? `${k.avgScore}%` : "–"} note="Final exam, else stage tests" />
        <Kpi label="Pre → post improvement" value={k.improvement != null ? `${k.improvement >= 0 ? "+" : ""}${k.improvement} pts` : "–"} note="Average per employee" tone={k.improvement && k.improvement > 0 ? "good" : undefined} />
        <Kpi label="Certificates earned" value={k.certificates} note="Completion & verified" />
        <Kpi label="Attendance rate" value={k.attendanceRate != null ? `${k.attendanceRate}%` : "–"} note="Live sessions" />
      </div>

      {o.insights.length > 0 && (
        <section className="lms-card insights" aria-labelledby="ins">
          <h2 className="h3" id="ins">
            Insights & next actions
          </h2>
          <ul>
            {o.insights.map((i) => (
              <li key={i.text} className={`insight insight--${i.tone}`}>
                <span aria-hidden="true">{i.tone === "warn" ? "⚠" : i.tone === "good" ? "✓" : "ℹ"}</span>
                <p>{i.text}</p>
                {i.href && (
                  <Link href={i.href} className="inline-link">
                    {i.cta} →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Training status</h2>
          <p className="muted lms-card__sub">{k.assignments} assigned trainings</p>
          <StatusBar completed={k.completed} inProgress={k.inProgress} notStarted={k.notStarted} overdue={k.overdue} />
        </section>
        <section className="lms-card">
          <h2 className="h3">Completion by department</h2>
          <p className="muted lms-card__sub">Share of assigned trainings completed</p>
          <HBars
            rows={o.byDept.filter((d) => d.assigned).map((d) => ({ label: d.name, value: d.pct, hint: `${d.name}: ${d.completed} of ${d.assigned} completed, ${d.overdue} overdue, ${d.people} people`, href: `/company?department=${d.id}` }))}
            empty="Assign training to see completion by department."
          />
        </section>
        <section className="lms-card">
          <h2 className="h3">Completions per week</h2>
          <p className="muted lms-card__sub">Trainings completed, last 8 weeks</p>
          <Columns data={o.weeks} empty="No completions in the last 8 weeks yet." />
        </section>
        <section className="lms-card">
          <h2 className="h3">Before vs after training</h2>
          <p className="muted lms-card__sub">Average pre- and post-training assessment by course</p>
          <PrePost rows={o.courses.map((c) => ({ label: c.title, pre: c.pre, post: c.post, n: c.pairs }))} empty="Results appear once employees take both the pre- and post-training assessment." />
        </section>
      </div>

      <div className="lms-grid lms-grid--wide">
        <section className="lms-card">
          <div className="lms-card__head">
            <h2 className="h3">Needs attention</h2>
            <Link href="/company/assign?status=overdue" className="inline-link">
              All overdue →
            </Link>
          </div>
          {attention.length === 0 ? (
            <p className="muted">Nothing overdue. 🎉</p>
          ) : (
            <div className="table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Course</th>
                    <th>Due</th>
                    <th>Progress</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {attention.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <span className="muted progress-sub">{r.department ?? "No department"}</span>
                      </td>
                      <td>
                        {r.course}
                        {r.mandatory ? <span className="tag tag--mand">Mandatory</span> : null}
                      </td>
                      <td>{r.due_date || "–"}</td>
                      <td>
                        <Progress value={r.percent} />
                      </td>
                      <td>
                        <StatusPill status={r.status} overdue={r.overdue} needsSeat={r.needs_seat} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="lms-card">
          <h2 className="h3">Top learners (30 days)</h2>
          {board.length === 0 ? (
            <p className="muted">No activity in the last 30 days yet.</p>
          ) : (
            <ol className="toplist">
              {board.map((b, i) => (
                <li key={b.id}>
                  <span className="toplist__n">{i + 1}</span>
                  <span>{publicName(b.name)}</span>
                  <b>{b.xp.toLocaleString()} XP</b>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <details className="lms-card lms-table-view">
        <summary>Show the data behind the charts</summary>
        <div className="table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>People</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Overdue</th>
                <th>Completion</th>
              </tr>
            </thead>
            <tbody>
              {o.byDept.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{d.people}</td>
                  <td>{d.assigned}</td>
                  <td>{d.completed}</td>
                  <td>{d.overdue}</td>
                  <td>{d.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="users-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Pre avg</th>
                <th>Post avg</th>
                <th>Pairs</th>
              </tr>
            </thead>
            <tbody>
              {o.courses.map((c) => (
                <tr key={c.slug}>
                  <td>{c.title}</td>
                  <td>{c.assigned}</td>
                  <td>{c.completed}</td>
                  <td>{c.pre ?? "–"}</td>
                  <td>{c.post ?? "–"}</td>
                  <td>{c.pairs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
