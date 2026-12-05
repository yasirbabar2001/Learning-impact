import Link from "next/link";
import { ActionForm } from "@/components/lms/LmsForms";
import { addDepartment, changeEmployee, deleteDepartmentAction, importEmployees, renameDepartmentAction, saveEmployee, setEmployeeStatus } from "@/lib/actions/lms";
import { assignmentRows, departmentsOf, membersOf, requireLms, ROLE_LABELS, MANAGERS, type LmsRole } from "@/lib/portal/lms";

export const metadata = { title: "Employees" };

type Search = { q?: string; department?: string; role?: string; status?: string; registered?: string };

/** Company profile's people: add one, upload many from Excel, organise by department, set roles. */
export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const a = await requireLms(MANAGERS);
  const f = await searchParams;
  let members = membersOf(a.company.id, f);
  if (f.registered === "0") members = members.filter((m) => !m.registered);
  const depts = departmentsOf(a.company.id);
  const rows = assignmentRows(a.company.id);
  const stats = (id: string) => {
    const rs = rows.filter((r) => r.member_id === id);
    return { n: rs.length, done: rs.filter((r) => r.status === "completed").length, overdue: rs.filter((r) => r.overdue).length };
  };
  const everyone = membersOf(a.company.id);
  const roles: LmsRole[] = a.role === "admin" ? ["employee", "trainer", "hr"] : ["employee", "trainer"];

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Employees</h1>
          <p className="muted">
            {everyone.length} active · {everyone.filter((m) => m.registered).length} registered · {depts.length} departments
          </p>
        </div>
      </div>

      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Add an employee</h2>
          <ActionForm action={saveEmployee} submit="Save employee">
            <div className="grid-2">
              <label className="lf">
                Full name *<input name="name" required />
              </label>
              <label className="lf">
                Work e-mail *<input name="email" type="email" required />
              </label>
              <label className="lf">
                Employee ID<input name="employee_no" />
              </label>
              <label className="lf">
                Job title<input name="job_title" />
              </label>
              <label className="lf">
                Department
                <input name="department" list="dept-list" placeholder="Choose or type a new one" />
              </label>
              <label className="lf">
                Role
                <select name="role" defaultValue="employee">
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lf">
                Hire date<input name="hire_date" type="date" />
              </label>
              <label className="lf lf--check">
                <input type="checkbox" name="is_new_hire" /> New hire (gets onboarding paths automatically)
              </label>
            </div>
            <datalist id="dept-list">
              {depts.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
          </ActionForm>
        </section>

        <section className="lms-card">
          <h2 className="h3">Bulk registration (Excel)</h2>
          <p className="muted">
            Upload an Excel (.xlsx) or CSV file with the columns <b>Name, Email</b> and optionally Employee ID, Department, Job title, Role (Employee, HR or Trainer), New hire (Yes/No)
            and Hire date. Existing e-mails are updated, new departments are created.
          </p>
          <a href="/company/employees/template" className="btn btn--ghost btn--sm lms-dl" download>
            <span className="btn__label">⬇ Download the template</span>
          </a>
          <ActionForm action={importEmployees} submit="Upload employees" pendingLabel="Importing…" encType="multipart/form-data">
            <label className="lf">
              Excel or CSV file<input type="file" name="file" accept=".xlsx,.csv" required />
            </label>
          </ActionForm>
        </section>
      </div>

      <section className="lms-card" id="departments">
        <h2 className="h3">Departments</h2>
        <div className="dept-list">
          {depts.map((d) => (
            <div key={d.id} className="dept">
              <form action={renameDepartmentAction} className="dept__rename">
                <input type="hidden" name="id" value={d.id} />
                <input name="name" defaultValue={d.name} aria-label={`Rename ${d.name}`} />
                <button className="inline-link">Rename</button>
              </form>
              <span className="muted">{everyone.filter((m) => m.department_id === d.id).length} people</span>
              <form action={deleteDepartmentAction}>
                <input type="hidden" name="id" value={d.id} />
                <button className="inline-link inline-link--danger" title="Employees stay, without a department">
                  Remove
                </button>
              </form>
            </div>
          ))}
          <form action={addDepartment} className="dept dept--add">
            <input name="name" placeholder="New department name" aria-label="New department name" required />
            <button className="btn btn--ghost btn--sm">
              <span className="btn__label">+ Add department</span>
            </button>
          </form>
        </div>
      </section>

      <section className="lms-card">
        <div className="lms-card__head">
          <h2 className="h3">Employee directory</h2>
        </div>
        <form className="lms-filters">
          <input name="q" defaultValue={f.q ?? ""} placeholder="Search name, e-mail, ID, title…" aria-label="Search employees" />
          <select name="department" defaultValue={f.department ?? ""} aria-label="Department">
            <option value="">All departments</option>
            {depts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
            <option value="none">No department</option>
          </select>
          <select name="role" defaultValue={f.role ?? ""} aria-label="Role">
            <option value="">All roles</option>
            {(["admin", "hr", "trainer", "employee"] as LmsRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <select name="status" defaultValue={f.status ?? ""} aria-label="Status">
            <option value="">Active</option>
            <option value="left">Left the company</option>
            <option value="all">All</option>
          </select>
          <button className="btn btn--ghost btn--sm">
            <span className="btn__label">Apply</span>
          </button>
          {Object.values(f).some(Boolean) && (
            <Link href="/company/employees" className="inline-link">
              Clear
            </Link>
          )}
        </form>
        <div className="table-wrap">
          <table className="users-table emp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Role</th>
                <th>Training</th>
                <th>Account</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const s = stats(m.id);
                return (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                      {m.is_new_hire ? <span className="tag tag--new">New hire</span> : null}
                      <span className="muted progress-sub">
                        {m.email}
                        {m.employee_no ? ` · ${m.employee_no}` : ""}
                        {m.job_title ? ` · ${m.job_title}` : ""}
                      </span>
                    </td>
                    <td colSpan={2}>
                      <form action={changeEmployee} className="emp-edit">
                        <input type="hidden" name="id" value={m.id} />
                        <select name="department_id" defaultValue={m.department_id ?? ""} aria-label={`Department of ${m.name}`}>
                          <option value="">No department</option>
                          {depts.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        {m.role === "admin" ? (
                          <span className="tag">{ROLE_LABELS.admin}</span>
                        ) : (
                          <select name="role" defaultValue={m.role} aria-label={`Role of ${m.name}`}>
                            {(roles.includes(m.role) ? roles : [...roles, m.role]).map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        )}
                        <button className="inline-link">Save</button>
                      </form>
                    </td>
                    <td>
                      {s.n ? (
                        <>
                          {s.done}/{s.n} done
                          {s.overdue ? <span className="spill spill--over">⚠ {s.overdue} overdue</span> : null}
                        </>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td>{m.registered ? <span className="spill spill--completed">Registered</span> : <span className="spill spill--not_started">Not yet</span>}</td>
                    <td>
                      {m.role !== "admin" && (
                        <form action={setEmployeeStatus}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="status" value={m.status === "left" ? "active" : "left"} />
                          <button className="inline-link">{m.status === "left" ? "Reactivate" : "Mark as left"}</button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!members.length && (
                <tr>
                  <td colSpan={6} className="muted">
                    No employees match. Add one above or upload your Excel list.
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
