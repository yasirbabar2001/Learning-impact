import "server-only";
import { now, run } from "../db";

/**
 * First-party engagement analytics. Each row is a kind (what happened), an optional short reference (which
 * question, network or course) and the learner id when signed in. No IP addresses, devices or third-party trackers.
 */
export const EVENT_KINDS = [
  "daily.play",
  "daily.guest",
  "career.complete",
  "challenge.start",
  "challenge.day",
  "challenge.complete",
  "community.register",
  "ambassador.apply",
  "share.create",
  "share.click",
  "share.view",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export function logEvent(kind: EventKind, ref = "", userId: string | null = null) {
  run("INSERT INTO engagement_events (kind, ref, user_id, created_at) VALUES (?, ?, ?, ?)", kind, ref.slice(0, 80), userId, now());
}
