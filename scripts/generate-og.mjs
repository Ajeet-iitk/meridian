// Renders the 1200×630 social share image from a small HTML composition.
// Usage: node scripts/generate-og.mjs
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'public', 'og-image.png');

const font = (file) =>
  `data:font/woff2;base64,${readFileSync(path.join(root, 'node_modules', file)).toString('base64')}`;

const serif = font('@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2');
const serifItalic = font('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2');
const sans = font('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2');
const mono = font('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2');

/** Half-hour availability shared with the live board's default Bengaluru view. */
const CITIES = [
  { name: 'Bengaluru', sub: 'India', tone: '#f2c14e', ink: '#2f2006', code: 'IN', work: [[18, 16]] },
  { name: 'London', sub: 'United Kingdom', tone: '#7bc4a4', ink: '#0b2a1e', code: 'GB', work: [[29, 16]] },
  {
    name: 'New York',
    sub: 'United States',
    tone: '#84b3e3',
    ink: '#0b2138',
    code: 'US',
    work: [
      [0, 7],
      [39, 9],
    ],
  },
  { name: 'Dubai', sub: 'UAE', tone: '#e47a5e', ink: '#2e0f08', code: 'AE', work: [[21, 16]] },
];

const SLOTS = 48;
const SELECTED_START = 32;
const SELECTED_LEN = 2;

function inWork(city, slot) {
  return city.work.some(([start, len]) => slot >= start && slot < start + len);
}

function stateFor(city, slot) {
  if (inWork(city, slot)) return 'work';
  const hour = slot / 2;
  return hour >= 22 || hour < 6 ? 'sleep' : 'off';
}

