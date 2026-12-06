// Normalises the Firebase service-account key written by the workflow and prints only non-secret facts.
const fs = require('fs');
const file = process.argv[2];
const raw = fs.readFileSync(file, 'utf8');
console.log('bytes:', raw.length);
let txt = raw.trim();
if (!txt.startsWith('{')) {
  txt = (txt.startsWith('"') ? '{' : '{"') + txt.replace(/,\s*$/, '') + (txt.endsWith('}') ? '' : '}');
  console.log('note: the key was pasted without its opening brace; repaired');
}
let j;
try { j = JSON.parse(txt); }
catch (e) { console.log('NOT valid JSON:', e.message, '| starts:', JSON.stringify(raw.slice(0, 3)), '| ends:', JSON.stringify(raw.slice(-3))); process.exit(1); }
fs.writeFileSync(file, JSON.stringify(j));
console.log('type:', j.type, '| project_id:', j.project_id, '| has private_key:', !!j.private_key, '| client_email domain:', String(j.client_email || '').split('@')[1]);
if (j.type !== 'service_account') process.exit(1);
