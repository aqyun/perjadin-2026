// =====================================================================
// SBM & PERHITUNGAN BIAYA (PerdinKu)
// Perhitungan uang harian, hotel, transportasi, DPR, dan tarif SBM
// =====================================================================

// =====================================================================
// SBM & LAMA TUGAS
// =====================================================================
function isKepulauanSeribuTarget(sbmObj, kotaTeks) {
  const kota = String(kotaTeks !== undefined ? kotaTeks : (typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '') : '')).trim();
  const isMatchKota = /seribu|pulau\s+seribu|pramuka|tidung|pari|kelapa|harapan|lancang/i.test(kota);
  if (isMatchKota) return true;
  if (sbmObj && sbmObj.isKepulauanSeribu && !kota) return true;
  return false;
}

function adjustSbmForSekitarJakarta(sbm, kotaTeks) {
  const kotaTujuan = kotaTeks !== undefined
    ? String(kotaTeks || '').trim()
    : (typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '') : '');
  const isKepSeribu = isKepulauanSeribuTarget(sbm, kotaTujuan);
  const sekitar = typeof getSbmSekitarJakarta === 'function' ? getSbmSekitarJakarta(kotaTujuan) : null;

  if (isKepSeribu) {
    const baseSbm = (sbm && sbm.provinsi === 'DKI JAKARTA') ? sbm : (typeof sbmData !== 'undefined' ? (sbmData.find(s => s.id === 13) || sbm) : sbm);
    const kepSeribuSekitar = sekitar || (typeof sbmTransportSekitarJakarta !== 'undefined' ? sbmTransportSekitarJakarta.find(item => item.id === 'kep_seribu') : null);
    if (!baseSbm) return null;
    return {
      ...baseSbm,
      isSekitarJakarta: true,
      sekitarJakarta: kepSeribuSekitar,
      isKepulauanSeribu: true,
      uh: 210000,              // Khusus Kepulauan Seribu: Uang Harian Rp 210.000
      jktPP: kepSeribuSekitar ? kepSeribuSekitar.pp : 772000,
      taxi: 0,
      dpr: kepSeribuSekitar ? kepSeribuSekitar.pp : 772000,
      dprOneWay: kepSeribuSekitar ? kepSeribuSekitar.oneWay : 386000
    };
  }

  if (sekitar) {
    const baseSbm = sbm || (typeof sbmData !== 'undefined' ? sbmData.find(s => s.id === sekitar.provId) : null);
    if (!baseSbm) return null;
    return {
      ...baseSbm,
      isSekitarJakarta: true,
      sekitarJakarta: sekitar,
      uh: baseSbm.uh,
      jktPP: sekitar.pp,       // SBM Transport Jakarta - Daerah Sekitar PP (One Way x 2)
      taxi: 0,                 // Termasuk dalam rute PP
      dpr: sekitar.pp,         // Batas SBM Transport / DPR = One Way x 2
      dprOneWay: sekitar.oneWay
    };
  }

  return sbm;
}

function getSBM() {
  if (isMultiProvActive()) {
    const id1 = parseInt(document.getElementById('provinsiTujuan1')?.value || document.getElementById('provinsiTujuan')?.value);
    const s1 = (typeof sbmData !== 'undefined' && Array.isArray(sbmData)) ? sbmData.find(s => s.id === id1) : null;
    if (s1) return adjustSbmForSekitarJakarta(s1);
  }
  const id = parseInt(document.getElementById('provinsiTujuan')?.value);
  const s = (typeof sbmData !== 'undefined' && Array.isArray(sbmData)) ? (sbmData.find(item => item.id === id) || null) : null;
  return adjustSbmForSekitarJakarta(s);
}

const PROVINSI_AKRONIM = new Set(['DKI', 'D.I.']);

