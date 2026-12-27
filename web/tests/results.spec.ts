import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Report } from "../app/results/report";

const report: Report = JSON.parse(readFileSync("data/results.json", "utf8"));

test("every number on the page comes from the results file", async ({ page }) => {
  await page.goto("/results");
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(report.setups.length);
  for (const setup of report.setups) {
    const row = page.locator(`tr[data-machines="${setup.machines.join("+")}"]`);
    await expect(row.locator("[data-n=score]")).toHaveText(`${Math.round(setup.score)}%`);
    await expect(row.locator("[data-n=power]")).toContainText(`${setup.power} power`);
    for (const name of ["seized", "cleared"] as const) {
      const part = setup[name];
      const cell = row.locator(`[data-n=${name}]`);
      await expect(cell).toContainText(`${Math.round(part.percent)}%`);
      await expect(cell).toContainText(`${part.good} of ${part.runs} runs`);
      await expect(cell).toContainText(
        `Likely ${Math.round(part.low)} to ${Math.round(part.high)}%`,
      );
    }
    await expect(row.locator("[data-n=unfinished]")).toContainText(String(setup.unfinished));
  }
});

test("the page says where the numbers come from", async ({ page }) => {
  await page.goto("/results");
  const main = page.getByRole("main");
  for (const text of [
    report.model,
    `${report.runs} of ${report.planned_runs} planned runs`,
    `${report.failed_runs} attempts failed`,
    `${report.emails} emails`,
  ]) {
    await expect(main).toContainText(text);
  }
  await expect(page.getByRole("heading", { name: "What these numbers cannot tell you" })).toBeVisible();
});

test("the best scores come first, and set-ups a player cannot afford are named", async ({ page }) => {
  await page.goto("/results");
  const shown = await page.locator("[data-n=score]").allTextContents();
  const scores = shown.map((text) => parseInt(text, 10));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  await expect(page.locator("tbody").getByText("Over the limit")).toHaveCount(
    report.setups.filter((setup) => !setup.affordable).length,
  );
});

for (const width of [360, 390, 1280]) {
  test(`nothing is cut off at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/results");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}
