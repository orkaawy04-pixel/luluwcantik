import { EksperimenFft, FftSize, HistoriUji, WindowType } from '../types/dsp';
import { computeMathematicalMetrics } from './dsp';

function normalizeWindowType(raw: string): WindowType {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('hamm')) return 'Hamming';
  if (lower.includes('rect') || lower.includes('kotak')) return 'Rectangular';
  return 'Hann';
}

function normalizeFftSize(raw: string): FftSize {
  const num = parseInt(raw.trim(), 10);
  if (num === 256 || num === 512 || num === 1024 || num === 2048) return num;
  throw new Error(`Ukuran n_fft tidak valid ("${raw}"). Harus 256, 512, 1024, atau 2048.`);
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse experiment rows from uploaded Python training CSV.
 */
export function parseExperimentsCsv(csvText: string): Array<Omit<EksperimenFft, 'id_eksperimen'>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('File CSV harus memiliki baris header dan minimal 1 baris data.');
  }

  const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const headers = parseCsvLine(lines[0], delimiter).map((h) => h.toLowerCase().replace(/\s+/g, '_'));

  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idxNfft = findCol(['n_fft', 'fft_size', 'ukuran_fft', 'nfft']);
  const idxWin = findCol(['window_type', 'window', 'fungsi_window']);
  const idxSr = findCol(['sampling_rate_hz', 'sampling_rate', 'fs']);
  const idxLatFeat = findCol(['latensi_fitur_ms', 'feature_latency', 'latensi_fitur']);
  const idxLatInf = findCol(['latensi_inferensi_ms', 'inference_latency', 'latensi_inferensi']);
  const idxAcc = findCol(['akurasi_persen', 'accuracy', 'akurasi']);
  const idxF1 = findCol(['macro_f1_persen', 'macro_f1', 'f1_score', 'f1']);
  const idxNote = findCol(['catatan', 'notes', 'keterangan']);

  if (idxNfft === -1 || idxWin === -1 || idxAcc === -1) {
    throw new Error(
      'Header CSV wajib memuat kolom n_fft, window_type, dan akurasi_persen (atau accuracy).'
    );
  }

  const parsed: Array<Omit<EksperimenFft, 'id_eksperimen'>> = [];

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cols = parseCsvLine(lines[rowIdx], delimiter);
    if (cols.length < 3) continue;

    const n_fft = normalizeFftSize(cols[idxNfft] ?? '');
    const window_type = normalizeWindowType(cols[idxWin] ?? 'Hann');
    const sampling_rate_hz =
      idxSr >= 0 && cols[idxSr] ? Number(cols[idxSr]) || 16000 : 16000;
    const { resolusiFrekuensiHz, durasiJendelaMs } = computeMathematicalMetrics(
      sampling_rate_hz,
      n_fft
    );

    const latensi_fitur_ms =
      idxLatFeat >= 0 && cols[idxLatFeat] ? Number(cols[idxLatFeat].replace(',', '.')) || 2.5 : 2.5;
    const latensi_inferensi_ms =
      idxLatInf >= 0 && cols[idxLatInf] ? Number(cols[idxLatInf].replace(',', '.')) || 0.25 : 0.25;
    const akurasi_persen = Number((cols[idxAcc] ?? '0').replace(',', '.'));
    const macro_f1_persen =
      idxF1 >= 0 && cols[idxF1]
        ? Number(cols[idxF1].replace(',', '.'))
        : Number((akurasi_persen - 0.4).toFixed(2));
    const catatan = idxNote >= 0 ? cols[idxNote] ?? '' : 'Diimpor dari CSV training Python';

    if (Number.isNaN(akurasi_persen) || akurasi_persen < 0 || akurasi_persen > 100) {
      throw new Error(`Nilai akurasi tidak valid pada baris ${rowIdx + 1}.`);
    }

    parsed.push({
      n_fft,
      window_type,
      sampling_rate_hz,
      durasi_jendela_ms: durasiJendelaMs,
      resolusi_frekuensi_hz: resolusiFrekuensiHz,
      latensi_fitur_ms: Number(latensi_fitur_ms.toFixed(2)),
      latensi_inferensi_ms: Number(latensi_inferensi_ms.toFixed(2)),
      total_latensi_ms: Number((latensi_fitur_ms + latensi_inferensi_ms).toFixed(2)),
      akurasi_persen: Number(akurasi_persen.toFixed(2)),
      macro_f1_persen: Number(macro_f1_persen.toFixed(2)),
      catatan,
    });
  }

  if (parsed.length === 0) {
    throw new Error('Tidak ada baris eksperimen yang dapat dibaca dari CSV.');
  }

  return parsed;
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateExperimentsCsv(experiments: EksperimenFft[]): string {
  const headers = [
    'id_eksperimen',
    'n_fft',
    'window_type',
    'durasi_jendela_ms',
    'resolusi_frekuensi_hz',
    'latensi_fitur_ms',
    'latensi_inferensi_ms',
    'total_latensi_ms',
    'akurasi_persen',
    'macro_f1_persen',
    'catatan',
  ];
  const rows = experiments.map((e) =>
    [
      e.id_eksperimen,
      e.n_fft,
      e.window_type,
      e.durasi_jendela_ms,
      e.resolusi_frekuensi_hz,
      e.latensi_fitur_ms,
      e.latensi_inferensi_ms,
      e.total_latensi_ms,
      e.akurasi_persen,
      e.macro_f1_persen,
      e.catatan,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function generateHistoryCsv(history: HistoriUji[]): string {
  const headers = [
    'id_uji',
    'waktu_uji',
    'nama_file',
    'sampling_rate_hz',
    'n_fft',
    'window_type',
    'prediksi_perintah',
    'confidence_persen',
    'latensi_ms',
    'status_validasi',
  ];
  const rows = history.map((h) =>
    [
      h.id_uji,
      h.waktu_uji,
      h.nama_file,
      h.sampling_rate_hz,
      h.n_fft,
      h.window_type,
      h.prediksi_perintah,
      h.confidence_persen,
      h.latensi_ms,
      h.status_validasi,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function generateFullReportCsv(
  experiments: EksperimenFft[],
  history: HistoriUji[]
): string {
  return [
    '=== REKAP EKSPERIMEN OPTIMASI JENDELA FFT (NRP 22) ===',
    generateExperimentsCsv(experiments),
    '',
    '=== HISTORI PENGUJIAN AUDIO WAV ===',
    generateHistoryCsv(history),
  ].join('\n');
}