function formatProvinsi(nama) {
  return String(nama || '')
    .split(/\s+/)
    .map(word => PROVINSI_AKRONIM.has(word) ? word : word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}

function getProvShortName(provName) {
  if (!provName) return '';
  const up = String(provName).toUpperCase();
  if (up.includes('BARAT') && up.includes('NUSA TENGGARA')) return 'NTB';
  if (up.includes('TIMUR') && up.includes('NUSA TENGGARA')) return 'NTT';
  if (up === 'DKI JAKARTA') return 'DKI Jakarta';
  if (up === 'D.I. YOGYAKARTA' || up === 'DI YOGYAKARTA' || up === 'DAERAH ISTIMEWA YOGYAKARTA') return 'D.I. Yogyakarta';
  return formatProvinsi(provName);
}

function populateProvSelectEl(selEl, selectedVal = '') {
  if (!selEl || typeof sbmData === 'undefined' || !Array.isArray(sbmData)) return;
  const firstOpt = selEl.querySelector('option[value=""]')?.outerHTML || '<option value="">-- Pilih Provinsi --</option>';
  selEl.innerHTML = firstOpt + sbmData.map(s => {
    const lbl = typeof formatProvinsi === 'function' ? formatProvinsi(s.provinsi) : s.provinsi;
    return `<option value="${s.id}" ${String(s.id) === String(selectedVal) ? 'selected' : ''}>${lbl}</option>`;
  }).join('');
}

function getGlobalMultiLegCols() {
  return Array.from(document.querySelectorAll('#globalMultiDestGrid .multi-prov-col'));
}

function getGlobalMultiDestLegsRaw() {
  const cols = getGlobalMultiLegCols();
  if (!cols.length) {
    const p1 = document.getElementById('provinsiTujuan1')?.value || '';
    const p2 = document.getElementById('provinsiTujuan2')?.value || '';
    const k1 = (document.getElementById('kotaTujuan1')?.value || '').trim();
    const k2 = (document.getElementById('kotaTujuan2')?.value || '').trim();
    const d1 = parseInt(document.getElementById('hariProvinsi1')?.value, 10) || 1;
    const d2 = parseInt(document.getElementById('hariProvinsi2')?.value, 10) || 1;
    return [
      { slotIdx: 1, provId: p1, kota: k1, days: d1 },
      { slotIdx: 2, provId: p2, kota: k2, days: d2 }
    ];
  }
  return cols.map((col, idx) => {
    const slotIdx = parseInt(col.dataset.globalLeg, 10) || (idx + 1);
    const provId = document.getElementById(`provinsiTujuan${slotIdx}`)?.value || '';
    const kota = (document.getElementById(`kotaTujuan${slotIdx}`)?.value || '').trim();
    const dRaw = parseInt(document.getElementById(`hariProvinsi${slotIdx}`)?.value, 10);
    return {
      slotIdx,
      provId,
      kota,
      days: (!isNaN(dRaw) && dRaw > 0) ? dRaw : 1
    };
  });
}

function getExtraGlobalMultiDestLegs() {
  return getGlobalMultiDestLegsRaw()
    .filter(l => l.slotIdx >= 3)
    .map(l => ({ provId: l.provId || '', kota: l.kota || '', days: l.days || 1 }));
}

function syncGlobalMultiDaysNote() {
  const noteEl = document.getElementById('globalMultiDaysNote');
  if (!noteEl) return;
  if (!isMultiProvActive()) {
    noteEl.style.display = 'none';
    return;
  }
  const legs = getGlobalMultiDestLegsRaw();
  const totalDays = (typeof getDays === 'function' ? getDays().days : 1) || 1;
  const sumDays = legs.reduce((s, l) => s + (parseInt(l.days, 10) || 0), 0);
  const isOk = totalDays <= 1 || sumDays === totalDays;
  noteEl.style.display = 'block';
  noteEl.className = `trip-dest-days-note ${isOk ? 'is-ok' : 'is-warn'}`;
  noteEl.textContent = isOk
    ? `✓ Total pembagian hari: ${sumDays}/${totalDays} hari sesuai`
    : `⚠️ Total pembagian hari ${sumDays} hari (durasi perjalanan ${totalDays} hari)`;
}

function createGlobalMultiColEl(slotIdx, prefill = null) {
  const col = document.createElement('div');
  col.className = 'multi-prov-col multi-prov-extra-col';
  col.dataset.globalLeg = String(slotIdx);
  const provVal = prefill?.provId ? String(prefill.provId) : '';
  const kotaVal = prefill?.kota ? String(prefill.kota).replace(/"/g, '&quot;') : '';
  const daysVal = Math.max(1, parseInt(prefill?.days, 10) || 1);
  col.innerHTML = `
    <div class="multi-prov-col-head">
      <span class="multi-prov-badge">Tujuan ${slotIdx}</span>
      <button type="button" class="btn-rm-multi-dest" onclick="removeGlobalMultiDestLeg(${slotIdx})" title="Hapus tujuan ${slotIdx}">×</button>
    </div>
    <div class="form-group" data-field="provinsiTujuan${slotIdx}">
      <label for="provinsiTujuan${slotIdx}">Provinsi Tujuan ${slotIdx} <span class="req-star">*</span></label>
      <div class="field-control is-select">
        <select id="provinsiTujuan${slotIdx}" onchange="onMultiProvChange(${slotIdx})">
          <option value="">-- Pilih Provinsi ${slotIdx} --</option>
        </select>
        <span class="field-inner-icon" title="Wajib diisi">!</span>
      </div>
      <span class="field-error-msg">Provinsi Tujuan ${slotIdx} wajib dipilih</span>
    </div>
    <div class="form-group">
      <label for="kotaTujuan${slotIdx}">Kota / Kab. Tujuan ${slotIdx}</label>
      <input type="text" id="kotaTujuan${slotIdx}" value="${kotaVal}" placeholder="Contoh: Kota Surabaya, Jawa Timur" list="listKotaTujuan" oninput="onMultiProvKotaChange(${slotIdx}, false)" onchange="onMultiProvKotaChange(${slotIdx}, true)">
    </div>
    <div class="form-group">
      <label for="hariProvinsi${slotIdx}">Lama Hari di Tujuan ${slotIdx}</label>
      <input type="number" id="hariProvinsi${slotIdx}" min="1" step="1" value="${daysVal}" oninput="onMultiProvDaysChange(${slotIdx})">
    </div>
  `;
  const sel = col.querySelector(`#provinsiTujuan${slotIdx}`);
  populateProvSelectEl(sel, provVal);
  if (typeof updateFieldFilledStatus === 'function' && sel) updateFieldFilledStatus(sel);
  return col;
}

function addGlobalMultiDestLeg(prefill = null, silent = false) {
  const grid = document.getElementById('globalMultiDestGrid');
  if (!grid) return;
  const cols = getGlobalMultiLegCols();
  const nextIdx = cols.length + 1;

  if (!prefill) {
    const totalDays = (typeof getDays === 'function' ? getDays().days : 1) || 1;
    const raw = getGlobalMultiDestLegsRaw();
    const sumNow = raw.reduce((s, l) => s + (parseInt(l.days, 10) || 1), 0);
    if (sumNow >= totalDays) {
      let maxSlot = -1;
      let maxDays = 1;
      raw.forEach(l => {
        if (l.days > maxDays) {
          maxDays = l.days;
          maxSlot = l.slotIdx;
        }
      });
      if (maxSlot > 0) {
        const elMax = document.getElementById(`hariProvinsi${maxSlot}`);
        if (elMax) elMax.value = maxDays - 1;
      }
    }
  }

  const colEl = createGlobalMultiColEl(nextIdx, prefill);
  grid.appendChild(colEl);

  if (!silent) {
    syncGlobalMultiDaysNote();
    updateSBMPreview();
    if (typeof renderTripDates === 'function') renderTripDates();
    if (typeof renderCurrentTab === 'function') renderCurrentTab();
    if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
  }
}

function removeGlobalMultiDestLeg(slotIdx) {
  if (slotIdx < 3) return;
  const grid = document.getElementById('globalMultiDestGrid');
  if (!grid) return;
  const extraSnapshot = getExtraGlobalMultiDestLegs();
  const extraPos = slotIdx - 3;
  if (extraPos >= 0 && extraPos < extraSnapshot.length) {
    extraSnapshot.splice(extraPos, 1);
  }
  setGlobalMultiDestLegs(extraSnapshot, true);
  syncGlobalMultiDaysNote();
  updateSBMPreview();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function setGlobalMultiDestLegs(extraLegs = [], silent = false) {
  const grid = document.getElementById('globalMultiDestGrid');
  if (!grid) return;
  grid.querySelectorAll('.multi-prov-extra-col').forEach(el => el.remove());
  if (Array.isArray(extraLegs)) {
    extraLegs.forEach(leg => {
      if (leg) addGlobalMultiDestLeg(leg, true);
    });
  }
  if (!silent) {
    syncGlobalMultiDaysNote();
    updateSBMPreview();
  }
}

function isMultiProvActive() {
  return !!document.getElementById('cbMultiProvinsi')?.checked;
}

function getMultiProvData() {
  if (!isMultiProvActive()) return null;
  const rawLegs = getGlobalMultiDestLegsRaw();
  const totalDays = (typeof getDays === 'function' ? getDays().days : 1) || 1;
  const enriched = [];

  rawLegs.forEach(raw => {
    let provId = raw.provId;
    if (!provId && raw.kota && typeof findCityDestinationMatch === 'function') {
      const m = findCityDestinationMatch(raw.kota);
      if (m) provId = String(m.provId);
    }
    const leg = buildEnrichedLeg(provId, raw.kota, raw.days);
    if (leg && leg.sbm) {
      enriched.push(leg);
    }
  });

  if (enriched.length < 2) return null;

  // Fallback lama 2 hari jika seluruh hari masih default & >1
  const leg1 = enriched[0];
  const leg2 = enriched[1];
  const sumAll = enriched.reduce((s, l) => s + l.days, 0);
  if (enriched.length === 2 && sumAll === 2 && totalDays > 2 && rawLegs[0].days === 1 && rawLegs[1].days === 1) {
    leg1.days = Math.max(1, Math.floor(totalDays / 2));
    leg2.days = Math.max(1, totalDays - leg1.days);
  }

  return {
    legs: enriched,
    sbm1: leg1.sbm,
    sbm2: leg2.sbm,
    days1: leg1.days,
    days2: leg2.days
  };
}

function toggleMultiProvinsi() {
  const isChecked = !!document.getElementById('cbMultiProvinsi')?.checked;
  const sec = document.getElementById('multiProvSection');
  const mainProvGroup = document.getElementById('mainProvinsiGroup') || document.querySelector('[data-field="provinsiTujuan"]');
  const mainKotaGroup = document.getElementById('mainKotaGroup') || document.querySelector('[data-field="kotaTujuan"]');
  if (sec) sec.style.display = isChecked ? 'block' : 'none';
  if (mainProvGroup) {
    mainProvGroup.style.display = isChecked ? 'none' : '';
    if (isChecked) mainProvGroup.classList.remove('has-error');
  }
  if (mainKotaGroup) {
    mainKotaGroup.style.display = isChecked ? 'none' : '';
    if (isChecked) mainKotaGroup.classList.remove('has-error');
  }

  if (isChecked) {
    const mainProv = document.getElementById('provinsiTujuan')?.value;
    const prov1 = document.getElementById('provinsiTujuan1');
    if (prov1 && mainProv && !prov1.value) {
      prov1.value = mainProv;
    }
    const k1 = document.getElementById('kotaTujuan1');
    if (k1 && /^provinsi\b/i.test(String(k1.value || '').trim())) {
      k1.value = '';
    }
    const totalDays = getDays().days || 1;
    const colsCount = getGlobalMultiLegCols().length;
    const elDays1 = document.getElementById('hariProvinsi1');
    const elDays2 = document.getElementById('hariProvinsi2');
    if (colsCount <= 2) {
      if (elDays1 && (!elDays1.value || parseInt(elDays1.value, 10) <= 0)) {
        elDays1.value = Math.max(1, Math.floor(totalDays / 2));
      }
      if (elDays2 && (!elDays2.value || parseInt(elDays2.value, 10) <= 0)) {
        elDays2.value = Math.max(1, totalDays - (parseInt(elDays1?.value, 10) || 1));
      }
    }
    const lblTotal = document.getElementById('multiProvTotalLama');
    if (lblTotal) lblTotal.textContent = `${totalDays} Hari`;
  } else {
    const prov1Val = document.getElementById('provinsiTujuan1')?.value;
    const mainProv = document.getElementById('provinsiTujuan');
    if (mainProv && prov1Val && !mainProv.value) {
      mainProv.value = prov1Val;
      changeProvince();
    }
    const kota1Val = (document.getElementById('kotaTujuan1')?.value || '').trim();
    const mainKota = document.getElementById('kotaTujuan');
    if (mainKota && kota1Val && !mainKota.value) {
      mainKota.value = kota1Val;
    }
  }
  syncGlobalMultiDaysNote();
  updateSBMPreview();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function onMultiProvChange(idx) {
  const p1 = document.getElementById('provinsiTujuan1');
  const pCur = document.getElementById(`provinsiTujuan${idx}`);
  const main = document.getElementById('provinsiTujuan');
  if (p1 && p1.value && main) {
    main.value = p1.value;
  }
  if (pCur && typeof updateFieldFilledStatus === 'function') updateFieldFilledStatus(pCur);
  if (p1 && idx !== 1 && typeof updateFieldFilledStatus === 'function') updateFieldFilledStatus(p1);
  const sbm = getSBM();
  if (sbm) {
    const makanRate = sbm.makan || 0;
    const snackRate = sbm.snack || 0;
    const isManualMakan = !!document.getElementById('cbTarifMakanManual')?.checked;
    const elMakan = document.getElementById('tarifMakan');
    if (elMakan && !isManualMakan) elMakan.value = makanRate ? rp(makanRate) : '0';
    const elSnack = document.getElementById('tarifSnack');
    if (elSnack) elSnack.value = snackRate ? rp(snackRate) : '0';
  }
  updateSBMPreview();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function onMultiProvKotaChange(idx, isCommit = false) {
  const kotaEl = document.getElementById(`kotaTujuan${idx}`);
  const provEl = document.getElementById(`provinsiTujuan${idx}`);
  const val = (kotaEl?.value || '').trim();
  if (val && provEl && typeof findCityDestinationMatch === 'function') {
    const matched = findCityDestinationMatch(val);
    const isSekitar = typeof getSbmSekitarJakarta === 'function' ? getSbmSekitarJakarta(val) : null;
    if (matched && (!provEl.value || (isCommit && isSekitar))) {
      provEl.value = String(matched.provId);
      if (typeof updateFieldFilledStatus === 'function') updateFieldFilledStatus(provEl);
    }
  }
  if (isCommit) {
    onMultiProvChange(idx);
  }
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function onMultiProvDaysChange(idx) {
  const totalDays = getDays().days || 1;
  const cols = getGlobalMultiLegCols();
  if (cols.length <= 2) {
    const el1 = document.getElementById('hariProvinsi1');
    const el2 = document.getElementById('hariProvinsi2');
    if (el1 && el2) {
      if (idx === 1) {
        let d1 = parseInt(el1.value, 10);
        if (!isNaN(d1)) {
          if (d1 >= totalDays && totalDays > 1) {
            d1 = totalDays - 1;
            el1.value = d1;
          }
          if (d1 > 0) {
            el2.value = Math.max(1, totalDays - d1);
          }
        }
      } else if (idx === 2) {
        let d2 = parseInt(el2.value, 10);
        if (!isNaN(d2)) {
          if (d2 >= totalDays && totalDays > 1) {
            d2 = totalDays - 1;
            el2.value = d2;
          }
          if (d2 > 0) {
            el1.value = Math.max(1, totalDays - d2);
          }
        }
      }
    }
  }
  syncGlobalMultiDaysNote();
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function kotaDenganProvinsi(kota, sbmOverride) {
  const text = String(kota || '').trim();
  const sbm = sbmOverride !== undefined ? sbmOverride : getSBM();
  if (!text || !sbm) return text;
  const provinsi = formatProvinsi(sbm.provinsi);
  const lower = text.toLowerCase();
  if (lower.includes(sbm.provinsi.toLowerCase()) || lower.includes(provinsi.toLowerCase())) return text;
  return `${text}, ${provinsi}`;
}

function isMultiLegSpecificCity(kotaText) {
  const s = String(kotaText || '').trim();
  if (!s) return false;
  if (/^provinsi\b/i.test(s)) return false;
  return true;
}

function formatMultiProvsLabel(uniqueProvs = []) {
  if (!Array.isArray(uniqueProvs) || !uniqueProvs.length) return '-';
  const joined = uniqueProvs.length <= 2
    ? uniqueProvs.join(' dan ')
    : `${uniqueProvs.slice(0, -1).join(', ')} dan ${uniqueProvs[uniqueProvs.length - 1]}`;
  return /^provinsi\b/i.test(joined) ? joined : `Provinsi ${joined}`;
}

function formatMultiDestLegsDisplay(legs = []) {
  if (!Array.isArray(legs) || !legs.length) return '-';
  if (legs.length === 1) return legs[0].display || '-';

  const anyLegHasKota = legs.some(l => isMultiLegSpecificCity(l.kota));
  if (!anyLegHasKota) {
    const uniqueProvs = [];
    legs.forEach(l => {
      if (l.sbm) {
        const p = formatProvinsi(l.sbm.provinsi);
        if (p && !uniqueProvs.includes(p)) uniqueProvs.push(p);
      }
    });
    if (uniqueProvs.length) return formatMultiProvsLabel(uniqueProvs);
  }

  const sameProv = legs.every(l => l.sbm && legs[0].sbm && l.sbm.id === legs[0].sbm.id);
  const allHaveKota = legs.every(l => isMultiLegSpecificCity(l.kota));
  if (sameProv && allHaveKota && legs[0].sbm) {
    const prov = formatProvinsi(legs[0].sbm.provinsi);
    const provLow = prov.toLowerCase();
    const cityNames = legs.map(l => {
      const c = String(l.kota || '').trim();
      const idx = c.toLowerCase().lastIndexOf(', ' + provLow);
      return idx > 0 ? c.slice(0, idx).trim() : c;
    });
    const joined = cityNames.length === 2
      ? `${cityNames[0]} dan ${cityNames[1]}`
      : `${cityNames.slice(0, -1).join(', ')} dan ${cityNames[cityNames.length - 1]}`;
    return `${joined}, ${prov}`;
  }

  const displays = [];
  legs.forEach(l => {
    if (l.display && l.display !== '-' && !displays.includes(l.display)) {
      displays.push(l.display);
    }
  });
  if (!displays.length) return '-';
  if (displays.length === 1) return displays[0];
  if (displays.length === 2) return `${displays[0]} dan ${displays[1]}`;
  return `${displays.slice(0, -1).join(', ')} dan ${displays[displays.length - 1]}`;
}

function getTujuanDisplay(kotaTeks) {
  const text = String(kotaTeks || '').trim();
  const multi = getMultiProvData();
  if (multi && Array.isArray(multi.legs) && multi.legs.length) {
    const anyLegHasKota = multi.legs.some(l => isMultiLegSpecificCity(l.kota));
    if (anyLegHasKota) {
      return formatMultiDestLegsDisplay(multi.legs);
    }
    const uniqueProvs = [];
    multi.legs.forEach(l => {
      if (l.sbm) {
        const p = formatProvinsi(l.sbm.provinsi);
        if (p && !uniqueProvs.includes(p)) uniqueProvs.push(p);
      }
    });
    return formatMultiProvsLabel(uniqueProvs);
  }
  if (text) return kotaDenganProvinsi(text);
  const sbm = getSBM();
  return sbm ? `${sbm.ibukota}, ${formatProvinsi(sbm.provinsi)}` : '-';
}

// =====================================================================
// TUJUAN PER PEGAWAI (1 KOTA / 2+ KOTA & PROVINSI BERBEDA PER ORANG)
// =====================================================================
const empTripDestinations = new Map();

function getSbmForDestination(provId, kotaTeks = '') {
  const idNum = parseInt(provId, 10);
  const baseSbm = (typeof sbmData !== 'undefined' && Array.isArray(sbmData) && !isNaN(idNum))
    ? (sbmData.find(item => item.id === idNum) || null)
    : null;
  return adjustSbmForSekitarJakarta(baseSbm, kotaTeks);
}

function findCityDestinationMatch(kotaTeks) {
  const text = String(kotaTeks || '').trim();
  if (!text) return null;
  if (typeof getSbmSekitarJakarta === 'function') {
    const sekitar = getSbmSekitarJakarta(text);
    if (sekitar) return { provId: sekitar.provId, kota: text };
  }
  if (typeof daftarKotaSbm !== 'undefined' && Array.isArray(daftarKotaSbm)) {
    const lower = text.toLowerCase();
    const match = daftarKotaSbm.find(c => {
      const cname = String(c.nama || '').toLowerCase();
      const fullLabel = `${c.nama}, ${formatProvinsi(c.provName)}`.toLowerCase();
      return lower === cname || lower === fullLabel || (cname.length >= 4 && lower.startsWith(cname + ','));
    });
    if (match) return { provId: match.provId, kota: text };
  }
  return null;
}

function formatLegDisplay(provId, kotaTeks, sbmObj) {
  const text = String(kotaTeks || '').trim();
  const sbm = sbmObj || getSbmForDestination(provId, text);
  if (text && sbm) return kotaDenganProvinsi(text, sbm);
  if (text) return text;
  if (sbm) {
    const prov = formatProvinsi(sbm.provinsi);
    return (sbm.ibukota && sbm.ibukota !== '-') ? `${sbm.ibukota}, ${prov}` : prov;
  }
  return '-';
}

function normalizeMultiLegDays(rawLegs, totalDays) {
  const target = Math.max(1, Number(totalDays) || 1);
  if (rawLegs.length === 1) {
    return [target];
  }
  const counts = rawLegs.map(l => {
    const n = parseInt(l?.days, 10);
    return (!isNaN(n) && n > 0) ? n : 0;
  });
  if (counts.every(c => c > 0)) {
    const result = [...counts];
    let excess = result.reduce((sum, days) => sum + days, 0) - target;
    for (let i = result.length - 1; i >= 0 && excess > 0; i--) {
      const reduction = Math.min(excess, result[i] - 1);
      result[i] -= reduction;
      excess -= reduction;
    }
    return result;
  }

  // Isi leg yang belum memiliki jumlah hari secara proporsional
  const result = [...counts];
  const zeroIndices = result.map((v, i) => (v <= 0 ? i : -1)).filter(i => i >= 0);
  const used = result.reduce((s, v) => s + v, 0);
  let remaining = Math.max(zeroIndices.length, target - used);
  zeroIndices.forEach((idx, pos) => {
    const left = zeroIndices.length - pos;
    const share = Math.max(1, Math.floor(remaining / left));
    result[idx] = share;
    remaining = Math.max(0, remaining - share);
  });
  return result;
}

function buildEnrichedLeg(provId, kota, days) {
  const sbm = getSbmForDestination(provId, kota);
  const isKepSeribu = isKepulauanSeribuTarget(sbm, kota);
  const isDki = !!(sbm && sbm.provinsi === 'DKI JAKARTA');
  const isDkiNoUh = isDki && !isKepSeribu;
  return {
    provId: sbm ? sbm.id : (parseInt(provId, 10) || ''),
    kota: String(kota || '').trim(),
    days: Math.max(1, Number(days) || 1),
    sbm,
    provName: sbm ? sbm.provinsi : '',
    display: formatLegDisplay(provId, kota, sbm),
    isKepSeribu,
    isDki,
    isDkiNoUh
  };
}

function getEmpDestinationLegs(empId) {
  const empDaysObj = typeof getEmpDays === 'function' ? getEmpDays(empId) : { days: 0 };
  const globalDaysObj = typeof getDays === 'function' ? getDays() : { days: 1 };
  const totalDays = Math.max(1, empDaysObj.days || globalDaysObj.days || 1);

  const customLegs = empId !== undefined && empId !== null ? empTripDestinations.get(Number(empId)) : null;
  if (Array.isArray(customLegs) && customLegs.length > 0) {
    const dayAlloc = normalizeMultiLegDays(customLegs, totalDays);
    return customLegs.map((leg, idx) => buildEnrichedLeg(leg.provId, leg.kota, dayAlloc[idx]));
  }

  // Ikut pengaturan global
  const globalKota = typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '').trim() : '';
  const multi = getMultiProvData();
  if (multi && Array.isArray(multi.legs) && multi.legs.length >= 2) {
    const legInputs = multi.legs.map(l => ({
      provId: l.provId,
      kota: l.kota || '',
      days: l.days
    }));
    const alloc = normalizeMultiLegDays(legInputs, totalDays);
    return legInputs.map((leg, idx) => buildEnrichedLeg(leg.provId, leg.kota, alloc[idx]));
  }

  const provId = typeof document !== 'undefined' ? document.getElementById('provinsiTujuan')?.value : '';
  const sbm = getSbmForDestination(provId, globalKota);
  if (!sbm && !globalKota) return [];
  return [buildEnrichedLeg(sbm ? sbm.id : provId, globalKota, totalDays)];
}

function getEmpSbm(empId) {
  const legs = getEmpDestinationLegs(empId);
  if (!legs.length) return getSBM();
  const nonDkiLeg = legs.find(l => l.sbm && !l.isDkiNoUh);
  return (nonDkiLeg && nonDkiLeg.sbm) || legs[0].sbm || getSBM();
}

function isEmpOnlyDkiNoUh(empId) {
  const legs = getEmpDestinationLegs(empId);
  return legs.length > 0 && legs.every(l => l.isDkiNoUh);
}

function isEmpHasDkiNoUh(empId) {
  const legs = getEmpDestinationLegs(empId);
  return legs.some(l => l.isDkiNoUh);
}

// Jumlah hari tugas di dalam kota DKI Jakarta (dasar DPR Rp 170.000 per hari)
function getEmpDkiDays(empId) {
  return getEmpDestinationLegs(empId).filter(l => l.isDkiNoUh).reduce((s, l) => s + (l.days || 0), 0);
}

function getEmpTujuanDisplay(empId) {
  const hasCustom = empId !== undefined && empId !== null && empTripDestinations.has(Number(empId));
  if (!hasCustom) {
    const globalKota = typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '').trim() : '';
    return getTujuanDisplay(globalKota);
  }
  const legs = getEmpDestinationLegs(empId);
  return formatMultiDestLegsDisplay(legs);
}

function getTripSummaryTujuanDisplay() {
  const empIds = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? [...selectedEmpIds] : [];
  if (!empIds.length) {
    const kotaTeks = typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '').trim() : '';
    return getTujuanDisplay(kotaTeks);
  }
  const unique = [];
  empIds.forEach(id => {
    const d = getEmpTujuanDisplay(id);
    if (d && d !== '-' && !unique.includes(d)) unique.push(d);
  });
  if (!unique.length) {
    const kotaTeks = typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '').trim() : '';
    return getTujuanDisplay(kotaTeks);
  }
  return unique.join('; ');
}

function getTripSummaryProvDisplay() {
  const empIds = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? [...selectedEmpIds] : [];
  if (!empIds.length) {
    const multi = getMultiProvData();
    if (multi && Array.isArray(multi.legs) && multi.legs.length) {
      const provs = [];
      multi.legs.forEach(l => {
        if (l.sbm && l.sbm.provinsi) {
          const p = formatProvinsi(l.sbm.provinsi);
          if (p && !provs.includes(p)) provs.push(p);
        }
      });
      if (provs.length <= 2) return provs.join(' dan ');
      return `${provs.slice(0, -1).join(', ')} dan ${provs[provs.length - 1]}`;
    }
    const prov = typeof document !== 'undefined' ? (document.getElementById('provinsiTujuan')?.value || '').trim() : '';
    return typeof getProvinsiDisplayName === 'function' ? getProvinsiDisplayName(prov) : prov;
  }
  const unique = [];
  empIds.forEach(id => {
    getEmpDestinationLegs(id).forEach(leg => {
      if (leg.sbm && leg.sbm.provinsi) {
        const p = formatProvinsi(leg.sbm.provinsi);
        if (p && !unique.includes(p)) unique.push(p);
      }
    });
  });
  return unique.join(', ');
}

function changeProvince() {
  const provEl = document.getElementById('provinsiTujuan');
  if (provEl) {
    currentRateProvinceId = provEl.value;
  }
  const sbm = getSBM();
  const makanRate = sbm ? (sbm.makan || 0) : 0;
  const snackRate = sbm ? (sbm.snack || 0) : 0;
  const isManualMakan = !!document.getElementById('cbTarifMakanManual')?.checked;
  const elMakan = document.getElementById('tarifMakan');
  if (elMakan && !isManualMakan) elMakan.value = makanRate ? rp(makanRate) : '0';
  const elSnack = document.getElementById('tarifSnack');
  if (elSnack) elSnack.value = snackRate ? rp(snackRate) : '0';
  const elDpr = document.getElementById('dprManual');
  if (elDpr) elDpr.value = '';
  const isDki = sbm && sbm.provinsi === 'DKI JAKARTA';
  const isKepSeribu = typeof isKepulauanSeribuTarget === 'function' ? isKepulauanSeribuTarget(sbm) : false;
  const isDkiNoUh = isDki && !isKepSeribu;
  const cbDPR = document.getElementById('cbDPR');
  if (cbDPR) cbDPR.checked = isDki;
  dprAutoCheckedForDki = isDki;
  if (isDkiNoUh) {
    const cbHotel = document.getElementById('cbHotel');
    if (cbHotel && cbHotel.checked) {
      cbHotel.checked = false;
      if (typeof toggleHotelFields === 'function') toggleHotelFields();
    }
  }
  const noteJkt = document.getElementById('noteJakartaDPR');
  if (noteJkt) noteJkt.style.display = isDki ? 'block' : 'none';
  updateDPRInput();
  updateSBMPreview();
  updateSbmWarnings();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof renderRincianTransportEditor === 'function') {
    renderRincianTransportEditor();
  }
}

function markDPRManual() {
  dprAutoCheckedForDki = false;
}

function updateDPRInput() {
  const el = document.getElementById('dprManualField');
  if (el) el.style.display = 'none';
}

function saveProvinceFoodRates() {
  if (!currentRateProvinceId) return;
  provinceFoodRates[currentRateProvinceId] = {
    makan: Math.max(0, parseNumber(document.getElementById('tarifMakan')?.value) || 0),
    snack: Math.max(0, parseNumber(document.getElementById('tarifSnack')?.value) || 0)
  };
  localStorage.setItem('provinceFoodRates', JSON.stringify(provinceFoodRates));
}

function toggleTarifMakanManual() {
  const cb = document.getElementById('cbTarifMakanManual');
  const input = document.getElementById('tarifMakan');
  const label = document.getElementById('labelTarifMakan');
  const jmMakan = document.getElementById('jumlahMakan');
  const cbKonsumsiBiasa = document.getElementById('cbKonsumsiBiasa');
  const toggleWrap = document.getElementById('manualMealModeToggle');
  const wrapDetail = document.getElementById('manualMealDetailWrap');
  const gTarif = document.getElementById('tarifMakanGroup');
  const gHari = document.getElementById('hariMakanGroup');
  const gJumlah = document.getElementById('jumlahMakanGroup');
  if (!input) return;

  const isManual = !!cb?.checked;
  if (isManual) {
    if (toggleWrap) toggleWrap.style.display = 'inline-flex';
    input.removeAttribute('readonly');
    input.classList.remove('is-readonly');
    if (label) label.textContent = 'Tarif Makan Manual (Rp/kali)';

    if (cbKonsumsiBiasa && !cbKonsumsiBiasa.checked) {
      cbKonsumsiBiasa.checked = true;
      const kf = document.getElementById('konsumsiFields');
      if (kf) kf.style.display = 'grid';
    }

    if (jmMakan && (Number(jmMakan.value) <= 0 || !jmMakan.value)) {
      jmMakan.value = '1';
    }

    const mode = document.getElementById('manualMakanMode')?.value || 'flat';
    setManualMealMode(mode);
  } else {
    if (toggleWrap) toggleWrap.style.display = 'none';
    if (wrapDetail) wrapDetail.style.display = 'none';
    if (gTarif) gTarif.style.display = '';
    if (gHari) gHari.style.display = '';
    if (gJumlah) gJumlah.style.display = '';

    input.setAttribute('readonly', 'readonly');
    input.classList.add('is-readonly');
    if (label) label.textContent = 'Tarif Makan SBM (Rp/kali)';
    const sbm = getSBM();
    const makanRate = sbm ? (sbm.makan || 0) : 0;
    input.value = makanRate ? rp(makanRate) : '0';
  }
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function setManualMealMode(mode) {
  const modeInput = document.getElementById('manualMakanMode');
  if (modeInput) modeInput.value = mode;

  const btnFlat = document.getElementById('btnMealModeFlat');
  const btnDetail = document.getElementById('btnMealModeDetail');
  const wrapDetail = document.getElementById('manualMealDetailWrap');
  const gTarif = document.getElementById('tarifMakanGroup');
  const gHari = document.getElementById('hariMakanGroup');
  const gJumlah = document.getElementById('jumlahMakanGroup');

  if (mode === 'detail') {
    if (btnFlat) btnFlat.classList.remove('is-active');
    if (btnDetail) btnDetail.classList.add('is-active');
    if (gTarif) gTarif.style.display = 'none';
    if (gHari) gHari.style.display = 'none';
    if (gJumlah) gJumlah.style.display = 'none';
    if (wrapDetail) wrapDetail.style.display = 'block';

    const tbody = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
    if (tbody && tbody.children.length === 0) {
      const tripDays = (typeof getDays === 'function' ? getDays().days : 0) || 1;
      for (let i = 1; i <= tripDays; i++) {
        addManualMealRow(`Hari ${i}`, 'Makan Siang');
      }
    }
  } else {
    // flat
    if (btnFlat) btnFlat.classList.add('is-active');
    if (btnDetail) btnDetail.classList.remove('is-active');
    if (wrapDetail) wrapDetail.style.display = 'none';
    if (gTarif) gTarif.style.display = '';
    if (gHari) gHari.style.display = '';
    if (gJumlah) gJumlah.style.display = '';
  }

  onManualMealRowChange();
}

function toggleDetailMakanSection(forceState) {
  setManualMealMode(forceState !== false ? 'detail' : 'flat');
}

function setManualMakanMode(mode) {
  setManualMealMode(mode);
}

function getManualMealDayOptions(selectedDay = 'Hari 1') {
  const tripDays = (typeof getDays === 'function' ? getDays().days : 0) || 1;
  const count = Math.max(1, tripDays);
  let options = '';
  for (let i = 1; i <= count; i++) {
    const val = `Hari ${i}`;
    const sel = val === selectedDay ? 'selected' : '';
    options += `<option value="${val}" ${sel}>${val}</option>`;
  }
  const selMatch = selectedDay && selectedDay.match(/Hari\s+(\d+)/i);
  if (selMatch && parseInt(selMatch[1]) > count) {
    options += `<option value="${selectedDay}" selected>${selectedDay}</option>`;
  }
  return options;
}

const MANUAL_MEAL_SESSIONS = ['Makan Siang', 'Makan Malam', 'Makan Pagi', 'Makan Lainnya'];

function getManualMealSessionOptions(selectedSession = 'Makan Siang') {
  return MANUAL_MEAL_SESSIONS.map(s => `<option value="${s}" ${s === selectedSession ? 'selected' : ''}>${s}</option>`).join('');
}

function openMealDuplicateModal(day, session) {
  const overlay = document.getElementById('mealDuplicateOverlay');
  const msgEl = document.getElementById('mealDuplicateMsg');
  const titleEl = document.getElementById('mealDuplicateTitle');
  const sessionName = session || 'Makan Siang';
  const dayName = day || 'hari tersebut';

  if (day === 'seluruh hari') {
    if (titleEl) titleEl.textContent = 'Semua Sesi Makan Sudah Diinput';
    if (msgEl) {
      const tripDays = (typeof getDays === 'function' ? getDays().days : 0) || 1;
      msgEl.textContent = `Semua sesi makan untuk ${tripDays} hari perjalanan dinas sudah diinput lengkap. Tidak ada sesi makan yang dapat ditambahkan lagi.`;
    }
  } else {
    if (titleEl) titleEl.textContent = 'Sesi Makan Sudah Diinput';
    if (msgEl) {
      msgEl.textContent = `Sesi ${sessionName} untuk ${dayName} sudah diinput sebelumnya. Tidak bisa menambahkan atau memilih sesi makan yang sama dua kali pada hari yang sama.`;
    }
  }

  if (overlay) {
    overlay.classList.add('is-open');
  } else {
    alert(`Sesi ${sessionName} untuk ${dayName} sudah diinput sebelumnya!`);
  }

  if (typeof showValidationToast === 'function') {
    showValidationToast(null, `Sesi ${sessionName} untuk ${dayName} sudah diinput sebelumnya!`);
  }
}

function closeMealDuplicateModal() {
  const overlay = document.getElementById('mealDuplicateOverlay');
  if (overlay) overlay.classList.remove('is-open');
}

function handleMealDuplicateBackdrop(event) {
  if (event.target && event.target.id === 'mealDuplicateOverlay') {
    closeMealDuplicateModal();
  }
}

function getMaxMealRateForDay(dayStr) {
  const sbm = typeof getSBM === 'function' ? getSBM() : null;
  let defaultRate = sbm ? (sbm.makan || 0) : 0;

  if (typeof isMultiProvActive === 'function' && isMultiProvActive()) {
    const mpData = typeof getMultiProvData === 'function' ? getMultiProvData() : null;
    if (mpData && Array.isArray(mpData.legs) && mpData.legs.length && dayStr) {
      const m = String(dayStr).match(/Hari\s+(\d+)/i);
      const dayNum = m ? parseInt(m[1], 10) : 1;
      let cum = 0;
      for (const leg of mpData.legs) {
        cum += (leg.days || 1);
        if (dayNum <= cum && leg.sbm && leg.sbm.makan) {
          return leg.sbm.makan;
        }
      }
      const last = mpData.legs[mpData.legs.length - 1];
      if (last && last.sbm && last.sbm.makan) return last.sbm.makan;
    }
  }
  return defaultRate;
}

function openSbmLimitModal(componentOrOptions, maxRate, provName) {
  let title = 'Melebihi Batas SBM Daerah';
  let component = 'Biaya';
  let limitRate = maxRate;
  let province = provName;
  let customMsg = '';

  if (typeof componentOrOptions === 'object' && componentOrOptions !== null) {
    title = componentOrOptions.title || title;
    component = componentOrOptions.component || component;
    limitRate = componentOrOptions.maxRate !== undefined ? componentOrOptions.maxRate : maxRate;
    province = componentOrOptions.provName || provName;
    customMsg = componentOrOptions.msg || '';
  } else if (typeof componentOrOptions === 'string') {
    component = componentOrOptions;
  }

  const sbm = typeof getSBM === 'function' ? getSBM() : null;
  if (!province && sbm) {
    province = typeof formatProvinsi === 'function' ? formatProvinsi(sbm.provinsi) : sbm.provinsi;
  }

  const overlay = document.getElementById('mealLimitOverlay');
  const titleEl = document.getElementById('mealLimitTitle');
  const msgEl = document.getElementById('mealLimitMsg');
  const maxFormatted = typeof rp === 'function' ? rp(limitRate) : `Rp ${Number(limitRate || 0).toLocaleString('id-ID')}`;

  if (titleEl) titleEl.textContent = title;
  if (msgEl) {
    if (customMsg) {
      msgEl.innerHTML = customMsg;
    } else {
      const provLabel = province ? ` untuk provinsi <strong>${province}</strong>` : '';
      msgEl.innerHTML = `Komponen <strong>${component}</strong>${provLabel} tidak boleh melebihi ketentuan Standar Biaya Masukan (SBM) sebesar <strong>${maxFormatted}</strong>. Nilai otomatis disesuaikan ke batas maksimum SBM.`;
    }
  }

  if (overlay) {
    overlay.classList.add('is-open');
  } else {
    alert(`⚠️ MELEBIHI BATAS SBM\n\nKomponen ${component}${province ? ' untuk ' + province : ''} tidak boleh melebihi batas SBM sebesar ${maxFormatted}. Nilai otomatis disesuaikan ke batas maksimum.`);
  }

  if (typeof showValidationToast === 'function') {
    showValidationToast(null, `${component} melebihi batas SBM ${maxFormatted}! Otomatis disesuaikan.`);
  }
}

function openMealLimitModal(dayName, maxRate) {
  const dayLabel = dayName ? ` untuk ${dayName}` : '';
  openSbmLimitModal({
    title: 'Melebihi Batas SBM Daerah',
    component: `Tarif Makan Riil${dayLabel}`,
    maxRate: maxRate,
    msg: `Tarif makan riil per orang${dayLabel} tidak boleh melebihi Standar Biaya Masukan (SBM) daerah tujuan sebesar <strong>${typeof rp === 'function' ? rp(maxRate) : 'Rp ' + maxRate}</strong>. Nilai otomatis disesuaikan ke batas maksimal SBM.`
  });
}

function closeMealLimitModal() {
  const overlay = document.getElementById('mealLimitOverlay');
  if (overlay) overlay.classList.remove('is-open');
}

function handleMealLimitBackdrop(event) {
  if (event.target && event.target.id === 'mealLimitOverlay') {
    closeMealLimitModal();
  }
}

function handleManualMealSelectChange(selectEl) {
  if (!selectEl) return;
  if (!selectEl.dataset) selectEl.dataset = {};
  const row = selectEl.closest ? selectEl.closest('.manual-meal-row') : selectEl.parentElement?.closest('.manual-meal-row');
  if (!row) return;

  const daySel = row.querySelector('.manual-meal-day');
  const sessionSel = row.querySelector('.manual-meal-session');
  if (!daySel || !sessionSel) return;

  const currentDay = daySel.value;
  const currentSession = sessionSel.value;

  const allRows = document.querySelectorAll('.manual-meal-row');
  let duplicateFound = false;

  allRows.forEach(otherRow => {
    if (otherRow === row) return;
    const otherDay = otherRow.querySelector('.manual-meal-day')?.value;
    const otherSession = otherRow.querySelector('.manual-meal-session')?.value;
    if (otherDay === currentDay && otherSession === currentSession) {
      duplicateFound = true;
    }
  });

  if (duplicateFound) {
    const prevVal = selectEl.dataset.prevValue;
    if (prevVal) {
      selectEl.value = prevVal;
    }
    openMealDuplicateModal(currentDay, currentSession);
    return;
  }

  selectEl.dataset.prevValue = selectEl.value;

  if (selectEl.classList.contains('manual-meal-day')) {
    const priceInput = row.querySelector('.manual-meal-price');
    if (priceInput) {
      const curVal = parseNumber(priceInput.value);
      const newMax = getMaxMealRateForDay(currentDay);
      if (newMax > 0 && curVal > newMax) {
        priceInput.value = rp(newMax);
        openMealLimitModal(currentDay, newMax);
      }
    }
  }

  onManualMealRowChange();
}

function addManualMealRow(day = null, session = null, price = '') {
  const tbody = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
  if (!tbody) return null;

  const tripDays = (typeof getDays === 'function' ? getDays().days : 0) || 1;
  const currentCount = tbody.children.length;

  const takenSet = new Set();
  const existingRows = tbody.querySelectorAll ? tbody.querySelectorAll('.manual-meal-row') : (tbody.children || []);
  Array.from(existingRows).forEach(r => {
    const d = r.querySelector ? r.querySelector('.manual-meal-day')?.value : null;
    const s = r.querySelector ? r.querySelector('.manual-meal-session')?.value : null;
    if (d && s) takenSet.add(`${d}||${s}`);
  });

  if (!day || !session) {
    let candidateDay = null;
    let candidateSession = null;
    const standardSessions = ['Makan Siang', 'Makan Malam', 'Makan Pagi', 'Makan Lainnya'];

    for (const s of standardSessions) {
      for (let d = 1; d <= tripDays; d++) {
        const key = `Hari ${d}||${s}`;
        if (!takenSet.has(key)) {
          candidateDay = `Hari ${d}`;
          candidateSession = s;
          break;
        }
      }
      if (candidateDay) break;
    }

    if (!candidateDay) {
      openMealDuplicateModal('seluruh hari', 'Semua sesi makan');
      return null;
    }

    day = candidateDay;
    session = candidateSession;
  } else {
    const key = `${day}||${session}`;
    if (takenSet.has(key)) {
      openMealDuplicateModal(day, session);
      return null;
    }
  }

  const maxRate = getMaxMealRateForDay(day);
  let effectivePrice = (price !== null && price !== '' && price !== undefined) ? parseNumber(price) : maxRate;
  if (maxRate > 0 && effectivePrice > maxRate) {
    effectivePrice = maxRate;
  }

  const row = document.createElement('tr');
  row.className = 'manual-meal-row';
  row.innerHTML = `
    <td class="tc manual-meal-row-num">${currentCount + 1}</td>
    <td>
      <select class="manual-meal-day" onfocus="this.dataset.prevValue=this.value" onchange="handleManualMealSelectChange(this)">
        ${getManualMealDayOptions(day)}
      </select>
    </td>
    <td>
      <select class="manual-meal-session" onfocus="this.dataset.prevValue=this.value" onchange="handleManualMealSelectChange(this)">
        ${getManualMealSessionOptions(session)}
      </select>
    </td>
    <td>
      <input type="text" class="manual-meal-price" value="${effectivePrice > 0 ? (typeof rp === 'function' ? rp(effectivePrice) : effectivePrice) : ''}" placeholder="Rp 0" oninput="formatManualMealPriceInput(this, false); onManualMealRowChange();" onblur="formatManualMealPriceInput(this, true); onManualMealRowChange();">
    </td>
    <td class="tc">
      <button type="button" class="manual-meal-btn-del" onclick="removeManualMealRow(this)" title="Hapus sesi makan ini">✕</button>
    </td>
  `;
  tbody.appendChild(row);

  const daySel = row.querySelector('.manual-meal-day');
  if (daySel) {
    daySel.value = day;
    if (!daySel.dataset) daySel.dataset = {};
    daySel.dataset.prevValue = day;
  }
  const sessionSel = row.querySelector('.manual-meal-session');
  if (sessionSel) {
    sessionSel.value = session;
    if (!sessionSel.dataset) sessionSel.dataset = {};
    sessionSel.dataset.prevValue = session;
  }

  reindexManualMealRows();
  onManualMealRowChange();
  return row;
}

function refreshManualMealDayOptions() {
  const tbody = document.getElementById('manualMealTableBody') || document.getElementById('manualMealList');
  if (!tbody) return;
  const tripDays = (typeof getDays === 'function' ? getDays().days : 0) || 1;

  const rows = [...(tbody.querySelectorAll ? tbody.querySelectorAll('.manual-meal-row') : (tbody.children || []))];
  rows.forEach(row => {
    const dayVal = row.querySelector ? row.querySelector('.manual-meal-day')?.value : null;
    const m = dayVal && dayVal.match(/Hari\s+(\d+)/i);
    if (m && parseInt(m[1]) > tripDays && tripDays > 0) {
      if (typeof row.remove === 'function') row.remove();
    }
  });

  const daySelects = tbody.querySelectorAll ? tbody.querySelectorAll('.manual-meal-day') : [];
  daySelects.forEach(sel => {
    const currentVal = sel.value;
    sel.innerHTML = getManualMealDayOptions(currentVal);
    sel.value = currentVal;
    if (!sel.dataset) sel.dataset = {};
    sel.dataset.prevValue = currentVal;
  });

  reindexManualMealRows();
  onManualMealRowChange();
}

function removeManualMealRow(btn) {
  const row = btn.closest('.manual-meal-row');
  if (row) {
    row.remove();
    reindexManualMealRows();
    onManualMealRowChange();
  }
}

function reindexManualMealRows() {
  const rows = document.querySelectorAll('.manual-meal-row');
  rows.forEach((row, idx) => {
    const numEl = row.querySelector('.manual-meal-row-num');
    if (numEl) numEl.textContent = idx + 1;
  });
}

function formatManualMealPriceInput(input, isBlur = true) {
  if (!isBlur && typeof isFormulaExpression === 'function' && isFormulaExpression(input.value)) {
    return;
  }
  const row = input.closest ? input.closest('.manual-meal-row') : input.parentElement?.closest('.manual-meal-row');
  const dayVal = row?.querySelector ? row.querySelector('.manual-meal-day')?.value : null;
  const maxRate = getMaxMealRateForDay(dayVal);
  const num = parseNumber(input.value);

  if (maxRate > 0 && num > maxRate) {
    input.value = typeof rp === 'function' ? rp(maxRate) : `Rp ${maxRate}`;
    openMealLimitModal(dayVal, maxRate);
    return;
  }

  if (num > 0) {
    input.value = typeof rp === 'function' ? rp(num) : `Rp ${num}`;
  } else if (input.value.trim() !== '') {
    input.value = '';
  }
}

function getManualMealEntries() {
  const rows = document.querySelectorAll('.manual-meal-row');
  const entries = [];
  rows.forEach((row, idx) => {
    const day = row.querySelector('.manual-meal-day')?.value || `Hari ${idx + 1}`;
    const session = row.querySelector('.manual-meal-session')?.value || 'Makan Siang';
    const price = parseNumber(row.querySelector('.manual-meal-price')?.value) || 0;
    if (price > 0) {
      entries.push({ id: idx + 1, day, session, price });
    }
  });
  return entries;
}

function updateManualMealSummary() {
  const sumEl = document.getElementById('manualMealSummary');
  if (!sumEl) return;
  const entries = getManualMealEntries();
  const total = entries.reduce((s, e) => s + e.price, 0);
  sumEl.textContent = `Total Potongan: ${entries.length} kali makan = ${rp(total)}`;
}

function onManualMealRowChange() {
  updateManualMealSummary();
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function onTarifMakanManualInput() {
  const cb = document.getElementById('cbTarifMakanManual');
  if (!cb?.checked) return;
  const jmMakan = document.getElementById('jumlahMakan');
  if (jmMakan && (Number(jmMakan.value) <= 0 || !jmMakan.value)) {
    jmMakan.value = '1';
  }
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function onKonsumsiInputChange() {
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function toggleKonsumsiFields() {
  const jenis = document.getElementById('jenisKegiatan')?.value || 'biasa';
  const optBiasaWrap = document.getElementById('optKonsumsiBiasaWrap');
  const konsumsiFields = document.getElementById('konsumsiFields');
  const cbKonsumsiBiasa = document.getElementById('cbKonsumsiBiasa');
  const jmMakan = document.getElementById('jumlahMakan');

  if (jenis === 'rapat') {
    if (optBiasaWrap) optBiasaWrap.style.display = 'none';
    if (konsumsiFields) konsumsiFields.style.display = 'grid';
    if (jmMakan && (Number(jmMakan.value) <= 0 || !jmMakan.value)) {
      jmMakan.value = '1';
    }
  } else if (jenis === 'biasa') {
    if (optBiasaWrap) optBiasaWrap.style.display = 'flex';
    if (konsumsiFields) {
      konsumsiFields.style.display = cbKonsumsiBiasa?.checked ? 'grid' : 'none';
      if (cbKonsumsiBiasa?.checked) {
        if (jmMakan && (Number(jmMakan.value) <= 0 || !jmMakan.value)) {
          jmMakan.value = '1';
        }
      }
    }
  } else {
    // fullboard or diklat
    if (optBiasaWrap) optBiasaWrap.style.display = 'none';
    if (konsumsiFields) konsumsiFields.style.display = 'none';
  }
  updateSBMPreview();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function toggleUHFields() {
  const cb = document.getElementById('cbUH');
  const uhFields = document.getElementById('uhFields');
  if (!cb) return;

  const isChecked = !!cb.checked;
  if (uhFields) {
    uhFields.style.display = isChecked ? 'block' : 'none';
  }

  if (isChecked) {
    toggleKonsumsiFields();
  }

  updateSBMPreview();
  updateSbmWarnings();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
}

function toggleHotelFields() {
  const checked = document.getElementById('cbHotel').checked;
  document.getElementById('hotelFields').style.display = checked ? 'grid' : 'none';
  if (checked && !document.querySelectorAll('#hotelList .hotel-row').length) {
    addHotelRow(getDays().nights || 1);
  }
}

function formatHotelPriceInput(input, isBlur = true) {
  if (!isBlur && typeof isFormulaExpression === 'function' && isFormulaExpression(input.value)) {
    return;
  }
  const num = parseNumber(input.value);
  if (num > 0) {
    input.value = typeof rp === 'function' ? rp(num) : `Rp ${num}`;
  } else if (input.value.trim() !== '') {
    input.value = '';
  }
}

function addHotelRow(nights = 1, price = '') {
  const row = document.createElement('div');
  row.className = 'hotel-row';
  const displayPrice = price ? (typeof rp === 'function' ? rp(price) : price) : '';
  row.innerHTML = `
    <label class="hotel-field"><span>Nama hotel (opsional)</span><input type="text" class="hotel-name" placeholder="Contoh: Hotel Nusa Dua"></label>
    <label class="hotel-field hotel-field-nights"><span>Malam</span><input type="number" class="hotel-nights" min="0" step="1" value="${nights}"></label>
    <label class="hotel-field"><span>Harga per malam (Rp)</span><input type="text" class="hotel-price" value="${displayPrice}" placeholder="Isi harga manual" oninput="formatHotelPriceInput(this, false); updateHotelSummary(this.closest('.hotel-row'))" onblur="formatHotelPriceInput(this, true); updateHotelSummary(this.closest('.hotel-row'))"></label>
    <button class="btn btn-warn btn-sm" type="button" onclick="removeHotelRow(this)">Hapus</button>
    <div class="hotel-guests"></div>
    <div class="hotel-summary"></div>
  `;
  document.getElementById('hotelList').appendChild(row);
  renderHotelGuests(row);
  updateSbmWarnings();
}

function renderHotelGuests(row) {
  const box = row.querySelector('.hotel-guests');
  if (!box) return;
  if (selectedEmpIds.size === 0) {
    box.innerHTML = '<div class="hotel-guests-empty">Pilih pegawai dulu untuk menentukan yang dibebani biaya kamar.</div>';
    return;
  }
  const existing = [...row.querySelectorAll('.hotel-guest-check')];
  const knownIds = existing.map(cb => Number(cb.dataset.employeeId));
  const checkedIds = existing.filter(cb => cb.checked).map(cb => Number(cb.dataset.employeeId));
  const selected = [...selectedEmpIds];
  box.innerHTML = `
    <span class="hotel-guests-title">Pegawai yang menanggung kamar — biaya kamar penuh per pegawai</span>
    <div class="hotel-guest-list">
      ${selected.map(id => {
        const emp = employees.find(e => e.id === id);
        const isChecked = existing.length ? checkedIds.includes(id) || !knownIds.includes(id) : true;
        return `<label class="hotel-guest"><input type="checkbox" class="hotel-guest-check" data-employee-id="${id}" ${isChecked ? 'checked' : ''}><span>${emp.nama}</span></label>`;
      }).join('')}
    </div>
  `;
  updateHotelSummary(row);
}

function updateHotelSummary(row) {
  if (!row) return;
  const el = row.querySelector('.hotel-summary');
  if (!el) return;
  const nights = Math.max(0, Number(row.querySelector('.hotel-nights')?.value) || 0);
  const price = Math.max(0, parseNumber(row.querySelector('.hotel-price')?.value) || 0);
  const roomTotal = nights * price;
  if (roomTotal <= 0) {
    el.textContent = '';
    return;
  }
  const count = row.querySelectorAll('.hotel-guest-check:checked').length;
  el.textContent = count
    ? `Total kamar ${rp(roomTotal)} — ${rp(roomTotal)} per pegawai × ${count} pegawai = ${rp(roomTotal * count)}`
    : `Total kamar ${rp(roomTotal)} — belum ada pegawai dicentang, biaya belum masuk rincian.`;
}

function refreshHotelSummaries() {
  document.querySelectorAll('#hotelList .hotel-row').forEach(updateHotelSummary);
}

function refreshHotelGuests() {
  document.querySelectorAll('#hotelList .hotel-row').forEach(renderHotelGuests);
}

function removeHotelRow(button) {
  button.closest('.hotel-row').remove();
  updateSbmWarnings();
}

function getHotelEntries() {
  return [...document.querySelectorAll('#hotelList .hotel-row')].map(row => ({
    name: row.querySelector('.hotel-name')?.value.trim() || '',
    nights: Math.max(0, Number(row.querySelector('.hotel-nights')?.value) || 0),
    price: Math.max(0, parseNumber(row.querySelector('.hotel-price')?.value) || 0),
    employeeIds: [...row.querySelectorAll('.hotel-guest-check:checked')].map(cb => Number(cb.dataset.employeeId))
  })).filter(item => item.name || item.price > 0);
}

const TRANSPORT_COST_RE = /\b(grab|grabcar|gojek|goride|gocar|grabbike|ojek|ojol|maxim|toll|tol|bensin|bbm|pertamax|pertalite|solar|parkir|taxi|taksi|angkot|mrt|krl|lrt|commuterline|tj|transjakarta|busway|transport)\b/i;
const TOLL_COST_RE = /\b(toll|tol)\b/i;
const TICKET_COST_RE = /\b(tiket|kereta|whoosh|pesawat|kapal|ferry|feri|speedboat)\b/i;
const TICKET_CATEGORY_RULES = [
  { re: /\b(kereta|kai)\b/i, label: 'Tiket Kereta' },
  { re: /\b(pesawat|penerbangan|flight)\b/i, label: 'Tiket Pesawat' },
  { re: /\bwhoosh\b/i, label: 'Tiket Whoosh' },
  { re: /\b(kapal|ferry|feri|speedboat|pelni)\b/i, label: 'Tiket Kapal' },
  { re: /\b(bus|travel|shuttle|damri)\b/i, label: 'Tiket Bus/Travel' }
];

function getTicketCostLabel(name) {
  if (!name) return 'Tiket Perjalanan';
  const rule = TICKET_CATEGORY_RULES.find(item => item.re.test(name));
  if (rule) return rule.label;
  let cleaned = name
    .replace(/\s*[\(\[]?\s*(pp|pulang\s*pergi|pergi|berangkat|pulang)\s*[\)\]]?\s*/gi, ' ')
    .replace(/\s*-\s*(pp|pulang\s*pergi|pergi|berangkat|pulang)\s*$/gi, '')
    .trim();
  if (!cleaned.toLowerCase().startsWith('tiket')) {
    cleaned = 'Tiket ' + cleaned;
  }
  return cleaned || 'Tiket Perjalanan';
}

function addCustomCost() {
  if (typeof isTripToDki === 'function' && isTripToDki()) {
    openDkiTransportModal();
    return;
  }
  const row = document.createElement('div');
  row.className = 'custom-cost-row';
  row.dataset.kindAuto = '1';
  row.innerHTML = `
    <div class="custom-cost-top">
      <div class="custom-cost-field custom-cost-name-field">
        <label class="custom-cost-label">Nama Biaya</label>
        <input type="text" class="custom-cost-name" placeholder="Contoh: Grab, Tol, Tiket kapal, atau Bensin" oninput="detectCustomCostKind(this)">
      </div>
      <div class="custom-cost-field custom-cost-kind-field">
        <label class="custom-cost-label">Kategori</label>
        <div class="custom-kind" role="group" aria-label="Kelompok biaya">
          <button type="button" class="custom-kind-btn active" data-kind="other" aria-pressed="true" onclick="setCustomCostKind(this)">Biaya lain</button>
          <button type="button" class="custom-kind-btn" data-kind="tiket" aria-pressed="false" onclick="setCustomCostKind(this)">Tiket</button>
          <button type="button" class="custom-kind-btn" data-kind="transport" aria-pressed="false" onclick="setCustomCostKind(this)">Transport PP</button>
        </div>
      </div>
      <div class="custom-cost-field custom-cost-del-field">
        <label class="custom-cost-label custom-cost-del-label" aria-hidden="true">&nbsp;</label>
        <button class="btn btn-warn custom-cost-del-btn" type="button" onclick="removeCustomCostRow(this)">Hapus</button>
      </div>
    </div>
    <div class="custom-route">
      <span class="custom-route-title">Keterangan Rute (Opsional)</span>
      <div class="custom-route-fields">
        <label class="custom-route-field custom-route-pickup"><span class="custom-route-label-pickup">Titik jemput</span><input type="text" class="custom-cost-pickup" placeholder="Contoh: Stasiun Gambir"></label>
        <label class="custom-route-field custom-route-dropoff"><span class="custom-route-label-dropoff">Titik antar</span><input type="text" class="custom-cost-dropoff" placeholder="Contoh: Rumah"></label>
      </div>
    </div>
    <div class="custom-cost-assignees-box">
      <div class="custom-cost-assignees-header">
        <span class="custom-cost-assignees-title">Nominal Biaya per Pegawai</span>
        <span class="custom-cost-assignees-tip">Diisi sesuai pembagian biaya untuk masing-masing pegawai</span>
      </div>
      <div class="custom-cost-assignees"></div>
    </div>
  `;
  document.getElementById('customCostList').appendChild(row);
  renderCustomCostAssignments(row);
  updateCustomCostRouteFields(row);
}

function removeCustomCostRow(button) {
  button.closest('.custom-cost-row').remove();
  updateSbmWarnings();
}

function setCustomCostKind(button) {
  const row = button.closest('.custom-cost-row');
  row.dataset.kindAuto = '0';
  applyCustomCostKind(row, button.dataset.kind);
}

function detectCustomCostKind(input) {
  const row = input.closest('.custom-cost-row');
  if (row.dataset.kindAuto === '0') return;
  const value = input.value;
  const kind = TICKET_COST_RE.test(value) ? 'tiket' : TRANSPORT_COST_RE.test(value) ? 'transport' : 'other';
  applyCustomCostKind(row, kind);
}

function applyCustomCostKind(row, kind) {
  row.querySelectorAll('.custom-kind-btn').forEach(btn => {
    const active = btn.dataset.kind === kind;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  updateCustomCostRouteFields(row);
  updateSbmWarnings();
}

function updateCustomCostRouteFields(row) {
  const kind = row.querySelector('.custom-kind-btn.active')?.dataset.kind || 'other';
  const name = row.querySelector('.custom-cost-name')?.value || '';
  const isTicket = kind === 'tiket';
  const isToll = kind === 'transport' && TOLL_COST_RE.test(name);
  const pickupLabel = row.querySelector('.custom-route-label-pickup');
  const dropoffLabel = row.querySelector('.custom-route-label-dropoff');
  const pickupInput = row.querySelector('.custom-cost-pickup');
  const dropoffInput = row.querySelector('.custom-cost-dropoff');
  const dropoffField = row.querySelector('.custom-route-dropoff');
  const fields = row.querySelector('.custom-route-fields');
  const routeBox = row.querySelector('.custom-route');

  if (pickupLabel && dropoffLabel && pickupInput && dropoffInput) {
    if (isTicket) {
      pickupLabel.textContent = 'Keberangkatan';
      dropoffLabel.textContent = 'Kedatangan';
      pickupInput.placeholder = 'Contoh: Stasiun Gambir';
      dropoffInput.placeholder = 'Contoh: Bandung';
    } else if (isToll) {
      pickupLabel.textContent = 'Keterangan tol';
      pickupInput.placeholder = 'Contoh: Tol Cipularang';
    } else {
      pickupLabel.textContent = 'Titik jemput';
      dropoffLabel.textContent = 'Titik antar';
      pickupInput.placeholder = 'Contoh: Stasiun Gambir';
      dropoffInput.placeholder = 'Contoh: Rumah';
    }
  }

  if (dropoffField) dropoffField.style.display = isToll ? 'none' : '';
  if (fields) fields.classList.toggle('single', isToll);
  if (routeBox) {
    const hasRouteVal = !!(pickupInput?.value?.trim() || dropoffInput?.value?.trim());
    routeBox.style.display = (kind === 'other' && !hasRouteVal) ? 'none' : '';
  }
}

function formatCustomCostAmountInput(input, isBlur = true) {
  if (!isBlur && typeof isFormulaExpression === 'function' && isFormulaExpression(input.value)) {
    return;
  }
  const num = parseNumber(input.value);
  if (num > 0) {
    input.value = typeof rp === 'function' ? rp(num) : `Rp ${num}`;
  } else if (input.value.trim() !== '') {
    input.value = '';
  }
}

function renderCustomCostAssignments(row) {
  const assignments = row.querySelector('.custom-cost-assignees');
  let currentAmounts = {};
  try {
    currentAmounts = JSON.parse(row.dataset.amounts || '{}');
  } catch (error) {
    currentAmounts = {};
  }
  row.querySelectorAll('.custom-cost-amount').forEach(input => {
    const val = parseNumber(input.value);
    if (val > 0) {
      currentAmounts[input.dataset.employeeId] = val;
    }
  });
  row.dataset.amounts = JSON.stringify(currentAmounts);

  if (selectedEmpIds.size === 0) {
    assignments.innerHTML = '<div class="custom-cost-empty">Pilih pegawai di Langkah 1 untuk mengatur nominal per orang.</div>';
    return;
  }

  assignments.innerHTML = [...selectedEmpIds].map(id => {
    const emp = employees.find(employee => employee.id === id);
    const rawVal = currentAmounts[id];
    const numVal = parseNumber(rawVal);
    const displayVal = numVal > 0 ? (typeof rp === 'function' ? rp(numVal) : 'Rp ' + numVal) : '';
    return `
      <label class="custom-cost-assignee">
        <span title="${emp ? emp.nama : ''}">${emp ? emp.nama : ''}</span>
        <input type="text" class="custom-cost-amount" data-employee-id="${id}" placeholder="Rp 0" value="${displayVal}" oninput="formatCustomCostAmountInput(this, false); updateCustomCostAmount(this)" onblur="formatCustomCostAmountInput(this, true); updateCustomCostAmount(this)" aria-label="Biaya ${row.querySelector('.custom-cost-name')?.value || 'tambahan'} untuk ${emp ? emp.nama : ''}">
      </label>
    `;
  }).join('');
}

function updateCustomCostAmount(input) {
  const row = input.closest('.custom-cost-row');
  if (!row) return;
  let amounts = {};
  try {
    amounts = JSON.parse(row.dataset.amounts || '{}');
  } catch (error) {
    amounts = {};
  }
  const num = parseNumber(input.value);
  if (num > 0) {
    amounts[input.dataset.employeeId] = num;
  } else {
    delete amounts[input.dataset.employeeId];
  }
  row.dataset.amounts = JSON.stringify(amounts);
}

function refreshCustomCostAssignments() {
  document.querySelectorAll('.custom-cost-row').forEach(renderCustomCostAssignments);
}

function getCustomCosts() {
  return [...document.querySelectorAll('.custom-cost-row')].map(row => {
    const name = row.querySelector('.custom-cost-name')?.value.trim() || '';
    const kind = row.querySelector('.custom-kind-btn.active')?.dataset.kind || 'other';
    const isToll = kind === 'transport' && TOLL_COST_RE.test(name);
    return {
      name,
      kind,
      pickup: row.querySelector('.custom-cost-pickup')?.value.trim() || '',
      dropoff: isToll ? '' : row.querySelector('.custom-cost-dropoff')?.value.trim() || '',
      amounts: Object.fromEntries([...row.querySelectorAll('.custom-cost-amount')].map(input => [
        input.dataset.employeeId,
        Math.max(0, parseNumber(input.value) || 0)
      ]))
    };
  }).filter(item => item.name);
}

function updateSBMPreview() {
  const sbm = getSBM();
  const pv = document.getElementById('sbmPreview');
  if (!pv) return;
  if (!sbm) { pv.style.display = 'none'; return; }
  pv.style.display = 'block';
  const isKepSeribu = typeof isKepulauanSeribuTarget === 'function' ? isKepulauanSeribuTarget(sbm) : !!(sbm.isKepulauanSeribu || (sbm.sekitarJakarta && sbm.sekitarJakarta.id === 'kep_seribu'));
  const isDkiJakarta = sbm.provinsi === 'DKI JAKARTA';
  const isDkiNoUh = isDkiJakarta && !isKepSeribu;
  const multi = getMultiProvData();
  const cbUH = document.getElementById('cbUH');
  const isUHActive = !cbUH || cbUH.checked;

  const elUH = document.getElementById('sbm_uh');
  if (elUH) {
    if (isDkiNoUh) {
      elUH.textContent = `${rp(0)} (tidak dibayarkan)`;
    } else if (!isUHActive) {
      elUH.textContent = `${rp(0)} (tidak dipilih)`;
    } else if (multi && Array.isArray(multi.legs) && multi.legs.length) {
      const seenProv = new Set();
      const uhParts = [];
      multi.legs.forEach(l => {
        if (!l.sbm || seenProv.has(l.sbm.id)) return;
        seenProv.add(l.sbm.id);
        const uhRate = l.isKepSeribu ? 210000 : (l.isDkiNoUh ? 0 : (l.sbm.uh || 0));
        uhParts.push(`${rp(uhRate)} (${getProvShortName(l.sbm.provinsi)})`);
      });
      elUH.textContent = uhParts.length <= 2
        ? uhParts.join(' dan ')
        : `${uhParts.slice(0, -1).join(', ')} dan ${uhParts[uhParts.length - 1]}`;
    } else if (isKepSeribu) {
      elUH.textContent = rp(210000);
    } else {
      elUH.textContent = rp(sbm.uh);
    }
  }
  const elDiklat = document.getElementById('sbm_diklat');
  if (elDiklat) elDiklat.textContent = isDkiNoUh ? `${rp(0)} (tidak dibayarkan)` : (!isUHActive ? `${rp(0)} (tidak dipilih)` : rp(sbm.diklat || 110000));
  const elFullboard = document.getElementById('sbm_fullboard');
  if (elFullboard) elFullboard.textContent = isDkiNoUh ? `${rp(0)} (tidak dibayarkan)` : (!isUHActive ? `${rp(0)} (tidak dipilih)` : rp(sbm.fullboard || 130000));
  const isManualMakan = !!document.getElementById('cbTarifMakanManual')?.checked;
  const wrapDetail = document.getElementById('manualMealDetailWrap');
  const isDetailOpen = wrapDetail && wrapDetail.style.display !== 'none';
  const modeVal = document.getElementById('manualMakanMode')?.value || 'flat';
  const isDetailMode = modeVal === 'detail' || isDetailOpen;
  const manualMealEntries = isManualMakan ? getManualMealEntries() : [];
  const useDetail = isManualMakan && isDetailMode && manualMealEntries.length > 0;
  const manualMakanRate = parseNumber(document.getElementById('tarifMakan')?.value);
  const elMakan = document.getElementById('sbm_makan');
  if (elMakan) {
    if (isManualMakan) {
      if (useDetail) {
        const total = manualMealEntries.reduce((s, e) => s + e.price, 0);
        elMakan.textContent = `${rp(total)} (${manualMealEntries.length}x makan riil)`;
      } else {
        elMakan.textContent = `${rp(manualMakanRate)} (Manual)`;
      }
    } else {
      elMakan.textContent = rp(sbm.makan || 0);
    }
  }
  const elSnack = document.getElementById('sbm_snack');
  if (elSnack) elSnack.textContent = rp(sbm.snack || 0);
  const elH4 = document.getElementById('sbm_h4');
  if (elH4) elH4.textContent = isDkiNoUh ? `${rp(0)} (tidak ada/dalam kota)` : rp(sbm.h4);
  const elH3 = document.getElementById('sbm_h3');
  if (elH3) elH3.textContent = isDkiNoUh ? `${rp(0)} (tidak ada/dalam kota)` : rp(sbm.h3);

  if (sbm.isSekitarJakarta && sbm.sekitarJakarta) {
    document.getElementById('sbm_jkt').textContent = `${rp(sbm.jktPP)} (PP)`;
    document.getElementById('sbm_taxi').textContent = '- (termasuk rute PP)';
    document.getElementById('sbm_dpr').textContent = `${rp(sbm.dpr)} (PP: ${rp(sbm.dprOneWay)} x 2)`;
  } else {
    document.getElementById('sbm_jkt').textContent = sbm.jktPP ? rp(sbm.jktPP) : '(tidak ada/dalam kota)';
    document.getElementById('sbm_taxi').textContent = isDkiNoUh ? '- (dalam kota)' : (sbm.taxi ? rp(sbm.taxi) : '-');
    document.getElementById('sbm_dpr').textContent = isDkiJakarta ? `${rp(170000)} per hari (otomatis)` : '- (hanya DKI Jakarta)';
  }
  document.getElementById('sbm_tiket').textContent = sbm.tiket ? rp(sbm.tiket) : '(tidak ada tiket pesawat)';

  const isDkiTarget = isDkiNoUh || (multi && ((multi.sbm1 && multi.sbm1.provinsi === 'DKI JAKARTA') || (multi.sbm2 && multi.sbm2.provinsi === 'DKI JAKARTA')));
  const noteJkt = document.getElementById('noteJakartaDPR');
  if (noteJkt) {
    if (sbm.isSekitarJakarta && sbm.sekitarJakarta) {
      noteJkt.style.display = 'block';
      if (isKepSeribu) {
        noteJkt.innerHTML = `*Transport Jakarta &harr; ${sbm.sekitarJakarta.nama}: ${rp(sbm.dprOneWay)} (One Way) &times; 2 = <strong>${rp(sbm.dpr)} PP</strong> <span class="note-link">(PMK Hal 68 ↗)</span>. Uang Harian Dalam Kota Jakarta: <strong>${rp(sbm.uh || 210000)}/hari</strong>.`;
      } else {
        noteJkt.innerHTML = `*Transport Jakarta &harr; ${sbm.sekitarJakarta.nama}: ${rp(sbm.dprOneWay)} (One Way) &times; 2 = <strong>${rp(sbm.dpr)} PP</strong> <span class="note-link">(Cek PMK Hal 68 ↗)</span>`;
      }
      noteJkt.setAttribute('onclick', 'openPmkModal(68)');
      noteJkt.setAttribute('title', 'Klik untuk membuka dokumen resmi PMK Hal 68 (Transport Jakarta ke Daerah Sekitar)');
    } else if (isDkiTarget) {
      noteJkt.style.display = 'block';
      noteJkt.innerHTML = `*Khusus DKI Jakarta tidak mendapatkan uang harian. Tetapi, DPR yang dibayarkan sebesar Rp170.000 per hari <span class="note-link">(Cek PMK Hal 69 ↗)</span>`;
      noteJkt.setAttribute('onclick', 'openPmkModal(69)');
      noteJkt.setAttribute('title', 'Klik untuk membuka dokumen resmi PMK Hal 69');
    } else {
      noteJkt.style.display = 'none';
    }
  }
}

function escHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function updateSbmWarnings() {
  const box = document.getElementById('sbmWarnings');
  if (!box) return;
  const selected = [...selectedEmpIds];
  const cbHotel = document.getElementById('cbHotel').checked;
  const cbTiket = document.getElementById('cbTiket').checked;
  const customCosts = getCustomCosts();
  const items = [];

  if (cbHotel) {
    getHotelEntries().forEach(item => {
      if (item.price <= 0) return;
      item.employeeIds.forEach(id => {
        const emp = employees.find(e => e.id === id);
        const empSbm = getEmpSbm(id);
        if (!emp || !empSbm) return;
        const rate = getHotelRate(empSbm, emp.gol);
        if (rate && item.price > rate) {
          items.push({
            title: `Penginapan — ${item.name || 'Hotel'} (${emp.nama.split(',')[0]})`,
            text: `${rp(item.price)}/malam melebihi SBM Gol ${emp.gol} sebesar ${rp(item.price - rate)}. SBM ${rp(rate)}/malam.`
          });
        }
      });
    });
  }

  selected.forEach(id => {
    const emp = employees.find(e => e.id === id);
    const empSbm = getEmpSbm(id);
    if (!emp || !empSbm) return;
    const empHasDki = isEmpHasDkiNoUh(id);
    const dprBase = empHasDki ? 170000 * Math.max(1, getEmpDkiDays(id)) : 0;
    if (empSbm.dpr > 0 && (dprBase > 0 || customCosts.some(item => item.kind === 'transport'))) {
      const transportExtra = customCosts.reduce((total, item) => total + (item.kind === 'transport' ? item.amounts[String(id)] || 0 : 0), 0);
      const total = transportExtra; // DPR DKI dihitung per hari, tidak ikut batas PP
      if (total > empSbm.dpr) {
        const detailNote = empSbm.isSekitarJakarta ? ` (One Way ${rp(empSbm.dprOneWay)} x 2 PP)` : '';
        items.push({
          title: `Transport — ${emp.nama.split(',')[0]}`,
          text: `${rp(total)} melebihi SBM DPR ${rp(empSbm.dpr)}${detailNote} sebesar ${rp(total - empSbm.dpr)}.`
        });
      }
    }
  });

  const ticketGroups = new Map();
  const planeLabel = 'Tiket Pesawat';
  if (cbTiket) ticketGroups.set(planeLabel, []);
  customCosts.forEach(item => {
    if (item.kind !== 'tiket') return;
    const label = getTicketCostLabel(item.name);
    if (!ticketGroups.has(label)) ticketGroups.set(label, []);
    ticketGroups.get(label).push(item);
  });
  ticketGroups.forEach((list, label) => {
    selected.forEach(id => {
      const emp = employees.find(e => e.id === id);
      const empSbm = getEmpSbm(id);
      if (!emp || !empSbm || !(empSbm.tiket > 0)) return;
      const ticketExtra = list.reduce((total, item) => total + (item.amounts[String(id)] || 0), 0);
      const total = ticketExtra + (label === planeLabel && cbTiket ? empSbm.tiket : 0);
      if (total > empSbm.tiket) {
        items.push({
          sptjm: true,
          title: `${label} — ${emp.nama.split(',')[0]}`,
          text: `${rp(total)} melebihi SBM sebesar ${rp(total - empSbm.tiket)}.`
        });
      }
    });
  });

  if (!items.length) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  box.style.display = 'grid';
  box.innerHTML = items.map(item => `
    <div class="sbm-warning${item.sptjm ? ' is-sptjm' : ''}">
      <span class="sbm-warning-ico" aria-hidden="true">!</span>
      <div class="sbm-warning-body">
        <strong>${escHtml(item.title)}</strong>
        <span>${escHtml(item.text)}</span>
      </div>
      <span class="sbm-warning-badge${item.sptjm ? '' : ' is-soft'}">${item.sptjm ? 'Buatkan SPTJM' : 'Info SBM'}</span>
    </div>`).join('');
}

function syncTglSPD() {
  const tglST = document.getElementById('tglST').value;
  if (tglST) document.getElementById('tglSPD').value = tglST;
  if (typeof updateAllSpdSuffixLabels === 'function') updateAllSpdSuffixLabels();
}

function hitungLama() {
  const tgl1 = document.getElementById('tglBerangkat').value;
  const tgl2 = document.getElementById('tglKembali').value;
  if (!tgl1 || !tgl2) {
    if (typeof renderTripDates === 'function') renderTripDates();
    return;
  }
  const d1 = new Date(tgl1), d2 = new Date(tgl2);
  const diffDays = Math.round((d2 - d1) / 86400000) + 1;
  document.getElementById('lamaTugas').value = diffDays <= 0 ? 'Tanggal tidak valid' : `${diffDays} Hari`;
  const elHariMakan = document.getElementById('hariMakan');
  if (elHariMakan && !elHariMakan.value && diffDays > 0) {
    elHariMakan.placeholder = `${diffDays} (default)`;
  }
  const elHariSnack = document.getElementById('hariSnack');
  if (elHariSnack && !elHariSnack.value && diffDays > 0) {
    elHariSnack.placeholder = `${diffDays} (default)`;
  }
  const lblMultiTotal = document.getElementById('multiProvTotalLama');
  if (lblMultiTotal && diffDays > 0) {
    lblMultiTotal.textContent = `${diffDays} Hari`;
  }
  if (isMultiProvActive() && diffDays > 0) {
    const cols = getGlobalMultiLegCols();
    if (cols.length <= 2) {
      const el1 = document.getElementById('hariProvinsi1');
      const el2 = document.getElementById('hariProvinsi2');
      if (el1 && el2) {
        const d1 = parseInt(el1.value, 10) || 0;
        const d2 = parseInt(el2.value, 10) || 0;
        if (d1 <= 0 || d2 <= 0 || (d1 + d2 !== diffDays)) {
          el1.value = Math.max(1, Math.floor(diffDays / 2));
          el2.value = Math.max(1, diffDays - parseInt(el1.value, 10));
        }
      }
    }
    syncGlobalMultiDaysNote();
  }
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof refreshManualMealDayOptions === 'function') refreshManualMealDayOptions();
}

function getDays() {
  const tgl1 = document.getElementById('tglBerangkat').value;
  const tgl2 = document.getElementById('tglKembali').value;
  if (!tgl1 || !tgl2) return { days: 0, nights: 0 };
  const d1 = new Date(tgl1), d2 = new Date(tgl2);
  const days = Math.max(0, Math.round((d2 - d1) / 86400000) + 1);
  return { days, nights: Math.max(0, days - 1) };
}

const empTripSegments = new Map();

function daySpan(start, end) {
  if (!start || !end) return 0;
  return Math.max(0, Math.round((new Date(end) - new Date(start)) / 86400000) + 1);
}

function getEmpSegments(empId) {
  const custom = empTripSegments.get(empId);
  if (custom && custom.length) {
    return custom.filter(s => s.start && s.end).map(s => ({
      start: s.start,
      end: s.end < s.start ? s.start : s.end
    }));
  }
  const tgl1 = document.getElementById('tglBerangkat').value;
  const tgl2 = document.getElementById('tglKembali').value;
  return tgl1 && tgl2 ? [{ start: tgl1, end: tgl2 }] : [];
}

function getEmpDays(empId) {
  let days = 0, nights = 0;
  getEmpSegments(empId).forEach(seg => {
    const span = daySpan(seg.start, seg.end);
    days += span;
    nights += Math.max(0, span - 1);
  });
  return { days, nights };
}

function expandTripDays(segments) {
  const pad = n => String(n).padStart(2, '0');
  const days = new Set();
  segments.forEach(seg => {
    const cur = new Date(seg.start);
    const end = new Date(seg.end);
    while (cur <= end) {
      days.add(`${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`);
      cur.setDate(cur.getDate() + 1);
    }
  });
  return [...days].sort();
}

function formatTanggalList(isoDates) {
  const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const groups = [];
  isoDates.forEach(iso => {
    const d = new Date(iso);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.days.push(d.getDate());
    else groups.push({ key, days: [d.getDate()], month: months[d.getMonth()], year: d.getFullYear() });
  });
  return groups.map(g => `${g.days.join(', ')} ${g.month} ${g.year}`).join(', ');
}

