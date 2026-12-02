import {
  AudioAnalysisResult,
  ClassProbability,
  FftSize,
  SpectrogramData,
  SpectralFeatures,
  SpectrumPoint,
  TARGET_SAMPLE_RATE,
  VOICE_COMMANDS,
  VoiceCommand,
  WaveformPoint,
  WindowType,
} from '../types/dsp';

export const SUBBAND_RANGES: Array<[number, number, string]> = [
  [0, 300, '0–300 Hz'],
  [300, 650, '300–650 Hz'],
  [650, 1100, '650–1.1k Hz'],
  [1100, 1700, '1.1–1.7k Hz'],
  [1700, 2500, '1.7–2.5k Hz'],
  [2500, 3600, '2.5–3.6k Hz'],
  [3600, 5200, '3.6–5.2k Hz'],
  [5200, 8000, '5.2–8.0k Hz'],
];

export function computeMathematicalMetrics(sampleRate: number, nFft: FftSize) {
  return {
    resolusiFrekuensiHz: Number((sampleRate / nFft).toFixed(2)),
    durasiJendelaMs: Number(((nFft / sampleRate) * 1000).toFixed(2)),
  };
}

export interface ParsedWav {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  samples: Float32Array;
}

/**
 * Parse a RIFF/WAVE file into mono Float32Array [-1, 1].
 * Supports PCM (8, 16, 24, 32-bit) and IEEE Float (32-bit).
 */
export function parseWavBuffer(buffer: ArrayBuffer): ParsedWav {
  if (buffer.byteLength < 44) {
    throw new Error('File WAV terlalu kecil atau tidak memiliki header RIFF yang valid.');
  }

  const view = new DataView(buffer);
  const readStr = (offset: number, len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += String.fromCharCode(view.getUint8(offset + i));
    }
    return out;
  };

  const riff = readStr(0, 4);
  const wave = readStr(8, 4);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error('Format file bukan WAV (RIFF/WAVE) yang valid.');
  }

  let offset = 12;
  let audioFormat = 1;
  let channels = 1;
  let sampleRate = TARGET_SAMPLE_RATE;
  let bitsPerSample = 16;
  let fmtFound = false;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readStr(offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkBody = offset + 8;

    if (chunkId === 'fmt ') {
      if (chunkSize < 16 || chunkBody + 16 > buffer.byteLength) {
        throw new Error('Chunk fmt pada file WAV rusak.');
      }
      audioFormat = view.getUint16(chunkBody, true);
      channels = view.getUint16(chunkBody + 2, true);
      sampleRate = view.getUint32(chunkBody + 4, true);
      bitsPerSample = view.getUint16(chunkBody + 14, true);
      fmtFound = true;
    } else if (chunkId === 'data') {
      dataOffset = chunkBody;
      dataSize = Math.min(chunkSize, buffer.byteLength - chunkBody);
      break;
    }

    offset = chunkBody + chunkSize + (chunkSize % 2);
  }

  if (!fmtFound || dataOffset < 0 || dataSize <= 0) {
    throw new Error('Data audio PCM tidak ditemukan di dalam file WAV.');
  }

  if (audioFormat !== 1 && audioFormat !== 3 && audioFormat !== 65534) {
    throw new Error(`Format kompresi WAV (kode ${audioFormat}) tidak didukung. Gunakan PCM atau IEEE Float.`);
  }

  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  if (blockAlign <= 0) {
    throw new Error('Konfigurasi channel/bit-depth WAV tidak valid.');
  }

  const frameCount = Math.floor(dataSize / blockAlign);
  if (frameCount <= 0) {
    throw new Error('File WAV tidak memiliki sampel audio.');
  }

  const mono = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (let ch = 0; ch < channels; ch++) {
      const pos = dataOffset + i * blockAlign + ch * bytesPerSample;
      let val = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        val = view.getFloat32(pos, true);
      } else if (bitsPerSample === 8) {
        val = (view.getUint8(pos) - 128) / 128;
      } else if (bitsPerSample === 16) {
        val = view.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(pos);
        const b1 = view.getUint8(pos + 1);
        const b2 = view.getUint8(pos + 2);
        let intVal = (b2 << 16) | (b1 << 8) | b0;
        if (intVal & 0x800000) intVal |= ~0xffffff;
        val = intVal / 8388608;
      } else if (bitsPerSample === 32) {
        val = view.getInt32(pos, true) / 2147483648;
      } else {
        throw new Error(`Bit depth ${bitsPerSample}-bit tidak didukung.`);
      }
      sum += val;
    }
    mono[i] = sum / channels;
  }

  return {
    sampleRate,
    channels,
    bitsPerSample,
    samples: mono,
  };
}

