export type FftSize = 256 | 512 | 1024 | 2048;

export type WindowType = 'Hann' | 'Hamming' | 'Rectangular';

export type VoiceCommand = 'YES' | 'NO' | 'UP' | 'DOWN' | 'STOP' | 'GO';

export const FFT_SIZES: FftSize[] = [256, 512, 1024, 2048];
export const WINDOW_TYPES: WindowType[] = ['Hann', 'Hamming', 'Rectangular'];
export const VOICE_COMMANDS: VoiceCommand[] = ['YES', 'NO', 'UP', 'DOWN', 'STOP', 'GO'];

export const TARGET_SAMPLE_RATE = 16000;

export interface EksperimenFft {
  id_eksperimen: string;
  n_fft: FftSize;
  window_type: WindowType;
  sampling_rate_hz?: number;
  durasi_jendela_ms: number;
  resolusi_frekuensi_hz: number;
  latensi_fitur_ms: number;
  latensi_inferensi_ms: number;
  total_latensi_ms: number;
  akurasi_persen: number;
  macro_f1_persen: number;
  catatan: string;
}

export interface HistoriUji {
  id_uji: string;
  waktu_uji: string;
  nama_file: string;
  sampling_rate_hz: number;
  n_fft: FftSize;
  window_type: WindowType;
  prediksi_perintah: VoiceCommand | string;
  confidence_persen: number;
  latensi_ms: number;
  status_validasi: string;
}

export interface ConfigItem {
  key: string;
  value: string;
}

export interface SheetsDataResponse {
  status: string;
  message?: string;
  proyek?: string;
  eksperimen: EksperimenFft[];
  histori: HistoriUji[];
  config?: ConfigItem[];
}

export interface SpectralFeatures {
  subbandEnergies: number[]; // 8 normalized subbands
  subbandLabels: string[];
  spectralCentroidHz: number;
  spectralRolloffHz: number;
  spectralFlatness: number;
  rms: number;
  earlyHighFreqRatio: number;
  lateHighFreqRatio: number;
  centroidSlope: number;
  durationActiveRatio: number;
  lowMidRatio: number;
  frameCount: number;
}

export interface WaveformPoint {
  timeSec: number;
  amplitude: number;
}

export interface SpectrumPoint {
  freqHz: number;
  magnitudeDb: number;
}

export interface SpectrogramData {
  framesCount: number;
  binsCount: number;
  durationSec: number;
  maxFreqHz: number;
  minDb: number;
  maxDb: number;
  /** Row-major [frameIndex * binsCount + binIndex] in dB */
  valuesDb: Float32Array;
}

export interface ClassProbability {
  command: VoiceCommand;
  probabilityPercent: number;
}

export interface AudioAnalysisResult {
  fileName: string;
  originalSampleRate: number;
  processedSampleRate: number;
  durationSec: number;
  nFft: FftSize;
  windowType: WindowType;
  resolusiFrekuensiHz: number;
  durasiJendelaMs: number;
  latensiFiturMs: number;
  latensiInferensiMs: number;
  totalLatensiMs: number;
  predictedCommand: VoiceCommand;
  confidencePercent: number;
  probabilities: ClassProbability[];
  features: SpectralFeatures;
  waveform: WaveformPoint[];
  spectrum: SpectrumPoint[];
  spectrogram: SpectrogramData;
  audioSamples16k: Float32Array;
}

export interface ClassMetricRow {
  command: VoiceCommand;
  precision: number;
  recall: number;
  f1Score: number;
  support: number;
}
