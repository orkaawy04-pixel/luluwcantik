import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer, Search, Trash2 } from 'lucide-react';
import { EksperimenFft, FFT_SIZES, HistoriUji } from '../types/dsp';
import { generateFullReportCsv } from '../utils/csvAndExport';

interface HistoryPageProps {
  history: HistoriUji[];
  experiments: EksperimenFft[];
  deletingId: string | null;
  onDeleteLog: (idUji: string) => Promise<void>;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  experiments,
  deletingId,
  onDeleteLog,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterN, setFilterN] = useState<string>('ALL');

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (filterN !== 'ALL' && String(item.n_fft) !== filterN) {
        return false;
      }
      if (!q) return true;
      return (
        item.nama_file.toLowerCase().includes(q) ||
        item.prediksi_perintah.toLowerCase().includes(q) ||
        item.id_uji.toLowerCase().includes(q) ||
        item.window_type.toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, filterN]);

  const handleExportCsv = () => {
    const csvContent = generateFullReportCsv(experiments, history);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurawave_dsp_laporan_nrp22_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Filter N, Export CSV & Print */}
      <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="history-search" className="sr-only">
                Cari nama file atau prediksi perintah
              </label>
              <input
                id="history-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama file, ID uji, atau prediksi (YES, STOP...)"
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-rose-50/30 border border-rose-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-rose-50/70 rounded-xl border border-rose-100">
              <button
                type="button"
                onClick={() => setFilterN('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  filterN === 'ALL'
                    ? 'bg-white text-rose-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua N
              </button>
              {FFT_SIZES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setFilterN(String(n))}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-lg transition-colors whitespace-nowrap ${
                    filterN === String(n)
                      ? 'bg-white text-rose-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Rekap CSV
            </button>

            <button
              type="button"
              onClick={handlePrintReport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-violet-600 hover:from-rose-600 hover:to-violet-700 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Laporan Ringkas
            </button>
          </div>
        </div>
      </section>

      {/* Test History Table */}
      <section className="bg-white/90 backdrop-blur-md rounded-2xl border border-rose-100 shadow-[0_8px_30px_rgb(219,112,147,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-rose-100 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Riwayat Pengujian Audio WAV (Histori_Uji)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-700">
                {filteredHistory.length}
              </span>{' '}
              dari{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-700">
                {history.length}
              </span>{' '}
              catatan pengujian
            </p>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <FileText className="w-9 h-9 text-rose-300 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada log pengujian yang cocok
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ubah kata kunci pencarian atau lakukan pengujian audio baru di Studio Analisis Audio.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" data-testid="history-table">
              <thead>
                <tr className="bg-[#FFF8F6] border-b border-rose-100 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">ID Uji</th>
                  <th className="py-3 px-4">Waktu Uji</th>
                  <th className="py-3 px-4">Nama File</th>
                  <th className="py-3 px-3 text-right">fs (Hz)</th>
                  <th className="py-3 px-3 text-right">N_FFT</th>
                  <th className="py-3 px-3">Window</th>
                  <th className="py-3 px-3">Prediksi</th>
                  <th className="py-3 px-3 text-right">Confidence</th>
                  <th className="py-3 px-3 text-right">Latensi</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/70 text-xs">
                {filteredHistory.map((row) => (
                  <tr key={row.id_uji} className="hover:bg-rose-50/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {row.id_uji}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {row.waktu_uji}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 max-w-[200px] truncate">
                      {row.nama_file}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.sampling_rate_hz.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-800">
                      {row.n_fft}
                    </td>
                    <td className="py-3 px-3 text-slate-700">{row.window_type}</td>
                    <td className="py-3 px-3 font-mono font-bold text-rose-600">
                      {row.prediksi_perintah}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {Number(row.confidence_persen).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-violet-700">
                      {Number(row.latensi_ms).toFixed(2)} ms
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-xs font-medium ${
                          row.status_validasi.toLowerCase().includes('verif') ||
                          row.status_validasi.toLowerCase().includes('otomatis')
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {row.status_validasi}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLog(row.id_uji)}
                        disabled={deletingId === row.id_uji}
                        aria-label={`Hapus log ${row.id_uji}`}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
