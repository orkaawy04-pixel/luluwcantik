import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Link2, RotateCcw, X } from 'lucide-react';
import { DEFAULT_API_URL, isApiUrlConfigured } from '../services/sheetsApi';

interface ApiSettingsModalProps {
  isOpen: boolean;
  currentUrl: string;
  onClose: () => void;
  onSave: (newUrl: string) => Promise<void>;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  currentUrl,
  onClose,
  onSave,
}) => {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUrlInput(currentUrl === DEFAULT_API_URL ? '' : currentUrl);
      setErrorMsg(null);
    }
  }, [isOpen, currentUrl]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (trimmed && !trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      setErrorMsg('URL harus diawali dengan https:// atau http:// (contoh: https://script.google.com/macros/s/.../exec).');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(trimmed || DEFAULT_API_URL);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal terhubung ke endpoint Apps Script.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(DEFAULT_API_URL);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCopySnippet = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    });
  };

  const configured = isApiUrlConfigured(currentUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div className="w-full max-w-xl bg-white rounded-2xl border border-rose-100 shadow-[0_20px_50px_rgba(219,112,147,0.18)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-100 bg-gradient-to-r from-[#FFF8F6] to-[#F7F5FF]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="api-settings-title" className="text-lg font-bold text-slate-900">
                Pengaturan API Google Sheets
              </h2>
              <p className="text-xs text-slate-500">
                Hubungkan Google Apps Script Web App API untuk sinkronisasi otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan API"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-rose-50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="apps-script-url"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              URL Web App Google Apps Script
            </label>
            <input
              id="apps-script-url"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-rose-50/40 border border-rose-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400 focus:border-rose-400"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Status saat ini:{' '}
              <span className={configured ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                {configured ? 'Terhubung ke endpoint kustom' : 'Mode Demo Lokal (data bawaan)'}
              </span>
              . URL disimpan aman di browser (<code className="font-mono">localStorage</code>).
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#FDF7FA] border border-rose-100 space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">
                Spesifikasi Endpoint Apps Script (Bebas CORS)
              </span>
              <a
                href="https://script.google.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-violet-700 hover:text-violet-900 font-medium"
              >
                Buka Apps Script <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>GET:</strong> Mengembalikan JSON{' '}
                <code className="font-mono text-rose-700">
                  {'{ status: "success", proyek, eksperimen, histori, config }'}
                </code>
              </li>
              <li>
                <strong>POST:</strong> Aplikasi mengirim header{' '}
                <code className="font-mono text-rose-700">text/plain;charset=utf-8</code> agar
                tidak terkena CORS preflight.
              </li>
              <li>
                Pastikan deployment Web App di-set aksesnya ke <strong>Anyone (Siapa saja)</strong>.
              </li>
            </ul>
            <div className="flex items-center justify-between pt-1 border-t border-rose-100">
              <span className="font-mono text-[11px] text-slate-500 truncate">
                Aksi didukung: add_test_log · save_experiment · bulk_sync_experiments · delete_test_log
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopySnippet(
                    'add_test_log, save_experiment, bulk_sync_experiments, delete_test_log',
                    'actions'
                  )
                }
                className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-medium shrink-0 ml-2"
              >
                {copiedKey === 'actions' ? (
                  <>
                    <Check className="w-3 h-3" /> Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Salin Aksi
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Gunakan Mode Demo
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-xl hover:bg-rose-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-rose-500 to-violet-600 hover:from-rose-600 hover:to-violet-700 rounded-xl shadow-sm transition-all disabled:opacity-60"
              >
                {saving ? 'Menghubungkan...' : 'Simpan & Sinkronkan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
