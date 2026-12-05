import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { getCourse } from "@/lib/courses/catalog";
import { certProgram } from "@/lib/certificates/kinds";
import { certKind } from "@/lib/certificates/kinds";
import { linkedinAddUrl } from "@/lib/certificates/linkedin";
import { requireUser } from "@/lib/portal/auth";
import { syncCertificates } from "@/lib/portal/learning";
import { certificatesOf } from "@/lib/portal/exam";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "My certificates" };

export default async function CertificatesPage() {
  const user = await requireUser("/learn/certificates");
  // Certificates of Completion are issued as soon as the stages are passed; this also catches up anyone who finished earlier.
  syncCertificates(user);
  const certs = certificatesOf(user.id);
  return (
    <div className="container dash">
      <Reveal>
        <p className="eyebrow">
          <span className="eyebrow__dot" /> Trophy room
        </p>
        <h1 className="h2">My certificates</h1>
      </Reveal>
      {certs.length === 0 ? (
        <div className="empty glass">
          <h3>No certificates yet</h3>
          <p className="muted">Pass every stage test of a course to receive your Certificate of Completion straight away. Pass the final exam as well for the verified certificate.</p>
          <p className="muted">
            Certificates appear here automatically the moment you pass. Passed but nothing here? Make sure you are logged in with the same e-mail you
            used for the course: you are signed in as <b>{user.email}</b>.
          </p>
          <Link href="/learn" className="btn btn--primary">
            <span className="btn__label">Back to my quests</span>
            <span className="btn__arrow">→</span>
          </Link>
        </div>
      ) : (
        <div className="trophies">
          {certs.map((c, i) => {
            const course = getCourse(c.course_slug);
            const issued = new Date(c.issued_at);
            const verifyUrl = `${SITE_URL}/verify/${c.code}`;
            const k = certKind(c.kind);
            const linkedin = linkedinAddUrl(c, course?.title ?? certProgram(c.course_slug)?.title ?? "");
            return (
              <Reveal key={c.id} delay={i * 0.08}>
                <article className="trophy glass spot" style={{ ["--c" as string]: course?.quest.color ?? certProgram(c.course_slug)?.color ?? "#ffd23f" }}>
                  <span className="trophy__icon">{k.icon}</span>
                  <div>
                    <h2>{course?.title ?? certProgram(c.course_slug)?.title}</h2>
                    <p className={`tag ${c.kind === "verified" ? "" : "free-tag"}`}>{k.label}</p>
                    <p className="muted">
                      {issued.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · {k.scoreLabel.toLowerCase()} {c.percent}% · code <strong>{c.code}</strong>
                    </p>
                    <div className="lesson__actions">
                      <a href={`/api/certificates/${c.code}`} target="_blank" rel="noopener" className="btn btn--primary btn--sm">
                        <span className="btn__label">Download PDF</span>
                        <span className="btn__arrow">↓</span>
                      </a>
                      <a href={linkedin} target="_blank" rel="noopener noreferrer" className="btn btn--sm cert-actions__li">
                        <span className="btn__label">
                          <b className="cert-actions__in" aria-hidden="true">
                            in
                          </b>{" "}
                          Add to LinkedIn profile
                        </span>
                      </a>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`I just earned my ${course?.title ?? certProgram(c.course_slug)?.title ?? ""} certificate on Learning Impact! 🏆 Verify it here: ${verifyUrl}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="share-btn share-btn--wa"
                      >
                        Share on WhatsApp
                      </a>
                      <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`} target="_blank" rel="noopener noreferrer" className="share-btn share-btn--li">
                        Post on LinkedIn
                      </a>
                      <Link href={`/verify/${c.code}`} className="btn btn--ghost btn--sm">
                        <span className="btn__label">Public verification page</span>
                      </Link>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
