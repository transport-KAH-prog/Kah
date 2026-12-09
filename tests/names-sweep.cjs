// يفحص/يصحّح بقايا الأسماء الحقيقية في بيانات Firestore. الاستخدام: names-sweep.cjs <sa.json> scan|fix
// السجل عام: يُطبع عدد الوثائق والحقول فقط، ولا يُطبع أي اسم أو قيمة. قبل التصحيح تُنسخ الوثائق إلى pre_<تاريخ>_<مجموعة>.
const admin = require('firebase-admin');
const { PAIRS, EXACT } = require('../tools/name-map.cjs');
const [, , keyFile, MODE] = process.argv;
admin.initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: 'demo-waddiha' } : { credential: admin.credential.cert(require(require('path').resolve(keyFile))) });
const db = admin.firestore();
const SKIP = (id) => id.startsWith('bk_') || id.startsWith('wk_') || id.startsWith('pre_');
function walk(v, col, key, st) {
  if (typeof v === 'string') {
    if (col === 'kah_system' && EXACT[v.trim()] && key !== 'updatedBy') { st.n++; return EXACT[v.trim()]; }
    let o = v; for (const [a, b] of PAIRS) if (o.includes(a)) o = o.split(a).join(b);
    if (o !== v) st.n++; return o;
  }
  if (Array.isArray(v)) return v.map((x) => walk(x, col, key, st));
  if (v && typeof v === 'object' && v.constructor === Object) { const r = {}; for (const k of Object.keys(v)) r[k] = walk(v[k], col, k, st); return r; }
  return v;
}
(async () => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const cols = (await db.listCollections()).map((c) => c.id).filter((id) => !SKIP(id));
  let docsHit = 0, fields = 0;
  for (const col of cols) {
    const snap = await db.collection(col).get(); let h = 0, f = 0; const batch = []; 
    for (const d of snap.docs) {
      const st = { n: 0 }; const out = walk(d.data(), col, '', st);
      if (st.n) { h++; f += st.n; batch.push([d, out]); }
    }
    if (h) console.log(col + ': docs ' + h + ' fields ' + f);
    docsHit += h; fields += f;
    if (MODE === 'fix' && batch.length) {
      for (let i = 0; i < batch.length; i += 200) {
        const b = db.batch();
        batch.slice(i, i + 200).forEach(([d, out]) => { b.set(db.collection('pre_' + stamp + '_' + col).doc(d.id), d.data()); b.set(d.ref, out); });
        await b.commit();
      }
    }
  }
  console.log((MODE === 'fix' ? 'fixed' : 'found') + ': collections ' + cols.length + ' docs ' + docsHit + ' fields ' + fields);
})().catch((e) => { console.error('failed:', e.message); process.exit(1); });
