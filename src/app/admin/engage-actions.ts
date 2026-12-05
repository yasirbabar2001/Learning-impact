"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
import { decideAmbassador, deleteItem, saveItem } from "@/lib/engage/community";
import { button, esc, sendMail } from "@/lib/portal/mail";
import { SITE_URL } from "@/lib/site";

const itemSchema = z.object({
  kind: z.enum(["webinar", "session", "announcement"]),
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().max(1500),
  starts_at: z.string().trim().max(40),
  duration_min: z.coerce.number().int().min(10).max(600),
  host: z.string().trim().max(120),
  link: z
    .string()
    .trim()
    .max(400)
    .refine((v) => !v || v.startsWith("/") || /^https:\/\//.test(v), "Links must start with https:// or /"),
});

export type ItemState = { ok?: boolean; message?: string };

/** Creates or updates a webinar, live session or announcement. Times are entered in Pakistan time. */
export async function saveItemAction(_: ItemState, fd: FormData): Promise<ItemState> {
  await requireAdmin();
  const parsed = itemSchema.safeParse({
    kind: fd.get("kind"),
    title: fd.get("title") ?? "",
    body: fd.get("body") ?? "",
    starts_at: fd.get("starts_at") ?? "",
    duration_min: fd.get("duration_min") || 60,
    host: fd.get("host") ?? "",
    link: fd.get("link") ?? "",
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Please check the form." };
  const f = parsed.data;
  let startsAt = "";
  if (f.kind !== "announcement") {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(f.starts_at)) return { message: "Choose the date and time of the session." };
    startsAt = new Date(`${f.starts_at}:00+05:00`).toISOString();
  }
  const id = String(fd.get("id") ?? "") || null;
  saveItem(id, { ...f, starts_at: startsAt, published: fd.get("published") === "on" ? 1 : 0 });
  revalidatePath("/admin/community");
  revalidatePath("/community");
  return { ok: true, message: id ? "Saved." : "Added. It is on the Community page now if published." };
}

export async function deleteItemAction(fd: FormData) {
  await requireAdmin();
  deleteItem(String(fd.get("id")));
  revalidatePath("/admin/community");
  revalidatePath("/community");
}

export async function decideAmbassadorAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (status !== "approved" && status !== "declined" && status !== "pending") return;
  decideAmbassador(id, status);
  const who = one<{ email: string; name: string }>("SELECT u.email, u.name FROM ambassadors a JOIN users u ON u.id = a.user_id WHERE a.id = ?", id);
  if (who && status !== "pending") {
    const first = esc(who.name.split(" ")[0]);
    void sendMail(
      who.email,
      status === "approved" ? "Welcome, Learning Impact student ambassador!" : "Your ambassador application",
      status === "approved"
        ? `<p>Assalam-o-Alaikum ${first},</p><p>Your application has been approved. Thank you for helping fellow students learn. We will be in touch with first steps.</p>${button(`${SITE_URL}/community#ambassadors`, "Open the Community")}`
        : `<p>Assalam-o-Alaikum ${first},</p><p>Thank you for applying to be a student ambassador. We are not able to take your application forward this time, but you are welcome to apply again later, and every free course and webinar remains open to you.</p>`,
    );
  }
  revalidatePath("/admin/community");
  revalidatePath("/community");
}
