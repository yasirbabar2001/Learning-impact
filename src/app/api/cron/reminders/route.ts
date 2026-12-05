import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sendReminders } from "@/lib/portal/reminders";
import { sendTrainingReminders } from "@/lib/portal/lms";

export const dynamic = "force-dynamic";

/**
 * Daily reminder e-mails. Call from a cPanel cron job once a day (about 6 pm Pakistan time):
 *   curl -s "https://learningimpact.pk/api/cron/reminders?key=YOUR_CRON_SECRET"
 * Disabled unless CRON_SECRET is set.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const key = req.nextUrl.searchParams.get("key") ?? req.headers.get("x-cron-key") ?? "";
  // Tell whoever sets up the cron job that the password itself is missing on the server (reveals nothing secret).
  if (!secret) return new NextResponse("Reminders are not set up: add CRON_SECRET in cPanel > Setup Node.js App, then restart the app.", { status: 503 });
  if (key.length !== secret.length || !timingSafeEqual(Buffer.from(key), Buffer.from(secret))) return new NextResponse("Not found", { status: 404 });
  // Streak nudges for every learner, plus reminders for pending company-assigned training (overdue or due soon).
  const learners = await sendReminders();
  const training = await sendTrainingReminders();
  return NextResponse.json({ ...learners, training });
}

export const GET = handle;
export const POST = handle;
