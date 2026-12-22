// Takes pictures for a pull request: node tests/screenshots.mjs <folder> <page> [width ...]
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const [folder, page_, ...widths] = process.argv.slice(2);
const path = `/${page_}`;
const next = spawn(process.execPath, [
  "node_modules/next/dist/bin/next",
  "start",
  "--port",
  "3101",
]);
const browser = await chromium.launch({ channel: "chrome" });
try {
  await new Promise((ready) => next.stdout.on("data", (text) => /Ready/.test(text) && ready()));
  for (const width of widths.length ? widths.map(Number) : [390, 768, 1360]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    await page.goto(`http://localhost:3101${path}`, { waitUntil: "networkidle" });
    const name = path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home";
    await page.screenshot({ path: `${folder}/${name}-${width}.png` });
  }
} finally {
  await browser.close();
  next.kill();
}
