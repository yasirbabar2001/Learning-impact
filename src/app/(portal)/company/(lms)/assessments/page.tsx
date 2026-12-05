import Link from "next/link";
import { Kpi, PrePost } from "@/components/lms/Charts";
import { assignmentRows, departmentsOf, overview, requireLms, MANAGERS } from "@/lib/portal/lms";

export const metadata = { title: "Assessments" };

/** Pre-training vs post-training assessments, and stage-test / final-exam scores, per course and per employee. */
export default async function AssessmentsPage({ searchParams }: { searchParams: Promise<{ department?: string; course?: string }> }) {
  const a = await requireLms(MANAGERS);
  const f = await searchParams;
  const o = overview(a.company.id, f);
  const rows = assignmentRows(a.company.id, f);
  const both = rows.filter((r) => r.pre != null && r.post != null);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((x, y) => x + y, 0) / xs.length) : null);
  const pre = avg(rows.filter((r) => r.pre != null).map((r) => r.pre!));
  const post = avg(rows.filter((r) => r.post != null).map((r) => r.post!));
  const depts = departmentsOf(a.company.id);

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Assessments & performance</h1>
          <p className="muted">
            Each assigned course has a 10-question <b>pre-training check</b> (taken before starting) and a <b>post-training check</b> (after every stage is passed), drawn from
            the course&apos;s exam bank. Compare them to measure learning gain.
          </p>
        </div>
      </div>
      <form className="lms-filters">
        <select name="department" defaultValue={f.department ?? ""} aria-label="Department">
          <option value="">All departments</option>
          {depts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select name="course" defaultValue={f.course ?? ""} aria-label="Course">
          <option value="">All courses</option>
          {overview(a.company.id).courses.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
        <button className="btn btn--ghost btn--sm">
          <span className="btn__label">Apply</span>
        </button>
        {(f.department || f.course) && (
          <Link href="/company/assessments" className="inline-link">
            Clear
          </Link>
        )}
      </form>
      <div className="kpis">
        <Kpi label="Average before training" value={pre != null ? `${pre}%` : "–"} note={`${rows.filter((r) => r.pre != null).length} pre-checks`} />
        <Kpi label="Average after training" value={post != null ? `${post}%` : "–"} note={`${rows.filter((r) => r.post != null).length} post-checks`} />
        <Kpi label="Average gain" value={o.kpis.improvement != null ? `${o.kpis.improvement >= 0 ? "+" : ""}${o.kpis.improvement} pts` : "–"} note={`${both.length} employee${both.length === 1 ? "" : "s"} with both`} tone={o.kpis.improvement && o.kpis.improvement > 0 ? "good" : undefined} />
        <Kpi label="Average course score" value={o.kpis.avgScore != null ? `${o.kpis.avgScore}%` : "–"} note="Final exam, else stage tests" />
      </div>
      <section className="lms-card">
        <h2 className="h3">Before vs after, by course</h2>
        <PrePost rows={o.courses.map((c) => ({ label: c.title, pre: c.pre, post: c.post, n: c.pairs }))} empty="Results appear once employees take both checks." />
      </section>
      <section className="lms-card">
        <h2 className="h3">Employee results</h2>
        <div className="table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Course</th>
                <th>Before</th>
                <th>After</th>
                <th>Gain</th>
                <th>Stage tests</th>
                <th>Final exam</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const gain = r.pre != null && r.post != null ? r.post - r.pre : null;
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      <span className="muted progress-sub">{r.department ?? "No department"}</span>
                    </td>
                    <td>{r.course}</td>
                    <td>{r.pre != null ? `${r.pre}%` : "–"}</td>
                    <td>{r.post != null ? `${r.post}%` : "–"}</td>
                    <td>{gain != null ? <b className={gain >= 0 ? "up" : "down"}>{`${gain >= 0 ? "+" : ""}${gain}`}</b> : "–"}</td>
                    <td>{r.stage_avg != null ? `${r.stage_avg}%` : "–"}</td>
                    <td>{r.exam_best != null ? `${r.exam_best}%` : "–"}</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="muted">
                    No assigned training yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
