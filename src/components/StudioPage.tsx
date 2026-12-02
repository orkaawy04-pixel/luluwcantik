import React, { useRef, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  FileAudio,
  Play,
  SlidersHorizontal,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AudioAnalysisResult,
  FFT_SIZES,
  FftSize,
  TARGET_SAMPLE_RATE,
  VOICE_COMMANDS,
  VoiceCommand,
  WINDOW_TYPES,
  WindowType,
} from '../types/dsp';
import { computeMathematicalMetrics } from '../utils/dsp';
import { SpectrogramCanvas } from './SpectrogramCanvas';

interface StudioPageProps {
  nFft: FftSize;
  windowType: WindowType;
  analysisResult: AudioAnalysisResult | null;
  analyzing: boolean;
  errorMsg: string | null;
  syncStatusMsg: string | null;
  onChangeFft: (n: FftSize) => void;
  onChangeWindow: (w: WindowType) => void;
  onUploadWavFile: (file: File) => Promise<void>;
  onTestSampleCommand: (cmd: VoiceCommand) => Promise<void>;
}

const COMMAND_BADGE_STYLES: Record<VoiceCommand, string> = {
  YES: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  NO: 'bg-rose-50 text-rose-800 border-rose-200',
  UP: 'bg-violet-50 text-violet-800 border-violet-200',
  DOWN: 'bg-amber-50 text-amber-800 border-amber-200',
  STOP: 'bg-pink-50 text-pink-800 border-pink-200',
  GO: 'bg-teal-50 text-teal-800 border-teal-200',
};

const PROB_BAR_COLORS: Record<VoiceCommand, string> = {
  YES: '#10B981',
  NO: '#F43F5E',
  UP: '#8B5CF6',
  DOWN: '#FB923C',
  STOP: '#DB2777',
  GO: '#14B8A6',
};

