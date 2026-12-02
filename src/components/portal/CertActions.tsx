import { linkedinAddUrl, linkedinShareUrl } from "@/lib/certificates/linkedin";

/** Download the certificate and put it on LinkedIn: shown wherever a learner's certificate appears. */
export function CertActions({ cert, course, compact = false }: { cert: { code: string; kind: string; issued_at: string }; course: string; compact?: boolean }) {
  return (
    <div className={`cert-actions ${compact ? "cert-actions--compact" : ""}`}>
      <a href={`/api/certificates/${cert.code}`} target="_blank" rel="noopener" className="btn btn--primary">
        <span className="btn__label">Download certificate</span>
        <span className="btn__arrow">↓</span>
      </a>
      <a href={linkedinAddUrl(cert, course)} target="_blank" rel="noopener noreferrer" className="btn cert-actions__li">
        <span className="btn__label">
          <b className="cert-actions__in" aria-hidden="true">
            in
          </b>{" "}
          Add to LinkedIn profile
        </span>
      </a>
      {!compact && (
        <a href={linkedinShareUrl(cert.code)} target="_blank" rel="noopener noreferrer" className="btn btn--ghost">
          <span className="btn__label">Post on LinkedIn</span>
        </a>
      )}
    </div>
  );
}
