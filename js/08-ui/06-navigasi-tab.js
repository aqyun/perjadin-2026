// =====================================================================
// TABS
// =====================================================================
const tabMeta = {
  input: ['Input Perjalanan', 'Formulir'],
  bbm: ['Reimburse BBM Kendaraan Dinas', 'Pengadaan Barang & Jasa (MAK 523121)'],
  dashboard: ['Dashboard', 'Portal Pemantau'],
  riwayat: ['Riwayat Perjalanan Dinas', 'Arsip & Berkas'],
  kalender: ['Kalender Berkas', 'Jadwal & Arsip'],
  sbm: ['Kamus & Cek Tarif SBM 2026', 'Standar Biaya Masukan'],
  simulasi: ['Simulasi Perhitungan Perdin', 'Kalkulator Estimasi SBM 2026'],
  nominatif: ['Daftar Nominatif', 'Rekapitulasi'],
  'rekap-kuitansi': ['Rekap Kuitansi', 'Rekapitulasi'],
  'kuitansi-perorangan': ['Kuitansi Perorangan', 'Dokumen'],
  'sppd-perorangan': ['SPPD Perorangan', 'Dokumen'],
  'lembar-kendali': ['Lembar Kendali', 'Rekapitulasi'],
  'rekap-rincian': ['Rekap Rincian', 'Rekapitulasi'],
  'rekap-spt': ['Rekap Surat Tugas', 'Rekapitulasi'],
  rekap: ['Berkas Rekap', 'Rekapitulasi'],
  rincian: ['Rincian per Orang', 'Dokumen'],
  dpr: ['DPR Perorangan', 'Dokumen'],
  pengaturan: ['Pengaturan', 'Sistem']
};

const PERDIN_WORKSPACE_TABS = new Set([
  'input',
  'kuitansi-perorangan',
  'rincian',
  'dpr',
  'sppd-perorangan',
  'lembar-kendali',
  'rekap-kuitansi',
  'nominatif',
  'rekap-rincian',
  'rekap-spt'
]);

function syncSidebarDocGroupsVisibility(activeTabName) {
  const name = activeTabName || (document.querySelector('.tab-content.active')?.id || '').replace(/^tab-/, '') || 'dashboard';
  const isViewer = document.body.classList.contains('role-viewer');
  document.body.classList.toggle('perdin-workspace-active', !isViewer && PERDIN_WORKSPACE_TABS.has(name));
}

function showTab(name) {
  const canEdit = (typeof canCurrentUserEdit === 'function') ? canCurrentUserEdit() : (typeof isCurrentUserAdmin === 'function' && isCurrentUserAdmin());
  const isViewer = !canEdit && !!window.currentAuthUser;
  const viewerAllowedTabs = ['dashboard', 'riwayat', 'kalender', 'sbm', 'simulasi'];
  if (isViewer && !viewerAllowedTabs.includes(name)) {
    name = 'dashboard';
  }
  // Fitur simulasi biaya HANYA boleh diakses oleh role Viewer (Admin/Operator tidak boleh)
  if (name === 'simulasi' && !isViewer) {
    name = canEdit ? 'input' : 'dashboard';
  }
  const currentActive = document.querySelector('.tab-content.active');
  if (currentActive && currentActive.id === 'tab-' + name) {
    return;
  }
  if (!['input', 'pengaturan', 'dashboard', 'riwayat', 'kalender', 'sbm', 'simulasi', 'bbm', 'rekap'].includes(name)) {
    const val = validateTripForm();
    if (!val.valid) {
      showValidationToast(val.missing, val.dateMismatch ? 'Tanggal kembali tidak boleh sebelum tanggal berangkat!' : null);
      return;
    }
  }
  triggerTabProgress();
  showPageTransitionLoader(name, () => {
    switchTabPanel(name);
    if (name === 'dashboard') {
      if (typeof renderDashboardModule === 'function') renderDashboardModule();
      if (typeof updateDashboardExecutiveUserAndStats === 'function') updateDashboardExecutiveUserAndStats();
      if (typeof syncTripsFromCloud === 'function') syncTripsFromCloud(true);
    } else if (name === 'sbm' && typeof initViewerSbmCockpit === 'function') {
      initViewerSbmCockpit();
    } else if (name === 'simulasi' && typeof initSimulasiKalkulator === 'function') {
      initSimulasiKalkulator();
    } else if (name === 'kalender' && typeof initKalenderModule === 'function') {
      initKalenderModule();
    } else if (name === 'bbm' && typeof initBbmModule === 'function') {
      initBbmModule();
    } else if (name === 'riwayat' && typeof renderTripHistory === 'function') {
      renderTripHistory();
      if (typeof syncTripsFromCloud === 'function') syncTripsFromCloud(true);
    }
  });
}

