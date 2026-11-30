import { unzipSync, strFromU8 } from 'fflate';

const unescape = s => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const DATE = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/;
// "14.09.2026 08:30" -> "2026-09-14T08:30" (Türkiye yerel saati, saat dilimi eklenmez)
const iso = s => { const m = DATE.exec(s); return m && `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}`; };
const dash = s => (s && s !== '-' ? s.replace(/\s*\n\s*/g, ' · ') : '');

/** tipmys "public-excel-download" çıktısını (inlineStr hücreli tek sayfa) etkinlik listesine çevirir. */
export function parseSchedule(buf) {
  const files = unzipSync(new Uint8Array(buf), { filter: f => f.name === 'xl/worksheets/sheet1.xml' });
  const xml = files['xl/worksheets/sheet1.xml'];
  if (!xml) throw new Error('sheet1.xml not found');
  const out = [];
  for (const [, row] of strFromU8(xml).matchAll(/<row[^>]*>(.*?)<\/row>/gs)) {
    const c = {};
    for (const [, col, body] of row.matchAll(/<c r="([A-Z]+)\d+"[^>]*?(?:\/>|>(.*?)<\/c>)/gs)) {
      c[col] = unescape((body || '').replace(/<[^>]+>/g, '')).trim();
    }
    const s = iso(c.A);
    let e = iso(c.B);
    if (!s || !e) continue; // başlık / kurul ayırıcı satırları
    if (e < s) e = s; // kaynakta ters girilmiş saatler var (örn. 09:30-09:20)
    out.push({
      s, e,
      k: dash(c.C),
      n: dash(c.D),
      t: dash(c.E),
      d: dash(c.F),
      h: dash(c.G),
      g: dash(c.H),
    });
  }
  return out;
}
