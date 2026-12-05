import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/Reveal";
import { logEvent } from "@/lib/engage/events";
import { publicShare } from "@/lib/engage/shares";

type P = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = publicShare((await params).code);
  const title = a ? `${a.name} earned: ${a.title}` : "Achievement";
  return { title, description: a?.line ?? "", robots: { index: false }, openGraph: { title, description: a?.line, type: "website", siteName: "Learning Impact" }, twitter: { card: "summary_large_image", title } };
}
export const dynamic = "force-dynamic";

/** A learner's public achievement page, created only when they press Share. */
export default async function AchievementPage({ params }: P) {
  const a = publicShare((await params).code);
  if (!a) notFound();
  logEvent("share.view", a.kind);
  return (
    <section className="container section achv-page">
      <Reveal className="achv-card" style={{ ["--c" as string]: a.color }}>
        <span className="achv-card__icon" aria-hidden="true">
          {a.icon}
        </span>
        <p className="pill-eyebrow">Achievement on Learning Impact</p>
        <h1 className="h2">{a.title}</h1>
        <p className="achv-card__who">
          <b>{a.name}</b> · {new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <p className="muted">{a.line}.</p>
        <div className="achv-card__ctas">
          <Link href="/free-learning" className="btn btn--primary">
            <span className="btn__label">Start learning free</span>
            <span className="btn__arrow">→</span>
          </Link>
          <Link href="/daily-challenge" className="btn btn--ghost">
            <span className="btn__label">Try today&apos;s challenge</span>
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
