import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeNormalizedSamples,
  analyzeWavBuffer,
  computeMathematicalMetrics,
  createWindow,
  encodeWavBytes,
  fftRadix2,
  generateVoiceCommandSample,
  normalizePeak,
  parseWavBuffer,
  resampleLinear,
} from './dsp';
import {
  CONFUSION_MATRIX_1024_HANN,
  SEED_EKSPERIMEN,
  computeConfusionMatrixMetrics,
  findOptimalExperiment,
} from '../data/seedData';
import { FFT_SIZES, VOICE_COMMANDS, WINDOW_TYPES } from '../types/dsp';

test('computeMathematicalMetrics computes exact frequency resolution and window duration', () => {
  const m256 = computeMathematicalMetrics(16000, 256);
  assert.equal(m256.resolusiFrekuensiHz, 62.5);
  assert.equal(m256.durasiJendelaMs, 16);

  const m1024 = computeMathematicalMetrics(16000, 1024);
  assert.equal(m1024.resolusiFrekuensiHz, 15.63);
  assert.equal(m1024.durasiJendelaMs, 64);

  const m2048 = computeMathematicalMetrics(16000, 2048);
  assert.equal(m2048.resolusiFrekuensiHz, 7.81);
  assert.equal(m2048.durasiJendelaMs, 128);
});

test('createWindow generates symmetric Hann, Hamming, and Rectangular windows', () => {
  const hann = createWindow(256, 'Hann');
  assert.ok(Math.abs(hann[0]) < 1e-6);
  assert.ok(Math.abs(hann[255]) < 1e-6);
  assert.ok(hann[128] > 0.99);

  const hamm = createWindow(256, 'Hamming');
  assert.ok(Math.abs(hamm[0] - 0.08) < 1e-3);
  assert.ok(hamm[128] > 0.99);

  const rect = createWindow(256, 'Rectangular');
  assert.equal(rect[0], 1);
  assert.equal(rect[255], 1);
});

test('fftRadix2 accurately detects a pure 1000 Hz sine wave peak at bin 64 for N=1024, fs=16000', () => {
  const n = 1024;
  const fs = 16000;
  const targetFreq = 1000; // exact bin = 1000 * 1024 / 16000 = 64
  const real = new Float64Array(n);
  const imag = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    real[i] = Math.sin((2 * Math.PI * targetFreq * i) / fs);
  }

  fftRadix2(real, imag);

  let peakBin = 0;
  let peakMag = 0;
  for (let k = 0; k < n / 2; k++) {
    const mag = Math.hypot(real[k], imag[k]);
    if (mag > peakMag) {
      peakMag = mag;
      peakBin = k;
    }
  }

  assert.equal(peakBin, 64);
  assert.ok(peakMag > n * 0.45);
});

test('encodeWavBytes and parseWavBuffer roundtrip 16-bit PCM WAV accurately', () => {
  const sr = 16000;
  const original = new Float32Array(1600);
  for (let i = 0; i < original.length; i++) {
    original[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / sr);
  }

  const wavBytes = encodeWavBytes(original, sr);
  const parsed = parseWavBuffer(wavBytes);
  assert.equal(parsed.sampleRate, sr);
  assert.equal(parsed.channels, 1);
  assert.equal(parsed.bitsPerSample, 16);
  assert.equal(parsed.samples.length, original.length);
  assert.ok(Math.abs(parsed.samples[100] - original[100]) < 1e-3);
});

test('resampleLinear converts 44100 Hz signal to 16000 Hz with expected output length and normalizes peak', () => {
  const fromRate = 44100;
  const durationSec = 0.5;
  const input = new Float32Array(Math.floor(fromRate * durationSec));
  for (let i = 0; i < input.length; i++) {
    input[i] = 0.25 * Math.sin((2 * Math.PI * 500 * i) / fromRate);
  }
  const resampled = resampleLinear(input, fromRate, 16000);
  assert.ok(Math.abs(resampled.length - 8000) <= 2);

  const normalized = normalizePeak(resampled);
  let maxVal = 0;
  for (let i = 0; i < normalized.length; i++) {
    maxVal = Math.max(maxVal, Math.abs(normalized[i]));
  }
  assert.ok(Math.abs(maxVal - 1.0) < 1e-4);
});

test('DSP + Softmax pipeline accurately predicts all 6 synthesized commands across N and window types', () => {
  for (const cmd of VOICE_COMMANDS) {
    const samples = generateVoiceCommandSample(cmd);
    const wavBuf = encodeWavBytes(samples, 16000);

    for (const nFft of FFT_SIZES) {
      for (const windowType of WINDOW_TYPES) {
        const res = analyzeWavBuffer(wavBuf, {
          fileName: `test_${cmd}.wav`,
          nFft,
          windowType,
        });
        assert.equal(
          res.predictedCommand,
          cmd,
          `Expected ${cmd} at N=${nFft}, window=${windowType}, got ${res.predictedCommand} (${res.confidencePercent}%)`
        );
        assert.ok(res.confidencePercent > 30);
        assert.equal(res.features.subbandEnergies.length, 8);
        assert.ok(res.totalLatensiMs > 0);
        assert.ok(res.spectrogram.framesCount > 0);
      }
    }
  }
});

test('analyzeNormalizedSamples rejects invalid WAV buffers cleanly', () => {
  const badBuf = new ArrayBuffer(10);
  assert.throws(() => parseWavBuffer(badBuf));
  const nonWav = new TextEncoder().encode('NOT_A_WAVE_FILE_WITH_ENOUGH_BYTES_123456789012345').buffer;
  assert.throws(() => parseWavBuffer(nonWav));
});

test('findOptimalExperiment selects N=1024 Hann from seed data and confusion matrix computes metrics', () => {
  const optimal = findOptimalExperiment(SEED_EKSPERIMEN);
  assert.ok(optimal !== null);
  assert.equal(optimal.n_fft, 1024);
  assert.equal(optimal.window_type, 'Hann');

  const metrics = computeConfusionMatrixMetrics(CONFUSION_MATRIX_1024_HANN);
  assert.equal(metrics.rows.length, 6);
  assert.equal(metrics.totalSamples, 360);
  assert.ok(metrics.overallAccuracy > 90);
  assert.ok(metrics.macroF1 > 90);
});
