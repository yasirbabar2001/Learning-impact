import { saveAttendance } from "@/lib/actions/lms";
import { attendanceOf } from "@/lib/portal/lms";

const STATUSES = [
  ["present", "Present"],
  ["late", "Late"],
  ["absent", "Absent"],
  ["excused", "Excused"],
  ["invited", "Not marked"],
] as const;

/** The attendance sheet of one live session (Company Admin, HR Manager or the session's Trainer). */
export function AttendanceSheet({ sessionId, title }: { sessionId: string; title: string }) {
  const list = attendanceOf(sessionId);
  return (
    <form action={saveAttendance} className="att-sheet">
      <input type="hidden" name="session" value={sessionId} />
      <h3>Attendance: {title}</h3>
      {list.length === 0 ? (
        <p className="muted">No participants were invited to this session.</p>
      ) : (
        <div className="table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Participant</th>
                {STATUSES.map(([, l]) => (
                  <th key={l}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.member_id}>
                  <td>
                    <strong>{p.name}</strong>
                    <span className="muted progress-sub">{p.department ?? "No department"}</span>
                  </td>
                  {STATUSES.map(([v, l]) => (
                    <td key={v} className="att-cell">
                      <input type="radio" name={`m:${p.member_id}`} value={v} defaultChecked={p.status === v} aria-label={`${p.name}: ${l}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > 0 && (
        <button className="btn btn--primary btn--sm">
          <span className="btn__label">Save attendance</span>
        </button>
      )}
    </form>
  );
}
