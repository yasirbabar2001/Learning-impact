# Writing a free Students course

Students courses are 100% free: every stage, the final exam, the Certificate of Completion (all stages) and the
verified certificate. They sit in a separate "Students" section of the site.

## Format

- One file: `content/courses/<slug>.json`, in exactly the format of the existing courses (read
  `content/courses/presentation-skills.json` as the model and `src/lib/courses/schema.ts` for every field and limit).
  Check it with `pnpm -s content:check content/courses/<slug>.json` until it passes with no problems.
- Top level, besides the usual fields: `"allFree": true`, `"section": "students"`, and the usual `"audience"` list (who the course is for, 3 to 6 strings), `"level": "Foundation"`,
  `"category": "Professional Skills"`, `"hours"` 5 to 6, and `"takeaways"`: exactly 5 items, 2 to 6 words each, at
  most 38 characters, no full stop, concrete things the student will be able to do. Do NOT add `freeStages` or
  `defaultPricePkr`.
- **Five sessions** (`s1` to `s5`), from first steps to confident use. Each session: 14 to 18 cards and 10 quiz
  questions, meeting every rule `content:check` enforces (story opener, keypoints, 2+ diagrams, scenario, explainer,
  2+ checks, 2+ different interactive cards, etc.).
- Exam: `questionsPerAttempt` 30, `passMark` 75, `minutes` 45, a bank of 40 to 44 questions covering all five stages,
  mostly difficulty 3+, answers spread over A–D, the correct option not usually the longest (keep it under 45%).
- `quest`: a friendly story set in Pakistan (Lahore, Karachi, Islamabad, Faisalabad, Peshawar, Multan…) with a cast of
  3 to 5 named characters: school, college or university students (intermediate, BS, BBA, engineering, medical…),
  a parent or sibling, and a mentor (a teacher, senior or HR professional).

## Audience and tone

Matric, intermediate (FSc, FA, ICS, I.Com, A-levels) and university students in Pakistan. Warm, encouraging, simple
English (short sentences, everyday words), practical steps they can try today, local examples (university timetables,
board and semester exams, hostels, family expectations, load-shedding, commuting, part-time work), no jargon without a
plain explanation.

## Accuracy and care

- Teach skills and habits, not fast-changing details. Do not state university, HEC, board or company rules, dates,
  stipends, salaries, statistics or rankings as facts; say "check your university's / company's current rules".
- No invented research, studies, quotes or statistics. Study techniques may be described in plain terms (spaced
  practice, active recall, past papers, the Pomodoro technique) without claiming numbers.
- Wellbeing: sleep, breaks, food and exercise are fine as general habits. Add a short, kind note that ongoing stress,
  anxiety or low mood deserves help from a parent, teacher, counsellor or doctor; no medical claims.
- Honesty and safety: never encourage cheating, fake documents or fake experience; warn about internship scams
  (paying to get an internship, unpaid "fees", sharing personal documents with unknown people).
- Real companies only in general terms (do not name real companies as good or bad); fictional examples otherwise.
- Original wording only; no copying from any website or book. No Islamic finance content.

Do not edit any other file in the repository.
