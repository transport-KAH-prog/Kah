// نسخة احتياطية أسبوعية: تنسخ كل المجموعات إلى wk_<yyyymmdd>_<اسم> داخل المشروع نفسه (محمية بالقواعد)، وتحتفظ بآخر 4 نسخ.
// الاستخدام: node tests/weekly-backup.cjs <sa.json>   — لا تُطبع أسماء ولا بيانات، أعداد فقط (السجل عام).
const admin = require('firebase-admin');
const [, , keyFile] = process.argv;
admin.initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId: 'demo-waddiha' } : { credential: admin.credential.cert(require(require('path').resolve(keyFile))) });
const db = admin.firestore();
const KEEP = new Set(['kah_features', 'kah_system', 'kah_emergency', 'kah_places']);
const KEEP_N = 4;
(async () => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const all = (await db.listCollections()).map((c) => c.id);
  const src = all.filter((id) => !KEEP.has(id) && !id.startsWith('bk_') && !id.startsWith('wk_') && !id.startsWith('pre_'));
  let total = 0;
  for (const id of src) {
    const docs = (await db.collection(id).get()).docs; const dst = 'wk_' + stamp + '_' + id;
    for (let i = 0; i < docs.length; i += 400) { const b = db.batch(); docs.slice(i, i + 400).forEach((d) => b.set(db.collection(dst).doc(d.id), d.data())); await b.commit(); }
    total += docs.length;
  }
  console.log('backed up collections:', src.length, 'docs:', total, 'stamp:', stamp);
  const stamps = [...new Set(all.filter((id) => /^wk_\d{8}_/.test(id)).map((id) => id.slice(3, 11)))].sort();
  const stale = stamps.filter((s) => s !== stamp).slice(0, Math.max(0, stamps.filter((s) => s !== stamp).length - (KEEP_N - 1)));
  for (const s of stale) for (const id of all.filter((x) => x.startsWith('wk_' + s + '_'))) {
    const docs = (await db.collection(id).get()).docs;
    for (let i = 0; i < docs.length; i += 400) { const b = db.batch(); docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
  }
  console.log('old sets removed:', stale.length);
})().catch((e) => { console.error('failed:', e.message); process.exit(1); });