/**
 * Resample mono signal to target sample rate using linear interpolation
 * with simple anti-aliasing box averaging when downsampling.
 */
export function resampleLinear(
  samples: Float32Array,
  fromRate: number,
  toRate: number = TARGET_SAMPLE_RATE
): Float32Array {
  if (fromRate === toRate || samples.length === 0) {
    return new Float32Array(samples);
  }

  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);

  if (ratio > 1.2) {
    const halfTap = Math.floor(ratio / 2);
    for (let i = 0; i < outLength; i++) {
      const center = i * ratio;
      const start = Math.max(0, Math.floor(center) - halfTap);
      const end = Math.min(samples.length - 1, Math.ceil(center) + halfTap);
      let acc = 0;
      let count = 0;
      for (let j = start; j <= end; j++) {
        acc += samples[j];
        count++;
      }
      out[i] = count > 0 ? acc / count : 0;
    }
  } else {
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const idx0 = Math.floor(pos);
      const idx1 = Math.min(samples.length - 1, idx0 + 1);
      const frac = pos - idx0;
      out[i] = samples[idx0] * (1 - frac) + samples[idx1] * frac;
    }
  }

  return out;
}

/**
 * Peak amplitude normalization to [-1, 1].
 */
export function normalizePeak(samples: Float32Array): Float32Array {
  const out = new Float32Array(samples.length);
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 1e-9) {
    return out;
  }
  const scale = 1 / maxAbs;
  for (let i = 0; i < samples.length; i++) {
    out[i] = samples[i] * scale;
  }
  return out;
}

/**
 * Generate window coefficients for Hann, Hamming, or Rectangular.
 */
export function createWindow(length: number, type: WindowType): Float64Array {
  const win = new Float64Array(length);
  if (type === 'Rectangular') {
    win.fill(1.0);
    return win;
  }
  const denom = Math.max(1, length - 1);
  if (type === 'Hann') {
    for (let n = 0; n < length; n++) {
      win[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / denom));
    }
    return win;
  }
  // Hamming
  for (let n = 0; n < length; n++) {
    win[n] = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / denom);
  }
  return win;
}

/**
 * In-place iterative Radix-2 Cooley-Tukey FFT.
 * Requires real.length === imag.length and length to be a power of 2.
 */
export function fftRadix2(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  if (n === 0 || (n & (n - 1)) !== 0) {
    throw new Error(`Ukuran FFT (${n}) harus berupa pangkat 2.`);
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  // Butterfly stages
  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const angleStep = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angleStep);
    const wStepI = Math.sin(angleStep);

    for (let i = 0; i < n; i += len) {
      let wr = 1.0;
      let wi = 0.0;
      for (let k = 0; k < halfLen; k++) {
        const evenIdx = i + k;
        const oddIdx = evenIdx + halfLen;

        const oddR = real[oddIdx] * wr - imag[oddIdx] * wi;
        const oddI = real[oddIdx] * wi + imag[oddIdx] * wr;

        real[oddIdx] = real[evenIdx] - oddR;
        imag[oddIdx] = imag[evenIdx] - oddI;
        real[evenIdx] += oddR;
        imag[evenIdx] += oddI;

        const nextWr = wr * wStepR - wi * wStepI;
        wi = wr * wStepI + wi * wStepR;
        wr = nextWr;
      }
    }
  }
}

