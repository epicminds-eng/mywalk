// The icon PNGs are the current icons/icon.svg, drawn again and compared pixel by pixel: node test/icons.test.js   (ROOT=<dir> checks another copy)
// No file times: git does not keep them. A PNG left over from an older drawing, or an SVG edited without regenerating, differs here.
const fs = require('fs'), path = require('path');
const { render, SIZES } = require('./make-icons');
const { launch } = require('./pw');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
let fails = 0;
const ok = (c, msg) => { if (c) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg); } };

const src = path.join(ROOT, 'icons', 'icon.svg');
if (!fs.existsSync(src)) { console.log('  FAIL icons/icon.svg is missing\nNothing was tested.'); process.exit(1); }
const svg = fs.readFileSync(src, 'utf8');

(async () => {
  const browser = await launch(), page = await (await browser.newContext()).newPage();
  ok(SIZES.length > 0, `icons/icon.svg is drawn at ${SIZES.join(', ')} px`);
  for (const n of SIZES) {
    const file = path.join(ROOT, 'icons', `icon-${n}.png`);
    if (!fs.existsSync(file)) { ok(false, `icons/icon-${n}.png exists`); continue; }
    const fresh = await render(page, svg, n), kept = fs.readFileSync(file);
    const d = await page.evaluate(async ([a, b]) => {
      const px = async (b64) => { const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d'); x.drawImage(bmp, 0, 0); return { w: bmp.width, h: bmp.height, data: x.getImageData(0, 0, bmp.width, bmp.height).data }; };
      const A = await px(a), B = await px(b); let diff = 0, worst = 0;
      if (A.w === B.w && A.h === B.h) for (let i = 0; i < A.data.length; i += 4) { const m = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]), Math.abs(A.data[i + 3] - B.data[i + 3])); if (m) { diff++; if (m > worst) worst = m; } } else diff = -1;
      const al = (x, y) => A.data[(y * A.w + x) * 4 + 3];
      return { w: A.w, h: A.h, diff, worst, corners: [al(0, 0), al(A.w - 1, 0), al(0, A.h - 1), al(A.w - 1, A.h - 1)] };
    }, [kept.toString('base64'), fresh.toString('base64')]);
    ok(d.w === n && d.h === n, `icon-${n}.png is ${n} px square (${d.w} x ${d.h})`);
    ok(d.diff === 0, `icon-${n}.png is icons/icon.svg drawn at ${n} px, pixel for pixel` + (d.diff ? ` (${d.diff < 0 ? 'different size' : d.diff + ' pixels differ, worst by ' + d.worst})` : ''));
    ok(d.corners.every((v) => v === 255), `icon-${n}.png is opaque to its four corners: full bleed, no baked radius (${d.corners.join(', ')})`);
  }
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
