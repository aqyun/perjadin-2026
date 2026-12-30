// =====================================================================
// TRANSPORT LOKAL / DPR PERORANGAN (Rincian per Orang)
// =====================================================================
const UH_KDO_DEDUCTION = 170000;

function getUhFacilityRate(baseRate, facility) {
  const rate = Math.max(0, Math.round(Number(baseRate) || 0));
  if (facility === 'kdo' || facility === 'Menggunakan Kendaraan Dinas Operasional') {
    return Math.max(0, rate - UH_KDO_DEDUCTION);
  }
  if (facility === 'sewa' || facility === 'Sewa Kendaraan') {
    return Math.round(rate * 0.6);
  }
  return rate;
}

// Jumlah hari uang harian yang benar-benar dibayarkan (bisa lebih sedikit dari lama tugas di SPT,
// misal ada hari yang hanya pertanggungjawaban tiket). Kosong = semua hari.
function getUhPaidDays(cfg, tripDays) {
  const v = cfg && cfg.uhPaidDays;
  if (v === null || v === undefined || v === '') return tripDays;
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, tripDays) : tripDays;
}

function getMixedUhDayCounts(cfg, totalDays) {
  const legacyFacilityDays = Number(cfg.uhDaysKdo);
  const legacyDays = Number.isFinite(legacyFacilityDays) && legacyFacilityDays >= 0 ? legacyFacilityDays : 1;
  const hasSeparateRentalDays = cfg.uhDaysSewa !== undefined && cfg.uhDaysSewa !== null
    && Number.isFinite(Number(cfg.uhDaysSewa)) && Number(cfg.uhDaysSewa) >= 0;
  const legacyIsKdo = cfg.uhAlasan60 === 'Menggunakan Kendaraan Dinas Operasional';
  let daysKdo = hasSeparateRentalDays
    ? Math.max(0, Number(cfg.uhDaysKdo) || 0)
    : (legacyIsKdo ? legacyDays : 0);
  let daysSewa = hasSeparateRentalDays
    ? Number(cfg.uhDaysSewa)
    : (legacyIsKdo ? 0 : legacyDays);
  const tripDays = Math.max(0, Number(totalDays) || 0);
  if (daysKdo + daysSewa > tripDays) {
    daysSewa = Math.min(daysSewa, tripDays);
    daysKdo = Math.min(daysKdo, Math.max(0, tripDays - daysSewa));
  }
  const configuredFullDays = Number(cfg.uhDaysFull);
  const hasConfiguredFullDays = cfg.uhDaysFull !== undefined && cfg.uhDaysFull !== null
    && Number.isFinite(configuredFullDays) && configuredFullDays >= 0;
  const daysFull = hasConfiguredFullDays && (daysKdo + daysSewa + configuredFullDays === tripDays)
    ? configuredFullDays
    : Math.max(0, tripDays - daysKdo - daysSewa);

  return { daysKdo, daysSewa, daysFull };
}

function getUhLegKey(leg) {
  if (!leg || !leg.sbm) return '';
  return `${leg.sbm.id}|${leg.isKepSeribu ? 'kep' : ''}|${leg.isDkiNoUh ? 'dki0' : ''}`;
}

function getMultiProvMixedLegCounts(cfg, groupedUhLegs) {
  const saved = (cfg && cfg.uhMultiLegMixed && typeof cfg.uhMultiLegMixed === 'object')
    ? cfg.uhMultiLegMixed
    : null;
  const result = {};

  (groupedUhLegs || []).forEach(leg => {
    const key = getUhLegKey(leg);
    if (!key) return;
    const legDays = Math.max(0, Number(leg.days) || 0);
    if (leg.isDkiNoUh || legDays <= 0) {
      result[key] = { daysKdo: 0, daysSewa: 0, daysFull: 0 };
      return;
    }

    const entry = saved && saved[key];
    if (entry && typeof entry === 'object') {
      let daysKdo = Math.max(0, parseInt(entry.daysKdo, 10) || 0);
      let daysSewa = Math.max(0, parseInt(entry.daysSewa, 10) || 0);
      if (daysKdo + daysSewa > legDays) {
        daysSewa = Math.min(daysSewa, legDays);
        daysKdo = Math.min(daysKdo, Math.max(0, legDays - daysSewa));
      }
      const daysFull = Math.max(0, legDays - daysKdo - daysSewa);
      result[key] = { daysKdo, daysSewa, daysFull };
    } else {
      // Default per-provinsi: seluruh hari mandiri (100%) sampai user memilih hari KDO/sewa di provinsi terkait
      result[key] = { daysKdo: 0, daysSewa: 0, daysFull: legDays };
    }
  });

  return result;
}