const axis = ['00', '06', '12', '18', '24']
  .map((label, index) => `<span style="grid-column:${index * 12 + 1} / span 12">${label}</span>`)
  .join('');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: 'Instrument Serif'; font-style: normal; font-weight: 400; src: url(${serif}) format('woff2'); }
  @font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url(${serifItalic}) format('woff2'); }
  @font-face { font-family: 'Manrope'; font-style: normal; font-weight: 200 800; src: url(${sans}) format('woff2'); }
  @font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 100 800; src: url(${mono}) format('woff2'); }

  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative;
    font-family: 'Manrope', sans-serif;
    color: #172a25;
    background: #f5efe3;
  }
  .glow-a {
    position: absolute; top: -260px; right: -180px; width: 720px; height: 720px; border-radius: 50%;
    background: radial-gradient(circle, rgba(240,183,94,.48), rgba(240,183,94,0) 66%);
  }
  .glow-b {
    position: absolute; bottom: -320px; left: -180px; width: 640px; height: 640px; border-radius: 50%;
    background: radial-gradient(circle, rgba(112,168,148,.32), rgba(112,168,148,0) 68%);
  }
  .grain {
    position: absolute; inset: 0; opacity: .5;
    background-image: radial-gradient(rgba(23,42,37,.11) 1px, transparent 1.2px);
    background-size: 18px 18px;
    mask-image: linear-gradient(110deg, rgba(0,0,0,.6), transparent 55%);
  }

  header.top {
    position: absolute; top: 44px; left: 64px; right: 64px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand svg { width: 46px; height: 46px; color: #0f2a25; }
  .brand span { font-family: 'Instrument Serif', serif; font-size: 38px; line-height: 1; letter-spacing: -.01em; transform: translateY(-2px); }
  .top-note {
    font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; letter-spacing: .18em;
    text-transform: uppercase; color: #40524c;
  }

  .copy { position: absolute; top: 136px; left: 64px; width: 590px; }
  .eyebrow {
    display: flex; align-items: center; gap: 10px; margin: 0 0 20px;
    font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: 700;
    letter-spacing: .19em; text-transform: uppercase; color: #a9381f;
  }
  .eyebrow::before { content: ''; width: 30px; height: 2px; border-radius: 2px; background: #d74e32; }
  h1 {
    margin: 0; font-family: 'Instrument Serif', serif; font-weight: 400;
    font-size: 91px; line-height: .93; letter-spacing: -.018em; color: #172a25;
  }
  h1 em { position: relative; display: inline-block; font-style: italic; color: #d74e32; }
  h1 em svg { position: absolute; left: 2%; bottom: -.13em; width: 97%; height: .24em; color: #d99a2f; }
  .lede {
    margin: 24px 0 0; max-width: 505px; font-size: 19.5px; line-height: 1.58; font-weight: 500;
    color: #40524c;
  }
  .chips { display: flex; gap: 9px; margin-top: 24px; }
  .chip {
    display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 15px;
    border: 1px solid rgba(23,42,37,.18); border-radius: 999px;
    font-size: 12.5px; font-weight: 700; color: #172a25; background: rgba(255,253,248,.62);
  }
  .chip i { width: 7px; height: 7px; border-radius: 50%; background: #2c9a68; }
  .chip.alt i { background: #d74e32; }

  .card {
    position: absolute; top: 100px; left: 686px; width: 450px; height: 472px;
    padding: 27px 26px 24px; border-radius: 32px; overflow: hidden; color: #f8f4ea;
    background:
      radial-gradient(340px 190px at 92% -6%, rgba(229,241,105,.18), transparent 70%),
      radial-gradient(300px 200px at -8% 108%, rgba(215,78,50,.2), transparent 70%),
      #0f2a25;
    box-shadow: 0 0 0 1px rgba(15,42,37,.1), 0 38px 70px -34px rgba(9,33,27,.62);
  }
  .card-top { display: flex; align-items: center; justify-content: space-between; }
  .kicker {
    display: flex; align-items: center; gap: 8px; font-family: 'JetBrains Mono', monospace;
    font-size: 10px; font-weight: 700; letter-spacing: .17em; text-transform: uppercase; color: #e5f169;
  }
  .kicker::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #e5f169; box-shadow: 0 0 0 4px rgba(229,241,105,.15); }
  .best {
    display: inline-flex; align-items: center; gap: 5px; height: 25px; padding: 0 10px;
    border-radius: 999px; background: #e5f169; color: #22300d;
    font-size: 9.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase;
  }
  .time {
    display: flex; align-items: baseline; gap: 9px; margin-top: 14px;
    font-family: 'JetBrains Mono', monospace; font-size: 41px; font-weight: 600;
    line-height: 1.05; letter-spacing: -.055em; color: #f8f4ea; font-variant-numeric: tabular-nums;
  }
  .time b { font-weight: 500; color: #e5f169; letter-spacing: 0; }
  .sub { margin-top: 8px; font-size: 12.5px; font-weight: 500; color: rgba(248,244,234,.66); }
  .sub b { color: rgba(248,244,234,.9); font-weight: 700; }

  .matrix {
    display: grid; grid-template-columns: 91px minmax(0, 1fr); column-gap: 10px;
    margin-top: 22px; padding-top: 15px; border-top: 1px dashed rgba(248,244,234,.18);
  }
  .axis {
    grid-column: 2; display: grid; grid-template-columns: repeat(48, minmax(0, 1fr));
    height: 20px; margin-bottom: 5px; font-family: 'JetBrains Mono', monospace;
    font-size: 8.5px; font-weight: 500; color: rgba(248,244,234,.5); letter-spacing: .02em;
  }
  .axis span { padding-left: 2px; white-space: nowrap; }
  .labels { grid-column: 1; display: flex; flex-direction: column; gap: 8px; }
  .row-label { display: flex; align-items: center; gap: 7px; height: 35px; }
  .stamp {
    display: inline-grid; place-items: center; flex: none; width: 25px; height: 25px; border-radius: 8px;
    font-size: 8.5px; font-weight: 800; letter-spacing: .03em;
  }
  .row-name { font-size: 11.5px; font-weight: 700; color: #f8f4ea; white-space: nowrap; }
  .rows { position: relative; grid-column: 2; display: flex; flex-direction: column; gap: 8px; }
  .row-cells { display: grid; grid-template-columns: repeat(48, minmax(0, 1fr)); gap: 2px; height: 35px; }
  .cell { display: block; height: 100%; border-radius: 3px; }
  .cell.work { background: linear-gradient(180deg, #c3e6ce 0%, #98cdab 100%); box-shadow: inset 0 1px 0 rgba(255,255,255,.35); }
  .cell.off { background: rgba(248,244,234,.145); }
  .cell.sleep { background: rgba(248,244,234,.048); }
  .cell.selected { box-shadow: inset 0 0 0 1.5px #e5f169; }
  .band {
    position: absolute; top: -4px; bottom: -4px; left: 66.667%; width: 4.167%;
    border: 2px solid #e5f169; border-radius: 9px; background: rgba(229,241,105,.1);
    box-shadow: 0 0 0 1px rgba(15,42,37,.7), 0 10px 22px -10px rgba(0,0,0,.7);
  }

  .legend {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    margin-top: 18px; padding-top: 14px; border-top: 1px dashed rgba(248,244,234,.16);
    font-size: 10px; font-weight: 500; color: rgba(248,244,234,.68); white-space: nowrap;
  }
  .legend-group { display: flex; align-items: center; gap: 13px; }
  .legend-item { display: inline-flex; align-items: center; gap: 5px; }
  .sw { width: 10px; height: 10px; border-radius: 3px; }
  .sw.work { background: linear-gradient(180deg, #c3e6ce 0%, #98cdab 100%); }
  .sw.off { background: rgba(248,244,234,.24); }
  .sw.sleep { background: rgba(248,244,234,.09); box-shadow: inset 0 0 0 1px rgba(248,244,234,.18); }
  .legend-note { font-family: 'JetBrains Mono', monospace; font-size: 8.5px; letter-spacing: .08em; text-transform: uppercase; color: rgba(229,241,105,.82); }

  .foot {
    position: absolute; left: 64px; bottom: 27px;
    font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 500;
    letter-spacing: .08em; color: #596861;
  }
</style>
</head>
<body>
  <div class="glow-a"></div>
  <div class="glow-b"></div>
  <div class="grain"></div>

  <header class="top">
    <div class="brand">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <rect width="44" height="44" rx="14" fill="currentColor"/>
        <circle cx="22" cy="22" r="11.5" fill="none" stroke="#F8F4EA" stroke-width="2.2"/>
        <ellipse cx="22" cy="22" rx="5.2" ry="11.5" fill="none" stroke="#F8F4EA" stroke-width="2.2"/>
        <path d="M10.5 22h23" fill="none" stroke="#F8F4EA" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="22" cy="22" r="3" fill="#E6F26B"/>
      </svg>
      <span>meridian</span>
    </div>
    <div class="top-note">Global meeting planner · Open source</div>
  </header>

  <section class="copy">
    <p class="eyebrow">Private by design</p>
    <h1>Find a time<br/>that works<br/><em>everywhere.<svg viewBox="0 0 320 22" preserveAspectRatio="none" aria-hidden="true"><path d="M4 15C56 6 112 5 162 9c50 4 98 8 154 1" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg></em></h1>
    <p class="lede">Line up your team&rsquo;s day, spot the hours that overlap, and send an invite everyone can actually make.</p>
    <div class="chips">
      <span class="chip"><i></i>No sign-up, no tracking</span>
      <span class="chip alt"><i></i>Free &amp; open source</span>
    </div>
  </section>

  <section class="card">
    <div class="card-top">
      <span class="kicker">Your invite · Tue 5 Jan</span>
      <span class="best">Best match</span>
    </div>
    <div class="time">16:00 <b>→</b> 17:00</div>
    <div class="sub"><b>Bengaluru time</b> · 4 cities · 3 in work hours</div>

    <div class="matrix">
      <div class="axis">${axis}</div>
      <div class="labels">
        ${CITIES.map(
          (city) =>
            `<div class="row-label"><span class="stamp" style="background:${city.tone};color:${city.ink}">${city.code}</span><span class="row-name">${city.name}</span></div>`,
        ).join('')}
      </div>
      <div class="rows">
        ${CITIES.map(
          (city) =>
            `<div class="row-cells">${Array.from({ length: SLOTS }, (_, slot) => {
              const kind = stateFor(city, slot);
              const selected = slot >= SELECTED_START && slot < SELECTED_START + SELECTED_LEN;
              return `<i class="cell ${kind}${selected ? ' selected' : ''}"></i>`;
            }).join('')}</div>`,
        ).join('')}
        <div class="band"></div>
      </div>
    </div>

    <div class="legend">
      <div class="legend-group">
        <span class="legend-item"><span class="sw work"></span>In work hours</span>
        <span class="legend-item"><span class="sw off"></span>Off hours</span>
        <span class="legend-item"><span class="sw sleep"></span>Asleep</span>
      </div>
      <span class="legend-note">Pick · Drag · Share</span>
    </div>
  </section>

  <div class="foot">YOUR PLAN STAYS IN YOUR BROWSER · NO ACCOUNT REQUIRED</div>
</body>
</html>`;

const tmpHtml = path.join(root, 'scripts', '.og-poster.tmp.html');
writeFileSync(tmpHtml, html, 'utf8');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: outFile, type: 'png' });
  console.log(`Wrote ${path.relative(root, outFile)} (1200×630)`);
} finally {
  await browser.close();
  unlinkSync(tmpHtml);
}
