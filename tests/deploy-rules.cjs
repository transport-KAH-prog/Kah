// Publishes firestore.rules through the Firebase Rules REST API using the service-account key.
// Needs only Firebase Rules permissions (no Service Usage access, unlike `firebase deploy`).
const fs = require('fs');
const path = require('path');
const { GoogleAuth } = require('google-auth-library');
(async () => {
  const keyFile = process.argv[2];
  const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
  const project = key.project_id;
  const content = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const auth = new GoogleAuth({ keyFile, scopes: ['https://www.googleapis.com/auth/cloud-platform', 'https://www.googleapis.com/auth/firebase'] });
  const client = await auth.getClient();
  const base = `https://firebaserules.googleapis.com/v1/projects/${project}`;
  const rs = await client.request({ url: `${base}/rulesets`, method: 'POST', data: { source: { files: [{ name: 'firestore.rules', content }] } } });
  console.log('ruleset created:', rs.data.name);
  const releaseName = `projects/${project}/releases/cloud.firestore`;
  const rel = await client.request({ url: `${base}/releases/cloud.firestore`, method: 'PATCH', data: { release: { name: releaseName, rulesetName: rs.data.name } } });
  console.log('released:', rel.data.name, '->', rel.data.rulesetName, '| updated', rel.data.updateTime);
})().catch((e) => {
  const d = e.response && e.response.data;
  console.error('DEPLOY FAILED:', e.message, d ? JSON.stringify(d).slice(0, 600) : '');
  process.exit(1);
});
