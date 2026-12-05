import Link from "next/link";
import { Progress, StatusPill } from "@/components/lms/Charts";
import { ActionButton, ActionForm, TargetPicker } from "@/components/lms/LmsForms";
import { assignTraining, remindNow, unassign } from "@/lib/actions/lms";
import { dateIn } from "@/lib/portal/lms-format";
import { assignableCourses, assignmentRows, departmentsOf, membersOf, requireLms, MANAGERS, type AssignFilter } from "@/lib/portal/lms";

export const metadata = { title: "Assign & track" };

/** Assign courses (mandatory or optional, with a due date) to employees or departments, and track every assignment. */
export default async function AssignPage({ searchParams }: { searchParams: Promise<AssignFilter> }) {
  const a = await requireLms(MANAGERS);
  const f = await searchParams;
  const courses = assignableCourses(a.company.id);
  const members = membersOf(a.company.id);
  const depts = departmentsOf(a.company.id).map((d) => ({ id: d.id, name: d.name, count: members.filter((m) => m.department_id === d.id).length }));
  const rows = assignmentRows(a.company.id, f);
  const in2weeks = dateIn(14);

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Assign & track training</h1>
          <p className="muted">Assign a course to selected employees or whole departments. Paid courses use your seats; free courses need none.</p>
        </div>
      </div>

      <section className="lms-card">
        <h2 className="h3">New assignment</h2>
        {courses.length === 0 ? (
          <p className="muted">
            You have no seats yet. <Link href="/certifications" className="inline-link">Choose a certification</Link> and buy seats for your team, or assign one of the free student trainings.
          </p>
        ) : (
          <ActionForm action={assignTraining} submit="Assign training" pendingLabel="Assigning…">
            <div className="grid-2">
              <label className="lf">
                Course *
                <select name="slug" required defaultValue="">
                  <option value="" disabled>
                    Choose a course
                  </option>
                  {courses.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title} {c.free ? "· free" : `· ${c.seatsLeft} seat${c.seatsLeft === 1 ? "" : "s"} left`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lf">
                Due date
                <input type="date" name="due" defaultValue={in2weeks} />
              </label>
            </div>
            <fieldset className="lf-radio">
              <legend>Type</legend>
              <label>
                <input type="radio" name="mandatory" value="mandatory" defaultChecked /> <b>Mandatory</b> (tracked for compliance, reminders sent)
              </label>
              <label>
                <input type="radio" name="mandatory" value="optional" /> <b>Optional</b> (recommended)
              </label>
            </fieldset>
            <TargetPicker members={members} departments={depts} />
          </ActionForm>
        )}
      </section>

      <section className="lms-card">
        <div className="lms-card__head">
          <h2 className="h3">All assignments ({rows.length})</h2>
          <ActionButton action={remindNow} label="🔔 Remind pending" pendingLabel="Sending…" />
        </div>
        <form className="lms-filters">
          <input name="q" defaultValue={f.q ?? ""} placeholder="Search employee…" aria-label="Search employee" />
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
            {[...new Map(assignmentRows(a.company.id).map((r) => [r.course_slug, r.course])).entries()].map(([slug, title]) => (
              <option key={slug} value={slug}>
                {title}
              </option>
            ))}
          </select>
          <select name="status" defaultValue={f.status ?? ""} aria-label="Status">
            <option value="">Any status</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In progress</option>
            <option value="not_started">Not started</option>
            <option value="overdue">Overdue</option>
          </select>
          <select name="mandatory" defaultValue={f.mandatory ?? ""} aria-label="Type">
            <option value="">Mandatory & optional</option>
            <option value="1">Mandatory</option>
            <option value="0">Optional</option>
          </select>
          <button className="btn btn--ghost btn--sm">
            <span className="btn__label">Apply</span>
          </button>
          {Object.values(f).some(Boolean) && (
            <Link href="/company/assign" className="inline-link">
              Clear
            </Link>
          )}
        </form>
        <div className="table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Course</th>
                <th>Due</th>
                <th>Progress</th>
                <th>Score</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.name}</strong>
                    <span className="muted progress-sub">{r.department ?? "No department"}</span>
                  </td>
                  <td>
                    {r.course}
                    <span className={`tag ${r.mandatory ? "tag--mand" : "tag--opt"}`}>{r.mandatory ? "Mandatory" : "Optional"}</span>
                    {r.path && <span className="muted progress-sub">Path: {r.path}</span>}
                  </td>
                  <td>{r.due_date || "–"}</td>
                  <td>
                    <Progress value={r.percent} label={`${r.stages_passed} of ${r.stages_total} stages`} />
                    <span className="muted progress-sub">
                      {r.stages_passed}/{r.stages_total} stages
                    </span>
                  </td>
                  <td>{r.exam_best != null ? `${r.exam_best}% exam` : r.stage_avg != null ? `${r.stage_avg}% tests` : "–"}</td>
                  <td>
                    <StatusPill status={r.status} overdue={r.overdue} needsSeat={r.needs_seat} />
                    {r.certificate && (
                      <a className="inline-link progress-sub" href={`/verify/${r.certificate}`} target="_blank" rel="noreferrer">
                        {r.certificate}
                      </a>
                    )}
                  </td>
                  <td>
                    <form action={unassign}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="inline-link inline-link--danger">Remove</button>
                    </form>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="muted">
                    No assignments match.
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
