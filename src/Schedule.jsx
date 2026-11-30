import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PERIODS } from './config';
import { buzz } from './calc';
import { Seg, Chevron } from './ui';
import { groupsOf, inGroup, kindOf, MANDATORY, freeGaps, splitGroup } from './scheduleLogic';

const VIEWS = [{ id: 'list', label: 'Liste' }, { id: 'month', label: 'Takvim' }, { id: 'gaps', label: 'Tatil' }];
const WD = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

// Saatler kaynakta Türkiye yerel saati; "sv" yereli YYYY-MM-DD HH:mm biçimini verir.
const nowKey = () => new Date().toLocaleString('sv').slice(0, 16).replace(' ', 'T');
const dateOf = key => new Date(`${key}T12:00`);
const keyOf = d => d.toLocaleDateString('sv');
const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
const mins = t => +t.slice(11, 13) * 60 + +t.slice(14, 16);
const longDay = key => dateOf(key).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

const KIND = {
  lecture: { label: 'Teorik', bar: 'bg-[#E5CD82]', chip: 'bg-[#F5E6B3]/30 text-[#8F6D1D] dark:text-[#F3E5AB]' },
  lab: { label: 'Uygulama', bar: 'bg-emerald-400', chip: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' },
  flip: { label: 'Tersyüz', bar: 'bg-sky-400', chip: 'bg-sky-500/12 text-sky-700 dark:text-sky-300' },
  pdo: { label: 'PDÖ', bar: 'bg-violet-400', chip: 'bg-violet-500/12 text-violet-700 dark:text-violet-300' },
  ocm: { label: 'ÖÇM', bar: 'bg-orange-400', chip: 'bg-orange-500/12 text-orange-700 dark:text-orange-300' },
  exam: { label: 'Sınav', bar: 'bg-rose-500', chip: 'bg-rose-500/12 text-rose-700 dark:text-rose-300' },
  holiday: { label: 'Tatil', bar: 'bg-teal-400', chip: 'bg-teal-500/12 text-teal-700 dark:text-teal-300' },
  event: { label: 'Etkinlik', bar: 'bg-pink-400', chip: 'bg-pink-500/12 text-pink-700 dark:text-pink-300' },
  free: { label: 'Serbest', bar: 'bg-zinc-300 dark:bg-zinc-600', chip: 'bg-zinc-500/10 text-zinc-500' },
};

/** Gün gün gruplar; aynı dersin art arda saatlerini (arası ≤ 10 dk) tek blokta birleştirir. */
export function groupByDay(events) {
  const days = {};
  for (const e of events) {
    const k = e.s.slice(0, 10), list = (days[k] ||= []), last = list.at(-1);
    if (last && last.n === e.n && last.g === e.g && last.t === e.t && last.h === e.h
      && e.s.slice(0, 10) === last.e.slice(0, 10) && mins(e.s) - mins(last.e) <= 10 && e.s >= last.s) {
      if (e.e > last.e) last.e = e.e;
    } else list.push({ ...e, kind: kindOf(e) });
  }
  for (const k in days) days[k].sort((a, b) => a.s.localeCompare(b.s));
  return days;
}

function useSchedule(donem) {
  const [st, setSt] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setSt({ loading: true });
    fetch(`/api/schedule?donem=${donem}`)
      .then(r => r.json().then(j => { if (!r.ok) throw new Error(j.error || r.status); return j; }))
      .then(j => live && setSt({ events: j.events, updated: j.updated }))
      .catch(err => live && setSt({ error: String(err.message || err) }));
    return () => { live = false; };
  }, [donem]);
  return st;
}

// En çok 2 hoca, fazlası "…"
const teachers = h => { const l = h.split(/\s*,\s*/).filter(Boolean); return l.slice(0, 2).join(', ') + (l.length > 2 ? '…' : ''); };

