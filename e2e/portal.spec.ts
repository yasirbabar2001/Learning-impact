import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/** Waits for the newest e-mail to an address (written by scripts/smtp-sink.mjs) and returns its 6-digit code. */
async function codeFor(email: string, after = 0): Promise<string> {
  const file = path.join(process.cwd(), ".data-e2e-mail", `${email.toLowerCase()}.eml`);
  for (let i = 0; i < 50; i++) {
    try {
      if (statSync(file).mtimeMs > after) {
        const m = readFileSync(file, "utf8").match(/Subject: (\d{6}) is your/);
        if (m) return m[1];
      }
    } catch {
      /* not delivered yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No code e-mailed to ${email}`);
}

/** Mobile number and gender are required at sign-up. */
async function fillMobileAndGender(page: Page, gender = "Female", mobile = "+92 300 1234567") {
  await page.getByLabel(/Mobile number/).fill(mobile);
  await page.locator(".gender-pick__opt", { hasText: new RegExp(`^${gender}$`) }).click();
}

async function typeCode(page: Page, code: string) {
  await page.getByLabel("Digit 1").fill(code); // filling the first box spreads the digits
  await expect(page.getByLabel("Digit 6")).toHaveValue(code[5]);
}

async function adminPage(browser: import("@playwright/test").Browser) {
  // Each admin session comes from its own address so the suite stays under the login rate limit.
  const ip = `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const admin = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } })).newPage();
  await admin.goto("/admin/login");
  await admin.getByLabel("Password").fill("e2e-password");
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin).toHaveURL(/\/admin$/);
  return admin;
}

test("individual verifies their e-mail with a code, buys a certification and starts the quest", async ({ page, browser }) => {
  const email = `learner${Date.now()}@example.com`;
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="customer-experience"])');
  await form.locator("input[name=price]").fill("20000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  await page.goto("/certifications/customer-experience");
  await page.getByRole("link", { name: /Enrol now/ }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: /Create a free account/ }).click();
  await expect(page.getByRole("radio", { name: /Individual/ })).toHaveAttribute("aria-checked", "true");
  await page.getByLabel(/Full name/).fill("Test Learner");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page);
  await page.getByRole("button", { name: /Create my account/ }).click();

  // Unverified accounts cannot reach the portal yet.
  await expect(page).toHaveURL(/\/verify-email/);
  const other = await page.context().newPage();
  await other.goto("/learn");
  await expect(other).toHaveURL(/\/verify-email/);
  await other.close();

  const code = await codeFor(email);
  await typeCode(page, code === "000000" ? "111111" : "000000"); // a wrong code first
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText(/That code is not correct/)).toBeVisible();
  await typeCode(page, code);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/checkout\/customer-experience/);

  await expect(page.getByText("Unlock the next stage only")).toBeVisible(); // pay-as-you-go is offered too
  await page.getByRole("button", { name: /Unlock everything · PKR 20,000/ }).click();
  await expect(page).toHaveURL(/\/orders\/LIC-/);
  const ref = page.url().split("/").pop()!;
  await page.locator("label.choice", { hasText: "Easypaisa" }).click();
  await page.getByLabel(/Transaction ID/).fill("EP-998877");
  await page.getByRole("button", { name: /Submit payment details/ }).click();
  await expect(page.getByText(/Attach a screenshot or PDF/)).toBeVisible();
  await expect(page.getByLabel(/Transaction ID/)).toHaveValue("EP-998877"); // kept after the error
  await page.locator("input[name=proof]").setInputFiles(path.join(__dirname, "fixtures", "receipt.png"));
  await page.getByRole("button", { name: /Submit payment details/ }).click();
  await expect(page.getByText(/We have your payment details/).first()).toBeVisible();

  await admin.goto("/admin/orders");
  const card = admin.locator(".order-admin", { hasText: ref });
  await card.getByRole("button", { name: /Approve/ }).click();
  await expect(admin.locator(".order-admin", { hasText: ref })).toHaveCount(0);

  await page.goto("/learn/customer-experience");
  await expect(page.locator(".qnode__link.is-locked")).toHaveCount(5); // stages 2-5 and the final exam
  expect((await page.request.get("/scorm/customer-experience/s1/index.html")).status()).toBe(403);
  await page.locator(".qnode__link").first().click();
  await page.getByRole("button", { name: /Begin the stage/ }).click();
  await expect(page.locator(".lcard")).toBeVisible();

  // Play through stage 1: checks give instant feedback, completing shows the celebration at once.
  const course = JSON.parse(readFileSync(path.join(process.cwd(), "content/courses/customer-experience.json"), "utf8"));
  const s1 = course.sessions[0];
  for (let i = 0; i < s1.cards.length; i++) {
    await expect(page.locator(".lesson__count")).toHaveText(`${i + 1} / ${s1.cards.length}`);
    if (s1.cards[i].type === "check") {
      await page.locator(".check-opt").nth(s1.cards[i].answer).click();
      await expect(page.locator(".check-fb.is-right")).toBeVisible();
    }
    if (i < s1.cards.length - 1) await page.locator(".lesson__nav .btn--primary").click();
  }
  await page.getByRole("button", { name: "Complete lesson" }).click();
  await expect(page.getByRole("dialog", { name: "Lesson complete!" })).toBeVisible();
  await page.getByRole("button", { name: /Start the stage test/ }).click();
  const quiz = page.frameLocator(".scorm__frame");
  for (const [n, q] of s1.quiz.entries()) {
    await quiz.locator(".opt", { has: quiz.locator("span", { hasText: q.options[q.answer] }) }).first().click();
    await quiz.locator("#next").click();
    if (n === s1.quiz.length - 1) break;
  }
  const cleared = page.getByRole("dialog", { name: /Stage cleared/ });
  await expect(cleared).toBeVisible();
  await cleared.getByRole("link", { name: /Next stage/ }).click(); // enabled once the server has recorded the pass
  await expect(page).toHaveURL(/\/learn\/customer-experience\/s2$/);
  await expect(page.getByRole("button", { name: /Begin the stage/ })).toBeVisible();

  // Logging in with the wrong account type is explained.
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("radio", { name: /Company/ }).click();
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.getByRole("button", { name: /Log in to company account/ }).click();
  await expect(page.getByText(/belongs to an individual account/)).toBeVisible();
});

test("company verifies its e-mail, waits for approval, then manages its team", async ({ page, browser }) => {
  const email = `hr${Date.now()}@company.pk`;
  await page.goto("/register?type=company");
  await expect(page.getByRole("radio", { name: /Company/ })).toHaveAttribute("aria-checked", "true");
  await page.getByLabel(/Registered company name/).fill("Test Bank Limited");
  await page.locator("select[name=industry]").selectOption("Commercial Banking");
  await page.locator("select[name=employees]").selectOption("201–500");
  await page.getByLabel(/^City/).fill("Karachi");
  await page.getByLabel(/Full name/).fill("Hina Raza");
  await page.getByLabel(/^Designation/).fill("Head of L&D");
  await page.getByLabel(/Work e-mail/).fill(email);
  await fillMobileAndGender(page, "Male");
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await page.getByRole("button", { name: /Register my company/ }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();

  await expect(page).toHaveURL(/\/company\/pending/);
  await expect(page.getByRole("heading", { name: /under review/ })).toBeVisible();
  await page.goto("/company");
  await expect(page).toHaveURL(/\/company\/pending/); // no company features before approval

  const admin = await adminPage(browser);
  await admin.goto("/admin/companies");
  const card = admin.locator(".order-admin", { hasText: "Test Bank Limited" });
  await expect(card).toContainText("Hina Raza");
  await card.getByRole("button", { name: "Approve company" }).click();
  await expect(admin.locator(".order-admin", { hasText: "Test Bank Limited" })).toHaveCount(0);

  await page.goto("/company");
  await expect(page.locator(".lmsnav__company")).toHaveText("Test Bank Limited");
  await expect(page.getByRole("heading", { name: "Workforce learning" })).toBeVisible();

  // Password reset by e-mailed code.
  await page.context().clearCookies();
  await page.goto("/forgot-password");
  const before = Date.now();
  await page.locator("input[name=email]").fill(email);
  await page.getByRole("button", { name: /Send me a code/ }).click();
  await expect(page).toHaveURL(/step=code/);
  await typeCode(page, await codeFor(email, before));
  await page.locator("input[name=password]").fill("newpassword456");
  await page.getByRole("button", { name: /Save new password/ }).click();
  await expect(page).toHaveURL(/\/company$/);
});

test("certificate verification rejects unknown codes", async ({ page }) => {
  await page.goto("/verify");
  await page.getByLabel(/Certificate code/).fill("LI-NOPE-NOPE");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "No certificate matches this code." })).toBeVisible();
});

async function signUpIndividual(page: Page, name: string, email: string, from = "/register") {
  await page.goto(from);
  await page.getByLabel(/Full name/).fill(name);
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page);
  await page.getByRole("button", { name: /Create my account/ }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  // New learners land on the home page with a welcome note, then use their dashboard.
  await expect(page).toHaveURL(/\/\?welcome=1$/);
  await expect(page.locator(".welcome-strip")).toContainText("Welcome to Learning Impact");
  await page.goto("/learn");
}

test("a learner's invite link brings a friend and pays both of them XP", async ({ page, browser }) => {
  const stamp = Date.now();
  await signUpIndividual(page, "Ayesha Inviter", `inviter${stamp}@example.com`);
  const link = await page.getByLabel("Your invite link").inputValue();
  expect(link).toMatch(/\/r\/[A-Z0-9]{6}$/);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(new URL(link).pathname);
  await expect(friend).toHaveURL(/\/certifications\?invited=1/);
  await expect(friend.getByText(/Ayesha.*invited you/)).toBeVisible();
  await signUpIndividual(friend, "Bilal Friend", `friend${stamp}@example.com`);
  await expect(friend.locator(".xp-feed")).toContainText("Welcome bonus");

  await page.reload();
  await expect(page.locator(".invite-panel__stats dd").first()).toHaveText("1");
  await expect(page.locator(".xp-feed")).toContainText("Friend joined: Bilal");

  // The weekly league counts this week's XP.
  await page.goto("/learn/leaderboard");
  await expect(page.locator(".league-card")).toContainText(/You are #\d+ of \d+/);

  // Reminder cron is closed without the secret (the test server has none, so it says it is not set up);
  // forged unsubscribe links are refused.
  const cron = await page.request.get("/api/cron/reminders?key=guess");
  expect(cron.status()).toBe(503);
  expect(await cron.text()).not.toContain("streak");
  await friend.goto("/api/unsubscribe?u=x&t=forged");
  await expect(friend.getByText("Link not valid")).toBeVisible();
});

/** Signs up (or, if the account already exists from an earlier run, logs in) as an individual. */
async function individual(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel(/Full name/).fill(name);
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page);
  await page.getByRole("button", { name: /Create my account/ }).click();
  if (await page.getByText(/already exists/).isVisible().catch(() => false)) {
    await page.goto("/login");
    await page.locator("input[name=email]").fill(email);
    await page.locator("input[name=password]").fill("password123");
    await page.getByRole("button", { name: /^Log in/ }).click();
    await expect(page).toHaveURL(/\/learn/);
    return;
  }
  await expect(page).toHaveURL(/\/verify-email/);
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  // New learners land on the home page with a welcome note, then use their dashboard.
  await expect(page).toHaveURL(/\/\?welcome=1$/);
  await expect(page.locator(".welcome-strip")).toContainText("Welcome to Learning Impact");
  await page.goto("/learn");
}

test("one login: the owner logs in as an individual and switches to admin", async ({ page, browser }) => {
  // The header offers Log in and Create account; the ifSPACE window is on the page.
  await page.goto("/");
  await expect(page.locator(".nav").getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(page.locator(".nav").getByRole("link", { name: "Create account" })).toBeVisible();
  await expect(page.locator(".ifspace")).toBeVisible();

  // A normal learner has no admin access: /admin sends them back to their dashboard.
  const learner = `staff${Date.now()}@example.com`;
  const other = await (await browser.newContext()).newPage();
  await individual(other, "Saad Staff", learner);
  await other.goto("/admin");
  await expect(other).toHaveURL(/\/learn$/);

  // info@learningimpact.pk is always an admin: log in as Individual, then switch.
  await individual(page, "Learning Impact", "info@learningimpact.pk");
  await expect(page.locator(".pnav")).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("link", { name: /Switch to Admin/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole("link", { name: /Switch to my learner account/ }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/");
  await page.locator(".nav").getByRole("link", { name: /Admin/ }).click(); // header button on the public site
  await expect(page).toHaveURL(/\/admin$/);

  // The owner gives the learner admin access; they can now switch too. Owners cannot be removed.
  await page.goto(`/admin/learners?q=${encodeURIComponent(learner)}`);
  await page.locator(".order-admin", { hasText: learner }).getByRole("button", { name: "Give admin access" }).click();
  await expect(page.locator(".order-admin", { hasText: learner }).getByRole("button", { name: "Remove admin access" })).toBeVisible();
  await page.goto("/admin/learners?q=info%40learningimpact.pk");
  await expect(page.locator(".order-admin", { hasText: "info@learningimpact.pk" }).getByText("Owner · Admin")).toBeVisible();
  await other.goto("/admin");
  await expect(other).toHaveURL(/\/admin$/);

  // The owner can always log in with the server's admin password (even with the wrong tab chosen).
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("radio", { name: /Company/ }).click();
  await page.locator("input[name=email]").fill("info@learningimpact.pk");
  await page.locator("input[name=password]").fill("e2e-password");
  await page.getByRole("button", { name: /Log in/ }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("link", { name: /Switch to Admin/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

/** Plays a whole stage (cards, then the SCORM stage test with the right answers). */
async function playStage(page: Page, s: { cards: { type: string; answer?: number }[]; quiz: { options: string[]; answer: number }[] }) {
  await page.getByRole("button", { name: /Begin the stage/ }).click();
  for (let i = 0; i < s.cards.length; i++) {
    await expect(page.locator(".lesson__count")).toHaveText(`${i + 1} / ${s.cards.length}`);
    if (s.cards[i].type === "check") {
      await page.locator(".check-opt").nth(s.cards[i].answer!).click();
      await expect(page.locator(".check-fb")).toBeVisible();
    }
    if (i < s.cards.length - 1) await page.locator(".lesson__nav .btn--primary").click();
  }
  await page.getByRole("button", { name: "Complete lesson" }).click();
  await page.getByRole("button", { name: /Start the stage test/ }).click();
  const quiz = page.frameLocator(".scorm__frame");
  for (const q of s.quiz) {
    await quiz.locator(".opt", { has: quiz.locator("span", { hasText: q.options[q.answer] }) }).first().click();
    await quiz.locator("#next").click();
  }
}

test("stage 1 is free for every learner; the rest asks for payment; admins preview everything", async ({ page, browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="conflict-management"])');
  await form.locator("input[name=price]").fill("18000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  // Catalogue and course page say "Start for free".
  await page.goto("/certifications");
  await expect(page.locator(".cert-card", { hasText: "Conflict Management" }).getByText(/Start for free/)).toBeVisible();
  await page.goto("/certifications/conflict-management");
  await page.getByRole("link", { name: /Start for free/ }).click();
  await expect(page).toHaveURL(/\/register\?next=/);

  const email = `trial${Date.now()}@example.com`;
  await page.getByLabel(/Full name/).fill("Tara Trial");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page);
  await page.getByRole("button", { name: /Create my account/ }).click();
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/learn\/conflict-management\/s1$/); // straight into the free stage
  await expect(page.getByText(/Free stage\./)).toBeVisible();

  const course = JSON.parse(readFileSync(path.join(process.cwd(), "content/courses/conflict-management.json"), "utf8"));
  await playStage(page, course.sessions[0]);
  const cleared = page.getByRole("dialog", { name: /Stage cleared/ });
  await expect(cleared).toContainText("Your free stage is done");
  await cleared.getByRole("link", { name: /Unlock the full certification · PKR 18,000/ }).click();
  await expect(page).toHaveURL(/\/checkout\/conflict-management/);

  // Stage 2 is behind the paywall; the map and dashboard explain it.
  await page.goto("/learn/conflict-management/s2");
  await expect(page).toHaveURL(/\/checkout\/conflict-management/);
  await page.goto("/learn/conflict-management");
  await expect(page.getByText("You cleared your free stage!")).toBeVisible();
  await page.goto("/learn");
  await expect(page.locator(".quest-card", { hasText: "Conflict Management" })).toContainText("Free stage");

  // Admin preview: any stage and the exam bank, nothing recorded.
  const owner = await (await browser.newContext()).newPage();
  await owner.goto("/login");
  await owner.locator("input[name=email]").fill("info@learningimpact.pk");
  await owner.locator("input[name=password]").fill("e2e-password");
  await owner.getByRole("button", { name: /^Log in/ }).click();
  await expect(owner).toHaveURL(/\/learn$/);
  await owner.goto("/learn/green-banking/s4"); // not published, stage 4
  await expect(owner.getByText(/Admin preview\./)).toBeVisible();
  await owner.getByRole("button", { name: /Begin the stage/ }).click();
  await expect(owner.locator(".lcard")).toBeVisible();
  // The admin's place is remembered in preview too (without XP).
  for (let i = 0; i < 3; i++) await owner.locator(".lesson__nav .btn--primary").click({ force: true }).catch(() => {});
  const at = await owner.locator(".lesson__count").innerText();
  await owner.waitForTimeout(500);
  await owner.reload();
  await expect(owner.locator(".lesson__count")).toHaveText(at);
  await owner.goto("/learn/green-banking/exam");
  await expect(owner.getByText(/Admin preview of the final exam/)).toBeVisible();
  await expect(owner.locator(".exam-preview .is-answer")).toHaveCount(50);
});

test("each stage offers its presentation as a PDF; the admin dashboard links to every section", async ({ page, browser }) => {
  await page.goto("/login");
  await page.locator("input[name=email]").fill("info@learningimpact.pk");
  await page.locator("input[name=password]").fill("e2e-password");
  await page.getByRole("button", { name: /^Log in/ }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/learn/it-infrastructure/s2"); // admin preview
  const link = page.locator(".slides-link");
  await expect(link).toHaveAttribute("href", "/api/slides/it-infrastructure/s2");
  const pdf = await page.request.get("/api/slides/it-infrastructure/s2");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  // a signed-out visitor cannot download slides
  const anon = await browser.newContext();
  expect((await anon.request.get("http://localhost:3200/api/slides/it-infrastructure/s2")).status()).toBe(404);
  await anon.close();

  await page.goto("/admin");
  await expect(page.locator(".tile")).toHaveCount(16); // includes Training suggestions
  await page.locator(".tile", { hasText: "Companies to approve" }).click();
  await expect(page).toHaveURL(/\/admin\/companies$/);
});

test("a learner who leaves part-way comes back to the same card; a finished free stage stays finished", async ({ page, browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="talent-management"])');
  await form.locator("input[name=price]").fill("15000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  const email = `resume${Date.now()}@example.com`;
  await signUpIndividual(page, "Rita Resume", email);
  const course = JSON.parse(readFileSync(path.join(process.cwd(), "content/courses/talent-management.json"), "utf8"));
  const s1 = course.sessions[0];
  await page.goto("/learn/talent-management/s1");
  await page.getByRole("button", { name: /Begin the stage/ }).click();
  for (let i = 0; i < 6; i++) {
    if (s1.cards[i].type === "check") await page.locator(".check-opt").first().click();
    await page.locator(".lesson__nav .btn--primary").click();
  }
  await expect(page.locator(".lesson__count")).toHaveText(`7 / ${s1.cards.length}`);
  await page.waitForTimeout(500); // the place is saved in the background
  const cookies = await page.context().cookies();
  await page.context().close(); // the learner closes the browser

  // Comes back later in a new window: the stage, the map and the dashboard all pick up where they left off.
  const back = await (await browser.newContext()).newPage();
  await back.context().addCookies(cookies);
  await back.goto("/learn/talent-management");
  await expect(back.locator(".qnode", { hasText: "Stage 1" })).toContainText(`In progress · card 7 of ${s1.cards.length}`);
  await back.goto("/learn");
  await expect(back.locator(".quest-card", { hasText: "Talent" })).toContainText(`card 7 of ${s1.cards.length}`);
  await back.goto("/certifications/talent-management");
  await back.getByRole("link", { name: /Continue my free stage/ }).click();
  await expect(back.getByText("Welcome back!")).toBeVisible();
  await expect(back.locator(".lesson__count")).toHaveText(`7 / ${s1.cards.length}`);

  // Finishes the stage, closes, comes back: stage 1 shows as cleared.
  for (let i = 6; i < s1.cards.length; i++) {
    if (s1.cards[i].type === "check") await back.locator(".check-opt").nth(s1.cards[i].answer).click();
    if (i < s1.cards.length - 1) await back.locator(".lesson__nav .btn--primary").click();
  }
  await back.getByRole("button", { name: "Complete lesson" }).click();
  await back.getByRole("button", { name: /Start the stage test/ }).click();
  const quiz = back.frameLocator(".scorm__frame");
  for (const q of s1.quiz) {
    await quiz.locator(".opt", { has: quiz.locator("span", { hasText: q.options[q.answer] }) }).first().click();
    await quiz.locator("#next").click();
  }
  await expect(back.getByRole("dialog", { name: /Stage cleared/ })).toBeVisible();
  const cookies2 = await back.context().cookies();
  await back.context().close();
  const later = await (await browser.newContext()).newPage();
  await later.context().addCookies(cookies2);
  await later.goto("/learn/talent-management");
  await expect(later.locator(".qnode", { hasText: "Stage 1" })).toContainText("Cleared");
  await expect(later.getByText("You cleared your free stage!")).toBeVisible();
  await later.goto("/learn/talent-management/s1");
  await expect(later.getByRole("heading", { name: "Stage cleared!" })).toBeVisible();
});

test("sign-up requires mobile and gender; Admin › Users lists them and exports Excel; visitors are charted", async ({ page, browser }) => {
  const email = `gender${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel(/Full name/).fill("Gita Gender");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  // the browser itself blocks an empty required field; bypass it to check the server rules too
  await page.locator("form.auth__form").evaluate((f) => f.setAttribute("novalidate", ""));
  await page.getByRole("button", { name: /Create my account/ }).click();
  await expect(page.getByText(/Enter your mobile number/)).toBeVisible();
  await expect(page.getByText("Please choose an option.")).toBeVisible();
  await page.getByLabel(/Mobile number/).fill("+44 7700 900123");
  await page.locator(".gender-pick__opt", { hasText: /^Female$/ }).click();
  await page.locator("input[name=password]").fill("password123");
  await page.getByRole("button", { name: /Create my account/ }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  const admin = await adminPage(browser);
  await admin.goto("/admin/users");
  const row = admin.locator(".users-table tbody tr", { hasText: email });
  await expect(row).toContainText("+44 7700 900123");
  await expect(row).toContainText("Female");
  await admin.locator("select[name=gender]").selectOption("Male");
  await admin.getByRole("button", { name: "Apply" }).click();
  await expect(admin.locator(".users-table tbody tr", { hasText: email })).toHaveCount(0);

  const xls = await admin.request.get(`/admin/users-export?q=${encodeURIComponent(email)}`);
  expect(xls.status()).toBe(200);
  expect(xls.headers()["content-type"]).toContain("spreadsheetml");
  const { unzipSync, strFromU8 } = await import("fflate");
  const sheet = strFromU8(unzipSync(new Uint8Array(await xls.body()))["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain(email);
  expect(sheet).toContain("+44 7700 900123");
  expect((await page.request.get("/admin/users-export")).status()).toBe(401); // not for learners

  // Visits from real browsers are counted (headless test browsers are ignored as bots).
  const ua = { "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36", "content-type": "application/json" };
  expect((await admin.request.post("/api/track", { headers: ua, data: { path: "/certifications" } })).status()).toBe(204);
  await admin.request.post("/api/track", { headers: { ...ua, "user-agent": "Googlebot/2.1" }, data: { path: "/" } });
  await admin.goto("/admin");
  await admin.getByRole("tab", { name: "Today" }).click();
  await expect(admin.locator(".visitors__totals strong").first()).not.toHaveText("0");
  await admin.getByRole("button", { name: "Show as table" }).click();
  await expect(admin.locator(".visitors__table tbody tr")).toHaveCount(24);
});

test("regulatory library: admin reviews a country map, publishes a draft quest, and the public library lists it with its sources", async ({ page, browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/library");
  await expect(admin.getByRole("heading", { name: "Global Banking Regulatory Training" })).toBeVisible();
  // a researched country opens; a planned one is not a link yet
  await admin.locator("a.tile", { hasText: "Pakistan" }).click();
  await expect(admin).toHaveURL(/\/admin\/library\/pk$/);
  await expect(admin.getByRole("heading", { name: "Pakistan", level: 1 })).toBeVisible();
  await expect(admin.locator(".cls--mandatory-explicit").first()).toBeVisible();
  await expect(admin.locator(".lib__ok").first()).toBeAttached();
  // the draft quest is not public yet
  const anon = await (await browser.newContext()).newPage();
  await anon.goto("/regulatory");
  await expect(anon.locator(".reg-quest")).toHaveCount(0);
  // publish it
  const form = admin.locator("form.admin-inline", { has: admin.locator("input[value=pk-sbp-aml-cft-cpf]") });
  await form.locator("input[name=price]").fill("15000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(admin.locator(".badge", { hasText: "Live" }).first()).toBeVisible();
  // the public library and sales page show it with its regulatory basis
  await anon.goto("/regulatory");
  await anon.locator(".reg-quest", { hasText: "Pakistan | AML/CFT/CPF Regulatory Compliance" }).click();
  await expect(anon).toHaveURL(/\/certifications\/pk-sbp-aml-cft-cpf$/);
  await expect(anon.locator(".reg-basis")).toContainText("Mandatory – Explicit");
  await expect(anon.locator(".reg-basis a").first()).toHaveAttribute("href", /^https:\/\//);
  // the certifications page features the library with country flags and lists the quest as a certification
  await page.goto("/certifications");
  await expect(page.locator(".reg-feature")).toBeVisible();
  await expect(page.locator(".reg-flag", { hasText: "Pakistan" }).locator(".flag svg")).toBeVisible();
  await page.getByRole("tab", { name: "Banking Regulation" }).click();
  await expect(page.locator(".cert-card", { hasText: "AML/CFT/CPF Regulatory Compliance" })).toBeVisible();
  await page.locator(".reg-flag", { hasText: "Pakistan" }).click();
  await expect(page).toHaveURL(/\/regulatory#pk$/);
});

test("after the free stage a learner can unlock the whole quest or pay stage by stage; paid stages are deducted", async ({ browser }) => {
  const admin = await adminPage(browser);
  // A separate address keeps this sign-up under the per-network registration limit.
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.1.1" } })).newPage();
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="hr-operations"])');
  await form.locator("input[name=price]").fill("8000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  const email = `stagewise${Date.now()}@example.com`;
  await page.goto("/register?next=/checkout/hr-operations");
  await page.getByLabel(/Full name/).fill("Stage Buyer");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page, "Male");
  await page.getByRole("button", { name: /Create my account/ }).click();
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/checkout\/hr-operations/);

  // 5 stages for PKR 8,000: stage 1 free, then PKR 2,000 per stage, or PKR 8,000 for everything.
  await expect(page.locator(".unlock-choice__price").first()).toHaveText("PKR 8,000");
  await expect(page.locator(".unlock-choice__price").nth(1)).toHaveText("PKR 2,000");
  await page.getByRole("button", { name: /Unlock stage 2 · PKR 2,000/ }).click();
  await expect(page).toHaveURL(/\/orders\/LIC-/);
  const ref = page.url().split("/").pop()!;
  await expect(page.locator(".checkout__summary")).toContainText("Single stage · Stage 2");
  await page.locator("label.choice", { hasText: "JazzCash" }).click();
  await page.getByLabel(/Transaction ID/).fill("JC-2000");
  await page.locator("input[name=proof]").setInputFiles(path.join(__dirname, "fixtures", "receipt.png"));
  await page.getByRole("button", { name: /Submit payment details/ }).click();
  await expect(page.getByText(/We have your payment details/).first()).toBeVisible();

  await admin.goto("/admin/orders");
  const card = admin.locator(".order-admin", { hasText: ref });
  await expect(card).toContainText("Stage 2");
  await card.getByRole("button", { name: /Approve/ }).click();
  await expect(admin.locator(".order-admin", { hasText: ref })).toHaveCount(0);

  // Stage 2 is no longer behind the paywall (it opens once stage 1 is cleared); stage 3 is offered next.
  await page.goto("/learn/hr-operations");
  await expect(page.locator(".unlock-banner")).toContainText("PKR 6,000");
  await expect(page.locator(".unlock-banner")).toContainText("stage 3");
  await expect(page.locator(".qnode__note").nth(1)).toContainText("Clear the previous stage to unlock");
  await expect(page.locator(".qnode__note").nth(2)).toContainText("Unlock this stage for PKR 2,000");

  // The whole quest now costs the remaining PKR 6,000.
  await page.goto("/checkout/hr-operations");
  await expect(page.locator(".unlock-choice__price").first()).toHaveText("PKR 6,000");
  await expect(page.getByText(/You already paid PKR 2,000/)).toBeVisible();
  await page.getByRole("button", { name: /Unlock everything · PKR 6,000/ }).click();
  await expect(page).toHaveURL(/\/orders\/LIC-/);
  await expect(page.locator(".checkout__summary")).toContainText("PKR 6,000");
});

test("learners outside Pakistan see prices in US dollars and get international payment options", async ({ browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="hr-operations"])');
  await form.locator("input[name=price]").fill("8000");
  await form.locator("input[name=price_usd]").fill("40");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  // A visitor in Pakistan (by time zone) sees rupees; elsewhere, dollars.
  const pk = await (await browser.newContext({ timezoneId: "Asia/Karachi" })).newPage();
  await pk.goto("/certifications/hr-operations");
  await expect(pk.getByText(/PKR 8,000/).first()).toBeVisible();

  const page = await (await browser.newContext({ timezoneId: "Europe/London", extraHTTPHeaders: { "x-forwarded-for": "10.8.2.2" } })).newPage();
  const email = `usd${Date.now()}@example.com`;
  await page.goto("/register?next=/checkout/hr-operations");
  await page.getByLabel(/Full name/).fill("Dollar Buyer");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page, "Male", "+44 7700 900123");
  await page.getByRole("button", { name: /Create my account/ }).click();
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/checkout\/hr-operations/);

  // 5 stages for $40: $40 for everything or $10 per stage.
  await expect(page.locator(".unlock-choice__price").first()).toHaveText("$40");
  await expect(page.locator(".unlock-choice__price").nth(1)).toHaveText("$10");
  await page.getByRole("button", { name: /Unlock stage 2 · \$10/ }).click();
  await expect(page).toHaveURL(/\/orders\/LIC-/);
  await expect(page.locator(".checkout__summary")).toContainText("$10");
  await expect(page.locator("label.choice", { hasText: "International bank transfer" })).toBeVisible();
  await expect(page.locator("label.choice", { hasText: "JazzCash" })).toHaveCount(0);
});

test("an admin marks a learner as Learning Impact Team: free certifications and a read-only dashboard", async ({ browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="hr-operations"])');
  await form.locator("input[name=price]").fill("8000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.3.3" } })).newPage();
  const email = `team${Date.now()}@example.com`;
  await signUpIndividual(page, "Team Member", email);
  // Not on the team yet: no dashboard, and checkout asks for payment.
  await page.goto("/team");
  await expect(page).toHaveURL(/\/learn$/);

  await admin.goto(`/admin/learners?q=${encodeURIComponent(email)}`);
  await admin.getByRole("button", { name: /Mark as Learning Impact Team/ }).click();
  await expect(admin.locator(".tag--team")).toBeVisible();

  // Free access: the sales page offers a free start, and checkout sends them straight into the quest, fully enrolled.
  await page.goto("/certifications/hr-operations");
  await expect(page.getByRole("link", { name: /free for the Learning Impact Team/ })).toBeVisible();
  await page.goto("/checkout/hr-operations");
  await expect(page).toHaveURL(/\/learn\/hr-operations$/);
  await expect(page.locator(".unlock-banner")).toHaveCount(0);

  // Read-only dashboard: numbers but no links into the admin panel, and the admin panel itself stays closed.
  await page.goto("/team");
  await expect(page.getByRole("heading", { name: "Learning Impact dashboard" })).toBeVisible();
  await expect(page.locator(".tile").first()).toBeVisible();
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  await page.goto("/admin/certifications");
  await expect(page).not.toHaveURL(/\/admin/);
  const res = await page.request.get("/admin/users-export");
  expect(res.status()).toBe(401);
});

