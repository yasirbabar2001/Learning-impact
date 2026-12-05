import { CommunityItemForm } from "@/components/admin/CommunityItemForm";
import { decideAmbassadorAction, deleteItemAction } from "@/app/admin/engage-actions";
import { allAmbassadors, allItems, attendeesOf, ITEM_KINDS, pkWhen } from "@/lib/engage/community";

export const metadata = { title: "Community" };
export const dynamic = "force-dynamic";

const local = (iso: string) => (iso ? new Date(Date.parse(iso) + 5 * 36e5).toISOString().slice(0, 16) : "");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Webinars, live sessions, announcements and student ambassador applications for the public Community page. */
export default async function AdminCommunity({ searchParams }: { searchParams: Promise<{ edit?: string; who?: string }> }) {
  const { edit, who } = await searchParams;
  const items = allItems();
  const editing = items.find((i) => i.id === edit);
  const amb = allAmbassadors();
  return (
    <div className="board dash-admin">
      <div className="board__head">
        <div>
          <h1 className="h3">Learning Community</h1>
          <p className="muted">
            What appears on <a href="/community" target="_blank" className="inline-link">/community</a>: free webinars, live sessions, announcements and approved student
            ambassadors. Nothing is shown until you add it.
          </p>
        </div>
      </div>

      <section className="lms-card">
        <h2 className="h3">{editing ? `Edit: ${editing.title}` : "Add a webinar, session or announcement"}</h2>
        <CommunityItemForm
          key={editing?.id ?? "new"}
          item={editing ? { ...editing, startsLocal: local(editing.starts_at) } : undefined}
        />
      </section>

      <section className="lms-card">
        <h2 className="h3">Everything on the Community page ({items.length})</h2>
        {items.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>When</th>
                  <th>Registered</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <strong>{i.title}</strong>
                      <span className="muted progress-sub">{ITEM_KINDS[i.kind].label}</span>
                    </td>
                    <td>{i.kind === "announcement" ? day(i.created_at) : pkWhen(i.starts_at)}</td>
                    <td>
                      {i.kind === "announcement" ? "–" : (
                        <a href={`/admin/community?who=${i.id}#who`} className="inline-link">
                          {i.registered}
                        </a>
                      )}
                    </td>
                    <td>{i.published ? "Published" : "Hidden"}</td>
                    <td className="row-actions">
                      <a href={`/admin/community?edit=${i.id}`} className="inline-link">
                        Edit
                      </a>
                      <form action={deleteItemAction}>
                        <input type="hidden" name="id" value={i.id} />
                        <button className="inline-link danger">Delete</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {who && (
          <div id="who" className="comm-who">
            <h3 className="h3">Registered for: {items.find((i) => i.id === who)?.title}</h3>
            <ul>
              {attendeesOf(who).map((a) => (
                <li key={a.email}>
                  {a.name} · <a href={`mailto:${a.email}`} className="inline-link">{a.email}</a> <span className="muted">({day(a.created_at)})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="lms-card">
        <h2 className="h3">Student ambassador applications ({amb.length})</h2>
        {amb.length === 0 ? (
          <p className="muted">No applications yet.</p>
        ) : (
          <ul className="amb-admin">
            {amb.map((a) => (
              <li key={a.id} className={`amb-admin__item is-${a.status}`}>
                <div>
                  <b>{a.name}</b> <span className="muted">· {a.email}{a.is_student ? " · Student" : ""}</span>
                  <p className="muted">
                    {[a.program, a.institution, a.city].filter(Boolean).join(" · ")} · applied {day(a.created_at)} · {a.show_publicly ? "may be listed publicly" : "not listed publicly"}
                    {a.linkedin && (
                      <>
                        {" "}
                        · <a href={a.linkedin} target="_blank" rel="noopener noreferrer" className="inline-link">LinkedIn</a>
                      </>
                    )}
                  </p>
                  <p>{a.motivation}</p>
                </div>
                <form action={decideAmbassadorAction} className="amb-admin__actions">
                  <input type="hidden" name="id" value={a.id} />
                  <span className={`badge ${a.status === "approved" ? "badge--confirmed" : a.status === "pending" ? "badge--new" : "badge--closed"}`}>{a.status}</span>
                  {a.status !== "approved" && (
                    <button className="btn btn--primary btn--sm" name="status" value="approved">
                      <span className="btn__label">Approve</span>
                    </button>
                  )}
                  {a.status !== "declined" && (
                    <button className="btn btn--ghost btn--sm" name="status" value="declined">
                      <span className="btn__label">Decline</span>
                    </button>
                  )}
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
