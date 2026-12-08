// Runs the real firestore.rules on the Firestore emulator, using the same reads and writes the app makes.
// Run: firebase emulators:exec --only firestore --project demo-waddiha "node tests/rules.test.mjs"
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';

const env = await initializeTestEnvironment({
  projectId: 'demo-waddiha',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});

const results = [];
async function check(name, fn) {
  try { await fn(); results.push([true, name]); console.log('PASS', name); }
  catch (e) { results.push([false, name]); console.log('FAIL', name, '->', (e && (e.code || e.message)) || e); }
}
const now = () => Date.now();
const LAT = 21.5433, LNG = 39.1728;
const users = {
  uFounder: { accId: 'u10020', roleKey: '2030', name: 'المؤسس' },
  uOld: { accId: 'u70000', roleKey: '1010', name: 'رتبة ملغاة' },
  uDir: { accId: 'u10010', roleKey: '1020', name: 'مدير الإدارة' },
  uSup: { accId: 'u50600', roleKey: '5060', name: 'مشرف السائقين' },
  uFleet: { accId: 'u60700', roleKey: '6070', name: 'مشرف الأسطول' },
  uDrv: { accId: 'u55555', roleKey: '4050', name: 'سائق تجربة', driverId: 'd1' },
  uDrv2: { accId: 'u55556', roleKey: '4050', name: 'سائق ثان', driverId: 'd2' },
  uDrv3: { accId: 'u55557', roleKey: '4050', name: 'سائق ثالث', driverId: 'd3' },
  uEr: { accId: 'u30400', roleKey: '3040', name: 'المدير المناوب' },
  uExt: { accId: 'u99999', roleKey: '9010', name: 'قسم المختبر' },
};
function baseRequest(id, by, grp) {
  return {
    id, title: 'تسليم مهمة — عينات', pickup: 'الطوارئ', dutyManagerName: '', optionalNote: '', missionOrderNo: '',
    assignKind: 'تسليم مهمة', destination: 'المختبر', status: 'pending', etaMinutes: 15, etaUrgent: false,
    driver: '', driverId: '', driverUid: '', vehicleLine: '', requestedAt24: '10:00', createdAtMs: now(),
    createdByActor: 'طالب الخدمة', createdByUid: by, extGrp: grp, acceptedByActor: '', acceptedByUid: '',
    lockVersion: 1, ratingStars: 0, pickupGeo: { lat: LAT, lng: LNG }, destinationGeo: { lat: LAT + 0.0003, lng: LNG },
  };
}

await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  for (const [uid, u] of Object.entries(users)) {
    await db.collection('users').doc(uid).set({ dept: 'قسم', jobTitle: '', status: 'active', suspendedUntilMs: 0, driverId: null, ...u });
  }
  await db.collection('kah_requests').doc('R1').set(baseRequest('R1', 'uEr', 'ER'));
  await db.collection('kah_requests').doc('R2').set(baseRequest('R2', 'uEr', 'ER'));
  await db.collection('driver_private').doc('d1').set({ phone: '0550000000', name: 'سائق تجربة', updatedAtMs: now() });
  await db.collection('kah_schedule').doc('duty').set({ slots: [], sup: { name: 'مشرف', phone: '0551111111' }, atMs: now() });
});

const as = (uid) => env.authenticatedContext(uid).firestore();

// ---------------- driver: listeners and the accept transaction (same code as the app) ----------------
const drv = as('uDrv');
await check('السائق: قائمة الطلبات الجديدة (pending)', () => assertSucceeds(drv.collection('kah_requests').where('status', '==', 'pending').where('driverUid', '==', '').limit(100).get()));
await check('السائق: الطلبات المعادة للمشرف', () => assertSucceeds(drv.collection('kah_requests').where('status', '==', 'declined_needs_supervisor').where('driverUid', '==', '').limit(100).get()));
await check('السائق: مهامه المسندة', () => assertSucceeds(drv.collection('kah_requests').where('driverUid', '==', 'uDrv').where('driverId', '==', 'd1').limit(100).get()));
await check('السائق: فحص المهام النشطة قبل القبول', () => assertSucceeds(drv.collection('kah_requests').where('driverUid', '==', 'uDrv').where('driverId', '==', 'd1').get()));

async function acceptAs(db, uid, driverId, reqId) {
  const docRef = db.collection('kah_requests').doc(reqId), lockRef = db.collection('kah_driver_active').doc(uid), t = now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef); await tx.get(lockRef);
    const cur = snap.data();
    tx.update(docRef, { status: 'accepted', driver: 'سائق', driverId, driverUid: uid, vehicleLine: 'سطر 1: هونداي فان', acceptedByActor: 'سائق', acceptedByUid: uid, acceptedAtMs: t, lockVersion: (Number(cur.lockVersion) || 1) + 1 });
    tx.set(lockRef, { uid, requestId: reqId, active: true, lockedAtMs: t });
  });
}
await check('السائق: قبول الطلب (معاملة الطلب + حجز السائق)', () => assertSucceeds(acceptAs(drv, 'uDrv', 'd1', 'R1')));
await check('سائق آخر لا يستطيع قبول طلب مقبول', () => assertFails(acceptAs(as('uDrv2'), 'uDrv2', 'd2', 'R1')));
await check('السائق لا يقبل طلباً ثانياً وهو محجوز', () => assertFails(acceptAs(drv, 'uDrv', 'd1', 'R2')));

