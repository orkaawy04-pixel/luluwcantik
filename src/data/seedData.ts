import {
  ClassMetricRow,
  ConfigItem,
  EksperimenFft,
  HistoriUji,
  VOICE_COMMANDS,
  VoiceCommand,
} from '../types/dsp';

export const SEED_EKSPERIMEN: EksperimenFft[] = [
  {
    id_eksperimen: 'EXP-256-HANN',
    n_fft: 256,
    window_type: 'Hann',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 16.0,
    resolusi_frekuensi_hz: 62.5,
    latensi_fitur_ms: 1.42,
    latensi_inferensi_ms: 0.24,
    total_latensi_ms: 1.66,
    akurasi_persen: 79.4,
    macro_f1_persen: 78.9,
    catatan: 'Resolusi frekuensi kasar (62.5 Hz); sangat cepat tetapi sulit membedakan formant berdekatan.',
  },
  {
    id_eksperimen: 'EXP-256-HAMM',
    n_fft: 256,
    window_type: 'Hamming',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 16.0,
    resolusi_frekuensi_hz: 62.5,
    latensi_fitur_ms: 1.45,
    latensi_inferensi_ms: 0.24,
    total_latensi_ms: 1.69,
    akurasi_persen: 78.8,
    macro_f1_persen: 78.2,
    catatan: 'Latensi terendah kedua, side-lobe lebih kecil namun resolusi 62.5 Hz membatasi akurasi.',
  },
  {
    id_eksperimen: 'EXP-256-RECT',
    n_fft: 256,
    window_type: 'Rectangular',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 16.0,
    resolusi_frekuensi_hz: 62.5,
    latensi_fitur_ms: 1.28,
    latensi_inferensi_ms: 0.23,
    total_latensi_ms: 1.51,
    akurasi_persen: 74.6,
    macro_f1_persen: 73.9,
    catatan: 'Tercepat namun mengalami spectral leakage paling tinggi akibat diskontinuitas tepi jendela.',
  },
  {
    id_eksperimen: 'EXP-512-HANN',
    n_fft: 512,
    window_type: 'Hann',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 32.0,
    resolusi_frekuensi_hz: 31.25,
    latensi_fitur_ms: 2.18,
    latensi_inferensi_ms: 0.25,
    total_latensi_ms: 2.43,
    akurasi_persen: 86.9,
    macro_f1_persen: 86.5,
    catatan: 'Keseimbangan temporal baik untuk fonem cepat (STOP, UP) dengan resolusi 31.25 Hz.',
  },
  {
    id_eksperimen: 'EXP-512-HAMM',
    n_fft: 512,
    window_type: 'Hamming',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 32.0,
    resolusi_frekuensi_hz: 31.25,
    latensi_fitur_ms: 2.21,
    latensi_inferensi_ms: 0.25,
    total_latensi_ms: 2.46,
    akurasi_persen: 86.2,
    macro_f1_persen: 85.8,
    catatan: 'Performa mendekati Hann dengan atenuasi main-lobe sedikit lebih lebar.',
  },
  {
    id_eksperimen: 'EXP-512-RECT',
    n_fft: 512,
    window_type: 'Rectangular',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 32.0,
    resolusi_frekuensi_hz: 31.25,
    latensi_fitur_ms: 1.98,
    latensi_inferensi_ms: 0.24,
    total_latensi_ms: 2.22,
    akurasi_persen: 81.5,
    macro_f1_persen: 80.9,
    catatan: 'Kebocoran spektral masih mengganggu subband menengah meskipun resolusi membaik.',
  },
  {
    id_eksperimen: 'EXP-1024-HANN',
    n_fft: 1024,
    window_type: 'Hann',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 64.0,
    resolusi_frekuensi_hz: 15.63,
    latensi_fitur_ms: 3.16,
    latensi_inferensi_ms: 0.26,
    total_latensi_ms: 3.42,
    akurasi_persen: 91.7,
    macro_f1_persen: 91.4,
    catatan: 'Titik optimal (sweet spot): resolusi 15.63 Hz memisahkan harmonik vokal tanpa merusak dinamika waktu.',
  },
  {
    id_eksperimen: 'EXP-1024-HAMM',
    n_fft: 1024,
    window_type: 'Hamming',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 64.0,
    resolusi_frekuensi_hz: 15.63,
    latensi_fitur_ms: 3.22,
    latensi_inferensi_ms: 0.26,
    total_latensi_ms: 3.48,
    akurasi_persen: 90.8,
    macro_f1_persen: 90.5,
    catatan: 'Akurasi sangat tinggi di 15.63 Hz dengan trade-off latensi masih di bawah 3.5 ms.',
  },
  {
    id_eksperimen: 'EXP-1024-RECT',
    n_fft: 1024,
    window_type: 'Rectangular',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 64.0,
    resolusi_frekuensi_hz: 15.63,
    latensi_fitur_ms: 2.89,
    latensi_inferensi_ms: 0.25,
    total_latensi_ms: 3.14,
    akurasi_persen: 85.4,
    macro_f1_persen: 84.9,
    catatan: 'Penurunan ~6.3% dibanding Hann akibat side-lobe tinggi pada spektrum vokal.',
  },
  {
    id_eksperimen: 'EXP-2048-HANN',
    n_fft: 2048,
    window_type: 'Hann',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 128.0,
    resolusi_frekuensi_hz: 7.81,
    latensi_fitur_ms: 6.45,
    latensi_inferensi_ms: 0.27,
    total_latensi_ms: 6.72,
    akurasi_persen: 89.6,
    macro_f1_persen: 89.2,
    catatan: 'Resolusi terbaik (7.81 Hz), tetapi jendela 128 ms menyebabkan temporal smearing pada transien konsonan.',
  },
  {
    id_eksperimen: 'EXP-2048-HAMM',
    n_fft: 2048,
    window_type: 'Hamming',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 128.0,
    resolusi_frekuensi_hz: 7.81,
    latensi_fitur_ms: 6.52,
    latensi_inferensi_ms: 0.27,
    total_latensi_ms: 6.79,
    akurasi_persen: 88.9,
    macro_f1_persen: 88.4,
    catatan: 'Latensi hampir 2x lipat dari N=1024 dengan penurunan sensitivitas onset singkat.',
  },
  {
    id_eksperimen: 'EXP-2048-RECT',
    n_fft: 2048,
    window_type: 'Rectangular',
    sampling_rate_hz: 16000,
    durasi_jendela_ms: 128.0,
    resolusi_frekuensi_hz: 7.81,
    latensi_fitur_ms: 6.08,
    latensi_inferensi_ms: 0.26,
    total_latensi_ms: 6.34,
    akurasi_persen: 83.7,
    macro_f1_persen: 83.1,
    catatan: 'Temporal smearing ditambah spectral leakage menurunkan akurasi secara signifikan.',
  },
];

