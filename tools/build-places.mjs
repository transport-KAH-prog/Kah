// Builds places.json — Waddiha's own places directory — from OpenStreetMap (ODbL, © OpenStreetMap contributors).
// Scope: hospitals, health centres, clinics, labs and blood banks in and around Jeddah; hospitals in Makkah;
// the airport; malls, markets, attractions, parks, beaches and the Corniche in Jeddah.
// Run: node tools/build-places.mjs  (writes ./places.json)
import { writeFileSync } from 'node:fs';

const JED = '21.0,38.9,22.4,39.65';      // Jeddah and its surroundings (Thuwal to Al-Lith road)
const JED_CITY = '21.2,38.95,22.0,39.4'; // Jeddah city for tourism/commerce
const MAK = '21.25,39.65,21.6,40.05';    // Makkah
const query = `[out:json][timeout:240];
(
  nwr["amenity"~"^(hospital|clinic)$"](${JED});
  nwr["healthcare"~"^(hospital|clinic|centre|laboratory|blood_donation|blood_bank|dialysis|rehabilitation)$"](${JED});
  nwr["amenity"="hospital"](${MAK});
  nwr["healthcare"="hospital"](${MAK});
  nwr["aeroway"~"^(aerodrome|terminal)$"]["name"](${JED});
  nwr["shop"="mall"](${JED_CITY});
  nwr["amenity"="marketplace"]["name"](${JED_CITY});
  nwr["tourism"~"^(attraction|museum|theme_park|viewpoint|zoo|aquarium|gallery)$"]["name"](${JED_CITY});
  nwr["leisure"~"^(park|beach_resort|water_park|marina)$"]["name"](${JED_CITY});
  nwr["natural"="beach"]["name"](${JED_CITY});
  nwr["name"~"كورنيش|Corniche|الواجهة البحرية|Waterfront|نافورة الملك فهد|King Fahd.?s Fountain|جدة التاريخية|البلد التاريخية|Al.?Balad",i](${JED_CITY});
  nwr["amenity"="university"]["name"](${JED});
  nwr["amenity"="doctors"]["name"~"مركز|مجمع|center|centre|clinic",i](${JED});
  nwr["name"~"مركز صحي|مركز الرعاية|الرعاية الصحية الأولية|رعاية أولية|Primary Health|Health Cent",i](${JED});
  nwr["healthcare"]["name"](${JED});
  node["place"~"^(suburb|neighbourhood|quarter|town|village|city)$"]["name"](21.0,38.9,22.4,40.05);
);
out center tags;`;

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function fetchOverpass() {
  let last;
  for (const url of ENDPOINTS.flatMap((u) => [u, u])) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'waddiha-places-builder/1.0 (https://waddiha.net)' }, body: 'data=' + encodeURIComponent(query) });
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      const j = await r.json();
      if (!Array.isArray(j.elements) || !j.elements.length) throw new Error(url + ' empty');
      console.log('fetched', j.elements.length, 'elements from', url);
      return j.elements;
    } catch (e) { last = e; console.log('failed', url, String(e).slice(0, 200)); await new Promise((r) => setTimeout(r, 5000)); }
  }
  throw last;
}

const inBox = (b, la, lo) => { const [s, w, n, e] = b.split(',').map(Number); return la >= s && la <= n && lo >= w && lo <= e; };
const hasArabic = (s) => /[؀-ۿ]/.test(s || '');
function category(t, name) {
  const n = name || '';
  if (t.aeroway) return 'airport';
  if (t.amenity === 'hospital' || t.healthcare === 'hospital' || /مستشفى|مستشفي|مدينة .*الطبية|hospital/i.test(n) && (t.amenity || t.healthcare)) return 'hospital';
  if (t.healthcare === 'blood_donation' || t.healthcare === 'blood_bank' || /بنك الدم|blood bank/i.test(n)) return 'blood';
  if (t.healthcare === 'laboratory' || /مختبر|laboratory|\blab\b/i.test(n) && (t.amenity || t.healthcare)) return 'lab';
  if (t.healthcare === 'centre' || /مركز صحي|مركز الرعاية|رعاية أولية|الرعاية الصحية الأولية|primary (health ?)?care|health cent(er|re)|PHC/i.test(n)) return 'phc';
  if (t.amenity === 'clinic' || t.healthcare === 'clinic' || t.healthcare === 'dialysis' || t.healthcare === 'rehabilitation') return 'clinic';
  if (t.shop === 'mall') return 'mall';
  if (/كورنيش|corniche|الواجهة البحرية|waterfront|نافورة الملك فهد|fountain/i.test(n) && (t.leisure || t.natural || t.place || (t.tourism && t.tourism !== 'hotel') || t.man_made)) return 'corniche';
  if (/جدة التاريخية|البلد التاريخية|al.?balad/i.test(n) && !t.amenity && !t.shop && t.tourism !== 'hotel') return 'attraction';
  if (t.amenity === 'marketplace') return 'market';
  if (t.leisure === 'beach_resort' || t.natural === 'beach') return 'beach';
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
  if (t.leisure === 'park' || t.leisure === 'water_park' || t.leisure === 'marina' || t.tourism === 'theme_park' || t.tourism === 'zoo' || t.tourism === 'aquarium') return 'park';
  if (t.tourism && !/hotel|guest_house|apartment|hostel|motel|chalet|camp/.test(t.tourism)) return 'attraction';
  if (t.amenity === 'university') return 'university';
  return '';
}
const dist = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * R; };

