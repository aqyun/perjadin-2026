// =====================================================================
// AUTOSAVE DRAFT & ACCIDENTAL REFRESH / UNLOAD PROTECTION
// =====================================================================
const PERJADIN_DRAFT_KEY = 'perdinku_active_draft_v1';
let autoSaveTimer = null;
window._isResetting = false;

function isPerjadinDraftDirty() {
  const noST = (document.getElementById('noSTNum')?.value || document.getElementById('noST')?.value || '').trim();
  const agenda = (document.getElementById('agenda')?.value || '').trim();
  const prov = (document.getElementById('provinsiTujuan')?.value || '').trim();
  const kota = (document.getElementById('kotaTujuan')?.value || '').trim();
  const tglST = (document.getElementById('tglST')?.value || '').trim();
  const empCount = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? selectedEmpIds.size : 0;
  const destCount = (typeof empTripDestinations !== 'undefined' && empTripDestinations) ? empTripDestinations.size : 0;
  return Boolean(noST || agenda || (prov && prov !== '-') || kota || empCount > 0 || destCount > 0);
}

function updateAutosaveIndicator(state) {
  const badge = document.getElementById('autosaveStatus');
  if (!badge) return;
  const textEl = badge.querySelector('.autosave-text');
  badge.classList.remove('is-saving', 'is-saved', 'is-clean');

  if (state === 'saving') {
    badge.classList.add('is-saving');
    if (textEl) textEl.textContent = 'Menyimpan...';
    badge.title = 'Sedang menyimpan perubahan draft ke browser...';
  } else if (state === 'saved') {
    badge.classList.add('is-saved');
    if (textEl) textEl.textContent = 'Draft Tersimpan';
    badge.title = 'Draft tersimpan otomatis di browser lokal Anda (aman dari refresh).';
  } else {
    badge.classList.add('is-clean');
    if (textEl) textEl.textContent = 'Draft Otomatis Aktif';
    badge.title = 'Penyimpanan otomatis aktif. Form siap digunakan.';
  }
}

