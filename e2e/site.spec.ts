import { expect, test } from "@playwright/test";

test("a company books a program and the admin sees it", async ({ page }) => {
  const company = `E2E Co ${Date.now()}`;

  await page.goto("/programs");
  await page.locator(".program-card").first().click();
  await page.getByRole("link", { name: "Book this program" }).click();
  await expect(page).toHaveURL(/\/book\?program=/);

  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByText("This is required.")).toBeVisible();
  await page.locator("label.choice", { hasText: "On-site" }).click();
  await page.getByLabel("Number of participants").fill("12");
  await page.getByRole("button", { name: /Continue/ }).click();

  // On-site training cannot continue without a proposed location.
  await expect(page.getByRole("heading", { name: "Venue & needs" })).toBeVisible();
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByText("This is required.").first()).toBeVisible();
  await page.locator("label.choice", { hasText: "At our premises" }).click();
  await page.getByLabel(/Training city/).fill("Lahore");
  await page.getByLabel(/Venue name/).fill("Gulberg III head office");
  await page.locator("label.choice", { hasText: "Middle management" }).click();
  await page.locator("label.choice", { hasText: "Participant certificates" }).click();
  await page.locator("label.choice", { hasText: "Refreshments & lunch" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.getByLabel(/Company/).fill(company);
  await page.getByLabel(/Your name/).fill("Test Person");
  await page.getByLabel(/Work e-mail/).fill("test@example.com");
  await page.getByRole("button", { name: /Send booking request/ }).click();
  await expect(page.locator(".success__ref strong")).toHaveText(/^LI-\d{4}-[A-Z0-9]{4}$/);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/admin/login"); // owner password sign-in (backup)
  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.locator(".tile", { hasText: "New training requests" }).click(); // dashboard tiles are links
  await expect(page).toHaveURL(/\/admin\/requests$/);
  await page.locator("button.req", { hasText: company }).click();
  const detail = page.locator(".detail__list");
  await expect(detail).toContainText("At our premises");
  await expect(detail).toContainText("Lahore");
  await expect(detail).toContainText("Gulberg III head office");
  await expect(detail).toContainText("Participant certificates; Refreshments & lunch");
  await page.getByRole("button", { name: "Confirmed", exact: true }).click();
  await expect(page.locator(".req", { hasText: company }).locator(".badge")).toHaveText("Confirmed");
});

