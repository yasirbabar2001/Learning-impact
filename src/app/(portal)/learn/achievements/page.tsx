import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { ShareMenu } from "@/components/engage/ShareMenu";
import { certKind, certProgram } from "@/lib/certificates/kinds";
import { linkedinAddUrl } from "@/lib/certificates/linkedin";
import { getCourse } from "@/lib/courses/catalog";
import { requireUser } from "@/lib/portal/auth";
import { certificatesOf } from "@/lib/portal/exam";
import { BADGES, userBadges } from "@/lib/portal/game";
import { syncCertificates } from "@/lib/portal/learning";
import { latestCareer } from "@/lib/engage/career";
import { challengeState } from "@/lib/engage/challenge";
import { dailyStats } from "@/lib/engage/daily";
import { sharesOf } from "@/lib/engage/shares";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "My achievements" };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function AchievementsPage() {
  const user = await requireUser("/learn/achievements");
  syncCertificates(user);
  const certs = certificatesOf(user.id);
  const badges = userBadges(user.id);
  const shared = sharesOf(user.id);
  const daily = dailyStats(user.id);
  const ch = challengeState(user.id);
  const career = latestCareer(user.id);
  const courses = [...new Set(certs.filter((c) => c.kind !== "challenge").map((c) => c.course_slug))].map((slug) => getCourse(slug)).filter((c) => c !== null);

  return (
    <div className="container dash">
      <Reveal>
        <p className="eyebrow">
          <span className="eyebrow__dot" /> Share your progress
        </p>
        <h1 className="h2">My achievements</h1>
        <p className="muted">
          Share certificates, completed courses and badges on LinkedIn and social media. Badge and course links show only your first name and last initial,
          and you can make any link private again.
        </p>
      </Reveal>

      <div className="achv-stats">
        <span>
          <b>{user.xp.toLocaleString()}</b> XP
        </span>
        <span>
          <b>{user.best_streak}</b> best streak
        </span>
        <span>
          <b>{daily.played}</b> daily challenges
        </span>
        <span>
          <b>{ch ? `${ch.count}/30` : "–"}</b> 30-day challenge
        </span>
      </div>

      <section className="dash__section" aria-labelledby="ac-certs">
        <h2 className="h3" id="ac-certs">
          Verified certificates
        </h2>
        {certs.length === 0 ? (
          <p className="muted">
            Pass every stage of a free course to earn your first certificate.{" "}
            <Link href="/free-learning" className="inline-link">
              Find a free course →
            </Link>
          </p>
        ) : (
          <div className="achv-grid">
            {certs.map((c) => {
              const title = getCourse(c.course_slug)?.title ?? certProgram(c.course_slug)?.title ?? c.course_slug;
              const k = certKind(c.kind);
              return (
                <article key={c.id} className="achv-item">
                  <span className="achv-item__icon">{k.icon}</span>
                  <div>
                    <b>{title}</b>
                    <small>
                      {k.short} · {date(c.issued_at)}
                    </small>
                  </div>
                  <div className="achv-item__actions">
                    <a href={linkedinAddUrl(c, title)} target="_blank" rel="noopener noreferrer" className="btn btn--sm cert-actions__li">
                      <span className="btn__label">
                        <b className="cert-actions__in" aria-hidden="true">
                          in
                        </b>{" "}
                        Add to profile
                      </span>
                    </a>
                    <ShareMenu url={`${SITE_URL}/verify/${c.code}`} text={`I earned my ${title} certificate on Learning Impact! 🎓`} kind={`cert-${c.kind}`} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {courses.length > 0 && (
        <section className="dash__section" aria-labelledby="ac-courses">
          <h2 className="h3" id="ac-courses">
            Completed courses
          </h2>
          <div className="achv-grid">
            {courses.map((c) => (
              <article key={c.slug} className="achv-item">
                <span className="achv-item__icon">📘</span>
                <div>
                  <b>{c.title}</b>
                  <small>{c.category}</small>
                </div>
                <div className="achv-item__actions">
                  <ShareMenu share={{ kind: "course", ref: c.slug }} sharedCode={shared.get(`course:${c.slug}`) ?? null} text={`I completed ${c.title} on Learning Impact! 📘`} kind="course" />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="dash__section" aria-labelledby="ac-badges">
        <h2 className="h3" id="ac-badges">
          Badges
        </h2>
        <div className="achv-grid">
          {Object.entries(BADGES).map(([id, b]) => {
            const earned = badges.find((x) => x.badge === id);
            return (
              <article key={id} className={`achv-item ${earned ? "" : "is-locked"}`}>
                <span className="achv-item__icon">{earned ? b.icon : "🔒"}</span>
                <div>
                  <b>{b.name}</b>
                  <small>{earned ? `Earned ${date(earned.earned_at)}` : b.description}</small>
                </div>
                {earned && (
                  <div className="achv-item__actions">
                    <ShareMenu share={{ kind: "badge", ref: id }} sharedCode={shared.get(`badge:${id}`) ?? null} text={`I earned the ${b.name} badge on Learning Impact! ${b.icon}`} kind="badge" />
                  </div>
                )}
              </article>
            );
          })}
          {user.best_streak >= 3 && (
            <article className="achv-item">
              <span className="achv-item__icon">🔥</span>
              <div>
                <b>{user.best_streak}-day learning streak</b>
                <small>Your best streak so far</small>
              </div>
              <div className="achv-item__actions">
                <ShareMenu
                  share={{ kind: "streak", ref: String(user.best_streak) }}
                  sharedCode={shared.get(`streak:${user.best_streak}`) ?? null}
                  text={`I learned ${user.best_streak} days in a row on Learning Impact! 🔥`}
                  kind="streak"
                />
              </div>
            </article>
          )}
        </div>
      </section>

      {career && (
        <section className="dash__section" aria-labelledby="ac-career">
          <h2 className="h3" id="ac-career">
            Your career focus areas
          </h2>
          <p className="muted">
            From your Career Assessment on {date(career.at)}: <b>{career.areas.map((a) => a.title).join(", ")}</b>.{" "}
            <Link href="/career-assessment" className="inline-link">
              Retake →
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
