// =====================================================================
// PERDINKU 2026 - SUPABASE DATABASE & AUTHENTICATION INTEGRATION
// =====================================================================

// Backend PocketBase tetap memakai domain produksi, termasuk saat aplikasi dibuka
// melalui alamat lokal cadangan.
// Lapisan js/01-shim/01-pocketbase-shim.js meniru antarmuka supabase-js di atas PocketBase.
const IS_LOCAL_OR_PREVIEW_HOST = (typeof window !== 'undefined') && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.endsWith('.run.app')
);
const DEFAULT_SUPABASE_URL = (typeof window !== 'undefined' && (window.location.hostname.includes('thearchiver.my.id') || IS_LOCAL_OR_PREVIEW_HOST))
  ? window.location.origin
  : 'https://perdinku.thearchiver.my.id';
const DEFAULT_SUPABASE_ANON_KEY = 'pocketbase';
const DEFAULT_SUPABASE_PUB_KEY = '';
const STORAGE_KEY_SB_URL = 'perdinku_sb_url';
const STORAGE_KEY_SB_ANON = 'perdinku_sb_anon_key';

let sbClient = null;
let currentAuthUser = null; // { id, email, nama, role: 'admin' | 'viewer' }

function setCurrentAuthUser(user) {
  currentAuthUser = user;
  window.currentAuthUser = user;
  window.dispatchEvent(new Event('perdinku:auth-user-changed'));
}

function getCurrentAuthUser() {
  return currentAuthUser;
}

// Ambil konfigurasi URL PocketBase produksi.
function getSupabaseConfig() {
  try {
    localStorage.removeItem(STORAGE_KEY_SB_URL);
    localStorage.removeItem(STORAGE_KEY_SB_ANON);
  } catch (e) {}
  return {
    url: DEFAULT_SUPABASE_URL,
    anonKey: DEFAULT_SUPABASE_ANON_KEY
  };
}

// Inisialisasi Supabase Client
function getSupabaseClient() {
  if (sbClient) return sbClient;
  const cfg = getSupabaseConfig();
  if (!window.supabase || !cfg.url || !cfg.anonKey) return null;
  try {
    sbClient = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return sbClient;
  } catch (err) {
    console.error('Inisialisasi Supabase gagal:', err);
    return null;
  }
}

