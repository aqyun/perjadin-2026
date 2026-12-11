'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getUhLegKey,
  getMultiProvMixedLegCounts,
  calculateMultiProvUhLegs,
} = require('./js/05-calc/03-transport-lokal-dan-dpr.js');

const JATENG = {
  sbm: { id: 14, provinsi: 'JAWA TENGAH', uh: 370000, diklat: 110000, fullboard: 130000 },
  kota: 'Semarang',
  kotas: ['Semarang'],
  days: 4,
  isKepSeribu: false,
  isDki: false,
  isDkiNoUh: false,
};

const JATIM = {
  sbm: { id: 16, provinsi: 'JAWA TIMUR', uh: 410000, diklat: 110000, fullboard: 130000 },
  kota: 'Surabaya',
  kotas: ['Surabaya'],
  days: 3,
  isKepSeribu: false,
  isDki: false,
  isDkiNoUh: false,
};

const DKI = {
  sbm: { id: 11, provinsi: 'DKI JAKARTA', uh: 530000, diklat: 160000, fullboard: 180000 },
  kota: 'Jakarta Pusat',
  kotas: ['Jakarta Pusat'],
  days: 2,
  isKepSeribu: false,
  isDki: true,
  isDkiNoUh: true,
};

test('0.6 scheme with no province checked keeps both provinces at 100% full SBM rate', () => {
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    { uhAlasan60: 'Sewa Kendaraan', uhFacilityProvIds: [] },
    'biasa',
    0.6,
    true
  );

  assert.equal(res.uhGross, 4 * 370000 + 3 * 410000); // Rp 2.710.000
  assert.equal(res.uhMultiDisplayRows.length, 2);
  assert.equal(res.uhMultiDisplayRows[0].uhRate, 370000);
  assert.equal(res.uhMultiDisplayRows[0].keterangan, '');
  assert.equal(res.uhMultiDisplayRows[1].uhRate, 410000);
  assert.equal(res.uhMultiDisplayRows[1].keterangan, '');
});

test('0.6 scheme with Sewa Kendaraan ONLY in Jawa Tengah keeps Jawa Timur at 100%', () => {
  const jatengKey = getUhLegKey(JATENG);
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    { uhAlasan60: 'Sewa Kendaraan', uhFacilityProvIds: [jatengKey] },
    'biasa',
    0.6,
    true
  );

  // Jateng: 4 * 222.000 = 888.000; Jatim: 3 * 410.000 = 1.230.000; Total = 2.118.000
  assert.equal(res.uhGross, 2118000);
  assert.equal(res.uhMultiDisplayRows.length, 2);

  assert.equal(res.uhMultiDisplayRows[0].title, 'Uang Harian 60% (JAWA TENGAH)');
  assert.equal(res.uhMultiDisplayRows[0].days, 4);
  assert.equal(res.uhMultiDisplayRows[0].uhRate, 222000);
  assert.equal(res.uhMultiDisplayRows[0].uhGross, 888000);
  assert.equal(res.uhMultiDisplayRows[0].keterangan, 'Sewa Kendaraan');

  assert.equal(res.uhMultiDisplayRows[1].title, 'Uang Harian (JAWA TIMUR)');
  assert.equal(res.uhMultiDisplayRows[1].days, 3);
  assert.equal(res.uhMultiDisplayRows[1].uhRate, 410000);
  assert.equal(res.uhMultiDisplayRows[1].uhGross, 1230000);
  assert.equal(res.uhMultiDisplayRows[1].keterangan, '');
});

test('0.6 scheme with Sewa Kendaraan ONLY in Jawa Timur keeps Jawa Tengah at 100%', () => {
  const jatimKey = getUhLegKey(JATIM);
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    { uhAlasan60: 'Sewa Kendaraan', uhFacilityProvIds: [jatimKey] },
    'biasa',
    0.6,
    true
  );

  // Jateng: 4 * 370.000 = 1.480.000; Jatim: 3 * 246.000 = 738.000; Total = 2.218.000
  assert.equal(res.uhGross, 2218000);
  assert.equal(res.uhMultiDisplayRows[0].uhRate, 370000);
  assert.equal(res.uhMultiDisplayRows[0].keterangan, '');
  assert.equal(res.uhMultiDisplayRows[1].uhRate, 246000);
  assert.equal(res.uhMultiDisplayRows[1].keterangan, 'Sewa Kendaraan');
});