function calculateMultiProvUhLegs(groupedUhLegs, cfg, jenisKeg, uhPercent, cbUH) {
  const safeCfg = cfg || {};
  const isMixedUh = uhPercent === 'custom';
  const supportsFacilityRule = jenisKeg !== 'diklat' && jenisKeg !== 'fullboard';
  const facility = safeCfg.uhAlasan60 || 'Sewa Kendaraan';
  const isKdoFacility = facility === 'Menggunakan Kendaraan Dinas Operasional';
  const facilityKeterangan = isKdoFacility
    ? 'Menggunakan Kendaraan Dinas Operasional, maka Uang Harian dikurangi transport lokal sebesar Rp170.000'
    : 'Sewa Kendaraan';

  const legBaseRates = groupedUhLegs.map(leg => {
    if (!leg.sbm || leg.isDkiNoUh) return 0;
    if (jenisKeg === 'diklat') return leg.sbm.diklat || 110000;
    if (jenisKeg === 'fullboard') return leg.sbm.fullboard || 130000;
    if (leg.isKepSeribu) return 210000;
    return leg.sbm.uh || 0;
  });

  const legBaseGrosses = groupedUhLegs.map((leg, idx) => Math.round(legBaseRates[idx] * leg.days));
  const baseGross = legBaseGrosses.reduce((sum, v) => sum + v, 0);

  const validNonDkiKeys = new Set(
    groupedUhLegs.filter(l => l.sbm && !l.isDkiNoUh).map(l => getUhLegKey(l))
  );
  const selectedFacilityKeys = Array.isArray(safeCfg.uhFacilityProvIds)
    ? safeCfg.uhFacilityProvIds.map(String).filter(k => validNonDkiKeys.has(k))
    : [];

  const mixedByLeg = getMultiProvMixedLegCounts(safeCfg, groupedUhLegs);
  const multiLegs = [];
  const uhMultiDisplayRows = [];
  const uhMultiLegDetails = [];

  let totalDaysKdo = 0;
  let totalDaysSewa = 0;
  let totalDaysFull = 0;
  let totalGrossKdo = 0;
  let totalGrossSewa = 0;
  let totalGrossFull = 0;

  groupedUhLegs.forEach((leg, idx) => {
    const legKey = getUhLegKey(leg);
    const provShort = leg.sbm
      ? (typeof getProvShortName === 'function' ? getProvShortName(leg.sbm.provinsi) : leg.sbm.provinsi)
      : '';
    const baseRate = legBaseRates[idx];
    const rateKdo = leg.isDkiNoUh ? 0 : getUhFacilityRate(baseRate, 'kdo');
    const rateSewa = leg.isDkiNoUh ? 0 : getUhFacilityRate(baseRate, 'sewa');
    const rateFull = leg.isDkiNoUh ? 0 : baseRate;

    let legGross = 0;
    let legDisplayRate = baseRate;
    let legTitle = buildMultiLegUhTitle(leg, jenisKeg, 1, facility);
    const breakdownRows = [];
    let legMixedCounts = { daysKdo: 0, daysSewa: 0, daysFull: leg.isDkiNoUh ? 0 : leg.days };
    let facilityAppliesHere = false;

    if (!cbUH) {
      legGross = 0;
      legDisplayRate = baseRate;
    } else if (leg.isDkiNoUh) {
      legGross = 0;
      legDisplayRate = 0;
      legTitle = buildMultiLegUhTitle(leg, jenisKeg, 1, facility);
      breakdownRows.push({
        legKey,
        provShort,
        title: legTitle,
        days: leg.days,
        uhRate: 0,
        uhGross: 0,
        keterangan: '',
        kind: 'dki0'
      });
    } else if (isMixedUh && supportsFacilityRule) {
      legMixedCounts = mixedByLeg[legKey] || { daysKdo: 0, daysSewa: 0, daysFull: leg.days };
      const grossKdo = Math.round(rateKdo * legMixedCounts.daysKdo);
      const grossSewa = Math.round(rateSewa * legMixedCounts.daysSewa);
      const grossFull = Math.round(rateFull * legMixedCounts.daysFull);
      legGross = grossKdo + grossSewa + grossFull;
      legDisplayRate = leg.days > 0 ? Math.round(legGross / leg.days) : baseRate;

      totalDaysKdo += legMixedCounts.daysKdo;
      totalDaysSewa += legMixedCounts.daysSewa;
      totalDaysFull += legMixedCounts.daysFull;
      totalGrossKdo += grossKdo;
      totalGrossSewa += grossSewa;
      totalGrossFull += grossFull;

      if (legMixedCounts.daysKdo > 0) {
        breakdownRows.push({
          legKey,
          provShort,
          title: provShort ? `Uang Harian (${provShort})` : 'Uang Harian',
          days: legMixedCounts.daysKdo,
          uhRate: rateKdo,
          uhGross: grossKdo,
          keterangan: 'Menggunakan Kendaraan Dinas Operasional, transport dikurangi transport lokal sebesar Rp170.000',
          kind: 'kdo'
        });
      }
      if (legMixedCounts.daysSewa > 0) {
        breakdownRows.push({
          legKey,
          provShort,
          title: provShort ? `Uang Harian 60% (${provShort})` : 'Uang Harian 60%',
          days: legMixedCounts.daysSewa,
          uhRate: rateSewa,
          uhGross: grossSewa,
          keterangan: 'Sewa Kendaraan',
          kind: 'sewa'
        });
      }
      if (legMixedCounts.daysFull > 0) {
        breakdownRows.push({
          legKey,
          provShort,
          title: provShort ? `Uang Harian (${provShort})` : 'Uang Harian',
          days: legMixedCounts.daysFull,
          uhRate: rateFull,
          uhGross: grossFull,
          keterangan: '',
          kind: 'full'
        });
      }
      if (!breakdownRows.length) {
        breakdownRows.push({
          legKey,
          provShort,
          title: legTitle,
          days: leg.days,
          uhRate: baseRate,
          uhGross: 0,
          keterangan: '',
          kind: 'full'
        });
      }
    } else if (Number(uhPercent) === 0.6 && supportsFacilityRule) {
      facilityAppliesHere = selectedFacilityKeys.includes(legKey);
      const appliedRate = facilityAppliesHere ? getUhFacilityRate(baseRate, facility) : baseRate;
      legGross = Math.round(appliedRate * leg.days);
      legDisplayRate = appliedRate;
      legTitle = buildMultiLegUhTitle(leg, jenisKeg, facilityAppliesHere ? 0.6 : 1, facility);
      breakdownRows.push({
        legKey,
        provShort,
        title: legTitle,
        days: leg.days,
        uhRate: appliedRate,
        uhGross: legGross,
        keterangan: facilityAppliesHere ? facilityKeterangan : '',
        kind: facilityAppliesHere ? (isKdoFacility ? 'kdo' : 'sewa') : 'full'
      });
    } else {
      legGross = Math.round(baseRate * leg.days);
      legDisplayRate = baseRate;
      legTitle = buildMultiLegUhTitle(leg, jenisKeg, 1, facility);
      const defaultKet = idx === 0
        ? (jenisKeg === 'fullboard' ? 'Paket Fullboard' : jenisKeg === 'diklat' ? 'Diklat / Pelatihan' : '')
        : '';
      breakdownRows.push({
        legKey,
        provShort,
        title: legTitle,
        days: leg.days,
        uhRate: baseRate,
        uhGross: legGross,
        keterangan: defaultKet,
        kind: 'full'
      });
    }

    uhMultiDisplayRows.push(...breakdownRows);
    multiLegs.push({
      legKey,
      sbm: leg.sbm,
      provShort,
      kota: (leg.kotas && leg.kotas.length ? leg.kotas.join(' dan ') : leg.kota) || '',
      days: leg.days,
      sbmUhRate: baseRate,
      uhRate: legDisplayRate,
      uhGross: legGross,
      title: legTitle,
      isDkiNoUh: !!leg.isDkiNoUh,
      facilityApplies: facilityAppliesHere,
      breakdownRows
    });
    uhMultiLegDetails.push({
      legKey,
      provId: leg.sbm ? leg.sbm.id : '',
      provShort,
      days: leg.days,
      isDkiNoUh: !!leg.isDkiNoUh,
      baseRate,
      rateKdo,
      rateSewa,
      rateFull,
      daysKdo: legMixedCounts.daysKdo,
      daysSewa: legMixedCounts.daysSewa,
      daysFull: legMixedCounts.daysFull,
      grossKdo: Math.round(rateKdo * legMixedCounts.daysKdo),
      grossSewa: Math.round(rateSewa * legMixedCounts.daysSewa),
      grossFull: Math.round(rateFull * legMixedCounts.daysFull),
      uhGross: legGross,
      facilityApplies: facilityAppliesHere
    });
  });

  const uhGross = multiLegs.reduce((sum, item) => sum + (item.uhGross || 0), 0);
  const effectivePercent = baseGross > 0 ? uhGross / baseGross : 0;

  return {
    multiLegs,
    uhMultiDisplayRows,
    uhMultiLegDetails,
    uhGross,
    effectivePercent,
    uhDaysKdo: totalDaysKdo,
    uhDaysSewa: totalDaysSewa,
    uhDaysFull: totalDaysFull,
    uhRateKdo: totalDaysKdo > 0 ? Math.round(totalGrossKdo / totalDaysKdo) : 0,
    uhRateSewa: totalDaysSewa > 0 ? Math.round(totalGrossSewa / totalDaysSewa) : 0,
    uhRateFull: totalDaysFull > 0 ? Math.round(totalGrossFull / totalDaysFull) : 0,
    uhGrossKdo: totalGrossKdo,
    uhGrossSewa: totalGrossSewa,
    uhGrossFull: totalGrossFull,
    selectedFacilityKeys
  };
}

