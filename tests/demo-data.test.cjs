// اختبار أداة بيانات العرض على محاكي Firestore: خطة ← نسخ احتياطي ← استبدال ← استعادة.
const admin = require('firebase-admin'); const { execFileSync } = require('child_process'); const path = require('path'); const assert = require('assert');
admin.initializeApp({ projectId: 'demo-waddiha' }); const db = admin.firestore();
const run = (m) => execFileSync('node', [path.join(__dirname, 'demo-data.cjs'), 'x', m], { env: process.env, encoding: 'utf8' });
const SIG = 'data:image/png;base64,' + 'A'.repeat(400);
(async () => {
  await db.collection('users').doc('u1').set({ accId: 'u1', roleKey: '1020', name: 'اسم حقيقي أول', status: 'active', suspendedUntilMs: 0 });
  await db.collection('users').doc('u2').set({ accId: 'u2', roleKey: '4050', name: 'سائق ثاني', driverId: 'd1', status: 'active', suspendedUntilMs: 0 });
  await db.collection('driver_private').doc('d1').set({ phone: '0551234567' });
  await db.collection('kah_requests').doc('r1').set({ id: 'r1', driver: 'سائق ثاني', createdByActor: 'اسم حقيقي أول (مدير)', pickup: 'مستشفى الملك عبدالعزيز بجدة - الطوارئ', destination: 'تجمع جدة الصحي الأول', optionalNote: 'اتصل 0551234567 أو a@b.sa', pod: { name: 'اسم حقيقي أول', sig: SIG, atMs: 5 }, arr: ['سائق ثاني'] });
  await db.collection('kah_features').doc('entitlements').set({ off: ['x'] });
  const plan = run('plan'); assert(/changed: 4/.test(plan), plan);
  assert.strictEqual((await db.collection('kah_requests').doc('r1').get()).data().driver, 'سائق ثاني', 'plan must not write');
  run('backup');
  assert.throws(() => run('backup'), /Command failed/);
  run('seed');
  const r = (await db.collection('kah_requests').doc('r1').get()).data(), u = (await db.collection('users').doc('u1').get()).data();
  for (const old of ['اسم حقيقي أول', 'سائق ثاني', 'الملك عبدالعزيز', 'جدة الصحي', '0551234567', 'a@b.sa']) assert(!JSON.stringify([r, u]).includes(old), 'leftover: ' + old);
  assert(r.pickup.includes('مستشفى الواحة التجريبي'));
  assert(r.pod.sig.startsWith('data:image/png;base64,') && r.pod.sig !== SIG);
  assert.deepStrictEqual((await db.collection('kah_features').doc('entitlements').get()).data().off, ['x']);
  assert.strictEqual((await db.collection('users').doc('u1').get()).data().accId, 'u1');
  run('restore');
  const r2 = (await db.collection('kah_requests').doc('r1').get()).data(); assert.strictEqual(r2.driver, 'سائق ثاني'); assert.strictEqual(r2.pod.sig, SIG);
  assert.strictEqual((await db.collection('users').doc('u1').get()).data().name, 'اسم حقيقي أول');
  console.log('demo-data test OK');
})().catch((e) => { console.error('demo-data test FAILED:', e.message); process.exit(1); });
