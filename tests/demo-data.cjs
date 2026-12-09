// أدوات بيانات العرض. الاستخدام: node tests/demo-data.cjs <sa.json> <plan|backup|seed|restore>
// plan   : يعدّ ما سيتغير بلا كتابة (أعداد فقط، سجل Actions عام فلا تُطبع أسماء ولا أرقام).
// backup : ينسخ كل المجموعات إلى bk_<اسم> داخل المشروع نفسه (محمية بالقواعد: لا يصل إليها أي عميل).
// seed   : (بعد النسخ) يستبدل الأسماء والجوالات والبريد والتوقيع واسم المستشفى بقيم مختلقة في كل المستندات، ويبقي رموز الدخول.
// restore: يعيد كل شيء من النسخة الاحتياطية.
const admin = require('firebase-admin'), zlib = require('zlib');
const [, , keyFile, MODE] = process.argv;
if (MODE === 'names-scan' || MODE === 'names-fix') { process.argv[3] = MODE === 'names-fix' ? 'fix' : 'scan'; require('./names-sweep.cjs'); return; }
admin.initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: 'demo-waddiha' } : { credential: admin.credential.cert(require(require('path').resolve(keyFile))) });
const db = admin.firestore();
const KEEP = new Set(['kah_features', 'kah_system', 'kah_emergency', 'kah_places']); // لا تُمسّ ولا تُنسخ
const BK = 'bk_';
const NAMES = ['سلطان بن ناصر الحربي', 'خالد بن عمر الشهري', 'ماجد بن فيصل العتيبي', 'سعود بن تركي الدوسري', 'ناصر بن محمد الزهراني', 'عبدالله بن سعد القحطاني', 'يزيد بن حمد المطيري', 'راشد بن علي الغامدي', 'تركي بن بندر السبيعي', 'فواز بن مشعل العنزي', 'بدر بن ماجد الشمري', 'عمر بن صالح البقمي', 'حسام بن إبراهيم الجهني', 'وليد بن نايف الحارثي', 'أنس بن عادل الأحمدي', 'زياد بن رائد العمري', 'مشاري بن سلمان الرشيدي', 'نواف بن فهد القرني'];
const HOSP = [['مستشفى الملك عبدالعزيز بجدة', 'مستشفى الواحة التجريبي'], ['مستشفى الملك عبدالعزيز', 'مستشفى الواحة التجريبي'], ['تجمع جدة الصحي الأول', 'التجمع الصحي التجريبي']];
const PHONE = /(?:\+?966|0)5\d{8}/g, EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
function png() { // توقيع مختلق: خط منحنٍ بسيط
  const W = 300, H = 110, px = Buffer.alloc(W * H * 4, 0);
  const dot = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = Math.round(x) + dx, Y = Math.round(y) + dy; if (X >= 0 && X < W && Y >= 0 && Y < H) { const i = (Y * W + X) * 4; px[i] = 15; px[i + 1] = 23; px[i + 2] = 42; px[i + 3] = 255; } } };
  for (let t = 0; t <= 1; t += 0.0008) { const x = 20 + 260 * t, y = 60 + 28 * Math.sin(t * 17) * (1 - t * 0.5) - 20 * Math.sin(t * 5.5); dot(x, y); }
  const raw = Buffer.alloc((W * 4 + 1) * H); for (let y = 0; y < H; y++) { raw[y * (W * 4 + 1)] = 0; px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 6;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
const SIG = png();
async function cols() { return (await db.listCollections()).map((c) => c.id).filter((id) => !KEEP.has(id) && !id.startsWith(BK) && !id.startsWith('wk_') && !id.startsWith('pre_')); }
async function docsOf(id) { return (await db.collection(id).get()).docs; }
async function commit(ops) { for (let i = 0; i < ops.length; i += 400) { const b = db.batch(); ops.slice(i, i + 400).forEach((f) => f(b)); await b.commit(); } }
function build(usersDocs, privDocs, schedDocs) {
  const old = []; // الأسماء القديمة (لا تُطبع)
  const map = new Map(); let n = 0; const take = () => NAMES[n++ % NAMES.length] + (n > NAMES.length ? ' ' + Math.ceil(n / NAMES.length) : '');
  usersDocs.sort((a, b) => String(a.data().roleKey).localeCompare(String(b.data().roleKey)) || a.id.localeCompare(b.id));
  usersDocs.forEach((d) => { const nm = d.data().name; if (nm && !map.has(nm)) map.set(nm, take()); });
  const phones = new Map(); let pn = 0; const fakePhone = () => '05' + String(5000000 + 17 * (++pn)).padStart(8, '0');
  const mails = new Map(); let mn = 0;
  const rep = (s) => {
    let o = s; const base = [...map.entries()].sort((a, b) => b[0].length - a[0].length);
    for (const [a, b] of base) if (a.length >= 3) o = o.split(a).join(b);
    for (const [a, b] of HOSP) o = o.split(a).join(b);
    o = o.replace(PHONE, (m) => { const k = m.replace(/^\+?966/, '0'); if (!phones.has(k)) phones.set(k, fakePhone()); return phones.get(k); });
    o = o.replace(EMAIL, (m) => { if (!mails.has(m)) mails.set(m, 'demo' + (++mn) + '@example.com'); return mails.get(m); });
    return o;
  };
  const deep = (v, key) => {
    if (typeof v === 'string') { if (key === 'sig' && v.length > 200) return SIG; return rep(v); }
    if (Array.isArray(v)) return v.map((x) => deep(x, key));
    if (v && typeof v === 'object' && !(v.toDate || v._firestore)) { const o = {}; for (const k of Object.keys(v)) o[k] = deep(v[k], k); return o; }
    return v;
  };
  return { deep, map };
}
(async () => {
  const cs = await cols(); const total = {};
  if (MODE === 'restore') {
    const bks = (await db.listCollections()).map((c) => c.id).filter((id) => id.startsWith(BK) && id !== BK + 'meta');
    if (!bks.length) throw new Error('لا توجد نسخة احتياطية');
    for (const b of bks) { const col = b.slice(BK.length); const cur = await docsOf(col); const bak = await docsOf(b);
      await commit([...cur.map((d) => (x) => x.delete(d.ref)), ...bak.map((d) => (x) => x.set(db.collection(col).doc(d.id), d.data()))]); console.log('restored', col, bak.length); }
    return;
  }
  if (MODE === 'backup') {
    const meta = await db.collection(BK + 'meta').doc('state').get(); if (meta.exists) throw new Error('توجد نسخة احتياطية سابقة؛ لا تُستبدل. اطلب استعادتها أولاً.');
    for (const c of cs) { const ds = await docsOf(c); await commit(ds.map((d) => (x) => x.set(db.collection(BK + c).doc(d.id), d.data()))); total[c] = ds.length; }
    await db.collection(BK + 'meta').doc('state').set({ atMs: Date.now(), cols: Object.keys(total) });
    console.log('backup done:', JSON.stringify(total)); return;
  }
  if (MODE === 'seed' || MODE === 'plan') {
    if (MODE === 'seed') { const meta = await db.collection(BK + 'meta').doc('state').get(); if (!meta.exists) throw new Error('لا نسخة احتياطية؛ شغّل backup أولاً'); }
    const users = await docsOf('users'); const { deep, map } = build(users, [], []);
    let changed = 0, scanned = 0; const per = {};
    for (const c of cs) {
      const ds = await docsOf(c); const ops = [];
      for (const d of ds) { scanned++; const before = JSON.stringify(d.data()); const after = deep(d.data()); if (JSON.stringify(after) !== before) { changed++; per[c] = (per[c] || 0) + 1; if (MODE === 'seed') ops.push((x) => x.set(d.ref, after)); } }
      if (ops.length) await commit(ops);
    }
    console.log(MODE, '| names mapped:', map.size, '| scanned:', scanned, '| changed:', changed, '| per collection:', JSON.stringify(per));
    return;
  }
  throw new Error('وضع غير معروف');
})().catch((e) => { console.error('DEMO FAILED:', e.code || '', e.message); process.exit(1); });
