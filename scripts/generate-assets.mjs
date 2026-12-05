#!/usr/bin/env node
/**
 * Social and install assets — generated with headless Chrome so the brand fonts
 * render exactly as designed.
 *
 * Why not rasterize `public/og-default.svg`: librsvg (behind sharp) has no access
 * to the project fonts, so it falls back to a serif and clips the right edge.
 * Chrome + local woff2 reproduces Archivo Black and Space Mono faithfully.
 *
 * Usage: npm run assets:generate   (Chrome must be installed)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public');
const TMP = join(ROOT, '.audit-tmp', 'assets');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

function chromePath() {
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) {
    console.error('Chrome not found. Set CHROME_PATH to the Chrome/Chromium binary.');
    process.exit(1);
  }
  return found;
}

const FONT_DISPLAY = pathToFileURL(
  resolve(ROOT, 'node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2')
).href;
const FONT_MONO = pathToFileURL(
  resolve(ROOT, 'node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2')
).href;

function page({ width, height, body, styles }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Archivo Black';src:url('${FONT_DISPLAY}') format('woff2');font-weight:400}
@font-face{font-family:'Space Mono';src:url('${FONT_MONO}') format('woff2');font-weight:400}
html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#f2ede4;color:#0a0a0a}
${styles}
</style></head><body>${body}</body></html>`;
}

const OG_STYLES = `
.frame{position:absolute;inset:24px;border:3px solid #0a0a0a}
.brand{position:absolute;left:60px;top:52px;font:400 96px 'Archivo Black';letter-spacing:-4px}
.kicker{position:absolute;left:64px;top:184px;font:400 18px 'Space Mono';letter-spacing:6px}
.tag{position:absolute;left:64px;top:330px;width:1072px;font:400 58px 'Archivo Black';letter-spacing:-2px;line-height:1.05}
.meta{position:absolute;left:64px;bottom:52px;font:400 16px 'Space Mono';letter-spacing:4px}
.dot{display:inline-block;width:18px;height:18px;background:#e63946;margin-right:12px}
`;

const OG_BODY = `
<div class="frame"></div>
<div class="brand">INK/PXL</div>
<div class="kicker">VOL. 001 / 2026 — MANGAS · CÓMICS · WEBTOONS</div>
<div class="tag">PÁGINAS QUE MUEVEN AL MUNDO.</div>
<div class="meta"><span class="dot"></span>LEE AHORA · INK/PXL</div>
`;

const ICON_STYLES = `
.plate{position:absolute;left:30px;top:30px;width:104px;height:104px;border:8px solid #0a0a0a;background:#ffb703}
.mark{position:absolute;left:44px;top:44px;width:104px;height:104px;border:8px solid #0a0a0a;background:#f2ede4}
.glyph{position:absolute;left:44px;top:44px;width:104px;height:104px;display:grid;place-items:center;font:400 64px 'Archivo Black';line-height:1}
`;

const ICON_BODY = `<div class="plate"></div><div class="mark"></div><div class="glyph">!</div>`;

async function capture(name, html, width, height) {
  const htmlPath = join(TMP, `${name}.html`);
  const pngPath = join(OUT, `${name}.png`);
  await writeFile(htmlPath, html, 'utf8');

  const result = spawnSync(
    chromePath(),
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--screenshot=${pngPath}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: 'inherit' }
  );

  if (result.status !== 0) {
    console.error(`Chrome failed for ${name} (exit ${result.status}).`);
    process.exit(1);
  }
  console.info(`wrote public/${name}.png`);
}

async function main() {
  if (!existsSync(TMP)) await mkdir(TMP, { recursive: true });
  await capture(
    'og-default',
    page({ width: 1200, height: 630, styles: OG_STYLES, body: OG_BODY }),
    1200,
    630
  );
  await capture(
    'apple-touch-icon',
    page({ width: 180, height: 180, styles: ICON_STYLES, body: ICON_BODY }),
    180,
    180
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
