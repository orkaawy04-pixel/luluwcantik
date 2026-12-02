import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  BarChart3,
  Grid2x2Check,
  History,
  Info,
  Menu,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import {
  AudioAnalysisResult,
  EksperimenFft,
  FftSize,
  HistoriUji,
  TARGET_SAMPLE_RATE,
  VoiceCommand,
  WindowType,
} from './types/dsp';
import { SEED_EKSPERIMEN, SEED_HISTORI } from './data/seedData';
import {
  analyzeNormalizedSamples,
  computeMathematicalMetrics,
  generateVoiceCommandSample,
  normalizePeak,
  parseWavBuffer,
  resampleLinear,
} from './utils/dsp';
import {
  DEFAULT_API_URL,
  fetchSheetsData,
  getStoredApiUrl,
  isApiUrlConfigured,
  postSheetsAction,
  saveStoredApiUrl,
} from './services/sheetsApi';
import { StudioPage } from './components/StudioPage';
import { ExperimentsPage } from './components/ExperimentsPage';
import { EvaluationPage } from './components/EvaluationPage';
import { HistoryPage } from './components/HistoryPage';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { PrintableReport } from './components/PrintableReport';

type PageId = 'studio' | 'eksperimen' | 'evaluasi' | 'histori';

interface LoadedAudioSource {
  fileName: string;
  originalSampleRate: number;
  samples16k: Float32Array;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'studio',
    label: 'Studio Analisis',
    subtitle: 'Uji audio WAV & FFT',
    icon: AudioWaveform,
  },
  {
    id: 'eksperimen',
    label: 'Eksperimen Trade-off',
    subtitle: 'Latensi vs Akurasi',
    icon: BarChart3,
  },
  {
    id: 'evaluasi',
    label: 'Evaluasi & Matrix',
    subtitle: 'Confusion Matrix 6×6',
    icon: Grid2x2Check,
  },
  {
    id: 'histori',
    label: 'Histori & Ekspor',
    subtitle: 'Log uji & laporan',
    icon: History,
  },
];

function formatTimestampNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Sheets API state
  const [apiUrl, setApiUrl] = useState<string>(() => getStoredApiUrl());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(null);

  // Shared dataset state (Google Sheets or Demo fallback)
  const [experiments, setExperiments] = useState<EksperimenFft[]>(SEED_EKSPERIMEN);
  const [history, setHistory] = useState<HistoriUji[]>(SEED_HISTORI);

  // Studio DSP state
  const [nFft, setNFft] = useState<FftSize>(1024);
  const [windowType, setWindowType] = useState<WindowType>('Hann');
  const [analysisResult, setAnalysisResult] = useState<AudioAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);

  // Action loading states
  const [savingExperiment, setSavingExperiment] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const loadedAudioRef = useRef<LoadedAudioSource | null>(null);
  const apiConfigured = isApiUrlConfigured(apiUrl);

  const loadFromSheets = useCallback(async (targetUrl: string) => {
    if (!isApiUrlConfigured(targetUrl)) {
      setExperiments(SEED_EKSPERIMEN);
      setHistory(SEED_HISTORI);
      setApiNotice(null);
      return;
    }

    setSyncing(true);
    setApiNotice(null);
    try {
      const data = await fetchSheetsData(targetUrl);
      if (Array.isArray(data.eksperimen) && data.eksperimen.length > 0) {
        setExperiments(
          data.eksperimen.map((row) => ({
            ...row,
            n_fft: Number(row.n_fft) as FftSize,
            durasi_jendela_ms: Number(row.durasi_jendela_ms),
            resolusi_frekuensi_hz: Number(row.resolusi_frekuensi_hz),
            latensi_fitur_ms: Number(row.latensi_fitur_ms),
            latensi_inferensi_ms: Number(row.latensi_inferensi_ms),
            total_latensi_ms: Number(row.total_latensi_ms),
            akurasi_persen: Number(row.akurasi_persen),
            macro_f1_persen: Number(row.macro_f1_persen),
          }))
        );
      }
      if (Array.isArray(data.histori)) {
        setHistory(
          data.histori.map((row) => ({
            ...row,
            sampling_rate_hz: Number(row.sampling_rate_hz),
            n_fft: Number(row.n_fft) as FftSize,
            confidence_persen: Number(row.confidence_persen),
            latensi_ms: Number(row.latensi_ms),
          }))
        );
      }
    } catch (err) {
      setApiNotice(
        err instanceof Error
          ? `${err.message} Menampilkan data lokal sementara.`
          : 'Gagal mengambil data dari Google Sheets.'
      );
    } finally {
      setSyncing(false);
    }
  }, []);

  // Initial sync & initial Studio preview sample (without writing duplicate history)
  useEffect(() => {
    void loadFromSheets(apiUrl);

    const initialSamples = generateVoiceCommandSample('YES');
    const source: LoadedAudioSource = {
      fileName: 'contoh_yes_nrp22.wav',
      originalSampleRate: TARGET_SAMPLE_RATE,
      samples16k: initialSamples,
    };
    loadedAudioRef.current = source;
    const res = analyzeNormalizedSamples(source.samples16k, {
      fileName: source.fileName,
      originalSampleRate: source.originalSampleRate,
      nFft: 1024,
      windowType: 'Hann',
    });
    setAnalysisResult(res);
  }, [apiUrl, loadFromSheets]);

  const recordTestResult = useCallback(
    async (res: AudioAnalysisResult) => {
      const statusValidasi =
        res.confidencePercent >= 75 ? 'Terverifikasi Otomatis' : 'Perlu Review';
      const newEntry: HistoriUji = {
        id_uji: `UJI-${Date.now().toString().slice(-6)}`,
        waktu_uji: formatTimestampNow(),
        nama_file: res.fileName,
        sampling_rate_hz: res.originalSampleRate,
        n_fft: res.nFft,
        window_type: res.windowType,
        prediksi_perintah: res.predictedCommand,
        confidence_persen: res.confidencePercent,
        latensi_ms: res.totalLatensiMs,
        status_validasi: statusValidasi,
      };

      if (isApiUrlConfigured(apiUrl)) {
        try {
          setSyncStatusMsg('Menyimpan hasil uji ke Google Sheets...');
          const updated = await postSheetsAction(apiUrl, {
            action: 'add_test_log',
            nama_file: res.fileName,
            sampling_rate_hz: res.originalSampleRate,
            n_fft: res.nFft,
            window_type: res.windowType,
            prediksi_perintah: res.predictedCommand,
            confidence_persen: res.confidencePercent,
            latensi_ms: res.totalLatensiMs,
            status_validasi: statusValidasi,
          });
          if (Array.isArray(updated.histori)) {
            setHistory(updated.histori);
          } else {
            setHistory((prev) => [newEntry, ...prev]);
          }
          setSyncStatusMsg('Hasil pengujian tersimpan di tab Histori_Uji Google Sheets.');
        } catch (err) {
          setHistory((prev) => [newEntry, ...prev]);
          setSyncStatusMsg(
            err instanceof Error
              ? `Tersimpan lokal (gagal sinkron Sheets: ${err.message})`
              : 'Tersimpan lokal.'
          );
        }
      } else {
        setHistory((prev) => [newEntry, ...prev]);
        setSyncStatusMsg('Tercatat di histori lokal (Mode Demo).');
      }
    },
    [apiUrl]
  );

  const runDspAndRecord = useCallback(
    async (
      source: LoadedAudioSource,
      targetN: FftSize,
      targetWindow: WindowType,
      shouldLog: boolean
    ) => {
      setAnalyzing(true);
      setStudioError(null);
      try {
        const res = analyzeNormalizedSamples(source.samples16k, {
          fileName: source.fileName,
          originalSampleRate: source.originalSampleRate,
          nFft: targetN,
          windowType: targetWindow,
        });
        setAnalysisResult(res);
        if (shouldLog) {
          await recordTestResult(res);
        }
      } catch (err) {
        setStudioError(
          err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis sinyal audio.'
        );
      } finally {
        setAnalyzing(false);
      }
    },
    [recordTestResult]
  );

  const handleUploadWavFile = async (file: File) => {
    setStudioError(null);
    setSyncStatusMsg(null);
    if (!file.name.toLowerCase().endsWith('.wav')) {
      setStudioError('Format file harus berupa .wav (PCM 16-bit/float).');
      return;
    }

    try {
      setAnalyzing(true);
      const buffer = await file.arrayBuffer();
      const parsed = parseWavBuffer(buffer);
      const resampled = resampleLinear(parsed.samples, parsed.sampleRate, TARGET_SAMPLE_RATE);
      const normalized = normalizePeak(resampled);

      const source: LoadedAudioSource = {
        fileName: file.name,
        originalSampleRate: parsed.sampleRate,
        samples16k: normalized,
      };
      loadedAudioRef.current = source;
      await runDspAndRecord(source, nFft, windowType, true);
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'File WAV tidak dapat dibaca oleh parser DSP.'
      );
      setAnalyzing(false);
    }
  };

  const handleTestSampleCommand = async (cmd: VoiceCommand) => {
    setSyncStatusMsg(null);
    const samples = generateVoiceCommandSample(cmd);
    const source: LoadedAudioSource = {
      fileName: `contoh_${cmd.toLowerCase()}_16k.wav`,
      originalSampleRate: TARGET_SAMPLE_RATE,
      samples16k: samples,
    };
    loadedAudioRef.current = source;
    await runDspAndRecord(source, nFft, windowType, true);
  };

  const handleChangeFft = (nextN: FftSize) => {
    setNFft(nextN);
    if (loadedAudioRef.current) {
      void runDspAndRecord(loadedAudioRef.current, nextN, windowType, false);
    }
  };

  const handleChangeWindow = (nextWindow: WindowType) => {
    setWindowType(nextWindow);
    if (loadedAudioRef.current) {
      void runDspAndRecord(loadedAudioRef.current, nFft, nextWindow, false);
    }
  };

  const handleSaveExperiment = async (payload: {
    n_fft: FftSize;
    window_type: WindowType;
    sampling_rate_hz: number;
    latensi_fitur_ms: number;
    latensi_inferensi_ms: number;
    akurasi_persen: number;
    macro_f1_persen: number;
    catatan: string;
  }) => {
    setSavingExperiment(true);
    try {
      const math = computeMathematicalMetrics(payload.sampling_rate_hz, payload.n_fft);
      const totalLat = Number(
        (payload.latensi_fitur_ms + payload.latensi_inferensi_ms).toFixed(2)
      );
      const newExp: EksperimenFft = {
        id_eksperimen: `EXP-${payload.n_fft}-${payload.window_type.slice(0, 4).toUpperCase()}`,
        n_fft: payload.n_fft,
        window_type: payload.window_type,
        sampling_rate_hz: payload.sampling_rate_hz,
        durasi_jendela_ms: math.durasiJendelaMs,
        resolusi_frekuensi_hz: math.resolusiFrekuensiHz,
        latensi_fitur_ms: payload.latensi_fitur_ms,
        latensi_inferensi_ms: payload.latensi_inferensi_ms,
        total_latensi_ms: totalLat,
        akurasi_persen: payload.akurasi_persen,
        macro_f1_persen: payload.macro_f1_persen,
        catatan: payload.catatan,
      };

      if (isApiUrlConfigured(apiUrl)) {
        const res = await postSheetsAction(apiUrl, {
          action: 'save_experiment',
          ...payload,
        });
        if (Array.isArray(res.eksperimen) && res.eksperimen.length > 0) {
          setExperiments(res.eksperimen);
          return;
        }
      }

      setExperiments((prev) => {
        const idx = prev.findIndex(
          (e) => e.n_fft === newExp.n_fft && e.window_type === newExp.window_type
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...newExp, id_eksperimen: prev[idx].id_eksperimen };
          return copy;
        }
        return [...prev, newExp];
      });
    } finally {
      setSavingExperiment(false);
    }
  };

  const handleBulkSyncExperiments = async (
    items: Array<Omit<EksperimenFft, 'id_eksperimen'>>
  ) => {
    setSavingExperiment(true);
    try {
      if (isApiUrlConfigured(apiUrl)) {
        const res = await postSheetsAction(apiUrl, {
          action: 'bulk_sync_experiments',
          items,
        });
        if (Array.isArray(res.eksperimen) && res.eksperimen.length > 0) {
          setExperiments(res.eksperimen);
          return;
        }
      }

      setExperiments((prev) => {
        const next = [...prev];
        for (const item of items) {
          const idx = next.findIndex(
            (e) => e.n_fft === item.n_fft && e.window_type === item.window_type
          );
          const id = `EXP-${item.n_fft}-${item.window_type.slice(0, 4).toUpperCase()}`;
          if (idx >= 0) {
            next[idx] = { ...item, id_eksperimen: next[idx].id_eksperimen };
          } else {
            next.push({ ...item, id_eksperimen: id });
          }
        }
        return next;
      });
    } finally {
      setSavingExperiment(false);
    }
  };

  const handleDeleteLog = async (idUji: string) => {
    setDeletingLogId(idUji);
    try {
      if (isApiUrlConfigured(apiUrl)) {
        const res = await postSheetsAction(apiUrl, {
          action: 'delete_test_log',
          id_uji: idUji,
        });
        if (Array.isArray(res.histori)) {
          setHistory(res.histori);
          return;
        }
      }
      setHistory((prev) => prev.filter((item) => item.id_uji !== idUji));
    } finally {
      setDeletingLogId(null);
    }
  };

  const handleSaveApiUrl = async (newUrl: string) => {
    const saved = saveStoredApiUrl(newUrl);
    setApiUrl(saved);
    await loadFromSheets(saved);
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  return (
    <>
      <div className="no-print min-h-screen bg-[#FFFDFB] bg-gradient-to-br from-[#FFF8F6] via-[#FDF7FA] to-[#F7F5FF] text-slate-800 flex flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 border-r border-rose-100 bg-white/80 backdrop-blur-md p-6 justify-between sticky top-0 h-screen">
          <div className="space-y-8">
            {/* Brand Header */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
                <span className="font-editorial text-xl font-bold text-slate-900 tracking-tight">
                  AuraWave DSP
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Optimasi Ukuran Jendela FFT untuk Deteksi Perintah Suara · NRP 22
              </p>
            </div>

            {/* Navigation Menu */}
            <nav aria-label="Menu Utama" className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePage(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition-all ${
                      active
                        ? 'bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.22)]'
                        : 'text-slate-600 hover:bg-rose-50/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-white' : 'text-rose-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate whitespace-nowrap">
                        {item.label}
                      </div>
                      <div
                        className={`text-[11px] truncate ${
                          active ? 'text-rose-100' : 'text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Actions: Refresh & API Settings */}
          <div className="space-y-2.5 pt-6 border-t border-rose-100">
            <div className="text-[11px] text-slate-500 px-1">
              Sumber Data:{' '}
              <span
                className={
                  apiConfigured
                    ? 'font-semibold text-emerald-700'
                    : 'font-semibold text-amber-700'
                }
              >
                {apiConfigured ? 'Google Sheets Aktif' : 'Simulasi Bawaan'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void loadFromSheets(apiUrl)}
                disabled={syncing}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-rose-50/70 hover:bg-rose-100/80 border border-rose-200 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5" />
                API
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-rose-100 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <span className="font-editorial text-lg font-bold text-slate-900 truncate">
              AuraWave DSP
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Pengaturan API"
              className="p-2 rounded-lg text-violet-700 bg-violet-50 border border-violet-200"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="p-2 rounded-lg text-slate-700 bg-rose-50 border border-rose-200"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-rose-100 px-4 py-3 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePage(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-violet-600 text-white'
                      : 'text-slate-700 hover:bg-rose-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                void loadFromSheets(apiUrl);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-slate-700 bg-rose-50/70"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Refresh Data</span>
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* Desktop Top Contextual Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-rose-100/80">
            <div>
              <p className="text-xs font-medium text-rose-600">
                Riset DSP NRP 22 · Optimasi Jendela FFT
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5 text-balance">
                {currentNavMeta.label}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadFromSheets(apiUrl)}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-rose-500 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Menyinkronkan...' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-violet-600 hover:from-rose-600 hover:to-violet-700 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                Pengaturan API
              </button>
            </div>
          </div>

          {/* Setup Guide Banner when URL placeholder is still used */}
          {!apiConfigured && (
            <div
              role="region"
              aria-label="Petunjuk Koneksi Google Sheets"
              className="rounded-2xl border border-rose-200 bg-gradient-to-r from-[#FFF1F2] via-[#FDF4FF] to-[#F5F3FF] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-3 text-xs text-slate-700">
                <Info className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
                <p>
                  <strong>Mode Demo Aktif:</strong> URL Web App Google Apps Script belum diatur (
                  <code className="font-mono text-rose-700">{DEFAULT_API_URL}</code>). Aplikasi
                  berjalan penuh dengan data eksperimen & simulasi bawaan; tempel URL endpoint Anda
                  untuk sinkronisasi otomatis ke Google Sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Hubungkan API
              </button>
            </div>
          )}

          {apiNotice && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3 text-xs text-amber-800">
              {apiNotice}
            </div>
          )}

          {/* Active Page Content */}
          {activePage === 'studio' && (
            <StudioPage
              nFft={nFft}
              windowType={windowType}
              analysisResult={analysisResult}
              analyzing={analyzing}
              errorMsg={studioError}
              syncStatusMsg={syncStatusMsg}
              onChangeFft={handleChangeFft}
              onChangeWindow={handleChangeWindow}
              onUploadWavFile={handleUploadWavFile}
              onTestSampleCommand={handleTestSampleCommand}
            />
          )}

          {activePage === 'eksperimen' && (
            <ExperimentsPage
              experiments={experiments}
              saving={savingExperiment}
              onSaveExperiment={handleSaveExperiment}
              onBulkSyncExperiments={handleBulkSyncExperiments}
            />
          )}

          {activePage === 'evaluasi' && <EvaluationPage />}

          {activePage === 'histori' && (
            <HistoryPage
              history={history}
              experiments={experiments}
              deletingId={deletingLogId}
              onDeleteLog={handleDeleteLog}
            />
          )}
        </main>
      </div>

      {/* Print-only Summary View */}
      <PrintableReport experiments={experiments} history={history} />

      {/* Google Sheets API Modal */}
      <ApiSettingsModal
        isOpen={settingsOpen}
        currentUrl={apiUrl}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveApiUrl}
      />
    </>
  );
}
