// قراءة فقط: أسماء الحقول وأنواعها (بلا قيم) في عينة من كل مجموعة، لبناء بيانات العرض بمخطط صحيح.
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(require(require('path').resolve(process.argv[2]))) });
const db = admin.firestore();
const ty = (v) => v === null ? 'null' : Array.isArray(v) ? 'array[' + v.length + ']' : typeof v === 'object' ? (v.toDate ? 'timestamp' : '{' + Object.keys(v).sort().map((k) => k + ':' + ty(v[k])).join(',') + '}') : typeof v === 'string' ? 'str' + (v.length > 200 ? '(long)' : '') : typeof v;
(async () => {
  for (const c of ['kah_requests', 'users', 'driver_private', 'kah_schedule', 'kah_driver_roster', 'kah_vehicle_checks', 'kah_leaves', 'kah_mr']) {
    const s = await db.collection(c).limit(40).get(); const shapes = new Set();
    s.forEach((d) => { const o = d.data(); shapes.add('{' + Object.keys(o).sort().map((k) => k + ':' + ty(o[k])).join(', ') + '}'); });
    console.log('== ' + c + ' (' + s.size + ' sampled, ' + shapes.size + ' shapes)');
    [...shapes].slice(0, 3).forEach((x) => console.log('  ' + x.slice(0, 1800)));
  }
})().catch((e) => { console.error('SHAPES FAILED:', e.code || '', e.message); process.exit(1); });
