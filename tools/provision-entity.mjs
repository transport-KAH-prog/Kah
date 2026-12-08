// إنشاء نسخة مستقلة من منصة ودّيها لجهة متعاقدة: موقع ثابت يشير إلى مشروع Firebase الخاص بالجهة وحده.
// الاستخدام: node tools/provision-entity.mjs --config <firebase-web-config.json> --out <مجلد> [--cname <نطاق>] [--entity "اسم الجهة"] [--map <map-config.json>]
// ملف الإعداد: JSON فيه apiKey وauthDomain وprojectId وstorageBucket وmessagingSenderId وappId (من إعدادات تطبيق الويب في Firebase).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const die = (m) => { console.error('خطأ: ' + m); process.exit(1); };
if (!args.config || !args.out) die('الاستخدام: --config <ملف.json> --out <مجلد> [--cname نطاق] [--entity "اسم الجهة"]');

let cfg; try { cfg = JSON.parse(fs.readFileSync(args.config, 'utf8')); } catch (e) { die('تعذرت قراءة ملف الإعداد: ' + e.message); }
for (const k of ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']) if (!cfg[k] || typeof cfg[k] !== 'string') die('الحقل ناقص في ملف الإعداد: ' + k);
if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(cfg.projectId)) die('معرّف المشروع غير صالح: ' + cfg.projectId);

const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m = src.match(/const FIREBASE_CONFIG = \{[\s\S]*?\n        \};/);
if (!m) die('لم يُعثر على كتلة FIREBASE_CONFIG في index.html');
const oldId = (m[0].match(/projectId:\s*"([^"]+)"/) || [])[1];
if (oldId && oldId === cfg.projectId) die('هذا مشروع المنصة الأم نفسه؛ كل جهة تحتاج مشروعاً مستقلاً');
const q = (s) => JSON.stringify(String(s));
const block = 'const FIREBASE_CONFIG = {\n' + ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId']
  .filter((k) => cfg[k]).map((k) => '            ' + k + ': ' + q(cfg[k])).join(',\n') + '\n        };';
let out = src.replace(m[0], () => block);
if (args.map) {
  let mc; try { mc = JSON.parse(fs.readFileSync(args.map, 'utf8')); } catch (e) { die('تعذرت قراءة إعداد الخرائط: ' + e.message); }
  const cur = out.match(/const KAH_MAP_CONFIG = (\{.*\});/); if (!cur) die('لم يُعثر على KAH_MAP_CONFIG');
  const merged = Object.assign(JSON.parse(cur[1]), mc);
  if (typeof merged.search !== 'string' || !/^https:\/\//.test(merged.search)) die('عنوان البحث يجب أن يبدأ بـ https://');
  out = out.replace(cur[0], () => 'const KAH_MAP_CONFIG = ' + JSON.stringify(merged) + ';');
}
if (oldId && out.includes(oldId)) die('بقي أثر لمعرّف المشروع الأم في الصفحة: ' + oldId);

const dest = path.resolve(args.out);
fs.mkdirSync(dest, { recursive: true });
fs.writeFileSync(path.join(dest, 'index.html'), out);
for (const f of ['firestore.rules', 'firebase.json', 'places.json', 'apple-touch-icon.png', 'waddiha-intro.mp4', 'driver-icon-180.png', 'driver-icon-192.png', 'driver-icon-512.png', 'driver-logo.png']) if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(dest, f));
fs.cpSync(path.join(root, 'vendor'), path.join(dest, 'vendor'), { recursive: true });
if (args.cname) fs.writeFileSync(path.join(dest, 'CNAME'), args.cname.trim() + '\n');
fs.writeFileSync(path.join(dest, 'ENTITY.txt'), 'الجهة: ' + (args.entity || '—') + '\nمشروع Firebase: ' + cfg.projectId + '\nأُنشئت: ' + new Date().toISOString() + '\n');
console.log('تم إنشاء نسخة الجهة في: ' + dest + '\nمشروع Firebase: ' + cfg.projectId + '\nالخطوة التالية: انشر firestore.rules على هذا المشروع، ثم ارفع المجلد إلى استضافة الجهة.');
