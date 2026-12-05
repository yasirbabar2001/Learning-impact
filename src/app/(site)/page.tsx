import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { AudiencePaths } from "@/components/home/AudiencePaths";
import { FreeBanner } from "@/components/home/FreeBanner";
import { AppBand } from "@/components/app/AppBand";
import { HomePaths } from "@/components/home/HomePaths";
import { HomeQuests } from "@/components/portal/HomeQuests";
import { IconChart, IconGlobe, IconMic, IconShield, IconSpark, IconTarget, IconUsers } from "@/components/Icons";
import { HeroVisual } from "@/components/home/HeroVisual";
import { PlatformBento } from "@/components/home/PlatformBento";
import { EngageCards } from "@/components/engage/EngageCards";
import { DailyChallenge } from "@/components/engage/DailyChallenge";
import { dailyAnswerOf, dailyQuestion, publicQuestion } from "@/lib/engage/daily";
import { Magnetic } from "@/components/Magnetic";
import { Reveal } from "@/components/Reveal";
import { Swoosh } from "@/components/Swoosh";
import { SplitWords } from "@/components/Text";
import { getPublishedPrograms, getSettings } from "@/lib/data";
import { INDUSTRIES } from "@/lib/industries";
import { catalog, freeCatalog, regulatoryCatalog, studentCatalog } from "@/lib/courses/catalog";

/** Hero proof points, counted from what is actually published. */
const STATS = () => [
  { value: String(catalog().filter((c) => c.course).length + regulatoryCatalog().filter((c) => c.available).length), label: "certifications" },
  { value: String(freeCatalog().filter((c) => c.available).length + studentCatalog().filter((c) => c.available).length), label: "free courses" },
  { value: String(INDUSTRIES.length), label: "industries served" },
  { value: "QR", label: "verified certificates" },
];
import { currentUser } from "@/lib/portal/auth";

const STEPS = [
  { n: "01", title: "Tell us the need", text: "Book a program or describe the trainer you need. It takes about two minutes." },
  { n: "02", title: "We shape the plan", text: "A learning consultant confirms goals, audience and logistics, then sends a clear proposal." },
  { n: "03", title: "Training goes live", text: "Expert trainers deliver on-site, live online or hybrid, with practical exercises throughout." },
  { n: "04", title: "Measure the impact", text: "Feedback, assessments and a short report so you can see what changed." },
];

const WHY = [
  { icon: <IconTarget />, title: "Tailored to your context", text: "Examples, cases and role-plays drawn from your industry and your team's real work." },
  { icon: <IconSpark />, title: "Practical, not theoretical", text: "Most of the time is spent practising, so new habits survive the return to the desk." },
  { icon: <IconChart />, title: "Measurable results", text: "Pre- and post-session checks and a summary report available for every engagement." },
  { icon: <IconUsers />, title: "Vetted expert trainers", text: "Practitioners with real industry experience, matched carefully to your audience." },
  { icon: <IconGlobe />, title: "Anywhere you work", text: "Live online for teams anywhere in the world, or on-site at your offices or a venue of your choice." },
  { icon: <IconMic />, title: "English or Urdu", text: "Delivery in the language your people learn best in, or a natural mix of both." },
];

const FEATURED_INDUSTRIES = ["commercial-banking", "islamic-banking", "insurance-and-takaful", "telecommunications", "pharmaceutical", "fmcg", "manufacturing", "oil-and-gas", "government-and-public-sector", "education", "hospitality-and-hotels", "fintech"];

