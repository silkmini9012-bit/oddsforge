// build.mjs — src/ + assets/ → dist/index.html (single file, every asset inlined as base64, zero external requests)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');
const assetsDir = path.join(root, 'assets');
const out = path.join(root, 'dist');

const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(src, 'style.css'), 'utf8');

const order = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map((m) => m[1]);
if (!order.length) throw new Error('no scripts found in src/index.html');
const js = order.map((f) => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');

// assets: prefer .webp, then .png/.jpg; key = basename without extension
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const assets = {};
let bytes = 0;
if (fs.existsSync(assetsDir)) {
  // top level + one level of sub-folders (assets/battle/*.webp → keys hb_1, bb_1, fb_01 …)
  const walk = (dir, rel) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() && !rel ? walk(path.join(dir, d.name), d.name) : d.isFile() ? [path.join(rel, d.name)] : []);
  const files = walk(assetsDir, '').filter((f) => MIME[path.extname(f).toLowerCase()]).sort((a, b) => {
    const rank = (f) => (path.extname(f).toLowerCase() === '.webp' ? 0 : 1);
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  for (const f of files) {
    const key = path.basename(f, path.extname(f));
    if (assets[key]) continue;
    const buf = fs.readFileSync(path.join(assetsDir, f));
    bytes += buf.length;
    assets[key] = `data:${MIME[path.extname(f).toLowerCase()]};base64,${buf.toString('base64')}`;
  }
}

const safeJs = (s) => s.replace(/<\/script/gi, '<\\/script');
let doc = html
  .replace(/<!--BUILD:STYLE-->[\s\S]*?<!--\/BUILD:STYLE-->/, () => `<style>\n${css}\n</style>`)
  .replace(/<!--BUILD:SCRIPTS-->[\s\S]*?<!--\/BUILD:SCRIPTS-->/, () =>
    `<script>window.OF_ASSETS=${JSON.stringify(assets)};</script>\n<script>\n${safeJs(js)}\n</script>`);

// guard: no external references may survive in the shipped file
const ext = doc.match(/(?:src|href)\s*=\s*["'](?:https?:)?\/\/[^"']+/gi) || [];
const fetches = doc.match(/\bfetch\s*\(/g) || [];
if (ext.length || fetches.length) throw new Error('external reference in build: ' + ext.concat(fetches).join(', '));

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), doc);
console.log(`dist/index.html ${(doc.length / 1024).toFixed(0)} KB · ${Object.keys(assets).length} assets (${(bytes / 1024).toFixed(0)} KB raw) · ${order.length} scripts`);
