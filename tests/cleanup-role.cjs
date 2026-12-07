// One-off data cleanup for a removed role. Usage: node tests/cleanup-role.cjs <sa.json> <roleKey> <dry|delete>
// Dry run prints counts only (no names, phones or IDs beyond masked account codes).
const admin = require('firebase-admin');
const [, , keyFile, ROLE, MODE] = process.argv;
admin.initializeApp({ credential: admin.credential.cert(require(require('path').resolve(keyFile))) });
const db = admin.firestore();
const mask = (s) => String(s || '').replace(/.(?=.{2})/g, '•');
(async () => {
  const del = MODE === 'delete';
  const uids = new Set(), accs = new Set();
  const plan = [];
  const add = (label, refs, op = 'delete', data) => { if (refs.length) plan.push({ label, refs, op, data }); };
  // identify the accounts that ever held the role
  const [u, logins, presence, actions, devices] = await Promise.all([
    db.collection('users').where('roleKey', '==', ROLE).get(),
    db.collection('kah_logins').where('roleKey', '==', ROLE).get(),
    db.collection('kah_presence').where('roleKey', '==', ROLE).get(),
    db.collection('kah_action_logs').where('rk', '==', ROLE).get(),
    db.collection('kah_known_devices').where('rk', '==', ROLE).get(),
  ]);
  u.docs.forEach((d) => { uids.add(d.id); accs.add(d.data().accId); });
  logins.docs.forEach((d) => accs.add(d.data().accId));
  presence.docs.forEach((d) => { uids.add(d.id); accs.add(d.data().accId); });
  actions.docs.forEach((d) => { uids.add(d.data().uid); accs.add(d.data().acc); });
  devices.docs.forEach((d) => { uids.add(d.data().uid); accs.add(d.data().acc); });
  accs.delete(undefined); uids.delete(undefined);
  console.log('accounts found:', [...accs].map(mask).join(', ') || 'none', '| uids:', uids.size);
  add('users', u.docs.map((d) => d.ref));
  add('kah_logins', logins.docs.map((d) => d.ref));
  add('kah_presence', presence.docs.map((d) => d.ref));
  add('kah_action_logs (role)', actions.docs.map((d) => d.ref));
  add('kah_known_devices (role)', devices.docs.map((d) => d.ref));
  const byIn = async (col, field, values) => {
    const out = []; const v = [...values];
    for (let i = 0; i < v.length; i += 10) { const s = await db.collection(col).where(field, 'in', v.slice(i, i + 10)).get(); out.push(...s.docs.map((d) => d.ref)); }
    return out;
  };
  if (accs.size) {
    add('kah_audit_logs', await byIn('kah_audit_logs', 'actorId', accs));
    add('kah_failed_logins', await byIn('kah_failed_logins', 'acc', accs));
    add('kah_action_logs (acc)', await byIn('kah_action_logs', 'acc', accs));
  }
  if (uids.size) {
    add('kah_known_devices (uid)', await byIn('kah_known_devices', 'uid', uids));
    add('kah_locations', [...uids].map((x) => db.collection('kah_locations').doc(x)));
    add('kah_att_reports (about the account)', await byIn('kah_att_reports', 'uid', uids));
    add('kah_staff_files (owned)', await byIn('kah_staff_files', 'ownerUid', uids));
    add('kah_staff_file_chunks (owned)', await byIn('kah_staff_file_chunks', 'ownerUid', uids));
  }
  // approvals recorded by the role on monthly/annual reports: clear the approval, keep the report
  const mr = await db.collection('kah_mr').where('approvedRole', '==', ROLE).get();
  add('kah_mr approvals (cleared, report kept)', mr.docs.map((d) => d.ref), 'update', { approvedAtMs: 0, approvedBy: '', approvedByUid: '', approvedRole: '' });
  // Firebase Auth accounts
  const authUsers = [];
  for (const acc of accs) { try { authUsers.push(await admin.auth().getUserByEmail(`${acc}@kah-transport.app`)); } catch (e) {} }
  for (const id of uids) { try { const x = await admin.auth().getUser(id); if (!authUsers.some((a) => a.uid === x.uid)) authUsers.push(x); } catch (e) {} }
  // de-duplicate refs per path
  const seen = new Set(); let total = 0;
  for (const p of plan) { p.refs = p.refs.filter((r) => !seen.has(r.path) && seen.add(r.path)); console.log(`${p.op === 'update' ? 'update' : 'delete'} ${p.label}: ${p.refs.length}`); total += p.refs.length; }
  console.log('auth accounts:', authUsers.length, '| documents:', total, '| mode:', del ? 'DELETE' : 'dry run');
  if (!del) return;
  for (const p of plan) {
    for (let i = 0; i < p.refs.length; i += 400) {
      const b = db.batch();
      p.refs.slice(i, i + 400).forEach((r) => (p.op === 'update' ? b.update(r, p.data) : b.delete(r)));
      await b.commit();
    }
  }
  for (const a of authUsers) await admin.auth().deleteUser(a.uid);
  console.log('done: deleted', total, 'documents and', authUsers.length, 'auth accounts');
})().catch((e) => { console.error('CLEANUP FAILED:', e.code || '', e.message); process.exit(1); });
