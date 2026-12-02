import React, { useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, FileSpreadsheet, Plus, Sparkles, Upload } from 'lucide-react';
import {
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  EksperimenFft,
  FFT_SIZES,
  FftSize,
  WINDOW_TYPES,
  WindowType,
} from '../types/dsp';
import { findOptimalExperiment } from '../data/seedData';
import { computeMathematicalMetrics } from '../utils/dsp';
import { parseExperimentsCsv } from '../utils/csvAndExport';

interface ExperimentsPageProps {
  experiments: EksperimenFft[];
  saving: boolean;
  onSaveExperiment: (payload: {
    n_fft: FftSize;
    window_type: WindowType;
    sampling_rate_hz: number;
    latensi_fitur_ms: number;
    latensi_inferensi_ms: number;
    akurasi_persen: number;
    macro_f1_persen: number;
    catatan: string;
  }) => Promise<void>;
  onBulkSyncExperiments: (items: Array<Omit<EksperimenFft, 'id_eksperimen'>>) => Promise<void>;
}

const WINDOW_COLORS: Record<WindowType, string> = {
  Hann: '#F43F5E',
  Hamming: '#8B5CF6',
  Rectangular: '#FB923C',
};

export const ExperimentsPage: React.FC<ExperimentsPageProps> = ({
  experiments,
  saving,
  onSaveExperiment,
  onBulkSyncExperiments,
}) => {
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // Manual form state
  const [nFft, setNFft] = useState<FftSize>(1024);
  const [windowType, setWindowType] = useState<WindowType>('Hann');
  const [latensiFitur, setLatensiFitur] = useState('3.16');
  const [latensiInferensi, setLatensiInferensi] = useState('0.26');
  const [akurasi, setAkurasi] = useState('91.7');
  const [macroF1, setMacroF1] = useState('91.4');
  const [catatan, setCatatan] = useState('');
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const optimal = useMemo(() => findOptimalExperiment(experiments), [experiments]);

  const kpis = useMemo(() => {
    if (experiments.length === 0) {
      return {
        maxAcc: 0,
        minLat: 0,
        bestRes: 0,
      };
    }
    const maxAcc = Math.max(...experiments.map((e) => e.akurasi_persen));
    const minLat = Math.min(...experiments.map((e) => e.total_latensi_ms));
    const bestRes = Math.min(...experiments.map((e) => e.resolusi_frekuensi_hz));
    return { maxAcc, minLat, bestRes };
  }, [experiments]);

  // Line Chart data: grouped by n_fft
  const accuracyByNData = useMemo(() => {
    return FFT_SIZES.map((n) => {
      const row: Record<string, number | string> = { n_fft: `N=${n}`, nValue: n };
      for (const w of WINDOW_TYPES) {
        const found = experiments.find((e) => e.n_fft === n && e.window_type === w);
        if (found) row[w] = found.akurasi_persen;
      }
      return row;
    });
  }, [experiments]);

  // Scatter data per window type for Latency vs Accuracy trade-off
  const scatterByWindow = useMemo(() => {
    const map: Record<
      WindowType,
      Array<{ x: number; y: number; n_fft: number; window_type: WindowType; f1: number }>
    > = {
      Hann: [],
      Hamming: [],
      Rectangular: [],
    };
    for (const exp of experiments) {
      map[exp.window_type]?.push({
        x: exp.total_latensi_ms,
        y: exp.akurasi_persen,
        n_fft: exp.n_fft,
        window_type: exp.window_type,
        f1: exp.macro_f1_persen,
      });
    }
    return map;
  }, [experiments]);

  const sortedExperiments = useMemo(() => {
    const windowOrder: Record<WindowType, number> = {
      Hann: 0,
      Hamming: 1,
      Rectangular: 2,
    };
    return [...experiments].sort((a, b) => {
      if (a.n_fft !== b.n_fft) return a.n_fft - b.n_fft;
      return (windowOrder[a.window_type] ?? 9) - (windowOrder[b.window_type] ?? 9);
    });
  }, [experiments]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lf = Number(latensiFitur);
    const li = Number(latensiInferensi);
    const acc = Number(akurasi);
    const f1 = Number(macroF1);

    if ([lf, li, acc, f1].some((v) => Number.isNaN(v) || v < 0)) {
      setFormMsg({ type: 'err', text: 'Semua nilai numerik harus valid dan tidak negatif.' });
      return;
    }
    if (acc > 100 || f1 > 100) {
      setFormMsg({ type: 'err', text: 'Persentase Akurasi dan Macro F1 tidak boleh melebihi 100%.' });
      return;
    }

    setFormMsg(null);
    try {
      await onSaveExperiment({
        n_fft: nFft,
        window_type: windowType,
        sampling_rate_hz: 16000,
        latensi_fitur_ms: Number(lf.toFixed(2)),
        latensi_inferensi_ms: Number(li.toFixed(2)),
        akurasi_persen: Number(acc.toFixed(2)),
        macro_f1_persen: Number(f1.toFixed(2)),
        catatan: catatan.trim() || `Pengujian manual N=${nFft} (${windowType})`,
      });
      setFormMsg({
        type: 'ok',
        text: `Eksperimen N=${nFft} (${windowType}) berhasil disimpan & diperbarui.`,
      });
      setCatatan('');
    } catch (err) {
      setFormMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan eksperimen.',
      });
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormMsg(null);
    try {
      const text = await file.text();
      const parsed = parseExperimentsCsv(text);
      await onBulkSyncExperiments(parsed);
      setFormMsg({
        type: 'ok',
        text: `${parsed.length} baris eksperimen dari "${file.name}" berhasil disinkronkan.`,
      });
    } catch (err) {
      setFormMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file CSV.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadCsvTemplate = () => {
    const template = [
      'n_fft,window_type,sampling_rate_hz,latensi_fitur_ms,latensi_inferensi_ms,akurasi_persen,macro_f1_persen,catatan',
      '256,Hann,16000,1.42,0.24,79.4,78.9,Resolusi frekuensi 62.5 Hz',
      '512,Hann,16000,2.18,0.25,86.9,86.5,Keseimbangan temporal cepat',
      '1024,Hann,16000,3.16,0.26,91.7,91.4,Konfigurasi optimal 15.63 Hz',
      '2048,Hann,16000,6.45,0.27,89.6,89.2,Resolusi 7.81 Hz dengan temporal smearing',
    ].join('\n');
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template_eksperimen_fft_nrp22.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const liveMath = computeMathematicalMetrics(16000, nFft);

  return (
    <div className="space-y-6">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/50 shadow-[0_8px_30px_rgb(16,185,129,0.08)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
            <span>Konfigurasi Optimal</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-2" data-testid="kpi-optimal">
            {optimal ? `N=${optimal.n_fft} · ${optimal.window_type}` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {optimal
              ? `F1 ${optimal.macro_f1_persen}% · Latensi ${optimal.total_latensi_ms} ms`
              : 'Belum ada data'}
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Akurasi Tertinggi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-600 mt-2">
            {kpis.maxAcc.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Validasi klasifikasi 6 kelas perintah suara
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Latensi Tercepat</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-violet-700 mt-2">
            {kpis.minLat.toFixed(2)} ms
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total ekstraksi fitur FFT + inferensi Softmax
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Resolusi Frekuensi Terbaik</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-2">
            {kpis.bestRes.toFixed(2)} Hz
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Pada f<sub>s</sub> = 16.000 Hz (N = 2048)
          </p>
        </div>
      </div>

      {/* 2 Recharts Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Line Chart: N vs Accuracy */}
        <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Pengaruh Ukuran Jendela FFT terhadap Akurasi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan fungsi window Hann, Hamming, dan Rectangular pada N = 256..2048
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={accuracyByNData} margin={{ top: 8, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" />
                <XAxis dataKey="n_fft" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  domain={[70, 96]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(value, name) => [`${Number(value ?? 0).toFixed(2)}%`, String(name ?? '')]}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #FCE7F3',
                    boxShadow: '0 8px 24px rgba(219,112,147,0.14)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="Hann"
                  stroke={WINDOW_COLORS.Hann}
                  strokeWidth={2.75}
                  dot={{ r: 5, fill: WINDOW_COLORS.Hann }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="Hamming"
                  stroke={WINDOW_COLORS.Hamming}
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: WINDOW_COLORS.Hamming }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="Rectangular"
                  stroke={WINDOW_COLORS.Rectangular}
                  strokeWidth={2.25}
                  strokeDasharray="5 4"
                  dot={{ r: 4.5, fill: WINDOW_COLORS.Rectangular }}
                  activeDot={{ r: 6.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Scatter Chart: Total Latency vs Accuracy Trade-off */}
        <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Kurva Trade-off Total Latensi vs Akurasi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Zona kiri-atas menunjukkan keseimbangan terbaik (latensi rendah & akurasi tinggi)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: -10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Total Latensi"
                  unit=" ms"
                  domain={[0.5, 8]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="Akurasi"
                  unit="%"
                  domain={[70, 96]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <ZAxis type="number" dataKey="n_fft" range={[70, 220]} name="Ukuran FFT" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#F43F5E' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as {
                      x: number;
                      y: number;
                      n_fft: number;
                      window_type: WindowType;
                      f1: number;
                    };
                    return (
                      <div className="bg-white p-3 rounded-xl border border-rose-100 shadow-lg text-xs space-y-1">
                        <p className="font-bold text-slate-900">
                          N = {pt.n_fft} · {pt.window_type}
                        </p>
                        <p className="font-mono tabular-nums text-rose-600">
                          Akurasi: {pt.y.toFixed(2)}% (F1: {pt.f1.toFixed(2)}%)
                        </p>
                        <p className="font-mono tabular-nums text-violet-700">
                          Total Latensi: {pt.x.toFixed(2)} ms
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Scatter name="Hann" data={scatterByWindow.Hann} fill={WINDOW_COLORS.Hann}>
                  <LabelList
                    dataKey="n_fft"
                    position="top"
                    offset={8}
                    formatter={(val) => `N=${val}`}
                    style={{ fontSize: '10px', fontWeight: 600, fill: '#9F1239' }}
                  />
                </Scatter>
                <Scatter name="Hamming" data={scatterByWindow.Hamming} fill={WINDOW_COLORS.Hamming} />
                <Scatter
                  name="Rectangular"
                  data={scatterByWindow.Rectangular}
                  fill={WINDOW_COLORS.Rectangular}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Add Manual Experiment & Import CSV */}
      <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Tambah atau Impor Hasil Eksperimen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simpan baris eksperimen baru atau unggah CSV hasil pelatihan Python ke tab{' '}
              <span className="font-mono">Eksperimen_FFT</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-rose-50/70 hover:bg-rose-100/70 border border-rose-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-rose-600" />
              Unduh Template CSV
            </button>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              aria-label="Import CSV Hasil Training"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV Hasil Training
            </button>
          </div>
        </div>

        <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="exp-nfft" className="block text-xs font-semibold text-slate-700 mb-1">
              Ukuran Jendela (N)
            </label>
            <select
              id="exp-nfft"
              value={nFft}
              onChange={(e) => setNFft(Number(e.target.value) as FftSize)}
              className="w-full px-3 py-2 text-sm font-mono bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            >
              {FFT_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n} ({computeMathematicalMetrics(16000, n).resolusiFrekuensiHz} Hz)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-window" className="block text-xs font-semibold text-slate-700 mb-1">
              Fungsi Window
            </label>
            <select
              id="exp-window"
              value={windowType}
              onChange={(e) => setWindowType(e.target.value as WindowType)}
              className="w-full px-3 py-2 text-sm bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            >
              {WINDOW_TYPES.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-lat-feat" className="block text-xs font-semibold text-slate-700 mb-1">
              Latensi Fitur (ms)
            </label>
            <input
              id="exp-lat-feat"
              type="number"
              step="0.01"
              min="0"
              required
              value={latensiFitur}
              onChange={(e) => setLatensiFitur(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            />
          </div>

          <div>
            <label htmlFor="exp-lat-inf" className="block text-xs font-semibold text-slate-700 mb-1">
              Latensi Inferensi (ms)
            </label>
            <input
              id="exp-lat-inf"
              type="number"
              step="0.01"
              min="0"
              required
              value={latensiInferensi}
              onChange={(e) => setLatensiInferensi(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            />
          </div>

          <div>
            <label htmlFor="exp-acc" className="block text-xs font-semibold text-slate-700 mb-1">
              Akurasi (%)
            </label>
            <input
              id="exp-acc"
              type="number"
              step="0.1"
              min="0"
              max="100"
              required
              value={akurasi}
              onChange={(e) => setAkurasi(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            />
          </div>

          <div>
            <label htmlFor="exp-f1" className="block text-xs font-semibold text-slate-700 mb-1">
              Macro F1-Score (%)
            </label>
            <input
              id="exp-f1"
              type="number"
              step="0.1"
              min="0"
              max="100"
              required
              value={macroF1}
              onChange={(e) => setMacroF1(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="exp-note" className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Eksperimen (Δt = {liveMath.durasiJendelaMs} ms, Δf = {liveMath.resolusiFrekuensiHz} Hz)
            </label>
            <div className="flex gap-2">
              <input
                id="exp-note"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: Uji ulang dataset validasi dengan noise ruangan"
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-rose-50/30 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-violet-600 hover:from-rose-600 hover:to-violet-700 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                Simpan Eksperimen
              </button>
            </div>
          </div>
        </form>

        {formMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border ${
              formMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {formMsg.text}
          </div>
        )}
      </section>

      {/* Full Comparison Table */}
      <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-rose-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Tabel Lengkap Perbandingan Parameter FFT
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan {sortedExperiments.length} konfigurasi dengan sorotan hijau pada konfigurasi optimal
            </p>
          </div>
          {optimal && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Sparkles className="w-3.5 h-3.5" />
              Optimal: N={optimal.n_fft} {optimal.window_type}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FFF8F6] border-b border-rose-100 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">N_FFT</th>
                <th className="py-3 px-4">Window</th>
                <th className="py-3 px-4 text-right">Durasi (ms)</th>
                <th className="py-3 px-4 text-right">Resolusi (Hz)</th>
                <th className="py-3 px-4 text-right">Latensi Fitur</th>
                <th className="py-3 px-4 text-right">Latensi Inf.</th>
                <th className="py-3 px-4 text-right">Total Latensi</th>
                <th className="py-3 px-4 text-right">Akurasi</th>
                <th className="py-3 px-4 text-right">Macro F1</th>
                <th className="py-3 px-4">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rose-100/70 text-xs">
              {sortedExperiments.map((exp) => {
                const isOpt =
                  optimal &&
                  exp.n_fft === optimal.n_fft &&
                  exp.window_type === optimal.window_type;
                return (
                  <tr
                    key={exp.id_eksperimen}
                    className={
                      isOpt
                        ? 'bg-emerald-50/75 hover:bg-emerald-50 transition-colors'
                        : 'hover:bg-rose-50/40 transition-colors'
                    }
                  >
                    <td className="py-3 px-4 font-mono font-bold tabular-nums text-slate-900">
                      <div className="flex items-center gap-1.5">
                        {isOpt && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span>{exp.n_fft}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{exp.window_type}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {exp.durasi_jendela_ms.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {exp.resolusi_frekuensi_hz.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {exp.latensi_fitur_ms.toFixed(2)} ms
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {exp.latensi_inferensi_ms.toFixed(2)} ms
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-violet-700">
                      {exp.total_latensi_ms.toFixed(2)} ms
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-rose-600">
                      {exp.akurasi_persen.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-800">
                      {exp.macro_f1_persen.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">
                      {isOpt && (
                        <span className="font-semibold text-emerald-700 mr-1.5">[Optimal]</span>
                      )}
                      {exp.catatan}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
