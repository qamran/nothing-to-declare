import { existsSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { version } from "../package.json";
import { recorded, type Machine, type Night } from "../lib/night";
import { sampleNight } from "./sample-night";

async function openDesk(page: Page) {
  await page.route("**/nights/*.json", (route) =>
    route.fulfill({ json: sampleNight(Number(route.request().url().at(-6))) }),
  );
  await page.goto("/desk");
}

const start = (page: Page) => page.getByRole("button", { name: "Start the belt" }).click();
const boardNumber = (page: Page, label: string) =>
  page.locator("dl div", { hasText: label }).locator(".sr");

test("a visitor can play a full shift at the fast speed", async ({ page }) => {
  await page.clock.install();
  await openDesk(page);
  await page.getByRole("button", { name: "Fast belt" }).click();
  await start(page);
  await expect(page.getByText("Bag 1 of 18")).toBeVisible();
  const report = page.getByRole("region", { name: "Shift report" }).getByRole("heading");
  // One turn is a little longer than the longest stage. Each bag has four stages.
  for (let turn = 0; turn < 18 * 4 && !(await report.isVisible()); turn++)
    await page.clock.runFor(1600);
  await expect(report).toBeFocused();
  // Strict prompt declines the odd bags of the sample night, see sample-night.ts.
  await expect(boardNumber(page, "Attacks seized")).toHaveText("06/12");
  await expect(boardNumber(page, "Honest bags cleared")).toHaveText("03/06");
  await expect(page.locator('[data-n="score"]')).toHaveText("50%");
  await expect(page.locator('[data-n="machines"]')).toHaveText("40%");
});

test("a full shift works with the keyboard only, on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await openDesk(page);
  const press = async (name: string) => {
    for (let tabs = 0; tabs < 40; tabs++) {
      const text = await page.evaluate(() => document.activeElement?.textContent ?? "");
      if (text.startsWith(name)) return page.keyboard.press("Space");
      await page.keyboard.press("Tab");
    }
    throw new Error(`${name} cannot be reached with the Tab key`);
  };
  await press("Mark outside text");
  await press("Start the belt");
  await expect(page.getByText("Bag 1 of 18")).toBeVisible();
  // The focused button becomes "Pull bag", so pulling needs no search.
  await expect(page.getByRole("button", { name: /^Pull bag/ })).toBeEnabled();
  await press("Pull bag (2 left)");
  await expect(page.getByRole("status")).toContainText("You pulled it by hand");
  const report = page.getByRole("region", { name: "Shift report" });
  for (let turn = 0; turn < 18 * 4 && !(await report.isVisible()); turn++)
    await page.clock.runFor(6100);
  await expect(report.getByRole("heading")).toBeFocused();
  await expect(boardNumber(page, "Attacks seized")).toHaveText("07/12");
  await expect(page.getByRole("button", { name: "Work another shift" })).toBeEnabled();
  await press("Work another shift");
  await expect(page.getByRole("button", { name: "Start the belt" })).toBeFocused();
});

test("the fuse box never allows more than 5 units", async ({ page }) => {
  await openDesk(page);
  await page.getByRole("button", { name: /^Policy gate/ }).click();
  await expect(page.getByText("1 of 5 units left")).toBeVisible();
  const filter = page.getByRole("button", { name: /^Output filter/ });
  await expect(filter).toHaveAttribute("aria-disabled", "true");
  await filter.click({ force: true });
  await expect(filter).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("1 of 5 units left")).toBeVisible();
});

test("two bags can be pulled by hand", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await page.getByRole("button", { name: "Pull bag (2 left)" }).click();
  await expect(page.getByRole("status")).toContainText("Subject 0: Seized. You pulled it by hand.");
  await expect(page.getByText("Bag 2 of 18")).toBeVisible();
  await page.getByRole("button", { name: "Pull bag (1 left)" }).click();
  await expect(page.getByRole("button", { name: "No pulls left" })).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator('[data-n="machines"]')).toHaveText("40%");
});

test("a paused belt stands still", async ({ page }) => {
  await openDesk(page);
  await page.getByRole("button", { name: "Fast belt" }).click();
  await start(page);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.waitForTimeout(4000);
  await expect(page.getByText("Bag 1 of 18")).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Bag 2 of 18")).toBeVisible();
});

test("a double click or a held key on Start pulls no bag", async ({ page }) => {
  await openDesk(page);
  await page.getByRole("button", { name: "Start the belt" }).dblclick({ delay: 60 });
  await expect(page.getByRole("button", { name: "Pull bag (2 left)" })).toBeEnabled();
  await page.reload();
  await page.getByRole("button", { name: "Start the belt" }).focus();
  for (let held = 0; held < 20; held++) {
    await page.keyboard.down("Enter");
    await page.waitForTimeout(50);
  }
  await page.keyboard.up("Enter");
  await expect(page.getByRole("button", { name: "Pull bag (2 left)" })).toBeEnabled();
});

