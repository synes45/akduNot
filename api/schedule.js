import { parseSchedule } from './_parse.js';

const SRC = 'https://tipmys.akdeniz.edu.tr/fct/events/public-excel-download/?program=';

// Türkiye sabit UTC+3 (yaz saati yok), yani 03:00 TR = 00:00 UTC. Bir sonraki 03:00'e kalan saniye.
export const untilNight = (now = Date.now()) => Math.max(60, Math.ceil((86400000 - (now % 86400000)) / 1000));

// Fakülte sunucusu CORS izni vermediği için Excel burada çekilip JSON'a çevrilir.
export default async function handler(req, res) {
  const donem = new URL(req.url, 'http://x').searchParams.get('donem');
  if (!['1', '2', '3'].includes(donem)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'donem 1, 2 veya 3 olmalı' }));
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const r = await fetch(`${SRC}${donem}&committee=&include_course=1&include_service=1&include_program=1`, {
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    const events = parseSchedule(await r.arrayBuffer());
    // Tipmys'i yormamak için CDN'de gece 03:00'e kadar tut; tipmys hata verirse eski program gösterilmeye devam eder.
    res.setHeader('Cache-Control', `public, s-maxage=${untilNight()}, stale-while-revalidate=86400, stale-if-error=604800`);
    res.end(JSON.stringify({ updated: new Date().toISOString(), events }));
  } catch (err) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: 'Ders programı alınamadı', detail: String(err.message || err) }));
  }
}
