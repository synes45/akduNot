// Run: node src/scheduleLogic.test.js
import assert from 'node:assert';
import { groupsOf, inGroup, kindOf, freeGaps, splitGroup, splitDays } from './scheduleLogic.js';

const ev = (g, n = 'Ders') => ({ g, n });
assert.deepEqual(groupsOf(ev('GRUP A1-2 · Amfi')), ['A']);
assert.deepEqual(groupsOf(ev('Grup B')), ['B']);
assert.deepEqual(groupsOf(ev('Grup A+B')), ['A', 'B']);
assert.deepEqual(groupsOf(ev('GRUP C ve GRUP D')), ['C', 'D']);
assert.deepEqual(groupsOf(ev('', 'Grup Çalışması: Sağlık göstergeleri')), []);
assert.deepEqual(groupsOf(ev('Tüm dönem grupları')), []);
assert.deepEqual(groupsOf(ev('Amfi')), []);
assert.deepEqual(groupsOf(ev('C,D grupları · laboratuvar')), ['C', 'D']);
assert.deepEqual(groupsOf(ev('A-B-C-D GRUPLARI · Amfi')), ['A', 'B', 'C', 'D']);
assert(inGroup(ev('Amfi'), 'A'));
assert(inGroup(ev('GRUP A2'), 'A'));
assert(!inGroup(ev('GRUP B1'), 'A'));
assert(inGroup(ev('GRUP B1'), ''));
console.log('ok');

// kindOf
assert.equal(kindOf({ k: 'D1 PDÖ1', n: 'D1 PDÖ1 Oturum1', t: 'Teorik Yüzyüze' }), 'pdo');
assert.equal(kindOf({ k: 'TIP103', n: 'PDÖ III. Oturum', t: '' }), 'pdo');
assert.equal(kindOf({ k: 'TIP206 - Özel Çalışma Modülü', n: 'TIP206 - Özel Çalışma Modülü (ÖÇM)', t: 'Teorik Yüzyüze' }), 'ocm');
assert.equal(kindOf({ k: 'X', n: 'Anatomi pratik', t: 'Uygulama' }), 'lab');
assert.equal(kindOf({ k: 'X', n: 'Komite Sınavı', t: '' }), 'exam');
assert.equal(kindOf({ k: 'X', n: 'Sınav Sisteminin Tanıtımı', t: '' }), 'lecture');
assert.equal(kindOf({ k: 'X', n: 'Serbest Çalışma', t: '' }), 'free');
assert.equal(kindOf({ k: 'X', n: 'Kurban Bayramı', t: '' }), 'holiday');
assert.equal(kindOf({ k: 'X', n: 'Atatürk`ü Anma ve Gençlik ve Spor Bayramı', t: '' }), 'holiday');
assert.equal(kindOf({ k: 'X', n: 'Yarıyıl Tatili', t: '' }), 'holiday');
assert.equal(kindOf({ k: 'X', n: 'Atatürkü Anma Töreni', t: '' }), 'event');
assert.equal(kindOf({ k: 'X', n: 'Tıp Bayramı Etkinlikleri', t: '' }), 'event');
assert.equal(kindOf({ k: 'X', n: 'ATA103-Atatürk İlkeleri ve İnkılap Tarihi', t: '' }), 'lecture');
assert.equal(kindOf({ k: 'X', n: 'Yaralanmalarda ilkyardım', t: '' }), 'lecture');
assert.equal(kindOf({ k: 'X', n: 'U2: kültür ve boyanma özellikleri', t: 'Uygulama' }), 'lab');
assert.equal(kindOf({ k: 'X', n: 'Beyaz Önlük Giyme Töreni', t: '' }), 'event');
assert.equal(kindOf({ k: 'X', n: 'Tıp Fakültesi Kulüp tanıtımları - EMSA', t: '' }), 'event');

// freeGaps: Pzt 2026-11-02 lab, Cum 2026-11-06 lab -> Sal-Per (3 gün) boş; Cmt-Paz-Pzt.. 11-09 lab
const E = (s, kind) => ({ s: `${s}T09:00`, kind });
const gaps = freeGaps([E('2026-11-02', 'lab'), E('2026-11-03', 'lecture'), E('2026-11-06', 'pdo'), E('2026-11-09', 'exam')], '2026-11-02', '2026-11-09');
assert.deepEqual(gaps, [
  { start: '2026-11-03', end: '2026-11-05', days: 3, workdays: 3, theory: 1 },
  { start: '2026-11-07', end: '2026-11-08', days: 2, workdays: 0, theory: 0 },
].filter(g => g.days >= 3));
console.log('ok gaps');