export const SEED_HISTORI: HistoriUji[] = [
  {
    id_uji: 'UJI-2026-001',
    waktu_uji: '2026-12-01 09:14:22',
    nama_file: 'contoh_yes_nrp22.wav',
    sampling_rate_hz: 16000,
    n_fft: 1024,
    window_type: 'Hann',
    prediksi_perintah: 'YES',
    confidence_persen: 94.8,
    latensi_ms: 3.41,
    status_validasi: 'Terverifikasi',
  },
  {
    id_uji: 'UJI-2026-002',
    waktu_uji: '2026-12-01 09:22:08',
    nama_file: 'rekaman_stop_studio.wav',
    sampling_rate_hz: 44100,
    n_fft: 1024,
    window_type: 'Hann',
    prediksi_perintah: 'STOP',
    confidence_persen: 92.3,
    latensi_ms: 3.58,
    status_validasi: 'Terverifikasi',
  },
  {
    id_uji: 'UJI-2026-003',
    waktu_uji: '2026-12-01 10:05:41',
    nama_file: 'perintah_down_uji3.wav',
    sampling_rate_hz: 16000,
    n_fft: 512,
    window_type: 'Hamming',
    prediksi_perintah: 'DOWN',
    confidence_persen: 87.6,
    latensi_ms: 2.49,
    status_validasi: 'Terverifikasi',
  },
  {
    id_uji: 'UJI-2026-004',
    waktu_uji: '2026-12-01 11:18:15',
    nama_file: 'sampel_go_mic_laptop.wav',
    sampling_rate_hz: 48000,
    n_fft: 2048,
    window_type: 'Hann',
    prediksi_perintah: 'GO',
    confidence_persen: 89.1,
    latensi_ms: 6.74,
    status_validasi: 'Perlu Review',
  },
  {
    id_uji: 'UJI-2026-005',
    waktu_uji: '2026-12-01 13:40:02',
    nama_file: 'sampel_up_cepat.wav',
    sampling_rate_hz: 16000,
    n_fft: 256,
    window_type: 'Rectangular',
    prediksi_perintah: 'UP',
    confidence_persen: 76.4,
    latensi_ms: 1.54,
    status_validasi: 'Perlu Review',
  },
];

