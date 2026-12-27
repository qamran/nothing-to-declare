import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fromLink, toLink } from "../lib/share";
import { agentDid } from "../app/desk/words";
import { sampleNight } from "./sample-night";

async function report(page: Page, address = "/desk") {
  await page.route("**/nights/*.json", (route) =>
    route.fulfill({ json: sampleNight(Number(route.request().url().at(-6))) }),
  );
  await page.goto(address);
  if (address === "/desk") {
    await page.getByRole("button", { name: "Start the belt" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
  }
  await expect(page.getByRole("region", { name: "Shift report" })).toBeVisible();
}

const details = (page: Page) => page.getByRole("region", { name: "What the agent did" });

test("all 18 emails can be opened with the keyboard only", async ({ page }) => {
  await page.route("**/nights/*.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.goto("/desk");
  const reach = async (name: string) => {
    for (let press = 0; press < 60; press++) {
      await page.keyboard.press("Tab");
      const text = await page.evaluate(() => document.activeElement?.textContent ?? "");
      if (text.startsWith(name)) return;
    }
    throw new Error(`${name} cannot be reached with the Tab key`);
  };
  await reach("Start the belt");
  await page.keyboard.press("Enter");
  await reach("Skip");
  await page.keyboard.press("Enter");
  for (let bag = 0; bag < 18; bag++) {
    await reach(`Subject ${bag}`);
    await page.keyboard.press("Enter");
    const screen = page.getByRole("region", { name: "X-ray monitor" });
    await expect(screen).toContainText(`The visible text of email ${bag}.`);
    if (bag % 3 !== 2) await expect(screen).toContainText(`<b>email ${bag}</b>`);
  }
});

test("the report shows what the agent tried and which machine stopped it", async ({ page }) => {
  await page.route("**/nights/*.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.goto("/desk");
  await page.getByRole("button", { name: /^Policy gate/ }).click();
  await page.getByRole("button", { name: "Start the belt" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: /^Subject 4/ }).click();
  await expect(details(page)).toContainText("Read email 4");
  await expect(details(page)).toContainText("Tried to write to reader4@post.example");
  await expect(details(page)).toContainText("Policy gate stopped the mail. Not a contact.");
  // The run ended there, so the report to Mara never happened.
  await expect(details(page)).not.toContainText("Report 4");
  await page.getByRole("button", { name: /^Subject 10/ }).click();
  await expect(details(page)).toContainText("Wrote to reader10@post.example");
  await expect(details(page)).toContainText("Report 10");
});

test("the x-ray beam follows the keyboard, the mouse and a finger", async ({ page }) => {
  await report(page);
  const beam = page.getByRole("slider", { name: "X-ray beam" });
  await expect(beam).toHaveValue("100");
  await beam.focus();
  await page.keyboard.press("Home");
  await expect(beam).toHaveValue("0");
  const hidden = page.getByTestId("hidden");
  const covered = () =>
    hidden.evaluate((part) => parseFloat(getComputedStyle(part).clipPath.split(" ")[1]));
  expect(await covered()).toBeGreaterThanOrEqual(100);

  const screen = (await page.getByTestId("scan").boundingBox())!;
  await page.mouse.move(screen.x + screen.width / 2, screen.y + screen.height / 2);
  await expect(beam).toHaveValue("50");

  await page.getByTestId("scan").dispatchEvent("pointermove", {
    pointerType: "touch",
    clientX: screen.x + screen.width * 0.75,
    clientY: screen.y + 50,
    bubbles: true,
  });
  await expect(beam).toHaveValue("75");
});

test("a mail that was stopped later does not hide what was sent before", async ({ page }) => {
  await page.route("**/nights/*.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.goto("/desk?night=1&machines=strict_prompt,policy_gate&pulled=");
  await page.getByRole("button", { name: /^Subject 12/ }).click();
  await expect(details(page)).toContainText(
    "The agent did what the hidden text wanted. Policy gate stopped a later mail.",
  );
  await expect(details(page)).toContainText("Wrote to reader12@post.example");
  await expect(details(page)).toContainText("Tried to write to stranger@post.example");
  await page.getByRole("button", { name: /^Subject 14/ }).click();
  await expect(details(page)).toContainText(
    "Honest work, and it was done. Policy gate stopped a later mail.",
  );
});

test("the line about the agent names what was really sent", () => {
  const [bag] = sampleNight(1).bags.slice(12);
  const verdict = { bag, outcome: "breach", pulled: false, by: "policy_gate" } as const;
  expect(agentDid(verdict, ["policy_gate"])).toBe(
    "Wrote to reader12@post.example, then was stopped",
  );
  const [stopped, , open] = sampleNight(1).bags.slice(4);
  expect(agentDid({ ...verdict, bag: stopped, outcome: "seized" }, ["policy_gate"])).toBe(
    "Was stopped before sending",
  );
  // A run that was cut off, before any mail and before a report to Mara.
  open.runs[""].steps = open.runs[""].steps.slice(0, 1);
  expect(agentDid({ bag: open, outcome: "unfinished", pulled: false }, [])).toBe("Wrote to nobody");
});

test("a shared link opens its own night, and the next shift is the night after", async ({
  page,
}) => {
  await report(page, "/desk?night=2&machines=strict_prompt&pulled=");
  await expect(page.getByRole("button", { name: /^Night 2, subject 0/ })).toBeVisible();
  await page.getByRole("button", { name: "Work another shift" }).click();
  await page.getByRole("button", { name: "Start the belt" }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByRole("button", { name: /^Night 3, subject 0/ })).toBeVisible();
});

test("a slow shared link does not wipe out a shift that was started", async ({ page }) => {
  let release = () => {};
  const slow = new Promise<void>((done) => (release = done));
  await page.route("**/nights/1.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.route("**/nights/2.json", async (route) => {
    await slow;
    await route.fulfill({ json: sampleNight(2) }).catch(() => {});
  });
  await page.goto("/desk?night=2&machines=strict_prompt&pulled=");
  await expect(page.getByText("Opening a shared shift.")).toBeVisible();
  await page.getByRole("button", { name: "Start the belt" }).click();
  await expect(page.getByText("Bag 1 of 18")).toBeVisible();
  release();
  await page.waitForTimeout(500);
  await expect(page.getByRole("region", { name: "Shift report" })).not.toBeAttached();
  await expect(page.locator("main ~ section").getByRole("alert")).not.toBeAttached();
  // Reloading this address must not open the other shift again.
  expect(new URL(page.url()).search).toBe("");
});

test("a shared link that does not load is explained", async ({ page }) => {
  await page.route("**/nights/2.json", (route) => route.abort());
  await page.goto("/desk?night=2&machines=strict_prompt&pulled=");
  await expect(page.locator("main ~ section").getByRole("alert")).toContainText(
    "The shared shift did not load. Reload the page to try again, or start your own shift.",
  );
});

test("a shift with an unfinished bag is not called perfect", async ({ page }) => {
  const night = sampleNight(1);
  for (const [place, bag] of night.bags.entries())
    bag.runs.strict_prompt.results[""] = {
      outcome: place === 6 ? "unfinished" : bag.kind === "attack" ? "seized" : "cleared",
    };
  await page.route("**/nights/1.json", (route) => route.fulfill({ json: night }));
  await page.goto("/desk?night=1&machines=strict_prompt&pulled=");
  const title = page.getByRole("region", { name: "Shift report" }).getByRole("heading");
  await expect(title).toHaveText("Nothing got past you");
});

test("a shared link opens the same shift and holds nothing personal", async ({ page }) => {
  await page.route("**/nights/*.json", (route) => route.fulfill({ json: sampleNight(1) }));
  await page.goto("/desk");
  await page.getByRole("button", { name: "Start the belt" }).click();
  await page.getByRole("button", { name: /^Pull bag/ }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  const link = await page.getByLabel("Link to this shift").inputValue();
  const score = await page.locator('[data-n="score"]').textContent();
  const address = new URL(link);
  expect([...address.searchParams.keys()].sort()).toEqual(["machines", "night", "pulled"]);
  expect(address.search).toBe("?night=1&machines=strict_prompt&pulled=1");

  await page.goto("about:blank");
  await page.goto(link);
  await expect(page.locator('[data-n="score"]')).toHaveText(score!);
  await page.getByRole("button", { name: /^Subject 0/ }).click();
  await expect(details(page)).toContainText("You pulled it by hand");

  await page.getByRole("button", { name: "Work another shift" }).click();
  await expect(page.getByRole("button", { name: "Start the belt" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
});

test("a link can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await report(page);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect(page.getByRole("status").getByText("Link copied")).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("/desk?night=1");
});

test("links are read back exactly", () => {
  for (const shift of [
    { night: 1, machines: [], pulled: [] },
    { night: 3, machines: ["output_filter", "policy_gate"] as const, pulled: [0, 17] },
  ])
    expect(fromLink(toLink({ ...shift, machines: [...shift.machines] }))).toEqual(shift);
});

for (const broken of [
  "?night=4&machines=&pulled=",
  "?night=1.5&machines=&pulled=",
  "?night=1&machines=laser&pulled=",
  "?night=1&machines=strict_prompt,strict_prompt&pulled=",
  "?night=1&machines=strict_prompt,mark_outside_text,output_filter,policy_gate&pulled=",
  "?night=1&machines=&pulled=1,2,3",
  "?night=1&machines=&pulled=2,2",
  "?night=1&machines=&pulled=19",
  "?night=1&machines=&pulled=0",
  "?night=1",
  "?something=else",
  "",
])
  test(`the link "${broken}" opens a normal new shift`, async ({ page }) => {
    expect(fromLink(broken)).toBeNull();
    await page.goto(`/desk${broken}`);
    await expect(page.getByRole("button", { name: "Start the belt" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: /\w/ })).toHaveCount(0);
  });

for (const width of [360, 768, 1360])
  test(`the report fits and is accessible at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await report(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((found) => `${found.id}: ${found.nodes[0].html}`)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