function collectPerjadinDraftData() {
  const fields = {};
  const fieldIds = [
    'noST', 'noSTNum', 'noSTSuffix', 'noSTCustomPart',
    'tglST', 'tglSPD', 'tglBerangkat', 'tglKembali', 'lamaTugas',
    'provinsiTujuan', 'kotaTujuan', 'agenda', 'kodeKegiatan', 'kodeSubKegiatan', 'mak', 'cfg_kegiatan',
    'cbUH', 'cbHotel', 'cbDPR', 'cbTiket',
    'persenUH', 'jenisKegiatan', 'cbKonsumsi',
    'jmlMakanRapat', 'jmlSnackRapat', 'tarifMakan', 'tarifSnack', 'cbTarifMakanManual',
    'cbMultiProvinsi', 'provinsiTujuan1', 'provinsiTujuan2', 'kotaTujuan1', 'kotaTujuan2',
    'hariProvinsi1', 'hariProvinsi2', 'cbKonsumsiBiasa', 'manualMakanMode', 'metodePembayaran', 'alatAngkut',
    'lk_tanggalMasuk', 'lk_pelaksana', 'lk_nomorSPM', 'lk_nomorSPD', 'lk_jenisPerjalanan', 'lk_metodePembayaran', 'rk_metodePembayaran'
  ];

  if (typeof EXCEL_SETTING_FIELDS !== 'undefined') {
    EXCEL_SETTING_FIELDS.forEach(([, id]) => {
      if (id && !fieldIds.includes(id)) fieldIds.push(id);
    });
  }

  fieldIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.type === 'checkbox') {
      fields[id] = el.checked;
    } else {
      fields[id] = el.value;
    }
  });

  const empIds = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? [...selectedEmpIds] : [];
  const segments = [];
  if (typeof empTripSegments !== 'undefined' && empTripSegments) {
    empTripSegments.forEach((segs, id) => {
      segments.push([id, segs]);
    });
  }
  const destinations = [];
  if (typeof empTripDestinations !== 'undefined' && empTripDestinations) {
    empTripDestinations.forEach((legs, id) => {
      if (Array.isArray(legs) && legs.length > 0) {
        destinations.push([id, legs.map(l => ({ provId: l.provId || '', kota: l.kota || '', days: l.days || 1 }))]);
      }
    });
  }
  const spdMap = (typeof spdPerEmployee !== 'undefined' && spdPerEmployee) ? { ...spdPerEmployee } : {};
  const costCfg = (typeof employeeCostConfig !== 'undefined' && employeeCostConfig) ? employeeCostConfig : {};
  const transports = (typeof employeeTransports !== 'undefined' && employeeTransports) ? employeeTransports : {};
  const empAlatAngkut = (typeof empTripAlatAngkut !== 'undefined' && empTripAlatAngkut)
    ? [...empTripAlatAngkut.entries()]
    : [];

  const hotels = [];
  document.querySelectorAll('#hotelList .hotel-row').forEach(row => {
    hotels.push({
      name: row.querySelector('.hotel-name')?.value || '',
      nights: Number(row.querySelector('.hotel-nights')?.value) || 0,
      price: row.querySelector('.hotel-price')?.value || '',
      guestIds: [...row.querySelectorAll('.hotel-guest-check:checked')].map(cb => Number(cb.dataset.employeeId))
    });
  });

  const customCosts = [];
  document.querySelectorAll('.custom-cost-row').forEach(row => {
    let amounts = {};
    try { amounts = JSON.parse(row.dataset.amounts || '{}'); } catch(e) {}
    customCosts.push({
      name: row.querySelector('.custom-cost-name')?.value || '',
      kind: row.querySelector('.custom-kind-btn.active')?.dataset.kind || 'other',
      pickup: row.querySelector('.custom-cost-pickup')?.value || '',
      dropoff: row.querySelector('.custom-cost-dropoff')?.value || '',
      amounts
    });
  });

  const manualMeals = [];
  const mealTbody = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
  if (mealTbody) {
    const rows = mealTbody.querySelectorAll ? mealTbody.querySelectorAll('.manual-meal-row') : mealTbody.children;
    rows.forEach(row => {
      const day = row.querySelector('.manual-meal-day')?.value || '';
      const session = row.querySelector('.manual-meal-session')?.value || '';
      const price = row.querySelector('.manual-meal-price')?.value || '';
      if (day || session || price) {
        manualMeals.push({ day, session, price });
      }
    });
  }

  const bbmData = typeof collectBbmFormData === 'function' ? collectBbmFormData() : null;
  const hasBbmNominal = typeof window.hasBbmNominal === 'function'
    ? window.hasBbmNominal(bbmData)
    : Number(bbmData?.nilaiTotal) > 0;

  const globalDestinations = typeof getExtraGlobalMultiDestLegs === 'function'
    ? getExtraGlobalMultiDestLegs()
    : [];

  return {
    version: 1,
    savedAt: Date.now(),
    fields,
    empIds,
    segments,
    destinations,
    globalDestinations,
    spdMap,
    costCfg,
    transports,
    empAlatAngkut,
    hotels,
    customCosts,
    manualMeals,
    bbmData: hasBbmNominal ? bbmData : null
  };
}

