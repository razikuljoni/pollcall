import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function setIdentity(page: import("@playwright/test").Page, name: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("radio", { name: "Avatar Felix" }).click();
  await page.getByRole("button", { name: /Save and vote|Save identity/ }).click();
}

test("dashboard seeds the sample poll and is axe-clean", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Pizza night: what are we ordering?")).toBeVisible();
  await expect(page.getByText("Sample data").first()).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("create → vote → results update → close → reveal → reopen", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Question").fill("Friday lunch: where to?");
  await page.getByLabel("Option 1", { exact: true }).fill("Taco truck");
  await page.getByLabel("Option 2", { exact: true }).fill("Noodle bar");
  await page.getByRole("button", { name: "Create poll" }).click();

  await expect(page).toHaveURL(/\/(p|poll)\//);
  await expect(page.getByRole("heading", { name: /Friday lunch/ })).toBeVisible();

  // Identity + vote
  await setIdentity(page, "Test Voter");
  await expect(page.getByText("Voting as Test Voter")).toBeVisible();
  await page.getByRole("radio", { name: /Taco truck/ }).click();
  await page.getByRole("button", { name: "Cast my vote" }).click();
  await expect(page.getByText("Vote counted — thanks!")).toBeVisible();
  await expect(page.getByText("1 of your crew voted")).toBeVisible();

  // Change vote moves it, never duplicates it
  await page.getByRole("radio", { name: /Noodle bar/ }).click();
  await page.getByRole("button", { name: "Update my vote" }).click();
  await expect(page.getByText("Vote updated.")).toBeVisible();
  await expect(page.getByText("1 of your crew voted")).toBeVisible();

  // Suggest an option and approve it as the owner
  await page.getByPlaceholder("Missing an option? Suggest one…").fill("Burger joint");
  await page.getByRole("button", { name: "Suggest", exact: true }).click();
  await expect(page.getByText("Suggestion sent to the creator.")).toBeVisible();
  await expect(page.getByText("Test Voter suggested:")).toBeVisible();
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("Approved — it joined the poll.")).toBeVisible();

  // Close and reveal
  await page.getByRole("button", { name: "End voting" }).click();
  await expect(page.getByText("Voting is closed")).toBeVisible();
  await page.getByRole("link", { name: "Reveal the winner" }).click();
  await expect(page).toHaveURL(/\/reveal$/);
  await expect(page.getByText("The crew picked", { exact: true })).toBeVisible();
  await expect(page.getByText("Noodle bar", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Test Voter", { exact: true }).first()).toBeVisible();

  // Reopen from the reveal, then go back to the poll
  await page.getByRole("button", { name: "Reopen voting" }).click();
  await expect(page.getByText("Still voting")).toBeVisible();
  await page.getByRole("link", { name: "Back to the poll" }).click();
  await expect(page).toHaveURL(/\/(p|poll)\//);
  await expect(page.getByText("Voting open")).toBeVisible();
});

test("tie at the top → sudden-death round", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Question").fill("Tie test: pick one");
  await page.getByLabel("Option 1", { exact: true }).fill("Alpha");
  await page.getByLabel("Option 2", { exact: true }).fill("Beta");
  await page.getByRole("button", { name: "Create poll" }).click();

  await setIdentity(page, "Voter One");
  await page.getByRole("radio", { name: /Alpha/ }).click();
  await page.getByRole("button", { name: "Cast my vote" }).click();
  await expect(page.getByText("Vote counted — thanks!")).toBeVisible();

  // Second voter, different identity, votes the other way → 1–1 tie
  await page.getByRole("button", { name: "Change" }).click();
  await setIdentity(page, "Voter Two");
  await page.getByRole("radio", { name: /Beta/ }).click();
  await page.getByRole("button", { name: "Cast my vote" }).click();
  await expect(page.getByText("Dead heat at the top")).toBeVisible();

  await page.getByRole("button", { name: "End voting" }).click();
  await page.getByRole("link", { name: "Reveal the winner" }).click();
  await expect(page.getByRole("heading", { name: "It’s a dead heat" })).toBeVisible();
  await page.getByRole("button", { name: "Start sudden-death round" }).click();
  await expect(page).toHaveURL(/\/(p|poll)\//);
  await expect(page.getByText("Sudden-death round", { exact: true }).first()).toBeVisible();
  // Scoped to <main>: Next 16 keeps visited pages in hidden offscreen trees,
  // so unscoped text locators can match the cached copy too.
  await expect(page.getByRole("main").getByRole("heading", { name: /Sudden death: Tie test/ })).toBeVisible();
});

test("present mode shows results without controls", async ({ page }) => {
  await page.goto("/poll/pizza-night?present=1");
  await expect(page.getByText("Present mode — live results")).toBeVisible();
  await expect(page.getByText("Detroit-style from Emmy's")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cast my vote" })).toHaveCount(0);
});

test("poll page is axe-clean at 360px", async ({ page }) => {
  await page.goto("/poll/pizza-night");
  await expect(page.getByRole("heading", { name: /Pizza night/ })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("short link works in a fresh incognito browser context and old UUID redirects", async ({ browser }) => {
  const ctx1 = await browser.newContext();
  const page1 = await ctx1.newPage();
  await page1.goto("/new");
  await page1.getByLabel("Question").fill("Cross-browser test: coffee or tea?");
  await page1.getByLabel("Option 1", { exact: true }).fill("Coffee");
  await page1.getByLabel("Option 2", { exact: true }).fill("Tea");
  await page1.getByRole("button", { name: "Create poll" }).click();
  await expect(page1).toHaveURL(/\/p\/[2-9A-HJ-NP-Za-km-z]{6}$/);
  const shortUrl = page1.url();
  const code = shortUrl.split("/p/")[1];
  const pollRes = await page1.request.get(`/api/polls/${code}`);
  expect(pollRes.ok()).toBe(true);
  const { poll } = (await pollRes.json()) as { poll: { id: string } };

  // Fresh incognito context (no localStorage) opens short link and votes
  const ctx2 = await browser.newContext();
  const page2 = await ctx2.newPage();
  await page2.goto(shortUrl);
  await expect(page2.getByRole("heading", { name: /Cross-browser test/ })).toBeVisible();
  await setIdentity(page2, "Incognito Voter");
  await page2.getByRole("radio", { name: /Coffee/ }).click();
  await page2.getByRole("button", { name: "Cast my vote" }).click();
  await expect(page2.getByText("Vote counted — thanks!")).toBeVisible();

  // Old /poll/<uuid> link redirects to /p/<code>
  await page2.goto(`/poll/${poll.id}`);
  await expect(page2).toHaveURL(new RegExp(`/p/${code}$`));
  await expect(page2.getByText("1 of your crew voted")).toBeVisible();

  // Live SSE update: page1 sees the vote cast on page2 without reload
  await expect(page1.getByText("1 of your crew voted")).toBeVisible({ timeout: 4000 });

  // QR & Embed popover + join code on dashboard
  await page1.getByRole("button", { name: "QR & Embed" }).click();
  await expect(page1.getByText("Join code")).toBeVisible();
  await expect(page1.getByAltText(new RegExp(`QR code to join poll ${code}`))).toBeVisible();
  await expect(page1.getByText("<iframe")).toBeVisible();

  await page2.goto("/");
  await page2.getByLabel("Join with code").fill(code);
  await page2.getByRole("button", { name: "Join poll" }).click();
  await expect(page2).toHaveURL(new RegExp(`/p/${code}$`));

  await ctx1.close();
  await ctx2.close();
});

test("ranked-choice poll with image option and CSV export", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Question").fill("Ranked test: best snack?");
  await page.getByLabel("Option 1", { exact: true }).fill("Pretzels");
  await page.getByLabel("Option 1 image URL").fill("https://api.dicebear.com/9.x/adventurer/svg?seed=Pretzels");
  await page.getByLabel("Option 2", { exact: true }).fill("Popcorn");
  await page.getByRole("button", { name: "+ Add option" }).click();
  await page.getByLabel("Option 3", { exact: true }).fill("Nachos");
  await page.getByLabel(/Ranked choice/).check();
  await page.getByRole("button", { name: "Create poll" }).click();

  await expect(page).toHaveURL(/\/p\//);
  await setIdentity(page, "Ranked Voter");
  await page.getByRole("button", { name: "Move Popcorn up" }).click();
  await page.getByRole("button", { name: "Cast my vote" }).click();
  await expect(page.getByText("Vote counted — thanks!")).toBeVisible();

  await page.getByRole("button", { name: "End voting" }).click();
  await page.getByRole("link", { name: "Reveal the winner" }).click();
  await expect(page).toHaveURL(/\/reveal$/);
  await expect(page.getByText("Instant-runoff rounds")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download results (.csv)" })).toBeVisible();
});