const r1 = drv.collection('kah_requests').doc('R1');
await check('السائق: بدء التوجه', () => assertSucceeds(r1.update({ status: 'en_route_er', navPickupAtMs: now() })));
await check('السائق: مشاركة الموقع أثناء المهمة', () => assertSucceeds(r1.update({ drvLoc: { lat: LAT, lng: LNG, atMs: now() } })));
await check('السائق: الوصول للاستلام بالتحقق الجغرافي', () => assertSucceeds(r1.update({ status: 'arrived_pickup', arrivedPickupAtMs: now(), geoVerified: true, geoVerificationMethod: 'gps_geofence', pickupGeoCheck: { distanceM: 12, radiusM: 75, accuracyM: 15, atMs: now() } })));
await check('السائق: الانطلاق للتسليم', () => assertSucceeds(r1.update({ status: 'en_route_dest', waitSeconds: 30, departedAtMs: now() })));
await check('السائق: الوصول للتسليم', () => assertSucceeds(r1.update({ status: 'arrived_destination', arrivedDestinationAtMs: now(), destinationGeoCheck: { distanceM: 20, radiusM: 75, accuracyM: 15, atMs: now() }, geoVerified: true, geoVerificationMethod: 'gps_geofence' })));
await check('السائق: إثبات التسليم وتحرير الحجز', () => assertSucceeds(drv.runTransaction(async (tx) => {
  const lockRef = drv.collection('kah_driver_active').doc('uDrv'), t = now();
  await tx.get(r1); await tx.get(lockRef);
  tx.update(r1, { status: 'delivered', deliveredAtMs: t, etaMinutes: 0, pod: { name: 'أحمد المستلم', empNo: '123', sig: 'data:image/png;base64,AAAA', atMs: t, by: 'سائق', byUid: 'uDrv' }, drvLoc: null, locationSharingStoppedAtMs: t, closedByUid: 'uDrv', closedBy: 'سائق' });
  tx.update(lockRef, { requestId: '', active: false, releasedAtMs: t });
})));
await check('السائق: قبول طلب جديد بعد التحرير (الحجز موجود وغير نشط)', () => assertSucceeds(acceptAs(drv, 'uDrv', 'd1', 'R2')));
await check('طالب الخدمة: تقييم الخدمة بعد التسليم', () => assertSucceeds(as('uEr').collection('kah_requests').doc('R1').update({ ratingStars: 4 })));

await check('السائق: تقييم طالب الخدمة بعد التسليم', () => assertSucceeds(r1.update({ requesterRatingStars: 5 })));

// ---------------- supervisor / manager actions ----------------
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.collection('kah_requests').doc('M1').set(baseRequest('M1', 'uEr', 'ER'));
  await db.collection('kah_requests').doc('M2').set(baseRequest('M2', 'uEr', 'ER'));
  await db.collection('kah_requests').doc('M3').set({ ...baseRequest('M3', 'uEr', 'ER'), status: 'en_route_er', driver: 'سائق ثان', driverId: 'd2', driverUid: 'uDrv2', acceptedByUid: 'uDrv2', acceptedByActor: 'سائق ثان', acceptedAtMs: now(), lockVersion: 2, navPickupAtMs: now() });
  await db.collection('kah_driver_active').doc('uDrv2').set({ uid: 'uDrv2', requestId: 'M3', active: true, lockedAtMs: now() });
  await db.collection('kah_requests').doc('M4').set(baseRequest('M4', 'uEr', 'ER'));
  await db.collection('kah_requests').doc('M5').set({ ...baseRequest('M5', 'uEr', 'ER'), status: 'en_route_er', driver: 'سائق ثالث', driverId: 'd3', driverUid: 'uDrv3', acceptedByUid: 'uDrv3', acceptedByActor: 'سائق ثالث', acceptedAtMs: now(), lockVersion: 2, navPickupAtMs: now() });
  await db.collection('kah_driver_active').doc('uDrv3').set({ uid: 'uDrv3', requestId: 'M5', active: true, lockedAtMs: now() });
});
const sup = as('uSup');
await check('المشرف: تعديل بيانات طلب معلّق', () => assertSucceeds(sup.collection('kah_requests').doc('M1').update({ title: 'عنوان معدل', pickup: 'الطوارئ', destination: 'المختبر', lastEditedAtMs: now(), lastEditedBy: 'مشرف', lastEditedByUid: 'uSup', lastEditBefore: { title: 'تسليم مهمة — عينات', pickup: 'الطوارئ', destination: 'المختبر' } })));
await check('المشرف: إلغاء طلب معلّق', () => assertSucceeds(sup.collection('kah_requests').doc('M2').update({ status: 'cancelled', cancelledAtMs: now(), cancelledBy: 'مشرف', cancelledByUid: 'uSup', cancelReason: 'إلغاء إداري', drvLoc: null, locationSharingStoppedAtMs: now() })));
await check('السائق: طلب استثناء موقع عند الاستلام', () => assertSucceeds(as('uDrv2').collection('kah_requests').doc('M3').update({ geoException: { stage: 'pickup', status: 'pending', reason: 'تعذر تحديد الموقع داخل المبنى', requestedByUid: 'uDrv2', requestedBy: 'سائق ثان', requestedAtMs: now(), gpsAccuracy: 120 } })));
await check('المشرف: اعتماد استثناء الموقع', async () => {
  const cur = (await sup.collection('kah_requests').doc('M3').get()).data();
  await assertSucceeds(sup.collection('kah_requests').doc('M3').update({ status: 'arrived_pickup', arrivedPickupAtMs: now(), geoException: { ...cur.geoException, status: 'approved', approvedBy: 'مشرف', approvedByUid: 'uSup', approvedAtMs: now() }, geoVerified: false, geoVerificationMethod: 'supervisor_exception' }));
});
await check('المشرف: إعادة إسناد طلب (إرجاعه معلّقاً وتحرير حجز السائق)', () => assertSucceeds(sup.runTransaction(async (tx) => {
  const ref = sup.collection('kah_requests').doc('M5'), lock = sup.collection('kah_driver_active').doc('uDrv3'), t = now();
  const cur = (await tx.get(ref)).data(); await tx.get(lock);
  tx.update(ref, { status: 'pending', driver: '', driverId: '', driverUid: '', vehicleLine: '', acceptedByActor: '', acceptedByUid: '', acceptedAtMs: 0, lockVersion: (cur.lockVersion || 1) + 1, reassignedAtMs: t, reassignedByUid: 'uSup', reassignedBy: 'مشرف', drvLoc: null });
  tx.update(lock, { requestId: '', active: false, releasedAtMs: t });
})));
await check('السائق: الاعتذار عن طلب متاح', () => assertSucceeds(as('uDrv2').collection('kah_requests').doc('M4').update({ declines: [{ by: 'سائق ثان', byUid: 'uDrv2', reason: 'المركبة في الصيانة', atMs: now() }] })));
await check('الطوارئ: إرسال إفادة عدم قبول', () => assertSucceeds(as('uEr').collection('kah_requests').doc('M4').update({ escalations: [{ id: 'e1', type: 'no_accept', byName: 'المدير المناوب', byUid: 'uEr', atMs: now(), at24: '10:30', note: '', tier1: ['مشرف'], dutyName: '', resolved: false, resolvedBy: '', resolvedByUid: '', resolvedAtMs: 0 }] })));
await check('المشرف: إغلاق الإفادة', async () => {
  const cur = (await sup.collection('kah_requests').doc('M4').get()).data();
  const esc = cur.escalations.map((e) => ({ ...e, resolved: true, resolvedBy: 'مشرف', resolvedByUid: 'uSup', resolvedAtMs: now() }));
  await assertSucceeds(sup.collection('kah_requests').doc('M4').update({ escalations: esc }));
});
await check('السائق لا يغلق إفادة لا تخصه', async () => {
  await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_requests').doc('M4').update({ escalations: [{ id: 'e2', type: 'no_accept', byName: 'x', byUid: 'uEr', atMs: now(), at24: '', note: '', tier1: [], dutyName: '', resolved: false, resolvedBy: '', resolvedByUid: '', resolvedAtMs: 0 }] }); });
  await assertFails(as('uDrv').collection('kah_requests').doc('M4').update({ escalations: [{ id: 'e2', type: 'no_accept', byName: 'x', byUid: 'uEr', atMs: now(), at24: '', note: '', tier1: [], dutyName: '', resolved: true, resolvedBy: 'سائق', resolvedByUid: 'uDrv', resolvedAtMs: now() }] }));
});