/**
 * Encode mono Float32Array samples into 16-bit PCM WAV bytes.
 */
export function encodeWavBytes(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE
): ArrayBuffer {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 32768 : clamped * 32767, true);
  }

  return buffer;
}

/**
 * Deterministic acoustic synthesizer for built-in voice command testing ("Coba Contoh Sinyal Suara").
 * Models formant resonance, pitch contour, and sibilant/plosive bursts at 16 kHz.
 */
export function generateVoiceCommandSample(
  command: VoiceCommand,
  durationSec: number = 0.96
): Float32Array {
  const sr = TARGET_SAMPLE_RATE;
  const len = Math.floor(sr * durationSec);
  const out = new Float32Array(len);

  // Deterministic pseudo-random noise for natural fricative/plosive texture
  let seed = 4219 + VOICE_COMMANDS.indexOf(command) * 977;
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  const hannEnv = (tNorm: number, start: number, end: number) => {
    if (tNorm < start || tNorm > end) return 0;
    const u = (tNorm - start) / (end - start);
    return 0.5 * (1 - Math.cos(2 * Math.PI * u));
  };

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const u = i / len; // 0..1 normalized utterance time
    let sample = 0;

    if (command === 'YES') {
      // Glide /y/ -> vowel /ɛ/ (F1~560, F2~2050) -> late sibilant /s/ (4800-7000 Hz)
      const vowelEnv = hannEnv(u, 0.12, 0.66);
      const f2 = 2250 - 300 * u;
      const vowel =
        0.55 * Math.sin(2 * Math.PI * 195 * t) +
        0.48 * Math.sin(2 * Math.PI * 560 * t) +
        0.62 * Math.sin(2 * Math.PI * f2 * t);

      const sibEnv = hannEnv(u, 0.62, 0.92);
      const sibilant =
        sibEnv *
        (0.45 * Math.sin(2 * Math.PI * 5400 * t + 0.4 * Math.sin(2 * Math.PI * 95 * t)) +
          0.35 * Math.sin(2 * Math.PI * 6450 * t) +
          0.35 * nextNoise());

      sample = vowelEnv * vowel + sibilant + 0.02 * nextNoise();
    } else if (command === 'NO') {
      // Nasal + clear mid vowel /oʊ/ (F0~210Hz, F1~510Hz, F2~1020Hz)
      const env = hannEnv(u, 0.14, 0.88);
      const f0 = 210 + 18 * Math.sin(Math.PI * u);
      const f2 = 1040 - 120 * u;
      sample =
        env *
          (0.38 * Math.sin(2 * Math.PI * f0 * t) +
            0.72 * Math.sin(2 * Math.PI * 510 * t) +
            0.78 * Math.sin(2 * Math.PI * f2 * t) +
            0.22 * Math.sin(2 * Math.PI * 1350 * t)) +
        0.015 * nextNoise();
    } else if (command === 'UP') {
      // Short compact early burst /ʌ/ (F1~690, F2~1220) + brief /p/ release at u~0.46
      const vowelEnv = hannEnv(u, 0.12, 0.48);
      const burstEnv = hannEnv(u, 0.44, 0.56);
      const vowel =
        0.42 * Math.sin(2 * Math.PI * 180 * t) +
        0.65 * Math.sin(2 * Math.PI * 690 * t) +
        0.58 * Math.sin(2 * Math.PI * 1240 * t) +
        0.18 * Math.sin(2 * Math.PI * 1620 * t);
      const plosive =
        burstEnv *
        (0.32 * Math.sin(2 * Math.PI * 1550 * t) + 0.18 * nextNoise());
      sample = vowelEnv * vowel + plosive + 0.004 * nextNoise();
    } else if (command === 'DOWN') {
      // Descending diphthong /aʊ/: high-mid onset gliding sharply down to low-mid tail
      const env = hannEnv(u, 0.14, 0.86);
      const f1 = 760 - 340 * u;
      const f2 = 1780 - 940 * u;
      sample =
        env *
          (0.48 * Math.sin(2 * Math.PI * 165 * t) +
            0.58 * Math.sin(2 * Math.PI * f1 * t) +
            0.64 * Math.sin(2 * Math.PI * f2 * t) +
            0.25 * Math.sin(2 * Math.PI * (2450 - 700 * u) * t)) +
        0.02 * nextNoise();
    } else if (command === 'STOP') {
      // Sharp early /s/ fricative (u 0.08..0.34, 4.5-6.8kHz) -> /t/ click -> /ɑ/ vowel (u 0.38..0.76)
      const sibEnv = hannEnv(u, 0.08, 0.34);
      const vowelEnv = hannEnv(u, 0.36, 0.78);
      const sib =
        sibEnv *
        (0.45 * Math.sin(2 * Math.PI * 5200 * t) +
          0.38 * Math.sin(2 * Math.PI * 6300 * t) +
          0.38 * nextNoise());
      const vowel =
        vowelEnv *
        (0.42 * Math.sin(2 * Math.PI * 175 * t) +
          0.62 * Math.sin(2 * Math.PI * 740 * t) +
          0.54 * Math.sin(2 * Math.PI * 1180 * t));
      sample = sib + vowel + 0.02 * nextNoise();
    } else {
      // GO: Deep rounded vocalization (F0~135Hz, F1~275Hz in band 0, steady F2~820Hz, gentle F3~2250Hz late)
      const vowelEnv = hannEnv(u, 0.14, 0.86);
      const harmonicLate = hannEnv(u, 0.28, 0.84);
      const vowel =
        0.82 * Math.sin(2 * Math.PI * 135 * t) +
        0.74 * Math.sin(2 * Math.PI * 275 * t) +
        0.38 * Math.sin(2 * Math.PI * 820 * t) +
        harmonicLate * 0.28 * Math.sin(2 * Math.PI * 2150 * t);
      sample = vowelEnv * vowel + 0.01 * nextNoise();
    }

    out[i] = sample;
  }

  return normalizePeak(out);
}

