// "GRUP A1-2", "Grup A+B", "GRUP A ve GRUP B" -> ana grup harfleri. "Grup Çalışması", "Grupları" eşleşmez.
const SEG = /\b[Gg][Rr][Uu][Pp]\s+([A-D](?![a-zçğıöşü])[\d-]*(?:\s*(?:\+|ve|,)\s*(?:[Gg][Rr][Uu][Pp]\s+)?[A-D](?![a-zçğıöşü])[\d-]*)*)/g;

// "C,D grupları", "A-B-C-D GRUPLARI"
const LIST = /\b([A-D](?:\s*[,+-]\s*[A-D])*)\s+(?:grupları|GRUPLARI)/g;

export function groupsOf(e) {
  const out = new Set(), txt = `${e.g} ${e.n}`;
  for (const [, seg] of [...txt.matchAll(SEG), ...txt.matchAll(LIST)]) {
    for (const m of seg.matchAll(/[A-D]/g)) out.add(m[0]);
  }
  return [...out];
}

/** Yer alanından grup kodunu ayırır: "GRUP A1-2 · LABORATUVAR" -> { label: 'A1-2', rest: 'LABORATUVAR' } */
export function splitGroup(e) {
  for (const [field, re] of [['g', SEG], ['g', LIST], ['n', SEG], ['n', LIST]]) {
    const txt = e[field] || '';
    re.lastIndex = 0;
    const m = re.exec(txt);
    if (!m) continue;
    const label = re === SEG
      ? m[1].replace(/\s*(?:\+|ve|,)\s*(?:[Gg][Rr][Uu][Pp]\s+)?/g, '+')
      : m[1].match(/[A-D]/g).join('+');
    if (field !== 'g') return { label, rest: e.g };
    const rest = (txt.slice(0, m.index) + txt.slice(m.index + m[0].length))
      .replace(/\s*·\s*(?=\s*·|$)/g, '').replace(/^\s*·\s*/, '').trim();
    return { label, rest };
  }
  return { label: '', rest: e.g };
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
  if (/sınav(?!.*tanıtım)/.test(txt)) return 'exam';
  if (e.t === 'Uygulama') return 'lab';
  if (e.t.includes('Tersyüz')) return 'flip';
  return 'lecture';
}

/** Teorik derslerde devam zorunluluğu yok; uygulama, PDÖ, ÖÇM ve sınav zorunlu. */
export const MANDATORY = new Set(['lab', 'pdo', 'ocm', 'exam']);

const dayAdd = (key, n) => { const d = new Date(`${key}T12:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };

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