// ---------------- stale driver lock ----------------
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.collection('users').doc('uDrv4').set({ accId: 'u55558', roleKey: '4050', name: 'سائق رابع', driverId: 'd4', dept: 'قسم', jobTitle: '', status: 'active', suspendedUntilMs: 0 });
  await db.collection('kah_requests').doc('OLD').set({ ...baseRequest('OLD', 'uEr', 'ER'), status: 'delivered', driverUid: 'uDrv4', driverId: 'd4', acceptedByUid: 'uDrv4' });
  await db.collection('kah_driver_active').doc('uDrv4').set({ uid: 'uDrv4', requestId: 'OLD', active: true, lockedAtMs: now() - 86400000 });
  await db.collection('kah_requests').doc('S1').set(baseRequest('S1', 'uEr', 'ER'));
  await db.collection('kah_requests').doc('S2').set(baseRequest('S2', 'uEr', 'ER'));
});
const d4 = as('uDrv4');
await check('السائق: قبول طلب رغم حجز قديم يشير لمهمة منتهية', () => assertSucceeds(acceptAs(d4, 'uDrv4', 'd4', 'S1')));
await check('السائق: لا يتجاوز حجزاً لمهمة ما زالت نشطة', () => assertFails(acceptAs(d4, 'uDrv4', 'd4', 'S2')));

// ---------------- places directory and per-place arrival radius ----------------
const placeDoc = { id: 'pairport', name: 'مطار الملك عبدالعزيز بجدة', lat: 21.6794, lng: 39.1567, radiusM: 1500, updatedAtMs: now(), updatedBy: 'مشرف' };
await check('المشرف: حفظ موقع جهة في الدليل', () => assertSucceeds(as('uSup').collection('kah_places').doc('pairport').set({ ...placeDoc, updatedAtMs: now() })));
await check('السائق لا يعدّل دليل المواقع', () => assertFails(drv.collection('kah_places').doc('pairport').set({ ...placeDoc, updatedAtMs: now() })));
await check('الطوارئ: قراءة دليل المواقع', () => assertSucceeds(as('uEr').collection('kah_places').doc('pairport').get()));
await check('نطاق جهة أكبر من 1500 م مرفوض', () => assertFails(as('uSup').collection('kah_places').doc('pbig').set({ ...placeDoc, id: 'pbig', radiusM: 5000, updatedAtMs: now() })));
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.collection('users').doc('uDrv5').set({ accId: 'u55559', roleKey: '4050', name: 'سائق خامس', driverId: 'd5', dept: 'قسم', jobTitle: '', status: 'active', suspendedUntilMs: 0 });
  const airport = { lat: 21.6794, lng: 39.1567, radiusM: 1500, placeId: 'pairport', selectedAtMs: now() };
  await db.collection('kah_requests').doc('A1').set({ ...baseRequest('A1', 'uEr', 'ER'), destinationGeo: airport, status: 'en_route_dest', driver: 'سائق خامس', driverId: 'd5', driverUid: 'uDrv5', acceptedByUid: 'uDrv5', acceptedAtMs: now(), lockVersion: 2 });
  await db.collection('kah_requests').doc('A2').set({ ...baseRequest('A2', 'uEr', 'ER'), status: 'en_route_dest', driver: 'سائق خامس', driverId: 'd5', driverUid: 'uDrv5', acceptedByUid: 'uDrv5', acceptedAtMs: now(), lockVersion: 2 });
});
const d5 = as('uDrv5');
await check('الطوارئ: إنشاء طلب بنقطة من الدليل (بنطاقها)', () => assertSucceeds(as('uEr').collection('kah_requests').doc('A3').set({ ...baseRequest('A3', 'uEr', 'ER'), destinationGeo: { lat: 21.6794, lng: 39.1567, radiusM: 1500, placeId: 'pairport', selectedAtMs: now() } })));
await check('السائق: الوصول للمطار على بعد 900 م بنطاق المطار', () => assertSucceeds(d5.collection('kah_requests').doc('A1').update({ status: 'arrived_destination', arrivedDestinationAtMs: now(), destinationGeoCheck: { distanceM: 900, radiusM: 1520, accuracyM: 20, atMs: now() }, geoVerified: true, geoVerificationMethod: 'gps_geofence' })));
await check('نطاق واسع لجهة نطاقها 150 م مرفوض', () => assertFails(d5.collection('kah_requests').doc('A2').update({ status: 'arrived_destination', arrivedDestinationAtMs: now(), destinationGeoCheck: { distanceM: 900, radiusM: 1000, accuracyM: 20, atMs: now() }, geoVerified: true, geoVerificationMethod: 'gps_geofence' })));

// ---------------- places added by any user, saved once for everyone; tone preferences ----------------
const newPlace = (id, name) => ({ id, name, lat: 21.55, lng: 39.18, radiusM: 150, updatedAtMs: now(), updatedBy: 'قسم' });
await check('حساب القسم: إضافة جهة جديدة إلى دليل المواقع', () => assertSucceeds(as('uExt').collection('kah_places').doc('pphc1').set(newPlace('pphc1', 'مركز صحي البوادي'))));
await check('حساب القسم لا يغيّر موقع جهة محفوظة', () => assertFails(as('uExt').collection('kah_places').doc('pphc1').set({ ...newPlace('pphc1', 'مركز صحي البوادي'), lat: 21.6 })));
await check('المشرف: تعديل موقع جهة أضافها قسم', () => assertSucceeds(as('uSup').collection('kah_places').doc('pphc1').set({ ...newPlace('pphc1', 'مركز صحي البوادي'), lat: 21.551 })));
await check('حفظ الموقع لا يتأثر بفرق ساعة الجهاز', () => assertSucceeds(as('uSup').collection('kah_places').doc('pclock').set({ ...newPlace('pclock', 'جهة'), updatedAtMs: now() - 3 * 3600000 })));
await check('المستخدم يحفظ نغمته في حسابه', () => assertSucceeds(as('uDrv').collection('kah_user_prefs').doc('uDrv').set({ tone: 'tone_3', vol: 'medium', atMs: now() })));
await check('المستخدم يقرأ نغمته المحفوظة', () => assertSucceeds(as('uDrv').collection('kah_user_prefs').doc('uDrv').get()));
await check('لا يكتب مستخدم تفضيلات غيره', () => assertFails(as('uDrv2').collection('kah_user_prefs').doc('uDrv').set({ tone: 'tone_1', vol: 'high', atMs: now() })));

