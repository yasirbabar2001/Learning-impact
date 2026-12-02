import Link from "next/link";
import { STUDENTS_LINK } from "@/lib/site";

/** Slim highlighted strip above the header on every public page. */
export function StudentRibbon() {
  return (
    <Link href={STUDENTS_LINK} className="sribbon">
      <span className="sribbon__badge">🎓 STUDENTS</span>
      <span className="sribbon__text">
        <b>100% FREE</b> trainings with certificates: <span className="sribbon__list">Internships · Interviews · Top your exams · Study balance</span>
      </span>
      <span className="sribbon__go">Start free →</span>
    </Link>
  );
}