function restorePerjadinDraftData(data) {
  if (!data || !data.fields) return false;
  window._suppressUnsavedTracking = true;
  try {

  Object.keys(data.fields).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const val = data.fields[id];
    if (el.type === 'checkbox') {
      el.checked = !!val;
    } else {
      el.value = val ?? '';
    }
  });

  if (data.fields.noST) {
    if (typeof syncInputsFromFullNoST === 'function') {
      syncInputsFromFullNoST(data.fields.noST);
    }
  } else {
    const numEl = document.getElementById('noSTNum');
    if (numEl && data.fields.noSTNum !== undefined) numEl.value = data.fields.noSTNum;
    const sfxEl = document.getElementById('noSTSuffix');
    if (sfxEl && data.fields.noSTSuffix) sfxEl.value = data.fields.noSTSuffix;
    const customEl = document.getElementById('noSTCustomPart');
    if (customEl && data.fields.noSTCustomPart !== undefined) customEl.value = data.fields.noSTCustomPart;
    if (typeof onStSuffixSelectChange === 'function') onStSuffixSelectChange(false);
    else if (typeof syncNoSTFromInputs === 'function') syncNoSTFromInputs();
  }

  if (data.fields.provinsiTujuan && typeof changeProvince === 'function') {
    changeProvince();
  }

  if (typeof selectedEmpIds !== 'undefined' && Array.isArray(data.empIds)) {
    selectedEmpIds.clear();
    data.empIds.forEach(id => selectedEmpIds.add(Number(id)));
  }

  if (typeof empTripSegments !== 'undefined' && Array.isArray(data.segments)) {
    empTripSegments.clear();
    data.segments.forEach(([id, segs]) => {
      empTripSegments.set(Number(id), segs);
    });
  }
  if (typeof empTripDestinations !== 'undefined') {
    empTripDestinations.clear();
    if (Array.isArray(data.destinations)) {
      data.destinations.forEach(([id, legs]) => {
        if (Array.isArray(legs) && legs.length > 0) {
          empTripDestinations.set(Number(id), legs.map(l => ({ provId: l.provId || '', kota: l.kota || '', days: l.days || 1 })));
        }
      });
    }
  }

  if (typeof spdPerEmployee !== 'undefined' && data.spdMap) {
    spdPerEmployee = { ...data.spdMap };
  }

  if (typeof employeeCostConfig !== 'undefined' && data.costCfg) {
    employeeCostConfig = { ...data.costCfg };
  }
  if (typeof employeeTransports !== 'undefined' && data.transports) {
    employeeTransports = { ...data.transports };
  }
  if (typeof empTripAlatAngkut !== 'undefined' && empTripAlatAngkut) {
    empTripAlatAngkut.clear();
    if (Array.isArray(data.empAlatAngkut)) {
      data.empAlatAngkut.forEach(([id, val]) => {
        const norm = typeof normalizeAlatAngkutText === 'function' ? normalizeAlatAngkutText(val) : String(val || '').trim();
        if (norm) empTripAlatAngkut.set(Number(id), norm);
      });
    }
  }

  if (typeof renderEmployeeList === 'function') renderEmployeeList();
  if (typeof renderSelectedTags === 'function') renderSelectedTags();
  if (typeof renderTripDates === 'function') renderTripDates();

  const hotelList = document.getElementById('hotelList');
  if (hotelList) {
    hotelList.innerHTML = '';
    if (Array.isArray(data.hotels) && data.hotels.length > 0) {
      data.hotels.forEach(h => {
        if (typeof addHotelRow === 'function') {
          addHotelRow(h.nights || 1);
          const row = hotelList.lastElementChild;
          if (row) {
            const nameEl = row.querySelector('.hotel-name');
            if (nameEl) nameEl.value = h.name || '';
            const priceEl = row.querySelector('.hotel-price');
            if (priceEl) priceEl.value = h.price || '';
            const nightsEl = row.querySelector('.hotel-nights');
            if (nightsEl && h.nights) nightsEl.value = h.nights;
            if (Array.isArray(h.guestIds)) {
              row.querySelectorAll('.hotel-guest-check').forEach(cb => {
                cb.checked = h.guestIds.includes(Number(cb.dataset.employeeId));
              });
            }
            if (typeof updateHotelSummary === 'function') updateHotelSummary(row);
          }
        }
      });
    }
  }

  const customCostList = document.getElementById('customCostList');
  if (customCostList) {
    customCostList.innerHTML = '';
    if (Array.isArray(data.customCosts) && data.customCosts.length > 0) {
      data.customCosts.forEach(c => {
        if (typeof addCustomCost === 'function') {
          addCustomCost();
          const row = customCostList.lastElementChild;
          if (row) {
            row.dataset.kindAuto = '0';
            const nameEl = row.querySelector('.custom-cost-name');
            if (nameEl) nameEl.value = c.name || '';
            if (typeof applyCustomCostKind === 'function') applyCustomCostKind(row, c.kind || 'other');
            const pickEl = row.querySelector('.custom-cost-pickup');
            if (pickEl) pickEl.value = c.pickup || '';
            const dropEl = row.querySelector('.custom-cost-dropoff');
            if (dropEl) dropEl.value = c.dropoff || '';
            row.dataset.amounts = JSON.stringify(c.amounts || {});
            if (typeof renderCustomCostAssignments === 'function') renderCustomCostAssignments(row);
          }
        }
      });
    }
  }

  if (Array.isArray(data.manualMeals) && data.manualMeals.length > 0 && typeof addManualMealRow === 'function') {
    const list = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
    if (list) {
      list.innerHTML = '';
      data.manualMeals.forEach(m => {
        addManualMealRow(m.day, m.session, m.price);
      });
    }
  }

  if (typeof setGlobalMultiDestLegs === 'function') {
    setGlobalMultiDestLegs(Array.isArray(data.globalDestinations) ? data.globalDestinations : [], true);
  }
  if (typeof toggleMultiProvinsi === 'function') toggleMultiProvinsi();
  if (typeof toggleUHFields === 'function') toggleUHFields();
  if (typeof toggleHotelFields === 'function') toggleHotelFields();
  if (typeof toggleKonsumsiFields === 'function') toggleKonsumsiFields();
  if (typeof toggleTarifMakanManual === 'function') toggleTarifMakanManual();
  if (typeof hitungLama === 'function') hitungLama();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof updateAllSpdSuffixLabels === 'function') updateAllSpdSuffixLabels();
  if (typeof syncAlatAngkutUI === 'function') syncAlatAngkutUI();
  if (typeof renderRincianTransportEditor === 'function') renderRincianTransportEditor();
  if (typeof refreshHotelSummaries === 'function') refreshHotelSummaries();

  if (data.bbmData && typeof loadBbmRecordIntoForm === 'function') {
    try {
      loadBbmRecordIntoForm(data.bbmData);
    } catch (e) {
      console.warn('Gagal memuat bbmData bundle ke form BBM:', e);
    }
  }

  } finally {
    window._suppressUnsavedTracking = false;
  }
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(false);
  return true;
}