export const StudioPage: React.FC<StudioPageProps> = ({
  nFft,
  windowType,
  analysisResult,
  analyzing,
  errorMsg,
  syncStatusMsg,
  onChangeFft,
  onChangeWindow,
  onUploadWavFile,
  onTestSampleCommand,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectedSampleCmd, setSelectedSampleCmd] = useState<VoiceCommand>('YES');
  const [isPlaying, setIsPlaying] = useState(false);

  const sampleRateForMath = analysisResult?.processedSampleRate ?? TARGET_SAMPLE_RATE;
  const mathMetrics = computeMathematicalMetrics(sampleRateForMath, nFft);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await onUploadWavFile(file);
      e.target.value = '';
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await onUploadWavFile(file);
    }
  };

  const stopPlayback = () => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      audioSourceRef.current.disconnect();
      audioSourceRef.current = null;
    }
    setIsPlaying(false);
  };

  const handlePlayAudio = async () => {
    if (!analysisResult) return;
    if (isPlaying) {
      stopPlayback();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const samples = analysisResult.audioSamples16k;
      const buffer = ctx.createBuffer(1, samples.length, TARGET_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = () => {
        setIsPlaying(false);
        audioSourceRef.current = null;
      };
      audioSourceRef.current = source;
      setIsPlaying(true);
      source.start();
    } catch {
      setIsPlaying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Split: Upload & DSP Parameters + Real-time Prediction */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Input & DSP Controls (7 cols) */}
        <section className="xl:col-span-7 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Input Sinyal Audio & Parameter FFT
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unggah berkas <span className="font-mono">.wav</span> atau uji sinyal perintah suara sintetis 16 kHz
                </p>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                50% Overlap · Softmax LR
              </div>
            </div>

            {/* Drag and Drop Area */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-5 transition-colors ${
                dragActive
                  ? 'border-rose-400 bg-rose-50/70'
                  : 'border-rose-200 bg-gradient-to-br from-[#FFF8F6] to-[#F7F5FF]'
              }`}
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 text-center sm:text-left">
                  <div className="w-11 h-11 rounded-xl bg-white border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
                    <FileAudio className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Tarik & lepas file <span className="font-mono text-rose-600">.wav</span> di sini
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Otomatis resampling ke 16.000 Hz mono & normalisasi amplitudo puncak
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".wav,audio/wav"
                    onChange={handleFileChange}
                    aria-label="Pilih file audio WAV"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={analyzing}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-violet-600 hover:from-rose-600 hover:to-violet-700 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Pilih File .WAV
                  </button>
                </div>
              </div>

              {/* Quick Sample Audio Generator */}
              <div className="mt-4 pt-4 border-t border-rose-200/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label htmlFor="sample-command-select" className="text-xs font-medium text-slate-600">
                    Contoh Perintah:
                  </label>
                  <select
                    id="sample-command-select"
                    value={selectedSampleCmd}
                    onChange={(e) => setSelectedSampleCmd(e.target.value as VoiceCommand)}
                    className="px-2.5 py-1.5 text-xs font-semibold font-mono bg-white border border-rose-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
                  >
                    {VOICE_COMMANDS.map((cmd) => (
                      <option key={cmd} value={cmd}>
                        {cmd}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTestSampleCommand(selectedSampleCmd)}
                    disabled={analyzing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <AudioWaveform className="w-3.5 h-3.5" />
                    Coba Contoh Sinyal Suara
                  </button>

                  {analysisResult && (
                    <button
                      type="button"
                      onClick={handlePlayAudio}
                      aria-label={isPlaying ? 'Hentikan pemutaran audio' : 'Putar audio saat ini'}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5" /> Hentikan
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Putar
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            {/* DSP Parameter Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-rose-500" />
                  Ukuran Jendela FFT (N)
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 bg-rose-50/70 rounded-xl border border-rose-100">
                  {FFT_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onChangeFft(size)}
                      className={`py-2 text-xs font-mono font-semibold tabular-nums rounded-lg transition-all whitespace-nowrap ${
                        nFft === size
                          ? 'bg-white text-rose-600 shadow-sm border border-rose-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-7">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                  <Activity className="w-3.5 h-3.5 text-violet-500" />
                  Fungsi Window
                </div>
                <div className="flex items-center gap-1 p-1 bg-violet-50/60 rounded-xl border border-violet-100">
                  {WINDOW_TYPES.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onChangeWindow(w)}
                      className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                        windowType === w
                          ? 'bg-white text-violet-700 shadow-sm border border-violet-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Mathematical Info Strip (No nested boxes, clean divided columns) */}
          <div className="pt-4 border-t border-rose-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Resolusi Frekuensi (Δf = f<sub>s</sub> / N)
              </p>
              <p
                className="text-lg font-bold font-mono tabular-nums text-rose-600 mt-0.5"
                data-testid="math-freq-res"
              >
                {mathMetrics.resolusiFrekuensiHz.toFixed(2)} <span className="text-xs font-normal text-slate-500">Hz</span>
              </p>
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                {sampleRateForMath.toLocaleString('id-ID')} / {nFft}
              </p>
            </div>

            <div className="sm:border-l sm:border-rose-100 sm:pl-4">
              <p className="text-[11px] font-medium text-slate-500">
                Durasi Jendela (Δt = N / f<sub>s</sub>)
              </p>
              <p
                className="text-lg font-bold font-mono tabular-nums text-violet-700 mt-0.5"
                data-testid="math-window-dur"
              >
                {mathMetrics.durasiJendelaMs.toFixed(2)} <span className="text-xs font-normal text-slate-500">ms</span>
              </p>
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                Hop 50% = {(mathMetrics.durasiJendelaMs / 2).toFixed(2)} ms
              </p>
            </div>

            <div className="sm:border-l sm:border-rose-100 sm:pl-4">
              <p className="text-[11px] font-medium text-slate-500">
                Metadata Berkas Aktif
              </p>
              <p className="text-sm font-semibold text-slate-800 truncate mt-1">
                {analysisResult ? analysisResult.fileName : 'Belum ada file'}
              </p>
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                {analysisResult
                  ? `${analysisResult.originalSampleRate} Hz → 16.000 Hz · ${analysisResult.durationSec} dtk`
                  : 'Siap menganalisis sinyal WAV'}
              </p>
            </div>
          </div>
        </section>

        {/* Right: Prediction Result & Class Probability Chart (5 cols) */}
        <section className="xl:col-span-5 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6 flex flex-col justify-between gap-4">
          {analysisResult ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Prediksi Perintah Suara
                  </p>
                  <div className="mt-1.5 flex items-center gap-3">
                    <span
                      data-testid="predicted-command-badge"
                      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl border text-2xl font-bold font-mono tracking-wide ${
                        COMMAND_BADGE_STYLES[analysisResult.predictedCommand]
                      }`}
                    >
                      <Volume2 className="w-5 h-5" />
                      {analysisResult.predictedCommand}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500">Confidence</p>
                  <p
                    className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1"
                    data-testid="predicted-confidence"
                  >
                    {analysisResult.confidencePercent.toFixed(1)}%
                  </p>
                </div>
              </div>

              {/* Latency & Spectral Summary Row */}
              <div className="grid grid-cols-3 gap-3 py-3 border-y border-rose-100 text-xs">
                <div>
                  <span className="text-slate-500 block">Ekstraksi FFT</span>
                  <span className="font-mono font-semibold tabular-nums text-rose-600 text-sm">
                    {analysisResult.latensiFiturMs.toFixed(2)} ms
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Inferensi Model</span>
                  <span className="font-mono font-semibold tabular-nums text-violet-700 text-sm">
                    {analysisResult.latensiInferensiMs.toFixed(2)} ms
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Latensi</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 text-sm">
                    {analysisResult.totalLatensiMs.toFixed(2)} ms
                  </span>
                </div>
              </div>

              {/* Softmax Class Probability Chart */}
              <div className="flex-1 min-h-[180px]">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span className="font-semibold text-slate-700">Distribusi Probabilitas Softmax</span>
                  <span className="font-mono tabular-nums">6 Kelas Perintah</span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analysisResult.probabilities}
                      layout="vertical"
                      margin={{ top: 2, right: 18, left: 6, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <YAxis
                        type="category"
                        dataKey="command"
                        width={46}
                        tick={{ fontSize: 11, fontWeight: 600, fill: '#334155' }}
                      />
                      <Tooltip
                        formatter={(val) => [`${Number(val ?? 0).toFixed(2)}%`, 'Probabilitas']}
                        contentStyle={{
                          borderRadius: '14px',
                          border: '1px solid #FCE7F3',
                          boxShadow: '0 8px 24px rgba(219,112,147,0.14)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="probabilityPercent" radius={[0, 8, 8, 0]} barSize={16}>
                        {analysisResult.probabilities.map((entry) => (
                          <Cell
                            key={entry.command}
                            fill={PROB_BAR_COLORS[entry.command] ?? '#F43F5E'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Spectral Descriptors Footnote */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-500 pt-2 border-t border-rose-100">
                <span>Centroid: {analysisResult.features.spectralCentroidHz} Hz</span>
                <span>Rolloff 85%: {analysisResult.features.spectralRolloffHz} Hz</span>
                <span>Flatness: {analysisResult.features.spectralFlatness}</span>
                <span>RMS: {analysisResult.features.rms}</span>
              </div>
              {syncStatusMsg && (
                <p className="text-[11px] text-emerald-700 font-medium">{syncStatusMsg}</p>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
              <AudioWaveform className="w-10 h-10 text-rose-300 mb-3" />
              <p className="text-sm font-semibold text-slate-700">Belum Ada Sinyal Dianalisis</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Unggah berkas WAV atau klik tombol Coba Contoh Sinyal Suara untuk melihat prediksi perintah dan metrik latensi.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* 3 Signal Visualizations */}
      {analysisResult && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Time Domain Waveform */}
          <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  1. Waveform Domain Waktu
                </h3>
                <p className="text-xs text-slate-500">
                  Amplitudo ternormalisasi terhadap waktu (detik)
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-rose-600">
                Durasi {analysisResult.durationSec} dtk
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analysisResult.waveform}
                  margin={{ top: 6, right: 12, left: -14, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="waveformGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" />
                  <XAxis
                    dataKey="timeSec"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `${v}s`}
                  />
                  <YAxis domain={[-1.05, 1.05]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(v) => [Number(v ?? 0).toFixed(4), 'Amplitudo']}
                    labelFormatter={(l) => `t = ${l} detik`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #FCE7F3',
                      boxShadow: '0 8px 24px rgba(219,112,147,0.14)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amplitude"
                    stroke="#F43F5E"
                    strokeWidth={1.75}
                    fill="url(#waveformGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 2. FFT Magnitude Spectrum */}
          <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  2. Spektrum Magnitudo FFT
                </h3>
                <p className="text-xs text-slate-500">
                  Magnitudo (dB) vs Frekuensi (Hz) setelah jendela {analysisResult.windowType}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-violet-700">
                N = {analysisResult.nFft} · Δf = {analysisResult.resolusiFrekuensiHz} Hz
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analysisResult.spectrum}
                  margin={{ top: 6, right: 12, left: -12, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="spectrumGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" />
                  <XAxis
                    dataKey="freqHz"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `${Math.round(v)} Hz`}
                  />
                  <YAxis domain={[-96, 0]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(v) => [`${Number(v ?? 0).toFixed(2)} dB`, 'Magnitudo']}
                    labelFormatter={(l) => `Frekuensi: ${l} Hz`}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #EDE9FE',
                      boxShadow: '0 8px 24px rgba(139,92,246,0.14)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="magnitudeDb"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fill="url(#spectrumGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 3. STFT Spectrogram (Full Width) */}
          <section className="lg:col-span-2 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  3. Spektrogram STFT (Waktu–Frekuensi)
                </h3>
                <p className="text-xs text-slate-500">
                  Distribusi energi spektral antar frame dengan 50% overlap (palet Rose–Lavender–Gold)
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                8 Subband · Centroid {analysisResult.features.spectralCentroidHz} Hz
              </span>
            </div>

            <SpectrogramCanvas
              data={analysisResult.spectrogram}
              nFft={analysisResult.nFft}
              windowType={analysisResult.windowType}
            />
          </section>
        </div>
      )}
    </div>
  );
};