function isGlobalTripOnlyDkiNoUh() {
  const kotaTujuan = typeof document !== 'undefined' ? (document.getElementById('kotaTujuan')?.value || '') : '';
  const sekitar = typeof getSbmSekitarJakarta === 'function' ? getSbmSekitarJakarta(kotaTujuan) : null;
  if (sekitar) {
    return false;
  }
  if (typeof isMultiProvActive === 'function' && isMultiProvActive()) {
    const multi = typeof getMultiProvData === 'function' ? getMultiProvData() : null;
    const legs = multi?.legs || [];
    if (legs.some(l => l && l.sbm && l.sbm.provinsi === 'DKI JAKARTA')) {
      return true;
    }
  }
  const id = parseInt(document.getElementById('provinsiTujuan')?.value);
  const sbm = (typeof sbmData !== 'undefined' && Array.isArray(sbmData)) ? (sbmData.find(s => s.id === id) || null) : null;
  return !!(sbm && sbm.provinsi === 'DKI JAKARTA');
}

function isTripToDki(empId) {
  if (empId !== undefined && empId !== null && empId !== '') {
    if (typeof isEmpOnlyDkiNoUh === 'function') {
      return isEmpOnlyDkiNoUh(Number(empId));
    }
  }
  if (typeof selectedEmpIds !== 'undefined' && selectedEmpIds && selectedEmpIds.size > 0 && typeof isEmpOnlyDkiNoUh === 'function') {
    return [...selectedEmpIds].every(id => isEmpOnlyDkiNoUh(id));
  }
  return isGlobalTripOnlyDkiNoUh();
}

function hasEmpDkiDpr(empId) {
  if (empId !== undefined && empId !== null && empId !== '') {
    if (typeof isEmpHasDkiNoUh === 'function') {
      return isEmpHasDkiNoUh(Number(empId));
    }
  }
  if (typeof selectedEmpIds !== 'undefined' && selectedEmpIds && selectedEmpIds.size > 0 && typeof isEmpHasDkiNoUh === 'function') {
    return [...selectedEmpIds].some(id => isEmpHasDkiNoUh(id));
  }
  return isGlobalTripOnlyDkiNoUh();
}

function openDkiTransportModal() {
  const overlay = document.getElementById('dkiTransportOverlay');
  if (overlay) {
    overlay.classList.add('is-open');
  } else {
    alert('⚠️ PERJALANAN DINAS DKI JAKARTA\n\nUntuk kegiatan perjalanan dinas di DKI Jakarta, komponen transport menggunakan tarif tetap Daftar Pengeluaran Riil (DPR) sebesar Rp 170.000 / orang / hari secara otomatis sesuai ketentuan SBM, sehingga tidak dapat ditambah atau diedit dengan rincian transport manual.');
  }
}

function closeDkiTransportModal() {
  const overlay = document.getElementById('dkiTransportOverlay');
  if (overlay) overlay.classList.remove('is-open');
}

function handleDkiTransportBackdrop(e) {
  if (e.target && e.target.id === 'dkiTransportOverlay') {
    closeDkiTransportModal();
  }
}

function getEmployeeTransports(empId) {
  const key = String(empId);
  if (!employeeTransports[key]) {
    employeeTransports[key] = [];
  }
  return employeeTransports[key];
}

function setEmployeeTransports(empId, list) {
  const key = String(empId);
  employeeTransports[key] = Array.isArray(list) ? list : [];
}

function clearEmployeeTransports() {
  employeeTransports = {};
}

function getTransportDateColor(empId, date = '') {
  const cfg = typeof getEmployeeCostConfig === 'function' ? getEmployeeCostConfig(empId) : null;
  if (!cfg) return '#fef3c7';
  if (date && cfg.transportDateColors && cfg.transportDateColors[date]) {
    return cfg.transportDateColors[date];
  }
  return cfg.transportDateColor || '#fef3c7';
}

function setTransportDateColor(empId, color) {
  const cfg = typeof getEmployeeCostConfig === 'function' ? getEmployeeCostConfig(empId) : null;
  if (!cfg) return;
  cfg.transportDateColor = color;
  cfg.isCustomized = true;
  setEmployeeCostConfig(empId, cfg);
  renderRincianTransportEditor(empId);
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof renderDPR === 'function') renderDPR();
}

function setTransportDateColorForDate(empId, date, color) {
  const cfg = typeof getEmployeeCostConfig === 'function' ? getEmployeeCostConfig(empId) : null;
  if (!cfg) return;
  if (!cfg.transportDateColors) cfg.transportDateColors = {};
  cfg.transportDateColors[date] = color;
  cfg.isCustomized = true;
  setEmployeeCostConfig(empId, cfg);
  renderRincianTransportEditor(empId);
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof renderDPR === 'function') renderDPR();
}