/**
 * Calibrated Multiclass Logistic Regression weights for 6 voice commands.
 * Features vector (14 dims):
 * [0..7]  8 Subband Energy Ratios (sum ~ 1.0)
 * [8]     Normalized Spectral Centroid (centroidHz / 4000)
 * [9]     Normalized Spectral Rolloff 85% (rolloffHz / 6000)
 * [10]    Spectral Flatness (0..1)
 * [11]    RMS Energy (0..1)
 * [12]    Early-vs-Late High-Freq Shift (lateHighFreqRatio - earlyHighFreqRatio)
 * [13]    Centroid Slope ((lateCentroid - earlyCentroid) / 2000)
 */
const LOGISTIC_MODEL: Record<
  VoiceCommand,
  { bias: number; weights: number[] }
> = {
  YES: {
    // High F2 (band 4: 1.7-2.5k), late sibilant (bands 6-7 + positive early->late shift)
    bias: -1.65,
    weights: [-1.2, -1.0, -0.5, 0.4, 3.6, 0.8, 2.2, 2.4, 1.3, 1.1, 0.4, 0.2, 6.2, 2.8],
  },
  NO: {
    // Strong bands 1 & 2 (300-1100 Hz), lower band 0, minimal band 4+
    bias: -1.1,
    weights: [-2.4, 3.6, 4.4, -0.8, -2.8, -2.8, -3.4, -3.6, -1.8, -1.9, -1.6, 0.8, -0.4, -0.4],
  },
  UP: {
    // Mid-low formant (bands 1,2,3) with short duration + crisp mid burst
    bias: -0.85,
    weights: [-0.8, 2.0, 2.8, 2.1, -0.8, 0.8, -1.8, -2.4, -0.4, -0.6, 0.8, -3.2, -1.2, 0.9],
  },
  DOWN: {
    // Strong negative centroid slope within mid/low bands, penalized if high-freq >3.2kHz dominates
    bias: -1.0,
    weights: [-0.2, 2.2, 2.6, 2.2, 1.4, -1.8, -5.2, -5.6, -1.4, -1.2, -0.9, 0.8, 0.4, -5.2],
  },
  STOP: {
    // Very strong EARLY high-frequency sibilant (bands 6,7) -> strong negative late-minus-early shift
    bias: -1.4,
    weights: [-1.4, 0.8, 1.2, -0.6, -1.5, 0.8, 4.2, 4.4, 1.6, 1.5, 0.7, 0.1, -9.2, -1.4],
  },
  GO: {
    // Dominant sub-300Hz F0 & F1 (band 0) + minor F3 around 2.25k (band 4), lower band 2
    bias: -1.05,
    weights: [6.8, 2.4, -2.4, -1.4, 1.6, -2.2, -3.4, -3.6, -2.3, -1.9, -1.4, 1.0, -0.4, 0.4],
  },
};

