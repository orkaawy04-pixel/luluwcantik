import { EksperimenFft, FftSize, SheetsDataResponse, WindowType } from '../types/dsp';

export const DEFAULT_API_URL = 'PASTE_URL_APPS_SCRIPT_KAMU_DISINI';
export const API_URL_STORAGE_KEY = 'aurawave_dsp_sheets_api_url';

export function isApiUrlConfigured(url: string): boolean {
  const trimmed = (url ?? '').trim();
  if (!trimmed || trimmed === DEFAULT_API_URL) return false;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function getStoredApiUrl(): string {
  try {
    const stored = localStorage.getItem(API_URL_STORAGE_KEY);
    if (stored && stored.trim().length > 0) {
      return stored.trim();
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_API_URL;
}

export function saveStoredApiUrl(url: string): string {
  const cleaned = url.trim() || DEFAULT_API_URL;
  try {
    if (cleaned === DEFAULT_API_URL) {
      localStorage.removeItem(API_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(API_URL_STORAGE_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
  return cleaned;
}

export async function fetchSheetsData(apiUrl: string): Promise<SheetsDataResponse> {
  const response = await fetch(apiUrl, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`Gagal mengambil data dari Google Sheets (HTTP ${response.status}).`);
  }
  const data = (await response.json()) as SheetsDataResponse;
  if (data.status && data.status !== 'success') {
    throw new Error(data.message || 'Apps Script mengembalikan status gagal.');
  }
  return data;
}

export type SheetsPostPayload =
  | {
      action: 'add_test_log';
      nama_file: string;
      sampling_rate_hz: number;
      n_fft: FftSize;
      window_type: WindowType;
      prediksi_perintah: string;
      confidence_persen: number;
      latensi_ms: number;
      status_validasi: string;
    }
  | {
      action: 'save_experiment';
      n_fft: FftSize;
      window_type: WindowType;
      sampling_rate_hz: number;
      latensi_fitur_ms: number;
      latensi_inferensi_ms: number;
      akurasi_persen: number;
      macro_f1_persen: number;
      catatan: string;
    }
  | {
      action: 'bulk_sync_experiments';
      items: Array<Omit<EksperimenFft, 'id_eksperimen'>>;
    }
  | {
      action: 'delete_test_log';
      id_uji: string;
    };

/**
 * POST using Content-Type: text/plain;charset=utf-8 to avoid CORS preflight
 * as required by Google Apps Script Web App endpoints.
 */
export async function postSheetsAction(
  apiUrl: string,
  payload: SheetsPostPayload
): Promise<SheetsDataResponse> {
  const response = await fetch(apiUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Gagal mengirim data ke Google Sheets (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as SheetsDataResponse;
  if (data.status && data.status !== 'success') {
    throw new Error(data.message || 'Apps Script menolak permintaan POST.');
  }
  return data;
}
