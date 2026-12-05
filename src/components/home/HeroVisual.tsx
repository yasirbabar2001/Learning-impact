import Image from "next/image";

/**
 * The hero's product preview: a few real interface pieces of Learning Impact (a course in progress, a verified
 * certificate, the company dashboard and XP), floating gently. Decorative: the page text carries the message.
 */
export function HeroVisual() {
  return (
    <div className="hv" aria-hidden="true">
      <div className="hv__glow" />

      <div className="hv-card hv-course">
        <div className="hv-course__cover">
          <Image src="/cover-art/presentation-skills.svg" alt="" width={1200} height={630} unoptimized priority />
          <span className="hv-chip hv-chip--free">Free course</span>
        </div>
        <div className="hv-course__body">
          <span className="hv-kicker">Professional Skills</span>
          <b>Presentation Skills: Speak with Confidence</b>
          <div className="hv-progress">
            <span>
              <i style={{ width: "62%" }} />
            </span>
            <small>Stage 4 of 6 · 62%</small>
          </div>
          <div className="hv-stages">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <span key={n} className={n < 4 ? "is-done" : n === 4 ? "is-now" : ""}>
                {n < 4 ? "✓" : n}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="hv-card hv-cert">
        <span className="hv-cert__seal">🎓</span>
        <div>
          <span className="hv-kicker">Certificate of Completion</span>
          <b>Verified · QR code</b>
          <small>LI-7G86-RVWN</small>
        </div>
        <span className="hv-cert__qr">
          {Array.from({ length: 25 }, (_, i) => (
            <i key={i} className={[0, 1, 2, 4, 5, 6, 8, 10, 12, 13, 15, 18, 20, 21, 22, 24].includes(i) ? "on" : ""} />
          ))}
        </span>
      </div>

      <div className="hv-card hv-dash">
        <div className="hv-dash__head">
          <span className="hv-kicker">Company dashboard</span>
          <span className="hv-chip">Preview</span>
        </div>
        <div className="hv-dash__kpis">
          <span>
            <b>86%</b>
            <small>Completion</small>
          </span>
          <span>
            <b>+38</b>
            <small>Pre → post</small>
          </span>
        </div>
        {[
          ["Sales", 92],
          ["Finance", 81],
          ["Operations", 68],
        ].map(([d, v]) => (
          <div key={d} className="hv-dash__row">
            <small>{d}</small>
            <span>
              <i style={{ width: `${v}%` }} />
            </span>
            <small>{v}%</small>
          </div>
        ))}
      </div>

      <div className="hv-card hv-xp">
        <span className="hv-xp__ring">L4</span>
        <div>
          <b>+120 XP</b>
          <small>Stage cleared · 🔥 7-day streak</small>
        </div>
      </div>
    </div>
  );
}
