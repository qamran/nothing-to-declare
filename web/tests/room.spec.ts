import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const width of [360, 390, 768, 1360, 1920]) {
  test(`the desk fits and is accessible at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/desk");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inspector's desk");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"])
      .analyze();
    expect(violations.map((found) => `${found.id}: ${found.nodes[0].html}`)).toEqual([]);
  });
}

test("nothing moves when the visitor asks for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/desk");
  const moving = await page.evaluate(
    () =>
      document.getAnimations().filter((one) => Number(one.effect?.getTiming().duration) > 1).length,
  );
  expect(moving).toBe(0);
});

test("the page loads nothing from other sites", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (request) => hosts.add(new URL(request.url()).host));
  await page.goto("/desk", { waitUntil: "networkidle" });
  expect([...hosts]).toEqual(["localhost:3100"]);
});

test("the supervisor's note is typed on a typewriter", async ({ page }) => {
  await page.goto("/desk");
  const font = await page
    .getByLabel("Note from your supervisor")
    .evaluate((note) => getComputedStyle(note).fontFamily);
  expect(font).toContain("Courier Prime");
});
