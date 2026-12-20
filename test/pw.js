// Loads Playwright for the UI tests. The browser and the playwright-core path are the ones pinned on this Mac in
// ~/.claude/skills/verify-viewports/config.json. If that file or either path is missing, nothing runs: exit 2.
const fs = require('fs'), os = require('os'), path = require('path');
const CFG = path.join(os.homedir(), '.claude', 'skills', 'verify-viewports', 'config.json');
const stop = (msg) => { console.error('ENVIRONMENT: ' + msg + '\nNothing was tested.'); process.exit(2); };

function config() {
  if (!fs.existsSync(CFG)) stop('missing ' + CFG);
  const c = JSON.parse(fs.readFileSync(CFG, 'utf8'));
  for (const k of ['chromium', 'playwrightCore']) if (!c[k] || !fs.existsSync(c[k])) stop(`config.json "${k}" does not exist: ${c[k]}`);
  return c;
}
async function launch() {
  const c = config(), { chromium } = require(c.playwrightCore);
  return chromium.launch({ executablePath: c.chromium, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}
// 390 is a touch phone at 2x; 1194 is a desktop window. Heights match the verify-viewports skill.
// 440 x 956 at 3x is the large iPhone the app is actually used on (its screenshots are 1320 px wide).
const VIEWS = {
  390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  440: { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  1194: { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 },
};
module.exports = { launch, VIEWS };
