// قراءة فقط: عدد المستندات في كل مجموعة وعدد حسابات المستخدمين بحسب الدور — بلا أسماء ولا بيانات (سجل Actions عام).
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(require(require('path').resolve(process.argv[2]))) });
const db = admin.firestore();
(async () => {
  const cols = await db.listCollections();
  const rows = [];
  for (const c of cols) { const n = (await c.count().get()).data().count; rows.push([c.id, n]); }
  rows.sort((a, b) => b[1] - a[1]).forEach(([id, n]) => console.log(String(n).padStart(6), id));
  const users = await db.collection('users').get(); const by = {};
  users.forEach((d) => { const k = d.data().roleKey || '?'; by[k] = (by[k] || 0) + 1; });
  console.log('users by role:', JSON.stringify(by));
})().catch((e) => { console.error('STATUS FAILED:', e.code || '', e.message); process.exit(1); });