test("a company requests a trainer", async ({ page }) => {
  await page.goto("/trainers?topic=Negotiation%20skills");
  await expect(page.getByLabel(/What should the trainer cover/)).toHaveValue("Negotiation skills");
  await page.locator("label.choice", { hasText: "Workshop" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.locator("label.choice", { hasText: "Hybrid" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.locator("label.choice", { hasText: "Learning Impact to arrange" }).click();
  await page.getByLabel(/Training city/).fill("Karachi");
  await page.locator("label.choice", { hasText: "Microsoft Teams" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByLabel(/Company/).fill("Trainer Co");
  await page.getByLabel(/Your name/).fill("Test Person");
  await page.getByLabel(/Work e-mail/).fill("not-an-email");
  await page.getByRole("button", { name: /Request a trainer/ }).click();
  await expect(page.getByText("Enter a valid work e-mail.")).toBeVisible();
  await page.getByLabel(/Work e-mail/).fill("test@example.com");
  await page.getByRole("button", { name: /Request a trainer/ }).click();
  await expect(page.getByText("Trainer request received")).toBeVisible();
});

test("admin pages and export require sign-in", async ({ page, request }) => {
  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin|\/login\?next=\/admin/); // one login for everyone
  await expect(page.getByRole("radio", { name: /Admin/ })).toHaveCount(0); // no separate admin choice
  expect((await request.get("/admin/export")).status()).toBe(401);
});

test("a company books training from its industry and the admin sees the industry", async ({ page }) => {
  const company = `Industry Co ${Date.now()}`;
  await page.goto("/industries");
  await page.getByRole("tab", { name: "Specialised sectors" }).click();
  await page.getByPlaceholder(/Search an industry/).fill("payment");
  const card = page.locator(".industry-card", { hasText: "Payment Service Providers" });
  await expect(card).toContainText("Fraud prevention");
  await card.getByRole("link", { name: /Book training/ }).click();
  await expect(page).toHaveURL(/\/book\?industry=payment-service-providers/);

  await page.locator("label.choice", { hasText: "Something tailored" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.locator("label.choice", { hasText: "Live virtual" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  // Virtual training asks for a platform instead of a venue.
  await expect(page.getByText("Proposed training location")).toHaveCount(0);
  await page.locator("label.choice", { hasText: "Zoom" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByLabel("Industry / sector")).toHaveValue("Payment Service Providers");
  await page.getByLabel(/Company/).fill(company);
  await page.getByLabel(/Your name/).fill("Test Person");
  await page.getByLabel(/Work e-mail/).fill("test@example.com");
  await page.getByRole("button", { name: /Send booking request/ }).click();
  await expect(page.getByText("Booking request received")).toBeVisible();

  await page.goto("/admin/login");
  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/requests");
  await page.locator("button.req", { hasText: company }).click();
  await expect(page.locator(".detail__list")).toContainText("Payment Service Providers");
});

test("the home page opens with three paths and a Hire a Trainer button in the header", async ({ page }) => {
  await page.goto("/");
  await page.locator(".explore").scrollIntoViewIfNeeded();
  await expect(page.locator(".path3--skills")).toContainText("Skills certification quests");
  await expect(page.locator(".path3--regulatory")).toContainText("Regulatory compliance quests");
  await expect(page.locator(".path3--corporate")).toContainText("Corporate training & trainers");
  await page.locator(".path3--corporate").getByRole("link", { name: /Hire a trainer/ }).click();
  await expect(page).toHaveURL(/\/trainers$/);
  await page.goto("/");
  await page.locator(".nav__hire").click();
  await expect(page).toHaveURL(/\/trainers$/);
  // Home is the first link in the header, right before Certifications.
  const links = page.locator(".nav__links .nav__link");
  await expect(links.nth(0)).toHaveText("Home");
  await expect(links.nth(1)).toHaveText("Certifications");
  await links.nth(0).click();
  await expect(page).toHaveURL(/\/$/);
  // The inspiration band with the team photo.
  await expect(page.locator(".inspire img")).toBeVisible();
});

test("Explore skills quests opens the skills catalogue without the regulatory quests", async ({ page }) => {
  await page.goto("/");
  await page.locator(".path3--skills").getByRole("link", { name: /Explore skills quests/ }).dispatchEvent("click"); // the floating ifSPACE card can sit on top of the button
  await expect(page).toHaveURL(/\/certifications\?view=skills#quests$/);
  // The page opens scrolled to the quests (the hash target sits near the top of the screen).
  await expect(page.locator("#quests")).toBeVisible();
  await expect.poll(async () => (await page.locator("#quests").boundingBox())?.y ?? 9999, { timeout: 15_000 }).toBeLessThan(400);
  await expect(page.locator(".reg-feature")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Banking Regulation" })).toHaveCount(0);
});

test("each certification page shows its cover picture and key takeaways under the title", async ({ page }) => {
  await page.goto("/certifications/advanced-leadership");
  await expect(page.locator(".cover").first()).toBeAttached();
  await expect(page.locator(".takeaways .takeaway")).toHaveCount(5);
  await expect(page.locator(".takeaways")).toContainText("Lead change through resistance");
});

test("the site is installable as an app and offers a Get the app button with steps for each device", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  expect((await request.get("/sw.js")).ok()).toBe(true);
  expect((await request.get("/offline.html")).ok()).toBe(true);
  expect((await request.get("/icons/icon-512.png")).ok()).toBe(true);

  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await expect(page.locator("#get-the-app").getByRole("button", { name: /Get the app/ })).toBeVisible();
  await expect(page.locator(".footer__app").getByRole("button", { name: /Get the app/ })).toBeVisible();

  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "How to install" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /iPhone & iPad/ })).toBeVisible();
  await page.locator(".appband").getByRole("button", { name: /Get the app/ }).dispatchEvent("click");
  const dialog = page.getByRole("dialog", { name: "Install the Learning Impact app" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: /iPhone/ }).click();
  await expect(dialog.getByText("Add to Home Screen")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("an Install the app card shows at the top right and stays closed once dismissed", async ({ page }) => {
  await page.goto("/?app-prompt=1");
  const card = page.getByRole("region", { name: "Get the app" });
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  const width = page.viewportSize()!.width;
  expect(box.y).toBeLessThan(160);
  expect(box.x + box.width).toBeGreaterThan(width - 60);
  await card.getByRole("button", { name: /Install/ }).dispatchEvent("click");
  await expect(page.getByRole("dialog", { name: "Install the Learning Impact app" })).toBeVisible();
  await page.keyboard.press("Escape");
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toBeHidden();
  expect(Number(await page.evaluate(() => localStorage.getItem("li-app-prompt-dismissed")))).toBeGreaterThan(0);
});

test("the home page offers four audience pathways, and trainers can apply to join", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero").getByRole("link", { name: /Start learning free/ })).toBeVisible();
  const paths = page.locator(".apath");
  await expect(paths).toHaveCount(4);
  const expect4: [string, RegExp, RegExp][] = [
    ["organisations", /For organisations/i, /Get a proposal for my team/],
    ["individuals", /For individuals/i, /Start a free course/],
    ["trainers", /For trainers/i, /Become a trainer/],
    ["students", /For students/i, /Join free as a student/],
  ];
  for (const [id, tag, cta] of expect4) {
    const card = page.locator(`.apath--${id}`);
    await expect(card).toContainText(tag);
    await expect(card.locator("img")).toHaveCount(1);
    await expect(card.getByRole("link", { name: cta })).toBeVisible();
  }

  // Trainer registration lands in the admin requests as a Trainer application.
  await page.locator(".apath--trainers").getByRole("link", { name: /Become a trainer/ }).click();
  await expect(page).toHaveURL(/\/trainers\/join$/);
  await page.getByLabel(/Areas of expertise/).fill("Leadership and negotiation");
  await page.locator("label.choice", { hasText: "5–10 years" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.locator("label.choice", { hasText: "Live online" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  const email = `trainer${Date.now()}@example.com`;
  await page.getByLabel(/Full name/).fill("Ahmed Trainer");
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel(/Phone \/ WhatsApp/).fill("+92 300 1112223");
  await page.getByLabel(/^City/).fill("Lahore");
  await page.getByLabel(/A short introduction/).fill("Fifteen years training banking and telecom teams in leadership and negotiation.");
  await page.getByRole("button", { name: /Submit my application/ }).click();
  await expect(page.getByText("Application received")).toBeVisible();

  await page.goto("/admin/login");
  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/requests");
  await expect(page.locator("button.req", { hasText: "Ahmed Trainer" })).toContainText("Trainer application");
});