// ---------------- removed role 1010 has no access at all ----------------
await check('الرتبة الملغاة 1010 لا تقرأ المستخدمين', () => assertFails(as('uOld').collection('users').doc('uDrv').get()));
await check('الرتبة الملغاة 1010 لا تقرأ الطلبات الداخلية', () => assertFails(as('uOld').collection('kah_requests').doc('R2').get()));
await check('المؤسس لا يستطيع إنشاء حساب برتبة 1010', () => assertFails(as('uFounder').collection('users').doc('uNew').set({ accId: 'u71111', roleKey: '1010', driverId: null, name: 'تجربة', dept: '', jobTitle: '', status: 'active', suspendedUntilMs: 0 })));

// ---------------- requesters ----------------
await check('الطوارئ: إنشاء طلب', () => assertSucceeds(as('uEr').collection('kah_requests').doc('R3').set(baseRequest('R3', 'uEr', 'ER'))));
await check('القسم: إنشاء طلب بمجموعته', () => assertSucceeds(as('uExt').collection('kah_requests').doc('R4').set(baseRequest('R4', 'uExt', 'uExt'))));
await check('السائق لا ينشئ طلباً', () => assertFails(drv.collection('kah_requests').doc('R5').set(baseRequest('R5', 'uDrv', 'INT'))));
await check('الطوارئ: إلغاء طلبه المعلّق', () => assertSucceeds(as('uEr').collection('kah_requests').doc('R3').update({ status: 'cancelled', cancelledAtMs: now(), cancelledBy: 'المدير المناوب', cancelledByUid: 'uEr', cancelReason: 'لم يعد مطلوباً', drvLoc: null, locationSharingStoppedAtMs: now() })));
await check('الطوارئ: قراءة جدول المناوبة', () => assertSucceeds(as('uEr').collection('kah_schedule').doc('duty').get()));

// ---------------- phones, duty, devices ----------------
await check('السائق لا يقرأ دليل أرقام السائقين', () => assertFails(drv.collection('driver_private').doc('d1').get()));
await check('مشرف السائقين يقرأ دليل الأرقام', () => assertSucceeds(as('uSup').collection('driver_private').doc('d1').get()));
const slots = Array.from({ length: 63 }, (_, i) => ({ k: ['morning', 'evening', 'night'][i % 3], fromMs: now() + i * 8 * 3600000, toMs: now() + (i + 1) * 8 * 3600000, name: 'مناوب', phone: '0550000000' }));
await check('مشرف السائقين: نشر جدول مناوبة لدورة 21 يوماً', () => assertSucceeds(as('uSup').collection('kah_schedule').doc('duty').set({ slots, sup: { name: 'مشرف', phone: '0551111111' }, atMs: now() })));
await check('السائق لا ينشر جدول المناوبة', () => assertFails(drv.collection('kah_schedule').doc('duty').set({ slots: slots.slice(0, 3), sup: { name: 'x', phone: '' }, atMs: now() })));
await check('الأجهزة المعروفة: جهاز قديم الاستخدام', () => assertSucceeds(drv.collection('kah_known_devices').doc('dev-1').set({ dev: 'dev-1', uid: 'uDrv', acc: 'u55555', name: 'سائق', rk: '4050', title: '', os: 'iOS', br: 'Safari', dv: 'جوال', firstMs: now() - 30 * 86400000, lastMs: now() })));

// ---------------- trash restore (founder) ----------------
await env.withSecurityRulesDisabled(async (c) => {
  const t = now(); const rec = { ...baseRequest('R9', 'uEr', 'ER'), status: 'delivered', deletedAtMs: t, deletedBy: 'المؤسس', purgeAtMs: t + 2592000000 };
  await c.firestore().collection('kah_trash').doc('R9').set(rec);
});
const fdb = as('uFounder');
const trashed = (await fdb.collection('kah_trash').doc('R9').get()).data();
const restored = { ...trashed }; delete restored.deletedAtMs; delete restored.deletedBy; delete restored.purgeAtMs;
await check('استرداد رحلة معدّلة يُرفض', () => assertFails(fdb.collection('kah_requests').doc('R9').set({ ...restored, status: 'pending' })));
await check('المؤسس: استرداد رحلة من المحذوفات كما هي', () => assertSucceeds(fdb.collection('kah_requests').doc('R9').set(restored)));
await check('السائق لا يسترد من المحذوفات', () => assertFails(drv.collection('kah_requests').doc('R9x').set(restored)));

// ---------------- monthly report approval ----------------
await check('المؤسس: اعتماد التقرير الشهري (قبل التسليم)', () => assertSucceeds(fdb.collection('kah_mr').doc('2026-11').set({ key: '2026-11', notes: '', notesBy: 'المؤسس', notesAtMs: now(), approvedAtMs: now(), approvedBy: 'المؤسس', approvedByUid: 'uFounder', approvedRole: '2030' })));
await check('مدير الإدارة: اعتماد التقرير الشهري', () => assertSucceeds(as('uDir').collection('kah_mr').doc('2026-11').set({ key: '2026-11', notes: '', notesBy: 'المدير', notesAtMs: now(), approvedAtMs: now(), approvedBy: 'المدير', approvedByUid: 'uDir', approvedRole: '1020' })));
await check('مشرف الأسطول لا يعتمد التقرير', () => assertFails(as('uFleet').collection('kah_mr').doc('2026-10').set({ key: '2026-10', notes: '', notesBy: 'x', notesAtMs: now(), approvedAtMs: now(), approvedBy: 'x', approvedByUid: 'uFleet', approvedRole: '6070' })));

