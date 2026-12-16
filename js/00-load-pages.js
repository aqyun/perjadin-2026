(function () {
  'use strict';

  const partials = Array.from(document.querySelectorAll('[data-partial]'));
  const scripts = [
    "vendor/xlsx.full.min.js",
    "vendor/jszip.min.js",
    "vendor/html2pdf.bundle.min.js",
    "vendor/pdf-lib.min.js",
    "vendor/pocketbase.umd.js?v=0.29.0",
    "js/01-shim/01-pocketbase-shim.js?v=20261210_01",
    "js/02-supabase/01-klien-dan-konfigurasi.js?v=20261210_01",
    "js/02-supabase/02-gerbang-login.js?v=20261215_02",
    "js/02-supabase/03-proses-autentikasi.js?v=20261215_36",
    "js/02-supabase/04-sinkron-riwayat-cloud.js?v=20261216_01",
    "js/02-supabase/05-modal-auth-dan-konfigurasi.js?v=20261207_01",
    "js/02-supabase/06-kelola-pengguna.js?v=20261210_01",
    "js/03-data/01-data-pegawai.js?v=20261202_01",
    "js/03-data/02-data-sbm.js?v=20261126_13",
    "js/03-data/03-transport-sekitar-jakarta.js?v=20261126_13",
    "js/03-data/04-master-kota.js?v=20261126_13",
    "js/03-data/05-state-global.js?v=20261207_01",
    "js/03-data/06-riwayat-arsip-awal.js?v=20261126_19",
    "js/04-utils/01-format-helper.js?v=20261208_04",
    "js/05-calc/01-sbm-dan-lama-tugas.js?v=20261216_02",
    "js/05-calc/02-konfigurasi-biaya-perorangan.js?v=20261210_01",
    "js/05-calc/03-transport-lokal-dan-dpr.js?v=20261216_02",
    "js/05-calc/04-viewer-sbm-cockpit.js?v=20261216_02",
    "js/05-calc/05-kalkulator-simulasi.js?v=20261216_02",
    "js/06-documents/01-render-nominatif-dan-rekap.js?v=20261209_03",
    "js/06-documents/02-render-rincian-per-orang.js?v=20261216_03",
    "js/06-documents/03-render-dpr-per-orang.js?v=20261216_02",
    "js/06-documents/04-render-bbm.js?v=20261216_91",
    "js/07-excel/01-ekspor-impor-excel.js?v=20261214_01",
    "js/07-excel/02-ekspor-bbm-excel.js?v=20261207_02",
    "js/08-ui/01-mode-tampilan.js?v=20261126_13",
    "js/08-ui/02-init-aplikasi.js?v=20261215_01",
    "js/08-ui/03-validasi-form.js?v=20261215_02",
    "js/08-ui/04-nomor-surat-tugas.js?v=20261208_01",
    "js/08-ui/05-loader-aplikasi.js?v=20261215_01",
    "js/08-ui/06-navigasi-tab.js?v=20261215_09",
    "js/08-ui/08-modal-pmk.js?v=20261207_01",
    "js/08-ui/09-daftar-pegawai.js?v=20261208_01",
    "js/08-ui/10-autosave-draft.js?v=20261216_90",
    "js/08-ui/11-riwayat-perjalanan.js?v=20261216_01",
    "js/08-ui/12-modal-dokumen-pdf.js?v=20261208_02",
    "js/08-ui/13-reimburse-bbm-ui.js?v=20261216_01",
    "js/08-ui/14-dashboard-eksekutif.js?v=20261208_01",
    "js/08-ui/15-umpan-balik.js?v=20261215_03",
    "js/08-ui/16-gerak-dinamis.js?v=20261216_01",
    "js/08-ui/17-karakter.js?v=20261215_07",
    "js/08-ui/18-kalender-aktivitas.js?v=20261215_36"
];
  const documentReady = new Promise(resolve => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', resolve, { once: true });
    } else {
      resolve();
    }
  });

  async function loadPartial(element) {
    const path = element.dataset.partial;
    if (window.location.protocol === 'file:') {
      const template = window.PERDINKU_PAGE_TEMPLATES && window.PERDINKU_PAGE_TEMPLATES[path];
      if (typeof template !== 'string') {
        throw new Error(`Partial ${path} tidak ditemukan di bundle file://`);
      }
      element.innerHTML = template;
    } else {
      const response = await fetch(path, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Gagal memuat ${path} (HTTP ${response.status})`);
      element.innerHTML = await response.text();
    }
    element.removeAttribute('data-partial');
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Gagal memuat script ${src}`));
      document.body.appendChild(script);
    });
  }

  function showLoadError(error) {
    console.error('PerdinKu gagal memuat halaman:', error);
    const loader = document.getElementById('pageLoader');
    const message = document.getElementById('pageLoaderText');
    if (loader) {
      loader.style.display = 'flex';
      loader.classList.add('is-active');
      loader.setAttribute('aria-hidden', 'false');
    }
    if (message) {
      message.textContent = window.location.protocol === 'file:'
        ? 'Gagal memuat halaman lokal. Jalankan scripts\\build-page-templates.ps1, lalu muat ulang aplikasi.'
        : `Gagal memuat aplikasi: ${error.message}`;
    }
  }

  async function start() {
    if (window.location.protocol === 'file:') {
      await loadScript(`js/00-page-templates.js?v=${Date.now()}`);
    }
    await Promise.all(partials.map(loadPartial));
    await documentReady;
    await Promise.all(scripts.map(loadScript));
    document.dispatchEvent(new Event('perdinku:modules-ready'));
    document.dispatchEvent(new Event('DOMContentLoaded'));
  }

  start().catch(showLoadError);
})();