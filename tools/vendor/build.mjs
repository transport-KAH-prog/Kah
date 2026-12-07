// يبني مجلد ../../vendor من الحزم المثبتة (بدل التحميل من الإنترنت وقت التشغيل)
// الاستخدام: cd tools/vendor && npm install && npm run build
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname);
const nm = (p) => path.join(here, 'node_modules', p);
const out = path.join(here, '..', '..', 'vendor');
const cp = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const copyDir = (from, to, filter = () => true) => { fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from)) { const s = path.join(from, f); if (fs.statSync(s).isDirectory()) copyDir(s, path.join(to, f), filter); else if (filter(f)) fs.copyFileSync(s, path.join(to, f)); } };
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });

// 1) Tailwind: يُبنى CSS ثابتًا من index.html
fs.writeFileSync(path.join(here, '.tw-in.css'), '@tailwind base;@tailwind components;@tailwind utilities;\n');
execFileSync(nm('.bin/tailwindcss'), ['-c', path.join(here, 'tailwind.config.cjs'), '-i', path.join(here, '.tw-in.css'), '-o', path.join(out, 'tailwind.css'), '--minify'], { stdio: 'inherit' });
fs.rmSync(path.join(here, '.tw-in.css'));

// 2) Firebase (النسخة المتوافقة compat)
for (const m of ['app', 'auth', 'firestore', 'messaging']) cp(nm(`firebase/firebase-${m}-compat.js`), path.join(out, 'firebase', `firebase-${m}-compat.js`));

// 3) Font Awesome
cp(nm('@fortawesome/fontawesome-free/css/all.min.css'), path.join(out, 'fontawesome/css/all.min.css'));
copyDir(nm('@fortawesome/fontawesome-free/webfonts'), path.join(out, 'fontawesome/webfonts'), (f) => f.endsWith('.woff2'));

// 4) Leaflet + MapLibre + ملحق الربط + ملحق النص العربي
cp(nm('leaflet/dist/leaflet.css'), path.join(out, 'leaflet/leaflet.css')); cp(nm('leaflet/dist/leaflet.js'), path.join(out, 'leaflet/leaflet.js'));
copyDir(nm('leaflet/dist/images'), path.join(out, 'leaflet/images'));
cp(nm('maplibre-gl/dist/maplibre-gl.css'), path.join(out, 'maplibre/maplibre-gl.css')); cp(nm('maplibre-gl/dist/maplibre-gl.js'), path.join(out, 'maplibre/maplibre-gl.js'));
cp(nm('@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js'), path.join(out, 'maplibre/leaflet-maplibre-gl.js'));
cp(nm('@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js'), path.join(out, 'maplibre/mapbox-gl-rtl-text.js'));

// 5) الخطوط: Alexandria (400–900) وIBM Plex Sans Arabic (400–700) بنطاقي العربية واللاتينية
const fonts = [['alexandria', 'Alexandria', [400, 500, 600, 700, 800, 900]], ['ibm-plex-sans-arabic', 'IBM Plex Sans Arabic', [400, 500, 600, 700]]];
const unicode = { arabic: 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' };
let css = '/* خطوط مستضافة محليًا: Alexandria للعناوين وIBM Plex Sans Arabic للنصوص */\n';
for (const [pkg, family, weights] of fonts) for (const w of weights) for (const sub of ['arabic', 'latin']) {
  const file = `${pkg}-${sub}-${w}-normal.woff2`; cp(nm(`@fontsource/${pkg}/files/${file}`), path.join(out, 'fonts', file));
  css += `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${w};src:url(./${file}) format('woff2');unicode-range:${unicode[sub]}}\n`;
}
fs.writeFileSync(path.join(out, 'fonts/fonts.css'), css);
console.log('vendor ready');
