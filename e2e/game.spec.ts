import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// Day 1 is the United Kingdom, day 2 Brazil, day 3 Norway.
const DAY = (n: number) => new Date(2026, 11, 25 + n, 12);

async function open(page: Page, path = "/", { day = 1, seen = true, store = {} as Record<string, string> } = {}) {
  await page.clock.setFixedTime(DAY(day));
  await page.addInitScript(
    ([seen, store]) => {
      if (sessionStorage.getItem("ready")) return;
      sessionStorage.setItem("ready", "1");
      if (seen) localStorage.setItem("climatle_seen_help", "true");
      for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v);
    },
    [seen, store] as const,
  );
  await page.goto(path);
}
const guess = async (page: Page, name: string) => {
  await page.getByRole("combobox").fill(name);
  await page.keyboard.press("Enter");
};

test("the daily puzzle, by keyboard: wrong guess, comparison, win, bonus, reload", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByRole("heading", { name: "Puzzle #1" })).toBeVisible();
  await expect(page.locator(".card h2")).toHaveCount(2);
  await expect(page.locator("main")).not.toContainText("United Kingdom");

  await guess(page, "germany");
  await expect(page.locator(".card h2")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /Germany .* km/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toContainText("5 guesses left");
  if (isMobile) await expect(page.getByRole("combobox")).not.toBeFocused(); // the keyboard would hide the clue
  else await expect(page.getByRole("combobox")).toBeFocused();

  await guess(page, "germany");
  await expect(page.getByRole("status")).toContainText("already guessed");
  await guess(page, "atlantis");
  await expect(page.getByRole("status")).toContainText("No country");

  await guess(page, "uk"); // an alias, and also how Ukraine starts
  await expect(page.locator(".answer")).toHaveText("United Kingdom");
  await expect(page.locator(".answer")).toBeFocused();
  await expect(page.getByText("Solved in 2")).toBeVisible();
  await expect(page.locator(".map .target")).toBeAttached();

  await page.getByRole("slider").first().focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText(/Inside the range|Outside the range/)).toHaveCount(2);

  await page.reload();
  await expect(page.locator(".answer")).toHaveText("United Kingdom");
  await expect(page.getByText(/Inside the range|Outside the range/)).toHaveCount(2);
  await page.getByRole("button", { name: "Statistics" }).click();
  await expect(page.getByRole("dialog").locator(".figures").first()).toContainText("100%");
  expect(errors).toEqual([]);
});

test("losing shows the answer and never leaks it before", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".card h2")).toHaveCount(6);
  await expect(page.locator(".hint")).toHaveText("Last hint: it is in Northern Europe and starts with U.");
  await expect(page.locator("main")).not.toContainText("United Kingdom");
  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByText("The country was")).toBeVisible();
  await expect(page.locator(".answer")).toHaveText("United Kingdom");
});

test("an ambiguous name asks instead of guessing", async ({ page }) => {
  await open(page);
  for (const name of ["congo", "korea"]) {
    await guess(page, name);
    await expect(page.getByRole("status")).toContainText("Pick one");
    await expect(page.getByRole("option")).toHaveCount(2);
  }
  await expect(page.locator(".turns")).toHaveCount(0);
});

test("a page left open past midnight moves to the new puzzle", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "Puzzle #1" })).toBeVisible();
  await page.clock.setFixedTime(DAY(2));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("heading", { name: "Puzzle #2" })).toBeVisible();
});

test("the help dialog gives focus back", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "How to play" }).press("Enter");
  await page.getByRole("button", { name: "Start" }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "How to play" })).toBeFocused();
});

test("suggestions work with the arrow keys and the mouse", async ({ page }) => {
  await open(page);
  const box = page.getByRole("combobox");
  await box.fill("guin");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await box.fill("franc");
  await page.getByRole("option", { name: "France" }).click();
  await expect(page.getByRole("button", { name: /France .* km/ })).toBeVisible();
});

