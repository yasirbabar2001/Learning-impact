import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { AmbassadorForm } from "@/components/engage/AmbassadorForm";
import { registerAction } from "@/lib/actions/engage";
import { currentUser } from "@/lib/portal/auth";
import { ambassadorOf, announcements, ITEM_KINDS, pastEventsCount, pkWhen, publicAmbassadors, registrationsOf, upcomingEvents } from "@/lib/engage/community";

export const metadata: Metadata = {
  title: "Learning Community",
  description: "Free webinars, live learning sessions, student ambassadors and announcements from the Learning Impact community.",
  alternates: { canonical: "/community" },
};
export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function CommunityPage() {
  const user = await currentUser();
  const me = user?.email_verified_at ? user : null;
  const events = upcomingEvents();
  const mine = me ? registrationsOf(me.id) : new Set<string>();
  const news = announcements();
  const ambassadors = publicAmbassadors();
  const application = me ? ambassadorOf(me.id) : null;
  const past = pastEventsCount();

  return (
    <>
      <PageHero eyebrow="Learning Community" title="Learn together," highlight="for free.">
        <p>Free webinars and live sessions, news from the Learning Impact team, and student ambassadors who bring learning to their campuses.</p>
      </PageHero>

      <nav className="container comm-jump" aria-label="On this page">
        <a href="#events">🎥 Webinars & sessions</a>
        <a href="#news">📣 Announcements</a>
        <a href="#ambassadors">🎓 Student ambassadors</a>
        <Link href="/daily-challenge">⚡ Today&apos;s challenge</Link>
      </nav>

      <section className="container section--tight" id="events" aria-labelledby="events-title">
        <div className="sec-head sec-head--left">
          <span className="pill-eyebrow">Upcoming</span>
          <h2 className="h2" id="events-title">
            Free webinars & <span className="rainbow-text">live sessions</span>
          </h2>
        </div>
        {events.length === 0 ? (
          <div className="empty glass">
            <h3>No sessions scheduled right now</h3>
            <p className="muted">
              New free webinars are announced here first{past ? ` (we have hosted ${past} so far)` : ""}. Meanwhile, keep learning with{" "}
              <Link href="/daily-challenge" className="inline-link">
                Today&apos;s Learning Challenge
              </Link>{" "}
              or a{" "}
              <Link href="/certifications?view=free#quests" className="inline-link">
                free course
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="comm-events">
            {events.map((e) => {
              const going = mine.has(e.id);
              return (
                <Reveal key={e.id} className="comm-event" id={`e-${e.id}`}>
                  <div className="comm-event__top">
                    <span className="comm-tag">
                      {ITEM_KINDS[e.kind].icon} {ITEM_KINDS[e.kind].label}
                    </span>
                    {e.live && <span className="comm-live">● Live now</span>}
                  </div>
                  <h3>{e.title}</h3>
                  <p className="comm-event__when">
                    🗓 {pkWhen(e.starts_at)} · {e.duration_min} min{e.host ? ` · with ${e.host}` : ""}
                  </p>
                  {e.body && <p className="muted">{e.body}</p>}
                  <div className="comm-event__foot">
                    <form action={registerAction}>
                      <input type="hidden" name="id" value={e.id} />
                      {going ? (
                        <>
                          <span className="comm-going">✓ You are registered</span>
                          <button className="inline-link" name="cancel" value="1">
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button className="btn btn--primary btn--sm">
                          <span className="btn__label">{me ? "Register free" : "Sign in to register"}</span>
                          <span className="btn__arrow">→</span>
                        </button>
                      )}
                    </form>
                    {going && e.link && (
                      <a href={e.link} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--sm">
                        <span className="btn__label">Join link ↗</span>
                      </a>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>

      <section className="container section--tight" id="news" aria-labelledby="news-title">
        <div className="sec-head sec-head--left">
          <span className="pill-eyebrow">News</span>
          <h2 className="h2" id="news-title">
            Learning <span className="rainbow-text">announcements</span>
          </h2>
        </div>
        {news.length === 0 ? (
          <p className="muted">No announcements yet.</p>
        ) : (
          <ul className="comm-news">
            {news.map((n) => (
              <li key={n.id}>
                <small>{day(n.created_at)}</small>
                <b>{n.title}</b>
                {n.body && <p className="muted">{n.body}</p>}
                {n.link && (
                  <a href={n.link} className="inline-link" target={n.link.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">
                    Read more →
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="container section" id="ambassadors" aria-labelledby="amb-title">
        <div className="comm-amb">
          <div>
            <span className="pill-eyebrow">Students</span>
            <h2 className="h2" id="amb-title">
              Become a student <span className="rainbow-text">ambassador.</span>
            </h2>
            <p className="muted">
              Ambassadors share free learning with classmates, help organise campus sessions and give us feedback on new student courses. It is voluntary,
              and a good way to practise leadership and communication.
            </p>
            <ul className="ticks">
              <li>Early access to new student trainings and webinars</li>
              <li>Experience you can describe on your CV and LinkedIn</li>
              <li>Open to school, college and university students</li>
            </ul>
            {ambassadors.length > 0 && (
              <div className="comm-amb__list">
                <b>Our ambassadors</b>
                <ul>
                  {ambassadors.map((a, i) => (
                    <li key={i}>
                      <span className="comm-amb__avatar" aria-hidden="true">
                        {a.name[0]}
                      </span>
                      <span>
                        <b>{a.name}</b>
                        <small>{[a.program, a.institution, a.city].filter(Boolean).join(" · ")}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="comm-amb__form glass">
            {!me ? (
              <>
                <h3 className="h3">Apply in two minutes</h3>
                <p className="muted">Sign in or create a free student account to apply.</p>
                <Link href="/register?type=student&next=/community%23ambassadors" className="btn btn--primary">
                  <span className="btn__label">Join free as a student</span>
                  <span className="btn__arrow">→</span>
                </Link>{" "}
                <Link href="/login?next=/community%23ambassadors" className="inline-link">
                  Log in
                </Link>
              </>
            ) : application && application.status !== "declined" ? (
              <p className="form-ok" role="status">
                {application.status === "approved"
                  ? "🎉 You are a Learning Impact student ambassador. Thank you!"
                  : `Your application from ${day(application.created_at)} is being reviewed. We will e-mail you.`}
              </p>
            ) : (
              <>
                <h3 className="h3">Apply now</h3>
                <AmbassadorForm program={me.study_program} />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
