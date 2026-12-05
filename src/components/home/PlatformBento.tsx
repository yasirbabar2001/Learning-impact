import Link from "next/link";
import { Reveal } from "@/components/Reveal";

/** "Everything in one platform": the product's main capabilities as a bento grid of feature tiles with small visuals. */
export function PlatformBento() {
  return (
    <section className="section container bento-sec" aria-labelledby="bento-title">
      <Reveal className="sec-head">
        <span className="pill-eyebrow">The platform</span>
        <h2 className="h2" id="bento-title">
          Everything to learn, train and <span className="rainbow-text">grow.</span>
        </h2>
        <p className="sec-head__lead">One platform for certifications, corporate training and measurable results, on any device.</p>
      </Reveal>

      <div className="bento">
        <Reveal className="bento__tile bento__tile--quests" delay={0.05}>
          <Link href="/certifications" className="bento__link">
            <span className="bento__icon">⚔️</span>
            <h3>Learning that feels like a game</h3>
            <p>Short story-based stages, quizzes, XP, badges and streaks keep people coming back until they finish.</p>
            <div className="bv-quest" aria-hidden="true">
              {["Lesson", "Quiz", "Stage test", "Final exam"].map((s, i) => (
                <span key={s} className={i < 2 ? "is-done" : i === 2 ? "is-now" : ""}>
                  <i>{i < 2 ? "✓" : i + 1}</i>
                  {s}
                </span>
              ))}
            </div>
            <span className="bento__more">Explore certifications →</span>
          </Link>
        </Reveal>

        <Reveal className="bento__tile bento__tile--lms" delay={0.1}>
          <Link href="/register?type=company" className="bento__link">
            <span className="bento__icon">📊</span>
            <h3>Corporate LMS for your whole workforce</h3>
            <p>Bulk-upload employees, assign mandatory training by department, run onboarding paths and download management reports.</p>
            <div className="bv-bars" aria-hidden="true">
              {[54, 72, 63, 88, 80, 94].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
            <span className="bento__more">Create a company account →</span>
          </Link>
        </Reveal>

        <Reveal className="bento__tile" delay={0.15}>
          <Link href="/verify" className="bento__link">
            <span className="bento__icon">🎓</span>
            <h3>Certificates employers can verify</h3>
            <p>Every certificate carries a QR code and a public verification page, ready for LinkedIn.</p>
            <span className="bento__more">Verify a certificate →</span>
          </Link>
        </Reveal>

        <Reveal className="bento__tile" delay={0.2}>
          <div className="bento__link">
            <span className="bento__icon">📈</span>
            <h3>Measurable impact</h3>
            <p>Pre- and post-training assessments show exactly how much each team improved.</p>
            <div className="bv-gain" aria-hidden="true">
              <span>
                Before <b>41%</b>
              </span>
              <i />
              <span>
                After <b>86%</b>
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal className="bento__tile" delay={0.25}>
          <Link href="/programs" className="bento__link">
            <span className="bento__icon">🏢</span>
            <h3>On-site, live online or hybrid</h3>
            <p>Expert trainers deliver at your office, in interactive virtual classrooms, or both at once.</p>
            <span className="bento__more">Browse programs →</span>
          </Link>
        </Reveal>

        <Reveal className="bento__tile" delay={0.3}>
          <Link href="/app" className="bento__link">
            <span className="bento__icon">📱</span>
            <h3>Learn anywhere</h3>
            <p>Install the app on Android, iPhone or desktop and keep learning in a few minutes a day.</p>
            <span className="bento__more">Get the app →</span>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
