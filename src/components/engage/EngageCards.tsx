import Link from "next/link";
import { Reveal } from "@/components/Reveal";

const CARDS = [
  { href: "/daily-challenge", icon: "⚡", tag: "Daily · 2 min", title: "Today's Learning Challenge", text: "One question a day with the answer explained. Earn XP and keep your streak.", cta: "Play today's question", cls: "daily" },
  { href: "/career-assessment", icon: "🧭", tag: "Free · 3 min", title: "Free Career Assessment", text: "Tell us your goals, interests and confidence; get focus areas and free courses to start with.", cta: "Find my next step", cls: "career" },
  { href: "/30-day-challenge", icon: "🏅", tag: "Free · 30 days", title: "30-Day Learning Challenge", text: "A short lesson, an action and a question every day, with a certificate on day 30.", cta: "Join the challenge", cls: "c30" },
  { href: "/community", icon: "🤝", tag: "Free · Live", title: "Learning Community", text: "Free webinars, live sessions, student ambassadors and learning announcements.", cta: "Visit the community", cls: "comm" },
] as const;

/** The four free engagement features as cards (homepage and the Learn free hub). */
export function EngageCards() {
  return (
    <div className="engage-cards">
      {CARDS.map((c, i) => (
        <Reveal key={c.href} delay={i * 0.06} className={`engage-card engage-card--${c.cls}`}>
          <Link href={c.href} className="engage-card__link">
            <span className="engage-card__icon" aria-hidden="true">
              {c.icon}
            </span>
            <small className="engage-card__tag">{c.tag}</small>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
            <span className="engage-card__cta">{c.cta} →</span>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}
