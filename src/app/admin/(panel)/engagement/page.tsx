import { Columns, HBars, Kpi } from "@/components/lms/Charts";
import { engagementOverview } from "@/lib/engage/analytics";

export const metadata = { title: "Engagement" };
export const dynamic = "force-dynamic";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

/** Engagement analytics for the free learning features, counted from real activity on the site. */
export default async function AdminEngagement() {
  const o = engagementOverview();
  const maxReached = Math.max(1, ...o.challenge.reached.map((r) => r.value));
  const maxArea = Math.max(1, ...o.career.areas.map((r) => r.value));
  const maxNet = Math.max(1, ...o.shares.networks.map((r) => r.n));
  return (
    <div className="board dash-admin">
      <div className="board__head">
        <div>
          <h1 className="h3">Engagement</h1>
          <p className="muted">
            How people use the free learning features. Counted on this site only, with no third-party trackers; visitors who are not signed in are counted
            without any identity.
          </p>
        </div>
      </div>

      <h2 className="h3 eng-h">⚡ Today&apos;s Learning Challenge</h2>
      <div className="kpis">
        <Kpi label="Played today (signed in)" value={o.daily.today} />
        <Kpi label="Plays, last 30 days" value={o.daily.plays30} note={`${o.daily.players30} learners`} />
        <Kpi label="Correct answers" value={pct(o.daily.correct30, o.daily.plays30)} note="Last 30 days" />
        <Kpi label="Guest plays, 30 days" value={o.daily.guests30} note="Visitors without an account" />
      </div>

      <h2 className="h3 eng-h">🧭 Career Assessment · 🏅 30-Day Challenge</h2>
      <div className="kpis">
        <Kpi label="Assessments, 30 days" value={o.career.last30} note={`${o.career.signedIn30} signed in · ${o.career.total} all time`} />
        <Kpi label="Challenges started" value={o.challenge.started} />
        <Kpi label="Active in last 7 days" value={o.challenge.active7} />
        <Kpi label="Completed all 30 days" value={o.challenge.completed} note={pct(o.challenge.completed, o.challenge.started) + " of starters"} tone={o.challenge.completed ? "good" : undefined} />
      </div>

      <h2 className="h3 eng-h">🤝 Community · ↗ Sharing</h2>
      <div className="kpis">
        <Kpi label="Upcoming webinars & sessions" value={o.community.upcoming} />
        <Kpi label="Registrations" value={o.community.registrations} note={`${o.community.registrations30} in 30 days`} />
        <Kpi label="Ambassadors" value={o.community.approved} note={`${o.community.pending} applications waiting`} tone={o.community.pending ? "warn" : undefined} />
        <Kpi label="Share links · clicks (30 d)" value={`${o.shares.links} · ${o.shares.clicks30}`} note={`${o.shares.views30} views of shared pages`} />
      </div>

      <div className="lms-grid">
        <section className="lms-card">
          <h2 className="h3">Daily activity</h2>
          <p className="muted lms-card__sub">Challenge plays, assessments, challenge days, registrations and shares, last 14 days</p>
          <Columns data={o.activity.map((a) => ({ label: a.label, n: a.value }))} empty="No activity in the last 14 days yet." />
        </section>
        <section className="lms-card">
          <h2 className="h3">How far challengers get</h2>
          <p className="muted lms-card__sub">Learners by number of days completed</p>
          <HBars rows={o.challenge.reached.map((r) => ({ label: r.label, value: r.value }))} unit="" max={maxReached} empty="No one has started yet." />
        </section>
        <section className="lms-card">
          <h2 className="h3">Most recommended focus areas</h2>
          <p className="muted lms-card__sub">Career Assessment results, last 30 days</p>
          <HBars rows={o.career.areas} unit="" max={maxArea} empty="No assessments in the last 30 days." />
        </section>
        <section className="lms-card">
          <h2 className="h3">Where learners share</h2>
          <p className="muted lms-card__sub">Share button clicks by network, last 30 days</p>
          <HBars rows={o.shares.networks.map((r) => ({ label: r.ref, value: r.n }))} unit="" max={maxNet} empty="No shares in the last 30 days." />
        </section>
      </div>
    </div>
  );
}
