import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { catalog, freeCatalog, regulatoryCatalog, studentCatalog } from "@/lib/courses/catalog";

type Path = {
  id: string;
  tag: string;
  icon: string;
  title: string;
  highlight: string;
  pitch: string;
  points: string[];
  cta: { href: string; label: string };
  alt: { href: string; label: string };
  image: string;
  accent: string;
  badge?: string;
};

/**
 * The four ways in, directly under the hero: organisations, individuals, trainers and students.
 * Each card has its own picture, headline, value proposition, key benefits and one clear call to action.
 */
export function AudiencePaths() {
  // Certifications with course content (general) plus published regulatory quests.
  const certs = catalog().filter((c) => c.course).length + regulatoryCatalog().filter((c) => c.available).length;
  const free = freeCatalog().filter((c) => c.available).length;
  const students = studentCatalog().filter((c) => c.available).length;

  const paths: Path[] = [
    {
      id: "organisations",
      tag: "For organisations",
      icon: "🏢",
      title: "Upskill your workforce,",
      highlight: "measure the impact.",
      pitch: "Corporate training programs, onboarding and custom learning, with a team dashboard to assign courses and track every employee's progress.",
      points: ["Customised programs & employee onboarding", "Assign certifications to employees", "Team dashboard, progress tracking & Excel reports", "On-site, live online or hybrid delivery"],
      cta: { href: "/book", label: "Get a proposal for my team" },
      alt: { href: "/register?type=company", label: "Create a company account" },
      image: "/cover-art/path-organisations.svg",
      accent: "#1e3a8a",
      badge: "Most requested",
    },
    {
      id: "individuals",
      tag: "For individuals",
      icon: "🚀",
      title: "Learn new skills,",
      highlight: "get certified.",
      pitch: "Free courses and professional certifications played as short quests, with certificates employers can verify and you can add to LinkedIn.",
      points: [`${free} free courses with a free certificate`, `${certs} professional certifications`, "Career-ready skills in bite-size stages", "Verified, QR-coded certificates"],
      cta: { href: "/certifications?view=free#quests", label: "Start a free course" },
      alt: { href: "/certifications", label: "Browse certifications" },
      image: "/cover-art/path-individuals.svg",
      accent: "#0d9488",
    },
    {
      id: "trainers",
      tag: "For trainers",
      icon: "🎤",
      title: "Share your expertise,",
      highlight: "grow with us.",
      pitch: "Join our trainer network: a professional profile, corporate training assignments, course creation and long-term partnerships.",
      points: ["Simple trainer registration", "A professional profile presented to clients", "Corporate training opportunities", "Partnership & course-creation opportunities"],
      cta: { href: "/trainers/join", label: "Become a trainer" },
      alt: { href: "/trainers", label: "Need a trainer? Hire one" },
      image: "/cover-art/path-trainers.svg",
      accent: "#4338ca",
    },
    {
      id: "students",
      tag: "For students",
      icon: "🎓",
      title: "Study smarter,",
      highlight: "get hired.",
      pitch: "Career trainings made for school, college and university students: every stage, exam and certificate is 100% free.",
      points: ["Land your internship: CV to offer", "Interview expert: answer with confidence", "Top your exams with smart study skills", "Balance study, homework & rest"],
      cta: { href: "/register?type=student&next=%2Fcertifications%3Fview%3Dstudents%23quests", label: "Join free as a student" },
      alt: { href: "/certifications?view=students#quests", label: `See the ${students || ""} student trainings`.replace("  ", " ") },
      image: "/cover-art/path-students.svg",
      accent: "#0369a1",
      badge: "100% free",
    },
  ];

  return (
    <section className="apaths container" aria-labelledby="apaths-title" id="start">
      <Reveal className="apaths__head">
        <p className="eyebrow">
          <span className="eyebrow__dot" /> Choose your path
        </p>
        <h2 className="h2" id="apaths-title">
          One platform. <span className="rainbow-text">Four ways to grow.</span>
        </h2>
      </Reveal>
      <div className="apaths__grid">
        {paths.map((p, i) => (
          <Reveal key={p.id} delay={0.05 + i * 0.07} className={`apath apath--${p.id}`}>
            <article style={{ ["--a" as string]: p.accent }}>
              <div className="apath__media">
                <Image src={p.image} alt="" width={1200} height={630} sizes="(max-width: 900px) 100vw, 50vw" unoptimized />
                <span className="apath__tag">
                  <span aria-hidden="true">{p.icon}</span> {p.tag}
                </span>
                {p.badge && <span className="apath__badge">{p.badge}</span>}
              </div>
              <div className="apath__body">
                <h3>
                  {p.title} <span className="apath__hl">{p.highlight}</span>
                </h3>
                <p className="apath__pitch">{p.pitch}</p>
                <ul className="apath__points">
                  {p.points.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <div className="apath__ctas">
                  <Link href={p.cta.href} className="btn btn--primary apath__cta">
                    <span className="btn__label">{p.cta.label}</span>
                    <span className="btn__arrow">→</span>
                  </Link>
                  <Link href={p.alt.href} className="apath__alt">
                    {p.alt.label} →
                  </Link>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
