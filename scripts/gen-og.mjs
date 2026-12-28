// Generate a 1200x630 Open Graph card from an HTML template using Playwright.
// Run after npm ci and npx playwright install chromium:
//   node scripts/gen-og.mjs                               the site card: og-template.html -> public/og-image.png
//   node scripts/gen-og.mjs <template.html> <output.png>  any other card, paths relative to the repository root
//   npm run og:book                                       the book's card: og-book.html -> public/og/<book slug>.png

import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const [template = "scripts/og-template.html", output = "public/og-image.png"] = process.argv.slice(2);
const templatePath = resolve(root, template);
const outputPath = resolve(root, output);

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
const page = await ctx.newPage();
await page.goto(`file://${templatePath}`);
await page.waitForLoadState("networkidle");
await page.screenshot({ path: outputPath, type: "png", omitBackground: false });
await browser.close();

console.log(`✓ wrote ${outputPath}`);
