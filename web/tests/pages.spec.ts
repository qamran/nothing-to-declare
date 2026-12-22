import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { version } from "../package.json";

const PAGES = ["/", "/desk", "/smuggle", "/handbook", "/how-its-built"];

test("one click on the entrance opens the desk, ready to start", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Start your shift/ }).click();
  await expect(page).toHaveURL("/desk");
  await expect(page.getByRole("button", { name: "Start the belt" })).toBeVisible();
});

test("the start button is visible on a phone without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("Start your shift")).toBeInViewport({ ratio: 1 });
});

test("the entrance shows the version", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toContainText(`version ${version}`);
});

test("every link on the site leads somewhere", async ({ page, request }) => {
  const seen = new Set<string>();
  const waiting = [...PAGES];
  while (waiting.length) {
    const path = waiting.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const answer = await page.goto(path);
    expect(answer?.status(), path).toBe(200);
    const links = await page
      .locator("a[href]")
      .evaluateAll((found) => found.map((link) => (link as HTMLAnchorElement).href));
    for (const link of links) {
      const { origin, pathname, hash } = new URL(link);
      if (origin !== new URL(page.url()).origin) {
        // Other sites are not opened by the tests. Only these two are linked.
        expect(link).toMatch(
          /^https:\/\/(github\.com\/qamran\/nothing-to-declare|aistudio\.google\.com\/apikey$)/,
        );
        continue;
      }
      if (hash && pathname === new URL(page.url()).pathname)
        await expect(page.locator(hash), link).toHaveCount(1);
      waiting.push(pathname);
    }
  }
  expect([...seen].sort()).toEqual(expect.arrayContaining([...PAGES].sort()));
  expect((await request.get("/no-such-page")).status()).toBe(404);
});

test("no page reports an error to the browser", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (answer) => answer.status() >= 400 && problems.push(answer.url()));
  for (const path of PAGES) await page.goto(path, { waitUntil: "networkidle" });
  // A headless browser does not ask for the icon by itself.
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /icon/);
  expect(problems).toEqual([]);
});

test("every page has its own title, description and a share image", async ({ page, request }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    titles.add(await page.title());
    const content = (name: string) =>
      page
        .locator(`meta[name="${name}"], meta[property="${name}"]`)
        .first()
        .getAttribute("content");
    descriptions.add((await content("description"))!);
    expect(await content("og:title")).toBe(await page.title());
    expect(await content("og:description")).toBe(await content("description"));
    const image = await request.get(new URL((await content("og:image"))!).pathname);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
  expect(titles.size).toBe(PAGES.length);
  expect(descriptions.size).toBe(PAGES.length);
});

for (const path of ["/", "/smuggle", "/handbook", "/how-its-built"])
  for (const width of [360, 1360])
    test(`${path} fits and is accessible at ${width} pixels`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((found) => `${found.id}: ${found.nodes[0].html}`)).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
