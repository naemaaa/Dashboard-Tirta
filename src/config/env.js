/**
 * ============================================================================
 * CONFIG — Environment & App Constants (Single Source of Truth)
 * Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta
 *
 * Semua nilai konfigurasi dibaca dari .env (via import.meta.env di Vite).
 * JANGAN hardcode URL sensitif, API key, atau PIN langsung di komponen/service.
 * ============================================================================
 */

// ─────────────────────────────────────────────────────────────────────────────
// DATABASE URLS (OneDrive Excel Sources)
// Diset di .env — tidak di-push ke GitHub
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Database 1: Arus Komoditas Master (Tab 1–6)
 * Set via VITE_ONEDRIVE_MASTER_URL di .env
 */
const _env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};

export const ONEDRIVE_MASTER_URL = _env.VITE_ONEDRIVE_MASTER_URL || '';

/**
 * Database 2A: Early Warning System (EWS) Alert — Tab 7 Sub-Tab 1, standalone
 * Set via VITE_ONEDRIVE_EWS_URL di .env
 */
export const ONEDRIVE_EWS_URL =
  _env.VITE_ONEDRIVE_EWS_URL ||
  'https://1drv.ms/x/c/91bfd97920eb749f/IQAMDh9u-137Q7cGzN_Lr-Y6AQXyHpEbl1qAq2ow_4yne_k?e=M3kKsn';

/**
 * Database 2B: Hubungan Harga PIHPS & Arus Perdagangan — Tab 7 Sub-Tab 2
 * File: Dashboard Hubungan Harga dan Arus Perdagangan.xlsx
 */
export const ONEDRIVE_HARGA_ARUS_URL =
  _env.VITE_ONEDRIVE_HARGA_ARUS_URL ||
  'https://1drv.ms/x/c/91bfd97920eb749f/IQCyJrPPrgQnSoxn3iqtZcvYAZu6P0BlyGGmzpyx5rjIlu4?e=QRx7I9';

// ─────────────────────────────────────────────────────────────────────────────
// SECURITY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * SHA-256 hash dari PIN admin untuk akses data responden.
 * Set via VITE_ADMIN_PIN_HASH di .env.
 * Generate di: https://emn178.github.io/online-tools/sha256.html
 * Default fallback: hash dari 'tpid2026'
 */
export const ADMIN_PIN_HASH =
  _env.VITE_ADMIN_PIN_HASH ||
  'f78ef352232bc815cea522871da3028cb80a3fb968a505b92fce01ff6837dd5b';

// ─────────────────────────────────────────────────────────────────────────────
// APP METADATA
// ─────────────────────────────────────────────────────────────────────────────
export const APP_NAME    = _env.VITE_APP_NAME    || 'Dashboard Komoditas DIY';
export const APP_VERSION = _env.VITE_APP_VERSION || '1.0.0';

// ─────────────────────────────────────────────────────────────────────────────
// RUNTIME CONSTANTS (tidak sensitif — boleh di-commit)
// ─────────────────────────────────────────────────────────────────────────────
export const CACHE_KEY          = 'dashboard_komoditas_diy_data_v12';
export const EWS_ALPS_CACHE_KEY = 'dashboard_komoditas_diy_ews_alps_v2';
export const EWS_CACHE_KEY      = 'dashboard_komoditas_diy_ews_v3';
export const FETCH_TIMEOUT_MS   = 90000;       // 90 detik timeout fetch untuk kompilasi live OneDrive
export const UNLOCK_SESSION_MS  = 30 * 60 * 1000; // 30 menit session respondent
// M06: Ambang minggu dianggap "Data belum lengkap" jika jumlah pelapor < 80% median 8 minggu sebelumnya.
// Usulan — perlu konfirmasi pemilik data.
export const INCOMPLETE_WEEK_RATIO = 0.8;

// ─────────────────────────────────────────────────────────────────────────────
// VERCEL SERVERLESS API ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────
export const API_SYNC_ONEDRIVE  = '/api/sync-onedrive';
export const API_AI_ADVISOR     = '/api/ai-advisor';
