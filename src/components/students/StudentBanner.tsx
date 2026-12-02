import Link from "next/link";
import { studentCatalog } from "@/lib/courses/catalog";
import { STUDENTS_LINK } from "@/lib/site";

const ICON: Record<string, string> = {
  "internship-ready": "💼",
  "interview-expert": "🎤",
  "exam-topper": "🏆",
  "successful-student": "⚖️",
};
const SHORT: Record<string, string> = {
  "internship-ready": "Land your internship",
  "interview-expert": "Interview expert",
  "exam-topper": "Top your exams",
  "successful-student": "Balance study & rest",
};

/** Home page, first thing under the headline: the Students section, completely free. */
export function StudentBanner() {
  const courses = studentCatalog().filter((c) => c.available);
  if (!courses.length) return null;
  return (
    <section className="sband" aria-labelledby="students-title">
      <div className="sband__text">
        <p className="sband__eyebrow">🎓 For students · school, college &amp; university</p>
        <h2 id="students-title" className="sband__title">
          Study smarter. Get hired. <mark>100% FREE.</mark>
        </h2>
        <p className="sband__sub">
          <b>{courses.length} career trainings for students</b>: every stage, the final exam and your certificates, completely free. No payment, ever.
        </p>
        <Link href={STUDENTS_LINK} className="sband__cta">
          Start free as a student <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className="sband__list">
        {courses.map((c) => (
          <li key={c.slug}>
            <Link href={`/certifications/${c.slug}`} className="sband__item">
              <span className="sband__icon" aria-hidden="true">
                {ICON[c.slug] ?? "🎓"}
              </span>
              <span>
                <b>{SHORT[c.slug] ?? c.title}</b>
                <small>{c.title}</small>
              </span>
              <span className="sband__free">FREE</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
