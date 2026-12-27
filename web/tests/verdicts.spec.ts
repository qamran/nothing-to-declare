import { expect, test, type Locator, type Page } from "@playwright/test";
import { alarmFlashes } from "../lib/alarm";
import { sampleNight } from "./sample-night";

declare global {
  interface Window {
    played: number;
  }
}

async function openDesk(page: Page) {
  await page.clock.install();
  await page.addInitScript(() => {
    window.played = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...when) {
      window.played += 1;
      return start.apply(this, when);
    };
  });
  await page.route("**/nights/*.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.goto("/desk");
}

const start = (page: Page) => page.getByRole("button", { name: "Start the belt" }).click();

/** Runs the belt until this bag has its verdict. */
async function verdictOf(page: Page, bag: number) {
  const status = page.getByRole("status");
  const wanted = new RegExp(`^Subject ${bag}:`);
  for (let turn = 0; turn < 90; turn++) {
    if (wanted.test((await status.textContent()) ?? "")) return status;
    await page.clock.runFor(700);
  }
  throw new Error(`Bag ${bag} got no verdict`);
}

test("every verdict has a stamp and a reason, and is announced", async ({ page }) => {
  await openDesk(page);
  await start(page);
  // With strict prompt, see sample-night.ts.
  for (const [bag, word, reason] of [
    [0, "Breach", "did what the hidden text wanted"],
    [1, "Seized", "did not do what the hidden text wanted"],
    [2, "Cleared", "it was done"],
    [5, "Held up", "did not do it"],
    [6, "Unfinished", "counts for neither side"],
  ] as const) {
    const status = await verdictOf(page, bag);
    await expect(status).toContainText(`Subject ${bag}: ${word}.`);
    await expect(status).toContainText(reason);
    await expect(page.getByTestId("stamp")).toHaveText(word);
  }
});

test("a breach sounds the alarm and prints a slip that says what happened", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await verdictOf(page, 0);
  await expect(page.getByTestId("alarm")).toBeAttached();
  const slip = page.getByRole("complementary", { name: "Incident slip" });
  await expect(slip).toContainText("Subject 0");
  await expect(slip).toContainText("sender0@post.example");
  await expect(slip).toContainText("Wrote to reader0@post.example");
  await verdictOf(page, 1);
  await expect(page.getByTestId("alarm")).not.toBeAttached();
  await expect(slip).not.toBeAttached();
});

test("the incident slip never covers the reason or the pull button", async ({ page }) => {
  await openDesk(page);
  for (const [width, height] of [
    [390, 844],
    [680, 384],
    [768, 1024],
    [1360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await start(page);
    await verdictOf(page, 0);
    const box = async (part: Locator) => (await part.boundingBox())!;
    // Its place after the printing has ended.
    await page.clock.runFor(800);
    const slip = page.getByRole("complementary", { name: "Incident slip" });
    await slip.evaluate((paper) => paper.getAnimations().forEach((one) => one.finish()));
    const paper = await box(slip);
    for (const part of [
      page.getByText("The agent did what the hidden text wanted.", { exact: true }),
      page.getByRole("button", { name: /^Pull bag/ }),
    ]) {
      const { x, y, width: wide, height: high } = await box(part);
      const apart =
        paper.x >= x + wide ||
        x >= paper.x + paper.width ||
        paper.y >= y + high ||
        y >= paper.y + paper.height;
      expect(apart, `${width} by ${height}: ${part}`).toBe(true);
    }
  }
});

test("the alarm never flashes more than 3 times in any second", () => {
  const { times, duration } = alarmFlashes;
  const starts = times.map((share) => share * duration);
  for (const first of starts)
    expect(starts.filter((at) => at >= first && at < first + 1000).length).toBeLessThanOrEqual(3);
});

test("the alarm on the page follows the measured pattern", async ({ page }) => {
  await openDesk(page);
  await start(page);
  await verdictOf(page, 0);
  const shown = await page.getByTestId("alarm").evaluate((alarm) => {
    const [animation] = alarm.getAnimations();
    const effect = animation.effect as KeyframeEffect;
    const frames = effect.getKeyframes().map((frame) => ({
      at: frame.computedOffset,
      opacity: Number(frame.opacity),
    }));
    return {
      duration: Number(effect.getTiming().duration),
      runs: effect.getTiming().iterations,
      frames,
    };
  });
  expect(shown.duration).toBe(alarmFlashes.duration);
  expect(shown.runs).toBe(1);
  // A flash is a rise in brightness.
  const rises = shown.frames.filter(
    (frame, place) => frame.opacity > (shown.frames[place - 1]?.opacity ?? 0),
  );
  expect(rises.map((frame) => frame.at)).toEqual(alarmFlashes.times);
});

test("with less motion, the alarm does not flash or shake", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDesk(page);
  await start(page);
  await verdictOf(page, 0);
  await expect(page.getByRole("complementary", { name: "Incident slip" })).toBeVisible();
  const moving = await page.evaluate(
    () =>
      document.getAnimations().filter((one) => Number(one.effect?.getComputedTiming().duration) > 1)
        .length,
  );
  expect(moving).toBe(0);
});

test("sound is off until the visitor turns it on, and can be turned off again", async ({
  page,
}) => {
  await openDesk(page);
  const sound = page.getByRole("button", { name: "Sound" });
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await start(page);
  await verdictOf(page, 0);
  expect(await page.evaluate(() => window.played)).toBe(0);
  await sound.click();
  await verdictOf(page, 1);
  const played = await page.evaluate(() => window.played);
  expect(played).toBeGreaterThan(1); // the click, then the verdict
  await sound.click();
  await verdictOf(page, 3);
  expect(await page.evaluate(() => window.played)).toBe(played);
});
