import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { DailyChallenge } from "@/components/engage/DailyChallenge";
import { EngageCards } from "@/components/engage/EngageCards";
import { freeCatalog, studentCatalog } from "@/lib/courses/catalog";
import { currentUser } from "@/lib/portal/auth";
import { dailyAnswerOf, dailyQuestion, publicQuestion } from "@/lib/engage/daily";

export const metadata: Metadata = {
  title: "Learn free",
  description: "Free learning on Learning Impact: today's challenge, a career assessment, the 30-Day Learning Challenge, community webinars and free courses with certificates.",
  alternates: { canonical: "/free-learning" },
};
export const dynamic = "force-dynamic";

export default async function FreeLearningPage() {
  const user = await currentUser();
  const me = user?.email_verified_at ? user : null;
  const q = dailyQuestion();
  const mine = me && q ? dailyAnswerOf(me.id, q.day) : null;
  const students = studentCatalog().filter((c) => c.available);
  const free = freeCatalog().filter((c) => c.available);
  return (
    <>
      <PageHero eyebrow="Free learning, every day" title="Start learning" highlight="for free.">
        <p>Daily questions, a career assessment, a 30-day challenge, community webinars and introductory courses with certificates. No payment needed.</p>
      </PageHero>
      <section className="container section--tight">
        <EngageCards />
      </section>
      {q && (
        <section className="container section--tight">
          <DailyChallenge
            q={publicQuestion(q)}
            signedIn={Boolean(me)}
            compact
            initial={mine ? { ok: true, correct: Boolean(mine.correct), choice: mine.choice, answer: q.answer, explanation: q.explanation, signedIn: true, already: true } : null}
          />
        </section>
      )}
      <section className="container section" aria-labelledby="free-courses">
        <div className="sec-head">
          <span className="pill-eyebrow">Free courses</span>
          <h2 className="h2" id="free-courses">
            Introductory courses, <span className="rainbow-text">free to start.</span>
          </h2>
          <p className="sec-head__lead">Student courses are completely free. Every other free course has a free Basic level with a Certificate of Completion.</p>
        </div>
        <div className="free-list">
          {[...students.map((c) => ({ c, tag: "100% free · Students" })), ...free.map((c) => ({ c, tag: "Free Basic level + certificate" }))].map(({ c, tag }, i) => (
            <Reveal key={c.slug} delay={(i % 4) * 0.04}>
              <Link href={`/certifications/${c.slug}`} className="free-item" style={{ ["--c" as string]: c.color }}>
                <small>{tag}</small>
                <b>{c.title}</b>
                <span>{c.tagline}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
