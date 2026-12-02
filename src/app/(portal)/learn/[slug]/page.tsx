import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CertActions } from "@/components/portal/CertActions";
import { FreeVsPremium } from "@/components/portal/FreeVsPremium";
import { PremiumBar } from "@/components/portal/PremiumBar";
import { QuestMap, type MapNode } from "@/components/portal/QuestMap";
import { Ring } from "@/components/portal/Ring";
import { Reveal } from "@/components/Reveal";
import { catalogEntry, getCourse } from "@/lib/courses/catalog";
import { formatMoney } from "@/lib/money";
import { priceIn, viewerCurrency } from "@/lib/portal/currency";
import { requireUser } from "@/lib/portal/auth";
import { unlockOffer } from "@/lib/portal/commerce";
import { attemptsAllowed, attemptsOf, certificateFor, completionFor, courseCompletionFor } from "@/lib/portal/exam";
import { freeStagesOf, isFreePremium } from "@/lib/portal/completion";
import { accessFor, courseProgress, progressMap, QUIZ_PASS, stagesFor, syncCertificates } from "@/lib/portal/learning";

export default async function QuestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/learn/${slug}`);
  const course = getCourse(slug);
  if (!course) notFound();
  const access = accessFor(user, slug);
  if (!access) redirect(`/certifications/${slug}`);
  const { mode, enrollment } = access;
  syncCertificates(user);
  const p = courseProgress(course, progressMap(user.id, slug));
  const shown = stagesFor(course, user.id, mode);
  const currency = await viewerCurrency(user);
  const entry = catalogEntry(slug);
  const offer = mode === "trial" && entry ? unlockOffer(user.id, slug, entry, currency) : null;
  const price = formatMoney(offer?.full ?? (entry ? priceIn(entry, currency) : 0), currency);
  const stagePrice = offer?.next && offer.remainingStages > 1 ? formatMoney(offer.next.price, currency) : null;
  // Free & Premium courses: the whole Basic level is free and ends with a Certificate of Completion.
  const fp = isFreePremium(course);
  const freeCount = freeStagesOf(course);
  const freeDone = mode === "trial" && p.stages[freeCount - 1]?.status === "passed";
  const completion = fp ? completionFor(user.id, slug) : null;
  const cert = certificateFor(user.id, slug);
  const allStagesCert = mode === "preview" ? null : courseCompletionFor(user.id, slug);
  const attempts = attemptsOf(user.id, slug).filter((a) => a.submitted_at);
  const best = attempts.reduce((m, a) => Math.max(m, a.percent ?? 0), 0);

  const upsell = fp && mode === "trial";
  const compare = (
    <FreeVsPremium freeCount={freeCount} total={course.sessions.length} price={price} examQuestions={course.exam.questionsPerAttempt} upgradeHref={`/checkout/${slug}`} />
  );

  const nodes: MapNode[] = shown.map((s, i) => ({
    key: s.session.id,
    // A Premium stage opens the upgrade page, so the learner can go Premium from the map itself.
    href: s.status === "locked" ? (upsell && s.paywall ? `/checkout/${slug}` : null) : `/learn/${slug}/${s.session.id}`,
    n: `Stage ${i + 1}`,
    stage: s.session.stage,
    title: s.session.title,
    status: s.status,
    note:
      s.status === "passed"
        ? `Cleared · best ${s.progress?.quiz_best}/10`
        : s.status === "lesson-done"
          ? `Lesson done · take the test (${QUIZ_PASS}/10 to pass)`
          : s.status === "open"
            ? s.progress?.cards_seen
              ? `In progress · card ${Math.min(s.progress.cards_seen + 1, s.session.cards.length)} of ${s.session.cards.length}`
              : `${mode === "trial" ? "Free · " : ""}${s.session.minutes} min · ${s.session.cards.length} cards`
            : s.paywall
              ? fp
                ? `⭐ Premium stage · upgrade for ${price}`
                : s.session.id === offer?.next?.id && stagePrice
                ? `🔒 Unlock this stage for ${stagePrice}, or the full quest for ${price}`
                : `🔒 Included in the full certification (${price})`
              : "Clear the previous stage to unlock",
  }));
  nodes.push({
    key: "boss",
    href: mode === "preview" || (mode === "full" && p.examUnlocked) ? `/learn/${slug}/exam` : null,
    n: "Final boss",
    stage: "Certification exam",
    title: `${course.exam.questionsPerAttempt} questions · ${course.exam.minutes} min · pass ${course.exam.passMark}%`,
    status: cert ? "boss-done" : mode === "preview" || (mode === "full" && p.examUnlocked) ? "boss-open" : "boss-locked",
    note: cert
      ? `Certified with ${cert.percent}%`
      : mode === "preview"
        ? "Preview the question bank"
        : mode === "trial"
          ? fp
            ? "⭐ Premium: final exam & verified certificate"
            : "🔒 Included in the full certification"
          : p.examUnlocked && enrollment
            ? `${attemptsAllowed(enrollment.extra_attempts) - attempts.length} attempt(s) left${attempts.length ? ` · best ${best}%` : ""}`
            : "Unlocks when every stage is cleared",
  });

  return (
    <div className="quest" style={{ ["--c" as string]: course.quest.color }}>
      {upsell && (
        <div className="container">
          <PremiumBar href={`/checkout/${slug}`} price={price} freeCount={freeCount}>
            {compare}
          </PremiumBar>
        </div>
      )}
      <section className="container quest__head">
        <Reveal className="quest__intro">
          <Link href="/learn" className="link-arrow quest__back">
            <span>←</span> My quests
          </Link>
          <p className="eyebrow">
            <span className="eyebrow__dot" /> {course.title}
          </p>
          <h1 className="h2">⚔️ {course.quest.name}</h1>
          <p className="muted quest__premise">{course.quest.premise}</p>
        </Reveal>
        <Reveal delay={0.1} className="quest__progress glass">
          <Ring percent={cert ? 100 : p.percent} size={96} stroke={8} label={cert ? "🏆" : undefined} />
          <div>
            <strong>{cert ? "Quest complete" : `${p.passed} of ${p.total} stages cleared`}</strong>
            <p className="muted">
              Badge to win: <b>{course.quest.badge.name}</b>
            </p>
            {cert && (
              <Link href="/learn/certificates" className="inline-link">
                View certificate
              </Link>
            )}
          </div>
        </Reveal>
      </section>
      {mode === "preview" && (
        <section className="container">
          <p className="mode-banner mode-banner--preview">
            👁️ <strong>Admin preview.</strong> All stages are open so you can review the content. Your place is remembered, but no XP or leaderboard points are earned.
          </p>
        </section>
      )}
      {mode === "trial" && (
        <section className="container">
          <div className="unlock-banner glass">
            <span className="unlock-banner__icon" aria-hidden="true">
              {freeDone ? "🔓" : "🎁"}
            </span>
            <div>
              <strong>
                {fp
                  ? freeDone
                    ? "🎓 You finished the free Basic level!"
                    : `The Basic level (stages 1 to ${freeCount}) is free.`
                  : offer?.unlocked.size
                    ? "Pay as you go: keep unlocking stages"
                    : freeDone
                      ? "You cleared your free stage!"
                      : "Stage 1 is free. Try it now."}
              </strong>
              <p className="muted">
                {fp ? (
                  <>
                    {freeDone ? "Your free Certificate of Completion is ready. " : "Finish it to earn a free Certificate of Completion. "}
                    Upgrade to Premium for {price} to unlock the {offer?.remainingStages ?? course.sessions.length - freeCount} Advanced stages, the final exam and
                    the verified certificate. Your progress is kept.
                    {completion && (
                      <>
                        {" "}
                        <a href={`/api/certificates/${completion.code}`} className="inline-link" target="_blank" rel="noreferrer">
                          Download your Certificate of Completion
                        </a>
                      </>
                    )}
                  </>
                ) : freeDone || offer?.unlocked.size
                  ? `Unlock the remaining ${offer?.remainingStages ?? course.sessions.length - 1} stage(s), the final exam and your verified certificate for ${price}${stagePrice ? `, or pay for one stage at a time (${stagePrice} for stage ${offer?.next?.number})` : ""}. Your progress is kept.`
                  : `No payment needed to start. When you are ready, unlock the full certification for ${price}${stagePrice ? ` or pay stage by stage (${stagePrice} each)` : ""}.`}
              </p>
            </div>
            <div className="unlock-banner__ctas">
              <Link href={`/checkout/${slug}`} className={`btn ${freeDone ? "btn--primary" : "btn--ghost"}`}>
                <span className="btn__label">{fp ? `⭐ Upgrade to Premium · ${price}` : `Unlock full certification · ${price}`}</span>
                <span className="btn__arrow">→</span>
              </Link>
              {stagePrice && (freeDone || offer?.unlocked.size) ? (
                <Link href={`/checkout/${slug}`} className="btn btn--ghost">
                  <span className="btn__label">
                    Unlock stage {offer?.next?.number} only · {stagePrice}
                  </span>
                  <span className="btn__arrow">→</span>
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      )}
      {cert && (
        <section className="container">
          <div className="cert-ready" role="status">
            <span className="cert-ready__icon" aria-hidden="true">
              🏆
            </span>
            <div>
              <strong>Final boss defeated! Your verified certificate is ready.</strong>
              <p className="muted">
                Final exam {cert.percent}% · code {cert.code}. Download it and add it to your LinkedIn profile so employers can verify it.
              </p>
            </div>
            <CertActions cert={cert} course={course.title} />
          </div>
        </section>
      )}
      {allStagesCert && (
        <section className="container">
          <div className="done-banner glass" role="status">
            <span className="done-banner__icon" aria-hidden="true">
              🎓
            </span>
            <div>
              <strong>You passed every stage! Your Certificate of Completion is ready.</strong>
              <p className="muted">
                Issued automatically, no approval needed. Stage tests average {allStagesCert.percent}% · code {allStagesCert.code}.
                {!cert && mode === "full" && p.examUnlocked ? " Pass the final exam as well to earn the verified certificate." : ""}
              </p>
            </div>
            <CertActions cert={allStagesCert} course={course.title} compact />
          </div>
        </section>
      )}
      <section className="container quest__map">
        <QuestMap nodes={nodes} />
      </section>
      {upsell && <section className="container section section--tight">{compare}</section>}
    </div>
  );
}