export function predictVoiceCommandSoftmax(features: SpectralFeatures): {
  predictedCommand: VoiceCommand;
  confidencePercent: number;
  probabilities: ClassProbability[];
} {
  const x = [
    ...features.subbandEnergies,
    features.spectralCentroidHz / 4000,
    features.spectralRolloffHz / 6000,
    features.spectralFlatness,
    features.rms,
    features.lateHighFreqRatio - features.earlyHighFreqRatio,
    features.centroidSlope / 2000,
  ];

  // Adjust UP preference cleanly when utterance active duration is compact (< 0.55)
  const logits: Record<VoiceCommand, number> = {
    YES: 0,
    NO: 0,
    UP: 0,
    DOWN: 0,
    STOP: 0,
    GO: 0,
  };

  let maxLogit = -Infinity;
  for (const cmd of VOICE_COMMANDS) {
    const model = LOGISTIC_MODEL[cmd];
    let z = model.bias;
    for (let i = 0; i < x.length; i++) {
      z += model.weights[i] * x[i];
    }
    if (cmd === 'UP' && features.durationActiveRatio < 0.58) {
      z += 2.2 * (0.62 - features.durationActiveRatio);
    } else if (cmd !== 'UP' && features.durationActiveRatio < 0.5) {
      z -= 0.7;
    }
    if (cmd === 'GO') {
      z += 1.2 * features.subbandEnergies[0];
    }
    logits[cmd] = z;
    if (z > maxLogit) maxLogit = z;
  }

  let expSum = 0;
  const exps: Record<VoiceCommand, number> = {
    YES: 0,
    NO: 0,
    UP: 0,
    DOWN: 0,
    STOP: 0,
    GO: 0,
  };

  for (const cmd of VOICE_COMMANDS) {
    const e = Math.exp(logits[cmd] - maxLogit);
    exps[cmd] = e;
    expSum += e;
  }

  const probabilities: ClassProbability[] = VOICE_COMMANDS.map((cmd) => ({
    command: cmd,
    probabilityPercent: Number(((exps[cmd] / expSum) * 100).toFixed(2)),
  }));

  let best = probabilities[0];
  for (const item of probabilities) {
    if (item.probabilityPercent > best.probabilityPercent) {
      best = item;
    }
  }

  return {
    predictedCommand: best.command,
    confidencePercent: best.probabilityPercent,
    probabilities: [...probabilities].sort((a, b) => b.probabilityPercent - a.probabilityPercent),
  };
}

/**
 * Full DSP Pipeline: Windowing + STFT (50% overlap) + Radix-2 FFT + Spectral Feature Extraction + Softmax Inference.
 */