// splitGroup
assert.deepEqual(splitGroup({ g: 'GRUP A1-2 · LABORATUVAR', n: '' }), { label: 'A1-2', rest: 'LABORATUVAR' });
assert.deepEqual(splitGroup({ g: 'Grup A+B · Amfi', n: '' }), { label: 'A+B', rest: 'Amfi' });
assert.deepEqual(splitGroup({ g: 'GRUP C ve GRUP D', n: '' }), { label: 'C+D', rest: '' });
assert.deepEqual(splitGroup({ g: 'C,D grupları · laboratuvar', n: '' }), { label: 'C+D', rest: 'laboratuvar' });
assert.deepEqual(splitGroup({ g: 'Amfi', n: '' }), { label: '', rest: 'Amfi' });
assert.deepEqual(splitGroup({ g: 'Amfi', n: 'Anatomi pratik Grup B' }), { label: 'B', rest: 'Amfi' });
console.log('ok split');

// Regresyon: splitGroup/groupsOf ardışık çağrıları birbirinin regex durumunu bozmamalı (canlı hata: A+B labı A'dan gizleniyordu)
const ab = ev('GRUP A ve GRUP B · LABORATUVAR');
for (let i = 0; i < 3; i++) {
  splitGroup(ev('GRUP C ve GRUP D · LABORATUVAR')); groupsOf(ev('Grup B1-2 · Amfi'));
  assert.deepEqual(groupsOf(ab), ['A', 'B']);
  assert(inGroup(ab, 'A'));
  assert.deepEqual(splitGroup(ab), { label: 'A+B', rest: 'LABORATUVAR' });
}

// Raporda tanınmayan yazımlar
assert.deepEqual(groupsOf(ev('A GRUBU · LAB')), ['A']);
assert.deepEqual(groupsOf(ev('B1 GRUBU · LAB')), ['B']);
assert.deepEqual(splitGroup(ev('A2 GRUBU · LAB')), { label: 'A2', rest: 'LAB' });
assert.deepEqual(splitGroup(ev('A · LAB')), { label: 'A', rest: 'LAB' });
assert.deepEqual(groupsOf(ev('c grubu · laboratuvar')), []); // küçük harf grup kodu yok sayılır
assert.deepEqual(groupsOf(ev('C grubu · laboratuvar')), ['C']);
assert.deepEqual(groupsOf(ev('A,B,C,D Grubu · Laboratuvar')), ['A', 'B', 'C', 'D']);
assert.deepEqual(groupsOf(ev('D rubu · Laboratuvar')), ['D']);
assert.deepEqual(splitGroup(ev('GEUP B2 · LABORATUAR')), { label: 'B2', rest: 'LABORATUAR' });
assert.deepEqual(splitGroup(ev('A grubu · Laboratuvar · --- · B grubu · Laboratuvar')), { label: 'A+B', rest: 'Laboratuvar' });
assert.deepEqual(splitGroup(ev('C grubu · Laboratuvar · --- · D rubu · Laboratuvar')), { label: 'C+D', rest: 'Laboratuvar' });
assert.deepEqual(groupsOf(ev('', 'Kan Grupları')), []);
assert.deepEqual(groupsOf(ev('C grubu · laboratuvar', 'Grup Çalışması: Sağlık göstergeleri')), ['C']);

// OSCE sınavdır, DEMO-OSCE değil
assert.equal(kindOf({ k: 'X', n: 'OSCE-Mesleksel Beceri Bloğu Değerlendirmesi · YEŞİM ŞENOL', t: '' }), 'exam');
assert.equal(kindOf({ k: 'X', n: 'DEMO-OSCE', t: '' }), 'lecture');
assert.equal(kindOf({ k: 'D3 PDÖ1', n: 'PDÖ Değerlendirmesi', t: '' }), 'pdo');
console.log('ok regressions');

// splitDays
const yt = splitDays({ s: '2027-01-25T08:30', e: '2027-02-05T17:20', n: 'Yarıyıl Tatili' });
assert.equal(yt.length, 12);
assert.deepEqual([yt[0].s, yt[0].e, yt.at(-1).s, yt.at(-1).e], ['2027-01-25T08:30', '2027-01-25T17:20', '2027-02-05T08:30', '2027-02-05T17:20']);
assert.equal(splitDays({ s: '2026-11-30T08:30', e: '2026-11-30T09:20' }).length, 1);
console.log('ok days');
