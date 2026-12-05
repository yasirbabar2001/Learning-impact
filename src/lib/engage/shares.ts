import "server-only";
import { randomBytes } from "node:crypto";
import { all, now, one, run } from "../db";
import { getCourse } from "../courses/catalog";
import { BADGES, publicName } from "../portal/game";
import { CHALLENGE_TITLE } from "./challenge-days";

/**
 * Shareable achievements. A public page exists only after the learner presses Share, shows a shortened name
 * ("Ayesha K."), the achievement and its date, and disappears when they make it private again.
 */
export type ShareKind = "badge" | "course" | "challenge" | "streak";
type Share = { code: string; user_id: string; kind: ShareKind; ref: string; created_at: string };

export function shareFor(userId: string, kind: ShareKind, ref: string): string {
  const existing = one<{ code: string }>("SELECT code FROM shares WHERE user_id = ? AND kind = ? AND ref = ?", userId, kind, ref);
  if (existing) return existing.code;
  const code = randomBytes(6).toString("base64url");
  run("INSERT INTO shares (code, user_id, kind, ref, created_at) VALUES (?, ?, ?, ?, ?)", code, userId, kind, ref, now());
  return code;
}

export const unshare = (userId: string, code: string) => run("DELETE FROM shares WHERE code = ? AND user_id = ?", code, userId);

export const sharesOf = (userId: string) => new Map(all<Share>("SELECT * FROM shares WHERE user_id = ?", userId).map((s) => [`${s.kind}:${s.ref}`, s.code]));

/** Checks the learner really holds the achievement before a share page is created. */
export function ownsAchievement(userId: string, kind: ShareKind, ref: string): boolean {
  if (kind === "badge") return Boolean(one("SELECT 1 AS x FROM badges WHERE user_id = ? AND badge = ?", userId, ref));
  if (kind === "course") return Boolean(one("SELECT 1 AS x FROM certificates WHERE user_id = ? AND course_slug = ? AND revoked_at IS NULL", userId, ref));
  if (kind === "challenge") return Boolean(one("SELECT 1 AS x FROM challenge_runs WHERE user_id = ? AND completed_at IS NOT NULL", userId));
  if (kind === "streak") {
    const n = Number(ref);
    return Number.isInteger(n) && n >= 3 && Boolean(one("SELECT 1 AS x FROM users WHERE id = ? AND best_streak >= ?", userId, n));
  }
  return false;
}

export type Achievement = { icon: string; title: string; line: string; color: string; at: string };

export function describe(kind: ShareKind, ref: string, at: string): Achievement | null {
  if (kind === "badge") {
    const b = BADGES[ref];
    return b ? { icon: b.icon, title: `${b.name} badge`, line: b.description, color: "#4338ca", at } : null;
  }
  if (kind === "course") {
    const c = getCourse(ref);
    return c ? { icon: "🎓", title: c.title, line: "Completed the course on Learning Impact", color: c.quest.color, at } : null;
  }
  if (kind === "challenge") return { icon: "🏅", title: CHALLENGE_TITLE, line: "Completed all 30 days of daily learning", color: "#0d9488", at };
  if (kind === "streak") return { icon: "🔥", title: `${ref}-day learning streak`, line: `Learned on ${ref} days in a row`, color: "#d97706", at };
  return null;
}

/** The public view of a share link, or null if it was removed or the account is disabled. */
export function publicShare(code: string) {
  const s = one<Share & { name: string; status: string }>("SELECT s.*, u.name, u.status FROM shares s JOIN users u ON u.id = s.user_id WHERE s.code = ?", code);
  if (!s || s.status !== "active" || !ownsAchievement(s.user_id, s.kind, s.ref)) return null;
  const earnedAt =
    s.kind === "badge"
      ? one<{ at: string }>("SELECT earned_at AS at FROM badges WHERE user_id = ? AND badge = ?", s.user_id, s.ref)?.at
      : s.kind === "course"
        ? one<{ at: string }>("SELECT MIN(issued_at) AS at FROM certificates WHERE user_id = ? AND course_slug = ?", s.user_id, s.ref)?.at
        : s.kind === "challenge"
          ? one<{ at: string }>("SELECT completed_at AS at FROM challenge_runs WHERE user_id = ?", s.user_id)?.at
          : s.created_at;
  const a = describe(s.kind, s.ref, earnedAt ?? s.created_at);
  return a ? { ...a, code: s.code, kind: s.kind, ref: s.ref, name: publicName(s.name) } : null;
}
