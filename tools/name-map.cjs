// جدول الأسماء الحقيقية ← الوهمية (مصدر واحد مع demo.html). لا يُستبدل اسم المؤسس إلا بالمطابقة التامة وفي مجموعة kah_system فقط.
const fs = require('fs'), path = require('path');
const demo = fs.readFileSync(path.join(__dirname, '..', 'demo.html'), 'utf8');
const R = eval('[' + demo.match(/var R = \[([\s\S]*?)\n  \];/)[1] + ']');
const FOUNDER = new Set(['فهد بن عطاالله القرشي', 'فهد عطاالله القرشي', 'فهد القرشي', 'Fahad Al-Qurashi', 'data-en="Fahad bin Atallah Al-Qurashi">زياد العمري']);
const EXTRA = [
  ['ص. ريم عبد الحفيظ محجوب', 'ص. لمى عبدالرحمن الفيفي'], ['ريم عبد الحفيظ محجوب', 'لمى عبدالرحمن الفيفي'], ['Ph. Reem Abdulhafeez Mahjoub', 'Ph. Lama Abdulrahman Al-Faifi'],
  ['د. هاني سراج الجدلي', 'د. بندر بن حمد العسيري'], ['هاني سراج الجدلي', 'بندر حمد العسيري'], ['Dr. Hani Siraj Al-Jadali', 'Dr. Bandar Hamad Al-Asiri']
];
const PAIRS = [...R.filter((p) => !FOUNDER.has(p[0])), ...EXTRA].filter((p) => p[0].length >= 4);
const EXACT = { 'فهد القرشي': 'زياد العمري', 'فهد عطاالله القرشي': 'زياد العمري', 'فهد عطالله القرشي': 'زياد العمري' };
module.exports = { PAIRS, EXACT };