const PERJADIN_EDIT_TABS = new Set([
  'input', 'rincian', 'dpr', 'sppd-perorangan', 'kuitansi-perorangan',
  'lembar-kendali', 'nominatif', 'rekap-rincian', 'rekap-kuitansi', 'rekap-spt'
]);
window._unsavedState = { perjadin: false, bbm: false, dismissed: false };
window._suppressUnsavedTracking = false;

function syncFloatingSaveDock() {
  const dock = document.getElementById('floatingSaveDock');
  if (!dock) return;
  const activeTab = document.querySelector('.tab-content.active')?.id?.replace(/^tab-/, '') || '';
  const isLocked = document.body.classList.contains('auth-locked') || document.body.classList.contains('role-viewer');

  let show = false;
  let msg = 'Perubahan belum disimpan';
  let btnText = 'Simpan Data';

  if (!isLocked && activeTab) {
    if (activeTab === 'bbm' && window._unsavedState.bbm) {
      show = true;
      msg = 'Perubahan Berkas BBM belum disimpan';
      btnText = 'Simpan BBM';
    } else if (PERJADIN_EDIT_TABS.has(activeTab) && window._unsavedState.perjadin) {
      show = true;
      msg = 'Perubahan data belum disimpan';
      btnText = 'Simpan Data';
    }
  }

  const msgEl = document.getElementById('floatingSaveMsg');
  const btnEl = document.getElementById('floatingSaveBtnText');
  if (msgEl) msgEl.textContent = msg;
  if (btnEl) btnEl.textContent = btnText;
  dock.classList.toggle('is-visible', show);
}

