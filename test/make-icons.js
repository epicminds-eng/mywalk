// Draws the app icons from icons/icon.svg: node test/make-icons.js
// Writes icons/icon-180.png, icon-192.png and icon-512.png. Full bleed on purpose: the drawing fills the square with no rounded
// corners and no padding, because the phone masks the icon itself. test/icons.test.js calls render() again and compares pixels,
// so a PNG that was not drawn from the current SVG fails there.
const fs = require('fs'), path = require('path');
const { launch } = require('./pw');
const SIZES = [180, 192, 512];

// Draw the SVG text onto an n x n canvas in the browser and hand back the PNG bytes.
async function render(page, svgText, n) {
  const b64 = await page.evaluate(async ({ svg, n }) => {
    const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = n;
    c.getContext('2d').drawImage(img, 0, 0, n, n);
    return c.toDataURL('image/png').split(',')[1];
  }, { svg: svgText, n });
  return Buffer.from(b64, 'base64');
}
module.exports = { render, SIZES };

if (require.main === module) (async () => {
  const dir = path.join(__dirname, '..', 'icons'), src = path.join(dir, 'icon.svg');
  if (!fs.existsSync(src)) { console.error('FAIL icons/icon.svg is missing: nothing drawn'); process.exit(1); }
  const svg = fs.readFileSync(src, 'utf8'), browser = await launch(), page = await (await browser.newContext()).newPage();
  for (const n of SIZES) { fs.writeFileSync(path.join(dir, `icon-${n}.png`), await render(page, svg, n)); console.log('wrote', `icons/icon-${n}.png`); }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
