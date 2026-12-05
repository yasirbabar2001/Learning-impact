import "server-only";
import { all, one } from "../db";
import { AREAS } from "./career-questions";
import { pkDay } from "./daily";

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const n = (sql: string, ...p: (string | number)[]) => one<{ n: number }>(sql, ...p)?.n ?? 0;

/** Engagement figures for Admin › Engagement, all counted from what learners actually did on the site. */
export function engagementOverview() {
  const d30 = daysAgo(30);
  const today = pkDay();

  const daily = {
    today: n("SELECT COUNT(*) AS n FROM daily_answers WHERE day = ?", today),
    plays30: n("SELECT COUNT(*) AS n FROM daily_answers WHERE created_at >= ?", d30),
    players30: n("SELECT COUNT(DISTINCT user_id) AS n FROM daily_answers WHERE created_at >= ?", d30),
    correct30: n("SELECT COALESCE(SUM(correct), 0) AS n FROM daily_answers WHERE created_at >= ?", d30),
    guests30: n("SELECT COUNT(*) AS n FROM engagement_events WHERE kind = 'daily.guest' AND created_at >= ?", d30),
  };

  const career = {
    total: n("SELECT COUNT(*) AS n FROM career_results"),
    last30: n("SELECT COUNT(*) AS n FROM career_results WHERE created_at >= ?", d30),
    signedIn30: n("SELECT COUNT(*) AS n FROM career_results WHERE created_at >= ? AND user_id IS NOT NULL", d30),
    areas: topAreas(d30),
  };

  const challenge = {
    started: n("SELECT COUNT(*) AS n FROM challenge_runs"),
    active7: n("SELECT COUNT(DISTINCT user_id) AS n FROM challenge_days WHERE done_at >= ?", daysAgo(7)),
    completed: n("SELECT COUNT(*) AS n FROM challenge_runs WHERE completed_at IS NOT NULL"),
    reached: [
      { label: "Days 1–7", value: n("SELECT COUNT(*) AS n FROM (SELECT user_id, COUNT(*) c FROM challenge_days GROUP BY user_id) WHERE c BETWEEN 1 AND 7") },
      { label: "Days 8–14", value: n("SELECT COUNT(*) AS n FROM (SELECT user_id, COUNT(*) c FROM challenge_days GROUP BY user_id) WHERE c BETWEEN 8 AND 14") },
      { label: "Days 15–21", value: n("SELECT COUNT(*) AS n FROM (SELECT user_id, COUNT(*) c FROM challenge_days GROUP BY user_id) WHERE c BETWEEN 15 AND 21") },
      { label: "Days 22–29", value: n("SELECT COUNT(*) AS n FROM (SELECT user_id, COUNT(*) c FROM challenge_days GROUP BY user_id) WHERE c BETWEEN 22 AND 29") },
      { label: "All 30", value: n("SELECT COUNT(*) AS n FROM (SELECT user_id, COUNT(*) c FROM challenge_days GROUP BY user_id) WHERE c >= 30") },
    ],
  };

  const community = {
    upcoming: n("SELECT COUNT(*) AS n FROM community_items WHERE kind != 'announcement' AND published = 1 AND starts_at >= ?", new Date().toISOString()),
    registrations: n("SELECT COUNT(*) AS n FROM community_registrations"),
    registrations30: n("SELECT COUNT(*) AS n FROM community_registrations WHERE created_at >= ?", d30),
    pending: n("SELECT COUNT(*) AS n FROM ambassadors WHERE status = 'pending'"),
    approved: n("SELECT COUNT(*) AS n FROM ambassadors WHERE status = 'approved'"),
  };

  const shares = {
    links: n("SELECT COUNT(*) AS n FROM shares"),
    clicks30: n("SELECT COUNT(*) AS n FROM engagement_events WHERE kind = 'share.click' AND created_at >= ?", d30),
    views30: n("SELECT COUNT(*) AS n FROM engagement_events WHERE kind = 'share.view' AND created_at >= ?", d30),
    networks: all<{ ref: string; n: number }>(
      "SELECT substr(ref, 1, instr(ref || ':', ':') - 1) AS ref, COUNT(*) AS n FROM engagement_events WHERE kind = 'share.click' AND created_at >= ? GROUP BY 1 ORDER BY n DESC",
      d30,
    ),
  };

  // Daily activity across the features, last 14 days (Pakistan dates).
  const days = Array.from({ length: 14 }, (_, i) => pkDay(Date.now() - (13 - i) * 864e5));
  const byDay = new Map(
    all<{ day: string; n: number }>(
      `SELECT day, COUNT(*) AS n FROM (
         SELECT day FROM daily_answers WHERE created_at >= ?1
         UNION ALL SELECT date(created_at, '+5 hours') AS day FROM engagement_events WHERE created_at >= ?1 AND kind IN ('daily.guest', 'career.complete', 'challenge.day', 'community.register', 'share.click')
       ) GROUP BY day`,
      daysAgo(15),
    ).map((r) => [r.day, r.n]),
  );
  const activity = days.map((d) => ({ label: d.slice(5).replace("-", "/"), value: byDay.get(d) ?? 0 }));

  return { daily, career, challenge, community, shares, activity };
}

function topAreas(since: string) {
  const counts = new Map<string, number>();
  for (const r of all<{ areas: string }>("SELECT areas FROM career_results WHERE created_at >= ?", since)) {
    for (const id of JSON.parse(r.areas) as string[]) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([id]) => AREAS[id])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id, value]) => ({ label: AREAS[id].title, value }));
}