function renderRincianTransportEditor(targetEmpId) {
  const select = document.getElementById('rincianPegawai');
  const rowsContainer = document.getElementById('rincianTransportRows');
  const summaryEl = document.getElementById('rincianTransportSummary');
  if (!rowsContainer) return;

  const empId = targetEmpId !== undefined ? Number(targetEmpId) : ((select && select.value !== '') ? Number(select.value) : null);
  if (empId === null || isNaN(empId)) {
    rowsContainer.innerHTML = '';
    return;
  }

  // Jika tujuan DKI JAKARTA (seluruh tujuan pegawai ini di dalam kota DKI): Transport otomatis tarif tetap DPR Rp 170.000
  if (isTripToDki(empId)) {
    const hariDki = getEmpDkiDays(empId) || getEmpDays(empId).days || 1;
    const totalDki = 'Rp ' + (170000 * hariDki).toLocaleString('id-ID');
    rowsContainer.innerHTML = `
      <div class="emp-trans-dki-notice" style="background: linear-gradient(135deg, rgba(37,99,235,0.06), rgba(59,130,246,0.12)); border: 1.5px solid rgba(59,130,246,0.35); border-radius: 12px; padding: 18px 20px; margin: 10px 0;">
        <div style="display: flex; align-items: flex-start; gap: 14px;">
          <span style="font-size: 28px; line-height: 1;">🏛️</span>
          <div>
            <div style="font-weight: 700; font-size: 14px; color: #1e40af; margin-bottom: 5px;">Perjalanan Dinas Dalam Kota DKI Jakarta (Tarif Tetap DPR)</div>
            <p style="margin: 0 0 8px 0; font-size: 12.5px; color: #1e3a8a; line-height: 1.5;">
              Sesuai ketentuan SBM TA 2026, biaya transport kegiatan di DKI Jakarta telah ditetapkan berupa <strong>Daftar Pengeluaran Riil (DPR) sebesar Rp 170.000 / orang / hari</strong> secara otomatis.
            </p>
            <div style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; background: #dbeafe; color: #1e40af; padding: 4px 10px; border-radius: 6px;">
              🔒 Transport Terkunci: ${hariDki} hari × Rp 170.000 = ${totalDki}
            </div>
          </div>
        </div>
      </div>
    `;
    if (summaryEl) {
      summaryEl.innerHTML = `Transport DKI: <strong>${totalDki} (DPR Otomatis)</strong>`;
    }
    return;
  }

  const emp = employees.find(e => e.id === empId);
  const list = getEmployeeTransports(empId);
  let total = 0;

  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
  const isSekitar = sbm && sbm.isSekitarJakarta && sbm.sekitarJakarta;
  const sekitarBannerHtml = isSekitar ? `
    <div class="emp-trans-sekitar-banner">
      <div class="emp-trans-sekitar-text">
        <span class="sekitar-label">🚆 SBM Transport Jakarta &harr; ${sbm.sekitarJakarta.nama} (PP):</span>
        <span class="sekitar-detail">Tarif SBM One Way <strong>${rp(sbm.dprOneWay)}</strong> &times; 2 = Maks DPR <strong>${rp(sbm.dpr)} PP</strong></span>
      </div>
      <div class="emp-trans-sekitar-actions">
        <button type="button" class="btn-isi-sbm-pp" onclick="addSekitarJakartaTransportPreset()" title="Isi otomatis 1 baris transport tarif penuh SBM (${rp(sbm.dpr)})">+ Isi SBM PP (${rp(sbm.dpr)})</button>
        <button type="button" class="btn-pmk-hal-link" onclick="openPmkModal(68)" title="Cek Dokumen Resmi PMK Hal 68">PMK Hal 68 ↗</button>
      </div>
    </div>
  ` : '';

  const currentColor = getTransportDateColor(empId);
  const colorToolbarHtml = `
    <div class="transport-toolbar-row">
      <div class="transport-color-picker-wrap">
        <span class="trans-toolbar-label">🎨 Warna Header Tanggal (DPR):</span>
        <div class="trans-color-presets">
          <button type="button" class="trans-color-swatch ${currentColor==='#fef3c7'?'active':''}" style="background:#fef3c7" onclick="setTransportDateColor('${empId}', '#fef3c7')" title="Kuning Lembut"></button>
          <button type="button" class="trans-color-swatch ${currentColor==='#e0f2fe'?'active':''}" style="background:#e0f2fe" onclick="setTransportDateColor('${empId}', '#e0f2fe')" title="Biru Lembut"></button>
          <button type="button" class="trans-color-swatch ${currentColor==='#f1f5f9'?'active':''}" style="background:#f1f5f9" onclick="setTransportDateColor('${empId}', '#f1f5f9')" title="Abu-abu Lembut"></button>
          <button type="button" class="trans-color-swatch ${currentColor==='#dcfce7'?'active':''}" style="background:#dcfce7" onclick="setTransportDateColor('${empId}', '#dcfce7')" title="Hijau Lembut"></button>
          <button type="button" class="trans-color-swatch ${currentColor==='#ede9fe'?'active':''}" style="background:#ede9fe" onclick="setTransportDateColor('${empId}', '#ede9fe')" title="Ungu Lembut"></button>
          <button type="button" class="trans-color-swatch ${currentColor==='#ffffff'?'active':''}" style="background:#ffffff; border:1px solid #cbd5e1;" onclick="setTransportDateColor('${empId}', '#ffffff')" title="Putih/Tanpa Warna"></button>
          <label class="trans-color-custom-btn" title="Pilih warna kustom bebas">
            <input type="color" value="${currentColor}" onchange="setTransportDateColor('${empId}', this.value)">
            <span>Kustom</span>
          </label>
        </div>
      </div>
      <div class="trans-hint-text">
        <small style="color:var(--text-muted, #64748b);">💡 Baris dengan tanggal sama akan otomatis dikelompokkan</small>
      </div>
    </div>
  `;

  if (list.length === 0) {
    rowsContainer.innerHTML = sekitarBannerHtml + colorToolbarHtml + `
      <div class="emp-trans-empty">
        Belum ada rincian transport untuk ${emp ? emp.nama.split(',')[0] : 'pegawai ini'}.
        Gunakan tombol <strong>+ Grab</strong>, <strong>+ Gojek</strong>, <strong>+ MRT</strong>, <strong>+ KRL</strong>, dll. di atas atau klik <strong>Tambah Baris Transport</strong>.
      </div>`;
  } else {
    rowsContainer.innerHTML = sekitarBannerHtml + colorToolbarHtml + list.map((item, idx) => {
      total += (item.amount || 0);
      const dispAmount = item.amount > 0 ? (typeof rp === 'function' ? rp(item.amount) : 'Rp ' + item.amount) : '';
      return `
        <div class="emp-trans-row" data-idx="${idx}">
          <div class="emp-trans-col emp-trans-date-col">
            <label class="emp-trans-label">Tanggal</label>
            <input type="date" class="emp-trans-date" value="${item.date || ''}" onchange="onEmployeeTransportRowChange(this, ${idx}, true)" oninput="onEmployeeTransportRowChange(this, ${idx}, false)">
          </div>
          <div class="emp-trans-col emp-trans-name-col">
            <label class="emp-trans-label">Jenis / Moda</label>
            <input type="text" class="emp-trans-name" placeholder="Grab, MRT, Tol..." value="${typeof escHtml === 'function' ? escHtml(item.name || '') : (item.name || '')}" list="listTransportPresets" oninput="onEmployeeTransportRowChange(this, ${idx}, false)" onblur="onEmployeeTransportRowChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-pickup-col">
            <label class="emp-trans-label">Titik Jemput</label>
            <input type="text" class="emp-trans-pickup" placeholder="Contoh: Rumah / Stasiun Gambir" value="${typeof escHtml === 'function' ? escHtml(item.pickup || '') : (item.pickup || '')}" oninput="onEmployeeTransportRowChange(this, ${idx}, false)" onblur="onEmployeeTransportRowChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-dropoff-col">
            <label class="emp-trans-label">Titik Antar</label>
            <input type="text" class="emp-trans-dropoff" placeholder="Contoh: Stasiun Halim / Kantor" value="${typeof escHtml === 'function' ? escHtml(item.dropoff || '') : (item.dropoff || '')}" oninput="onEmployeeTransportRowChange(this, ${idx}, false)" onblur="onEmployeeTransportRowChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-amount-col">
            <label class="emp-trans-label">Biaya / Tarif (Rp)</label>
            <input type="text" class="emp-trans-amount" placeholder="Rp 0" value="${dispAmount}" onfocus="this.select()" oninput="onEmployeeTransportRowChange(this, ${idx}, false)" onblur="onEmployeeTransportRowChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-del-col">
            <label class="emp-trans-label">&nbsp;</label>
            <button type="button" class="btn btn-warn emp-trans-del-btn" onclick="removeEmployeeTransportRow(${idx})">Hapus</button>
          </div>
        </div>
      `;
    }).join('');
  }

  if (summaryEl) {
    const sbmDprLimit = (sbm && sbm.dpr > 0) ? sbm.dpr : 0;
    const limitLabel = sbmDprLimit > 0 ? ` <span style="font-weight: normal; color: #64748b;">(Maks SBM: ${typeof rp === 'function' ? rp(sbmDprLimit) : 'Rp ' + sbmDprLimit} PP)</span>` : '';
    summaryEl.innerHTML = `Total Transport: <strong>${typeof rp === 'function' ? rp(total) : 'Rp ' + total}</strong>${limitLabel}`;
  }
}

function addSekitarJakartaTransportPreset() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') {
    alert('Silakan pilih pegawai terlebih dahulu pada daftar pegawai di atas.');
    return;
  }
  const empId = Number(select.value);
  if (isNaN(empId)) return;
  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
  if (!sbm || !sbm.isSekitarJakarta) return;
  const list = getEmployeeTransports(empId);
  const lastDate = (list.length > 0 && list[list.length - 1].date)
    ? list[list.length - 1].date
    : (document.getElementById('tglBerangkat')?.value || '');
  const kotaAsal = document.getElementById('cfg_kotaAsal')?.value || 'Jakarta';

  const currentTotal = list.reduce((sum, it) => sum + (it.amount || 0), 0);
  const remainingPagu = Math.max(0, sbm.dpr - currentTotal);
  const amountToFill = list.length === 0 ? sbm.dpr : remainingPagu;

  list.push({
    id: 't_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    date: lastDate,
    name: `Transport ${kotaAsal} - ${sbm.sekitarJakarta.nama} (PP)`,
    pickup: 'Rumah / Kantor',
    dropoff: `Lokasi Tugas (${sbm.sekitarJakarta.nama})`,
    amount: amountToFill
  });
  setEmployeeTransports(empId, list);
  renderRincianTransportEditor(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
}

