import Link from "next/link";
import { AttendanceSheet } from "@/components/lms/Attendance";
import { Kpi, PrePost, Progress, StatusPill } from "@/components/lms/Charts";
import { assignmentRows, requireLms, sessionsOf } from "@/lib/portal/lms";
import { MODES, when } from "@/lib/portal/lms-format";

export const metadata = { title: "Trainer desk" };

/** Trainer: their sessions and attendance, and how the learners of their courses are progressing. */
export default async function TrainerDesk({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  const a = await requireLms(["admin", "hr", "trainer"]);
  const { session } = await searchParams;
  const mine = sessionsOf(a.company.id, a.member.id);
  const courses = [...new Set(mine.map((s) => s.course_slug).filter(Boolean))];
  const learners = assignmentRows(a.company.id, { trainerCourses: courses });
  const open = mine.find((s) => s.id === session);
  const now = new Date().toISOString();
  const upcoming = mine.filter((s) => s.starts_at >= now.slice(0, 10)).reverse();
  const past = mine.filter((s) => s.starts_at < now.slice(0, 10));
  const marked = mine.reduce((n, s) => n + s.present + s.late + s.absent + s.excused, 0);
  const attended = mine.reduce((n, s) => n + s.present + s.late, 0);
  const pairs = learners.filter((r) => r.pre != null && r.post != null);
  const byCourse = courses.map((slug) => {
    const rs = pairs.filter((r) => r.course_slug === slug);
    const avg = (k: "pre" | "post") => (rs.length ? Math.round(rs.reduce((n, r) => n + (r[k] ?? 0), 0) / rs.length) : null);
    return { label: learners.find((r) => r.course_slug === slug)?.course ?? slug, pre: avg("pre"), post: avg("post"), n: rs.length };
  });

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Trainer desk</h1>
          <p className="muted">Your sessions, attendance and the progress of the learners in your courses.</p>
        </div>
      </div>
      <div className="kpis">
        <Kpi label="Upcoming sessions" value={upcoming.length} />
        <Kpi label="Sessions delivered" value={past.length} />
        <Kpi label="Attendance rate" value={marked ? `${Math.round((attended / marked) * 100)}%` : "–"} note={`${marked} marked`} />
        <Kpi label="Learners in my courses" value={new Set(learners.map((r) => r.member_id)).size} note={`${learners.filter((r) => r.status === "completed").length} completed`} />
      </div>

      {open && (
        <section className="lms-card" id="attendance">
          <div className="lms-card__head">
            <p className="muted">
              {when(open.starts_at)} · {MODES[open.mode]}
              {open.location ? ` · ${open.location}` : ""}
            </p>
            <Link href="/company/trainer" className="inline-link">
              Close
            </Link>
          </div>
          <AttendanceSheet sessionId={open.id} title={open.title} />
        </section>
      )}

      <section className="lms-card">
        <h2 className="h3">My sessions</h2>
        {mine.length === 0 ? (
          <p className="muted">No sessions are assigned to you yet. Your Company Admin or HR Manager schedules them under Sessions & attendance.</p>
        ) : (
          <ul className="sess-list">
            {[...upcoming, ...past].map((s) => (
              <li key={s.id} className={s.starts_at >= now.slice(0, 10) ? "is-upcoming" : ""}>
                <span className="sess-list__date">{when(s.starts_at)}</span>
                <span>
                  <b>{s.title}</b>
                  <small className="muted">
                    {MODES[s.mode]}
                    {s.course ? ` · ${s.course}` : ""}
                    {s.location ? ` · ${s.location}` : ""} · {s.invited} participants
                  </small>
                </span>
                <Link href={`/company/trainer?session=${s.id}#attendance`} className="btn btn--ghost btn--sm">
                  <span className="btn__label">Mark attendance</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Before vs after training</h2>
          <PrePost rows={byCourse} empty="Appears once your learners take both checks." />
        </section>
        <section className="lms-card">
          <h2 className="h3">Learners in my courses</h2>
          {learners.length === 0 ? (
            <p className="muted">Link a course to your sessions to follow its learners here.</p>
          ) : (
            <div className="table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Learner</th>
                    <th>Course</th>
                    <th>Progress</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {learners.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <span className="muted progress-sub">{r.department ?? "No department"}</span>
                      </td>
                      <td>{r.course}</td>
                      <td>
                        <Progress value={r.percent} />
                      </td>
                      <td>
                        <StatusPill status={r.status} overdue={r.overdue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
