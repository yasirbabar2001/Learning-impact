import type { ReactNode } from "react";
import { Audience, Board, Bubble, ChartCard, CheckBadge, lookFor, Plant, Screen, Seated, seedOf, Skyline, Standing } from "./scene";

/**
 * Drawing of a course title picture (served as an image by /cover-art/<slug>, never inlined in pages).
 * Title artwork for a course: a drawn illustration of the topic (leadership summit, AI chip, AML shield, padlock…)
 * on a gradient in the course colour, with the country flag for regulatory quests. Pure SVG, so it is sharp at any
 * size, weighs almost nothing and needs no stock photos.
 */

export type Motif =
  | "leadership"
  | "executive"
  | "ai"
  | "database"
  | "infrastructure"
  | "people"
  | "talent"
  | "procurement"
  | "communication"
  | "aml"
  | "consumer"
  | "cyber"
  | "governance"
  | "law"
  | "fx"
  | "workplace"
  | "green"
  | "experience"
  | "conflict"
  | "equality"
  | "privacy"
  | "design"
  | "office"
  | "property"
  | "presentation"
  | "calm"
  | "attire"
  | "internship"
  | "interview"
  | "exam"
  | "balance"
  | "orgDashboard"
  | "individual"
  | "trainer"
  | "students";

const BY_SLUG: Record<string, Motif> = {
  "advanced-leadership": "leadership",
  "cxo-leadership-styles": "executive",
  "agentic-ai": "ai",
  "database-management": "database",
  "it-infrastructure": "infrastructure",
  "hr-operations": "people",
  "talent-management": "talent",
  "procurement-management": "procurement",
  "communication-skills": "communication",
  "aml-cft": "aml",
  "gender-sensitization": "equality",
  "customer-experience": "experience",
  "green-banking": "green",
  "conflict-management": "conflict",
  "ae-cbuae-law-2025": "law",
  "pk-sbp-fx-remittance-branchless": "fx",
  "ai-tools-everyday-work": "ai",
  "canva-design": "design",
  "freelancing-starter": "fx",
  "office-essentials": "office",
  "real-estate-selling": "property",
  "graphic-design-basics": "design",
  "presentation-skills": "presentation",
  "composure-at-work": "calm",
  "professional-attire": "attire",
  "internship-ready": "internship",
  "interview-expert": "interview",
  "exam-topper": "exam",
  "successful-student": "balance",
  // Home page audience pathways
  "path-organisations": "orgDashboard",
  "path-individuals": "individual",
  "path-trainers": "trainer",
  "path-students": "students",
  "workplace-english": "communication",
};

/** Picks the illustration for a course from its slug (regulatory quests by topic keywords). */
export function motifFor(slug: string): Motif {
  if (BY_SLUG[slug]) return BY_SLUG[slug];
  const s = slug.slice(3);
  if (/workplace|whs/.test(s)) return "workplace";
  if (/privacy|popia|data-protection/.test(s) && !/cyber/.test(s)) return "privacy";
  if (/cyber|ict|rmit|technology|infosec|rbi-cybersecurity/.test(s)) return "cyber";
  if (/aml|ctf|cft|apu|fintrac|fic-act|financial-crime|mlr|bsa/.test(s)) return "aml";
  if (/consumer|customer|fair|fcac|conduct|fais|ftc/.test(s)) return "consumer";
  if (/governance|compliance|certification|fp/.test(s)) return "governance";
  return "governance";
}

const W = "rgba(255,255,255,0.92)";
const W2 = "rgba(255,255,255,0.55)";
const W3 = "rgba(255,255,255,0.18)";