// ---------------- trip kinds: create, round trip, passenger confirm, tour stops ----------------
await check('الطوارئ لا تنشئ طلب إعادة كوادر مرافقة', () => assertFails(as('uEr').collection('kah_requests').doc('K1').set({ ...baseRequest('K1', 'uEr', 'ER'), tripKind: 'escort', tripSub: 'إعادة الكادر', paxCount: 2, paxNames: 'سارة، خالد' })));
await check('مشرف السائقين: إنشاء طلب إعادة كوادر مرافقة', () => assertSucceeds(as('uSup').collection('kah_requests').doc('K2').set({ ...baseRequest('K2', 'uSup', 'INT'), tripKind: 'escort', tripSub: 'إعادة الكادر', paxCount: 2, paxNames: 'سارة، خالد', patientRef: '12345' })));
await check('القسم: إنشاء رحلة جماعية ذهاب وعودة', () => assertSucceeds(as('uExt').collection('kah_requests').doc('K3').set({ ...baseRequest('K3', 'uExt', 'uExt'), tripKind: 'group', tripSub: 'باص العاملات', roundTrip: true, leg: 1, paxCount: 20 })));
await check('لا يُنشأ طلب بسجل محطات أو مرحلة عودة مسبقة', () => assertFails(as('uExt').collection('kah_requests').doc('K4').set({ ...baseRequest('K4', 'uExt', 'uExt'), tripKind: 'tour', stops: ['مركز أ'], stopLog: [{ name: 'مركز أ', atMs: now() }] })));
await check('نوع مشوار غير معروف مرفوض', () => assertFails(as('uExt').collection('kah_requests').doc('K5').set({ ...baseRequest('K5', 'uExt', 'uExt'), tripKind: 'taxi' })));

await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  for (const [uid, acc, d] of [['uDrv6', 'u55560', 'd6'], ['uDrv7', 'u55561', 'd7'], ['uDrv8', 'u55562', 'd8'], ['uDrv9', 'u55563', 'd9']]) {
    await db.collection('users').doc(uid).set({ accId: acc, roleKey: '4050', name: 'سائق ' + d, driverId: d, dept: 'قسم', jobTitle: '', status: 'active', suspendedUntilMs: 0 });
  }
  const asg = (uid, d) => ({ driver: 'سائق', driverId: d, driverUid: uid, acceptedByUid: uid, acceptedByActor: 'سائق', acceptedAtMs: now(), lockVersion: 2 });
  await db.collection('kah_requests').doc('G1').set({ ...baseRequest('G1', 'uExt', 'uExt'), ...asg('uDrv6', 'd6'), status: 'arrived_pickup', arrivedPickupAtMs: now(), tripKind: 'group', tripSub: 'باص العاملات', roundTrip: true, leg: 1, paxCount: 20 });
  await db.collection('kah_requests').doc('I1').set({ ...baseRequest('I1', 'uExt', 'uExt'), ...asg('uDrv7', 'd7'), status: 'arrived_destination', arrivedDestinationAtMs: now(), tripKind: 'cargo', tripSub: 'وحدات دم للتشعيع والإعادة (ذهاب وعودة)', roundTrip: true, leg: 1 });
  await db.collection('kah_requests').doc('P1').set({ ...baseRequest('P1', 'uExt', 'uExt'), ...asg('uDrv8', 'd8'), status: 'arrived_destination', arrivedDestinationAtMs: now(), tripKind: 'person', paxCount: 1 });
  await db.collection('kah_requests').doc('P2').set({ ...baseRequest('P2', 'uExt', 'uExt'), ...asg('uDrv8', 'd8'), status: 'arrived_destination', arrivedDestinationAtMs: now(), tripKind: 'person', paxCount: 1 });
  await db.collection('kah_requests').doc('P3').set({ ...baseRequest('P3', 'uExt', 'uExt'), ...asg('uDrv8', 'd8'), status: 'arrived_destination', arrivedDestinationAtMs: now() - 16 * 60000, tripKind: 'person', paxCount: 1 });
  await db.collection('kah_requests').doc('C1').set({ ...baseRequest('C1', 'uExt', 'uExt'), ...asg('uDrv8', 'd8'), status: 'arrived_destination', arrivedDestinationAtMs: now() - 16 * 60000 });
  await db.collection('kah_requests').doc('T1').set({ ...baseRequest('T1', 'uExt', 'uExt'), ...asg('uDrv9', 'd9'), status: 'en_route_dest', departedAtMs: now(), tripKind: 'tour', stops: ['مركز أ', 'مركز ب'] });
});
const g1 = as('uDrv6').collection('kah_requests').doc('G1');
const closeWith = (db, ref, uid, pod) => { const t = now(); return ref.update({ status: 'delivered', deliveredAtMs: t, etaMinutes: 0, pod: { atMs: t, by: 'سائق', byUid: uid, ...pod }, drvLoc: null, locationSharingStoppedAtMs: t, closedByUid: uid, closedBy: 'سائق' }); };
const sigPod = (extra) => ({ name: 'المرافقة نورة', empNo: '', sig: 'data:image/png;base64,AAAA', mode: 'sig', ...extra });
await check('رحلة جماعية: الانطلاق مع عدد الركاب', () => assertSucceeds(g1.update({ status: 'en_route_dest', waitSeconds: 60, departedAtMs: now(), paxOut: 18 })));
await check('رحلة جماعية: الوصول للوجهة', () => assertSucceeds(g1.update({ status: 'arrived_destination', arrivedDestinationAtMs: now(), destinationGeoCheck: { distanceM: 20, radiusM: 75, accuracyM: 15, atMs: now() }, geoVerified: true, geoVerificationMethod: 'gps_geofence' })));
await check('رحلة ذهاب وعودة لا تُغلق قبل مرحلة العودة', () => assertFails(closeWith(null, g1, 'uDrv6', sigPod({ count: 18 }))));
await check('رحلة جماعية: بدء العودة بعدد العائدين', () => assertSucceeds(g1.update({ status: 'en_route_dest', leg: 2, leg1: { atMs: now(), name: '', sig: '', paxCount: 18, by: 'سائق', byUid: 'uDrv6' } })));
await check('رحلة جماعية: الوصول عند العودة لنقطة الانطلاق', () => assertSucceeds(g1.update({ status: 'arrived_destination', arrivedDestinationAtMs: now(), destinationGeoCheck: { distanceM: 10, radiusM: 75, accuracyM: 15, atMs: now() }, geoVerified: true, geoVerificationMethod: 'gps_geofence' })));
await check('رحلة جماعية: توقيع المرافقة مع عدد الواصلين وإغلاق الرحلة', () => assertSucceeds(closeWith(null, g1, 'uDrv6', sigPod({ count: 18 }))));
const i1 = as('uDrv7').collection('kah_requests').doc('I1');
await check('التشعيع: بدء العودة بلا توقيع جهة التشعيع مرفوض', () => assertFails(i1.update({ status: 'en_route_dest', leg: 2, leg1: { atMs: now(), name: '', sig: '', paxCount: 0, by: 'سائق', byUid: 'uDrv7' } })));
await check('التشعيع: تسليم بتوقيع جهة التشعيع ثم بدء العودة', () => assertSucceeds(i1.update({ status: 'en_route_dest', leg: 2, leg1: { atMs: now(), name: 'فني التشعيع', sig: 'data:image/png;base64,AAAA', paxCount: 0, by: 'سائق', byUid: 'uDrv7' } })));
const ext = as('uExt');
const confirmBy = (db, id, uid) => { const t = now(); return db.collection('kah_requests').doc(id).update({ status: 'delivered', deliveredAtMs: t, etaMinutes: 0, paxConfirmedAtMs: t, drvLoc: null, locationSharingStoppedAtMs: t, closedByUid: uid, closedBy: 'الراكب', pod: { name: 'الراكب سارة', empNo: '', sig: '', atMs: t, by: 'الراكب', byUid: uid, mode: 'pax_confirm' } }); };
await check('الراكب: تأكيد الوصول من جهازه', () => assertSucceeds(confirmBy(ext, 'P1', 'uExt')));
await check('غير صاحب الطلب لا يؤكد الوصول', () => assertFails(confirmBy(as('uEr'), 'P2', 'uEr')));
await check('تأكيد الراكب لا ينطبق على نقل المواد', () => assertFails(confirmBy(ext, 'C1', 'uExt')));
const d8 = as('uDrv8');
await check('السائق: الإغلاق بلا تأكيد قبل 15 دقيقة مرفوض', () => assertFails(closeWith(null, d8.collection('kah_requests').doc('P2'), 'uDrv8', { name: 'الراكب — لم يؤكد', empNo: '', sig: '', mode: 'pax_timeout' })));
await check('السائق: الإغلاق بلا تأكيد بعد 15 دقيقة', () => assertSucceeds(closeWith(null, d8.collection('kah_requests').doc('P3'), 'uDrv8', { name: 'الراكب — لم يؤكد', empNo: '', sig: '', mode: 'pax_timeout' })));
await check('نقل المواد لا يُغلق بلا توقيع حتى بعد المهلة', () => assertFails(closeWith(null, d8.collection('kah_requests').doc('C1'), 'uDrv8', { name: 'الراكب — لم يؤكد', empNo: '', sig: '', mode: 'pax_timeout' })));
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.collection('users').doc('uDrv10').set({ accId: 'u55564', roleKey: '4050', name: 'سائق عاشر', driverId: 'd10', dept: 'قسم', jobTitle: '', status: 'active', suspendedUntilMs: 0 });
  await db.collection('kah_requests').doc('PX').set({ ...baseRequest('PX', 'uExt', 'uExt'), status: 'arrived_destination', arrivedDestinationAtMs: now(), tripKind: 'person', paxCount: 1, driver: 'سائق', driverId: 'd10', driverUid: 'uDrv10', acceptedByUid: 'uDrv10', acceptedByActor: 'سائق', acceptedAtMs: now(), lockVersion: 2 });
  await db.collection('kah_driver_active').doc('uDrv10').set({ uid: 'uDrv10', requestId: 'PX', active: true, lockedAtMs: now() });
  await db.collection('kah_requests').doc('N10').set(baseRequest('N10', 'uExt', 'uExt'));
});
await check('الراكب: تأكيد وصول مشوار ما زال حجز السائق عليه', () => assertSucceeds(confirmBy(ext, 'PX', 'uExt')));
await check('السائق: قبول طلب جديد بعد أن أكد الراكب الوصول', () => assertSucceeds(acceptAs(as('uDrv10'), 'uDrv10', 'd10', 'N10')));
const t1 = as('uDrv9').collection('kah_requests').doc('T1');
await check('الجولة: تسجيل الوصول لمحطة', () => assertSucceeds(t1.update({ stopLog: [{ name: 'مركز أ', atMs: now() }] })));
await check('الجولة: محطة ليست في القائمة مرفوضة', async () => {
  const cur = (await t1.get()).data();
  await assertFails(t1.update({ stopLog: [...cur.stopLog, { name: 'مركز س', atMs: now() }] }));
});
await check('الجولة: لا يُعدَّل وقت محطة سابقة', async () => {
  await assertFails(t1.update({ stopLog: [{ name: 'مركز أ', atMs: now() - 3600000 }, { name: 'مركز ب', atMs: now() }] }));
});

