/**
 * Draws the cards a fallen tree can turn over (TreeFind.tsx) into assets/game/cards: node scripts/build-find-cards.mjs
 * Needs a global playwright with Chromium (NODE_PATH=$(npm root -g)), and ffmpeg. The words and the hearts on a card are added by the game.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const art = (p) => `data:image/${p.endsWith('png') ? 'png' : 'webp'};base64,${readFileSync(join(root, 'assets/game', p)).toString('base64')}`;
const W = 600;
const H = 840;
const INK = '#2A1608';

const ART = { pine: art('pine-deep.png'), bright: art('pine-light.png'), stump: art('pine-stump.png'), troll: art('troll.png'), goblin: art('anim/goblin.webp') };
const LOOK = {
  goblin: { band: ['#C9402F', '#6E1512'], gem: ['#FF9A8A', '#C2182B'], sky: ['#3B1E4A', '#B5483C', '#FFB86B'], glow: '#FFD08A' },
  troll: { band: ['#C9402F', '#6E1512'], gem: ['#FF9A8A', '#C2182B'], sky: ['#1E2E4A', '#4B6A6C', '#C7D98A'], glow: '#E6F0A0' },
  coins: { band: ['#E0A32A', '#8A5306'], gem: ['#9BE0FF', '#1C78C8'], sky: ['#1F6E8C', '#6FC3B8', '#FFF0B0'], glow: '#FFF3B0' },
  treasure: { band: ['#8E55D6', '#3D1A78'], gem: ['#FFC0F0', '#C22A9A'], sky: ['#2A1660', '#7A46C2', '#FFD9A0'], glow: '#FFE9A0' },
  leaves: { band: ['#5FAE4A', '#22602B'], gem: ['#D6FFB0', '#3E9A2A'], sky: ['#4FA8C8', '#A8DCC0', '#F4F7C8'], glow: '#FBFFD8' },
};

const img = (href, x, y, w, h, extra = '') => `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;
const WINDOW = 'M62 210 Q62 62 300 62 Q538 62 538 210 L538 636 L62 636 Z';

function coin(x, y, r) {
  return `<g transform="translate(${x} ${y})"><ellipse cy="${r * 0.2}" rx="${r}" ry="${r}" fill="#8A5306" stroke="${INK}" stroke-width="6"/>
    <circle r="${r}" fill="url(#coin)" stroke="${INK}" stroke-width="6"/><circle r="${r * 0.72}" fill="none" stroke="#C98A12" stroke-width="${r * 0.1}"/>
    <path d="${star(r * 0.44, r * 0.2)}" fill="#C98A12"/><path d="M${-r * 0.62} ${-r * 0.35} A${r * 0.72} ${r * 0.72} 0 0 1 ${-r * 0.1} ${-r * 0.71}" stroke="#FFF7C8" stroke-width="${r * 0.12}" fill="none" stroke-linecap="round"/></g>`;
}
function star(R, r, n = 5) {
  return `M${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n - Math.PI / 2;
    const q = i % 2 ? r : R;
    return `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  }).join('L')}Z`;
}
const spark = (x, y, r) => `<path transform="translate(${x} ${y})" d="${star(r, r * 0.22, 4)}" fill="#FFFDE8" stroke="#F2C14E" stroke-width="2"/>`;
const leaf = (x, y, s, deg, fill, dark) =>
  `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})"><path d="M0 60 C-46 30 -44 -26 0 -66 C44 -26 46 30 0 60Z" fill="${fill}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
   <path d="M0 84 L0 -40 M0 30 L-22 10 M0 30 L22 10 M0 0 L-20 -20 M0 0 L20 -20" stroke="${dark}" stroke-width="6" stroke-linecap="round" fill="none"/></g>`;

function rays(x, y, color, alpha) {
  return `<g fill="${color}" opacity="${alpha}">${Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.1;
    return `<path d="M${x} ${y} L${x + Math.cos(a) * 700} ${y + Math.sin(a) * 700} L${x + Math.cos(a + 0.2) * 700} ${y + Math.sin(a + 0.2) * 700}Z"/>`;
  }).join('')}</g>`;
}

function chest() {
  const heap = [[205, 418], [255, 398], [305, 388], [355, 398], [400, 418], [230, 436], [285, 424], [335, 426], [380, 440], [310, 446], [262, 450]];
  const band = 'fill="url(#gold)" stroke="#2A1608" stroke-width="6"';
  return `<g transform="translate(0 40)">
    <path d="M150 360 Q150 212 300 212 Q450 212 450 360 Z" fill="#6B3A17" stroke="${INK}" stroke-width="8"/>
    <path d="M178 360 Q178 242 300 242 Q422 242 422 360 Z" fill="#35190A"/>
    <path d="M150 360 Q150 212 300 212 Q450 212 450 360 L424 360 Q424 240 300 240 Q176 240 176 360Z" ${band}/>
    ${heap.map(([x, y]) => coin(x, y - 14, 34)).join('')}
    <path d="M400 372 l26 -22 26 22 -26 36z" fill="#FF5C7A" stroke="${INK}" stroke-width="5"/><path d="M168 380 l22 -20 22 20 -22 32z" fill="#5CC8FF" stroke="${INK}" stroke-width="5"/>
    <path d="M136 420 H464 L450 556 H150 Z" fill="url(#wood)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M146 466 H456 M150 512 H452" stroke="#5A2E10" stroke-width="5"/>
    <path d="M136 420 H464 L461 446 H139 Z" ${band}/><path d="M186 446 h36 l4 110 h-34z M378 446 h36 l-6 110 h-34z" ${band}/>
    <rect x="266" y="426" width="68" height="76" rx="12" ${band}/><circle cx="300" cy="456" r="11" fill="${INK}"/><path d="M294 458 h12 l5 28 h-22z" fill="${INK}"/></g>`;
}

/** The painting inside the frame. */
function scene(kind) {
  const l = LOOK[kind];
  const pine = (x, y, w, dim, a = 1) => img(ART.pine, x, y, w, w * 1.86, `opacity="${a}" style="filter:brightness(${dim}) saturate(.7)"`);
  const woods = `<rect width="${W}" height="640" fill="url(#sky)"/>${rays(300, 330, l.glow, 0.2)}
    <circle cx="300" cy="330" r="250" fill="url(#glow)"/>
    ${pine(150, 190, 120, 0.75, 0.55)}${pine(330, 180, 125, 0.75, 0.55)}${pine(245, 220, 100, 0.75, 0.4)}
    ${pine(20, 90, 220, 0.5)}${pine(372, 80, 225, 0.5)}
    <path d="M40 520 Q300 440 560 520 V660 H40Z" fill="#3F7A3A"/><path d="M40 560 Q300 490 560 560 V660 H40Z" fill="#4F9444"/>
    ${pine(-60, 210, 200, 0.95)}${pine(465, 215, 200, 0.95)}`;
  const tufts = [[110, 610], [170, 628], [430, 626], [490, 606], [360, 632]].map(([x, y]) => `<path d="M${x - 16} ${y} l6 -28 8 18 6 -30 8 28 10 -18 2 30z" fill="#2F6B2F"/>`).join('');
  const stump = (x, y, w) => `<ellipse cx="${x + w / 2}" cy="${y + w * 0.86}" rx="${w * 0.56}" ry="${w * 0.1}" fill="rgba(10,30,12,.45)"/>${img(ART.stump, x, y, w, w * 0.94)}`;
  const cast = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.18}" fill="rgba(10,30,12,.5)"/>`;
  const inside = {
    goblin: () => {
      // One cell of its sheet, the spoon up.
      const s = 500;
      return `${stump(345, 455, 150)}${cast(288, 600, 130)}<svg x="${300 - s / 2 - 12}" y="${598 - s * 0.955}" width="${s}" height="${s}" viewBox="0 768 256 256">${img(ART.goblin, 0, 0, 2048, 1024)}</svg>`;
    },
    troll: () => `${stump(60, 460, 150)}${cast(310, 606, 170)}${img(ART.troll, 65, 148, 490, 490)}`,
    coins: () => `${stump(160, 400, 280)}${[[206, 372], [394, 372], [300, 350], [252, 262], [348, 262]].map(([x, y]) => coin(x, y, 54)).join('')}${spark(180, 220, 34)}${spark(430, 290, 26)}${spark(300, 170, 24)}`,
    treasure: () => `${cast(300, 598, 200)}${chest()}${spark(150, 260, 36)}${spark(460, 230, 30)}${spark(300, 180, 26)}${spark(470, 420, 22)}`,
    leaves: () =>
      `${stump(175, 400, 250)}${[[180, 210, 0.95, -35, '#8FD14F', '#3E8A2A'], [400, 190, 0.8, 40, '#F2C14E', '#A86A10'], [300, 300, 1.25, 12, '#6FBF4A', '#2F7A2A'], [150, 390, 0.75, 70, '#F08A3C', '#9A4310'], [452, 370, 0.95, -60, '#8FD14F', '#3E8A2A'], [330, 130, 0.55, -20, '#F08A3C', '#9A4310']].map((a) => leaf(...a)).join('')}
       <g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"><path d="M110 300 q40 -30 90 -6 q30 14 24 -14"/><path d="M360 440 q50 22 96 -8"/></g>`,
  }[kind]();
  return `<clipPath id="win"><path d="${WINDOW}"/></clipPath><g clip-path="url(#win)">${woods}${inside}${tufts}<path d="${WINDOW}" fill="none" stroke="rgba(20,8,0,.45)" stroke-width="26"/></g>`;
}

