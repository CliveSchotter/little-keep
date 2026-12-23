// Draws assets/game/backpack/*.png, the layers of the pack on a hero's back. Needs Playwright with its Chromium:
//   node scripts/build-backpack.mjs <folder whose node_modules has playwright>
// The hero looks right, so the pack hangs on the left. Every layer has the same 240 by 280 canvas: `inside`, then logs, then coins, then `bag`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const W = 240;
const H = 280;
const INK = '#2B180E';
const line = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;

const defs = `<defs>
  <linearGradient id="cloth" x1="0" x2="1"><stop offset="0" stop-color="#E2734A"/><stop offset=".5" stop-color="#C9512F"/><stop offset="1" stop-color="#8E3119"/></linearGradient>
  <linearGradient id="flap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DB9A55"/><stop offset="1" stop-color="#9A5826"/></linearGradient>
  <linearGradient id="bark" x1="0" x2="1"><stop offset="0" stop-color="#B9713A"/><stop offset=".5" stop-color="#96552A"/><stop offset="1" stop-color="#6B3818"/></linearGradient>
  <radialGradient id="gold" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF0A0"/><stop offset=".5" stop-color="#F8C93A"/><stop offset="1" stop-color="#D9951C"/></radialGradient>
</defs>`;

/** A log standing in the pack, by the middle of its top, how far it leans, and how wide it is. */
const log = ([x, y, lean, w]) => `<g transform="rotate(${lean} ${x} 200)">
  <path d="M${x - w / 2} ${y} V215 H${x + w / 2} V${y} Z" fill="url(#bark)" ${line}/>
  <path d="M${x - w / 5} ${y + 24} v26 M${x + w / 6} ${y + 34} v34" stroke="#5B2F14" stroke-width="4" stroke-linecap="round" fill="none"/>
  <ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${w / 3.1}" fill="#F0C98C" ${line}/>
  <ellipse cx="${x}" cy="${y}" rx="${w / 4.4}" ry="${w / 7.5}" fill="none" stroke="#BE8648" stroke-width="4"/>
</g>`;
/** In the order they go in, and painted from the back row to the front one. */
const LOGS = [[92, 66, -4, 40], [138, 48, 4, 40], [114, 28, 0, 40], [66, 84, -8, 36], [170, 76, 8, 38]];
const BACK_TO_FRONT = [2, 1, 0, 4, 3];

const coin = ([x, y, tilt]) => `<g transform="rotate(${tilt} ${x} ${y})"><ellipse cx="${x}" cy="${y + 5}" rx="20" ry="15" fill="#B87614" ${line}/>
  <ellipse cx="${x}" cy="${y}" rx="20" ry="15" fill="url(#gold)" ${line}/><ellipse cx="${x}" cy="${y}" rx="10" ry="7" fill="none" stroke="#D9951C" stroke-width="4"/></g>`;
/** Each heap, painted top to bottom. */
const HEAPS = [
  [[104, 132, -8], [140, 134, 10]],
  [[122, 118, 4], [84, 130, -14], [158, 130, 14], [120, 136, 0]],
  [[104, 106, -10], [142, 106, 12], [74, 126, -18], [122, 122, 4], [168, 126, 18], [98, 138, -6], [146, 138, 8]],
  [[122, 86, 4], [92, 102, -12], [152, 102, 12], [122, 108, 0], [70, 122, -20], [102, 124, -6], [142, 124, 8], [172, 122, 20], [80, 140, -8], [122, 140, 2], [162, 140, 10]],
];

const inside = `<path d="M150 118 q44 8 48 60" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="M150 118 q44 8 48 60" fill="none" stroke="#8A4C22" stroke-width="10" stroke-linecap="round"/>
  <ellipse cx="120" cy="142" rx="70" ry="22" fill="#4A2812" ${line}/>`;

// Red cloth with leather trims, so it stands out from the logs and the grass. The hero hides the right half, so what tells it is a pack is on the left.
const bag = `<path d="M50 142 C40 176 36 226 58 252 C76 272 164 272 182 252 C204 226 200 176 190 142 C170 162 70 162 50 142 Z" fill="url(#cloth)" ${line}/>
  <path d="M50 142 C70 162 170 162 190 142 L193 160 C170 182 70 182 47 160 Z" fill="url(#flap)" ${line}/>
  <path d="M45 188 C22 188 14 200 15 222 C16 244 28 254 52 250 C60 232 58 204 45 188 Z" fill="url(#cloth)" ${line}/>
  <path d="M46 186 C24 184 12 194 12 210 C28 218 44 216 57 208 C56 198 52 190 46 186 Z" fill="url(#flap)" ${line}/>
  <path d="M82 166 V262 H102 V169 Z" fill="url(#flap)" ${line}/>
  <rect x="77" y="196" width="30" height="24" rx="5" fill="url(#gold)" ${line}/><rect x="86" y="203" width="12" height="10" rx="2" fill="#7C431C"/>
  <path d="M116 206 H172 V246 C160 254 128 256 116 252 Z" fill="#D9623C" ${line}/>
  <path d="M62 184 C58 204 60 226 68 242" fill="none" stroke="#F7A27E" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;

const layers = {
  inside,
  bag,
  ...Object.fromEntries(LOGS.map((_, i) => [`logs-${i + 1}`, BACK_TO_FRONT.filter((k) => k <= i).map((k) => log(LOGS[k])).join('')])),
  ...Object.fromEntries(HEAPS.map((heap, i) => [`coins-${i + 1}`, heap.map(coin).join('')])),
};

const { chromium } = createRequire(resolve(process.argv[2] ?? '.') + '/')('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
mkdirSync('assets/game/backpack', { recursive: true });
for (const [name, art] of Object.entries(layers)) {
  await page.setContent(`<body style="margin:0;background:transparent"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${defs}${art}</svg></body>`);
  await page.screenshot({ path: `assets/game/backpack/${name}.png`, omitBackground: true });
}
await browser.close();