test("results saved by the first version survive", async ({ page }) => {
  await open(page, "/", {
    seen: false,
    store: { climatle_stats: JSON.stringify({ played: 12, won: 9, currentStreak: 3, maxStreak: 5 }), climatle_dark_mode: "false" },
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Statistics" }).click();
  const free = page.getByRole("dialog").locator(".figures").last();
  await expect(free).toContainText("12");
  await expect(free).toContainText("75%");
});

test("broken saved data does not break the page", async ({ page }) => {
  await open(page, "/", { store: { climatle_stats: "{oops", climatle_daily: '{"1":{"target":"GBR","turns":"x"}}', climatle_free: "null", climatle_state: "[]" } });
  await expect(page.locator(".card h2")).toHaveCount(2);
  await page.goto("/?free");
  await expect(page.locator(".card h2")).toHaveCount(2);
});

test("archive days are playable, late, and future days are not", async ({ page }) => {
  await open(page, "/?d=2", { day: 3 });
  await expect(page.getByRole("heading", { name: "From the archive #2" })).toBeVisible();
  await guess(page, "brasil");
  await expect(page.locator(".answer")).toHaveText("Brazil");
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("dialog").getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("dialog")).toContainText("solved");
  await page.goto("/?d=9");
  await expect(page.getByRole("heading", { name: "Puzzle #3" })).toBeVisible();
});

test("a challenge leaves the daily and unlimited rounds alone", async ({ page }) => {
  await open(page, "/?free");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".card h2")).toHaveCount(3);
  const before = await page.evaluate(() => localStorage.getItem("climatle_free"));
  await page.goto("/?target=ESP");
  await expect(page.getByRole("heading", { name: "A friend's challenge" })).toBeVisible();
  await guess(page, "spain");
  await expect(page.locator(".answer")).toHaveText("Spain");
  expect(await page.evaluate(() => localStorage.getItem("climatle_free"))).toBe(before);
  expect(await page.evaluate(() => localStorage.getItem("climatle_stats"))).toBeNull();
  await page.goto("/?free");
  await expect(page.locator(".card h2")).toHaveCount(3);
});

test("shares a link that opens the same country without naming it", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "phones use the system share sheet");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "/?target=ESP");
  await guess(page, "spain");
  await page.getByRole("button", { name: "Share result" }).click();
  await expect(page.getByText("Copied.")).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("1/6");
  expect(text).not.toMatch(/ESP|Spain/);
  await page.evaluate(() => localStorage.removeItem("climatle_challenge"));
  await page.goto(text.split("\n").pop()!);
  await guess(page, "spain");
  await expect(page.locator(".answer")).toHaveText("Spain");
});

test("the ending map marks countries that are too small to see", async ({ page }) => {
  await open(page, "/?target=KIR");
  await guess(page, "kiribati");
  await expect(page.locator(".map .ring")).toBeAttached();
});

test("years without data stay empty", async ({ page }) => {
  await open(page, "/?target=ERI");
  await expect(page.getByText("Empty years have no data.")).toBeVisible();
  expect((await page.locator(".burned path").first().getAttribute("d"))!.match(/M/g)).toHaveLength(2);
});

test("hard mode locks once a round has started", async ({ page }) => {
  await open(page);
  const toggle = async () => {
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("switch", { name: /Hard mode/ }).click();
    await page.getByRole("button", { name: "Close" }).click();
  };
  await toggle();
  await expect(page.locator(".badge")).toBeVisible();
  await guess(page, "france");
  await expect(page.getByRole("status")).toContainText("3 guesses left");
  await expect(page.locator(".turns")).not.toContainText("km");
  await toggle();
  await expect(page.locator(".badge")).toBeVisible();
});

for (const [lang, name, warm] of [["es", "alemania", "Se ha calentado"], ["it", "germania", "Si è riscaldato"]] as const) {
  test(`${lang}: plays in the language and keeps the round when switching`, async ({ page }) => {
    await open(page, `/${lang}?free`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/\?free$/);
    await page.goto(`/${lang}?target=DEU`);
    await guess(page, name);
    await expect(page.getByText(warm)).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/\{\w+\}/);
  });
}

test("nothing overflows sideways", async ({ page }) => {
  for (const path of ["/", "/es", "/it", "/about", "/es/about", "/it/about", "/es?target=STP"]) {
    await open(page, path);
    if (path.includes("target")) await guess(page, "santo tome y principe");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});

test("a failed download can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/data/records.v1.json*", (r) => (fail ? r.abort() : r.continue()));
  await open(page);
  await expect(page.getByText("The data did not load.")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".card h2")).toHaveCount(2);
});

for (const [id, near, answers, km] of [
  ["TWN", "japan", { "": "Taiwan", es: "Taiwán", it: "Taiwan" }, /Japan .* km [↙]/],
  ["PSE", "egypt", { "": "Palestine", es: "Palestina", it: "Palestina" }, /Egypt .* km [↗→]/],
] as const) {
  test(`${id}: every clue, the map and the distance work in each language`, async ({ page }) => {
    for (const [lang, name] of Object.entries(answers)) {
      await open(page, `/${lang}?target=${id}`);
      await page.evaluate(() => localStorage.removeItem("climatle_challenge"));
      await page.reload();
      await guess(page, near);
      if (!lang) await expect(page.getByRole("button", { name: km })).toBeVisible();
      await guess(page, name);
      await expect(page.locator(".answer")).toHaveText(name);
      await expect(page.locator(".map .target")).toHaveAttribute("d", /^M/);
      await expect(page.locator("section[id^=clue-]")).toHaveCount(6);
      await expect(page.locator("main")).not.toContainText(/NaN|undefined|\{\w+\}/);
    }
  });
}
