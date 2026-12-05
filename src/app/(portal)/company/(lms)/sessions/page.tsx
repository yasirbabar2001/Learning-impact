import Link from "next/link";
import { Progress } from "@/components/lms/Charts";
import { AttendanceSheet } from "@/components/lms/Attendance";
import { ActionForm, TargetPicker } from "@/components/lms/LmsForms";
import { createSessionAction, deleteSessionAction } from "@/lib/actions/lms";
import { MODES, when } from "@/lib/portal/lms-format";
import { assignableCourses, departmentsOf, membersOf, requireLms, sessionsOf, MANAGERS } from "@/lib/portal/lms";

export const metadata = { title: "Sessions & attendance" };


/** Live training sessions (classroom or online), their participants and attendance records. */
export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  const a = await requireLms(MANAGERS);
  const { session } = await searchParams;
  const sessions = sessionsOf(a.company.id);
  const members = membersOf(a.company.id);
  const depts = departmentsOf(a.company.id).map((d) => ({ id: d.id, name: d.name, count: members.filter((m) => m.department_id === d.id).length }));
  const trainers = members.filter((m) => m.role === "trainer" || m.role === "hr" || m.role === "admin");
  const courses = assignableCourses(a.company.id);
  const open = sessions.find((s) => s.id === session);
  const now = new Date().toISOString();

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Sessions & attendance</h1>
          <p className="muted">Schedule classroom or live online sessions, invite participants and keep an attendance record.</p>
        </div>
      </div>

      {open && (
        <section className="lms-card" id="attendance">
          <div className="lms-card__head">
            <p className="muted">
              {when(open.starts_at)} · {MODES[open.mode]}
              {open.location ? ` · ${open.location}` : ""}
              {open.trainer ? ` · Trainer: ${open.trainer}` : ""}
            </p>
            <Link href="/company/sessions" className="inline-link">
              Close
            </Link>
          </div>
          <AttendanceSheet sessionId={open.id} title={open.title} />
        </section>
      )}

      <section className="lms-card">
        <h2 className="h3">Sessions ({sessions.length})</h2>
        <div className="table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Session</th>
                <th>When</th>
                <th>Trainer</th>
                <th>Participants</th>
                <th>Attendance</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const marked = s.present + s.late + s.absent + s.excused;
                return (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong>
                      <span className="muted progress-sub">
                        {MODES[s.mode]}
                        {s.course ? ` · ${s.course}` : ""}
                        {s.location ? ` · ${s.location}` : ""}
                      </span>
                    </td>
                    <td>
                      {when(s.starts_at)}
                      {s.starts_at > now ? <span className="tag tag--new">Upcoming</span> : null}
                    </td>
                    <td>{s.trainer ?? "–"}</td>
                    <td>{s.invited}</td>
                    <td>{marked ? <Progress value={Math.round(((s.present + s.late) / marked) * 100)} label={`${s.present} present, ${s.late} late, ${s.absent} absent, ${s.excused} excused`} /> : <span className="muted">Not marked</span>}</td>
                    <td className="row-actions">
                      <Link href={`/company/sessions?session=${s.id}#attendance`} className="inline-link">
                        Attendance
                      </Link>
                      <form action={deleteSessionAction}>
                        <input type="hidden" name="session" value={s.id} />
                        <button className="inline-link inline-link--danger">Delete</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
              {!sessions.length && (
                <tr>
                  <td colSpan={6} className="muted">
                    No sessions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lms-card">
        <h2 className="h3">Schedule a session</h2>
        <ActionForm action={createSessionAction} submit="Schedule session">
          <div className="grid-2">
            <label className="lf">
              Title *<input name="title" required placeholder="e.g. Customer service workshop" />
            </label>
            <label className="lf">
              Linked course (optional)
              <select name="slug" defaultValue="">
                <option value="">None</option>
                {courses.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="lf">
              Date *<input name="date" type="date" required />
            </label>
            <label className="lf">
              Time<input name="time" type="time" />
            </label>
            <label className="lf">
              Format
              <select name="mode" defaultValue="onsite">
                {Object.entries(MODES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="lf">
              Location or meeting link<input name="location" />
            </label>
            <label className="lf">
              Trainer
              <select name="trainer" defaultValue="">
                <option value="">Not set</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <TargetPicker members={members} departments={depts} />
        </ActionForm>
      </section>
    </>
  );
}
