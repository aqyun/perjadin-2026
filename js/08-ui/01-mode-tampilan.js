// =====================================================================
// ANTARMUKA & INTERAKSI PENGGUNA (PerdinKu)
// Tema (Dark/Light), Navigasi Tab, Sidebar, Popup Selamat Datang,
// Pilihan Pegawai, dan Inisialisasi Aplikasi
// =====================================================================

// =====================================================================
// MODE TAMPILAN (terang / gelap / otomatis)
// =====================================================================
const THEME_STORAGE_KEY = 'perjadin-theme';
const themeMedia = window.matchMedia('(prefers-color-scheme: dark)');

function getThemeMode() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  return ['light', 'dark', 'auto'].includes(saved) ? saved : 'auto';
}

function applyThemeMode(mode) {
  const dark = mode === 'dark' || (mode === 'auto' && themeMedia.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function markThemeButtons(mode) {
  document.querySelectorAll('.theme-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.themeMode === mode);
  });
}

function setThemeMode(mode) {
  localStorage.setItem(THEME_STORAGE_KEY, mode);
  applyThemeMode(mode);
  markThemeButtons(mode);
}

function initTheme() {
  const mode = getThemeMode();
  applyThemeMode(mode);
  markThemeButtons(mode);
  const onChange = () => { if (getThemeMode() === 'auto') applyThemeMode('auto'); };
  if (themeMedia.addEventListener) themeMedia.addEventListener('change', onChange);
  else themeMedia.addListener(onChange);
}

initTheme();


// =====================================================================
// LIPAT / BUKA PANEL "TAMPILAN" DI BAWAH SIDEBAR
// Status awal diterapkan oleh skrip kecil di index.html agar tidak berkedip.
// =====================================================================
const SIDEBAR_FOOT_STORAGE_KEY = 'perdinku-sidebar-foot';

function toggleSidebarFoot(forceCollapsed) {
  const foot = document.getElementById('sidebarFoot');
  const btn = document.getElementById('sidebarFootToggle');
  if (!foot) return;
  const collapsed = typeof forceCollapsed === 'boolean'
    ? forceCollapsed
    : !foot.classList.contains('is-collapsed');
  foot.classList.toggle('is-collapsed', collapsed);
  if (btn) {
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btn.title = collapsed ? 'Tampilkan pengaturan tampilan' : 'Sembunyikan pengaturan tampilan';
  }
  try {
    localStorage.setItem(SIDEBAR_FOOT_STORAGE_KEY, collapsed ? 'collapsed' : 'expanded');
  } catch (e) { /* abaikan */ }
}