test('Campuran scheme: 1 day Sewa in Jawa Tengah only uses exact Jateng rate without affecting Jatim', () => {
  const jatengKey = getUhLegKey(JATENG);
  const jatimKey = getUhLegKey(JATIM);
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    {
      uhMultiLegMixed: {
        [jatengKey]: { daysKdo: 0, daysSewa: 1, daysFull: 3 },
        [jatimKey]: { daysKdo: 0, daysSewa: 0, daysFull: 3 },
      },
    },
    'biasa',
    'custom',
    true
  );

  // Jateng: 1*222k + 3*370k = 1.332.000; Jatim: 3*410k = 1.230.000; Total = 2.562.000
  assert.equal(res.uhGross, 2562000);
  assert.equal(res.uhDaysKdo, 0);
  assert.equal(res.uhDaysSewa, 1);
  assert.equal(res.uhDaysFull, 6);
  assert.equal(res.uhMultiDisplayRows.length, 3);

  assert.deepEqual(
    res.uhMultiDisplayRows.map(r => ({ days: r.days, rate: r.uhRate, gross: r.uhGross, ket: r.keterangan })),
    [
      { days: 1, rate: 222000, gross: 222000, ket: 'Sewa Kendaraan' },
      { days: 3, rate: 370000, gross: 1110000, ket: '' },
      { days: 3, rate: 410000, gross: 1230000, ket: '' },
    ]
  );
});

test('Campuran scheme: 1 day Sewa in Jawa Timur only uses exact Jatim rate without affecting Jateng', () => {
  const jatengKey = getUhLegKey(JATENG);
  const jatimKey = getUhLegKey(JATIM);
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    {
      uhMultiLegMixed: {
        [jatengKey]: { daysKdo: 0, daysSewa: 0, daysFull: 4 },
        [jatimKey]: { daysKdo: 0, daysSewa: 1, daysFull: 2 },
      },
    },
    'biasa',
    'custom',
    true
  );

  // Jateng: 4*370k = 1.480.000; Jatim: 1*246k + 2*410k = 1.066.000; Total = 2.546.000
  assert.equal(res.uhGross, 2546000);
  assert.deepEqual(
    res.uhMultiDisplayRows.map(r => ({ days: r.days, rate: r.uhRate, gross: r.uhGross, ket: r.keterangan })),
    [
      { days: 4, rate: 370000, gross: 1480000, ket: '' },
      { days: 1, rate: 246000, gross: 246000, ket: 'Sewa Kendaraan' },
      { days: 2, rate: 410000, gross: 820000, ket: '' },
    ]
  );
});

test('Campuran scheme: KDO in Jawa Tengah + Sewa in Jawa Timur applies distinct province rates', () => {
  const jatengKey = getUhLegKey(JATENG);
  const jatimKey = getUhLegKey(JATIM);
  const res = calculateMultiProvUhLegs(
    [JATENG, JATIM],
    {
      uhMultiLegMixed: {
        [jatengKey]: { daysKdo: 1, daysSewa: 0, daysFull: 3 },
        [jatimKey]: { daysKdo: 0, daysSewa: 1, daysFull: 2 },
      },
    },
    'biasa',
    'custom',
    true
  );

  // Jateng: 1*200k + 3*370k = 1.310.000; Jatim: 1*246k + 2*410k = 1.066.000; Total = 2.376.000
  assert.equal(res.uhGross, 2376000);
  assert.equal(res.uhDaysKdo, 1);
  assert.equal(res.uhDaysSewa, 1);
  assert.equal(res.uhDaysFull, 5);
  assert.equal(res.uhMultiDisplayRows.length, 4);
  assert.equal(res.uhMultiDisplayRows[0].uhRate, 200000);
  assert.match(res.uhMultiDisplayRows[0].keterangan, /Kendaraan Dinas Operasional/);
  assert.equal(res.uhMultiDisplayRows[2].uhRate, 246000);
  assert.equal(res.uhMultiDisplayRows[2].keterangan, 'Sewa Kendaraan');
});

test('Clamping and DKI no-UH leg are handled cleanly', () => {
  const jatengKey = getUhLegKey(JATENG);
  const dkiKey = getUhLegKey(DKI);
  const counts = getMultiProvMixedLegCounts(
    {
      uhMultiLegMixed: {
        [jatengKey]: { daysKdo: 10, daysSewa: 5, daysFull: 0 },
        [dkiKey]: { daysKdo: 2, daysSewa: 0, daysFull: 0 },
      },
    },
    [JATENG, DKI]
  );

  assert.deepEqual(counts[jatengKey], { daysKdo: 0, daysSewa: 4, daysFull: 0 });
  assert.deepEqual(counts[dkiKey], { daysKdo: 0, daysSewa: 0, daysFull: 0 });

  const res = calculateMultiProvUhLegs(
    [JATENG, DKI],
    { uhAlasan60: 'Sewa Kendaraan', uhFacilityProvIds: [jatengKey, dkiKey] },
    'biasa',
    0.6,
    true
  );
  assert.deepEqual(res.selectedFacilityKeys, [jatengKey]);
  assert.equal(res.uhGross, 4 * 222000);
});