function markPerjadinUnsaved(isDirty = true) {
  if (window._suppressUnsavedTracking || window._isResetting) return;
  window._unsavedState.perjadin = !!isDirty;
  syncFloatingSaveDock();
}

function markBbmUnsaved(isDirty = true) {
  if (window._suppressUnsavedTracking) return;
  window._unsavedState.bbm = !!isDirty;
  syncFloatingSaveDock();
}

function triggerFloatingSave() {
  const activeTab = document.querySelector('.tab-content.active')?.id?.replace(/^tab-/, '') || '';
  if (activeTab === 'bbm') {
    if (typeof saveCurrentBbmRecord === 'function') saveCurrentBbmRecord();
    return;
  }
  if (typeof selectSaveMode === 'function') {
    selectSaveMode('web');
  } else if (typeof saveCurrentTripToHistory === 'function') {
    saveCurrentTripToHistory(true);
  }
}

function scheduleAutoSaveDraft() {
  // Tidak otomatis insert/push ke database riwayat saat sedang mengetik untuk mencegah duplikasi data
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  updateAutosaveIndicator('clean');
  if (!window._suppressUnsavedTracking && !window._isResetting && isPerjadinDraftDirty()) {
    markPerjadinUnsaved(true);
  }
}

function resetPerjadinForm(isSilent = false) {
  window._isResetting = true;
  try {
    localStorage.removeItem(PERJADIN_DRAFT_KEY);
  } catch (e) {}
  window._activeEditingTrip = null;
  if (typeof updateRevisionBanner === 'function') updateRevisionBanner(null);

  if (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) {
    selectedEmpIds.clear();
  }
  if (typeof empTripSegments !== 'undefined' && empTripSegments) {
    empTripSegments.clear();
  }
  if (typeof empTripDestinations !== 'undefined' && empTripDestinations) {
    empTripDestinations.clear();
  }
  if (typeof empTripAlatAngkut !== 'undefined' && empTripAlatAngkut) {
    empTripAlatAngkut.clear();
  }
  if (typeof spdPerEmployee !== 'undefined') {
    spdPerEmployee = {};
  }
  if (typeof employeeCostConfig !== 'undefined') {
    employeeCostConfig = {};
  }
  if (typeof employeeTransports !== 'undefined') {
    employeeTransports = {};
  }

  const noSTNum = document.getElementById('noSTNum');
  if (noSTNum) noSTNum.value = '';
  const noST = document.getElementById('noST');
  if (noST) noST.value = '';
  const noSTCustomPart = document.getElementById('noSTCustomPart');
  if (noSTCustomPart) noSTCustomPart.value = '';
  const noSTSuffix = document.getElementById('noSTSuffix');
  if (noSTSuffix && noSTSuffix.options.length) noSTSuffix.selectedIndex = 0;
  if (typeof toggleStCustomSuffixUI === 'function') toggleStCustomSuffixUI(false);

  const agenda = document.getElementById('agenda');
  if (agenda) agenda.value = '';
  const mak = document.getElementById('mak');
  if (mak) mak.value = '';
  const cfgKegiatan = document.getElementById('cfg_kegiatan');
  if (cfgKegiatan) cfgKegiatan.value = cfgKegiatan.defaultValue || 'Penyelenggaraan Kegiatan Protokoler Kementerian';

  const prov = document.getElementById('provinsiTujuan');
  if (prov) prov.value = '';
  const kota = document.getElementById('kotaTujuan');
  if (kota) kota.value = '';

  const today = new Date().toISOString().split('T')[0];
  ['tglST', 'tglSPD', 'tglBerangkat', 'tglKembali'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });

  const lamaTugas = document.getElementById('lamaTugas');
  if (lamaTugas) lamaTugas.value = '1 Hari';

  const cbMulti = document.getElementById('cbMultiProvinsi');
  if (cbMulti) cbMulti.checked = false;
  const sec = document.getElementById('multiProvSection');
  if (sec) sec.style.display = 'none';
  const mainProvGroup = document.getElementById('mainProvinsiGroup');
  if (mainProvGroup) mainProvGroup.style.display = '';
  const mainKotaGroup = document.getElementById('mainKotaGroup') || document.querySelector('[data-field="kotaTujuan"]');
  if (mainKotaGroup) mainKotaGroup.style.display = '';
  ['provinsiTujuan1', 'provinsiTujuan2', 'kotaTujuan1', 'kotaTujuan2'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['hariProvinsi1', 'hariProvinsi2'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 1;
  });
  if (typeof setGlobalMultiDestLegs === 'function') {
    setGlobalMultiDestLegs([], true);
  }

  const cbUH = document.getElementById('cbUH'); if (cbUH) cbUH.checked = true;
  const cbHotel = document.getElementById('cbHotel'); if (cbHotel) cbHotel.checked = false;
  const uhPersentase = document.getElementById('uhPersentase'); if (uhPersentase) uhPersentase.value = '1';
  const cbDPR = document.getElementById('cbDPR'); if (cbDPR) cbDPR.checked = true;
  const cbTiket = document.getElementById('cbTiket'); if (cbTiket) cbTiket.checked = false;
  const alatAngkut = document.getElementById('alatAngkut'); if (alatAngkut) alatAngkut.value = '';
  const cbKonsumsi = document.getElementById('cbKonsumsi'); if (cbKonsumsi) cbKonsumsi.checked = false;
  const cbKonsumsiBiasa = document.getElementById('cbKonsumsiBiasa'); if (cbKonsumsiBiasa) cbKonsumsiBiasa.checked = false;
  const persenUH = document.getElementById('persenUH'); if (persenUH) persenUH.value = '100%';
  const jenisKegiatan = document.getElementById('jenisKegiatan'); if (jenisKegiatan) jenisKegiatan.value = 'biasa';
  const jmlMakan = document.getElementById('jmlMakanRapat'); if (jmlMakan) jmlMakan.value = 0;
  const jmlSnack = document.getElementById('jmlSnackRapat'); if (jmlSnack) jmlSnack.value = 0;

  const hotelList = document.getElementById('hotelList');
  if (hotelList) hotelList.innerHTML = '';
  const customCostList = document.getElementById('customCostList');
  if (customCostList) customCostList.innerHTML = '';
  const mealTbody = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
  if (mealTbody) mealTbody.innerHTML = '';

  document.querySelectorAll('.field-error-msg.is-visible').forEach(m => m.classList.remove('is-visible'));
  document.querySelectorAll('.field-control.has-error').forEach(c => c.classList.remove('has-error'));
  document.querySelectorAll('.is-filled').forEach(el => el.classList.remove('is-filled'));
  const selBox = document.getElementById('selectedBox');
  if (selBox) selBox.classList.remove('has-error');
  if (typeof hideValidationToast === 'function') hideValidationToast();

  if (typeof hitungLama === 'function') hitungLama();
  if (typeof renderEmployeeList === 'function') renderEmployeeList();
  if (typeof renderSelectedTags === 'function') renderSelectedTags();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof changeProvince === 'function') changeProvince();
  if (typeof toggleUHFields === 'function') toggleUHFields();
  if (typeof toggleHotelFields === 'function') toggleHotelFields();
  if (typeof syncAlatAngkutUI === 'function') syncAlatAngkutUI();
  if (typeof renderTripHistory === 'function') renderTripHistory();

  if (typeof showTab === 'function') showTab('input');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  window._isResetting = false;
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(false);

  if (!isSilent && typeof showRefreshToast === 'function') {
    showRefreshToast(
      'Formulir Dikosongkan',
      'Data sebelumnya tersimpan di tab Riwayat. Formulir kini siap untuk input perjalanan baru.'
    );
  }
}