function art(m: Motif, c: string): ReactNode {
  switch (m) {
    case "leadership":
      return (
        <>
          <path d="M-190 170 L-60 -40 L10 60 L90 -120 L230 170 Z" fill={W3} stroke={W2} strokeWidth="4" strokeLinejoin="round" />
          <path d="M90 -120 L125 -62 L100 -70 L82 -50 L60 -72 Z" fill={W} />
          <line x1="90" y1="-120" x2="90" y2="-215" stroke={W} strokeWidth="6" strokeLinecap="round" />
          <path d="M90 -215 L170 -192 L90 -165 Z" fill={c} stroke={W} strokeWidth="4" strokeLinejoin="round" />
          <path d="M-150 170 C-80 120 -40 140 0 100 S70 40 90 -40" fill="none" stroke={W} strokeWidth="5" strokeDasharray="4 14" strokeLinecap="round" />
          <circle cx="-120" cy="150" r="10" fill={c} stroke={W} strokeWidth="4" />
        </>
      );
    case "executive":
      return (
        <>
          <rect x="-150" y="120" width="300" height="46" rx="12" fill={W3} stroke={W2} strokeWidth="4" />
          <path d="M-90 120 L-70 0 L70 0 L90 120 Z" fill={W3} stroke={W} strokeWidth="5" strokeLinejoin="round" />
          <rect x="-80" y="-30" width="160" height="34" rx="10" fill={W} />
          <circle cx="0" cy="-95" r="58" fill={W3} stroke={W} strokeWidth="5" />
          <path d="M-32 -150 L-18 -186 L0 -158 L18 -186 L32 -150" fill="none" stroke={c} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M-36 -146 H36" stroke={W} strokeWidth="6" strokeLinecap="round" />
        </>
      );
    case "ai":
      return (
        <>
          <rect x="-110" y="-110" width="220" height="220" rx="34" fill={W3} stroke={W} strokeWidth="5" />
          <rect x="-62" y="-62" width="124" height="124" rx="20" fill={c} stroke={W} strokeWidth="4" />
          <text x="0" y="22" textAnchor="middle" fontSize="64" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
            AI
          </text>
          {[-70, -23, 23, 70].map((p) => (
            <g key={p} stroke={W2} strokeWidth="5" strokeLinecap="round">
              <line x1={p} y1="-110" x2={p} y2="-150" />
              <line x1={p} y1="110" x2={p} y2="150" />
              <line x1="-110" y1={p} x2="-150" y2={p} />
              <line x1="110" y1={p} x2="150" y2={p} />
            </g>
          ))}
          {[
            [-200, -150],
            [210, -130],
            [-210, 140],
            [200, 160],
          ].map(([x, y]) => (
            <g key={`${x}${y}`}>
              <line x1={x * 0.75} y1={y * 0.75} x2={x} y2={y} stroke={W2} strokeWidth="3" />
              <circle cx={x} cy={y} r="14" fill={W} />
            </g>
          ))}
        </>
      );
    case "database":
      return (
        <>
          {[90, 0, -90].map((y, i) => (
            <g key={y}>
              <path d={`M-120 ${y - 40} V${y + 30} A120 36 0 0 0 120 ${y + 30} V${y - 40}`} fill={i === 2 ? c : W3} stroke={W} strokeWidth="5" />
              <ellipse cx="0" cy={y - 40} rx="120" ry="36" fill={i === 2 ? c : "rgba(255,255,255,0.25)"} stroke={W} strokeWidth="5" />
            </g>
          ))}
          <text x="175" y="-110" fontSize="58" fontWeight="800" fill={W} fontFamily="ui-monospace, monospace">
            {"{ }"}
          </text>
          <text x="150" y="150" fontSize="34" fontWeight="700" fill={W2} fontFamily="ui-monospace, monospace">
            SELECT *
          </text>
        </>
      );
    case "infrastructure":
      return (
        <>
          <path d="M-60 -120 a70 70 0 0 1 130 -20 a55 55 0 1 1 20 105 H-70 a62 62 0 1 1 10 -85 Z" fill={W3} stroke={W} strokeWidth="5" />
          {[-150, -40, 70].map((x, i) => (
            <g key={x}>
              <rect x={x} y="30" width="90" height="150" rx="12" fill={i === 1 ? c : W3} stroke={W} strokeWidth="5" />
              {[60, 100, 140].map((y) => (
                <g key={y}>
                  <line x1={x + 16} y1={y} x2={x + 56} y2={y} stroke={W} strokeWidth="5" strokeLinecap="round" />
                  <circle cx={x + 72} cy={y} r="5" fill={W} />
                </g>
              ))}
            </g>
          ))}
          <line x1="5" y1="-35" x2="5" y2="30" stroke={W} strokeWidth="4" strokeDasharray="6 8" />
        </>
      );
    case "people":
    case "talent": {
      const person = (x: number, y: number, s: number, fill: string) => (
        <g key={`${x}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <circle cx="0" cy="-70" r="38" fill={fill} stroke={W} strokeWidth="5" />
          <path d="M-62 40 C-62 -20 62 -20 62 40 Z" fill={fill} stroke={W} strokeWidth="5" strokeLinejoin="round" />
        </g>
      );
      return (
        <>
          {person(-130, 90, 0.8, W3)}
          {person(130, 90, 0.8, W3)}
          {person(0, 80, 1.1, m === "talent" ? W3 : c)}
          {m === "talent" ? (
            <>
              <path d="M0 -200 L22 -156 L70 -150 L34 -116 L44 -68 L0 -92 L-44 -68 L-34 -116 L-70 -150 L-22 -156 Z" fill={c} stroke={W} strokeWidth="5" strokeLinejoin="round" />
              <path d="M150 -60 L210 -120 M210 -120 H170 M210 -120 V-80" stroke={W} strokeWidth="7" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <rect x="150" y="-170" width="80" height="100" rx="10" fill={W3} stroke={W} strokeWidth="5" />
              <path d="M168 -135 H212 M168 -112 H212 M168 -89 H195" stroke={W} strokeWidth="5" strokeLinecap="round" />
            </>
          )}
        </>
      );
    }
    case "equality":
      return (
        <>
          <circle cx="-95" cy="-70" r="42" fill={c} stroke={W} strokeWidth="5" />
          <path d="M-165 80 C-165 10 -25 10 -25 80 Z" fill={c} stroke={W} strokeWidth="5" />
          <circle cx="95" cy="-70" r="42" fill={W3} stroke={W} strokeWidth="5" />
          <path d="M25 80 C25 10 165 10 165 80 Z" fill={W3} stroke={W} strokeWidth="5" />
          <rect x="-200" y="110" width="400" height="16" rx="8" fill={W} />
          <path d="M-22 -200 H22 M-22 -180 H22" stroke={W} strokeWidth="9" strokeLinecap="round" />
          <path d="M0 -150 C-40 -180 -70 -140 0 -100 C70 -140 40 -180 0 -150 Z" fill={W} transform="translate(0 290) scale(0.6)" opacity="0.9" />
        </>
      );
    case "procurement":
      return (
        <>
          <path d="M-200 -120 H-150 L-110 60 H110 L140 -70 H-135" fill="none" stroke={W} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="-80" cy="110" r="24" fill={W} />
          <circle cx="80" cy="110" r="24" fill={W} />
          <rect x="-90" y="-130" width="110" height="100" rx="10" fill={c} stroke={W} strokeWidth="5" />
          <rect x="30" y="-160" width="90" height="130" rx="10" fill={W3} stroke={W} strokeWidth="5" />
          <path d="M50 -95 L70 -75 L102 -115" fill="none" stroke={W} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "communication":
      return (
        <>
          <path d="M-210 -150 H40 a30 30 0 0 1 30 30 V0 a30 30 0 0 1 -30 30 H-120 L-170 80 V30 H-210 a30 30 0 0 1 -30 -30 V-120 a30 30 0 0 1 30 -30 Z" fill={c} stroke={W} strokeWidth="5" />
          {[-150, -85, -20].map((x) => (
            <circle key={x} cx={x} cy="-60" r="14" fill={W} />
          ))}
          <path d="M0 50 H200 a30 30 0 0 1 30 30 V170 a30 30 0 0 1 -30 30 H170 V250 L120 200 H0 a30 30 0 0 1 -30 -30 V80 a30 30 0 0 1 30 -30 Z" fill={W3} stroke={W} strokeWidth="5" transform="translate(0 -60)" />
          <path d="M30 70 H170 M30 110 H130" stroke={W} strokeWidth="8" strokeLinecap="round" />
        </>
      );
    case "aml":
      return (
        <>
          <path d="M-60 -200 L60 -160 V-40 C60 40 0 90 -60 120 C-120 90 -180 40 -180 -40 V-160 Z" fill={W3} stroke={W} strokeWidth="6" strokeLinejoin="round" transform="translate(-20 30)" />
          <text x="-80" y="-10" textAnchor="middle" fontSize="110" fontWeight="800" fill={W} fontFamily="system-ui, sans-serif">
            $
          </text>
          <circle cx="90" cy="40" r="78" fill="rgba(255,255,255,0.12)" stroke={W} strokeWidth="12" />
          <line x1="145" y1="95" x2="215" y2="165" stroke={W} strokeWidth="22" strokeLinecap="round" />
          <circle cx="60" cy="20" r="10" fill={c} />
          <circle cx="115" cy="60" r="10" fill={c} />
          <circle cx="75" cy="75" r="10" fill={c} />
          <path d="M60 20 L115 60 L75 75 Z" fill="none" stroke={c} strokeWidth="4" />
        </>
      );
    case "consumer":
      return (
        <>
          <path d="M0 -200 L140 -150 V-30 C140 70 70 130 0 165 C-70 130 -140 70 -140 -30 V-150 Z" fill={W3} stroke={W} strokeWidth="6" strokeLinejoin="round" />
          <path d="M0 -10 C-60 -60 -100 0 0 70 C100 0 60 -60 0 -10 Z" fill={c} stroke={W} strokeWidth="5" transform="translate(0 -40)" />
          <circle cx="-200" cy="80" r="30" fill={W} />
          <path d="M-250 175 C-250 115 -150 115 -150 175 Z" fill={W} />
          <circle cx="200" cy="80" r="30" fill={W2} />
          <path d="M150 175 C150 115 250 115 250 175 Z" fill={W2} />
        </>
      );
    case "cyber":
      return (
        <>
          <path d="M-70 -40 V-100 a70 70 0 0 1 140 0 V-40" fill="none" stroke={W} strokeWidth="18" />
          <rect x="-120" y="-40" width="240" height="190" rx="28" fill={c} stroke={W} strokeWidth="6" />
          <circle cx="0" cy="40" r="26" fill={W} />
          <rect x="-9" y="50" width="18" height="50" rx="9" fill={W} />
          {[
            "M-120 0 H-200 V-80",
            "M-120 100 H-220",
            "M120 20 H210 V-60",
            "M120 110 H200 V170",
          ].map((d) => (
            <path key={d} d={d} fill="none" stroke={W2} strokeWidth="5" strokeLinecap="round" />
          ))}
          {[
            [-200, -80],
            [-220, 100],
            [210, -60],
            [200, 170],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="11" fill={W} />
          ))}
        </>
      );
    case "governance":
      return (
        <>
          <path d="M-200 -70 L0 -190 L200 -70 Z" fill={c} stroke={W} strokeWidth="6" strokeLinejoin="round" />
          {[-150, -75, 0, 75, 150].map((x) => (
            <rect key={x} x={x - 18} y="-55" width="36" height="170" rx="6" fill={W3} stroke={W} strokeWidth="5" />
          ))}
          <rect x="-220" y="120" width="440" height="34" rx="8" fill={W} />
          <rect x="-200" y="-70" width="400" height="20" rx="4" fill={W2} />
          <circle cx="0" cy="-110" r="18" fill={W} />
        </>
      );
    case "law":
      return (
        <>
          <line x1="0" y1="-190" x2="0" y2="130" stroke={W} strokeWidth="12" strokeLinecap="round" />
          <line x1="-170" y1="-140" x2="170" y2="-140" stroke={W} strokeWidth="10" strokeLinecap="round" />
          <path d="M-170 -140 L-220 -20 H-120 Z M170 -140 L120 -20 H220 Z" fill="none" stroke={W2} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-235 -20 a65 40 0 0 0 130 0 Z" fill={c} stroke={W} strokeWidth="5" />
          <path d="M105 -20 a65 40 0 0 0 130 0 Z" fill={c} stroke={W} strokeWidth="5" />
          <rect x="-90" y="130" width="180" height="34" rx="10" fill={W} />
          <circle cx="0" cy="-190" r="18" fill={c} stroke={W} strokeWidth="5" />
        </>
      );
    case "fx":
      return (
        <>
          <circle cx="0" cy="0" r="150" fill={W3} stroke={W} strokeWidth="6" />
          <ellipse cx="0" cy="0" rx="65" ry="150" fill="none" stroke={W2} strokeWidth="5" />
          <path d="M-150 0 H150 M-130 -75 H130 M-130 75 H130" stroke={W2} strokeWidth="5" />
          <path d="M-210 -120 A240 240 0 0 1 120 -230" fill="none" stroke={c} strokeWidth="12" strokeLinecap="round" />
          <path d="M120 -230 l-40 -6 m40 6 l-14 36" stroke={c} strokeWidth="12" strokeLinecap="round" />
          <path d="M210 120 A240 240 0 0 1 -120 230" fill="none" stroke={W} strokeWidth="12" strokeLinecap="round" />
          <circle cx="-215" cy="-150" r="40" fill={c} stroke={W} strokeWidth="5" />
          <text x="-215" y="-134" textAnchor="middle" fontSize="44" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
            $
          </text>
          <circle cx="220" cy="150" r="40" fill={W} />
          <text x="220" y="165" textAnchor="middle" fontSize="34" fontWeight="800" fill={c} fontFamily="system-ui, sans-serif">
            Rs
          </text>
        </>
      );
    case "workplace":
      return (
        <>
          <path d="M-150 20 a150 140 0 0 1 300 0 Z" fill={c} stroke={W} strokeWidth="6" />
          <rect x="-185" y="15" width="370" height="34" rx="14" fill={W} />
          <rect x="-24" y="-130" width="48" height="150" rx="14" fill={W3} stroke={W} strokeWidth="5" />
          <path d="M-90 120 L-40 170 L80 70" fill="none" stroke={W} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "green":
      return (
        <>
          <path d="M-160 140 C-190 -60 -20 -190 170 -180 C180 10 70 160 -160 140 Z" fill={c} stroke={W} strokeWidth="6" />
          <path d="M-160 140 C-60 40 40 -40 140 -150" fill="none" stroke={W} strokeWidth="6" strokeLinecap="round" />
          <path d="M-60 60 L-20 -20 M10 10 L60 -60" stroke={W2} strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="110" r="62" fill={W} />
          <text x="160" y="132" textAnchor="middle" fontSize="64" fontWeight="800" fill={c} fontFamily="system-ui, sans-serif">
            $
          </text>
        </>
      );
    case "experience":
      return (
        <>
          <circle cx="0" cy="-30" r="130" fill={c} stroke={W} strokeWidth="6" />
          <circle cx="-45" cy="-65" r="14" fill={W} />
          <circle cx="45" cy="-65" r="14" fill={W} />
          <path d="M-65 0 Q0 70 65 0" fill="none" stroke={W} strokeWidth="12" strokeLinecap="round" />
          {[-160, -80, 0, 80, 160].map((x) => (
            <path
              key={x}
              d="M0 -26 L8 -8 L28 -6 L13 7 L17 26 L0 16 L-17 26 L-13 7 L-28 -6 L-8 -8 Z"
              transform={`translate(${x} 160) scale(1.3)`}
              fill={W}
            />
          ))}
        </>
      );
    case "conflict":
      return (
        <>
          <path d="M-230 -40 H-60 M-110 -90 L-60 -40 L-110 10" fill="none" stroke={c} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M230 40 H60 M110 -10 L60 40 L110 90" fill="none" stroke={W} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="46" fill={W3} stroke={W} strokeWidth="6" />
          <path d="M-20 0 L-5 15 L22 -15" fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-140 120 a40 40 0 0 1 80 0 M60 -120 a40 40 0 0 1 80 0" fill="none" stroke={W2} strokeWidth="6" />
        </>
      );
    case "design":
      return (
        <>
          {[
            [-170, -120, c],
            [-60, -150, "#ff4d6d"],
            [60, -150, "#ffd23f"],
            [170, -120, "#2ee59d"],
          ].map(([x, y, fill]) => (
            <circle key={`${x}`} cx={x as number} cy={y as number} r="46" fill={fill as string} stroke={W} strokeWidth="5" />
          ))}
          <rect x="-200" y="-40" width="400" height="200" rx="22" fill={W3} stroke={W} strokeWidth="5" />
          <rect x="-170" y="-10" width="150" height="140" rx="12" fill={c} opacity="0.85" />
          <path d="M10 10 H170 M10 50 H140 M10 90 H160" stroke={W} strokeWidth="10" strokeLinecap="round" />
          <path d="M150 190 L230 110 L262 142 L182 222 Z" fill={W} />
          <path d="M150 190 L140 232 L182 222 Z" fill={c} />
        </>
      );
    case "office":
      return (
        <>
          <rect x="-210" y="-170" width="420" height="320" rx="18" fill={W3} stroke={W} strokeWidth="6" />
          <rect x="-210" y="-170" width="420" height="56" rx="18" fill={c} />
          {[-90, -20, 50].map((y) =>
            [-150, -40, 70].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="96" height="52" rx="6" fill="rgba(255,255,255,0.22)" />),
          )}
          <rect x="70" y="50" width="96" height="52" rx="6" fill={W} />
          <text x="-180" y="-128" fontSize="34" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
            =SUM( )
          </text>
        </>
      );
    case "property":
      return (
        <>
          <path d="M-200 0 L-60 -130 L80 0" fill="none" stroke={W} strokeWidth="12" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="-170" y="0" width="220" height="170" fill={W3} stroke={W} strokeWidth="6" />
          <rect x="-90" y="70" width="60" height="100" rx="6" fill={c} />
          <rect x="-150" y="30" width="44" height="40" rx="4" fill="rgba(255,255,255,0.35)" />
          <rect x="-14" y="30" width="44" height="40" rx="4" fill="rgba(255,255,255,0.35)" />
          <path d="M120 -150 V40" stroke={W} strokeWidth="10" strokeLinecap="round" />
          <rect x="120" y="-140" width="130" height="80" rx="10" fill={c} stroke={W} strokeWidth="5" />
          <text x="140" y="-90" fontSize="30" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">SOLD</text>
          <circle cx="170" cy="120" r="44" fill={W3} stroke={W} strokeWidth="6" />
          <path d="M150 120 L165 136 L192 104" fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "presentation":
      return (
        <>
          <rect x="-220" y="-170" width="300" height="200" rx="14" fill={W3} stroke={W} strokeWidth="6" />
          <path d="M-70 30 V110 M-130 110 L-70 30 L-10 110" fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" />
          <rect x="-190" y="-80" width="44" height="90" fill={c} />
          <rect x="-130" y="-120" width="44" height="130" fill="#ffd23f" />
          <rect x="-70" y="-60" width="44" height="70" fill="#2ee59d" />
          <path d="M-190 -140 H20" stroke={W} strokeWidth="10" strokeLinecap="round" />
          <circle cx="170" cy="-60" r="44" fill={W} />
          <path d="M100 120 a70 90 0 0 1 140 0 Z" fill={c} stroke={W} strokeWidth="6" />
          <path d="M120 20 L40 -60" stroke={W} strokeWidth="8" strokeLinecap="round" />
          <path d="M215 -110 q30 30 0 60 M240 -130 q50 50 0 100" fill="none" stroke={W2} strokeWidth="6" strokeLinecap="round" />
        </>
      );
    case "calm":
      return (
        <>
          {[170, 125, 80].map((r, i) => (
            <circle key={r} cx="0" cy="-10" r={r} fill="none" stroke={i === 2 ? c : W2} strokeWidth={i === 2 ? 10 : 6} opacity={1 - i * 0.15} />
          ))}
          <circle cx="0" cy="-10" r="44" fill={W} />
          <path d="M-230 150 q40 -30 80 0 t80 0 t80 0 t80 0 t80 0" fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" />
          <path d="M-230 195 q40 -30 80 0 t80 0 t80 0 t80 0 t80 0" fill="none" stroke={c} strokeWidth="8" strokeLinecap="round" />
          <path d="M-20 -20 q6 -6 12 0 M8 -20 q6 -6 12 0 M-16 2 q16 14 32 0" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
        </>
      );
    case "attire":
      return (
        <>
          <path d="M-150 -150 L-60 -180 Q0 -150 60 -180 L150 -150 L210 -40 L140 -10 L120 -50 V180 H-120 V-50 L-140 -10 L-210 -40 Z" fill={W3} stroke={W} strokeWidth="6" strokeLinejoin="round" />
          <path d="M-60 -180 L0 -90 L60 -180" fill="none" stroke={W} strokeWidth="6" strokeLinejoin="round" />
          <path d="M0 -90 L-22 -60 L0 80 L22 -60 Z" fill={c} stroke={W} strokeWidth="4" strokeLinejoin="round" />
          <path d="M-14 -100 H14 L0 -84 Z" fill={c} />
          {[-10, 40, 90, 140].map((y) => (
            <circle key={y} cx="-60" cy={y} r="7" fill={W} />
          ))}
          <path d="M150 120 l18 -36 l18 36 l-36 -22 h36 Z" fill="#ffd23f" />
        </>
      );
    case "internship":
      return (
        <>
          <rect x="-190" y="-70" width="300" height="210" rx="22" fill={c} stroke={W} strokeWidth="6" />
          <path d="M-90 -70 V-110 a20 20 0 0 1 20 -20 H-10 a20 20 0 0 1 20 20 V-70" fill="none" stroke={W} strokeWidth="10" />
          <path d="M-190 10 H110" stroke={W} strokeWidth="6" />
          <rect x="-58" y="-6" width="36" height="32" rx="6" fill={W} />
          <path d="M150 -150 L180 -88 L248 -80 L198 -34 L211 34 L150 0 L89 34 L102 -34 L52 -80 L120 -88 Z" fill="#fde047" stroke={W} strokeWidth="4" strokeLinejoin="round" />
          <path d="M120 120 h120 M120 160 h90" stroke={W2} strokeWidth="10" strokeLinecap="round" />
        </>
      );
    case "interview":
      return (
        <>
          <circle cx="-120" cy="-70" r="46" fill={W} />
          <path d="M-200 120 a80 90 0 0 1 160 0 Z" fill={c} stroke={W} strokeWidth="6" />
          <circle cx="120" cy="-70" r="46" fill={W2} />
          <path d="M40 120 a80 90 0 0 1 160 0 Z" fill={W3} stroke={W} strokeWidth="6" />
          <path d="M-60 -170 h120 a22 22 0 0 1 22 22 v40 a22 22 0 0 1 -22 22 h-70 l-30 26 v-26 h-20 a22 22 0 0 1 -22 -22 v-40 a22 22 0 0 1 22 -22 Z" fill="#fde047" />
          <path d="M-36 -136 h72 M-36 -114 h50" stroke="#0b1b3f" strokeWidth="8" strokeLinecap="round" />
          <rect x="-230" y="150" width="460" height="16" rx="8" fill={W2} />
        </>
      );
    case "exam":
      return (
        <>
          <rect x="-170" y="-180" width="260" height="340" rx="18" fill={W} stroke={W} strokeWidth="4" />
          <path d="M-130 -120 h170 M-130 -80 h140 M-130 -40 h170 M-130 0 h110" stroke="rgba(11,27,63,0.25)" strokeWidth="10" strokeLinecap="round" />
          <circle cx="40" cy="90" r="58" fill="none" stroke="#e11d48" strokeWidth="8" />
          <text x="2" y="112" fontSize="58" fontWeight="900" fill="#e11d48" fontFamily="system-ui, sans-serif">A+</text>
          <path d="M140 160 L230 -40 L262 -26 L172 174 Z" fill="#fde047" stroke={W} strokeWidth="4" />
          <path d="M140 160 L136 196 L172 174 Z" fill={c} />
        </>
      );
    case "balance":
      return (
        <>
          <path d="M0 -170 V150 M-90 160 h180" stroke={W} strokeWidth="12" strokeLinecap="round" />
          <path d="M-190 -110 H190" stroke={W} strokeWidth="10" strokeLinecap="round" />
          <circle cx="0" cy="-170" r="16" fill="#fde047" />
          <path d="M-190 -110 L-240 10 H-140 Z M190 -110 L140 10 H240 Z" fill="none" stroke={W2} strokeWidth="4" />
          <path d="M-250 10 a60 30 0 0 0 120 0 Z" fill={c} stroke={W} strokeWidth="5" />
          <path d="M130 10 a60 30 0 0 0 120 0 Z" fill={c} stroke={W} strokeWidth="5" />
          <rect x="-222" y="-38" width="64" height="44" rx="6" fill={W} />
          <path d="M-212 -26 h44 M-212 -12 h34" stroke={c} strokeWidth="5" />
          <circle cx="190" cy="-18" r="26" fill="#fde047" />
          <path d="M190 -32 v14 l10 8" stroke="#0b1b3f" strokeWidth="5" strokeLinecap="round" fill="none" />
        </>
      );
    case "orgDashboard":
      return (
        <>
          <rect x="-230" y="-180" width="460" height="330" rx="20" fill={W3} stroke={W} strokeWidth="6" />
          <rect x="-230" y="-180" width="460" height="46" rx="20" fill={c} />
          <circle cx="-200" cy="-157" r="7" fill={W} />
          <circle cx="-178" cy="-157" r="7" fill={W2} />
          {[-110, -60, -10].map((y, i) => (
            <g key={y}>
              <circle cx="-190" cy={y} r="14" fill={W} />
              <rect x="-166" y={y - 8} width="120" height="16" rx="8" fill="rgba(255,255,255,0.22)" />
              <rect x="-166" y={y - 8} width={[100, 70, 40][i]} height="16" rx="8" fill="#5eead4" />
            </g>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={30 + i * 44} y={110 - [60, 100, 80, 140][i]} width="30" height={[60, 100, 80, 140][i]} rx="5" fill={i === 3 ? "#fde047" : W} />
          ))}
          <path d="M20 112 H220" stroke={W2} strokeWidth="4" />
          <circle cx="-120" cy="90" r="40" fill="none" stroke={W2} strokeWidth="14" />
          <path d="M-120 50 a40 40 0 0 1 38 52" fill="none" stroke="#5eead4" strokeWidth="14" />
        </>
      );
    case "individual":
      return (
        <>
          <rect x="-220" y="-150" width="330" height="230" rx="16" fill={W} />
          <rect x="-200" y="-130" width="290" height="190" rx="10" fill="none" stroke={c} strokeWidth="4" />
          <path d="M-150 -80 h190 M-130 -40 h150 M-150 0 h190" stroke="rgba(11,27,63,0.3)" strokeWidth="10" strokeLinecap="round" />
          <circle cx="60" cy="40" r="30" fill="#fde047" />
          <path d="M45 66 l-10 50 l25 -14 l25 14 l-10 -50" fill="#f59e0b" />
          <path d="M140 -120 l14 28 l31 4 l-23 21 l6 31 l-28 -15 l-28 15 l6 -31 l-23 -21 l31 -4 Z" fill="#fde047" stroke={W} strokeWidth="4" strokeLinejoin="round" />
          <path d="M150 40 l30 -50 l30 30 l40 -70" fill="none" stroke="#5eead4" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "trainer":
      return (
        <>
          <rect x="-230" y="-170" width="300" height="200" rx="14" fill={W3} stroke={W} strokeWidth="6" />
          <circle cx="-150" cy="-90" r="34" fill={W} />
          <path d="M-200 0 a50 55 0 0 1 100 0 Z" fill={c} stroke={W} strokeWidth="4" />
          <path d="M-70 -120 h110 M-70 -80 h90 M-70 -40 h110" stroke={W2} strokeWidth="10" strokeLinecap="round" />
          <rect x="110" y="-170" width="140" height="180" rx="14" fill={W} />
          <circle cx="180" cy="-115" r="28" fill={c} />
          <path d="M140 -60 h80 M140 -30 h60" stroke="rgba(11,27,63,0.35)" strokeWidth="9" strokeLinecap="round" />
          <circle cx="215" cy="-160" r="18" fill="#22c55e" />
          <path d="M206 -160 l6 6 l12 -12" stroke={W} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M-60 120 a30 30 0 0 1 60 0 M10 120 a30 30 0 0 1 60 0" fill="#fde047" />
          <path d="M-35 92 l35 -20 l35 20" stroke={W} strokeWidth="8" fill="none" strokeLinecap="round" />
        </>
      );
    case "students":
      return (
        <>
          <path d="M-200 -60 L0 -150 L200 -60 L0 30 Z" fill={c} stroke={W} strokeWidth="6" strokeLinejoin="round" />
          <path d="M-120 -20 V70 a120 50 0 0 0 240 0 V-20" fill={W3} stroke={W} strokeWidth="6" />
          <path d="M200 -60 V60" stroke="#fde047" strokeWidth="8" />
          <circle cx="200" cy="70" r="14" fill="#fde047" />
          <rect x="-250" y="110" width="150" height="40" rx="6" fill={W} />
          <rect x="-240" y="70" width="130" height="40" rx="6" fill="#5eead4" />
          <rect x="-250" y="30" width="150" height="40" rx="6" fill={W2} />
          <path d="M150 150 L240 -20 L268 -6 L178 164 Z" fill="#fde047" stroke={W} strokeWidth="4" />
        </>
      );
    case "privacy":
      return (
        <>
          <path d="M-130 -190 H60 L130 -120 V170 H-130 Z" fill={W3} stroke={W} strokeWidth="6" strokeLinejoin="round" />
          <path d="M60 -190 V-120 H130" fill="none" stroke={W} strokeWidth="6" />
          <path d="M-90 -120 H20 M-90 -80 H80 M-90 -40 H60" stroke={W2} strokeWidth="8" strokeLinecap="round" />
          <path d="M40 40 V10 a50 50 0 0 1 100 0 V40" fill="none" stroke={W} strokeWidth="14" />
          <rect x="10" y="40" width="160" height="120" rx="20" fill={c} stroke={W} strokeWidth="6" />
          <circle cx="90" cy="95" r="16" fill={W} />
        </>
      );
  }
}

type Layout = "board" | "desk" | "service";
const LAYOUT: Record<Motif, Layout> = {
  leadership: "board",
  executive: "board",
  communication: "board",
  conflict: "board",
  people: "board",
  talent: "board",
  equality: "board",
  governance: "board",
  law: "board",
  workplace: "board",
  green: "board",
  ai: "desk",
  database: "desk",
  infrastructure: "desk",
  cyber: "desk",
  aml: "desk",
  privacy: "desk",
  design: "board",
  property: "service",
  presentation: "board",
  calm: "board",
  attire: "board",
  internship: "desk",
  interview: "board",
  exam: "desk",
  balance: "board",
  orgDashboard: "board",
  individual: "desk",
  trainer: "board",
  students: "desk",
  office: "desk",
  fx: "desk",
  procurement: "desk",
  consumer: "service",
  experience: "service",
};

/** The illustrated scene: people at work with the topic on a board, screen or speech bubble. */
function scene(m: Motif, c: string, slug: string, country: string | null): ReactNode {
  const seed = seedOf(slug);
  const look = (n: number) => lookFor(seed, n);
  const topic = art(m, c);
  const floor = <rect x="0" y="520" width="1200" height="110" fill="#000" opacity="0.32" />;
  const layout = LAYOUT[m];
  if (layout === "board")
    return (
      <>
        <Skyline y={520} country={country} seed={seed} color="#ffffff" />
        {floor}
        <Board x={560} y={60} w={520} h={340} accent={c}>
          {topic}
        </Board>
        <CheckBadge x={1086} y={66} accent={c} />
        <Plant x={1150} y={560} />
        <Standing x={430} y={575} scale={0.95} look={look(1)} pose="point" />
        <Audience x={110} y={650} look={look(2)} scale={0.95} />
        <Audience x={260} y={665} look={look(3)} scale={1.02} />
        <Audience x={760} y={660} look={look(4)} scale={0.95} />
        <Audience x={905} y={672} look={look(5)} scale={1} />
      </>
    );
  if (layout === "desk")
    return (
      <>
        <Skyline y={470} country={country} seed={seed} color="#ffffff" />
        <Screen x={560} y={50} w={540} h={330} accent={c}>
          {topic}
        </Screen>
        {!country && <ChartCard x={60} y={70} accent={c} />}
        <CheckBadge x={1102} y={58} accent={c} />
        <Seated x={380} y={455} look={look(1)} />
        <rect x="200" y="450" width="1000" height="26" rx="6" fill="#e6e8ef" />
        <rect x="200" y="476" width="1000" height="160" fill="#000" opacity="0.35" />
        <rect x="292" y="350" width="176" height="104" rx="10" fill="#d4d7e0" />
        <circle cx="380" cy="402" r="11" fill={c} />
        <rect x="270" y="448" width="220" height="10" rx="5" fill="#b9bdc8" />
        <rect x="520" y="405" width="70" height="46" rx="8" fill="#fff" opacity="0.9" />
        <path d="M590 418 a14 14 0 0 1 0 22" fill="none" stroke="#fff" strokeWidth="7" opacity="0.9" />
        <Plant x={1140} y={450} />
      </>
    );
  return (
    <>
      <Skyline y={470} country={country} seed={seed} color="#ffffff" />
      {floor}
      <Seated x={850} y={420} look={look(1)} typing={false} />
      <rect x="560" y="410" width="600" height="230" rx="18" fill="#eef0f5" opacity="0.94" />
      <rect x="560" y="410" width="600" height="18" rx="9" fill={c} />
      <Standing x={360} y={600} scale={0.95} look={look(2)} pose="wave" />
      <Bubble x={470} y={60} w={300} h={210}>
        <g transform="translate(150 105) scale(0.42)">
          <rect x="-330" y="-240" width="660" height="480" rx="40" fill={c} />
          {topic}
        </g>
      </Bubble>
      <CheckBadge x={1100} y={90} accent={c} />
      <ChartCard x={960} y={180} accent={c} />
    </>
  );
}

/** Shades a hex colour towards black (0..1). */
function darken(hex: string, amount: number) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const f = (v: number) => Math.round(v * (1 - amount));
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

/** The full cover drawing as an SVG element (rendered to a standalone .svg file by the cover-art route). */
export function CoverSvg({ slug, color, country }: { slug: string; color: string; country: string | null }) {
  const id = "cv";
  const motif = motifFor(slug);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={darken(color, 0.15)} />
          <stop offset="0.55" stopColor={darken(color, 0.62)} />
          <stop offset="1" stopColor="#07070c" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.7" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}-dots`} width="34" height="34" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="2" fill="#fff" opacity="0.12" />
        </pattern>
      </defs>
      <rect width="1200" height="630" fill={`url(#${id}-bg)`} />
      <rect width="1200" height="630" fill={`url(#${id}-dots)`} />
      <circle cx="820" cy="240" r="360" fill={`url(#${id}-glow)`} />
      {scene(motif, color, slug, country)}
    </svg>
  );
}