function onKotaTujuanChange() {
  const val = (document.getElementById('kotaTujuan')?.value || '').trim();
  const sekitar = typeof getSbmSekitarJakarta === 'function' ? getSbmSekitarJakarta(val) : null;
  if (sekitar) {
    const provSel = document.getElementById('provinsiTujuan');
    if (provSel && String(provSel.value) !== String(sekitar.provId)) {
      provSel.value = sekitar.provId;
      if (typeof changeProvince === 'function') {
        changeProvince();
        return;
      }
    }
  }
  if (typeof updateSBMPreview === 'function') updateSBMPreview();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof renderTripDates === 'function') renderTripDates();
  if (typeof renderRincianTransportEditor === 'function') {
    const sel = document.getElementById('rincianPegawai');
    if (sel && sel.value) renderRincianTransportEditor(sel.value);
  }
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof renderDPR === 'function') renderDPR();
}

function addEmployeeTransportPreset(presetName) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') {
    alert('Silakan pilih pegawai terlebih dahulu pada daftar pegawai di atas.');
    return;
  }
  const empId = Number(select.value);
  if (isNaN(empId)) {
    alert('Silakan pilih pegawai terlebih dahulu pada daftar pegawai di atas.');
    return;
  }
  if (isTripToDki(empId)) {
    openDkiTransportModal();
    return;
  }
  addEmployeeTransportRow(presetName);
}

function addEmployeeTransportRow(presetName = '') {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') {
    alert('Silakan pilih pegawai terlebih dahulu pada daftar pegawai di atas.');
    return;
  }
  const empId = Number(select.value);
  if (isNaN(empId)) {
    alert('Silakan pilih pegawai terlebih dahulu pada daftar pegawai di atas.');
    return;
  }
  if (isTripToDki(empId)) {
    openDkiTransportModal();
    return;
  }
  const list = getEmployeeTransports(empId);
  const lastDate = (list.length > 0 && list[list.length - 1].date)
    ? list[list.length - 1].date
    : (document.getElementById('tglBerangkat')?.value || '');
  list.push({
    id: 't_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    date: lastDate,
    name: presetName,
    pickup: '',
    dropoff: '',
    amount: 0
  });
  setEmployeeTransports(empId, list);
  renderRincianTransportEditor(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
}

function removeEmployeeTransportRow(idx) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;
  const list = getEmployeeTransports(empId);
  if (list[idx]) {
    list.splice(idx, 1);
    setEmployeeTransports(empId, list);
    renderRincianTransportEditor(empId);
    renderRincianCockpit(empId);
    renderRincianEmpPills();
    if (typeof renderRincian === 'function') renderRincian();
    if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  }
}

function onEmployeeTransportRowChange(el, idx, isBlur = false) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;
  const list = getEmployeeTransports(empId);
  const row = el.closest ? el.closest('.emp-trans-row') : el.parentElement?.closest('.emp-trans-row');
  if (!row || !list[idx]) return;

  const dateVal = row.querySelector('.emp-trans-date')?.value || '';
  const nameVal = row.querySelector('.emp-trans-name')?.value || '';
  const pickupVal = row.querySelector('.emp-trans-pickup')?.value || '';
  const dropoffVal = row.querySelector('.emp-trans-dropoff')?.value || '';
  let amountVal = (typeof parseNumber === 'function' ? parseNumber(row.querySelector('.emp-trans-amount')?.value) : Number(row.querySelector('.emp-trans-amount')?.value)) || 0;

  list[idx].date = dateVal;
  list[idx].name = nameVal;
  list[idx].pickup = pickupVal;
  list[idx].dropoff = dropoffVal;
  list[idx].amount = amountVal;
  setEmployeeTransports(empId, list);

  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);

  if (isBlur) {
    if (sbm && sbm.dpr > 0) {
      const maxDpr = sbm.dpr;
      const otherRowsTotal = list.reduce((sum, item, i) => i === idx ? sum : sum + (item.amount || 0), 0);
      const maxAllowedForRow = Math.max(0, maxDpr - otherRowsTotal);

      if (amountVal > maxAllowedForRow) {
        amountVal = maxAllowedForRow;
        list[idx].amount = maxAllowedForRow;
        setEmployeeTransports(empId, list);
        const amtInput = row.querySelector('.emp-trans-amount');
        if (amtInput) amtInput.value = maxAllowedForRow > 0 ? (typeof rp === 'function' ? rp(maxAllowedForRow) : `Rp ${maxAllowedForRow}`) : '';

        const areaName = sbm.isSekitarJakarta ? `rute Jakarta &harr; ${sbm.sekitarJakarta.nama} (PP)` : (typeof formatProvinsi === 'function' ? formatProvinsi(sbm.provinsi) : sbm.provinsi);
        const detailCalculation = sbm.isSekitarJakarta ? ` (One Way ${typeof rp === 'function' ? rp(sbm.dprOneWay) : sbm.dprOneWay} &times; 2 = ${typeof rp === 'function' ? rp(maxDpr) : maxDpr} PP sesuai PMK SBM Hal 68)` : '';

        openSbmLimitModal({
          title: 'Melebihi Batas SBM Transport / DPR',
          component: 'Biaya Transportasi',
          maxRate: maxDpr,
          provName: sbm.provinsi,
          msg: `Total biaya transport/DPR untuk pegawai ini pada <strong>${areaName}</strong> tidak boleh melebihi batas SBM DPR sebesar <strong>${typeof rp === 'function' ? rp(maxDpr) : 'Rp ' + maxDpr}</strong>${detailCalculation}. Nilai baris ini otomatis disesuaikan ke sisa pagu maksimal (<strong>${typeof rp === 'function' ? rp(maxAllowedForRow) : 'Rp ' + maxAllowedForRow}</strong>).`
        });
      }
    }
    const amtInput = row.querySelector('.emp-trans-amount');
    if (amtInput) {
      if (amountVal > 0) amtInput.value = typeof rp === 'function' ? rp(amountVal) : `Rp ${amountVal}`;
      else if (typeof isFormulaExpression === 'function' && isFormulaExpression(amtInput.value)) amtInput.value = '';
    }
    if (typeof renderRincian === 'function') renderRincian();
    if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  }

  const summaryEl = document.getElementById('rincianTransportSummary');
  if (summaryEl) {
    const total = list.reduce((sum, it) => sum + (it.amount || 0), 0);
    const limitLabel = (sbm && sbm.dpr > 0) ? ` <span style="font-weight: normal; color: #64748b;">(Maks SBM: ${typeof rp === 'function' ? rp(sbm.dpr) : 'Rp ' + sbm.dpr} PP)</span>` : '';
    summaryEl.innerHTML = `Total Transport: <strong>${typeof rp === 'function' ? rp(total) : 'Rp ' + total}</strong>${limitLabel}`;
  }

  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

function getHotelRate(sbm, gol) {
  if (!sbm) return 0;
  if (gol.startsWith('IV')) return sbm.h4;
  if (gol === 'I' || gol === 'II') return sbm.h2;
  return sbm.h3; // Gol III, IX, VIII, VII, dll → rate Eselon IV/Gol III
}

