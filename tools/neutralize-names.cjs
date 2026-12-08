// يحوّل index.html إلى الهوية المحايدة: يطبّق جدول الاستبدال المعرّف في demo.html (مصدر واحد) مع إبقاء اسم المؤسس
// في حقوق الملكية وحساب مدير النظام التقني، ويستبدله فقط حين يظهر كسائق في الجداول.
// الاستخدام: node tools/neutralize-names.cjs [--check]   (--check: يطبع ما تبقى ولا يكتب)
const fs = require('fs');
const demo = fs.readFileSync('demo.html', 'utf8');
const R = eval('[' + demo.match(/var R = \[([\s\S]*?)\n  \];/)[1] + ']');
const FOUNDER = new Set(['فهد بن عطاالله القرشي', 'فهد عطاالله القرشي', 'فهد القرشي', 'Fahad Al-Qurashi', 'data-en="Fahad bin Atallah Al-Qurashi">زياد العمري']);
const table = R.filter((p) => !FOUNDER.has(p[0]));
// الاسم نفسه حين يكون سائقاً في الجدول فقط
const DRIVER = [
  ['فهد القرشي (سائق الوردية الليلية)', 'زياد العمري (سائق الوردية الليلية)'],
  ['Fahad Al-Qurashi (Night Driver)', 'Ziyad Al-Omari (Night Driver)'],
  ["name: 'فهد القرشي', enName: 'Fahad Al-Qurashi'", "name: 'زياد العمري', enName: 'Ziyad Al-Omari'"],
  ["{ n: 'فهد عطاالله القرشي', off: [5, 6] }", "{ n: 'زياد العمري', off: [5, 6] }"],
  ['"فهد عطاالله القرشي": "Fahad Atallah Al-Qurashi"', '"زياد العمري": "Ziyad Al-Omari"'],
  ["const F = 'فهد القرشي'", "const F = 'زياد العمري'"],
  ['(فهد القرشي = فهد عطاالله القرشي،', '(الاسم نفسه بصيغتين،']
];
const EXTRA = [
  ['ص. ريم عبد الحفيظ محجوب', 'ص. لمى عبدالرحمن الفيفي'], ['ريم عبد الحفيظ محجوب', 'لمى عبدالرحمن الفيفي'], ['Ph. Reem Abdulhafeez Mahjoub', 'Ph. Lama Abdulrahman Al-Faifi'],
  ['د. هاني سراج الجدلي', 'د. بندر بن حمد العسيري'], ['هاني سراج الجدلي', 'بندر حمد العسيري'], ['Dr. Hani Siraj Al-Jadali', 'Dr. Bandar Hamad Al-Asiri']
];
let t = fs.readFileSync('index.html', 'utf8');
if (process.argv[2] !== '--check') {
  [...table, ...DRIVER, ...EXTRA].forEach((p) => { t = t.split(p[0]).join(p[1]); });
  fs.writeFileSync('index.html', t);
}
const left = ['الجدلي', 'محجوب باقي', 'هاني', 'القرني', 'الغامدي', 'العامري', 'المالكي', 'المولد', 'حداد', 'السلمي', 'المشعلي', 'البارقي', 'خيري', 'الملك عبدالعزيز بجدة', 'تجمع جدة الصحي الأول']
  .map((k) => [k, t.split(k).length - 1]).filter((x) => x[1]);
console.log('remaining markers:', JSON.stringify(left));
