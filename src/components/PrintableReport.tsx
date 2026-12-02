import React from 'react';
import { EksperimenFft, HistoriUji } from '../types/dsp';
import {
  CONFUSION_MATRIX_1024_HANN,
  computeConfusionMatrixMetrics,
  findOptimalExperiment,
} from '../data/seedData';

interface PrintableReportProps {
  experiments: EksperimenFft[];
  history: HistoriUji[];
}

export const PrintableReport: React.FC<PrintableReportProps> = ({
  experiments,
  history,
}) => {
  const optimal = findOptimalExperiment(experiments);
  const evalMetrics = computeConfusionMatrixMetrics(CONFUSION_MATRIX_1024_HANN);

  return (
    <div className="hidden print:block p-2 text-slate-900 space-y-5 text-xs">
      <div className="border-b-2 border-rose-400 pb-3">
        <p className="text-[11px] uppercase tracking-wider text-rose-700 font-semibold">
          Lampiran Laporan Matematika 3 · Pemrosesan Sinyal Digital
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">
          AuraWave DSP — Optimasi Ukuran Jendela FFT untuk Deteksi Perintah Suara (NRP 22)
        </h1>
        <p className="text-slate-600 mt-1">
          Tanggal Cetak: {new Date().toLocaleString('id-ID')} · Standar Sampling: 16.000 Hz (Overlap 50%)
        </p>
      </div>

      {optimal && (
        <div className="p-3 border border-emerald-300 bg-emerald-50/50 rounded-lg print-break-inside-avoid">
          <h2 className="font-bold text-sm text-emerald-900">
            Ringkasan Konfigurasi Optimal
          </h2>
          <p className="mt-1">
            Ukuran Jendela <strong>N = {optimal.n_fft}</strong> dengan fungsi window{' '}
            <strong>{optimal.window_type}</strong> (Δt = {optimal.durasi_jendela_ms} ms, Δf ={' '}
            {optimal.resolusi_frekuensi_hz} Hz) menghasilkan Akurasi{' '}
            <strong>{optimal.akurasi_persen}%</strong>, Macro F1{' '}
            <strong>{optimal.macro_f1_persen}%</strong>, dan Total Latensi{' '}
            <strong>{optimal.total_latensi_ms} ms</strong>.
          </p>
        </div>
      )}

      <div className="print-break-inside-avoid">
        <h2 className="font-bold text-sm mb-2">
          1. Tabel Rekap Eksperimen Trade-off Ukuran Jendela FFT
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-[10px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-1.5 text-left">N_FFT</th>
              <th className="border border-slate-300 p-1.5 text-left">Window</th>
              <th className="border border-slate-300 p-1.5 text-right">Δt (ms)</th>
              <th className="border border-slate-300 p-1.5 text-right">Δf (Hz)</th>
              <th className="border border-slate-300 p-1.5 text-right">Total Latensi</th>
              <th className="border border-slate-300 p-1.5 text-right">Akurasi</th>
              <th className="border border-slate-300 p-1.5 text-right">Macro F1</th>
            </tr>
          </thead>
          <tbody>
            {experiments.map((e) => (
              <tr key={e.id_eksperimen}>
                <td className="border border-slate-300 p-1.5 font-mono">{e.n_fft}</td>
                <td className="border border-slate-300 p-1.5">{e.window_type}</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {e.durasi_jendela_ms}
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {e.resolusi_frekuensi_hz}
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {e.total_latensi_ms} ms
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {e.akurasi_persen}%
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {e.macro_f1_persen}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="print-break-inside-avoid">
        <h2 className="font-bold text-sm mb-2">
          2. Evaluasi Model (N=1024, Hann) — Akurasi {evalMetrics.overallAccuracy}% · Macro F1 {evalMetrics.macroF1}%
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-[10px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-1.5 text-left">Kelas Perintah</th>
              <th className="border border-slate-300 p-1.5 text-right">Precision</th>
              <th className="border border-slate-300 p-1.5 text-right">Recall</th>
              <th className="border border-slate-300 p-1.5 text-right">F1-Score</th>
              <th className="border border-slate-300 p-1.5 text-right">Support</th>
            </tr>
          </thead>
          <tbody>
            {evalMetrics.rows.map((r) => (
              <tr key={r.command}>
                <td className="border border-slate-300 p-1.5 font-mono font-bold">{r.command}</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{r.precision}%</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{r.recall}%</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{r.f1Score}%</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{r.support}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="print-break-inside-avoid">
        <h2 className="font-bold text-sm mb-2">
          3. Histori Pengujian Terbaru ({history.length} catatan)
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-[10px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-1.5 text-left">ID Uji</th>
              <th className="border border-slate-300 p-1.5 text-left">Nama File</th>
              <th className="border border-slate-300 p-1.5 text-right">N_FFT</th>
              <th className="border border-slate-300 p-1.5 text-left">Window</th>
              <th className="border border-slate-300 p-1.5 text-left">Prediksi</th>
              <th className="border border-slate-300 p-1.5 text-right">Confidence</th>
              <th className="border border-slate-300 p-1.5 text-right">Latensi</th>
            </tr>
          </thead>
          <tbody>
            {history.slice(0, 15).map((h) => (
              <tr key={h.id_uji}>
                <td className="border border-slate-300 p-1.5 font-mono">{h.id_uji}</td>
                <td className="border border-slate-300 p-1.5">{h.nama_file}</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{h.n_fft}</td>
                <td className="border border-slate-300 p-1.5">{h.window_type}</td>
                <td className="border border-slate-300 p-1.5 font-mono font-bold">
                  {h.prediksi_perintah}
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {h.confidence_persen}%
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {h.latensi_ms} ms
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
