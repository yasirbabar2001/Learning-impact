import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { CareerAssessment } from "@/components/engage/CareerAssessment";
import { currentUser } from "@/lib/portal/auth";

export const metadata: Metadata = {
  title: "Free Career Assessment",
  description: "Five quick steps about your goals, interests and confidence, and Learning Impact suggests focus areas and free courses to start with.",
  alternates: { canonical: "/career-assessment" },
};
export const dynamic = "force-dynamic";

export default async function CareerPage() {
  const user = await currentUser();
  return (
    <>
      <PageHero eyebrow="Free · about 3 minutes" title="Find your next" highlight="learning step.">
        <p>Answer five short questions about where you are, what you want and how confident you feel. We suggest three focus areas and the courses to start with, free ones first.</p>
      </PageHero>
      <section className="container section--tight career-page">
        <CareerAssessment signedIn={Boolean(user?.email_verified_at)} />
        <p className="muted career-privacy">
          🔒 We keep only your results (focus areas and suggested courses) to improve recommendations, never your individual answers. If you are signed in,
          your latest results appear on your dashboard.
        </p>
      </section>
    </>
  );
}