test("an admin uploads a course title picture and it replaces the drawn artwork", async ({ browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const row = admin.locator(".order-admin", { has: admin.locator('input[name=slug][value="talent-management"]') }).first();
  await row.locator(".cover-admin input[type=file]").setInputFiles(path.join(__dirname, "fixtures", "receipt.png"));
  await row.getByRole("button", { name: /Upload picture/ }).click();
  await expect(row.getByRole("button", { name: /Replace picture/ })).toBeVisible();
  await admin.goto("/certifications/talent-management");
  const img = admin.locator(".cover--photo img").first();
  await expect(img).toHaveAttribute("src", /^\/covers\/talent-management\?v=/);
  const res = await admin.request.get((await img.getAttribute("src"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
  // Removing it brings the drawn artwork back.
  await admin.goto("/admin/certifications");
  await row.getByRole("button", { name: /Remove picture/ }).click();
  await expect(row.getByRole("button", { name: /Upload picture/ })).toBeVisible();
});

test("narration can be paused and resumes from the same place, not from the start", async ({ browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/certifications");
  const form = admin.locator('form:has(input[name=slug][value="talent-management"])');
  await form.locator("input[name=price]").fill("15000");
  await form.locator("input[name=published]").check();
  await form.getByRole("button", { name: "Save" }).click();

  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.4.4" } })).newPage();
  // A stand-in for the browser's voice: records what it is asked to read and reports reaching character 40.
  await page.addInitScript(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak(u: SpeechSynthesisUtterance) {
          w.__said.push(u.text);
          setTimeout(() => u.onboundary?.({ charIndex: 40 } as SpeechSynthesisEvent), 50);
        },
        cancel() {},
        pause() {},
        resume() {},
        getVoices: () => [],
      },
    });
  });
  await signUpIndividual(page, "Paula Pause", `pause${Date.now()}@example.com`);
  await page.goto("/learn/talent-management/s1");
  await page.getByRole("button", { name: /Begin the stage/ }).click();
  await page.locator(".lesson__nav .btn--primary").click(); // story -> explainer
  await page.locator(".lesson__nav .btn--primary").click(); // explainer -> a narrated card
  await expect(page.getByRole("button", { name: /Listen/ })).toHaveCount(1); // the previous card has slid away

  await page.getByRole("button", { name: /Listen/ }).click();
  await expect(page.getByRole("button", { name: "Pause reading" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
  await page.waitForTimeout(200); // the voice reports its position
  await page.getByRole("button", { name: "Pause reading" }).click();
  await page.getByRole("button", { name: /Resume reading/ }).click();

  const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  expect(said).toHaveLength(2);
  // The second time it carries on from the word it had reached (around character 40), not from the beginning.
  expect(said[1].length).toBeLessThan(said[0].length);
  expect(said[0].endsWith(said[1])).toBe(true);
  expect(said[0].length - said[1].length).toBeGreaterThan(25);

  // Stop ends it; Listen then starts again from the beginning.
  await page.getByRole("button", { name: "Stop reading" }).click();
  await page.getByRole("button", { name: /Listen/ }).click();
  const again = await page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  expect(again[2]).toBe(said[0]);
});

test("the Programs menu offers the three kinds of training; visitors can suggest a training, which admins see in Suggestions", async ({ browser }) => {
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.5.5" } })).newPage();
  await page.goto("/");
  await page.locator(".nav__links").getByRole("link", { name: /Programs/ }).hover();
  const menu = page.getByRole("menu", { name: "Programs" });
  await expect(menu.getByRole("menuitem")).toHaveCount(5); // Students, Free courses, Skills, Regulatory, Corporate
  await expect(menu.getByRole("menuitem").first()).toContainText("Students: 100% free");
  await expect(menu).toContainText("Skills quests");
  await expect(menu).toContainText("Regulatory quests");
  await expect(menu).toContainText("Corporate training programs");
  await menu.getByRole("menuitem", { name: /Regulatory quests/ }).click();
  await expect(page).toHaveURL(/\/regulatory$/);

  // Only one bar: the header.
  await expect(page.locator(".tbar")).toHaveCount(0);

  const topic = `Trade finance fraud ${Date.now()}`;
  await page.locator(".nav__suggest").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/Training you would like/).fill(topic);
  await dialog.getByLabel(/Details/).fill("For trade finance officers, two days, on-site in Karachi.");
  await dialog.getByLabel(/Your name/).fill("Sana Suggester");
  await dialog.getByLabel(/E-mail/).fill("sana.suggester@example.com");
  await dialog.getByLabel(/Mobile/).fill("+92 300 7654321");
  await dialog.getByRole("button", { name: /Send suggestion/ }).click();
  await expect(dialog).toContainText("Thank you");

  const admin = await adminPage(browser);
  await expect(admin.locator(".tile", { hasText: "Training suggestions" })).toBeVisible();
  await admin.goto("/admin/suggestions");
  const item = admin.locator(".suggestion", { hasText: topic });
  await expect(item).toContainText("Sana Suggester");
  await expect(item).toContainText("sana.suggester@example.com");
  await expect(item).toContainText("+92 300 7654321");
  await expect(item).toContainText("For trade finance officers");
  await item.getByRole("button", { name: "Mark planned" }).click();
  await expect(admin.locator(".suggestion", { hasText: topic }).locator(".badge")).toHaveText("Planned");

  // Visitors cannot open the inbox.
  await page.goto("/admin/suggestions");
  await expect(page).not.toHaveURL(/\/admin\/suggestions/);
});

test("live chat: visitors are asked to sign up first; signed-in learners go straight to WhatsApp", async ({ browser }) => {
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.6.6" } })).newPage();
  await page.goto("/programs");
  const chat = page.locator(".livechat");
  await expect(chat).toBeVisible();
  await chat.click();
  await expect(page).toHaveURL(/\/register\?next=%2Fprograms&chat=1$/);
  await expect(page.getByText("Sign up first in order to avail this service.")).toBeVisible();
  await page.getByRole("link", { name: "Log in" }).last().click();
  await expect(page.getByText("Log in first in order to use live chat.")).toBeVisible();

  await signUpIndividual(page, "Waqar Chat", `chat${Date.now()}@example.com`);
  await page.goto("/certifications");
  const link = page.locator(".livechat");
  await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/923007955559\?text=/);
  await expect(link).toHaveAttribute("href", /Waqar%20Chat/);
  await expect(link).toHaveAttribute("target", "_blank");
  await page.goto("/learn");
  await expect(page.locator(".livechat")).toBeVisible();
});

test("free courses: the Basic level is free and earns a Certificate of Completion; Premium is the upgrade", async ({ browser }) => {
  const dir = path.join(process.cwd(), "content/courses");
  const file = readdirSync(dir)
    .map((f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")))
    .find((c: { freeStages?: number; jurisdiction?: unknown }) => c.freeStages && !c.jurisdiction);
  test.skip(!file, "no Free & Premium course in content/courses");
  const course = file as { slug: string; title: string; freeStages: number; sessions: { id: string; quiz: { answer: number }[] }[] };

  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.7.7" } })).newPage();
  // Listed under Free courses, free with a Premium upgrade, without any admin setup.
  await page.goto("/certifications?view=free");
  const cell = page.locator(".cert-cell", { hasText: course.title });
  await expect(cell.getByRole("link", { name: "🎁 Start free" })).toHaveAttribute("href", `/certifications/${course.slug}`);
  await expect(cell.getByRole("link", { name: /Go Premium/ })).toHaveAttribute("href", `/checkout/${course.slug}`);
  await expect(cell.getByRole("link", { name: /Go Premium/ })).toContainText("Premium · PKR 5,000");
  // The home page shows the free courses in its first screen.
  await page.goto("/");
  // The Students section comes first; the free courses banner follows it.
  // The audience pathways come first; the free courses banner is in the catalogue section further down.
  await expect(page.locator(".apath--individuals")).toBeVisible();
  await page.locator(".freeband").scrollIntoViewIfNeeded();
  await expect(page.locator(".freeband")).toBeVisible();
  await expect(page.locator(".freeband")).toContainText("Start free. Get certified.");
  await expect(page.locator(".freeband").getByRole("link", { name: /Go Premium · PKR 5,000/ })).toBeVisible();
  await page.locator(".freeband").getByRole("link", { name: /Start a free course/ }).click();
  await expect(page).toHaveURL(/view=free/);
  await page.goto(`/certifications/${course.slug}`);
  await expect(page.locator(".cert__price")).toHaveText("Free");
  await expect(page.locator(".cert__premium")).toContainText("Upgrade to Premium · PKR 5,000");
  // The course page compares Free and Premium and marks each stage.
  const table = page.getByRole("table", { name: "Free vs Premium" });
  await expect(table).toBeVisible();
  await expect(table.getByRole("row", { name: /Final certification exam/ }).getByLabel("Not included")).toBeVisible();
  await expect(page.locator(".stage-tag--free")).toHaveCount(course.freeStages);

  await signUpIndividual(page, "Fatima Free", `free${Date.now()}@example.com`);
  // The Basic stages are open one after another without paying; finish each lesson and pass each stage test.
  for (const s of course.sessions.slice(0, course.freeStages)) {
    expect((await page.request.post(`/api/learn/${course.slug}/${s.id}`, { data: { event: "complete" } })).status()).toBe(200);
    const res = await page.request.post(`/api/scorm/${course.slug}/${s.id}`, { data: { responses: s.quiz.map((q) => q.answer) } });
    expect(res.status()).toBe(200);
    expect((await res.json()).passed).toBe(true);
  }
  // The first Advanced stage stays behind the Premium upgrade.
  const premium = course.sessions[course.freeStages];
  expect((await page.request.post(`/api/learn/${course.slug}/${premium.id}`, { data: { event: "complete" } })).status()).toBe(403);

  await page.goto(`/learn/${course.slug}`);
  await expect(page.getByText("You finished the free Basic level!")).toBeVisible();
  await expect(page.locator(".unlock-banner").getByRole("link", { name: /Upgrade to Premium · PKR 5,000/ })).toBeVisible();
  // An always-visible upgrade bar, with the Free vs Premium comparison one tap away.
  const bar = page.getByRole("region", { name: "Your plan" });
  await expect(bar.getByRole("link", { name: /Upgrade to Premium · PKR 5,000/ })).toHaveAttribute("href", `/checkout/${course.slug}`);
  await bar.getByRole("button", { name: "Free vs Premium" }).click();
  await expect(page.getByRole("dialog", { name: "Free vs Premium" })).toBeVisible();
  await page.keyboard.press("Escape");
  // Premium stages on the map lead to the upgrade.
  await expect(page.locator(`a.qnode__link[href="/checkout/${course.slug}"]`)).toHaveCount(course.sessions.length - course.freeStages);
  // ...and the bar is there on every free stage too.
  await page.goto(`/learn/${course.slug}/${course.sessions[0].id}`);
  await expect(page.getByRole("region", { name: "Your plan" }).getByRole("link", { name: /Upgrade to Premium/ })).toBeVisible();
  await page.goto("/learn/certificates");
  await expect(page.getByText("Certificate of Completion · Basic level")).toBeVisible();
  const pdf = await page.request.get((await page.getByRole("link", { name: /Download PDF/ }).first().getAttribute("href"))!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");

  // Checkout offers the single Premium upgrade, not stage-by-stage payments.
  await page.goto(`/checkout/${course.slug}`);
  await expect(page.locator(".unlock-choice__price").first()).toHaveText("PKR 5,000");
  await expect(page.locator(".unlock-choice__price")).toHaveCount(1);
});

test("passing every stage issues a Certificate of Completion at once; admins follow progress and open certificates", async ({ browser }) => {
  const dir = path.join(process.cwd(), "content/courses");
  const course = readdirSync(dir)
    .map((f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")))
    .find((c: { freeStages?: number; jurisdiction?: unknown }) => c.freeStages && !c.jurisdiction) as {
    slug: string;
    title: string;
    sessions: { id: string; quiz: { answer: number }[] }[];
  };
  const admin = await adminPage(browser);
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.4.4" } })).newPage();
  const email = `allstages${Date.now()}@example.com`;
  await signUpIndividual(page, "Ayaan Allstages", email);
  // Full access (as a Learning Impact Team member), then every stage passed.
  await admin.goto(`/admin/learners?q=${encodeURIComponent(email)}`);
  await admin.getByRole("button", { name: /Mark as Learning Impact Team/ }).click();
  await page.goto(`/learn/${course.slug}`);
  for (const s of course.sessions) {
    expect((await page.request.post(`/api/learn/${course.slug}/${s.id}`, { data: { event: "complete" } })).status()).toBe(200);
    const res = await page.request.post(`/api/scorm/${course.slug}/${s.id}`, { data: { responses: s.quiz.map((q) => q.answer) } });
    const body = await res.json();
    expect(body.passed).toBe(true);
    // Passing the final stage hands back the certificate at once, ready to download and add to LinkedIn.
    if (s === course.sessions.at(-1)) {
      expect(body.certificate.code).toBeTruthy();
      expect(body.certificate.linkedin).toContain("linkedin.com");
      expect((await page.request.get(`/api/certificates/${body.certificate.code}`)).headers()["content-type"]).toBe("application/pdf");
    }
  }

  // Issued straight away, no approval and no exam needed.
  await page.goto(`/learn/${course.slug}`);
  const banner = page.locator(".done-banner");
  await expect(banner).toContainText("You passed every stage!");
  const pdf = await page.request.get((await banner.getByRole("link", { name: /Download certificate/ }).getAttribute("href"))!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  await page.goto("/learn/certificates");
  await expect(page.getByText("Certificate of Completion · all stages")).toBeVisible();
  const code = (await page.locator(".trophy", { hasText: "all stages" }).locator("strong").first().textContent())!.trim();
  await page.goto(`/verify/${code}`);
  await expect(page.getByText("has completed every stage of the Learning Impact course")).toBeVisible();

  // Admin › Learner progress: the row, its stages and the certificate PDF.
  await admin.goto(`/admin/progress?q=${encodeURIComponent(email)}`);
  const row = admin.locator("tr", { hasText: course.title });
  await expect(row).toContainText(`${course.sessions.length}/${course.sessions.length} passed`);
  await expect(row).toContainText("Completion (all stages)");
  const href = await row.locator(".progress-certs a", { hasText: "View PDF" }).first().getAttribute("href");
  const adminPdf = await admin.request.get(href!);
  expect(adminPdf.headers()["content-type"]).toBe("application/pdf");
});

test("students sign up as Student with their degree, and the Students section is completely free", async ({ browser }) => {
  const dir = path.join(process.cwd(), "content/courses");
  const course = readdirSync(dir)
    .map((f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")))
    .find((c: { section?: string }) => c.section === "students") as { slug: string; title: string; sessions: { id: string; quiz: { answer: number }[] }[] } | undefined;
  test.skip(!course, "no Students course in content/courses");
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.6.6" } })).newPage();

  // Highlighted at the top of the home page.
  await page.goto("/");
  await expect(page.locator(".sribbon")).toHaveCount(0);
  await page.locator(".apath--students").scrollIntoViewIfNeeded();
  await expect(page.locator(".apath--students")).toContainText("100% free");
  await page.locator(".apath--students").getByRole("link", { name: /student trainings/ }).click();
  await expect(page).toHaveURL(/view=students/);
  await expect(page.locator(".cert-card--student").first()).toContainText("100% Free · Students");

  // The course page offers a free start, with no payment or team seats.
  await page.goto(`/certifications/${course!.slug}`);
  await expect(page.locator(".cert__price")).toHaveText("100% Free");
  await expect(page.getByRole("link", { name: /Buy seats/ })).toHaveCount(0);

  // Sign up as a Student: level and degree are asked (the degree is required).
  const email = `student${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByRole("radio", { name: /Student/ }).click();
  await page.getByLabel(/Full name/).fill("Zara Student");
  await page.getByLabel("E-mail", { exact: false }).first().fill(email);
  await page.locator("select[name=studyLevel]").selectOption("Bachelor's degree");
  await page.getByLabel(/School \/ college \/ university/).fill("University of the Punjab");
  await page.locator("input[name=password]").fill("password123");
  await page.locator("input[name=terms]").check();
  await fillMobileAndGender(page);
  // The degree / programme is required (the browser asks for it before sending the form).
  await expect(page.locator("input[name=studyProgram]")).toHaveAttribute("required", "");
  await page.getByLabel(/Degree \/ programme/).fill("BS Computer Science");
  await page.getByRole("button", { name: /Create my account/ }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await typeCode(page, await codeFor(email));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/welcome=1/);

  // Every stage is open for free, and passing them all issues the certificate; checkout never asks for payment.
  await page.goto(`/checkout/${course!.slug}`);
  await expect(page).toHaveURL(new RegExp(`/learn/${course!.slug}$`));
  for (const s of course!.sessions) {
    expect((await page.request.post(`/api/learn/${course!.slug}/${s.id}`, { data: { event: "complete" } })).status()).toBe(200);
    const res = await page.request.post(`/api/scorm/${course!.slug}/${s.id}`, { data: { responses: s.quiz.map((q) => q.answer) } });
    expect((await res.json()).passed).toBe(true);
  }
  await page.goto(`/learn/${course!.slug}`);
  await expect(page.locator(".done-banner")).toContainText("You passed every stage!");

  // Admin › Users shows the student and their degree.
  const admin = await adminPage(browser);
  await admin.goto(`/admin/users?q=${encodeURIComponent(email)}`);
  await expect(admin.locator("tr", { hasText: email })).toContainText("Student");
  await expect(admin.locator("tr", { hasText: email })).toContainText("BS Computer Science");
});

test("passing the final exam gives a downloadable verified certificate with an Add to LinkedIn profile button", async ({ browser }) => {
  test.setTimeout(240000);
  const dir = path.join(process.cwd(), "content/courses");
  const course = JSON.parse(readFileSync(path.join(dir, "interview-expert.json"), "utf8")) as {
    slug: string;
    title: string;
    sessions: { id: string; quiz: { answer: number }[] }[];
    exam: { bank: { question: string; options: string[]; answer: number }[] };
  };
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.8.7.31" } })).newPage();
  await signUpIndividual(page, "Salman Exam", `exam${Date.now()}@example.com`);
  await page.goto(`/learn/${course.slug}`); // completely free course: enrolled on first open
  for (const s of course.sessions) {
    await page.request.post(`/api/learn/${course.slug}/${s.id}`, { data: { event: "complete" } });
    await page.request.post(`/api/scorm/${course.slug}/${s.id}`, { data: { responses: s.quiz.map((q) => q.answer) } });
  }
  // Sit the exam and answer every question correctly.
  await page.goto(`/learn/${course.slug}/exam`);
  await page.locator(".boss__start input[type=checkbox]").check();
  await page.getByRole("button", { name: /Start the exam now/ }).click();
  await expect(page).toHaveURL(/\/exam\/sit/);
  const byQuestion = new Map(course.exam.bank.map((q) => [q.question, q.options[q.answer]]));
  const total = Number((await page.locator(".exam__q .exam__qhead").textContent())!.match(/of (\d+)/)![1]);
  for (let n = 1; n <= total; n++) {
    // Each question slides in; wait until question n is the one on screen.
    const q = page.locator(".exam__q", { hasText: `Question ${n} of ${total}` });
    await expect(q).toHaveCount(1);
    await page.waitForTimeout(350);
    const text = (await q.locator("h2").textContent())!.trim();
    const right = byQuestion.get(text)!;
    const opts = q.locator(".check-opt span");
    const labels = (await opts.allTextContents()).map((t) => t.trim());
    await q.locator(".check-opt").nth(labels.indexOf(right)).click();
    await expect(q.locator(".exam__saved")).toContainText("Answer saved");
    if (n < total) await q.getByRole("button", { name: /^Next/ }).click();
  }
  await page.locator(".exam__q").getByRole("button", { name: /Finish exam/ }).click();
  await page.getByRole("button", { name: /Submit now/ }).click();
  await expect(page).toHaveURL(/\/exam\/result\//);

  // Result page: download and LinkedIn straight away.
  const pdfLink = page.getByRole("link", { name: /Download certificate/ }).first();
  await expect(pdfLink).toBeVisible();
  const pdf = await page.request.get((await pdfLink.getAttribute("href"))!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  const li = page.getByRole("link", { name: /Add to LinkedIn profile/ }).first();
  await expect(li).toHaveAttribute("href", /linkedin\.com\/profile\/add\?startTask=CERTIFICATION_NAME.*organizationName=Learning\+Impact.*certId=LI-/);

  // Quest map: the verified certificate banner with the same buttons.
  await page.goto(`/learn/${course.slug}`);
  await expect(page.locator(".cert-ready")).toContainText("Your verified certificate is ready");
  await expect(page.locator(".cert-ready").getByRole("link", { name: /Add to LinkedIn profile/ })).toBeVisible();
});

test("corporate LMS: bulk upload, departments, assignment, pre/post checks, attendance, roles and reports", async ({ browser }) => {
  test.setTimeout(300000);
  const stamp = Date.now();
  const course = JSON.parse(readFileSync(path.join(process.cwd(), "content/courses/interview-expert.json"), "utf8")) as {
    slug: string;
    title: string;
    sessions: { id: string; quiz: { answer: number }[] }[];
    exam: { bank: { question: string; options: string[]; answer: number }[] };
  };
  const ctx = (ip: string) => browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } });

  // People who will be on the roster sign up as individuals first (one of them only after the upload).
  const empEmail = `emp${stamp}@lmsco.pk`;
  const trainerEmail = `trainer${stamp}@lmsco.pk`;
  const hrEmail = `hrm${stamp}@lmsco.pk`;
  const emp = await (await ctx("10.7.1.1")).newPage();
  await signUpIndividual(emp, "Ali Employee", empEmail);
  const trainer = await (await ctx("10.7.1.2")).newPage();
  await signUpIndividual(trainer, "Tariq Trainer", trainerEmail);

  // The company registers and is approved.
  const boss = await (await ctx("10.7.1.3")).newPage();
  const bossEmail = `boss${stamp}@lmsco.pk`;
  await boss.goto("/register?type=company");
  await boss.getByLabel(/Registered company name/).fill(`LMS Co ${stamp}`);
  await boss.locator("select[name=industry]").selectOption("Commercial Banking");
  await boss.locator("select[name=employees]").selectOption("201–500");
  await boss.getByLabel(/^City/).fill("Lahore");
  await boss.getByLabel(/Full name/).fill("Bushra Boss");
  await boss.getByLabel(/^Designation/).fill("CEO");
  await boss.getByLabel(/Work e-mail/).fill(bossEmail);
  await fillMobileAndGender(boss);
  await boss.locator("input[name=password]").fill("password123");
  await boss.locator("input[name=terms]").check();
  await boss.getByRole("button", { name: /Register my company/ }).click();
  await typeCode(boss, await codeFor(bossEmail));
  await boss.getByRole("button", { name: "Verify" }).click();
  await expect(boss).toHaveURL(/\/company\/pending/);
  const admin = await adminPage(browser);
  await admin.goto("/admin/companies");
  await admin.locator(".order-admin", { hasText: `LMS Co ${stamp}` }).getByRole("button", { name: "Approve company" }).click();

  // Company Admin dashboard with its tabs.
  await boss.goto("/company");
  await expect(boss.getByRole("heading", { name: "Workforce learning" })).toBeVisible();
  await expect(boss.locator(".lmsnav__role")).toHaveText("Company Admin");

  // Bulk registration from a spreadsheet (CSV here; .xlsx works the same).
  await boss.goto("/company/employees");
  const tpl = await boss.request.get("/company/employees/template");
  expect(tpl.headers()["content-type"]).toContain("spreadsheetml");
  const csv = ["Name,Email,Employee ID,Department,Job title,Role,New hire", `Ali Employee,${empEmail},E-1,Sales,Officer,Employee,Yes`, `Tariq Trainer,${trainerEmail},E-2,Learning,Trainer,Trainer,No`, `Huma HR,${hrEmail},E-3,Human Resources,HRBP,HR,No`, "Bad Row,not-an-email,,,,,"].join("\n");
  await boss.locator("input[name=file]").setInputFiles({ name: "employees.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await boss.getByRole("button", { name: "Upload employees" }).click();
  await expect(boss.locator(".lms-form__msg").first()).toContainText("3 employee(s) added");
  await expect(boss.locator(".lms-form__errors")).toContainText("not a valid e-mail");
  await boss.reload();
  await expect(boss.locator(".emp-table")).toContainText("Ali Employee");
  await expect(boss.locator(".dept__rename input[value='Sales']")).toBeVisible();

  // An onboarding path for new hires, then a mandatory assignment for the whole Sales department (already overdue).
  await boss.goto("/company/paths");
  await boss.getByLabel(/^Name/).fill("New Hire Onboarding");
  await boss.locator("label.chip-check", { hasText: course.title }).click();
  await boss.getByRole("button", { name: "Create path" }).click();
  await expect(boss.locator(".lms-form__msg")).toContainText("created");
  await boss.reload();
  await expect(boss.locator(".path-card")).toContainText("New Hire Onboarding");

  await boss.goto("/company/assign");
  await boss.locator("select[name=slug]").selectOption(course.slug);
  await boss.locator("input[name=due]").fill("2020-01-01");
  await boss.locator(".picker__quick label", { hasText: "Sales" }).click();
  await boss.getByRole("button", { name: "Assign training" }).click();
  await expect(boss.locator(".lms-form__msg")).toContainText("1 assignment(s) saved: 1 ready to start");
  await boss.goto("/company/assign?status=overdue");
  await expect(boss.locator("tbody tr", { hasText: "Ali Employee" })).toContainText("Overdue");

  // A live session with the trainer, for the Sales department.
  await boss.goto("/company/sessions");
  await boss.getByLabel(/^Title/).fill("Interview skills workshop");
  await boss.locator("select[name=slug]").selectOption(course.slug);
  await boss.locator("input[name=date]").fill("2026-01-15");
  await boss.locator("select[name=trainer]").selectOption({ label: "Tariq Trainer" });
  await boss.locator(".picker__quick label", { hasText: "Sales" }).click();
  await boss.getByRole("button", { name: "Schedule session" }).click();
  await expect(boss.locator(".lms-form__msg")).toContainText("1 participant");

  // The employee sees the training, takes the pre-check, completes the course and takes the post-check.
  const right = new Map(course.exam.bank.map((q) => [q.question, q.options[q.answer]]));
  const answerAll = async (page: import("@playwright/test").Page, correct: boolean) => {
    await expect(page.locator(".assess__qs fieldset").first()).toBeVisible();
    for (const fs of await page.locator(".assess__qs fieldset").all()) {
      const q = (await fs.locator("legend").textContent())!.replace(/^Question \d+/, "").trim();
      const opts = fs.locator(".assess__opt");
      const texts = (await opts.allTextContents()).map((t) => t.replace(/^[ABCD]\s*/, "").trim());
      const k = correct ? texts.indexOf(right.get(q)!) : (texts.indexOf(right.get(q)!) + 1) % 4;
      await opts.nth(k).locator("input").check();
    }
  };
  await emp.goto("/learn");
  const panel = emp.locator(".mytrain");
  await expect(panel).toContainText(course.title);
  await expect(panel).toContainText("Mandatory");
  await panel.getByRole("link", { name: /Pre-training check/ }).click();
  await emp.getByRole("button", { name: /Start the pre-training check/ }).click();
  await answerAll(emp, false);
  await emp.getByRole("button", { name: /Submit my answers/ }).click();
  await expect(emp.locator(".assess__score")).toContainText("0%");
  for (const s of course.sessions) {
    await emp.request.post(`/api/learn/${course.slug}/${s.id}`, { data: { event: "complete" } });
    await emp.request.post(`/api/scorm/${course.slug}/${s.id}`, { data: { responses: s.quiz.map((q) => q.answer) } });
  }
  await emp.goto(`/learn/${course.slug}/assessment/post`);
  await emp.getByRole("button", { name: /Start the post-training check/ }).click();
  await answerAll(emp, true);
  await emp.getByRole("button", { name: /Submit my answers/ }).click();
  await expect(emp.locator(".assess__gain")).toContainText("+100 points");

  // The trainer marks attendance on their desk.
  await trainer.goto("/learn");
  await trainer.locator(".mytrain").getByRole("link", { name: /Trainer dashboard/ }).click();
  await expect(trainer).toHaveURL(/\/company\/trainer$/);
  await expect(trainer.locator(".lmsnav__tab")).toHaveCount(1);
  await trainer.getByRole("link", { name: /Mark attendance/ }).click();
  await trainer.getByLabel("Ali Employee: Present").check();
  await trainer.getByRole("button", { name: "Save attendance" }).click();
  await trainer.goto("/company");
  await expect(trainer).toHaveURL(/\/company\/trainer$/); // trainers cannot open the management dashboard

  // The HR Manager signs up after the upload and gets the management dashboard, without company settings.
  const hr = await (await ctx("10.7.1.4")).newPage();
  await signUpIndividual(hr, "Huma HR", hrEmail);
  await hr.goto("/company");
  await expect(hr.locator(".lmsnav__role")).toHaveText("HR Manager");
  await expect(hr.locator(".lmsnav__tab", { hasText: "Company & seats" })).toHaveCount(0);
  await hr.goto("/company/settings");
  await expect(hr).not.toHaveURL(/settings/);

  // Analytics reflect it all: completion, pre/post gain and attendance.
  await boss.goto("/company");
  await expect(boss.locator(".kpi", { hasText: "Completion rate" })).toContainText("100%");
  await expect(boss.locator(".kpi", { hasText: "Pre → post improvement" })).toContainText("+100");
  await expect(boss.locator(".kpi", { hasText: "Attendance rate" })).toContainText("100%");
  await expect(boss.locator(".prepost__row")).toContainText(course.title);
  await boss.getByRole("button", { name: /Send reminders now/ }).click();
  await expect(boss.locator(".lms-inline .lms-form__msg")).toBeVisible();
  for (const kind of ["progress", "compliance", "certificates", "attendance", "assessments", "employees"]) {
    const res = await boss.request.get(`/company/reports/${kind}`);
    expect(res.headers()["content-type"]).toContain("spreadsheetml");
  }
  expect((await emp.request.get("/company/reports/progress")).status()).toBe(401);
});

test("free engagement: daily challenge, career assessment, 30-day challenge with certificate, community and shareable achievements", async ({ page, browser }) => {
  test.setTimeout(240_000);
  // Its own address, so the sign-up rate limit shared by the rest of the suite does not apply.
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.8.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
  // Visitors can play today's question and take the career assessment without an account.
  const guest = await (await browser.newContext()).newPage();
  await guest.goto("/daily-challenge");
  await guest.locator(".daily__opt").first().click();
  await expect(guest.locator(".daily__result")).toBeVisible();
  await expect(guest.locator(".daily__result")).toContainText(/Sign up free to earn XP/);
  await expect(guest.locator(".daily__opt.is-right")).toHaveCount(1);

  await guest.goto("/career-assessment");
  await guest.getByText("University student").click();
  await guest.getByRole("button", { name: "Next" }).click();
  await guest.getByText("Get an internship or my first job").click();
  await guest.getByRole("button", { name: "Next" }).click();
  await guest.getByText("Speaking, writing and presenting").click();
  await guest.getByText("Computers and office tools").click();
  await guest.getByRole("button", { name: "Next" }).click();
  for (const g of await guest.locator(".career__skill").all()) await g.locator(".seg").nth(1).click();
  await guest.getByRole("button", { name: "Next" }).click();
  await guest.getByText("1 to 3 hours a week").click();
  await guest.getByRole("button", { name: /See my results/ }).click();
  await expect(guest.locator(".career-areas li")).toHaveCount(3);
  await expect(guest.locator(".career-courses .career-course").first()).toBeVisible();
  await expect(guest.locator(".career-note")).toContainText("not a guarantee");

  // A learner plays the daily challenge and keeps the result for the day.
  const email = `engage${Date.now()}@example.com`;
  await signUpIndividual(page, "Hina Rauf", email);
  await expect(page.locator(".engage-strip")).toContainText("Today's Learning Challenge");
  await page.goto("/daily-challenge");
  await page.locator(".daily__opt").nth(1).click();
  await expect(page.locator(".daily__xp")).toContainText(/\+(20|5) XP/);
  await page.reload();
  await expect(page.locator(".daily__xp")).toContainText("Already played today");
  await expect(page.locator(".daily-stats")).toContainText("1 played");

  // The 30-Day Learning Challenge: day 1 today; the rest once the days have passed.
  await page.goto("/30-day-challenge");
  await page.getByRole("button", { name: /Start my 30-day challenge/ }).click();
  const doDay = async (n: number) => {
    await page.goto(`/30-day-challenge?day=${n}`);
    const card = page.locator(`#day-${n}`);
    await card.locator(".choice").first().click();
    await card.getByRole("button", { name: `Complete day ${n}` }).click();
    await expect(card.locator(".daily__result")).toBeVisible();
  };
  await doDay(1);
  await page.goto("/30-day-challenge?day=2");
  await expect(page.locator("#day-2")).toHaveCount(0); // day 2 opens tomorrow
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(path.join(process.cwd(), ".next/standalone/.data-e2e/portal.db"));
  db.prepare("UPDATE challenge_runs SET started_at = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)").run(new Date(Date.now() - 31 * 864e5).toISOString(), email);
  db.close();
  for (let n = 2; n <= 30; n++) await doDay(n);
  await expect(page.locator("#day-30")).toContainText("You finished all 30 days");
  await page.goto("/learn/certificates");
  await expect(page.locator(".trophies")).toContainText("30-Day Learning Challenge");
  const code = (await page.locator(".trophy").filter({ hasText: "30-Day" }).locator("strong").first().textContent())!;
  const verify = await (await browser.newContext()).newPage();
  await verify.goto(`/verify/${code}`);
  await expect(verify.locator(".verify__course")).toContainText("30-Day Learning Challenge");
  expect((await page.request.get(`/api/certificates/${code}`)).headers()["content-type"]).toContain("application/pdf");

  // Shareable achievements: a public page only after Share, with a shortened name; private again on request.
  await page.goto("/learn/achievements");
  const badge = page.locator(".achv-item").filter({ hasText: "30-Day Finisher" });
  await badge.getByRole("button", { name: /Share/ }).click();
  const li = badge.locator(".share-net--li");
  await expect(li).toHaveAttribute("href", /linkedin\.com\/sharing\/share-offsite\/\?url=.*%2Fa%2F/);
  const shareUrl = decodeURIComponent((await li.getAttribute("href"))!.split("url=")[1]);
  const pub = await (await browser.newContext()).newPage();
  await pub.goto(new URL(shareUrl).pathname);
  await expect(pub.locator(".achv-card")).toContainText("30-Day Finisher badge");
  await expect(pub.locator(".achv-card")).toContainText("Hina R.");
  await expect(pub.locator(".achv-card")).not.toContainText(email);
  await badge.getByRole("button", { name: "Make private" }).click();
  await expect(badge.locator(".share-net--li")).toHaveCount(0);
  await pub.goto(new URL(shareUrl).pathname);
  await expect(pub.locator(".achv-card")).toHaveCount(0);

  // Learning Community: an admin schedules a free webinar; the learner registers and applies as an ambassador.
  const admin = await adminPage(browser);
  await admin.goto("/admin/community");
  const when = new Date(Date.now() + 3 * 864e5 + 5 * 36e5).toISOString().slice(0, 16);
  await admin.getByLabel("Title").fill("Free webinar: CV clinic");
  await admin.getByLabel("Date and time (PKT)").fill(when);
  await admin.getByLabel(/Join link/).fill("https://meet.example.com/cv-clinic");
  await admin.getByRole("button", { name: "Add to Community" }).click();
  await expect(admin.locator(".lms-form__msg")).toContainText("Added");
  await page.goto("/community");
  const ev = page.locator(".comm-event").filter({ hasText: "CV clinic" });
  await expect(ev.locator("a", { hasText: "Join link" })).toHaveCount(0);
  await ev.getByRole("button", { name: "Register free" }).click();
  await expect(ev).toContainText("You are registered");
  await expect(ev.locator("a", { hasText: "Join link" })).toHaveAttribute("href", "https://meet.example.com/cv-clinic");
  await page.getByLabel("School, college or university").fill("University of the Punjab");
  await page.getByLabel(/Why would you like/).fill("I want to help my classmates learn practical career skills for free.");
  await page.getByLabel(/show my first name/).check();
  await page.getByRole("button", { name: /Apply to be an ambassador/ }).click();
  await expect(page.locator(".form-ok")).toContainText(/Thank you|being reviewed/);
  await admin.reload();
  const app = admin.locator(".amb-admin__item").filter({ hasText: email });
  await app.getByRole("button", { name: "Approve" }).click();
  await expect(admin.locator(".amb-admin__item").filter({ hasText: email })).toContainText("approved");
  await page.goto("/community");
  await expect(page.locator(".comm-amb__list")).toContainText("Hina R.");

  // Engagement analytics reflect what happened.
  await admin.goto("/admin/engagement");
  await expect(admin.locator(".kpi", { hasText: "Completed all 30 days" }).locator(".kpi__value")).not.toHaveText("0");
  await expect(admin.locator(".kpi", { hasText: "Registrations" })).toBeVisible();
  await expect(admin.locator("body")).toContainText("Where learners share");
});

test("the learner menu has a Home button back to the website", async ({ page }) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.6.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
  await signUpIndividual(page, "Home Tester", `home${Date.now()}@example.com`);
  await page.locator(".pnav").getByRole("link", { name: /Home/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".hero")).toBeVisible();
});
