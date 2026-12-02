import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateExperimentsCsv,
  generateFullReportCsv,
  generateHistoryCsv,
  parseExperimentsCsv,
} from './csvAndExport';
import { SEED_EKSPERIMEN, SEED_HISTORI } from '../data/seedData';

test('parseExperimentsCsv parses valid CSV with Indonesian and English columns', () => {
  const csv = [
    'n_fft,window_type,latensi_fitur_ms,latensi_inferensi_ms,akurasi_persen,macro_f1_persen,catatan',
    '512,Hann,2.15,0.25,87.4,86.9,Hasil uji lab 1',
    '1024,Hamming,3.30,0.28,91.2,90.8,"Catatan, dengan koma"',
  ].join('\n');

  const rows = parseExperimentsCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].n_fft, 512);
  assert.equal(rows[0].window_type, 'Hann');
  assert.equal(rows[0].resolusi_frekuensi_hz, 31.25);
  assert.equal(rows[0].durasi_jendela_ms, 32);
  assert.equal(rows[0].total_latensi_ms, 2.4);

  assert.equal(rows[1].n_fft, 1024);
  assert.equal(rows[1].window_type, 'Hamming');
  assert.equal(rows[1].catatan, 'Catatan, dengan koma');
});

test('parseExperimentsCsv throws descriptive error on invalid n_fft or missing columns', () => {
  assert.throws(() => parseExperimentsCsv('a,b,c\n1,2,3'));
  assert.throws(() =>
    parseExperimentsCsv('n_fft,window_type,akurasi_persen\n333,Hann,80')
  );
});

test('CSV export generators produce valid header and row counts', () => {
  const expCsv = generateExperimentsCsv(SEED_EKSPERIMEN);
  assert.equal(expCsv.split('\n').length, SEED_EKSPERIMEN.length + 1);

  const histCsv = generateHistoryCsv(SEED_HISTORI);
  assert.equal(histCsv.split('\n').length, SEED_HISTORI.length + 1);

  const fullCsv = generateFullReportCsv(SEED_EKSPERIMEN, SEED_HISTORI);
  assert.ok(fullCsv.includes('REKAP EKSPERIMEN'));
  assert.ok(fullCsv.includes('HISTORI PENGUJIAN'));
});
