/** How each kind of certificate is named on screen (learner, admin and public verification pages). */
export type CertKind = "verified" | "completion" | "course" | "challenge";

export const CERT_KINDS: Record<CertKind, { icon: string; label: string; short: string; scoreLabel: string; linkedin: string; verifyLine: string }> = {
  verified: {
    icon: "🏆",
    label: "Verified certificate · final exam",
    short: "Verified (exam)",
    scoreLabel: "Final exam score",
    linkedin: "",
    verifyLine: "has earned the Learning Impact professional certification",
  },
  course: {
    icon: "🎓",
    label: "Certificate of Completion · all stages",
    short: "Completion (all stages)",
    scoreLabel: "Stage tests average",
    linkedin: " (Certificate of Completion)",
    verifyLine: "has completed every stage of the Learning Impact course",
  },
  completion: {
    icon: "🎓",
    label: "Certificate of Completion · Basic level",
    short: "Completion (Basic)",
    scoreLabel: "Basic stage tests",
    linkedin: " (Basic, Certificate of Completion)",
    verifyLine: "has completed the Basic level of the Learning Impact course",
  },
  challenge: {
    icon: "🏅",
    label: "Certificate of Completion · 30 days",
    short: "Completion (30-day challenge)",
    scoreLabel: "Daily check questions",
    linkedin: " (Certificate of Completion)",
    verifyLine: "has completed all 30 days of the Learning Impact",
  },
};

/** Certificates that are not tied to a course file (the 30-Day Learning Challenge). */
const PROGRAMS: Record<string, { title: string; color: string; badge: string; stages: number }> = {
  "30-day-challenge": { title: "30-Day Learning Challenge", color: "#0d9488", badge: "30-Day Finisher", stages: 30 },
};
export const certProgram = (slug: string) => PROGRAMS[slug] ?? null;

export const certKind = (k: string | null | undefined) => CERT_KINDS[(k as CertKind) in CERT_KINDS ? (k as CertKind) : "verified"];
