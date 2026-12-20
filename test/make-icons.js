// Draws the app icons from the page's own mark: node test/make-icons.js
// Reads the mark's three colours from index.html, scales the mark's geometry from its 34 px box, and writes icons/icon-<size>.png.
// Full-bleed on purpose: no rounded corners and no inset highlight, because the phone masks the icon itself.
const fs = require('fs'), path = require('path');
const { launch } = require('./pw');
const ROOT = path.join(__dirname, '..'), SIZES = [180, 192, 512];
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const tok = (name) => { const m = html.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`)); if (!m) { console.error(`FAIL no --${name} colour in index.html`); process.exit(1); } return m[1]; };
const asphalt = tok('asphalt'), paint = tok('paint'), stripe = tok('stripe');

// the mark as index.html draws it (.mark, .mark::before, .mark::after), every length as a multiple of u = size / 34
const page = (n) => `<!doctype html><meta charset="utf-8"><style>
  html, body { margin: 0; } body { width: ${n}px; height: ${n}px; overflow: hidden; }
  .mark { --u: ${n / 34}px; width: ${n}px; height: ${n}px; position: relative; overflow: hidden; background: linear-gradient(160deg, color-mix(in srgb, ${asphalt} 86%, #fff), ${asphalt} 62%); }
  .mark::before { content: ""; position: absolute; left: calc(21 * var(--u)); top: calc(-8 * var(--u)); width: calc(4.5 * var(--u)); height: calc(52 * var(--u)); background: ${paint}; transform: rotate(18deg); border-radius: calc(2 * var(--u)); }
  .mark::after { content: ""; position: absolute; left: calc(8 * var(--u)); top: calc(-8 * var(--u)); width: calc(2.5 * var(--u)); height: calc(52 * var(--u)); transform: rotate(18deg); background: repeating-linear-gradient(to bottom, ${stripe} 0 calc(7 * var(--u)), transparent calc(7 * var(--u)) calc(13 * var(--u))); }
</style><div class="mark"></div>`;

(async () => {
  const browser = await launch();
  fs.mkdirSync(path.join(ROOT, 'icons'), { recursive: true });
  for (const n of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: n, height: n }, deviceScaleFactor: 1 }), p = await ctx.newPage();
    await p.setContent(page(n));
    await p.screenshot({ path: path.join(ROOT, 'icons', `icon-${n}.png`), clip: { x: 0, y: 0, width: n, height: n } });
    await ctx.close(); console.log('wrote', `icons/icon-${n}.png`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
