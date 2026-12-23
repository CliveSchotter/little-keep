// Draws assets/game/tabs/*.png from the SVGs in scripts/tab-icons. Needs Google Chrome and Playwright:
//   node scripts/build-tab-icons.mjs <folder whose node_modules has playwright>
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(resolve(process.argv[2] ?? '.') + '/')('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 160, height: 160 } });
for (const file of readdirSync('scripts/tab-icons')) {
  const svg = readFileSync(`scripts/tab-icons/${file}`, 'utf8').replace('<svg ', '<svg width="160" height="160" ');
  await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
  await page.screenshot({ path: `assets/game/tabs/${file.replace('.svg', '.png')}`, omitBackground: true });
}
await browser.close();
