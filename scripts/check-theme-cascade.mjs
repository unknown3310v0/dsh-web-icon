/**
 * Browser-level regression for host theme conflicts.
 *
 * The fixture models a hostile theme that hides DSH's native link <svg>,
 * hides all direct children of a link, and lowers their opacity. It then
 * asserts the plugin-owned glyph stays visible. Runs against a local Chrome
 * via headless `--dump-dom`, so it needs no browser automation dependency.
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LINK_ICON_CSS } from '../src/style.js';

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

const chrome = chromeCandidates.find((candidate) => existsSync(candidate));
if (chrome === undefined) {
  console.error('Chrome not found. Set CHROME_PATH to a Chrome/Chromium executable.');
  process.exit(2);
}

const fixture = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    /* A deliberately hostile theme: hide DSH's native icon, then hide and
       fade every direct child of every link. */
    body[data-dsh-claude-style] .linkIcon { display: none; }
    body[data-dsh-claude-style] a > svg { display: none !important; }
    body[data-dsh-claude-style] a > * { visibility: hidden; opacity: 0.4; }
  </style>
  <style>${LINK_ICON_CSS}</style>
</head>
<body data-dsh-claude-style="fixture">
  <div data-slot="conversation.chat.flow">
    <a href="https://example.com/" data-dsh-web-icon="ok"
       style="--dsh-web-icon-favicon: url('https://example.com/favicon.ico')">
      <svg class="linkIcon"></svg><span data-dsh-web-icon-glyph aria-hidden="true"></span>Example
    </a>
  </div>
  <pre id="result"></pre>
  <script>
    const anchor = document.querySelector('a');
    const svg = anchor.querySelector('svg');
    const glyph = anchor.querySelector('[data-dsh-web-icon-glyph]');
    const svgStyle = getComputedStyle(svg);
    const glyphStyle = getComputedStyle(glyph);
    document.getElementById('result').textContent = JSON.stringify({
      svgDisplay: svgStyle.display,
      glyphDisplay: glyphStyle.display,
      glyphVisibility: glyphStyle.visibility,
      glyphOpacity: glyphStyle.opacity,
      glyphWidth: glyphStyle.width,
      glyphHeight: glyphStyle.height,
      glyphBackground: glyphStyle.backgroundImage,
    });
  </script>
</body>
</html>`;

const directory = mkdtempSync(join(tmpdir(), 'dsh-web-icon-theme-'));
const pagePath = join(directory, 'fixture.html');
writeFileSync(pagePath, fixture);
const url = pathToFileURL(pagePath).href;

let result;
try {
  const profileDirectory = join(directory, 'chrome-profile');
  result = spawnSync(chrome, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${profileDirectory}`,
    '--virtual-time-budget=1500',
    '--dump-dom',
    url,
  ], { encoding: 'utf8', timeout: 30_000 });
  if (result.status !== 0 || !result.stdout.includes('id="result"')) {
    result = spawnSync(chrome, [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      `--user-data-dir=${profileDirectory}`,
      '--virtual-time-budget=1500',
      '--dump-dom',
      url,
    ], { encoding: 'utf8', timeout: 30_000 });
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}

if (result.status !== 0) {
  console.error('Chrome exited with status', result.status);
  console.error(result.stderr?.slice(0, 1000));
  process.exit(1);
}

const match = /<pre id="result">([\s\S]*?)<\/pre>/.exec(result.stdout);
if (match === null) {
  console.error('The fixture did not produce a result.');
  process.exit(1);
}

const observed = JSON.parse(match[1]);
const expected = {
  svgDisplay: 'none',
  glyphDisplay: 'inline-block',
  glyphVisibility: 'visible',
  glyphOpacity: '1',
};
const mismatches = Object.entries(expected)
  .filter(([key, value]) => observed[key] !== value)
  .map(([key, value]) => `${key}: expected ${JSON.stringify(value)}, got ${JSON.stringify(observed[key])}`);

if (!/^url\("https:\/\/example\.com\/favicon\.ico"\)$/.test(observed.glyphBackground)) {
  mismatches.push(`glyphBackground: unexpected ${JSON.stringify(observed.glyphBackground)}`);
}
for (const key of ['glyphWidth', 'glyphHeight']) {
  if (!(Number.parseFloat(observed[key]) > 0)) {
    mismatches.push(`${key}: expected a positive size, got ${JSON.stringify(observed[key])}`);
  }
}

if (mismatches.length > 0) {
  console.error('Theme-cascade check failed:');
  for (const mismatch of mismatches) console.error(' -', mismatch);
  console.error('Observed:', observed);
  process.exit(1);
}

console.log('Theme-cascade check passed:', JSON.stringify(observed));