function DayList({ day, items, now }) {
  if (!items?.length) {
    return <p className="card-surface rounded-3xl px-5 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">Bu gün ders yok.</p>;
  }
  return (
    <ol className="space-y-2.5">
      {items.map((e, i) => {
        const K = KIND[e.kind], past = e.e <= now, current = e.s <= now && now < e.e;
        const free = e.kind === 'free', grp = splitGroup(e);
        return (
          <motion.li
            key={`${day}-${i}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.025, 0.25), duration: 0.2 }}
            className={`card-surface relative flex gap-3.5 overflow-hidden rounded-2xl py-3 pl-4 pr-4 ${past && !current ? 'opacity-55' : ''} ${current ? 'ring-2 ring-[#E5CD82]' : ''}`}
          >
            <span className={`absolute inset-y-0 left-0 w-1 ${K.bar}`} aria-hidden="true" />
            <div className="w-12 flex-none pt-0.5 text-right tabular-nums">
              <span className="block text-[13px] font-semibold text-zinc-900 dark:text-white">{e.s.slice(11)}</span>
              <span className="block text-[11px] text-zinc-400">{e.e.slice(11)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-[14px] leading-snug ${free ? 'text-zinc-500 dark:text-zinc-400' : 'font-medium text-zinc-900 dark:text-white'}`}>
                {e.d && !free ? `${e.d} - ${e.n || '—'}` : e.n || '—'}
              </p>
              {!free && (e.h || grp.rest) && (
                <p className="mt-1 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">
                  {[teachers(e.h), grp.rest].filter(Boolean).join(' · ')}
                </p>
              )}
              {!free && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${K.chip}`}>
                    {['lecture', 'lab', 'flip'].includes(e.kind) ? e.t || K.label : K.label}
                  </span>
                  {grp.label && (
                    <span className="rounded-full bg-zinc-900/6 px-2 py-0.5 text-[10.5px] font-semibold text-zinc-700 dark:bg-white/10 dark:text-zinc-200">Grup {grp.label}</span>
                  )}
                  {MANDATORY.has(e.kind) && (
                    <span className="rounded-full border border-zinc-900/10 px-2 py-0.5 text-[10.5px] font-semibold text-zinc-600 dark:border-white/15 dark:text-zinc-300">Devam zorunlu</span>
                  )}
                  {current && <span className="rounded-full bg-[#E5CD82] px-2 py-0.5 text-[10.5px] font-semibold text-zinc-900">Şimdi</span>}
                </div>
              )}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

const Arrow = ({ dir, onClick, label }) => (
  <button type="button" onClick={onClick} aria-label={label}
    className="card-surface grid size-10 flex-none place-items-center rounded-full text-zinc-600 dark:text-zinc-300">
    <span className={dir < 0 ? 'rotate-90' : '-rotate-90'}><Chevron open={false} /></span>
  </button>
);

function Month({ month, setMonth, day, setDay, days, today }) {
  const first = dateOf(`${month}-01`);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const shift = n => { const d = new Date(first.getFullYear(), first.getMonth() + n, 1); setMonth(keyOf(d).slice(0, 7)); buzz(6); };

  return (
    <section className="card-surface mb-5 rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <Arrow dir={-1} onClick={() => shift(-1)} label="Önceki ay" />
        <h2 className="text-[15px] font-semibold capitalize text-zinc-900 dark:text-white">
          {first.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
        </h2>
        <Arrow dir={1} onClick={() => shift(1)} label="Sonraki ay" />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WD.map(w => <span key={w} className="pb-1 text-[10.5px] font-medium uppercase text-zinc-400">{w}</span>)}
        {cells.map((k, i) => {
          if (!k) return <span key={`x${i}`} />;
          const items = days[k] || [];
          const real = items.filter(e => e.kind !== 'free');
          const exam = real.some(e => e.kind === 'exam');
          const must = DOT_ORDER.filter(kd => real.some(e => e.kind === kd));
          const dots = must.length ? must : real.some(e => e.kind === 'lecture' || e.kind === 'flip') ? ['lecture'] : [];
          const sel = k === day, isToday = k === today;
          return (
            <button key={k} type="button" onClick={() => { setDay(k); buzz(6); }}
              aria-label={`${longDay(k)}${real.length ? `, ${real.length} ders` : ''}${exam ? ', sınav var' : ''}`}
              aria-pressed={sel}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-[13px] tabular-nums transition-colors ${
                sel ? 'bg-[#E5CD82] font-semibold text-zinc-900'
                  : isToday ? 'font-semibold text-[#9C7924] ring-1 ring-[#E5CD82] dark:text-[#F3E5AB]'
                    : real.length ? 'text-zinc-800 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-600'
              }`}>
              {+k.slice(8)}
              {dots.length > 0 && (
                <span className="absolute bottom-1.5 flex gap-[3px]">
                  {dots.map(kd => <span key={kd} className={`size-1.5 rounded-full ${kd === 'lecture' && sel ? 'bg-zinc-900/45' : KIND[kd].bar}`} />)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
        {['lecture', ...DOT_ORDER].map(kd => (
          <span key={kd} className="flex items-center gap-1.5"><span className={`size-1.5 rounded-full ${KIND[kd].bar}`} />{KIND[kd].label}</span>
        ))}
      </div>
    </section>
  );
}

const DOT_ORDER = ['lab', 'pdo', 'ocm', 'exam'];
const shortDay = key => dateOf(key).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });

function Gaps({ days, keys, today, onPick }) {
  const gaps = useMemo(() => {
    if (!keys.length) return [];
    const from = today > keys[0] ? today : keys[0];
    return freeGaps(Object.values(days).flat(), from, keys.at(-1));
  }, [days, keys, today]);
  const top = [...gaps].sort((a, b) => b.days - a.days).slice(0, 3).map(g => g.start);

  return (
    <div>
      <p className="mb-4 px-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
        Uygulama, PDÖ, ÖÇM ve sınavın olmadığı, en az 3 günlük boşluklar. Teorik derslerde devam zorunluluğu yok; hafta sonları dahil.
      </p>
      {!gaps.length && <p className="card-surface rounded-3xl px-5 py-8 text-center text-sm text-zinc-500">Önümüzdeki dönemde 3 günlük boşluk yok.</p>}
      <ol className="space-y-2.5">
        {gaps.map(g => {
          const best = top.includes(g.start);
          return (
            <li key={g.start}>
              <button type="button" onClick={() => onPick(g.start)}
                className={`card-surface flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left ${best ? 'ring-2 ring-[#E5CD82]' : ''}`}>
                <div className="w-12 flex-none text-center">
                  <span className="block text-[24px] font-semibold leading-none tabular-nums text-zinc-900 dark:text-white">{g.days}</span>
                  <span className="text-[10.5px] text-zinc-500">gün</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-zinc-900 dark:text-white">{shortDay(g.start)} – {shortDay(g.end)}</p>
                  <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                    {g.workdays} iş günü · {g.theory ? `${g.theory} teorik ders kaçar` : 'hiç ders yok'}
                  </p>
                </div>
                {best && <span className="flex-none rounded-full bg-[#E5CD82] px-2 py-0.5 text-[10.5px] font-semibold text-zinc-900">En uzun</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function Schedule({ period, setPeriod, view, setView, groups, setGroups }) {
  const donem = period.slice(1);
  const { loading, error, events, updated } = useSchedule(donem);
  const letters = useMemo(() => [...new Set((events || []).flatMap(groupsOf))].sort(), [events]);
  const group = letters.includes(groups?.[period]) ? groups[period] : '';
  const days = useMemo(() => groupByDay((events || []).filter(e => inGroup(e, group))), [events, group]);
  const keys = useMemo(() => Object.keys(days).sort(), [days]);
  const today = keyOf(new Date());
  const [now, setNow] = useState(nowKey);
  useEffect(() => { const t = setInterval(() => setNow(nowKey()), 30000); return () => clearInterval(t); }, []);

  // Açılışta bugün; bugün ders yoksa sıradaki dersli gün.
  const home = days[today] ? today : keys.find(k => k > today) || keys.at(-1) || today;
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  useEffect(() => { setDay(home); setMonth(home.slice(0, 7)); }, [home]);

  const pick = k => { setDay(k); setMonth(k.slice(0, 7)); };
  const step = dir => {
    const i = dir > 0 ? keys.findIndex(k => k > day) : keys.findLastIndex(k => k < day);
    if (i >= 0) { pick(keys[i]); buzz(6); }
  };

  return (
    <div>
      <Seg id="period" value={period} onChange={setPeriod} items={PERIODS.map(p => ({ id: p.id, label: p.label }))} />
      <div className="mt-3.5"><Seg id="sched-view" value={view} onChange={setView} items={VIEWS} /></div>

      <div className="mt-6">
        {loading && <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Ders programı yükleniyor…</p>}
        {error && (
          <p className="card-surface rounded-3xl px-5 py-6 text-center text-sm text-rose-600 dark:text-rose-400">
            Ders programı alınamadı. İnternet bağlantını kontrol edip tekrar dene.
          </p>
        )}
        {events && !events.length && <p className="py-10 text-center text-sm text-zinc-500">Bu dönem için yayınlanmış program yok.</p>}
        {updated && (
          <p className="-mt-2 mb-4 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
            Son güncelleme: {new Date(updated).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · her gece 03:00'te yenilenir
          </p>
        )}

        {events?.length > 0 && (
          <>
            {letters.length > 0 && (
              <div className="mb-5 flex items-center gap-3">
                <span className="flex-none pl-1 text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Uygulama grubum</span>
                <div className="flex-1">
                  <Seg id="sched-group" value={group} onChange={g => { buzz(6); setGroups({ ...groups, [period]: g }); }}
                    items={[{ id: '', label: 'Tümü' }, ...letters.map(l => ({ id: l, label: l }))]} />
                </div>
              </div>
            )}
            {view === 'gaps' && <Gaps days={days} keys={keys} today={today} onPick={k => { pick(k); setView('month'); }} />}
            {view !== 'gaps' && <>
            {view === 'month' && <Month month={month} setMonth={setMonth} day={day} setDay={pick} days={days} today={today} />}

            <div className="mb-4 flex items-center gap-3">
              {view === 'list' && <Arrow dir={-1} onClick={() => step(-1)} label="Önceki dersli gün" />}
              <div className="min-w-0 flex-1 text-center">
                <h2 className="text-[16px] font-semibold capitalize text-zinc-900 dark:text-white">{longDay(day)}</h2>
                <p className="truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  {day === today ? 'Bugün · ' : ''}{days[day]?.find(e => e.k)?.k || ''}
                </p>
              </div>
              {view === 'list' && <Arrow dir={1} onClick={() => step(1)} label="Sonraki dersli gün" />}
            </div>
            {view === 'list' && day !== home && (
              <div className="-mt-2 mb-4 text-center">
                <button type="button" onClick={() => pick(home)}
                  className="text-[12px] font-semibold text-[#9C7924] dark:text-[#F3E5AB]">Bugüne dön</button>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={day} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                <DayList day={day} items={days[day]} now={now} />
              </motion.div>
            </AnimatePresence>
            </>}
          </>
        )}
      </div>
    </div>
  );
}