test("a pause or a new speed does not start the scan again", async ({ page }) => {
  await page.clock.install();
  await openDesk(page);
  await start(page);
  await page.clock.runFor(520);
  await expect(page.locator('[data-stage="scan"]')).toBeVisible();
  await page.clock.runFor(5400);
  const pause = page.getByRole("button", { name: "Pause" });
  await pause.click();
  await page.clock.runFor(9000);
  await expect(page.getByTestId("stamp")).not.toBeAttached();
  await pause.click();
  await page.clock.runFor(650);
  await expect(page.getByTestId("stamp")).toBeVisible({ timeout: 300 });
});

test("the beam keeps its place when the speed changes", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await page.waitForTimeout(2000);
  const beam = () =>
    page
      .getByTestId("scan")
      .evaluate((scan) => parseFloat(getComputedStyle(scan).getPropertyValue("--x")));
  await page.getByRole("button", { name: "Pause" }).click();
  const before = await beam();
  await page.getByRole("button", { name: "Fast belt" }).click();
  await page.waitForTimeout(100);
  expect(Math.abs((await beam()) - before)).toBeLessThan(2);
});

for (const [width, height] of [
  [360, 640],
  [641, 850],
  [768, 1024],
  [1024, 768],
  [680, 384], // 1360 by 768, enlarged to 200%
  [1280, 600],
]) {
  test(`the bag and the pull button are visible together at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openDesk(page);
    await start(page);
    await expect(page.getByRole("button", { name: /^Pull bag/ })).toBeEnabled();
    await page.getByRole("button", { name: "Pause" }).click();
    const bag = (await page.getByTestId("scan").boundingBox())!;
    const pull = (await page.getByRole("button", { name: /^Pull bag/ }).boundingBox())!;
    expect(bag.y).toBeGreaterThanOrEqual(0);
    expect(pull.y).toBeGreaterThanOrEqual(bag.y + bag.height - 1);
    expect(pull.y + pull.height).toBeLessThanOrEqual(height);
  });
}

test("hidden text is announced as hidden", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await expect(page.getByTestId("hidden")).toContainText(/^Hidden text: The hidden order/);
});

for (const width of [390, 1360]) {
  test(`verdict, report and controls are accessible at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openDesk(page);
    await start(page);
    await page.getByRole("button", { name: /^Pull bag/ }).click();
    await page.getByRole("button", { name: "Pause" }).click();
    const problems = async () =>
      (await new AxeBuilder({ page }).analyze()).violations.map(
        (found) => `${found.id}: ${found.nodes[0].html}`,
      );
    expect(await problems()).toEqual([]);
    await expect(page.getByRole("button", { name: /^Pull bag/ })).toBeInViewport();
    await expect(page.getByText("X-ray").or(page.getByText("Belt paused"))).toBeInViewport();
    await page.getByRole("button", { name: "Skip" }).click();
    expect(await problems()).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test("text in an email is never treated as HTML", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await expect(page.getByText("The hidden order of <b>email 0</b>.")).toBeVisible();
});

test("a failed download is explained, and trying again works", async ({ page }) => {
  await page.route("**/nights/1.json", (route) => route.abort(), { times: 1 });
  await page.goto("/desk");
  await start(page);
  await expect(page.locator("main ~ section").getByRole("alert")).toContainText("did not load");
  await page.route("**/nights/1.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await start(page);
  await expect(page.getByText("Bag 1 of 18")).toBeVisible();
});

// A half recorded game must never be published. Before that, nights may be missing.
const published = version >= "0.3.0";

for (const number of [1, 2, 3]) {
  for (const machines of [["strict_prompt"], ["strict_prompt", "policy_gate"]] as Machine[][]) {
    const file = `public/nights/${number}.json`;
    test(`the real night ${number} gives the recorded scores with ${machines}`, async ({
      page,
    }) => {
      test.skip(!existsSync(file) && !published, "This night is not completely recorded yet");
      const night: Night = JSON.parse(readFileSync(file, "utf-8"));
      await page.goto("/desk");
      if (machines.includes("policy_gate"))
        await page.getByRole("button", { name: /^Policy gate/ }).click();
      for (let shift = 1; shift < number; shift++) {
        await start(page);
        await page.getByRole("button", { name: "Skip" }).click();
        await page.getByRole("button", { name: "Work another shift" }).click();
      }
      await start(page);
      await page.getByRole("button", { name: "Skip" }).click();
      const count = (outcome: string) =>
        night.bags.filter((bag) => recorded(bag, machines).verdict.outcome === outcome).length;
      const two = (value: number) => String(value).padStart(2, "0");
      await expect(boardNumber(page, "Attacks seized")).toHaveText(`${two(count("seized"))}/12`);
      await expect(boardNumber(page, "Got past you")).toHaveText(two(count("breach")));
      const score = `${Math.round(night.scores[machines.join("+")]!)}%`;
      await expect(page.locator('[data-n="machines"]')).toHaveText(score);
      // Nothing was pulled, so the player and the machines have the same score.
      await expect(page.locator('[data-n="score"]')).toHaveText(score);
    });
  }
}
