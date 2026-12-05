import Link from "next/link";
import { notFound } from "next/navigation";
import { finishAssessment, startAssessment } from "@/lib/actions/lms";
import { getCourse } from "@/lib/courses/catalog";
import { one } from "@/lib/db";
import { requireUser } from "@/lib/portal/auth";
import { ASSESSMENT_QUESTIONS, assessmentState, type Assessment } from "@/lib/portal/lms";

export const metadata = { title: "Training check" };

/** Pre-training (before starting) and post-training (after every stage) checks, drawn from the course's exam bank. */
export default async function AssessmentPage({ params, searchParams }: { params: Promise<{ slug: string; kind: string }>; searchParams: Promise<{ done?: string }> }) {
  const { slug, kind: k } = await params;
  const { done } = await searchParams;
  const kind = k === "post" ? "post" : k === "pre" ? "pre" : null;
  const course = getCourse(slug);
  if (!course || !kind) notFound();
  const user = await requireUser(`/learn/${slug}/assessment/${kind}`);
  const st = assessmentState(user.id, course);
  const open = one<Assessment>("SELECT * FROM assessments WHERE user_id = ? AND course_slug = ? AND kind = ? AND submitted_at IS NULL", user.id, slug, kind);
  const label = kind === "pre" ? "Pre-training check" : "Post-training check";

  if (done) {
    const result = kind === "pre" ? st.pre : st.post;
    return (
      <div className="container assess">
        <div className="lms-card assess__card">
          <p className="eyebrow">
            <span className="eyebrow__dot" /> {course.title}
          </p>
          <h1 className="h2">{label}: done</h1>
          {result && (
            <p className="assess__score">
              <b>{result.percent}%</b> ({result.correct} of {result.total} correct)
            </p>
          )}
          {kind === "post" && st.pre && st.post && (
            <p className="assess__gain">
              Before training {st.pre.percent}% → after training {st.post.percent}%:{" "}
              <b className={st.post.percent! >= st.pre.percent! ? "up" : "down"}>
                {st.post.percent! - st.pre.percent! >= 0 ? "+" : ""}
                {st.post.percent! - st.pre.percent!} points
              </b>
            </p>
          )}
          <p className="muted">{kind === "pre" ? "This is your starting point. Now begin the course: you will take a similar check at the end to see how much you improved." : "Well done. Your company can see your before-and-after comparison."}</p>
          <Link href={kind === "pre" ? `/learn/${slug}` : "/learn"} className="btn btn--primary">
            <span className="btn__label">{kind === "pre" ? "Start the course" : "Back to my dashboard"}</span>
            <span className="btn__arrow">→</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!open) {
    const allowed = kind === "pre" ? st.canPre : st.canPost;
    return (
      <div className="container assess">
        <div className="lms-card assess__card">
          <p className="eyebrow">
            <span className="eyebrow__dot" /> {course.title}
          </p>
          <h1 className="h2">{label}</h1>
          <p>
            {ASSESSMENT_QUESTIONS} questions from the course&apos;s question bank. It is not graded for your certificate:{" "}
            {kind === "pre" ? "it shows where you start, so your progress can be measured." : "it shows how much you have improved since the start."} No time limit.
          </p>
          {allowed ? (
            <form action={startAssessment}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="kind" value={kind} />
              <button className="btn btn--primary">
                <span className="btn__label">Start the {kind === "pre" ? "pre" : "post"}-training check</span>
                <span className="btn__arrow">→</span>
              </button>
            </form>
          ) : (
            <p className="muted">
              {kind === "pre" ? "You have already taken the pre-training check for this course." : "The post-training check opens once you have passed every stage of the course."}{" "}
              <Link href={`/learn/${slug}`} className="inline-link">
                Back to the course
              </Link>
            </p>
          )}
        </div>
      </div>
    );
  }

  const ids: string[] = JSON.parse(open.question_ids);
  const byId = new Map(course.exam.bank.map((q) => [q.id, q]));
  return (
    <div className="container assess">
      <form action={finishAssessment} className="lms-card assess__card">
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="kind" value={kind} />
        <p className="eyebrow">
          <span className="eyebrow__dot" /> {course.title}
        </p>
        <h1 className="h2">{label}</h1>
        <ol className="assess__qs">
          {ids.map((id, i) => {
            const q = byId.get(id);
            if (!q) return null;
            return (
              <li key={id}>
                <fieldset>
                  <legend>
                    <span className="muted">Question {i + 1}</span> {q.question}
                  </legend>
                  {q.options.map((o, k2) => (
                    <label key={k2} className="assess__opt">
                      <input type="radio" name={`q:${id}`} value={k2} required />
                      <b>{"ABCD"[k2]}</b> {o}
                    </label>
                  ))}
                </fieldset>
              </li>
            );
          })}
        </ol>
        <button className="btn btn--primary">
          <span className="btn__label">Submit my answers</span>
          <span className="btn__arrow">→</span>
        </button>
      </form>
    </div>
  );
}
