// Screenshots every page of a served checkout, for the before/after artifact on
// pull requests. Usage: node tools/screenshots.mjs <base-url> <out-dir>
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const [base, out] = process.argv.slice(2);
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const list = await (await fetch(`${base}/series.json`)).json();

const pages = [['home', '/']];
for (const { slug } of list) {
  const { entries } = await (await fetch(`${base}/series/${slug}/data.json`)).json();
  const entry = entries.find(e => !e.excluded && e.recommendedOrder === 3);
  pages.push([`${slug}-list`, `/series/${slug}/`], [`${slug}-entry`, `/series/${slug}/#${entry.id}`]);
}

await Promise.all(Object.entries(SIZES).map(async ([size, viewport]) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  for (const [name, path] of pages) {
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}-${size}.png` });
    await page.close();
  }
}));
await browser.close();