async function confirmResetPerjadinDraft() {
  const dirty = typeof isPerjadinDraftDirty === 'function' ? isPerjadinDraftDirty() : false;
  const msg = dirty
    ? 'Apakah Anda yakin ingin mengosongkan formulir?\n\nSemua isian formulir saat ini akan dikosongkan untuk memulai perjalanan baru. Data yang pernah disimpan tetap aman di tab Riwayat.'
    : 'Kosongkan formulir dan mulai perjalanan baru?';

  if (!(await uiConfirm({ title: 'Kosongkan formulir?', message: msg, confirmText: 'Ya, kosongkan', danger: true }))) return;

  resetPerjadinForm(false);

  // Langsung bawa ke halaman Input yang sudah kosong, mulai dari langkah 1
  if (typeof showTab === 'function') showTab('input');
  if (typeof window.wizardInputGo === 'function') window.wizardInputGo(1);
  window.scrollTo(0, 0);
}

function initAutoSaveAndProtection() {
  // Setiap kali halaman baru dibuka / di-refresh / web dibuka ulang: auto-clear draft formulir lama
  // Data perjalanan yang sudah disimpan tetap aman di database & tab Riwayat Perjalanan untuk dipulihkan kapan saja.
  window._activeEditingTrip = null;
  try {
    localStorage.removeItem(PERJADIN_DRAFT_KEY);
  } catch (e) {}

  const clearDraftOnLeave = () => {
    try {
      localStorage.removeItem(PERJADIN_DRAFT_KEY);
    } catch (e) {}
  };

  window.addEventListener('pagehide', clearDraftOnLeave);

  if (!window._floatingSaveDelegated) {
    window._floatingSaveDelegated = true;
    const onFormInteraction = (e) => {
      if (window._suppressUnsavedTracking || window._isResetting) return;
      const tab = e.target?.closest?.('.tab-content');
      if (!tab || !tab.id) return;
      const tabName = tab.id.replace(/^tab-/, '');
      if (tabName === 'bbm') {
        markBbmUnsaved(true);
      } else if (PERJADIN_EDIT_TABS.has(tabName)) {
        markPerjadinUnsaved(true);
      }
    };
    const isNonEditAction = (btn) => {
      if (!btn) return true;
      if (btn.closest('.action-card, .bbm-sub-nav, .bbm-doc-sub-nav, .rincian-emp-tabs')) return true;
      const oc = btn.getAttribute('onclick') || '';
      return /showTab|print|Modal|Excel|Zip|saveCurrent|sync|open|close|reset/i.test(oc);
    };
    const onFormClick = (e) => {
      if (window._suppressUnsavedTracking || window._isResetting) return;
      const btn = e.target?.closest?.('button');
      if (!btn || isNonEditAction(btn)) return;
      const tab = btn.closest('.tab-content');
      if (!tab || !tab.id) return;
      const tabName = tab.id.replace(/^tab-/, '');
      if (tabName === 'bbm') markBbmUnsaved(true);
      else if (PERJADIN_EDIT_TABS.has(tabName)) markPerjadinUnsaved(true);
    };
    document.addEventListener('input', onFormInteraction, true);
    document.addEventListener('change', onFormInteraction, true);
    document.addEventListener('click', onFormClick, true);
  }

  if (typeof updateRevisionBanner === 'function') {
    updateRevisionBanner(null);
  }
  updateAutosaveIndicator('clean');
  markPerjadinUnsaved(false);
}

window.isPerjadinDraftDirty = isPerjadinDraftDirty;
window.collectPerjadinDraftData = collectPerjadinDraftData;
window.restorePerjadinDraftData = restorePerjadinDraftData;
window.scheduleAutoSaveDraft = scheduleAutoSaveDraft;
window.confirmResetPerjadinDraft = confirmResetPerjadinDraft;
window.updateAutosaveIndicator = updateAutosaveIndicator;
window.initAutoSaveAndProtection = initAutoSaveAndProtection;
window.syncFloatingSaveDock = syncFloatingSaveDock;
window.markPerjadinUnsaved = markPerjadinUnsaved;
window.markBbmUnsaved = markBbmUnsaved;
window.triggerFloatingSave = triggerFloatingSave;