/** Gold scrolls in a corner, drawn for the top left. */
const corner = `<g fill="none" stroke="url(#gold)" stroke-width="8" stroke-linecap="round"><path d="M34 150 C34 88 60 78 78 96 C92 112 70 126 62 112"/><path d="M150 34 C88 34 78 60 96 78 C112 92 126 70 112 62"/></g>
  <circle cx="56" cy="56" r="27" fill="url(#gold)" stroke="${INK}" stroke-width="5"/><circle cx="56" cy="56" r="16" fill="url(#gem)" stroke="${INK}" stroke-width="3"/><circle cx="51" cy="50" r="5" fill="#fff" opacity=".9"/>`;
const corners = [[1, 1, 0, 0], [-1, 1, W, 0], [1, -1, 0, H], [-1, -1, W, H]].map(([sx, sy, x, y]) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${corner}</g>`).join('');

function defs(l) {
  const stops = (c) => c.map((v, i) => `<stop offset="${i / (c.length - 1)}" stop-color="${v}"/>`).join('');
  return `<defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">${stops(['#FFF0A8', '#E8B13A', '#9A640E', '#F6D46A', '#A86E10'])}</linearGradient>
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">${stops(l.band)}</linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops(l.sky)}</linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">${stops(['#B36B2C', '#7A4316'])}</linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">${stops(['#FFF6DA', '#EAD29A'])}</linearGradient>
    <radialGradient id="glow">${`<stop offset="0" stop-color="${l.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${l.glow}" stop-opacity="0"/>`}</radialGradient>
    <radialGradient id="gem" cx=".35" cy=".3">${stops(l.gem)}</radialGradient>
    <radialGradient id="coin" cx=".35" cy=".3">${stops(['#FFF3A6', '#F7C93B', '#E09A12'])}</radialGradient>
    <pattern id="weave" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M18 2 L34 18 L18 34 L2 18Z" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="3"/></pattern></defs>`;
}
const board = `<rect x="4" y="4" width="592" height="832" rx="46" fill="${INK}"/><rect x="11" y="11" width="578" height="818" rx="40" fill="url(#gold)"/>
  <rect x="25" y="25" width="550" height="790" rx="30" fill="url(#band)" stroke="${INK}" stroke-width="4"/><rect x="25" y="25" width="550" height="790" rx="30" fill="url(#weave)"/>`;