await check('المستخدم يحفظ نغمته الخاصة في حسابه', () => assertSucceeds(as('uDrv').collection('kah_user_tones').doc('uDrv').set({ data: 'UklGRg'.repeat(1000), mime: 'audio/wav', atMs: now() })));
await check('المستخدم يقرأ نغمته الخاصة', () => assertSucceeds(as('uDrv').collection('kah_user_tones').doc('uDrv').get()));
await check('لا يقرأ مستخدم نغمة غيره', () => assertFails(as('uDrv2').collection('kah_user_tones').doc('uDrv').get()));
await check('نغمة أكبر من الحد مرفوضة', () => assertFails(as('uDrv').collection('kah_user_tones').doc('uDrv').set({ data: 'A'.repeat(950000), mime: 'audio/wav', atMs: now() })));

// ---------------- fleet maintenance documents + supervisor admin options ----------------
const fchunk = (uid) => ({ fileId: 'fm3_abc', i: 0, ownerUid: uid, data: 'JVBERi0'.repeat(100) });
await check('مشرف الأسطول يرفع مستند صيانة الورشة', () => assertSucceeds(as('uFleet').collection('kah_fleet_files').doc('fm3_abc_0').set(fchunk('uFleet'))));
await check('مشرف السائقين يقرأ مستند الصيانة', () => assertSucceeds(as('uSup').collection('kah_fleet_files').doc('fm3_abc_0').get()));
await check('السائق لا يقرأ مستندات الصيانة', () => assertFails(as('uDrv').collection('kah_fleet_files').doc('fm3_abc_0').get()));
await check('حساب قسم لا يرفع مستند صيانة', () => assertFails(as('uExt').collection('kah_fleet_files').doc('fm9_x_0').set({ ...fchunk('uExt'), fileId: 'fm9_x' })));
await check('مستند صيانة أكبر من الحد مرفوض', () => assertFails(as('uFleet').collection('kah_fleet_files').doc('fm3_big_0').set({ ...fchunk('uFleet'), fileId: 'fm3_big', data: 'A'.repeat(950001) })));
await check('لا يُعدَّل مستند صيانة بعد رفعه', () => assertFails(as('uFleet').collection('kah_fleet_files').doc('fm3_abc_0').update({ data: 'x' })));
await check('مشرف السائقين يرى المتصلين الآن', () => assertSucceeds(as('uSup').collection('kah_presence').get()));
await check('مشرف الأسطول يرى المتصلين الآن', () => assertSucceeds(as('uFleet').collection('kah_presence').get()));
await check('السائق لا يرى المتصلين', () => assertFails(as('uDrv').collection('kah_presence').get()));
await check('مشرف الأسطول يقرأ تقارير الأعمال', () => assertSucceeds(as('uFleet').collection('kah_mr').doc('config').get()));
await check('مشرف السائقين لا يحذف المستخدمين', () => assertFails(as('uSup').collection('users').doc('uDrv3').delete()));
const vr = (uid, extra) => ({ id: 'VR1', kind: 'vehicle', dept: 'إدارة التمريض', purpose: 'service', dest: 'داخل جدة', span: 'month', date: '2026-12-10', dateTo: '2027-01-10', from: '', to: '', vtype: 'van', contact: 'أ. سارة', note: '', missionOrderNo: '', status: 'pending', createdByActor: 'قسم', createdByUid: uid, createdAtMs: now(), vehicleLine: 0, vehicleLabel: '', decidedBy: '', decidedAtMs: 0, reason: '', ...extra });
await check('طلب تأمين مركبة شهري بلا عدد ركاب', () => assertSucceeds(as('uExt').collection('kah_vehicle_requests').doc('VR1').set(vr('uExt'))));

