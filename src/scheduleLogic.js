// Grup kodu: A, B1, A1-2 ... (arkasında harf yoksa; "Ders", "Çalışma" eşleşmez)
const TOK = String.raw`[A-D](?:\d(?:-\d)?)?(?![A-Za-zçğıöşüÇĞİÖŞÜ])`;
const LST = String.raw`${TOK}(?:\s*(?:\+|,|-|ve)\s*${TOK})*`;
const GRUP = String.raw`[Gg][RrEe][Uu][Pp]`; // "GEUP" yazım hatası dahil
// "GRUP A1-2", "Grup A+B", "GRUP A ve GRUP B"
const SEG = String.raw`\b${GRUP}\s+(${TOK}(?:\s*(?:\+|,|ve)\s*(?:${GRUP}\s+)?${TOK})*)`;
// "C,D grupları", "A-B-C-D GRUPLARI", "A1 GRUBU", "B grubu", "D rubu"
const SUF = String.raw`(?:^|[\s·(])(${LST})\s+(?:grupları|Grupları|GRUPLARI|grubu|Grubu|GRUBU|rubu)`;
// Yer alanı doğrudan harfle başlıyorsa: "A · LAB"
const LEAD = String.raw`^(${TOK})\s*·`;

// Bayraksız/yeni RegExp: paylaşılan /g regex'lerinin lastIndex durumu çağrılar arasında taşınmasın.
const PATTERNS = { g: [SEG, SUF, LEAD], n: [SEG] }; // ders adında yalnız "GRUP X" biçimi aranır ("Kan Grupları" vb. takılmasın)

/** Alan içindeki grup eşleşmeleri: [{ index, text, tokens: ['A1-2', 'B'] }] */
function matches(e, field) {
  const txt = e[field] || '', out = [];
  for (const src of PATTERNS[field]) {
    for (const m of txt.matchAll(new RegExp(src, 'g'))) {
      out.push({ index: m.index, text: m[0], tokens: m[1].match(new RegExp(TOK, 'g')) });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

/** Kaydın ana grup harfleri: "GRUP A1-2" -> ['A'], "A grubu · --- · B grubu" -> ['A', 'B'] */
export function groupsOf(e) {
  const out = new Set();
  for (const f of ['g', 'n']) for (const m of matches(e, f)) for (const t of m.tokens) out.add(t[0]);
  return [...out];
}

/** Yer alanından grup kodunu ayırır: "GRUP A1-2 · LABORATUVAR" -> { label: 'A1-2', rest: 'LABORATUVAR' } */
export function splitGroup(e) {
  const g = e.g || '', inG = matches(e, 'g');
  const found = inG.length ? inG : matches(e, 'n');
  if (!found.length) return { label: '', rest: g };
  const label = [...new Set(found.flatMap(m => m.tokens))].join('+');
  if (!inG.length) return { label, rest: g };
  let rest = g;
  for (const m of [...inG].reverse()) rest = rest.slice(0, m.index) + ' · ' + rest.slice(m.index + m.text.length);
  rest = [...new Set(rest.split('·').map(x => x.trim()).filter(x => x && !/^-+$/.test(x)))].join(' · ');
  return { label, rest };
}

/** Grupsuz dersler herkese açıktır; gruplu ders yalnız o gruba görünür. */
export const inGroup = (e, g) => !g || (e => !e.length || e.includes(g))(groupsOf(e));

export function kindOf(e) {
  const txt = `${e.k} ${e.n} ${e.t}`.toLocaleLowerCase('tr');
  if (txt.includes('serbest çalışma')) return 'free';
  // Tatil/etkinlik kayıtlarının türü boş gelir; "yaralanma", "boyanma" gibi ders adlarına takılmamak için tam kelime aranır.
  if (!e.t) {
    if (txt.includes('tıp bayramı')) return 'event';
    if (/bayram|yılbaşı|tatil|arife|emek ve dayanışma|demokrasi ve milli birlik/.test(txt)) return 'holiday';
    if (/(^|\s)(anma|töreni?|etkinlikleri|öğrenci günleri)(\s|$)|kulüp tanıtım/.test(txt)) return 'event';
  }
  if (txt.includes('pdö')) return 'pdo';
  if (txt.includes('öçm') || txt.includes('özel çalışma modülü')) return 'ocm';
  if (/sınav(?!.*tanıtım)/.test(txt) || (/\bosce\b/.test(txt) && !txt.includes('demo'))) return 'exam';
  if (e.t === 'Uygulama') return 'lab';
  if (e.t.includes('Tersyüz')) return 'flip';
  return 'lecture';
}

/** Teorik derslerde devam zorunluluğu yok; uygulama, PDÖ, ÖÇM ve sınav zorunlu. */
export const MANDATORY = new Set(['lab', 'pdo', 'ocm', 'exam']);

const dayAdd = (key, n) => { const d = new Date(`${key}T12:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };

/** Birden çok güne yayılan kaydı (örn. Yarıyıl Tatili 25.01-05.02) her gün için ayrı kayda böler. */
export function splitDays(e) {
  const a = e.s.slice(0, 10), b = e.e.slice(0, 10);
  if (b <= a) return [e];
  const out = [];
  for (let d = a; d <= b; d = dayAdd(d, 1)) out.push({ ...e, s: `${d}${e.s.slice(10)}`, e: `${d}${e.e.slice(10)}` });
  return out;
}

/**
 * from..to aralığında zorunlu etkinliği olmayan ardışık gün blokları (hafta sonları dahil).
 * events: { s, kind } listesi. Dönen: [{ start, end, days, workdays, theory }]
 */
export function freeGaps(events, from, to, minDays = 3) {
  const busy = new Set(), theory = {};
  for (const e of events) {
    const d = e.s.slice(0, 10);
    if (MANDATORY.has(e.kind)) busy.add(d);
    else if (e.kind === 'lecture' || e.kind === 'flip') theory[d] = (theory[d] || 0) + 1;
  }
  const out = [];
  let cur = null;
  for (let d = from; d <= to; d = dayAdd(d, 1)) {
    if (busy.has(d)) { cur = null; continue; }
    if (!cur) out.push(cur = { start: d, end: d, days: 0, workdays: 0, theory: 0 });
    const wd = new Date(`${d}T12:00`).getDay();
    cur.end = d; cur.days++; cur.theory += theory[d] || 0;
    if (wd !== 0 && wd !== 6) cur.workdays++;
  }
  return out.filter(g => g.days >= minDays);
}
