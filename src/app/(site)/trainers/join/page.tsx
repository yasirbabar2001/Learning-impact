import type { Metadata } from "next";
import Link from "next/link";
import { TrainerApplicationForm } from "@/components/forms/TrainerApplicationForm";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";

export const metadata: Metadata = {
  title: "Become a Trainer",
  description: "Join the Learning Impact trainer network: corporate training assignments, a professional profile, course creation and long-term partnerships.",
  alternates: { canonical: "/trainers/join" },
};

const PERKS = [
  { icon: "🏢", title: "Corporate assignments", text: "Get matched to organisations looking for your exact expertise, on-site or online." },
  { icon: "🪪", title: "A professional profile", text: "We present your experience to clients with a profile they can review before booking." },
  { icon: "🎓", title: "Create courses", text: "Turn your expertise into certification quests on the Learning Impact platform." },
  { icon: "🤝", title: "Partnerships", text: "Grow with us long term through co-delivery and partnership opportunities." },
];

export default function JoinTrainersPage() {
  return (
    <>
      <PageHero eyebrow="For trainers" title="Share your expertise." highlight="Grow with us.">
        <p>
          Join the Learning Impact trainer network and reach organisations that need practical, high-impact training. Looking to hire a trainer instead?{" "}
          <Link href="/trainers" className="inline-link">
            Request one here
          </Link>
          .
        </p>
      </PageHero>
      <section className="container section section--tight">
        <div className="trainer-perks">
          {PERKS.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.06} className="trainer-perk glass">
              <span className="trainer-perk__icon" aria-hidden="true">
                {p.icon}
              </span>
              <h3>{p.title}</h3>
              <p className="muted">{p.text}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="container section section--tight form-section" id="apply">
        <Reveal>
          <TrainerApplicationForm />
        </Reveal>
      </section>
    </>
  );
}
