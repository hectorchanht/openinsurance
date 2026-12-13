// Rebuild the installable icons from favicon.svg's artwork (design-lint T3, conv-411):
// the art sits centred on an opaque pure-black square — ~66% for the regular icons,
// ~55% for the maskable one (launchers crop to an ~80% safe-zone circle).
// Run: node scripts/icons.mjs   (needs Google Chrome; writes apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// favicon.svg's artwork without its rounded background: x 6..58, y 8.5..51 in its 64-unit box
const svg = readFileSync(join(root, 'favicon.svg'), 'utf8');
const art = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<rect[^>]*\/>/, '');
const BOX = { x0: 6, x1: 58, y0: 8.5, y1: 51 };
const cx = (BOX.x0 + BOX.x1) / 2, cy = (BOX.y0 + BOX.y1) / 2, span = Math.max(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0);

function page(size, cover) {
  const v = span / cover, x = cx - v / 2, y = cy - v / 2;
  return `<!DOCTYPE html><html><body style="margin:0;background:#000;overflow:hidden">` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${x} ${y} ${v} ${v}" style="display:block">` +
    `<rect x="${x}" y="${y}" width="${v}" height="${v}" fill="#000"/>${art}</svg></body></html>`;
}

const tmp = mkdtempSync(join(tmpdir(), 'oi-icons-'));
try {
  for (const [file, size, cover] of [['apple-touch-icon.png', 180, 0.66], ['icon-192.png', 192, 0.66], ['icon-512.png', 512, 0.66], ['icon-maskable-512.png', 512, 0.55]]) {
    const html = join(tmp, file + '.html');
    writeFileSync(html, page(size, cover));
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      `--window-size=${size},${size}`, `--screenshot=${join(root, file)}`, 'file://' + html], { stdio: 'ignore' });
    console.log('wrote', file);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