function switchTabPanel(name) {
  const panel = document.getElementById('tab-' + name);
  if (!panel) return;
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn, .bottom-nav-btn[data-tab]').forEach(b => b.classList.remove('active'));
  panel.classList.add('active');
  document.querySelectorAll(`.tab-btn[data-tab="${name}"], .bottom-nav-btn[data-tab="${name}"]`).forEach(btn => btn.classList.add('active'));
  const meta = tabMeta[name] || ['Perjalanan Dinas', 'Menu'];
  const titleEl = document.getElementById('pageTitle');
  const eyebrowEl = document.getElementById('pageEyebrow');
  const metode = typeof getActiveMetodePembayaran === 'function'
    ? getActiveMetodePembayaran()
    : (document.getElementById('metodePembayaran')?.value || document.getElementById('lk_metodePembayaran')?.value || document.getElementById('rk_metodePembayaran')?.value || 'LS');
  const isKKP = metode === 'KKP';
  if (titleEl) {
    if (name === 'dpr' && isKKP) titleEl.textContent = 'DPR KKP Perorangan';
    else if (name === 'rekap-kuitansi' && metode !== 'LS') titleEl.textContent = `Rekap Kuitansi ${metode}`;
    else if (name === 'kuitansi-perorangan' && isKKP) titleEl.textContent = 'Kuitansi KKP Perorangan';
    else titleEl.textContent = meta[0];
  }
  if (eyebrowEl) eyebrowEl.textContent = meta[1];
  closeSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'dashboard') {
    if (typeof renderDashboardModule === 'function') renderDashboardModule();
    if (typeof updateDashboardExecutiveUserAndStats === 'function') updateDashboardExecutiveUserAndStats();
    if (typeof syncTripsFromCloud === 'function') syncTripsFromCloud(true);
  }
  if (name === 'sbm' && typeof initViewerSbmCockpit === 'function') initViewerSbmCockpit();
  if (name === 'simulasi' && typeof initSimulasiKalkulator === 'function') initSimulasiKalkulator();
  if (name === 'riwayat') {
    if (typeof renderTripHistory === 'function') renderTripHistory();
    if (typeof syncTripsFromCloud === 'function') syncTripsFromCloud(true);
  }
  if (name === 'rincian') populateRincianSelect();
  if (name === 'dpr') populateDPRSelect();
  if (name === 'nominatif') renderNominatif();
  if (name === 'rekap-kuitansi') renderRekapKuitansi();
  if (name === 'kuitansi-perorangan') populateKuitansiPeroranganSelect();
  if (name === 'sppd-perorangan') populateSPPDSelect();
  if (name === 'lembar-kendali') renderLembarKendali();
  if (name === 'rekap-rincian') renderRekapRincian();
  if (name === 'rekap-spt') renderRekapSPT();
  syncSidebarDocGroupsVisibility(name);
  if (typeof syncFloatingSaveDock === 'function') syncFloatingSaveDock();
}

function onMetodePembayaranChange(val) {
  const normalized = typeof normalizeMetodePembayaran === 'function'
    ? normalizeMetodePembayaran(val)
    : (['UM', 'UP', 'LS', 'KKP'].includes(String(val || 'LS').trim().toUpperCase()) ? String(val).trim().toUpperCase() : 'LS');
  const f1 = document.getElementById('metodePembayaran');
  const f2 = document.getElementById('lk_metodePembayaran');
  const f3 = document.getElementById('rk_metodePembayaran');
  if (f1 && f1.value !== normalized) f1.value = normalized;
  if (f2 && f2.value !== normalized) f2.value = normalized;
  if (f3 && f3.value !== normalized) f3.value = normalized;
  updateKKPBadgesAndNav();
  const activeTab = document.querySelector('.tab-content.active');
  if (activeTab) {
    const tabId = activeTab.id.replace(/^tab-/, '');
    const titleEl = document.getElementById('pageTitle');
    if (titleEl && tabId === 'rekap-kuitansi') {
      titleEl.textContent = normalized === 'LS' ? 'Rekap Kuitansi' : `Rekap Kuitansi ${normalized}`;
    }
  }
  if (typeof renderCurrentTab === 'function') {
    renderCurrentTab();
  } else if (activeTab) {
    const tabId = activeTab.id.replace(/^tab-/, '');
    if (tabId === 'lembar-kendali' && typeof renderLembarKendali === 'function') renderLembarKendali();
    if (tabId === 'rekap-kuitansi' && typeof renderRekapKuitansi === 'function') renderRekapKuitansi();
    if (tabId === 'kuitansi-perorangan' && typeof renderKuitansiPerorangan === 'function') renderKuitansiPerorangan();
    if (tabId === 'dpr' && typeof renderDPR === 'function') renderDPR();
  }
}