function buildMultiLegUhTitle(leg, jenisKeg, uhPercent, uhAlasan60) {
  const provShort = leg.sbm ? (typeof getProvShortName === 'function' ? getProvShortName(leg.sbm.provinsi) : leg.sbm.provinsi) : '';
  if (leg.isDkiNoUh) {
    return provShort ? `Uang Harian (${provShort}) — Tidak Dibayarkan` : 'Uang Harian (DKI Jakarta) — Tidak Dibayarkan';
  }
  let base = 'Uang Harian';
  if (jenisKeg === 'diklat') base = 'Uang Harian Diklat';
  else if (jenisKeg === 'fullboard') base = 'Uang Harian Fullboard';
  else if (Number(uhPercent) === 0.6 && uhAlasan60 !== 'Menggunakan Kendaraan Dinas Operasional') base = 'Uang Harian 60%';
  return provShort ? `${base} (${provShort})` : base;
}

function groupUhLegsByProvince(legs) {
  const groups = [];
  const keyIndex = new Map();
  legs.forEach(leg => {
    if (!leg || !leg.sbm) return;
    const key = `${leg.sbm.id}|${leg.isKepSeribu ? 'kep' : ''}|${leg.isDkiNoUh ? 'dki0' : ''}`;
    if (keyIndex.has(key)) {
      const target = groups[keyIndex.get(key)];
      target.days += (leg.days || 0);
      if (leg.kota && !target.kotas.includes(leg.kota)) target.kotas.push(leg.kota);
    } else {
      keyIndex.set(key, groups.length);
      groups.push({
        sbm: leg.sbm,
        kota: leg.kota || '',
        kotas: leg.kota ? [leg.kota] : [],
        days: leg.days || 0,
        isKepSeribu: !!leg.isKepSeribu,
        isDki: !!leg.isDki,
        isDkiNoUh: !!leg.isDkiNoUh
      });
    }
  });
  return groups;
}