export function analyzeNormalizedSamples(
  samples16k: Float32Array,
  options: {
    fileName: string;
    originalSampleRate: number;
    nFft: FftSize;
    windowType: WindowType;
  }
): AudioAnalysisResult {
  const { fileName, originalSampleRate, nFft, windowType } = options;
  const sampleRate = TARGET_SAMPLE_RATE;
  const { resolusiFrekuensiHz, durasiJendelaMs } = computeMathematicalMetrics(sampleRate, nFft);

  const tStartFeature = performance.now();

  const hopSize = nFft >> 1; // 50% overlap
  const paddedLength =
    samples16k.length < nFft
      ? nFft
      : samples16k.length;
  const signal =
    samples16k.length === paddedLength
      ? samples16k
      : (() => {
          const buf = new Float32Array(paddedLength);
          buf.set(samples16k);
          return buf;
        })();

  const framesCount = Math.max(1, Math.floor((signal.length - nFft) / hopSize) + 1);
  const binsCount = nFft >> 1; // positive frequencies 0..Nyquist-1
  const win = createWindow(nFft, windowType);
  let winNorm = 0;
  for (let i = 0; i < nFft; i++) winNorm += win[i];
  winNorm = Math.max(1e-9, winNorm);

  const avgPowerSpectrum = new Float64Array(binsCount);
  const valuesDb = new Float32Array(framesCount * binsCount);

  const real = new Float64Array(nFft);
  const imag = new Float64Array(nFft);

  const frameCentroids: number[] = [];
  const frameHighRatios: number[] = [];
  const frameRms: number[] = [];

  let minDb = 0;
  let maxDb = -120;

  for (let f = 0; f < framesCount; f++) {
    const start = f * hopSize;
    let sqSum = 0;
    for (let n = 0; n < nFft; n++) {
      const s = signal[start + n] ?? 0;
      sqSum += s * s;
      real[n] = s * win[n];
      imag[n] = 0;
    }
    frameRms.push(Math.sqrt(sqSum / nFft));

    fftRadix2(real, imag);

    let framePowerTotal = 0;
    let frameWeightedFreq = 0;
    let frameHighPower = 0;

    for (let k = 0; k < binsCount; k++) {
      const re = real[k];
      const im = imag[k];
      const mag = (2 * Math.sqrt(re * re + im * im)) / winNorm;
      const power = mag * mag;
      avgPowerSpectrum[k] += power;

      const db = 20 * Math.log10(Math.max(mag, 1e-6));
      valuesDb[f * binsCount + k] = db;
      if (db < minDb) minDb = db;
      if (db > maxDb) maxDb = db;

      const freq = (k * sampleRate) / nFft;
      framePowerTotal += power;
      frameWeightedFreq += freq * power;
      if (freq >= 3200) {
        frameHighPower += power;
      }
    }

    const fCentroid = framePowerTotal > 1e-12 ? frameWeightedFreq / framePowerTotal : 0;
    const fHigh = framePowerTotal > 1e-12 ? frameHighPower / framePowerTotal : 0;
    frameCentroids.push(fCentroid);
    frameHighRatios.push(fHigh);
  }

  // Average power spectrum across frames
  for (let k = 0; k < binsCount; k++) {
    avgPowerSpectrum[k] /= framesCount;
  }

  // Extract global spectral features
  let totalPower = 0;
  let weightedFreqSum = 0;
  let logPowerSum = 0;

  const subbandRaw = new Float64Array(SUBBAND_RANGES.length);
  for (let k = 0; k < binsCount; k++) {
    const freq = (k * sampleRate) / nFft;
    const p = Math.max(avgPowerSpectrum[k], 1e-12);
    totalPower += p;
    weightedFreqSum += freq * p;
    logPowerSum += Math.log(p);

    for (let b = 0; b < SUBBAND_RANGES.length; b++) {
      const [fMin, fMax] = SUBBAND_RANGES[b];
      if (freq >= fMin && (freq < fMax || (b === SUBBAND_RANGES.length - 1 && freq <= fMax))) {
        subbandRaw[b] += p;
        break;
      }
    }
  }

  const spectralCentroidHz = totalPower > 1e-12 ? weightedFreqSum / totalPower : 0;

  // Spectral Rolloff (85%)
  const rolloffTarget = totalPower * 0.85;
  let cumPower = 0;
  let spectralRolloffHz = sampleRate / 2;
  for (let k = 0; k < binsCount; k++) {
    cumPower += avgPowerSpectrum[k];
    if (cumPower >= rolloffTarget) {
      spectralRolloffHz = (k * sampleRate) / nFft;
      break;
    }
  }

  // Spectral Flatness
  const geomMean = Math.exp(logPowerSum / binsCount);
  const arithMean = totalPower / binsCount;
  const spectralFlatness = arithMean > 1e-12 ? Math.min(1, geomMean / arithMean) : 0;

  // Subband energy ratios
  const subbandSum = subbandRaw.reduce((acc, v) => acc + v, 0) || 1e-12;
  const subbandEnergies = Array.from(subbandRaw, (v) => Number((v / subbandSum).toFixed(4)));

  // Global RMS & temporal active ratio
  let globalSq = 0;
  for (let i = 0; i < signal.length; i++) globalSq += signal[i] * signal[i];
  const rms = Math.sqrt(globalSq / signal.length);

  const maxFrameRms = Math.max(...frameRms, 1e-6);
  const activeIndices: number[] = [];
  for (let i = 0; i < framesCount; i++) {
    if (frameRms[i] > maxFrameRms * 0.18) {
      activeIndices.push(i);
    }
  }
  const activeFrames = activeIndices.length;
  const durationActiveRatio = activeFrames / framesCount;

  // Temporal-spectral envelope splits over active utterance frames (early third vs late third)
  const activeSlice = activeIndices.length > 0 ? activeIndices : Array.from({ length: framesCount }, (_, i) => i);
  const third = Math.max(1, Math.floor(activeSlice.length / 3));
  let earlyHighSum = 0;
  let earlyCentroidSum = 0;
  let earlyWeight = 0;
  for (let idx = 0; idx < third; idx++) {
    const fIdx = activeSlice[idx];
    const w = frameRms[fIdx] + 1e-4;
    earlyHighSum += frameHighRatios[fIdx] * w;
    earlyCentroidSum += frameCentroids[fIdx] * w;
    earlyWeight += w;
  }

  let lateHighSum = 0;
  let lateCentroidSum = 0;
  let lateWeight = 0;
  for (let idx = Math.max(0, activeSlice.length - third); idx < activeSlice.length; idx++) {
    const fIdx = activeSlice[idx];
    const w = frameRms[fIdx] + 1e-4;
    lateHighSum += frameHighRatios[fIdx] * w;
    lateCentroidSum += frameCentroids[fIdx] * w;
    lateWeight += w;
  }

  const earlyHighFreqRatio = earlyHighSum / Math.max(1e-6, earlyWeight);
  const lateHighFreqRatio = lateHighSum / Math.max(1e-6, lateWeight);
  const earlyCentroid = earlyCentroidSum / Math.max(1e-6, earlyWeight);
  const lateCentroid = lateCentroidSum / Math.max(1e-6, lateWeight);
  const centroidSlope = lateCentroid - earlyCentroid;

  const lowMidRatio =
    (subbandEnergies[0] + subbandEnergies[1]) /
    Math.max(1e-4, subbandEnergies[0] + subbandEnergies[1] + subbandEnergies[2] + subbandEnergies[3]);

  const features: SpectralFeatures = {
    subbandEnergies,
    subbandLabels: SUBBAND_RANGES.map((r) => r[2]),
    spectralCentroidHz: Number(spectralCentroidHz.toFixed(1)),
    spectralRolloffHz: Number(spectralRolloffHz.toFixed(1)),
    spectralFlatness: Number(spectralFlatness.toFixed(4)),
    rms: Number(rms.toFixed(4)),
    earlyHighFreqRatio: Number(earlyHighFreqRatio.toFixed(4)),
    lateHighFreqRatio: Number(lateHighFreqRatio.toFixed(4)),
    centroidSlope: Number(centroidSlope.toFixed(1)),
    durationActiveRatio: Number(durationActiveRatio.toFixed(3)),
    lowMidRatio: Number(lowMidRatio.toFixed(4)),
    frameCount: framesCount,
  };

  const tEndFeature = performance.now();
  const latensiFiturMs = Number(Math.max(0.05, tEndFeature - tStartFeature).toFixed(2));

  // Inference timing
  const tStartInf = performance.now();
  const prediction = predictVoiceCommandSoftmax(features);
  const tEndInf = performance.now();
  const latensiInferensiMs = Number(Math.max(0.02, tEndInf - tStartInf).toFixed(2));
  const totalLatensiMs = Number((latensiFiturMs + latensiInferensiMs).toFixed(2));

  // Build Waveform chart points (~220 points)
  const waveformTarget = 220;
  const wfStep = Math.max(1, Math.floor(samples16k.length / waveformTarget));
  const waveform: WaveformPoint[] = [];
  for (let i = 0; i < samples16k.length; i += wfStep) {
    waveform.push({
      timeSec: Number((i / sampleRate).toFixed(3)),
      amplitude: Number(samples16k[i].toFixed(4)),
    });
  }

  // Build Spectrum chart points (up to 160 points across 0..8000 Hz)
  const specStep = Math.max(1, Math.floor(binsCount / 160));
  const spectrum: SpectrumPoint[] = [];
  for (let k = 0; k < binsCount; k += specStep) {
    const freqHz = Number(((k * sampleRate) / nFft).toFixed(1));
    const mag = Math.sqrt(Math.max(avgPowerSpectrum[k], 1e-12));
    const magnitudeDb = Number(Math.max(-96, 20 * Math.log10(mag)).toFixed(2));
    spectrum.push({ freqHz, magnitudeDb });
  }

  const spectrogram: SpectrogramData = {
    framesCount,
    binsCount,
    durationSec: Number((samples16k.length / sampleRate).toFixed(3)),
    maxFreqHz: sampleRate / 2,
    minDb: Math.max(-95, minDb),
    maxDb: Math.min(0, maxDb),
    valuesDb,
  };

  return {
    fileName,
    originalSampleRate,
    processedSampleRate: sampleRate,
    durationSec: Number((samples16k.length / sampleRate).toFixed(3)),
    nFft,
    windowType,
    resolusiFrekuensiHz,
    durasiJendelaMs,
    latensiFiturMs,
    latensiInferensiMs,
    totalLatensiMs,
    predictedCommand: prediction.predictedCommand,
    confidencePercent: prediction.confidencePercent,
    probabilities: prediction.probabilities,
    features,
    waveform,
    spectrum,
    spectrogram,
    audioSamples16k: samples16k,
  };
}

/**
 * Convenience wrapper for raw WAV ArrayBuffer.
 */
export function analyzeWavBuffer(
  arrayBuffer: ArrayBuffer,
  options: {
    fileName: string;
    nFft: FftSize;
    windowType: WindowType;
  }
): AudioAnalysisResult {
  const parsed = parseWavBuffer(arrayBuffer);
  const resampled = resampleLinear(parsed.samples, parsed.sampleRate, TARGET_SAMPLE_RATE);
  const normalized = normalizePeak(resampled);
  return analyzeNormalizedSamples(normalized, {
    fileName: options.fileName,
    originalSampleRate: parsed.sampleRate,
    nFft: options.nFft,
    windowType: options.windowType,
  });
}