function updateKKPBadgesAndNav() {
  const isKKP = (document.getElementById('metodePembayaran')?.value || document.getElementById('lk_metodePembayaran')?.value || 'LS') === 'KKP';
  const dprNav = document.querySelector('.tab-btn[data-tab="dpr"] .nav-text');
  if (dprNav) {
    dprNav.textContent = isKKP ? 'DPR KKP' : 'DPR Perorangan';
  }
  const dprCard = document.querySelector('.action-card[onclick*="showTab(\'dpr\')"] .action-body strong');
  if (dprCard) {
    dprCard.textContent = isKKP ? 'DPR KKP Perorangan' : 'DPR Perorangan';
  }
  const dprCardSub = document.querySelector('.action-card[onclick*="showTab(\'dpr\')"] .action-body small');
  if (dprCardSub) {
    dprCardSub.textContent = isKKP ? 'Daftar pengeluaran riil KKP' : 'Daftar pengeluaran riil';
  }
  const titleEl = document.getElementById('dprCardTitle');
  if (titleEl) {
    titleEl.textContent = isKKP ? 'Pilih Pegawai untuk DPR KKP' : 'Pilih Pegawai untuk DPR';
  }
  const subEl = document.getElementById('dprCardSub');
  if (subEl) {
    subEl.textContent = isKKP ? 'Daftar pengeluaran riil perjalanan dinas jabatan dengan KKP per orang' : 'Daftar pengeluaran riil per orang';
  }
  const btnPrint = document.getElementById('labelPrintDPR');
  if (btnPrint) {
    btnPrint.textContent = isKKP ? 'Cetak DPR KKP' : 'Cetak DPR';
  }
  const btnPrintAll = document.getElementById('labelPrintAllDPR');
  if (btnPrintAll) {
    btnPrintAll.textContent = isKKP ? 'Cetak Semua DPR KKP' : 'Cetak Semua DPR';
  }
}

// Desktop (> 1024px): burger menyembunyikan/menampilkan sidebar agar konten
// bisa penuh layar; pilihan disimpan. Layar kecil: sidebar laci seperti biasa.
const SIDEBAR_STORAGE_KEY = 'perdinku-sidebar';
const isDesktopSidebar = () => window.innerWidth > 1024;

function syncBurgerState() {
  const btn = document.querySelector('.burger');
  if (!btn) return;
  const shown = isDesktopSidebar()
    ? !document.documentElement.classList.contains('sidebar-collapsed')
    : document.body.classList.contains('sidebar-open');
  btn.setAttribute('aria-expanded', shown ? 'true' : 'false');
  const label = shown ? 'Sembunyikan menu' : 'Tampilkan menu';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}

function toggleSidebar() {
  if (isDesktopSidebar()) {
    const collapsed = document.documentElement.classList.toggle('sidebar-collapsed');
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? 'collapsed' : 'expanded'); } catch (e) { /* abaikan */ }
  } else {
    document.body.classList.toggle('sidebar-open');
  }
  syncBurgerState();
}

window.addEventListener('resize', () => {
  let saved = null;
  try { saved = localStorage.getItem(SIDEBAR_STORAGE_KEY); } catch (e) { /* abaikan */ }
  document.documentElement.classList.toggle('sidebar-collapsed', isDesktopSidebar() && saved === 'collapsed');
  if (isDesktopSidebar()) document.body.classList.remove('sidebar-open');
  syncBurgerState();
});
syncBurgerState();

function closeSidebar() {
  document.body.classList.remove('sidebar-open');
  const btn = document.querySelector('.burger');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  syncBurgerState();
}

const ALAT_ANGKUT_ORDER = ['darat', 'laut', 'udara'];

const ALAT_ANGKUT_LABELS = {
  darat: 'Transportasi Darat',
  laut: 'Transportasi Laut',
  udara: 'Transportasi Udara'
};

function getAutoAlatAngkutLabel(empId) {
  const numId = empId !== undefined && empId !== null && empId !== '' ? Number(empId) : null;
  if (document.getElementById('cbTiket')?.checked) return ALAT_ANGKUT_LABELS.udara;

  if (numId !== null && !isNaN(numId) && typeof getEmployeeCostConfig === 'function') {
    const cfg = getEmployeeCostConfig(numId);
    const hasEmpFlight = (cfg?.tickets || []).some(t => t && Number(t.amount) > 0 && /pesawat|udara|flight/i.test(t.name || ''));
    if (hasEmpFlight) return ALAT_ANGKUT_LABELS.udara;
  }

  const customList = typeof getCustomCosts === 'function' ? getCustomCosts() : [];
  const hasCustomFlight = customList.some(c => {
    const isFlightName = /pesawat|udara/i.test(c.name || '') || (c.kind === 'tiket' && /pesawat/i.test(c.name || ''));
    if (!isFlightName) return false;
    if (numId !== null && !isNaN(numId) && c.amounts) {
      return Number(c.amounts[numId]) > 0;
    }
    return true;
  });
  return hasCustomFlight ? ALAT_ANGKUT_LABELS.udara : ALAT_ANGKUT_LABELS.darat;
}

