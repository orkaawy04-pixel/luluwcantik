import React, { useMemo, useState } from 'react';
import { BookOpenCheck, Info, Target } from 'lucide-react';
import { VOICE_COMMANDS } from '../types/dsp';
import {
  CONFUSION_MATRIX_1024_HANN,
  computeConfusionMatrixMetrics,
} from '../data/seedData';

export const EvaluationPage: React.FC = () => {
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
    count: number;
    pct: number;
  } | null>(null);

  const metrics = useMemo(
    () => computeConfusionMatrixMetrics(CONFUSION_MATRIX_1024_HANN),
    []
  );

  const maxRowVal = 60;

  const getCellStyle = (row: number, col: number, count: number) => {
    if (row === col) {
      // Diagonal true positives: rich rose-berry intensity
      const ratio = Math.min(1, count / maxRowVal);
      if (ratio > 0.9) return 'bg-rose-500 text-white border-rose-600';
      return 'bg-rose-400 text-white border-rose-500';
    }
    if (count === 0) return 'bg-[#FFFDFB] text-slate-300 border-rose-100/70';
    if (count === 1) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (count === 2) return 'bg-rose-100 text-rose-800 border-rose-200';
    return 'bg-rose-200 text-rose-900 border-rose-300';
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Akurasi Keseluruhan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-600 mt-1.5">
            {metrics.overallAccuracy.toFixed(2)}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {metrics.totalSamples} sampel uji · N=1024 Hann
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Macro Precision</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-violet-700 mt-1.5">
            {metrics.macroPrecision.toFixed(2)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Rata-rata ketepatan tiap kelas</p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
          <p className="text-xs font-medium text-slate-500">Macro Recall</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1.5">
            {metrics.macroRecall.toFixed(2)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Rata-rata sensitivitas deteksi</p>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/50 shadow-[0_8px_30px_rgb(16,185,129,0.08)] p-5">
          <p className="text-xs font-medium text-emerald-700">Macro F1-Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
            {metrics.macroF1.toFixed(2)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Keseimbangan harmonik Precision & Recall</p>
        </div>
      </div>

      {/* Main Split: Confusion Matrix + Per-Class Metrics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 6x6 Interactive Confusion Matrix */}
        <section className="xl:col-span-7 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Confusion Matrix 6×6 Perintah Suara
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Baris = Label Aktual · Kolom = Prediksi Model (Konfigurasi Optimal N=1024, Hann)
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
              <Target className="w-3.5 h-3.5" />
              Klik sel untuk inspeksi
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-center">
              <thead>
                <tr>
                  <th className="py-2 px-2 text-[11px] font-semibold text-slate-500 text-left">
                    Aktual \ Prediksi
                  </th>
                  {VOICE_COMMANDS.map((cmd) => (
                    <th
                      key={cmd}
                      className="py-2 px-2 text-xs font-mono font-bold text-slate-700"
                    >
                      {cmd}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CONFUSION_MATRIX_1024_HANN.map((rowVals, rIdx) => {
                  const rowTotal = rowVals.reduce((a, b) => a + b, 0);
                  return (
                    <tr key={VOICE_COMMANDS[rIdx]}>
                      <th className="py-2 px-2 text-xs font-mono font-bold text-slate-700 text-left">
                        {VOICE_COMMANDS[rIdx]}
                      </th>
                      {rowVals.map((count, cIdx) => {
                        const pct = rowTotal > 0 ? (count / rowTotal) * 100 : 0;
                        const isSelected =
                          selectedCell?.row === rIdx && selectedCell?.col === cIdx;
                        return (
                          <td key={`${rIdx}-${cIdx}`} className="p-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedCell({
                                  row: rIdx,
                                  col: cIdx,
                                  count,
                                  pct: Number(pct.toFixed(1)),
                                })
                              }
                              aria-label={`Aktual ${VOICE_COMMANDS[rIdx]} diprediksi ${VOICE_COMMANDS[cIdx]}: ${count} sampel (${pct.toFixed(1)}%)`}
                              className={`w-full py-2.5 px-1.5 rounded-xl border font-mono tabular-nums transition-transform hover:scale-[1.03] ${getCellStyle(
                                rIdx,
                                cIdx,
                                count
                              )} ${isSelected ? 'ring-2 ring-violet-600 ring-offset-1' : ''}`}
                            >
                              <div className="text-sm font-bold leading-tight">{count}</div>
                              <div
                                className={`text-[10px] leading-tight mt-0.5 ${
                                  rIdx === cIdx ? 'text-rose-100' : 'text-slate-500'
                                }`}
                              >
                                {pct.toFixed(0)}%
                              </div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF7FA] border border-rose-100 text-xs text-slate-700">
            {selectedCell ? (
              <p>
                <span className="font-semibold text-rose-700">Detail Sel Terpilih:</span>{' '}
                Aktual <strong className="font-mono">{VOICE_COMMANDS[selectedCell.row]}</strong>{' '}
                diprediksi sebagai{' '}
                <strong className="font-mono">{VOICE_COMMANDS[selectedCell.col]}</strong> sebanyak{' '}
                <strong className="font-mono tabular-nums">{selectedCell.count} sampel</strong> (
                <span className="font-mono tabular-nums">{selectedCell.pct}%</span> dari kelas{' '}
                {VOICE_COMMANDS[selectedCell.row]}).
              </p>
            ) : (
              <p className="text-slate-500">
                Klik salah satu sel pada matriks di atas untuk melihat rincian misklasifikasi antar fonem (misal kemiripan akustik antara <span className="font-mono">NO</span> dan <span className="font-mono">GO</span>).
              </p>
            )}
          </div>
        </section>

        {/* Per-Class Precision, Recall & F1 Table */}
        <section className="xl:col-span-5 bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] overflow-hidden">
          <div className="px-6 py-4 border-b border-rose-100">
            <h2 className="text-lg font-bold text-slate-900">
              Rincian Precision, Recall & F1-Score
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Metrik evaluasi per kelas perintah suara
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFF8F6] border-b border-rose-100 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-3 text-right">Precision</th>
                  <th className="py-3 px-3 text-right">Recall</th>
                  <th className="py-3 px-3 text-right">F1-Score</th>
                  <th className="py-3 px-4 text-right">Support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/70 text-xs">
                {metrics.rows.map((row) => (
                  <tr key={row.command} className="hover:bg-rose-50/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {row.command}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-violet-700 font-medium">
                      {row.precision.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 font-medium">
                      {row.recall.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-600 font-bold">
                      {row.f1Score.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {row.support}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#FDF7FA] border-t border-rose-200 text-xs font-bold">
                  <td className="py-3 px-4 text-slate-800">Macro Average</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-violet-800">
                    {metrics.macroPrecision.toFixed(2)}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                    {metrics.macroRecall.toFixed(2)}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {metrics.macroF1.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {metrics.totalSamples}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      {/* Methodological Notes & Prototype Limitations */}
      <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-6 space-y-3">
        <div className="flex items-center gap-2 text-slate-900">
          <BookOpenCheck className="w-5 h-5 text-violet-600" />
          <h2 className="text-lg font-bold">
            Catatan Metodologis & Keterbatasan Prototipe Indikatif
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-600 leading-relaxed pt-1">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-rose-500" />
              Prinsip Trade-Off Waktu–Frekuensi (Heisenberg–Gabor)
            </h3>
            <p>
              Pada laju cuplik standar <span className="font-mono">f_s = 16.000 Hz</span>, memperbesar ukuran jendela FFT{' '}
              <span className="font-mono">N</span> mempertajam resolusi frekuensi{' '}
              <span className="font-mono">Δf = f_s / N</span> (dari 62,5 Hz pada N=256 menjadi 7,81 Hz pada N=2048), namun berkonsekuensi langsung pada peningkatan durasi jendela{' '}
              <span className="font-mono">Δt = N / f_s</span> (dari 16 ms ke 128 ms) serta beban komputasi O(N log N).
            </p>
            <p>
              Pada <span className="font-mono">N=1024</span> (64 ms; Δf = 15,63 Hz) dengan fungsi jendela{' '}
              <strong>Hann</strong>, energi formant vokal dan transisi konsonan dapat dipisahkan secara seimbang dengan kebocoran spektral (<em>spectral leakage</em>) yang tertekan dibanding jendela Rectangular.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-violet-500" />
              Keterbatasan Prototipe Inferensi di Browser
            </h3>
            <p>
              Model <em>Multiclass Logistic Regression (Softmax)</em> yang berjalan secara <em>real-time</em> di browser merupakan prototipe indikatif berbasis fitur spektral ringkas (8 subband energi, centroid, rolloff 85%, flatness, RMS, dan gradien spektral temporal). Bobot inferensi ditujukan untuk demonstrasi interaktif alur DSP, bukan pengganti model pelatihan skala penuh pada korpus multi-pembicara yang bising.
            </p>
            <p>
              Untuk validasi riset lanjutan (NRP 22), hasil eksperimen pelatihan Python (misal dengan validasi silang 5-fold dan augmentasi derau SNR bervariasi) dapat diimpor langsung melalui fitur <strong>Import CSV Hasil Training</strong> pada halaman Eksperimen Trade-off.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
