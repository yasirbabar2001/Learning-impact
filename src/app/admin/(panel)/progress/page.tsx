import Link from "next/link";
import { issueCertificateAction } from "@/app/admin/portal-actions";
import { getCourse } from "@/lib/courses/catalog";
import { certKind } from "@/lib/certificates/kinds";
import { all } from "@/lib/db";
import { adminProgress, type ProgressFilter } from "@/lib/portal/progress";

export const dynamic = "force-dynamic";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Learner progress: every learner and course, stage by stage, with their certificates (open the PDF or the public page). */
export default async function AdminProgress({ searchParams }: { searchParams: Promise<ProgressFilter> }) {
  const f = await searchParams;
  const rows = adminProgress(f);
  const courses = all<{ course_slug: string }>("SELECT DISTINCT course_slug FROM session_progress ORDER BY course_slug")
    .map((r) => ({ slug: r.course_slug, title: getCourse(r.course_slug)?.title ?? r.course_slug }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const done = rows.filter((r) => r.passed === r.total).length;
  const certified = rows.filter((r) => r.certificates.length).length;
  const learners = new Set(rows.map((r) => r.userId)).size;
  const qs = Object.values(f).some(Boolean);

  return (
    <div className="board">
      <div className="board__head">
        <div>
          <h1 className="h3">Learner progress</h1>
          <p className="muted">
            {learners} learner(s) · {rows.length} course(s) started · {done} with every stage passed · {certified} with a certificate
          </p>
        </div>
      </div>
      <p className="muted progress-note">
        Certificates are issued automatically, with no approval: a Certificate of Completion as soon as every stage test is passed (and, for free courses, the
        Basic-level one after the free stages); the verified certificate after the final exam.
      </p>

      <form className="users-filter">
        <input name="q" defaultValue={f.q ?? ""} placeholder="Search name, e-mail, mobile, organisation…" aria-label="Search learners" />
        <select name="course" defaultValue={f.course ?? ""} aria-label="Course">
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={f.status ?? ""} aria-label="Progress">
          <option value="">Any progress</option>
          <option value="active">In progress</option>
          <option value="done">Every stage passed</option>
          <option value="certified">Has a certificate</option>
        </select>
        <button className="btn btn--ghost btn--sm">
          <span className="btn__label">Apply</span>
        </button>
        {qs && (
          <Link href="/admin/progress" className="inline-link">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <p className="muted">No learner has started a course{qs ? " matching these filters" : ""} yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="users-table progress-table">
            <thead>
              <tr>
                <th>Learner</th>
                <th>Course</th>
                <th>Stages</th>
                <th>Final exam</th>
                <th>Certificates</th>
                <th>Last active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.userId}-${r.slug}`}>
                  <td>
                    <strong>{r.name}</strong>
                    <span className="muted progress-sub">{r.email}</span>
                    {r.organisation && <span className="muted progress-sub">{r.organisation}</span>}
                  </td>
                  <td>
                    <span className="progress-course" style={{ ["--c" as string]: r.color }}>
                      {r.course}
                    </span>
                    <span className="tag progress-access">{r.access}</span>
                  </td>
                  <td>
                    <span className="progress-count">
                      {r.passed}/{r.total} passed
                    </span>
                    <span className="progress-bar" aria-hidden="true">
                      <i style={{ width: `${Math.round((r.passed / r.total) * 100)}%` }} />
                    </span>
                    <span className="progress-dots" aria-label={`${r.passed} of ${r.total} stages passed`}>
                      {r.stages.map((s, i) => (
                        <span
                          key={i}
                          className={`progress-dot ${s.passed ? "is-passed" : s.lesson ? "is-lesson" : ""}`}
                          title={`Stage ${i + 1}: ${s.title}${s.passed ? ` · passed, best ${s.best}/${s.of}` : s.lesson ? " · lesson done, test not passed" : " · not started"}`}
                        >
                          {i + 1}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td>{r.examAttempts ? `${r.examBest ?? 0}% · ${r.examAttempts} attempt(s)` : <span className="muted">Not taken</span>}</td>
                  <td>
                    {!r.certificates.some((c) => c.kind === "verified") && (
                      <form action={issueCertificateAction} className="progress-issue">
                        <input type="hidden" name="userId" value={r.userId} />
                        <input type="hidden" name="slug" value={r.slug} />
                        <input type="hidden" name="percent" value={r.examBest ?? Math.round((r.stages.reduce((n, s) => n + s.best, 0) / Math.max(1, r.stages.reduce((n, s) => n + s.of, 0))) * 100)} />
                        <button className="inline-link" title="Issue the verified certificate by hand, e.g. if an exam pass was not recorded">
                          + Issue verified certificate
                        </button>
                      </form>
                    )}
                    {r.certificates.length === 0 ? (
                      <span className="muted">{r.passed === r.total ? "Issuing…" : "Not yet"}</span>
                    ) : (
                      <ul className="progress-certs">
                        {r.certificates.map((c) => (
                          <li key={c.code}>
                            <span>
                              {certKind(c.kind).icon} {certKind(c.kind).short} · {c.percent}%
                            </span>
                            <a href={`/api/certificates/${c.code}`} target="_blank" rel="noreferrer" className="inline-link">
                              View PDF
                            </a>
                            <a href={`/verify/${c.code}`} target="_blank" rel="noreferrer" className="inline-link">
                              {c.code}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>{date(r.lastActive)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
