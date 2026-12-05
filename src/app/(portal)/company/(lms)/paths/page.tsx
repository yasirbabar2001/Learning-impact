import { ActionForm, TargetPicker } from "@/components/lms/LmsForms";
import { addPathCourseAction, assignPathAction, createPathAction, deletePathAction, removePathCourseAction } from "@/lib/actions/lms";
import { assignableCourses, departmentsOf, membersOf, pathsOf, requireLms, MANAGERS } from "@/lib/portal/lms";

export const metadata = { title: "Learning paths" };

/** Learning paths: a sequence of courses (each mandatory or optional). Onboarding paths can go to every new hire automatically. */
export default async function PathsPage() {
  const a = await requireLms(MANAGERS);
  const paths = pathsOf(a.company.id);
  const courses = assignableCourses(a.company.id);
  const members = membersOf(a.company.id);
  const depts = departmentsOf(a.company.id).map((d) => ({ id: d.id, name: d.name, count: members.filter((m) => m.department_id === d.id).length }));

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Learning paths</h1>
          <p className="muted">Bundle courses into a path, such as new-hire onboarding, and assign it in one step. Each course can be mandatory or optional.</p>
        </div>
      </div>

      <section className="lms-card">
        <h2 className="h3">Create a learning path</h2>
        <ActionForm action={createPathAction} submit="Create path">
          <div className="grid-2">
            <label className="lf">
              Name *<input name="name" required placeholder="e.g. New Hire Onboarding 2027" />
            </label>
            <label className="lf">
              Type
              <select name="kind" defaultValue="onboarding">
                <option value="onboarding">New hire onboarding</option>
                <option value="custom">Custom path (role, skill or department)</option>
              </select>
            </label>
            <label className="lf">
              Days to complete<input name="due_days" type="number" min="1" max="365" defaultValue="30" />
            </label>
            <label className="lf lf--check">
              <input type="checkbox" name="auto" defaultChecked /> Assign automatically to every new hire
            </label>
          </div>
          <label className="lf">
            Description<input name="description" placeholder="What employees will achieve" />
          </label>
          <fieldset className="lf-radio">
            <legend>Courses (you can add more later)</legend>
            <div className="chip-wrap">
              {courses.map((c) => (
                <label key={c.slug} className="chip-check">
                  <input type="checkbox" name="courses" value={c.slug} /> {c.title}
                </label>
              ))}
              {!courses.length && <p className="muted">Buy seats for a certification to add it to a path.</p>}
            </div>
          </fieldset>
        </ActionForm>
      </section>

      {paths.length === 0 && <p className="muted lms-empty">No learning paths yet.</p>}
      {paths.map((p) => (
        <section key={p.id} className="lms-card path-card">
          <div className="lms-card__head">
            <div>
              <h2 className="h3">
                {p.kind === "onboarding" ? "🧭 " : "📚 "}
                {p.name}
              </h2>
              <p className="muted">
                {p.kind === "onboarding" ? "New hire onboarding" : "Custom path"} · {p.courses.length} course{p.courses.length === 1 ? "" : "s"} · {p.due_days} days to complete · assigned to {p.members}{" "}
                employee{p.members === 1 ? "" : "s"}
                {p.auto_new_hires ? " · auto-assigned to new hires" : ""}
              </p>
              {p.description && <p>{p.description}</p>}
            </div>
            <form action={deletePathAction}>
              <input type="hidden" name="path" value={p.id} />
              <button className="inline-link inline-link--danger">Delete path</button>
            </form>
          </div>
          <ol className="path-steps">
            {p.courses.map((c, i) => (
              <li key={c.slug}>
                <span className="path-steps__n">{i + 1}</span>
                <span>{c.title}</span>
                <span className={`tag ${c.mandatory ? "tag--mand" : "tag--opt"}`}>{c.mandatory ? "Mandatory" : "Optional"}</span>
                <form action={removePathCourseAction}>
                  <input type="hidden" name="path" value={p.id} />
                  <input type="hidden" name="slug" value={c.slug} />
                  <button className="inline-link inline-link--danger">Remove</button>
                </form>
              </li>
            ))}
          </ol>
          <form action={addPathCourseAction} className="lms-filters">
            <input type="hidden" name="path" value={p.id} />
            <select name="slug" required defaultValue="" aria-label="Course to add">
              <option value="" disabled>
                Add a course…
              </option>
              {courses
                .filter((c) => !p.courses.some((x) => x.slug === c.slug))
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
            </select>
            <select name="mandatory" defaultValue="mandatory" aria-label="Mandatory or optional">
              <option value="mandatory">Mandatory</option>
              <option value="optional">Optional</option>
            </select>
            <button className="btn btn--ghost btn--sm">
              <span className="btn__label">+ Add</span>
            </button>
          </form>
          {p.courses.length > 0 && (
            <details className="path-assign">
              <summary>Assign this path to employees →</summary>
              <ActionForm action={assignPathAction} submit="Assign path" pendingLabel="Assigning…">
                <input type="hidden" name="path" value={p.id} />
                <TargetPicker members={members} departments={depts} newHires />
              </ActionForm>
            </details>
          )}
        </section>
      ))}
    </>
  );
}