// ---------------- technical admin: staff affairs blocked, emergency key from the director ----------------
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await db.collection('kah_staff_files').doc('SF1').set({ id: 'SF1', ownerUid: 'uSup', ownerName: 'م', cat: 'cert', title: 'شهادة', fileName: 'a.pdf', mime: 'application/pdf', size: 10, chunks: 1, byName: 'م', atMs: now(), at24: '10:00' });
  await db.collection('kah_att_reports').doc('AR1').set({ id: 'AR1', uid: 'uSup', kind: 'absence', issuedAtMs: now() });
  await db.collection('kah_hayak_outages').doc('HO1').set({ id: 'HO1', startMs: now(), status: 'open' });
});
const dirDb = as('uDir');
await check('قبل التسليم: المدير التقني يقرأ ملفات الموظفين', () => assertSucceeds(fdb.collection('kah_staff_files').doc('SF1').get()));
await check('قبل التسليم: المدير التقني يقرأ تقارير الحضور', () => assertSucceeds(fdb.collection('kah_att_reports').doc('AR1').get()));
await check('مشرف لا يكتب وضع التسليم', () => assertFails(as('uSup').collection('kah_system').doc('handover').set({ active: true, atMs: now(), by: 'x', byRole: '5060' })));
await check('المدير التقني يفعّل وضع التسليم', () => assertSucceeds(fdb.collection('kah_system').doc('handover').set({ active: true, atMs: now(), by: 'المؤسس', byRole: '2030' })));
await check('المدير التقني لا يوقف وضع التسليم بنفسه', () => assertFails(fdb.collection('kah_system').doc('handover').set({ active: false, atMs: now(), by: 'المؤسس', byRole: '2030' })));
await check('المدير التقني: لا يقرأ ملفات الموظفين', () => assertFails(fdb.collection('kah_staff_files').doc('SF1').get()));
await check('المدير التقني: لا يقرأ تقارير الحضور', () => assertFails(fdb.collection('kah_att_reports').doc('AR1').get()));
await check('المدير التقني: لا يقرأ حالة حياك', () => assertFails(fdb.collection('kah_hayak_outages').doc('HO1').get()));
await check('مدير الإدارة: يقرأ ملفات الموظفين', () => assertSucceeds(dirDb.collection('kah_staff_files').doc('SF1').get()));
await check('مدير الإدارة: يقرأ تقارير الحضور', () => assertSucceeds(dirDb.collection('kah_att_reports').doc('AR1').get()));
const gr = (uid, ms, extra) => ({ uid, untilMs: now() + ms, reason: 'عطل في النظام', by: 'المدير', atMs: now(), ...extra });
await check('المدير التقني لا يمنح نفسه مفتاح الطوارئ', () => assertFails(fdb.collection('kah_emergency').doc('grant').set(gr('uFounder', 3600000))));
await check('المدير لا يمنح مفتاحاً أطول من 24 ساعة', () => assertFails(dirDb.collection('kah_emergency').doc('grant').set(gr('uFounder', 3 * 86400000))));
await check('المدير لا يمنح مفتاحاً بلا سبب', () => assertFails(dirDb.collection('kah_emergency').doc('grant').set(gr('uFounder', 3600000, { reason: '' }))));
await check('المدير يمنح المفتاح ساعة', () => assertSucceeds(dirDb.collection('kah_emergency').doc('grant').set(gr('uFounder', 3600000))));
await check('المدير التقني يقرأ المفتاح الممنوح له', () => assertSucceeds(fdb.collection('kah_emergency').doc('grant').get()));
await check('بالمفتاح: يقرأ ملفات الموظفين', () => assertSucceeds(fdb.collection('kah_staff_files').doc('SF1').get()));
await check('بالمفتاح: يقرأ تقارير الحضور', () => assertSucceeds(fdb.collection('kah_att_reports').doc('AR1').get()));
await check('بالمفتاح: يقرأ حالة حياك', () => assertSucceeds(fdb.collection('kah_hayak_outages').doc('HO1').get()));
await check('بالمفتاح: التقرير الشهري يبقى للمدير', () => assertFails(fdb.collection('kah_mr').doc('2026-09').set({ key: '2026-09', notes: '', notesBy: 'x', notesAtMs: now(), approvedAtMs: now(), approvedBy: 'x', approvedByUid: 'uFounder', approvedRole: '2030' })));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_emergency').doc('grant').set(gr('uSup', 3600000)); });
await check('مفتاح باسم مستخدم آخر لا يفتح شيئاً', () => assertFails(fdb.collection('kah_staff_files').doc('SF1').get()));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_emergency').doc('grant').set(gr('uFounder', -3600000)); });
await check('مفتاح منتهٍ لا يفتح شيئاً', () => assertFails(fdb.collection('kah_staff_files').doc('SF1').get()));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_emergency').doc('grant').set(gr('uFounder', 3600000)); });
await check('المدير يسحب المفتاح', () => assertSucceeds(dirDb.collection('kah_emergency').doc('grant').delete()));
await check('بعد السحب: محجوب من جديد', () => assertFails(fdb.collection('kah_staff_files').doc('SF1').get()));
await check('مدير الإدارة يوقف وضع التسليم', () => assertSucceeds(dirDb.collection('kah_system').doc('handover').set({ active: false, atMs: now(), by: 'المدير', byRole: '1020' })));
await check('بعد إيقاف التسليم: المدير التقني يقرأ من جديد', () => assertSucceeds(fdb.collection('kah_staff_files').doc('SF1').get()));