const els = await fetchOverpass();
const areas = [];
const out = [];
const cornicheRoads = [];
for (const e of els) {
  const t = e.tags || {};
  const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
  if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
  if (t.place) {
    const an = t['name:ar'] || (hasArabic(t.name) ? t.name : '');
    if (an) areas.push({ n: an, la, lo, big: /^(town|city|village)$/.test(t.place) });
    continue;
  }
  const ar = (t['name:ar'] || (hasArabic(t.name) ? t.name : '') || '').trim();
  const en = (t['name:en'] || (!hasArabic(t.name) ? t.name : '') || '').trim();
  const name = ar || en;
  if (!name || name.length < 3 || !/[A-Za-z\u0600-\u06FF]{2}/.test(name)) continue;  // skip numbers-only names
  if (/^(حديقة|حديقه|park|garden|منتزه)$/i.test(name)) continue;                      // generic, unnamed parks
  if (/\b(turn|entrance|exit|gate|parking)\b|مدخل|مخرج|موقف سيارات|بوابة رقم/i.test(name) && !t.tourism) continue; // entrances, turns, car parks
  if (t.highway && /كورنيش|corniche/i.test(name)) { cornicheRoads.push({ la, lo }); continue; }
  if (t.highway || t.railway || t.route) continue;                                      // roads are not places
  if (/hotel|guest_house|apartment|hostel|motel/.test(t.tourism || '')) continue;
  const c = category(t, ar + ' ' + en);
  if (!c) continue;
  // Makkah: hospitals only
  if (inBox(MAK, la, lo) && !inBox(JED, la, lo) && c !== 'hospital') continue;
  out.push({ i: e.type[0] + e.id, n: name.slice(0, 120), e: en && en !== name ? en.slice(0, 120) : '', c, la: +la.toFixed(6), lo: +lo.toFixed(6) });
}
// The Corniche is mapped as roads: one entry point per section, at the middle of that section's road segments.
for (const [n, e, lo, hi] of [['الكورنيش الشمالي (أبحر)', 'North Corniche (Obhur)', 21.66, 22.0], ['الكورنيش الأوسط', 'Middle Corniche', 21.53, 21.66], ['الكورنيش الجنوبي', 'South Corniche', 21.2, 21.53]]) {
  const seg = cornicheRoads.filter((r) => r.la >= lo && r.la < hi);
  if (!seg.length) continue;
  seg.sort((a, b) => a.la - b.la);
  const mid = seg[Math.floor(seg.length / 2)];
  out.push({ i: 'corniche-' + lo, n, e, c: 'corniche', la: +mid.la.toFixed(6), lo: +mid.lo.toFixed(6) });
}
// nearest named area (district / town) for the second line in search results
for (const p of out) {
  let best = null, bd = Infinity;
  for (const a of areas) { const d = dist(p.la, p.lo, a.la, a.lo); if (d < bd) { bd = d; best = a; } }
  if (best && bd < (best.big ? 12000 : 3500)) p.a = best.n;
  if (inBox(MAK, p.la, p.lo) && !inBox(JED, p.la, p.lo)) p.a = p.a ? p.a + '، مكة المكرمة' : 'مكة المكرمة';
}
// drop duplicates: the same name nearby (200 m for health facilities, 2 km for parks, beaches, the Corniche etc.)
const HEALTH = new Set(['hospital', 'phc', 'clinic', 'lab', 'blood']);
const kept = [];
for (const p of out) {
  const r = HEALTH.has(p.c) ? 200 : 2000;
  if (kept.some((k) => k.n === p.n && dist(k.la, k.lo, p.la, p.lo) < r)) continue;
  kept.push(p);
}
const ORDER = ['hospital', 'phc', 'blood', 'lab', 'clinic', 'airport', 'corniche', 'mall', 'market', 'attraction', 'museum', 'beach', 'park', 'university'];
kept.sort((a, b) => ORDER.indexOf(a.c) - ORDER.indexOf(b.c) || a.n.localeCompare(b.n, 'ar'));
const counts = {}; kept.forEach((p) => { counts[p.c] = (counts[p.c] || 0) + 1; });
const doc = { v: 1, builtAt: new Date().toISOString(), source: '© OpenStreetMap contributors (ODbL)', counts, places: kept };
writeFileSync('places.json', JSON.stringify(doc));
console.log('places', kept.length, JSON.stringify(counts));