const FAQ = [
  { q: "How quickly can a training be arranged?", a: "For catalogue programs, usually within two to three weeks of confirmation. Tailored programs and specialist trainers may need a little longer; tell us your dates and we will be upfront about what is possible." },
  { q: "Can you customise a program for our company?", a: "Yes. Every catalogue program can be adapted, and we also design programs from scratch around your goals, culture and the challenges your people face." },
  { q: "Do you work with organisations outside Pakistan?", a: "Yes. Our certifications are fully online and open to learners worldwide, live virtual sessions work for teams in any time zone, and on-site delivery can be arranged on request." },
  { q: "What is the minimum or maximum group size?", a: "Interactive workshops work best with 8 to 25 participants. For larger audiences we run multiple cohorts or keynote-style sessions." },
  { q: "Do participants receive certificates?", a: "Yes, participants receive a certificate of completion. We can also include assessments if you need evidence of learning." },
  { q: "How is pricing decided?", a: "Pricing depends on the program, duration, number of participants and format. Send a request and we will share a clear proposal with no obligation." },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [settings, programs, { welcome }, user] = await Promise.all([getSettings(), getPublishedPrograms(), searchParams, currentUser()]);

  const daily = dailyQuestion();
  const me = user?.email_verified_at ? user : null;
  const mine = me && daily ? dailyAnswerOf(me.id, daily.day) : null;

  return (
    <>
      {welcome && user && (
        <div className="container">
          <div className="welcome-strip" role="status">
            <span aria-hidden="true">🎉</span>
            <p>
              <b>Welcome to Learning Impact, {user.name.split(" ")[0]}!</b> Your account is ready. Start a free course below or open your dashboard any time.
            </p>
            <Link href="/learn" className="btn btn--primary welcome-strip__btn">
              <span className="btn__label">My dashboard</span>
              <span className="btn__arrow">→</span>
            </Link>
          </div>
        </div>
      )}
      <section className="hero hero--saas container">
        <div className="hero__copy">
          <Reveal className="hero__badges">
            <Link href="/register?type=company" className="pill-new">
              <b>New</b> Corporate LMS for HR teams <span aria-hidden="true">→</span>
            </Link>
          </Reveal>
          <p className="eyebrow">
            <span className="eyebrow__dot" />
            {settings.heroEyebrow}
          </p>
          <h1 className="display display--home">
            <SplitWords text={settings.heroTitle} delay={0.35} />
            {settings.heroHighlight && (
              <span className="display__highlight">
                <SplitWords text={settings.heroHighlight} className="rainbow-text" delay={0.35 + settings.heroTitle.split(" ").length * 0.07} />
                <Swoosh />
              </span>
            )}
          </h1>
          <Reveal delay={0.45} className="hero__sub">
            <p>{settings.heroSubtitle}</p>
          </Reveal>
          <Reveal delay={0.55} className="hero__ctas hero__ctas--home">
            <Link href="/register" className="btn btn--primary btn--lg">
              <span className="btn__label">Start learning free</span>
              <span className="btn__arrow">→</span>
            </Link>
            <Link href="/book" className="btn btn--ghost btn--lg">
              <span className="btn__label">Get a proposal for my team</span>
              <span className="btn__arrow">→</span>
            </Link>
          </Reveal>
          <Reveal delay={0.65} className="hero__ticks">
            <span>✓ Free courses, no card needed</span>
            <span>✓ QR-verified certificates</span>
            <span>✓ English & Urdu</span>
          </Reveal>
        </div>
        <Reveal delay={0.3} className="hero__visual">
          <HeroVisual />
        </Reveal>
      </section>

      <section className="container statband" aria-label="Learning Impact at a glance">
        {STATS().map((x) => (
          <span key={x.label} className="statband__item">
            <b>{x.value}</b>
            {x.label}
          </span>
        ))}
      </section>

      <AudiencePaths />

      <section className="section container learnfree" aria-labelledby="learnfree-title">
        <Reveal className="sec-head">
          <span className="pill-eyebrow">Learn free, every day</span>
          <h2 className="h2" id="learnfree-title">
            Small steps, <span className="rainbow-text">every day.</span>
          </h2>
          <p className="sec-head__lead">A daily question, a career assessment, a 30-day challenge and a community to learn with. All free.</p>
        </Reveal>
        <div className="learnfree__grid">
          {daily && (
            <DailyChallenge
              q={publicQuestion(daily)}
              signedIn={Boolean(me)}
              compact
              initial={mine ? { ok: true, correct: Boolean(mine.correct), choice: mine.choice, answer: daily.answer, explanation: daily.explanation, signedIn: true, already: true } : null}
            />
          )}
          <EngageCards />
        </div>
      </section>

      <PlatformBento />

      <HomeQuests />

      <section className="section container explore" aria-labelledby="explore-title">
        <Reveal>
          <p className="eyebrow">
            <span className="eyebrow__dot" /> Explore the catalogue
          </p>
          <h2 className="h2" id="explore-title">
            Certifications, compliance <span className="rainbow-text">and corporate programs.</span>
          </h2>
        </Reveal>
        <FreeBanner />
        <HomePaths programs={programs} />
        <Reveal className="hero__trust">
          <span>✓ Stage 1 of every quest is free</span>
          <span>✓ Certificates any employer can verify</span>
          <span>✓ Training shaped for {INDUSTRIES.length} industries</span>
        </Reveal>
      </section>

      <section className="section container inspire" aria-labelledby="inspire-title">
        <Reveal className="inspire__photo">
          <Image
            src="/images/professionals.webp"
            alt="Three smiling professionals in business suits standing together in a modern office"
            width={1600}
            height={900}
            sizes="(max-width: 960px) 100vw, 58vw"
          />
          <span className="inspire__badge">🎓 Certified. Confident. Career-ready.</span>
        </Reveal>
        <Reveal delay={0.1} className="inspire__text">
          <p className="eyebrow">
            <span className="eyebrow__dot" /> Be the professional you want to be
          </p>
          <h2 className="h2" id="inspire-title">
            Look the part. <span className="rainbow-text">Lead the room.</span>
          </h2>
          <p className="muted">
            The people who grow fastest never stop learning. Build the skills, confidence and certificates that get you noticed, one short quest at a time.
          </p>
          <ul className="inspire__list">
            <li>✓ Practical skills you can use at work tomorrow</li>
            <li>✓ Certificates employers can verify online</li>
            <li>✓ Learn on your phone, in minutes a day</li>
          </ul>
          <div className="inspire__ctas">
            <Magnetic href="/certifications?view=free#quests">Start a free course</Magnetic>
            <Magnetic href="/certifications" variant="ghost">
              Explore certifications
            </Magnetic>
          </div>
        </Reveal>
      </section>

      <section className="section container" aria-labelledby="hire-title">
        <Reveal className="hire-band">
          <div className="hire-band__text">
            <p className="eyebrow">
              <span className="eyebrow__dot" /> Hire a trainer
            </p>
            <h2 className="h2" id="hire-title">
              Need an expert in the room? <span className="rainbow-text">We will find them.</span>
            </h2>
            <p className="muted">
              Workshops, course series, coaching or a keynote: tell us the topic, audience and dates, and we match you with vetted trainers who have done
              the job themselves.
            </p>
          </div>
          <ul className="ticks hire-band__ticks">
            <li>Matched to topic, industry and audience</li>
            <li>Trainer profiles shared before you commit</li>
            <li>English, Urdu or both · on-site or online</li>
          </ul>
          <div className="hire-band__ctas">
            <Link href="/trainers" className="btn btn--primary">
              <span className="btn__label">
                <IconUsers size={18} /> Hire a trainer
              </span>
              <span className="btn__arrow">→</span>
            </Link>
            <span className="muted">Free to ask, no obligation.</span>
          </div>
        </Reveal>
      </section>

      <section className="section container">
        <Reveal>
          <p className="eyebrow">How it works</p>
          <h2 className="h2">
            From request to results in <span className="rainbow-text">four steps.</span>
          </h2>
        </Reveal>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1}>
              <li className="step spot">
                <span className="step__n">{s.n}</span>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="section container">
        <Reveal>
          <p className="eyebrow">Why Learning Impact</p>
          <h2 className="h2">
            Training people talk about <span className="rainbow-text">long after.</span>
          </h2>
        </Reveal>
        <div className="why">
          {WHY.map((w, i) => (
            <Reveal key={w.title} delay={(i % 3) * 0.08}>
              <div className="why__item spot">
                <span className="why__icon">{w.icon}</span>
                <h3>{w.title}</h3>
                <p className="muted">{w.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section container" aria-labelledby="ifspace-title">
        <Reveal className="initiative">
          <a className="initiative__brand" href="https://islamicfinancespace.com" target="_blank" rel="noopener noreferrer" aria-label="Visit ifSPACE, Islamic Finance Space (opens in a new tab)">
            <Image src="/ifspace-logo.png" alt="ifSPACE: Islamic Finance Space" width={561} height={206} />
            <span className="initiative__visit">
              islamicfinancespace.com <span aria-hidden="true">↗</span>
            </span>
          </a>
          <div className="initiative__body">
            <p className="eyebrow">
              <span className="eyebrow__dot" />
              An initiative of Learning Impact
            </p>
            <h2 className="h3" id="ifspace-title">
              ifSPACE: a home for <span className="rainbow-text">Islamic finance</span> learning.
            </h2>
            <p className="muted">
              ifSPACE (Islamic Finance Space) is our dedicated platform for people building a career in Islamic banking and finance. It helps professionals
              prepare for recognised Islamic finance certifications and deepen their understanding of the field, from core Shariah principles to how they are
              applied in real products and institutions.
            </p>
            <ul className="ticks">
              <li>Guidance and preparation for professional certifications</li>
              <li>Structured study of Islamic banking, finance and Shariah principles</li>
              <li>For bankers, finance teams, students and Shariah professionals</li>
            </ul>
            <a className="btn btn--ghost" href="https://islamicfinancespace.com" target="_blank" rel="noopener noreferrer">
              <span className="btn__label">Explore ifSPACE</span>
              <span className="btn__arrow" aria-hidden="true">↗</span>
            </a>
          </div>
        </Reveal>
      </section>

      <section className="section container">
        <Reveal className="industries glass">
          <div>
            <p className="eyebrow">Built for your sector</p>
            <h2 className="h3">Every industry has its own language. We speak it.</h2>
            <p className="muted industries__lead">Training shaped around the regulations, risks and customers of {INDUSTRIES.length} industries.</p>
            <Link href="/industries" className="btn btn--primary industries__cta">
              <span className="btn__label">Explore training by industry</span>
              <span className="btn__arrow">→</span>
            </Link>
          </div>
          <div className="chips">
            {FEATURED_INDUSTRIES.map((slug) => INDUSTRIES.find((i) => i.slug === slug)!).map((ind) => (
              <Link key={ind.slug} href={`/book?industry=${ind.slug}`} className="chip">
                {ind.name}
              </Link>
            ))}
            <Link href="/industries" className="chip chip--more">
              +{INDUSTRIES.length - FEATURED_INDUSTRIES.length} more →
            </Link>
          </div>
          <span className="industries__badge">
            <IconShield size={18} /> Confidential by default
          </span>
        </Reveal>
      </section>

      <section className="section container" id="get-the-app">
        <Reveal>
          <AppBand />
        </Reveal>
      </section>

      <section className="section container faq-section">
        <Reveal>
          <p className="eyebrow">Questions</p>
          <h2 className="h2">Good to know.</h2>
          <p className="muted">
            Something else on your mind? <Link href="/contact" className="inline-link">Ask us directly.</Link>
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <Faq items={FAQ} />
        </Reveal>
      </section>

      <section className="section container">
        <Reveal className="final-cta glass">
          <h2 className="h2">
            Not sure where to start? <span className="rainbow-text">Try a stage for free.</span>
          </h2>
          <p className="muted">Every certification opens with a free stage, no payment needed. Or tell us what your team needs and we will suggest a plan.</p>
          <div className="hero__ctas final-cta__ctas">
            <Magnetic href="/certifications">Start for free</Magnetic>
            <Magnetic href="/trainers" variant="ghost">
              Hire a trainer
            </Magnetic>
            <Magnetic href="/contact" variant="ghost">
              Talk to us
            </Magnetic>
          </div>
        </Reveal>
      </section>
    </>
  );
}