function hitungBiaya(emp) {
  const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(emp.id) : [];
  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(emp.id) : getSBM();
  const cfg = getEmployeeCostConfig(emp.id);

  // Tickets for this employee
  const employeeTickets = (cfg.tickets || []).map((t, idx) => ({ t, idx })).filter(({ t }) => t && t.amount > 0).map(({ t, idx }) => ({
    ticketId: t.id || `tkt_idx_${idx}`,
    name: t.name || 'Tiket Perjalanan',
    code: String(t.code || '').trim(),
    amount: t.amount,
    isTransport: false,
    isTicket: true,
    pickup: '',
    dropoff: t.route || ''
  }));

  // Individual Transports for this employee
  const indTransports = (getEmployeeTransports(emp.id) || [])
    .filter(t => t && t.name && t.amount > 0)
    .map(t => ({
      name: t.name,
      amount: t.amount,
      isTransport: true,
      isTicket: false,
      pickup: t.pickup || '',
      dropoff: t.dropoff || '',
      date: t.date || '',
      oneWay: t.amountBatas && t.amount === t.amountBatas ? t.amountBatas : 0
    }));

  // Global custom costs (if any configured from customCostList)
  const globalCustomCosts = (typeof getCustomCosts === 'function' ? getCustomCosts() : []).map(item => ({
    name: item.name,
    amount: (item.amounts && item.amounts[emp.id]) ? item.amounts[emp.id] : 0,
    isTransport: item.kind === 'transport',
    isTicket: item.kind === 'tiket',
    pickup: item.pickup,
    dropoff: item.dropoff
  })).filter(c => c.amount > 0);

  const isKepSeribuPrimary = sbm ? (typeof isKepulauanSeribuTarget === 'function' ? isKepulauanSeribuTarget(sbm, legs[0]?.kota) : !!(sbm.isKepulauanSeribu || (sbm.sekitarJakarta && sbm.sekitarJakarta.id === 'kep_seribu'))) : false;
  const isDkiJakartaPrimary = !!(sbm && sbm.provinsi === 'DKI JAKARTA');
  const isEmpOnlyDki = legs.length > 0 ? legs.every(l => l.isDkiNoUh) : (isDkiJakartaPrimary && !isKepSeribuPrimary);
  const isEmpHasDki = legs.length > 0 ? legs.some(l => l.isDkiNoUh) : isEmpOnlyDki;

  const allowedTransports = isEmpOnlyDki ? [] : indTransports;
  const allowedGlobals = isEmpOnlyDki ? globalCustomCosts.filter(c => !c.isTransport) : globalCustomCosts;

  const customCosts = [...allowedGlobals, ...employeeTickets, ...allowedTransports];
  const customTotal = customCosts.reduce((total, item) => total + item.amount, 0);

  const jenisKeg = cfg.jenisKeg || document.getElementById('jenisKegiatan')?.value || 'biasa';
  const resolveRefundAllocation = (activeKey, listKey, amountKey, noteKey, maxBudget) => {
    if (!cfg[activeKey] || maxBudget <= 0) return { total: 0, items: [], note: '' };
    const list = Array.isArray(cfg[listKey]) && cfg[listKey].length > 0
      ? cfg[listKey]
      : (Number(cfg[amountKey]) > 0 ? [{ note: cfg[noteKey] || '', amount: Number(cfg[amountKey]) || 0 }] : []);
    let remaining = Math.max(0, maxBudget);
    const items = [];
    list.forEach(entry => {
      if (remaining <= 0) return;
      const amt = Math.min(remaining, Math.max(0, Number(entry.amount) || 0));
      if (amt <= 0) return;
      items.push({
        targetKey: String(entry.targetKey || '').trim(),
        targetLabel: String(entry.targetLabel || '').trim(),
        note: String(entry.note || '').trim(),
        amount: amt
      });
      remaining -= amt;
    });
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    const note = items.map(item => item.note).filter(Boolean).join(', ');
    return { total, items, note };
  };

  if (!sbm && !legs.some(l => l.sbm)) {
    const ticketGrossOnly = customCosts.filter(c => c.isTicket).reduce((sum, c) => sum + (c.amount || 0), 0);
    const ticketRef = resolveRefundAllocation('ticketRefundActive', 'ticketRefunds', 'ticketRefundAmount', 'ticketRefundNote', ticketGrossOnly);
    return {
      uh: 0,
      uhGross: 0,
      uhBaseRate: 0,
      uhTitle: 'Uang Harian',
      effectivePercent: 1,
      jenisKeg,
      isMealManual: cfg.mealMode === 'manual',
      mealDeduction: 0,
      snackDeduction: 0,
      mealRate: 0,
      mealCount: 0,
      snackRate: 0,
      snackCount: 0,
      hotel: 0,
      hotelGross: 0,
      hotelRefund: 0,
      hotelRefundItems: [],
      hotelRefundNote: '',
      hotelDetails: [],
      representatif: 0,
      representatifRate: 0,
      dpr: 0,
      tiket: 0,
      ticketGross: ticketGrossOnly,
      ticketRefund: ticketRef.total,
      ticketRefundItems: ticketRef.items,
      ticketNet: Math.max(0, ticketGrossOnly - ticketRef.total),
      ticketRefundNote: ticketRef.note,
      customCosts,
      total: Math.max(0, customTotal - ticketRef.total)
    };
  }

  const { days, nights } = getEmpDays(emp.id);
  const uhPaid = getUhPaidDays(cfg, days);
  const cbUH = cfg.uhActive;
  const cbHotel = cfg.hotelActive;
  const uhPercent = cfg.uhPercent ?? (document.getElementById('uhPersentase')?.value || 1);
  const isMixedUh = (uhPercent === 'custom');
  const isDkiJakarta = isEmpOnlyDki;
  const isKepSeribu = isKepSeribuPrimary;
  const isDkiNoUh = isEmpOnlyDki;

  let uhBaseRate = 0;
  let uhTitle = '';
  let effectivePercent = 1;
  let uhDaysKdo = 0;
  let uhDaysSewa = 0;
  let uhDaysFull = 0;
  let uhRateKdo = 0;
  let uhRateSewa = 0;
  let uhRateFull = 0;
  let uhGrossKdo = 0;
  let uhGrossSewa = 0;
  let uhGrossFull = 0;
  let uhGrossFacility = null;

  if (isDkiNoUh) {
    uhBaseRate = 0;
    uhTitle = 'Uang Harian DKI (Tidak Dibayarkan)';
    effectivePercent = 0;
  } else if (jenisKeg === 'diklat') {
    uhBaseRate = sbm ? (sbm.diklat || 110000) : 110000;
    uhTitle = 'Uang Harian Diklat';
    effectivePercent = 1;
  } else if (jenisKeg === 'fullboard') {
    uhBaseRate = sbm ? (sbm.fullboard || 130000) : 130000;
    uhTitle = 'Uang Harian Fullboard';
    effectivePercent = 1;
  } else {
    uhBaseRate = isKepSeribu ? 210000 : (sbm ? sbm.uh : 0);
    if (isMixedUh) {
      const mixedDays = getMixedUhDayCounts(cfg, uhPaid);
      uhDaysKdo = mixedDays.daysKdo;
      uhDaysSewa = mixedDays.daysSewa;
      uhDaysFull = mixedDays.daysFull;

      uhRateKdo = getUhFacilityRate(uhBaseRate, 'kdo');
      uhRateSewa = getUhFacilityRate(uhBaseRate, 'sewa');
      uhRateFull = uhBaseRate;
      uhGrossKdo = Math.round(uhRateKdo * uhDaysKdo);
      uhGrossSewa = Math.round(uhRateSewa * uhDaysSewa);
      uhGrossFull = Math.round(uhRateFull * uhDaysFull);

      const totalGross = uhGrossKdo + uhGrossSewa + uhGrossFull;
      effectivePercent = (uhPaid > 0 && uhBaseRate > 0) ? (totalGross / (uhBaseRate * uhPaid)) : 0.8;
      uhTitle = `Uang Harian Campuran (${uhDaysKdo}h KDO, ${uhDaysSewa}h sewa, ${uhDaysFull}h mandiri)`;
    } else if (Number(uhPercent) === 0.6) {
      const facility = cfg.uhAlasan60 || 'Sewa Kendaraan';
      const facilityRate = getUhFacilityRate(uhBaseRate, facility);
      uhGrossFacility = Math.round(facilityRate * uhPaid);
      effectivePercent = uhBaseRate > 0 ? facilityRate / uhBaseRate : 0;
      uhTitle = facility === 'Menggunakan Kendaraan Dinas Operasional'
        ? 'Uang Harian'
        : 'Uang Harian 60%';
    } else {
      effectivePercent = 1;
      uhTitle = 'Uang Harian';
    }
  }

  let sisaUh = uhPaid;
  // Bila hari UH dikurangi, pemotongan diambil dari tujuan/provinsi paling akhir
  const groupedUhLegs = groupUhLegsByProvince(legs).map(leg => {
    if (uhPaid >= days) return leg;
    const pakai = Math.min(sisaUh, Math.max(0, Number(leg.days) || 0));
    sisaUh -= pakai;
    return { ...leg, days: pakai };
  });
  const effectiveSingleDays = uhPaid < days ? uhPaid
    : (groupedUhLegs.length === 1 ? Math.max(days, groupedUhLegs[0].days) : days);
  const isMultiProv = groupedUhLegs.length >= 2;
  let multiLegs = [];
  let uhMultiDisplayRows = [];
  let uhMultiLegDetails = [];
  let uhSelectedFacilityKeys = [];

  if (isMultiProv) {
    const mpCalc = calculateMultiProvUhLegs(groupedUhLegs, cfg, jenisKeg, uhPercent, cbUH);
    multiLegs = mpCalc.multiLegs;
    uhMultiDisplayRows = mpCalc.uhMultiDisplayRows;
    uhMultiLegDetails = mpCalc.uhMultiLegDetails;
    uhSelectedFacilityKeys = mpCalc.selectedFacilityKeys;
    effectivePercent = mpCalc.effectivePercent;

    if (isMixedUh && jenisKeg !== 'diklat' && jenisKeg !== 'fullboard') {
      uhDaysKdo = mpCalc.uhDaysKdo;
      uhDaysSewa = mpCalc.uhDaysSewa;
      uhDaysFull = mpCalc.uhDaysFull;
      uhRateKdo = mpCalc.uhRateKdo;
      uhRateSewa = mpCalc.uhRateSewa;
      uhRateFull = mpCalc.uhRateFull;
      uhGrossKdo = mpCalc.uhGrossKdo;
      uhGrossSewa = mpCalc.uhGrossSewa;
      uhGrossFull = mpCalc.uhGrossFull;
    }
  }

  const uhGross = isMultiProv
    ? multiLegs.reduce((sum, item) => sum + (item.uhGross || 0), 0)
    : (cbUH && !isDkiNoUh ? (isMixedUh && jenisKeg !== 'diklat' && jenisKeg !== 'fullboard'
      ? (uhGrossKdo + uhGrossSewa + uhGrossFull)
      : (uhGrossFacility !== null
        ? Math.round(getUhFacilityRate(uhBaseRate, cfg.uhAlasan60 || 'Sewa Kendaraan') * effectiveSingleDays)
        : Math.round(uhBaseRate * effectiveSingleDays * effectivePercent))) : 0);

  const hasKonsumsi = cbUH && cfg.hasKonsumsi;
  const isMealManual = cfg.mealMode === 'manual';
  const manualMealEntries = (cfg.manualMeals || []).filter(m => m && m.price > 0);
  const useDetail = hasKonsumsi && isMealManual && manualMealEntries.length > 0;

  let mealRate = 0;
  let mealCount = 0;
  let mealDays = 0;
  let mealRequested = 0;

  if (useDetail) {
    mealRequested = manualMealEntries.reduce((sum, item) => sum + item.price, 0);
    mealCount = manualMealEntries.length;
    mealDays = new Set(manualMealEntries.map(e => e.day)).size;
    mealRate = mealCount > 0 ? Math.round(mealRequested / mealCount) : 0;
  } else if (hasKonsumsi) {
    const rawManualMeal = (typeof parseNumber === 'function' ? parseNumber(document.getElementById('tarifMakan')?.value) : Number(document.getElementById('tarifMakan')?.value)) || 0;
    mealRate = isMealManual ? Math.max(0, rawManualMeal) : (sbm?.makan || (isMultiProv ? multiLegs[0]?.sbm?.makan : 0) || 0);
    const rawCount = Number(document.getElementById('jumlahMakan')?.value);
    mealCount = cfg.mealCount || ((!isNaN(rawCount) && rawCount > 0) ? rawCount : (isMealManual && rawManualMeal > 0 ? 1 : 0));
    const rawDays = Number(document.getElementById('hariMakan')?.value);
    mealDays = (cfg.mealDays && cfg.mealDays > 0) ? cfg.mealDays : ((!isNaN(rawDays) && rawDays > 0) ? rawDays : days);
    mealRequested = mealRate * mealCount * mealDays;
  }

  const snackRate = sbm?.snack || (isMultiProv ? multiLegs[0]?.sbm?.snack : 0) || 0;
  const snackCount = cfg.snackCount || 0;
  const snackDays = cfg.snackDays ?? cfg.mealDays ?? days;
  const snackRequested = (hasKonsumsi && snackCount > 0) ? snackRate * snackCount * snackDays : 0;

  const mealDeduction = Math.min(uhGross, mealRequested);
  const snackDeduction = Math.min(Math.max(0, uhGross - mealDeduction), snackRequested);
  const uh = uhGross - mealDeduction - snackDeduction;

  // Hotel
  let hotel = 0;
  const hotelDetails = [];
  if (cbHotel && !isDkiNoUh) {
    if (cfg.hotelMode === 'manual') {
      const manualHotels = (typeof getEmployeeManualHotelsList === 'function')
        ? getEmployeeManualHotelsList(cfg, nights)
        : [{ name: cfg.hotelName || '', provId: cfg.hotelProvId || '', nights: (cfg.hotelNights > 0 ? cfg.hotelNights : nights), price: cfg.hotelPrice || 0 }];
      manualHotels.forEach(h => {
        const hNights = Math.max(0, Number(h.nights) || 0);
        const hPrice = Math.max(0, Number(h.price) || 0);
        const hTotal = hNights * hPrice;
        if (hTotal > 0) {
          hotel += hTotal;
          hotelDetails.push({
            name: (h.name || '').trim() || 'Penginapan / Hotel',
            provId: h.provId || '',
            nights: hNights,
            price: hPrice,
            total: hTotal
          });
        }
      });
    } else {
      const hotelEntries = typeof getHotelEntries === 'function' ? getHotelEntries() : [];
      if (hotelEntries.length) {
        hotelEntries.forEach(item => {
          if (!item.employeeIds.includes(emp.id)) return;
          const roomTotal = item.nights * item.price;
          if (roomTotal <= 0) return;
          hotel += roomTotal;
          hotelDetails.push({ name: item.name, nights: item.nights, price: item.price, total: roomTotal });
        });
      } else {
        const hRate = getHotelRate(sbm, emp.gol);
        const hNights = (cfg.hotelNights > 0) ? cfg.hotelNights : (nights > 0 ? nights : 1);
        hotel = hRate * hNights;
        if (hotel > 0) {
          const hName = cfg.hotelName ? `${cfg.hotelName} (Gol. ${emp.gol})` : `Tarif SBM (Gol. ${emp.gol})`;
          hotelDetails.push({ name: hName, nights: hNights, price: hRate, total: hotel });
        }
      }
    }
  }

  const hotelGross = hotel;
  const hotelRef = (cbHotel && !isDkiNoUh)
    ? resolveRefundAllocation('hotelRefundActive', 'hotelRefunds', 'hotelRefundAmount', 'hotelRefundNote', hotelGross)
    : { total: 0, items: [], note: '' };
  const hotelRefund = hotelRef.total;
  const hotelNet = Math.max(0, hotelGross - hotelRefund);
  const hotelRefundNote = hotelRef.note;

  const isKepalaBiro = /kepala biro/i.test(emp.jabatan || '');
  // Di luar kota dengan agenda diklat/rapat (selain perjalanan dinas biasa): tanpa uang representatif
  const representatifGugur = isKepalaBiro && !isEmpOnlyDki && jenisKeg !== 'biasa';
  const representatifRate = isKepalaBiro && !representatifGugur ? (isEmpOnlyDki ? 75000 : 150000) : 0;
  const representatif = representatifRate * days;

  // DPR otomatis Rp 170.000 hanya jika tujuan DKI JAKARTA
  const hariDki = isEmpHasDki ? (getEmpDkiDays(emp.id) || days) : 0;
  const dprVal = 170000 * hariDki;
  const maxLegTiket = legs.length > 0 ? Math.max(...legs.map(l => l.sbm?.tiket || 0)) : (sbm?.tiket || 0);
  const tiketVal = document.getElementById('cbTiket')?.checked ? maxLegTiket : 0;
  const ticketCustomTotal = customCosts.filter(c => c.isTicket).reduce((sum, c) => sum + (c.amount || 0), 0);
  const ticketGross = tiketVal + ticketCustomTotal;
  const ticketRef = resolveRefundAllocation('ticketRefundActive', 'ticketRefunds', 'ticketRefundAmount', 'ticketRefundNote', ticketGross);
  const ticketRefund = ticketRef.total;
  const ticketNet = Math.max(0, ticketGross - ticketRefund);
  const effectiveTicketRefundNote = ticketRef.note;

  return {
    uh,
    uhGross,
    uhBaseRate,
    uhDays: effectiveSingleDays,
    uhTripDays: days,
    uhPaidReduced: uhPaid < days,
    uhTitle,
    effectivePercent,
    jenisKeg,
    isMealManual,
    mealDeduction,
    snackDeduction,
    mealRate,
    mealCount,
    mealDays,
    manualMode: useDetail ? 'detail' : 'flat',
    mealDetails: useDetail ? manualMealEntries : [],
    snackRate,
    snackCount,
    snackDays,
    hotel: hotelNet,
    hotelGross,
    hotelRefund,
    hotelRefundItems: hotelRef.items,
    hotelRefundNote,
    hotelDetails,
    representatif,
    representatifRate,
    representatifGugur,
    dpr: dprVal,
    tiket: tiketVal,
    ticketGross,
    ticketRefund,
    ticketRefundItems: ticketRef.items,
    ticketNet,
    ticketRefundNote: effectiveTicketRefundNote,
    customCosts,
    total: Math.max(0, uh + hotelNet + representatif + dprVal + tiketVal + customTotal - ticketRefund),
    isMixedUh: isMixedUh && !isDkiNoUh && jenisKeg !== 'diklat' && jenisKeg !== 'fullboard',
    uhDaysKdo,
    uhDaysSewa,
    uhDaysFull,
    uhRateKdo,
    uhRateSewa,
    uhRateFull,
    uhGrossKdo,
    uhGrossSewa,
    uhGrossFull,
    uhAlasan60: cfg.uhAlasan60 || 'Sewa Kendaraan',
    isMultiProv,
    multiLegs,
    uhMultiDisplayRows,
    uhMultiLegDetails,
    uhSelectedFacilityKeys,
    multiProvData: (isMultiProv && multiLegs.length >= 2) ? {
      sbm1: multiLegs[0].sbm,
      sbm2: multiLegs[1].sbm,
      days1: multiLegs[0].days,
      days2: multiLegs[1].days,
      uhRate1: multiLegs[0].uhRate,
      uhRate2: multiLegs[1].uhRate,
      uhGross1: multiLegs[0].uhGross,
      uhGross2: multiLegs[1].uhGross,
      title1: multiLegs[0].title,
      title2: multiLegs[1].title
    } : null
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    UH_KDO_DEDUCTION,
    getUhFacilityRate,
    getMixedUhDayCounts,
    getUhLegKey,
    getMultiProvMixedLegCounts,
    buildMultiLegUhTitle,
    groupUhLegsByProvince,
    calculateMultiProvUhLegs
  };
}