function face(kind) {
  return `${defs(LOOK[kind])}${board}${scene(kind)}
    <path d="${WINDOW}" fill="none" stroke="${INK}" stroke-width="22"/><path d="${WINDOW}" fill="none" stroke="url(#gold)" stroke-width="13"/>
    ${corners}
    <path d="M18 612 L78 624 V716 L18 728 L38 670Z M582 612 L522 624 V716 L582 728 L562 670Z" fill="#C9A45A" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M56 604 Q300 584 544 604 V700 Q300 680 56 700Z" fill="url(#paper)" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M72 618 Q300 599 528 618 M72 686 Q300 667 528 686" fill="none" stroke="#C9983A" stroke-width="4"/>
    ${kind === 'leaves' ? '' : `<rect x="128" y="722" width="344" height="78" rx="39" fill="${INK}" stroke="url(#gold)" stroke-width="8"/>`}`;
}

function back() {
  const l = { band: ['#1F6F78', '#0E2F45'], gem: ['#D9B8FF', '#7A32C8'], sky: ['#123', '#123'], glow: '#9BF0E0' };
  return `${defs(l)}${board}
    <rect x="58" y="58" width="484" height="724" rx="22" fill="none" stroke="url(#gold)" stroke-width="7"/><rect x="74" y="74" width="452" height="692" rx="14" fill="none" stroke="url(#gold)" stroke-width="3"/>
    <clipPath id="in"><rect x="76" y="76" width="448" height="688" rx="12"/></clipPath><g clip-path="url(#in)">${rays(300, 420, '#9BF0E0', 0.1)}</g>${corners}<circle cx="300" cy="420" r="260" fill="url(#glow)" opacity=".5"/>
    ${[0, 45, 90, 135].map((d) => `<rect x="150" y="270" width="300" height="300" fill="none" stroke="url(#gold)" stroke-width="5" transform="rotate(${d} 300 420)"/>`).join('')}
    <circle cx="300" cy="420" r="168" fill="${INK}"/><circle cx="300" cy="420" r="158" fill="url(#gold)"/><circle cx="300" cy="420" r="138" fill="#123F3C" stroke="${INK}" stroke-width="5"/>
    <clipPath id="disc"><circle cx="300" cy="420" r="136"/></clipPath><g clip-path="url(#disc)"><circle cx="300" cy="420" r="150" fill="url(#glow)"/>${img(ART.bright, 190, 292, 220, 268, 'preserveAspectRatio="xMidYMid meet"')}</g>
    <g fill="#FFFDE8" stroke="${INK}" stroke-width="4"><ellipse cx="277" cy="452" rx="19" ry="23"/><ellipse cx="323" cy="452" rx="19" ry="23"/></g><circle cx="282" cy="456" r="9"/><circle cx="328" cy="456" r="9"/>
    ${spark(300, 170, 40)}${spark(300, 670, 40)}${spark(120, 420, 24)}${spark(480, 420, 24)}`;
}

/** The die is carved from wood, and its picture is laid on by the game. */
const die = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E3A55C"/><stop offset="1" stop-color="#9A5A22"/></linearGradient>
  <radialGradient id="f"><stop offset="0" stop-color="#FFF8E2"/><stop offset="1" stop-color="#F0DBA8"/></radialGradient></defs>
  <rect x="6" y="10" width="228" height="226" rx="50" fill="${INK}"/><rect x="13" y="13" width="214" height="206" rx="44" fill="url(#w)"/>
  <path d="M30 60 Q34 32 62 28 H176" fill="none" stroke="#FFDDA6" stroke-width="8" stroke-linecap="round"/><circle cx="120" cy="116" r="84" fill="url(#f)" stroke="#6B3A17" stroke-width="7"/></svg>`;

const out = mkdtempSync(join(tmpdir(), 'cards-'));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
for (const [name, body] of [...Object.keys(LOOK).map((k) => [k, svg(face(k))]), ['back', svg(back())], ['die', die]]) {
  await page.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style>${body}`);
  await page.waitForTimeout(150);
  await page.locator('svg').first().screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(out, `${name}.png`), '-c:v', 'libwebp', '-quality', '88', join(root, 'assets/game/cards', `${name}.webp`)]);
}
await browser.close();