function parseAlatAngkutModeKeys(rawVal) {
  if (Array.isArray(rawVal)) {
    const set = new Set(rawVal.map(v => String(v || '').trim().toLowerCase()).filter(k => ALAT_ANGKUT_LABELS[k]));
    return ALAT_ANGKUT_ORDER.filter(k => set.has(k));
  }
  const txt = String(rawVal || '').toLowerCase();
  if (!txt || txt.trim() === 'auto') return [];
  const found = [];
  if (/\bdarat\b/.test(txt)) found.push('darat');
  if (/\blaut\b|\bkapal\b/.test(txt)) found.push('laut');
  if (/\budara\b|\bpesawat\b/.test(txt)) found.push('udara');
  return found;
}

function parseAlatAngkutModeKey(rawVal) {
  return parseAlatAngkutModeKeys(rawVal)[0] || '';
}

function formatAlatAngkutLabels(keys) {
  const ordered = ALAT_ANGKUT_ORDER.filter(k => Array.isArray(keys) && keys.includes(k));
  const labels = ordered.map(k => ALAT_ANGKUT_LABELS[k]).filter(Boolean);
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} dan ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, dan ${labels[labels.length - 1]}`;
}

function normalizeAlatAngkutText(rawVal) {
  const raw = String(rawVal || '').trim();
  if (!raw || raw.toLowerCase() === 'auto') return '';
  const modeKeys = parseAlatAngkutModeKeys(raw);
  if (modeKeys.length > 0) return formatAlatAngkutLabels(modeKeys);
  return raw;
}

function getGlobalAlatAngkutEffective(empId) {
  const raw = (document.getElementById('alatAngkut')?.value || '').trim();
  const normalized = normalizeAlatAngkutText(raw);
  return normalized || getAutoAlatAngkutLabel(empId);
}

function getSppdAlatAngkutText(empId) {
  const numId = empId !== undefined && empId !== null && empId !== '' ? Number(empId) : null;
  if (numId !== null && !isNaN(numId) && typeof empTripAlatAngkut !== 'undefined' && empTripAlatAngkut.has(numId)) {
    const empRaw = empTripAlatAngkut.get(numId);
    const empNorm = normalizeAlatAngkutText(empRaw);
    if (empNorm) return empNorm;
  }
  return getGlobalAlatAngkutEffective(numId);
}

function syncAlatAngkutUI() {
  const hiddenEl = document.getElementById('alatAngkut');
  const barEl = document.getElementById('alatAngkutBar');
  if (!hiddenEl || !barEl) return;

  const raw = (hiddenEl.value || '').trim();
  const normalized = normalizeAlatAngkutText(raw);
  if (raw && normalized && raw !== normalized) {
    hiddenEl.value = normalized;
  }
  const activeKeys = parseAlatAngkutModeKeys(normalized);
  const isAuto = !normalized;

  barEl.querySelectorAll('.alat-angkut-pill').forEach(btn => {
    const k = btn.dataset.angkut;
    const isActive = k === 'auto' ? isAuto : activeKeys.includes(k);
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  const previewEl = document.getElementById('alatAngkutPreview');
  if (previewEl) {
    previewEl.textContent = `Default ST: ${getGlobalAlatAngkutEffective()} (bisa pilih >1 atau per pegawai di bawah)`;
  }
}

function applyAlatAngkutChange() {
  syncAlatAngkutUI();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
  if (document.getElementById('tab-sppd-perorangan')?.classList.contains('active') && typeof renderSPPDPerorangan === 'function') {
    renderSPPDPerorangan();
  }
}

function selectAlatAngkutPreset(preset) {
  const hiddenEl = document.getElementById('alatAngkut');
  if (!hiddenEl) return;
  if (preset === 'auto') {
    hiddenEl.value = '';
  } else if (ALAT_ANGKUT_LABELS[preset]) {
    const curKeys = parseAlatAngkutModeKeys(hiddenEl.value);
    const nextKeys = curKeys.includes(preset)
      ? curKeys.filter(k => k !== preset)
      : ALAT_ANGKUT_ORDER.filter(k => curKeys.includes(k) || k === preset);
    hiddenEl.value = formatAlatAngkutLabels(nextKeys);
  }
  applyAlatAngkutChange();
}

window.parseAlatAngkutModeKeys = parseAlatAngkutModeKeys;
window.formatAlatAngkutLabels = formatAlatAngkutLabels;

syncSidebarDocGroupsVisibility();