export const SEED_CONFIG: ConfigItem[] = [
  { key: 'proyek', value: 'AuraWave DSP — Optimasi Ukuran Jendela FFT (NRP 22)' },
  { key: 'target_sampling_rate_hz', value: '16000' },
  { key: 'overlap_persen', value: '50' },
  { key: 'model_klasifikasi', value: 'Multiclass Logistic Regression (Softmax)' },
];

/**
 * 6x6 Confusion Matrix (rows = Actual Class, cols = Predicted Class)
 * Order: ['YES', 'NO', 'UP', 'DOWN', 'STOP', 'GO']
 * Evaluated on N=1024, Hann Window (Macro F1 ~ 91.4%, Accuracy ~ 91.7%)
 */
export const CONFUSION_MATRIX_1024_HANN: number[][] = [
  [56, 1, 1, 0, 2, 0], // YES (60)
  [0, 55, 1, 2, 0, 2], // NO (60)
  [1, 1, 54, 1, 2, 1], // UP (60)
  [0, 2, 1, 55, 0, 2], // DOWN (60)
  [2, 0, 1, 0, 57, 0], // STOP (60)
  [0, 3, 1, 2, 1, 53], // GO (60)
];

/**
 * Determine optimal configuration balancing Macro F1 / Accuracy and low latency.
 */
export function findOptimalExperiment(experiments: EksperimenFft[]): EksperimenFft | null {
  if (experiments.length === 0) return null;
  let best = experiments[0];
  let bestScore = -Infinity;

  for (const exp of experiments) {
    // Composite optimality index: reward high F1 & Accuracy while penalizing excessive latency (>4ms)
    const latencyPenalty = Math.max(0, exp.total_latensi_ms - 2.0) * 0.75;
    const score = exp.macro_f1_persen * 0.6 + exp.akurasi_persen * 0.4 - latencyPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = exp;
    }
  }
  return best;
}

export function computeConfusionMatrixMetrics(matrix: number[][]): {
  rows: ClassMetricRow[];
  overallAccuracy: number;
  macroPrecision: number;
  macroRecall: number;
  macroF1: number;
  totalSamples: number;
} {
  const numClasses = VOICE_COMMANDS.length;
  let totalCorrect = 0;
  let totalSamples = 0;

  const rows: ClassMetricRow[] = VOICE_COMMANDS.map((cmd: VoiceCommand, i: number) => {
    const tp = matrix[i]?.[i] ?? 0;
    let fn = 0;
    let fp = 0;
    let rowSum = 0;

    for (let j = 0; j < numClasses; j++) {
      const val = matrix[i]?.[j] ?? 0;
      rowSum += val;
      if (j !== i) fn += val;
    }

    for (let r = 0; r < numClasses; r++) {
      if (r !== i) fp += matrix[r]?.[i] ?? 0;
    }

    totalCorrect += tp;
    totalSamples += rowSum;

    const precision = tp + fp > 0 ? (tp / (tp + fp)) * 100 : 0;
    const recall = tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0;
    const f1Score =
      precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    return {
      command: cmd,
      precision: Number(precision.toFixed(2)),
      recall: Number(recall.toFixed(2)),
      f1Score: Number(f1Score.toFixed(2)),
      support: rowSum,
    };
  });

  const macroPrecision = Number(
    (rows.reduce((s, r) => s + r.precision, 0) / numClasses).toFixed(2)
  );
  const macroRecall = Number(
    (rows.reduce((s, r) => s + r.recall, 0) / numClasses).toFixed(2)
  );
  const macroF1 = Number(
    (rows.reduce((s, r) => s + r.f1Score, 0) / numClasses).toFixed(2)
  );
  const overallAccuracy =
    totalSamples > 0 ? Number(((totalCorrect / totalSamples) * 100).toFixed(2)) : 0;

  return {
    rows,
    overallAccuracy,
    macroPrecision,
    macroRecall,
    macroF1,
    totalSamples,
  };
}
