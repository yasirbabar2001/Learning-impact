/** The free Career Assessment: questions shared by the form (browser) and the scoring (server). */

export const STAGES = [
  { id: "school", label: "School or college student" },
  { id: "university", label: "University student" },
  { id: "graduate", label: "Recent graduate or looking for my first job" },
  { id: "early", label: "Working, in my first few years" },
  { id: "experienced", label: "Experienced professional or manager" },
  { id: "independent", label: "Freelancer or running my own business" },
] as const;

export const GOALS = [
  { id: "first-job", label: "Get an internship or my first job" },
  { id: "grades", label: "Do better in my studies and exams" },
  { id: "grow", label: "Grow in my current role" },
  { id: "switch", label: "Move into a new field" },
  { id: "earn-online", label: "Earn online as a freelancer" },
  { id: "lead", label: "Lead a team well" },
] as const;

export const INTERESTS = [
  { id: "communication", label: "Speaking, writing and presenting", icon: "🗣️" },
  { id: "creative", label: "Design and creativity", icon: "🎨" },
  { id: "digital", label: "Computers and office tools", icon: "💻" },
  { id: "ai", label: "AI and new technology", icon: "🤖" },
  { id: "sales", label: "Sales and customers", icon: "🤝" },
  { id: "leadership", label: "Leading and managing people", icon: "🧭" },
  { id: "banking", label: "Banking, finance and compliance", icon: "🏦" },
  { id: "people", label: "HR and people", icon: "👥" },
  { id: "study", label: "Study skills and exams", icon: "📚" },
] as const;

/** Self-rated confidence, 1 (not yet) to 4 (very confident). Low confidence points to a skill worth building. */
export const SKILLS = [
  { id: "speaking", label: "Speaking in front of a group", area: "communication" },
  { id: "writing", label: "Writing a professional e-mail or CV", area: "career" },
  { id: "office", label: "Using Word, Excel and PowerPoint", area: "digital" },
  { id: "ai", label: "Using AI tools for study or work", area: "ai" },
  { id: "pressure", label: "Staying calm under pressure", area: "composure" },
] as const;
export const CONFIDENCE = ["Not yet", "A little", "Fairly", "Very"] as const;

export const TIME = [
  { id: "light", label: "Less than 1 hour a week" },
  { id: "steady", label: "1 to 3 hours a week" },
  { id: "intense", label: "More than 3 hours a week" },
] as const;

export type CareerAnswers = {
  stage: string;
  goal: string;
  interests: string[];
  skills: Record<string, number>;
  time: string;
};

/** Focus areas the assessment can recommend, with the courses that teach them (free first). */
export const AREAS: Record<string, { title: string; why: string; courses: string[] }> = {
  communication: { title: "Communication & presenting", why: "Clear speaking and writing help in every interview, class and meeting.", courses: ["presentation-skills", "workplace-english", "communication-skills"] },
  career: { title: "Career readiness", why: "A strong CV, interview answers and professional presence open the first doors.", courses: ["internship-ready", "interview-expert", "professional-attire"] },
  study: { title: "Study skills", why: "Smarter study methods and a balanced routine raise results without longer hours.", courses: ["exam-topper", "successful-student"] },
  digital: { title: "Digital & office skills", why: "Confident use of everyday office tools is expected in almost every job.", courses: ["office-essentials", "database-management"] },
  ai: { title: "AI at work", why: "Knowing how to use AI tools well, and safely, saves time on everyday tasks.", courses: ["ai-tools-everyday-work", "agentic-ai"] },
  creative: { title: "Design & creativity", why: "Good design skills are useful for social media, marketing and freelance work.", courses: ["canva-design", "graphic-design-basics"] },
  freelance: { title: "Freelancing", why: "Packaging a skill into services and finding first clients is a skill in itself.", courses: ["freelancing-starter", "canva-design"] },
  sales: { title: "Sales & customers", why: "Understanding customers and how to sell builds value in any business.", courses: ["real-estate-selling", "customer-experience"] },
  leadership: { title: "Leadership", why: "Leading people means handling conflict, decisions and change with confidence.", courses: ["conflict-management", "advanced-leadership", "cxo-leadership-styles"] },
  composure: { title: "Composure & wellbeing", why: "Staying calm under pressure helps you think clearly when it matters.", courses: ["composure-at-work", "successful-student"] },
  banking: { title: "Banking & compliance", why: "Compliance knowledge is valued across banks and financial institutions.", courses: ["aml-cft", "green-banking"] },
  people: { title: "HR & people", why: "People skills and HR know-how support careers in HR and team leadership.", courses: ["hr-operations", "talent-management", "gender-sensitization"] },
};
