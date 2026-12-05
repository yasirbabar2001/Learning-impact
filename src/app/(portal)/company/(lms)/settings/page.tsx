import Link from "next/link";
import { ActionForm } from "@/components/lms/LmsForms";
import { InviteForm } from "@/components/portal/InviteForm";
import { revokeInvite } from "@/lib/actions/company";
import { saveCompanyProfile } from "@/lib/actions/lms";
import { catalogEntry } from "@/lib/courses/catalog";
import { INDUSTRIES } from "@/lib/industries";
import { invitationsOf, seatSummary } from "@/lib/portal/commerce";
import { requireLms } from "@/lib/portal/lms";

export const metadata = { title: "Company & seats" };

/** Company Admin: the company profile, seats bought for each certification, and direct invitations. */
export default async function SettingsPage() {
  const a = await requireLms(["admin"]);
  const c = a.company;
  const seats = seatSummary(c.id);
  const pending = invitationsOf(c.id).filter((i) => i.status === "pending");

  return (
    <>
      <div className="lms-head">
        <div>
          <h1 className="h2">Company & seats</h1>
          <p className="muted">Your company profile, the seats you have bought, and invitations waiting to be accepted.</p>
        </div>
      </div>
      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Company profile</h2>
          <ActionForm action={saveCompanyProfile} submit="Save profile" resetOnSuccess={false}>
            <div className="grid-2">
              <label className="lf">
                Company name *<input name="name" defaultValue={c.name} required />
              </label>
              <label className="lf">
                Industry
                <select name="industry" defaultValue={c.industry}>
                  <option value="">Not set</option>
                  {INDUSTRIES.map((i) => (
                    <option key={i.slug} value={i.name}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lf">
                City<input name="city" defaultValue={c.city} />
              </label>
              <label className="lf">
                Company size<input name="employees" defaultValue={c.employees} />
              </label>
              <label className="lf">
                Phone<input name="phone" defaultValue={c.phone} />
              </label>
            </div>
            <label className="lf">
              Office address<input name="address" defaultValue={c.address} />
            </label>
          </ActionForm>
        </section>
        <section className="lms-card" id="seats">
          <h2 className="h3">Seats</h2>
          {seats.length === 0 ? (
            <p className="muted">No seats yet.</p>
          ) : (
            <ul className="seat-list">
              {seats.map((s) => (
                <li key={s.course_slug}>
                  <strong>{catalogEntry(s.course_slug)?.title}</strong>
                  <span className="seat-bar">
                    <span style={{ width: `${(s.used / s.total) * 100}%` }} />
                    <span className="seat-bar__pending" style={{ width: `${(s.pending / s.total) * 100}%` }} />
                  </span>
                  <span className="muted">
                    {s.used} used · {s.pending} invited · {s.total - s.used - s.pending} free of {s.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/certifications" className="btn btn--primary btn--sm">
            <span className="btn__label">Buy seats</span>
            <span className="btn__arrow">→</span>
          </Link>
        </section>
      </div>
      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Quick invite by e-mail</h2>
          <p className="muted">
            For larger teams, add employees under <Link href="/company/employees" className="inline-link">Employees</Link> and use <Link href="/company/assign" className="inline-link">Assign & track</Link>.
          </p>
          <InviteForm courses={seats.map((s) => ({ slug: s.course_slug, title: catalogEntry(s.course_slug)?.title ?? s.course_slug, free: s.total - s.used - s.pending }))} />
        </section>
        <section className="lms-card">
          <h2 className="h3">Pending invitations ({pending.length})</h2>
          {pending.length === 0 ? (
            <p className="muted">None.</p>
          ) : (
            <ul className="xp-feed">
              {pending.map((p) => (
                <li key={p.id}>
                  <span>{p.email}</span>
                  <span className="muted">{catalogEntry(p.course_slug)?.title}</span>
                  <form action={revokeInvite}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="inline-link">Cancel</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