// ===== نموذج تشغيل الجهة =====
const om = (d, db) => db.collection('kah_system').doc(d);
const rq = (status, byRole) => ({ status, roles: [{ name: 'مشرف', sees: 'الطلبات', approves: '', reportsTo: 'المدير' }], atMs: now(), by: 'x', byRole });
await check('المدير يختار النموذج الحالي', () => assertSucceeds(om('opmodel', dirDb).set({ mode: 'current', atMs: now(), by: 'المدير', byRole: '1020' })));
await check('المدير التقني لا يختار النموذج', () => assertFails(om('opmodel', fdb).set({ mode: 'custom', atMs: now(), by: 'x', byRole: '2030' })));
await check('المشرف لا يرسل طلب نموذج', () => assertFails(om('opmodel_req', as('uSup')).set(rq('new', '5060'))));
await check('المدير يرسل طلب نموذج عمل', () => assertSucceeds(om('opmodel_req', dirDb).set(rq('new', '1020'))));
await check('المدير لا يعتمد قبل التنفيذ', () => assertFails(om('opmodel_req', dirDb).set(rq('approved', '1020'))));
await check('المدير التقني لا يعدّل الأدوار', () => assertFails(om('opmodel_req', fdb).set({ ...rq('working', '2030'), roles: [{ name: 'آخر', sees: '', approves: '', reportsTo: '' }] })));
await check('المدير التقني يبدأ التنفيذ', () => assertSucceeds(om('opmodel_req', fdb).set(rq('working', '2030'))));
await check('المدير التقني لا يعتمد', () => assertFails(om('opmodel_req', fdb).set(rq('approved', '2030'))));
await check('المدير يعتمد بعد التنفيذ', () => assertSucceeds(om('opmodel_req', dirDb).set(rq('approved', '1020'))));

// ===== فرض الاشتراكات من الخادم (الكتابة فقط؛ البيانات تبقى محفوظة) =====
const ent = (off) => env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_features').doc('entitlements').set({ off, plan: 'custom', updatedBy: 'x', atMs: now() }); });
const toneDoc = () => as('uDrv').collection('kah_user_tones').doc('uDrv');
await ent([]);
await check('الاشتراك: النغمات مفعّلة فتُكتب', () => assertSucceeds(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await ent(['tones']);
await check('الاشتراك: النغمات موقوفة فتُرفض الكتابة', () => assertFails(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await check('الاشتراك: نغمة محفوظة تبقى مقروءة', () => assertSucceeds(toneDoc().get()));
await ent(['fleet', 'staff', 'reports', 'perfcoach']);
await check('الاشتراك: الأسطول موقوف يُرفض إنشاء مركبة', () => assertFails(as('uFleet').collection('kah_fleet').doc('GATE1').set({ plate: 'X' })));
await check('الاشتراك: شؤون الموظفين موقوفة تُرفض كتابة تقرير حضور', () => assertFails(dirDb.collection('kah_att_reports').doc('GATE2').set({ kind: 'late' })));
await check('الاشتراك: مساعد التقييم موقوف يُرفض حفظ الخطة', () => assertFails(as('uDrv').collection('kah_perf_plans').doc('uDrv').set({ a: 1 })));
await ent([]);
await check('الاشتراك: بعد التفعيل تعود النغمات', () => assertSucceeds(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_features').doc('entitlements').delete(); });
await check('الاشتراك: بلا إعداد تعمل كل الميزات', () => assertSucceeds(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));

// ===== بطاقة الاشتراك =====
const sb = (end) => ({ entity: 'جهة', startMs: now(), endMs: end, atMs: now(), by: 'x' });
await check('المدير التقني يحفظ بطاقة الاشتراك', () => assertSucceeds(om('subscription', fdb).set(sb(now() + 86400000))));
await check('بطاقة بنهاية قبل البداية مرفوضة', () => assertFails(om('subscription', fdb).set(sb(now() - 86400000))));
await check('المدير لا يكتب بطاقة الاشتراك', () => assertFails(om('subscription', dirDb).set(sb(now() + 86400000))));
await check('المدير يقرأ بطاقة الاشتراك', () => assertSucceeds(om('subscription', dirDb).get()));
await check('المشرف لا يقرأ بطاقة الاشتراك', () => assertFails(om('subscription', as('uSup')).get()));

// ===== انتهاء الاشتراك: مهلة سماح 30 يوماً ثم قفل الكتابة على الخدمات الإضافية =====
const subAt = (endMs) => env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_system').doc('subscription').set({ entity: 'ج', startMs: endMs - 86400000 * 365, endMs, atMs: now(), by: 'x' }); });
await subAt(now() - 10 * 86400000);
await check('اشتراك منتهٍ ضمن مهلة السماح: الكتابة تعمل', () => assertSucceeds(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await subAt(now() - 40 * 86400000);
await check('اشتراك منتهٍ بعد مهلة السماح: الكتابة على الإضافية مرفوضة', () => assertFails(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await check('بعد انتهاء المهلة: القراءة تبقى', () => assertSucceeds(toneDoc().get()));
await subAt(now() + 30 * 86400000);
await check('اشتراك ساريّ: الكتابة تعمل', () => assertSucceeds(toneDoc().set({ data: 'UklGRg', mime: 'audio/wav', atMs: now() })));
await env.withSecurityRulesDisabled(async (c) => { await c.firestore().collection('kah_system').doc('subscription').delete(); });

await env.cleanup();
const failed = results.filter((r) => !r[0]);
console.log(`\nTOTAL ${results.length - failed.length} / ${results.length}`);
process.exit(failed.length ? 1 : 0);
