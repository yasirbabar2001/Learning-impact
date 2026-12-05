import "server-only";
import { all, now, one, run } from "../db";
import { newId } from "../portal/auth";
import { publicName } from "../portal/game";

export type ItemKind = "webinar" | "session" | "announcement";
export type CommunityItem = {
  id: string;
  kind: ItemKind;
  title: string;
  body: string;
  starts_at: string;
  duration_min: number;
  host: string;
  link: string;
  published: number;
  created_at: string;
};

export const ITEM_KINDS: Record<ItemKind, { label: string; icon: string }> = {
  webinar: { label: "Free webinar", icon: "🎥" },
  session: { label: "Live session", icon: "📍" },
  announcement: { label: "Announcement", icon: "📣" },
};

/** Upcoming webinars and sessions (including ones that started up to two hours ago, so "live now" still shows). */
export function upcomingEvents(): (CommunityItem & { registered: number; live: boolean })[] {
  const since = new Date(Date.now() - 2 * 36e5).toISOString();
  const t = Date.now();
  return all<CommunityItem & { registered: number }>(
    `SELECT i.*, (SELECT COUNT(*) FROM community_registrations r WHERE r.item_id = i.id) AS registered
     FROM community_items i WHERE i.published = 1 AND i.kind != 'announcement' AND i.starts_at >= ? ORDER BY i.starts_at LIMIT 12`,
    since,
  ).map((i) => ({ ...i, live: Date.parse(i.starts_at) <= t && t <= Date.parse(i.starts_at) + i.duration_min * 6e4 }));
}

/** "Sat 14 Mar, 7:00 pm" in Pakistan time. */
export const pkWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Karachi", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) + " PKT";

export const pastEventsCount = () =>
  one<{ n: number }>("SELECT COUNT(*) AS n FROM community_items WHERE published = 1 AND kind != 'announcement' AND starts_at < ?", new Date(Date.now() - 2 * 36e5).toISOString())?.n ?? 0;

export const announcements = (limit = 6) =>
  all<CommunityItem>("SELECT * FROM community_items WHERE published = 1 AND kind = 'announcement' ORDER BY created_at DESC LIMIT ?", limit);

export const allItems = () =>
  all<CommunityItem & { registered: number }>(
    "SELECT i.*, (SELECT COUNT(*) FROM community_registrations r WHERE r.item_id = i.id) AS registered FROM community_items i ORDER BY CASE WHEN i.kind = 'announcement' THEN i.created_at ELSE i.starts_at END DESC",
  );

export const itemById = (id: string) => one<CommunityItem>("SELECT * FROM community_items WHERE id = ?", id) ?? null;

export function saveItem(id: string | null, f: Omit<CommunityItem, "id" | "created_at">) {
  if (id) {
    run(
      "UPDATE community_items SET kind = ?, title = ?, body = ?, starts_at = ?, duration_min = ?, host = ?, link = ?, published = ? WHERE id = ?",
      f.kind,
      f.title,
      f.body,
      f.starts_at,
      f.duration_min,
      f.host,
      f.link,
      f.published,
      id,
    );
    return id;
  }
  const nid = newId();
  run(
    "INSERT INTO community_items (id, kind, title, body, starts_at, duration_min, host, link, published, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    nid,
    f.kind,
    f.title,
    f.body,
    f.starts_at,
    f.duration_min,
    f.host,
    f.link,
    f.published,
    now(),
  );
  return nid;
}

export const deleteItem = (id: string) => run("DELETE FROM community_items WHERE id = ?", id);

export const registrationsOf = (userId: string) => new Set(all<{ item_id: string }>("SELECT item_id FROM community_registrations WHERE user_id = ?", userId).map((r) => r.item_id));

export const register = (itemId: string, userId: string) =>
  run("INSERT OR IGNORE INTO community_registrations (item_id, user_id, created_at) VALUES (?, ?, ?)", itemId, userId, now()).changes > 0;
export const unregister = (itemId: string, userId: string) => run("DELETE FROM community_registrations WHERE item_id = ? AND user_id = ?", itemId, userId);

export const attendeesOf = (itemId: string) =>
  all<{ name: string; email: string; created_at: string }>(
    "SELECT u.name, u.email, r.created_at FROM community_registrations r JOIN users u ON u.id = r.user_id WHERE r.item_id = ? ORDER BY r.created_at",
    itemId,
  );

// ---------------------------------------------------------------- student ambassadors

export type Ambassador = {
  id: string;
  user_id: string;
  institution: string;
  program: string;
  city: string;
  motivation: string;
  linkedin: string;
  show_publicly: number;
  status: "pending" | "approved" | "declined";
  created_at: string;
  decided_at: string | null;
};

export const ambassadorOf = (userId: string) => one<Ambassador>("SELECT * FROM ambassadors WHERE user_id = ?", userId) ?? null;

export function applyAmbassador(userId: string, f: { institution: string; program: string; city: string; motivation: string; linkedin: string; show_publicly: boolean }) {
  const existing = ambassadorOf(userId);
  if (existing && existing.status !== "declined") return false;
  if (existing) run("DELETE FROM ambassadors WHERE id = ?", existing.id);
  run(
    "INSERT INTO ambassadors (id, user_id, institution, program, city, motivation, linkedin, show_publicly, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    newId(),
    userId,
    f.institution,
    f.program,
    f.city,
    f.motivation,
    f.linkedin,
    f.show_publicly ? 1 : 0,
    now(),
  );
  return true;
}

/** Approved ambassadors who agreed to be listed. Only a shortened name, institution, programme and city are shown. */
export const publicAmbassadors = () =>
  all<{ name: string; institution: string; program: string; city: string; linkedin: string }>(
    `SELECT u.name, a.institution, a.program, a.city, a.linkedin FROM ambassadors a JOIN users u ON u.id = a.user_id
     WHERE a.status = 'approved' AND a.show_publicly = 1 AND u.status = 'active' ORDER BY a.decided_at`,
  ).map((a) => ({ ...a, name: publicName(a.name) }));

export const allAmbassadors = () =>
  all<Ambassador & { name: string; email: string; is_student: number }>(
    "SELECT a.*, u.name, u.email, u.is_student FROM ambassadors a JOIN users u ON u.id = a.user_id ORDER BY a.status = 'pending' DESC, a.created_at DESC",
  );

export const decideAmbassador = (id: string, status: "approved" | "declined" | "pending") => run("UPDATE ambassadors SET status = ?, decided_at = ? WHERE id = ?", status, now(), id);
