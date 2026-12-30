// =====================================================================
// PENGATURAN KOMPONEN BIAYA PERORANGAN (Rincian per Orang Cockpit)
// =====================================================================
let employeeCostConfig = {};
let employeeTransports = {};
let currentCockpitTab = 'uh';

function getDefaultCostConfig(empId) {
  const isMealManual = !!document.getElementById('cbTarifMakanManual')?.checked;
  const isMeeting = document.getElementById('jenisKegiatan')?.value === 'rapat';
  const isBiasaWithKonsumsi = document.getElementById('jenisKegiatan')?.value === 'biasa' && !!document.getElementById('cbKonsumsiBiasa')?.checked;
  const hasKonsumsi = isMeeting || isBiasaWithKonsumsi || isMealManual;
  const rawMealDays = Number(document.getElementById('hariMakan')?.value);
  const rawMealCount = Number(document.getElementById('jumlahMakan')?.value);
  const rawSnackCount = Number(document.getElementById('jumlahSnack')?.value);
  const rawHotelNights = Number(document.getElementById('rc_hotelNights')?.value);
  const rawHotelPrice = (typeof parseNumber === 'function' ? parseNumber(document.getElementById('rc_hotelPrice')?.value) : Number(document.getElementById('rc_hotelPrice')?.value)) || 0;

  return {
    isCustomized: false,
    uhActive: document.getElementById('cbUH') ? document.getElementById('cbUH').checked : true,
    uhPercent: (document.getElementById('uhPersentase')?.value === 'custom') ? 'custom' : (Number(document.getElementById('uhPersentase')?.value) || 1),
    uhDaysKdo: 1,
    uhDaysSewa: null,
    uhDaysFull: null,
    uhAlasan60: 'Sewa Kendaraan',
    uhFacilityProvIds: null,
    uhMultiLegMixed: null,
    jenisKeg: document.getElementById('jenisKegiatan')?.value || 'biasa',
    hasKonsumsi: hasKonsumsi,
    mealMode: isMealManual ? 'manual' : 'sbm',
    mealDays: (!isNaN(rawMealDays) && rawMealDays > 0) ? rawMealDays : null,
    mealCount: (!isNaN(rawMealCount) && rawMealCount > 0) ? rawMealCount : (isMealManual ? 1 : 0),
    snackDays: null,
    snackCount: (!isNaN(rawSnackCount) && rawSnackCount > 0) ? rawSnackCount : 0,
    manualMeals: (typeof getManualMealEntries === 'function') ? getManualMealEntries() : [],
    hotelActive: document.getElementById('cbHotel') ? document.getElementById('cbHotel').checked : false,
    hotelMode: 'sbm',
    hotelName: '',
    hotelProvId: '',
    hotelNights: rawHotelNights || 1,
    hotelPrice: rawHotelPrice,
    hotels: [],
    hotelRefundActive: false,
    hotelRefundAmount: 0,
    hotelRefundNote: '',
    hotelRefunds: [],
    tickets: [],
    ticketRefundActive: false,
    ticketRefundAmount: 0,
    ticketRefundNote: '',
    ticketRefunds: []
  };
}

function getEmployeeCostConfig(empId) {
  const key = String(empId);
  if (!employeeCostConfig[key] || !employeeCostConfig[key].isCustomized) {
    employeeCostConfig[key] = getDefaultCostConfig(empId);
  }
  return employeeCostConfig[key];
}

function setEmployeeCostConfig(empId, cfg) {
  const key = String(empId);
  employeeCostConfig[key] = cfg;
}

function clearEmployeeCostConfig() {
  employeeCostConfig = {};
}

function copyCurrentRincianConfigToAll() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') {
    alert('Pilih pegawai terlebih dahulu.');
    return;
  }
  const currentEmpId = Number(select.value);
  if (isNaN(currentEmpId)) {
    alert('Pilih pegawai terlebih dahulu.');
    return;
  }
  const currentEmp = employees.find(e => e.id === currentEmpId);
  const currentName = currentEmp ? currentEmp.nama.split(',')[0] : 'pegawai ini';

  const cfg = getEmployeeCostConfig(currentEmpId);
  const trans = getEmployeeTransports(currentEmpId);

  let count = 0;
  [...selectedEmpIds].forEach(id => {
    if (id === currentEmpId) return;
    const cloned = JSON.parse(JSON.stringify(cfg));
    cloned.isCustomized = true;
    employeeCostConfig[String(id)] = cloned;
    employeeTransports[String(id)] = JSON.parse(JSON.stringify(trans));
    count++;
  });

  renderRincianEmpPills();
  renderRincianCockpit(currentEmpId);
  if (typeof renderRincian === 'function') renderRincian();

  alert(`✓ Pengaturan komponen biaya ${currentName} berhasil diterapkan ke seluruh (${count}) pegawai lainnya.`);
}

function switchRincianCockpitTab(tabKey) {
  currentCockpitTab = tabKey;
  document.querySelectorAll('.rincian-cockpit-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabKey);
  });
  document.querySelectorAll('.rincian-cockpit-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === `pane_${tabKey}`);
  });
}

function renderRincianEmpPills() {
  const container = document.getElementById('rincianEmpPills');
  if (!container) return;
  const select = document.getElementById('rincianPegawai');
  const currentEmpId = (select && select.value !== '') ? Number(select.value) : null;

  if (selectedEmpIds.size === 0) {
    container.innerHTML = '<span class="empty-hint" style="padding:10px;color:var(--text-sub);">Belum ada pegawai dipilih</span>';
    return;
  }

  container.innerHTML = [...selectedEmpIds].map(id => {
    const emp = employees.find(e => e.id === id);
    if (!emp) return '';
    const isActive = emp.id === currentEmpId;
    const b = hitungBiaya(emp);
    const shortName = emp.nama.split(',')[0];
    const initials = shortName.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
    const fullSpd = (spdPerEmployee[emp.id] || '').trim();
    const spdPrefix = typeof getSpdNumberPrefix === 'function' ? getSpdNumberPrefix(fullSpd) : fullSpd.split('/')[0];
    const spdLabel = spdPrefix ? `SPD: ${spdPrefix}` : 'SPD: Kosong';
    const spdClass = spdPrefix ? 'is-set' : 'is-empty';
    const hasCustomDest = typeof empTripDestinations !== 'undefined' && empTripDestinations.has(emp.id);
    const destText = hasCustomDest && typeof getEmpTujuanDisplay === 'function' ? getEmpTujuanDisplay(emp.id) : '';

    return `
      <button type="button" class="rincian-emp-chip ${isActive ? 'active' : ''}" onclick="switchRincianEmployee(${emp.id})">
        <span class="emp-chip-avatar">${initials}</span>
        <div class="emp-chip-info">
          <div class="emp-chip-row-top">
            <span class="emp-chip-name">${typeof escHtml === 'function' ? escHtml(shortName) : shortName}</span>
            <span class="chip-spd-tag ${spdClass}">${spdLabel}</span>
          </div>
          <div class="emp-chip-row-bottom">
            <span class="emp-chip-sub">Gol. ${typeof escHtml === 'function' ? escHtml(emp.gol || '-') : (emp.gol || '-')}${destText ? ` &bull; ${typeof escHtml === 'function' ? escHtml(destText) : destText}` : ''}</span>
            <span class="emp-chip-total">${typeof rp === 'function' ? rp(b.total) : 'Rp ' + b.total}</span>
          </div>
        </div>
      </button>
    `;
  }).join('');
}

function switchRincianEmployee(empId) {
  const select = document.getElementById('rincianPegawai');
  if (select) {
    select.value = String(empId);
  }
  if (typeof loadRincianSPD === 'function') loadRincianSPD();
  renderRincianEmpPills();
  renderRincianCockpit(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

function updateCockpitKpi(targetEmpId) {
  const select = document.getElementById('rincianPegawai');
  const empId = targetEmpId !== undefined ? Number(targetEmpId) : ((select && select.value !== '') ? Number(select.value) : null);
  if (empId === null || isNaN(empId)) return;

  const emp = employees.find(e => e.id === empId);
  if (!emp) return;
  const b = hitungBiaya(emp);

  const kpiTotalEl = document.getElementById('rincianKpiTotal');
  const kpiSubEl = document.getElementById('rincianKpiSub');
  const kpiUhVal = document.getElementById('kpiUhVal');
  const kpiHotelVal = document.getElementById('kpiHotelVal');
  const kpiTiketVal = document.getElementById('kpiTiketVal');
  const kpiTransportVal = document.getElementById('kpiTransportVal');

  if (kpiTotalEl) kpiTotalEl.textContent = typeof rp === 'function' ? rp(b.total) : 'Rp ' + b.total;
  if (kpiSubEl) kpiSubEl.innerHTML = `<strong>${typeof escHtml === 'function' ? escHtml(emp.nama) : emp.nama}</strong> &bull; ${emp.nip ? 'NIP ' + (typeof escHtml === 'function' ? escHtml(emp.nip) : emp.nip) : 'Gol. ' + (typeof escHtml === 'function' ? escHtml(emp.gol) : emp.gol)}`;
  if (kpiUhVal) kpiUhVal.textContent = typeof rp === 'function' ? rp(b.uh) : 'Rp ' + b.uh;
  if (kpiHotelVal) kpiHotelVal.textContent = typeof rp === 'function' ? rp(b.hotel) : 'Rp ' + b.hotel;
  const ticketTotal = b.ticketNet !== undefined
    ? b.ticketNet
    : Math.max(0, b.tiket + (b.customCosts.filter(c => c.isTicket).reduce((s, c) => s + c.amount, 0)) - (b.ticketRefund || 0));
  if (kpiTiketVal) kpiTiketVal.textContent = typeof rp === 'function' ? rp(ticketTotal) : 'Rp ' + ticketTotal;
  const transTotal = b.dpr + (b.customCosts.filter(c => c.isTransport).reduce((s, c) => s + c.amount, 0));
  if (kpiTransportVal) kpiTransportVal.textContent = typeof rp === 'function' ? rp(transTotal) : 'Rp ' + transTotal;

  const fmtMoney = (v) => (typeof rp === 'function' ? rp(v) : 'Rp ' + v);
  const hotelGrossEl = document.getElementById('rc_hotelGrossVal');
  const hotelRefundNegEl = document.getElementById('rc_hotelRefundNeg');
  const hotelNetValEl = document.getElementById('rc_hotelNetVal');
  if (hotelGrossEl) hotelGrossEl.textContent = fmtMoney(b.hotelGross !== undefined ? b.hotelGross : b.hotel);
  if (hotelRefundNegEl) hotelRefundNegEl.textContent = b.hotelRefund > 0 ? `- ${fmtMoney(b.hotelRefund)}` : '- Rp 0';
  if (hotelNetValEl) hotelNetValEl.textContent = fmtMoney(b.hotel);

  const ticketGrossEl = document.getElementById('rc_ticketGrossVal');
  const ticketRefundNegEl = document.getElementById('rc_ticketRefundNeg');
  const ticketNetValEl = document.getElementById('rc_ticketNetVal');
  const ticketGrossVal = b.ticketGross !== undefined ? b.ticketGross : (ticketTotal + (b.ticketRefund || 0));
  if (ticketGrossEl) ticketGrossEl.textContent = fmtMoney(ticketGrossVal);
  if (ticketRefundNegEl) ticketRefundNegEl.textContent = b.ticketRefund > 0 ? `- ${fmtMoney(b.ticketRefund)}` : '- Rp 0';
  if (ticketNetValEl) ticketNetValEl.textContent = fmtMoney(ticketTotal);

  const ticketBadgeEl = document.getElementById('rc_ticketTotalBadge');
  if (ticketBadgeEl) {
    const cfg = getEmployeeCostConfig(empId);
    const manualTotal = (cfg.tickets || []).reduce((sum, t) => sum + (t.amount || 0), 0);
    if (b.ticketRefund > 0) {
      ticketBadgeEl.innerHTML = `Total Tiket (Net): <strong>${fmtMoney(b.ticketNet)}</strong> <span style="font-size:11px;color:#dc2626;font-weight:600;">(Gross ${fmtMoney(b.ticketGross)} - Refund ${fmtMoney(b.ticketRefund)})</span>`;
    } else {
      ticketBadgeEl.innerHTML = `Total Tiket: <strong>${fmtMoney(manualTotal)}</strong>`;
    }
  }

  if (typeof refreshCockpitRefundTargetSelects === 'function') {
    refreshCockpitRefundTargetSelects(empId, 'hotel');
    refreshCockpitRefundTargetSelects(empId, 'ticket');
  }
  if (typeof renderRincianEmpPills === 'function') renderRincianEmpPills();
}

function renderRincianCockpit(targetEmpId) {
  const select = document.getElementById('rincianPegawai');
  const empId = targetEmpId !== undefined ? Number(targetEmpId) : ((select && select.value !== '') ? Number(select.value) : null);
  if (empId === null || isNaN(empId)) return;

  const emp = employees.find(e => e.id === empId);
  if (!emp) return;

  const cfg = getEmployeeCostConfig(empId);
  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : getSBM();
  const { days, nights } = getEmpDays(empId);
  const b = hitungBiaya(emp);

  // Update Spotlight Card
  const activeAvatarEl = document.getElementById('activeEmpAvatar');
  const activeNameEl = document.getElementById('activeEmpName');
  const activeMetaEl = document.getElementById('activeEmpMeta');
  const activeTipEl = document.getElementById('activeSpdTip');
  const shortName = emp.nama.split(',')[0];
  const initials = shortName.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const fullSpd = (spdPerEmployee[emp.id] || '').trim();
  const spdPrefix = typeof getSpdNumberPrefix === 'function' ? getSpdNumberPrefix(fullSpd) : fullSpd.split('/')[0];

  if (activeAvatarEl) activeAvatarEl.textContent = initials;
  if (activeNameEl) activeNameEl.textContent = emp.nama;
  const empTujuan = typeof getEmpTujuanDisplay === 'function' ? getEmpTujuanDisplay(empId) : '';
  const empTujuanShort = empTujuan && empTujuan !== '-' ? ` &bull; ${typeof escHtml === 'function' ? escHtml(empTujuan) : empTujuan}` : '';
  if (activeMetaEl) activeMetaEl.innerHTML = `Gol. <strong>${typeof escHtml === 'function' ? escHtml(emp.gol || '-') : (emp.gol || '-')}</strong> &bull; ${emp.nip ? 'NIP ' + (typeof escHtml === 'function' ? escHtml(emp.nip) : emp.nip) : (emp.jabatan ? (typeof escHtml === 'function' ? escHtml(emp.jabatan) : emp.jabatan) : 'Pegawai')}${empTujuanShort}`;
  if (activeTipEl) {
    activeTipEl.textContent = fullSpd ? `Format lengkap: ${fullSpd}` : `Format: [Nomor] + ${typeof getSpdSuffix === 'function' ? getSpdSuffix() : '/SPD/Birkom/...'}`;
  }

  // Update input SPD value for active employee
  const spdInputEl = document.getElementById('rincianNoSPD');
  if (spdInputEl) spdInputEl.value = spdPrefix || '';
  if (typeof updateAllSpdSuffixLabels === 'function') updateAllSpdSuffixLabels();

  // Update KPI Overview
  updateCockpitKpi(empId);

  // Pane 1: Uang Harian
  const uhActiveEl = document.getElementById('rc_uhActive');
  const uhPaidEl = document.getElementById('rc_uhPaidDays');
  if (uhPaidEl && typeof getEmpDays === 'function') {
    const tugas = getEmpDays(empId).days;
    uhPaidEl.max = tugas;
    uhPaidEl.value = getUhPaidDays(cfg, tugas);
    renderUhPaidPips(getUhPaidDays(cfg, tugas), tugas);
  }
  const uhBodyEl = document.getElementById('rc_uhBody');
  const uhRateEl = document.getElementById('rc_uhRateHighlight');
  const uhPercentEl = document.getElementById('rc_uhPercent');
  const jenisKegEl = document.getElementById('rc_jenisKeg');
  const hasKonsumsiEl = document.getElementById('rc_hasKonsumsi');
  const konsumsiBodyEl = document.getElementById('rc_konsumsiBody');

  if (uhActiveEl) uhActiveEl.checked = !!cfg.uhActive;
  if (uhBodyEl) uhBodyEl.style.display = cfg.uhActive ? 'block' : 'none';
  if (uhRateEl) {
    if (b.isMultiProv && Array.isArray(b.multiLegs) && b.multiLegs.length >= 2) {
      const legsText = b.multiLegs.map(l => `${typeof rp === 'function' ? rp(l.sbmUhRate ?? l.uhRate) : 'Rp ' + (l.sbmUhRate ?? l.uhRate)} (${l.days}h)`).join(' + ');
      uhRateEl.textContent = `Tarif SBM: ${legsText} (${days} hari)`;
    } else {
      uhRateEl.textContent = `Tarif SBM: ${typeof rp === 'function' ? rp(sbm ? sbm.uh : 0) : 'Rp ' + (sbm ? sbm.uh : 0)} / hari (${days} hari)`;
    }
  }
  if (jenisKegEl) jenisKegEl.value = cfg.jenisKeg || 'biasa';
  const supportsFacilityRule = cfg.jenisKeg !== 'diklat' && cfg.jenisKeg !== 'fullboard';
  if (uhPercentEl) {
    uhPercentEl.value = String(cfg.uhPercent ?? 1);
    uhPercentEl.disabled = !supportsFacilityRule;
  }
  if (hasKonsumsiEl) hasKonsumsiEl.checked = !!cfg.hasKonsumsi;
  if (konsumsiBodyEl) konsumsiBodyEl.style.display = cfg.hasKonsumsi ? 'block' : 'none';

  // Mixed Uang Harian (KDO, sewa kendaraan, dan mandiri)
  const formatRp = typeof rp === 'function' ? rp : (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const safeEsc = (s) => (typeof escHtml === 'function' ? escHtml(s) : String(s || ''));
  const isMultiProvUh = !!(b.isMultiProv && Array.isArray(b.uhMultiLegDetails) && b.uhMultiLegDetails.length >= 2);
  const isMixedUh = cfg.uhPercent === 'custom' && supportsFacilityRule;
  const uhMixedWrapEl = document.getElementById('rc_uhMixedWrap');
  const uhMixedTitleEl = document.getElementById('rc_uhMixedTitle');
  const uhMixedSingleGridEl = document.getElementById('rc_uhMixedSingleGrid');
  const uhMixedMultiWrapEl = document.getElementById('rc_uhMixedMultiWrap');
  const uhDaysKdoEl = document.getElementById('rc_uhDaysKdo');
  const uhDaysSewaEl = document.getElementById('rc_uhDaysSewa');
  const uhDaysFullEl = document.getElementById('rc_uhDaysFull');
  const uhKdoRateSubEl = document.getElementById('rc_uhKdoRateSub');
  const uhSewaRateSubEl = document.getElementById('rc_uhSewaRateSub');
  const uhFullRateSubEl = document.getElementById('rc_uhFullRateSub');
  const uhMixedInfoEl = document.getElementById('rc_uhMixedInfo');

  if (uhMixedWrapEl) {
    uhMixedWrapEl.style.display = isMixedUh ? 'block' : 'none';
  }
  if (isMixedUh) {
    if (uhMixedTitleEl) {
      uhMixedTitleEl.textContent = isMultiProvUh
        ? 'Pembagian Hari KDO, Sewa Kendaraan, dan Mandiri per Provinsi'
        : 'Pembagian Hari KDO, Sewa Kendaraan, dan Mandiri';
    }
    if (uhMixedSingleGridEl) uhMixedSingleGridEl.style.display = isMultiProvUh ? 'none' : 'grid';
    if (uhMixedMultiWrapEl) uhMixedMultiWrapEl.style.display = isMultiProvUh ? 'flex' : 'none';

    if (isMultiProvUh) {
      if (uhMixedMultiWrapEl) {
        uhMixedMultiWrapEl.innerHTML = b.uhMultiLegDetails.map(leg => {
          const safeId = String(leg.legKey || '').replace(/[^a-zA-Z0-9_-]/g, '_');
          const safeAttrKey = String(leg.legKey || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const provLabel = safeEsc(leg.provShort || 'Provinsi');
          if (leg.isDkiNoUh) {
            return `
              <div class="uh-mp-mixed-card is-dki-no-uh">
                <div class="uh-mp-mixed-card-head">
                  <div class="uh-mp-mixed-prov">
                    <strong>${provLabel}</strong>
                    <span class="uh-prov-days-tag">${leg.days} hari</span>
                  </div>
                  <span class="uh-mp-mixed-sub">Rp 0 (DKI Jakarta)</span>
                </div>
                <div class="uh-mp-mixed-dki-note">DKI Jakarta: Uang harian tidak dibayarkan (menggunakan DPR transport lokal).</div>
              </div>
            `;
          }
          return `
            <div class="uh-mp-mixed-card" data-leg-key="${safeEsc(leg.legKey)}">
              <div class="uh-mp-mixed-card-head">
                <div class="uh-mp-mixed-prov">
                  <strong>${provLabel}</strong>
                  <span class="uh-prov-days-tag">${leg.days} hari dinas</span>
                </div>
                <span class="uh-mp-mixed-sub">Subtotal: <strong>${formatRp(leg.uhGross)}</strong></span>
              </div>
              <div class="uh-mp-mixed-grid">
                <div class="form-group" style="margin-bottom:0;">
                  <label for="rc_mp_kdo_${safeId}" class="field-label-pro" style="font-size:12px; margin-bottom:4px;">Hari KDO</label>
                  <input type="number" id="rc_mp_kdo_${safeId}" min="0" max="${leg.days}" class="field-input-pro" value="${leg.daysKdo}" oninput="onCockpitMultiProvMixedDaysChange('${safeAttrKey}', 'kdo', this.value)">
                  <small class="uh-mp-rate-hint">@ ${formatRp(leg.rateKdo)} / hari (potong Rp170.000)</small>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label for="rc_mp_sewa_${safeId}" class="field-label-pro" style="font-size:12px; margin-bottom:4px;">Hari Sewa Kendaraan</label>
                  <input type="number" id="rc_mp_sewa_${safeId}" min="0" max="${leg.days}" class="field-input-pro" value="${leg.daysSewa}" oninput="onCockpitMultiProvMixedDaysChange('${safeAttrKey}', 'sewa', this.value)">
                  <small class="uh-mp-rate-hint">@ ${formatRp(leg.rateSewa)} / hari (60%)</small>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label for="rc_mp_full_${safeId}" class="field-label-pro" style="font-size:12px; margin-bottom:4px;">Hari Dinas Mandiri</label>
                  <input type="number" id="rc_mp_full_${safeId}" min="0" max="${leg.days}" class="field-input-pro" value="${leg.daysFull}" oninput="onCockpitMultiProvMixedDaysChange('${safeAttrKey}', 'full', this.value)">
                  <small class="uh-mp-rate-hint">@ ${formatRp(leg.rateFull)} / hari (100%)</small>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
      if (uhMixedInfoEl) {
        const legParts = b.uhMultiLegDetails
          .filter(l => !l.isDkiNoUh)
          .map(l => {
            const chunks = [];
            if (l.daysKdo > 0) chunks.push(`${l.daysKdo} hr KDO`);
            if (l.daysSewa > 0) chunks.push(`${l.daysSewa} hr sewa`);
            if (l.daysFull > 0) chunks.push(`${l.daysFull} hr mandiri`);
            return `<strong>${safeEsc(l.provShort)}</strong>: ${chunks.join(' + ') || '0 hr'} (${formatRp(l.uhGross)})`;
          });
        uhMixedInfoEl.innerHTML = `${legParts.join(' &bull; ')} &rarr; Total: <strong>${formatRp(b.uhGross)}</strong>`;
      }
    } else {
      const isKepSeribu = typeof isKepulauanSeribuTarget === 'function' ? isKepulauanSeribuTarget(sbm) : false;
      const sbmUhRate = sbm ? (isKepSeribu ? 210000 : (sbm.uh || 0)) : 0;
      const rateKdo = b.uhRateKdo ?? getUhFacilityRate(sbmUhRate, 'kdo');
      const rateSewa = b.uhRateSewa ?? getUhFacilityRate(sbmUhRate, 'sewa');
      const rateFull = b.uhRateFull ?? sbmUhRate;
      const mixedDays = getMixedUhDayCounts(cfg, getUhPaidDays(cfg, days));
      const daysKdo = mixedDays.daysKdo;
      const daysSewa = mixedDays.daysSewa;
      const daysFull = mixedDays.daysFull;

      if (uhDaysKdoEl) uhDaysKdoEl.value = daysKdo;
      if (uhDaysSewaEl) uhDaysSewaEl.value = daysSewa;
      if (uhDaysFullEl) uhDaysFullEl.value = daysFull;
      if (uhKdoRateSubEl) uhKdoRateSubEl.textContent = `@ ${formatRp(rateKdo)} / hari (potong Rp170.000)`;
      if (uhSewaRateSubEl) uhSewaRateSubEl.textContent = `@ ${formatRp(rateSewa)} / hari (60%)`;
      if (uhFullRateSubEl) uhFullRateSubEl.textContent = `@ ${formatRp(rateFull)} / hari`;
      if (uhMixedInfoEl) {
        const grossKdo = Math.round(rateKdo * daysKdo);
        const grossSewa = Math.round(rateSewa * daysSewa);
        const grossFull = Math.round(rateFull * daysFull);
        const totalGross = grossKdo + grossSewa + grossFull;
        uhMixedInfoEl.innerHTML = `Rincian: <strong>${daysKdo} hr KDO</strong> &times; ${formatRp(rateKdo)} (${formatRp(grossKdo)}) + <strong>${daysSewa} hr sewa</strong> &times; ${formatRp(rateSewa)} (${formatRp(grossSewa)}) + <strong>${daysFull} hr mandiri</strong> &times; ${formatRp(rateFull)} (${formatRp(grossFull)}) = <strong>${formatRp(totalGross)}</strong>`;
      }
    }
  }

  // Jenis fasilitas kendaraan untuk perjalanan dengan satu jenis fasilitas.
  const uhAlasan60El = document.getElementById('rc_uhAlasan60');
  const uhAlasan60Wrap = document.getElementById('rc_uhAlasan60Wrap');
  const uhFacilityProvWrap = document.getElementById('rc_uhFacilityProvWrap');
  const uhFacilityProvList = document.getElementById('rc_uhFacilityProvList');
  const uhFacilityProvHint = document.getElementById('rc_uhFacilityProvHint');
  const uhAlasanVal = cfg.uhAlasan60 || 'Sewa Kendaraan';
  if (uhAlasan60El) uhAlasan60El.value = uhAlasanVal;

  // Tampilkan pilihan jenis fasilitas hanya untuk skema satu jenis kendaraan.
  const isOnly60 = Number(cfg.uhPercent) === 0.6 && supportsFacilityRule;
  if (uhAlasan60Wrap) uhAlasan60Wrap.style.display = isOnly60 ? 'block' : 'none';

  const isKdoFacility = uhAlasanVal === 'Menggunakan Kendaraan Dinas Operasional';
  if (uhFacilityProvWrap) {
    if (isOnly60 && isMultiProvUh) {
      uhFacilityProvWrap.style.display = 'block';
      if (uhFacilityProvList) {
        uhFacilityProvList.innerHTML = b.uhMultiLegDetails.map(leg => {
          const safeAttrKey = String(leg.legKey || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const provLabel = safeEsc(leg.provShort || 'Provinsi');
          if (leg.isDkiNoUh) {
            return `
              <label class="uh-prov-check-item is-disabled">
                <input type="checkbox" disabled>
                <div class="uh-prov-check-body">
                  <div class="uh-prov-check-top">
                    <span class="uh-prov-check-name">${provLabel}</span>
                    <span class="uh-prov-badge is-muted">Tidak Dibayarkan</span>
                  </div>
                  <div class="uh-prov-check-meta">${leg.days} hari &bull; DKI Jakarta (DPR)</div>
                </div>
              </label>
            `;
          }
          const appliedRate = leg.facilityApplies
            ? (isKdoFacility ? leg.rateKdo : leg.rateSewa)
            : leg.baseRate;
          const badgeText = leg.facilityApplies
            ? (isKdoFacility ? 'KDO (-Rp170rb)' : 'Sewa (60%)')
            : 'Penuh (100%)';
          return `
            <label class="uh-prov-check-item ${leg.facilityApplies ? 'is-checked' : ''}">
              <input type="checkbox" ${leg.facilityApplies ? 'checked' : ''} onchange="onCockpitUHFacilityProvChange('${safeAttrKey}', this.checked)">
              <div class="uh-prov-check-body">
                <div class="uh-prov-check-top">
                  <span class="uh-prov-check-name">${provLabel}</span>
                  <span class="uh-prov-badge ${leg.facilityApplies ? 'is-active' : ''}">${badgeText}</span>
                </div>
                <div class="uh-prov-check-meta">${leg.days} hari &times; ${formatRp(appliedRate)} = <strong>${formatRp(leg.uhGross)}</strong></div>
              </div>
            </label>
          `;
        }).join('');
      }
      if (uhFacilityProvHint) {
        const appliedNames = b.uhMultiLegDetails.filter(l => l.facilityApplies && !l.isDkiNoUh).map(l => l.provShort);
        uhFacilityProvHint.textContent = appliedNames.length > 0
          ? `${isKdoFacility ? 'KDO' : 'Sewa kendaraan'} diterapkan di ${appliedNames.join(' & ')}. Provinsi lain tetap 100% penuh.`
          : 'Pilih provinsi yang menggunakan fasilitas kendaraan. Provinsi yang tidak dicentang tetap dihitung 100% penuh.';
      }
    } else {
      uhFacilityProvWrap.style.display = 'none';
    }
  }

  // Meal submode
  const btnMealSbm = document.getElementById('rc_btnMealSbm');
  const btnMealManual = document.getElementById('rc_btnMealManual');
  const mealSbmWrap = document.getElementById('rc_mealSbmWrap');
  const mealManualWrap = document.getElementById('rc_mealManualWrap');
  const isManualMeal = cfg.mealMode === 'manual';

  if (btnMealSbm) btnMealSbm.classList.toggle('active', !isManualMeal);
  if (btnMealManual) btnMealManual.classList.toggle('active', isManualMeal);
  const radMealSbm = typeof document.querySelector === 'function' ? document.querySelector('input[name="rc_mealMode"][value="sbm"]') : null;
  const radMealManual = typeof document.querySelector === 'function' ? document.querySelector('input[name="rc_mealMode"][value="manual"]') : null;
  if (radMealSbm) radMealSbm.checked = !isManualMeal;
  if (radMealManual) radMealManual.checked = isManualMeal;

  if (mealSbmWrap) mealSbmWrap.style.display = isManualMeal ? 'none' : 'grid';
  if (mealManualWrap) mealManualWrap.style.display = isManualMeal ? 'block' : 'none';

  const mealDaysEl = document.getElementById('rc_mealDays') || document.getElementById('rc_hariMakan');
  const mealCountEl = document.getElementById('rc_mealCount') || document.getElementById('rc_makanCount');
  const snackDaysEl = document.getElementById('rc_snackDays');
  const snackCountEl = document.getElementById('rc_snackCount');
  if (mealDaysEl) mealDaysEl.value = cfg.mealDays ?? days;
  if (mealCountEl) mealCountEl.value = cfg.mealCount ?? (isManualMeal ? 1 : 0);
  if (snackDaysEl) snackDaysEl.value = cfg.snackDays ?? cfg.mealDays ?? days;
  if (snackCountEl) snackCountEl.value = cfg.snackCount ?? 0;

  renderCockpitManualMeals(empId);

  const deductSummaryEl = document.getElementById('rc_deductionSummary');
  const deductAmountEl = document.getElementById('rc_deductionAmount');
  const netUhAmountEl = document.getElementById('rc_netUhAmount');
  const totalDeduct = (b.mealDeduction || 0) + (b.snackDeduction || 0);

  if (deductAmountEl) deductAmountEl.textContent = typeof rp === 'function' ? (totalDeduct > 0 ? '- ' + rp(totalDeduct) : 'Rp 0') : (totalDeduct > 0 ? '- Rp ' + totalDeduct : 'Rp 0');
  if (netUhAmountEl) netUhAmountEl.textContent = typeof rp === 'function' ? rp(b.uh) : 'Rp ' + b.uh;
  if (deductSummaryEl && !deductAmountEl) {
    deductSummaryEl.innerHTML = `Total Potongan Konsumsi: <strong>${typeof rp === 'function' ? rp(totalDeduct) : 'Rp ' + totalDeduct}</strong>`;
  }

  const repInfoEl = document.getElementById('rc_repInfo');
  if (repInfoEl) repInfoEl.style.display = b.representatifGugur ? '' : 'none';

  // Update UH Effective Rate summary card
  const hariUh = b.uhPaidReduced ? b.uhDays : days; // hari yang benar-benar dibayar
  const uhEffectiveRateEl = document.getElementById('rc_uhEffectiveRate');
  const uhEffectiveSubEl = document.getElementById('rc_uhEffectiveSub');
  if (uhEffectiveRateEl) {
    if (b.isMixedUh) {
      const effectiveDailyRate = hariUh > 0 ? Math.round(b.uhGross / hariUh) : 0;
      uhEffectiveRateEl.textContent = typeof rp === 'function' ? rp(effectiveDailyRate) : 'Rp ' + effectiveDailyRate;
    } else {
      const effRate = hariUh > 0 ? Math.round(b.uhGross / hariUh) : 0;
      uhEffectiveRateEl.textContent = typeof rp === 'function' ? rp(effRate) : 'Rp ' + effRate;
    }
  }
  if (uhEffectiveSubEl) {
    if (b.isMixedUh) {
      uhEffectiveSubEl.textContent = `${b.uhDaysKdo}h KDO + ${b.uhDaysSewa}h sewa + ${b.uhDaysFull}h mandiri • Total ${hariUh} hari`;
    } else if (Number(cfg.uhPercent) === 0.6 && supportsFacilityRule && isMultiProvUh) {
      const appliedNames = b.uhMultiLegDetails.filter(l => l.facilityApplies && !l.isDkiNoUh).map(l => l.provShort);
      const facText = appliedNames.length > 0
        ? `${isKdoFacility ? 'KDO' : 'Sewa kendaraan'} di ${appliedNames.join(', ')}`
        : 'Belum ada provinsi dipilih (100% penuh)';
      uhEffectiveSubEl.textContent = `${facText} • ${hariUh} hari dibayar`;
    } else {
      const persenText = cfg.jenisKeg === 'diklat'
        ? 'Tarif Uang Harian Diklat'
        : cfg.jenisKeg === 'fullboard'
        ? 'Tarif Uang Harian Fullboard'
        : Number(cfg.uhPercent) === 0.6
        ? (uhAlasanVal === 'Menggunakan Kendaraan Dinas Operasional' ? 'KDO • potong Rp170.000/hari' : 'Sewa kendaraan • 60% tarif SBM')
        : 'Uang Harian Penuh';
      uhEffectiveSubEl.textContent = `${persenText} • ${hariUh} hari dibayar`;
    }
  }

  // Meal & snack rate badges
  const mealRateBadge = document.getElementById('rc_mealRateBadge');
  const snackRateBadge = document.getElementById('rc_snackRateBadge');
  if (mealRateBadge) mealRateBadge.textContent = `@ ${typeof rp === 'function' ? rp(sbm ? sbm.makan : 0) : 'Rp ' + (sbm ? sbm.makan : 0)}`;
  if (snackRateBadge) snackRateBadge.textContent = `@ ${typeof rp === 'function' ? rp(sbm ? sbm.snack : 0) : 'Rp ' + (sbm ? sbm.snack : 0)}`;

  // Pane 2: Hotel
  const hotelActiveEl = document.getElementById('rc_hotelActive');
  const hotelBodyEl = document.getElementById('rc_hotelBody');
  const btnHotelSbm = document.getElementById('rc_btnHotelSbm');
  const btnHotelManual = document.getElementById('rc_btnHotelManual');
  const hotelSbmCard = document.getElementById('rc_hotelSbmCard');
  const hotelManualCard = document.getElementById('rc_hotelManualCard');
  const isManualHotel = cfg.hotelMode === 'manual';

  if (hotelActiveEl) hotelActiveEl.checked = !!cfg.hotelActive;
  if (hotelBodyEl) hotelBodyEl.style.display = cfg.hotelActive ? 'block' : 'none';
  if (btnHotelSbm) btnHotelSbm.classList.toggle('active', !isManualHotel);
  if (btnHotelManual) btnHotelManual.classList.toggle('active', isManualHotel);
  const radHotelSbm = typeof document.querySelector === 'function' ? document.querySelector('input[name="rc_hotelMode"][value="sbm"]') : null;
  const radHotelManual = typeof document.querySelector === 'function' ? document.querySelector('input[name="rc_hotelMode"][value="manual"]') : null;
  if (radHotelSbm) radHotelSbm.checked = !isManualHotel;
  if (radHotelManual) radHotelManual.checked = isManualHotel;

  if (hotelSbmCard) hotelSbmCard.style.display = isManualHotel ? 'none' : 'block';
  if (hotelManualCard) hotelManualCard.style.display = isManualHotel ? 'block' : 'none';

  const sbmRate = sbm ? getHotelRate(sbm, emp.gol) : 0;
  const hotelGolLabel = document.getElementById('rc_hotelGolLabel');
  const hotelSbmRate = document.getElementById('rc_hotelSbmRate');
  const hotelRatePerNight = document.getElementById('rc_hotelRatePerNight');
  const hotelNightsLabel = document.getElementById('rc_hotelNightsLabel');
  const hotelSbmNights = document.getElementById('rc_hotelSbmNights');
  const hotelSbmTotal = document.getElementById('rc_hotelSbmTotal');
  const hotelProvNameEl = document.getElementById('rc_hotelProvName');

  const activeNights = (cfg.hotelNights > 0) ? cfg.hotelNights : (nights > 0 ? nights : 1);

  if (hotelGolLabel) hotelGolLabel.textContent = `Gol. ${emp.gol || '-'}`;
  if (hotelSbmRate) hotelSbmRate.textContent = typeof rp === 'function' ? rp(sbmRate) : 'Rp ' + sbmRate;
  if (hotelRatePerNight) hotelRatePerNight.textContent = typeof rp === 'function' ? rp(sbmRate) : 'Rp ' + sbmRate;
  if (hotelNightsLabel) hotelNightsLabel.textContent = `${activeNights} malam`;
  if (hotelSbmNights) hotelSbmNights.value = activeNights;
  if (hotelSbmTotal) hotelSbmTotal.textContent = typeof rp === 'function' ? rp(sbmRate * activeNights) : 'Rp ' + (sbmRate * activeNights);
  if (hotelProvNameEl) hotelProvNameEl.textContent = `PMK SBM 2026 • ${sbm ? (typeof formatProvinsi === 'function' ? formatProvinsi(sbm.provinsi) : sbm.provinsi) : 'Provinsi Tujuan'}`;

  const hotelNameEl = document.getElementById('rc_hotelName') || document.getElementById('rc_hotelNameSbm');
  const hotelNameManualEl = document.getElementById('rc_hotelNameManual');
  if (hotelNameEl) hotelNameEl.value = cfg.hotelName || '';
  if (hotelNameManualEl) hotelNameManualEl.value = cfg.hotelName || '';

  const hotelNightsEl = document.getElementById('rc_hotelNights') || document.getElementById('rc_hotelNightsManual');
  if (hotelNightsEl && hotelNightsEl.tagName === 'INPUT') hotelNightsEl.value = cfg.hotelNights || nights || 1;

  const hotelPriceEl = document.getElementById('rc_hotelPrice') || document.getElementById('rc_hotelRateManual');
  if (hotelPriceEl) hotelPriceEl.value = cfg.hotelPrice ? (typeof rp === 'function' ? rp(cfg.hotelPrice) : 'Rp ' + cfg.hotelPrice) : '';

  renderCockpitManualHotels(empId);

  const hasHotelRefundEl = document.getElementById('rc_hasHotelRefund');
  const hotelRefundBodyEl = document.getElementById('rc_hotelRefundBody');
  if (hasHotelRefundEl) hasHotelRefundEl.checked = !!cfg.hotelRefundActive;
  if (hotelRefundBodyEl) hotelRefundBodyEl.style.display = cfg.hotelRefundActive ? 'block' : 'none';
  renderCockpitRefundList(empId, 'hotel');

  // Pane 3: Tiket
  renderCockpitTickets(empId);

  const hasTicketRefundEl = document.getElementById('rc_hasTicketRefund');
  const ticketRefundBodyEl = document.getElementById('rc_ticketRefundBody');
  if (hasTicketRefundEl) hasTicketRefundEl.checked = !!cfg.ticketRefundActive;
  if (ticketRefundBodyEl) ticketRefundBodyEl.style.display = cfg.ticketRefundActive ? 'block' : 'none';
  renderCockpitRefundList(empId, 'ticket');

  // Pane 4: Transport
  renderRincianTransportEditor(empId);

  updateCockpitKpi(empId);

  // Keep active cockpit tab visible
  if (typeof switchCockpitTab === 'function') {
    switchCockpitTab(currentCockpitTab || 'uh');
  }
}

// Kotak hari pada panel Uang Harian: hijau = dibayar, arsir = hanya pertanggungjawaban
function renderUhPaidPips(paid, total) {
  const box = document.getElementById('rc_uhPaidPips');
  const info = document.getElementById('rc_uhPaidInfo');
  if (box) {
    box.innerHTML = Array.from({ length: Math.min(total, 31) }, (_, i) =>
      `<button type="button" class="uhp-pip${i < paid ? ' on' : ''}" aria-pressed="${i < paid}" title="Bayar ${i + 1} hari" onclick="setUhPaidDays(${i + 1})">${i + 1}</button>`
    ).join('');
  }
  if (info) {
    info.textContent = paid < total
      ? `${paid} dari ${total} hari SPT dibayar, ${total - paid} hari tanpa uang harian.`
      : `Semua ${total} hari SPT dibayar. Ketuk angka bila ada hari yang hanya pertanggungjawaban tiket.`;
  }
}

function setUhPaidDays(n) {
  const el = document.getElementById('rc_uhPaidDays');
  if (!el) return;
  el.value = Math.max(0, Math.min(n, Number(el.max) || 0));
  onCockpitUHChange();
}

function stepUhPaidDays(delta) {
  setUhPaidDays((parseInt(document.getElementById('rc_uhPaidDays')?.value, 10) || 0) + delta);
}

function onCockpitUHChange(isBlur = false) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.uhActive = !!document.getElementById('rc_uhActive')?.checked;
  const uhVal = document.getElementById('rc_uhPercent')?.value;
  cfg.uhPercent = (uhVal === 'custom') ? 'custom' : (Number(uhVal) || 1);
  cfg.jenisKeg = document.getElementById('rc_jenisKeg')?.value || 'biasa';

  const { days } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { days: 1 };
  const paidEl = document.getElementById('rc_uhPaidDays');
  if (paidEl) {
    const n = parseInt(paidEl.value, 10);
    cfg.uhPaidDays = Number.isFinite(n) && n >= 0 && n < days ? n : null;
  }
  const uhAlasanVal = (cfg.uhPercent === 'custom')
    ? (document.getElementById('rc_uhAlasan60')?.value || cfg.uhAlasan60 || 'Sewa Kendaraan')
    : (document.getElementById('rc_uhAlasan60')?.value || cfg.uhAlasan60 || 'Sewa Kendaraan');
  if (uhAlasanVal) cfg.uhAlasan60 = uhAlasanVal;
  if (cfg.uhPercent === 'custom') {
    const mixedDays = getMixedUhDayCounts(cfg, getUhPaidDays(cfg, days));
    cfg.uhDaysKdo = mixedDays.daysKdo;
    cfg.uhDaysSewa = mixedDays.daysSewa;
    cfg.uhDaysFull = mixedDays.daysFull;
  }

  const mealDaysEl = document.getElementById('rc_mealDays') || document.getElementById('rc_hariMakan');
  const mealCountEl = document.getElementById('rc_mealCount') || document.getElementById('rc_makanCount');
  const snackDaysEl = document.getElementById('rc_snackDays');
  const snackCountEl = document.getElementById('rc_snackCount');

  cfg.mealDays = Number(mealDaysEl?.value) || null;
  cfg.mealCount = Number(mealCountEl?.value) || 0;
  const rawSnackDays = Number(snackDaysEl?.value);
  cfg.snackDays = Number.isFinite(rawSnackDays) && snackDaysEl?.value !== '' ? Math.max(0, rawSnackDays) : null;
  cfg.snackCount = Number(snackCountEl?.value) || 0;

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function onCockpitUHMixedDaysChange(trigger) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  const { days: hariTugas } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { days: 1 };
  const days = getUhPaidDays(cfg, hariTugas); // campuran dibagi dari hari yang dibayar

  let kdoVal = parseInt(document.getElementById('rc_uhDaysKdo')?.value, 10);
  let sewaVal = parseInt(document.getElementById('rc_uhDaysSewa')?.value, 10);
  let fullVal = parseInt(document.getElementById('rc_uhDaysFull')?.value, 10);
  if (isNaN(kdoVal) || kdoVal < 0) kdoVal = 0;
  if (isNaN(sewaVal) || sewaVal < 0) sewaVal = 0;
  if (isNaN(fullVal) || fullVal < 0) fullVal = 0;

  if (trigger === 'kdo') {
    kdoVal = Math.min(kdoVal, days);
    sewaVal = Math.min(sewaVal, Math.max(0, days - kdoVal));
    fullVal = Math.max(0, days - kdoVal - sewaVal);
  } else if (trigger === 'sewa') {
    sewaVal = Math.min(sewaVal, days);
    kdoVal = Math.min(kdoVal, Math.max(0, days - sewaVal));
    fullVal = Math.max(0, days - kdoVal - sewaVal);
  } else if (trigger === 'full') {
    fullVal = Math.min(fullVal, days);
    const facilityDays = Math.max(0, days - fullVal);
    sewaVal = Math.min(sewaVal, facilityDays);
    kdoVal = facilityDays - sewaVal;
  }

  cfg.uhDaysKdo = kdoVal;
  cfg.uhDaysSewa = sewaVal;
  cfg.uhDaysFull = fullVal;

  const kdoInput = document.getElementById('rc_uhDaysKdo');
  const sewaInput = document.getElementById('rc_uhDaysSewa');
  const fullInput = document.getElementById('rc_uhDaysFull');
  if (kdoInput) kdoInput.value = kdoVal;
  if (sewaInput) sewaInput.value = sewaVal;
  if (fullInput) fullInput.value = fullVal;

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function onCockpitUHFacilityProvChange(legKey, isChecked) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId) || !legKey) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  const current = Array.isArray(cfg.uhFacilityProvIds) ? cfg.uhFacilityProvIds.map(String) : [];
  const next = new Set(current);
  if (isChecked) next.add(String(legKey));
  else next.delete(String(legKey));
  cfg.uhFacilityProvIds = [...next];

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function onCockpitMultiProvMixedDaysChange(legKey, trigger, rawVal) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId) || !legKey) return;

  const emp = employees.find(e => e.id === empId);
  if (!emp) return;

  const activeEl = document.activeElement;
  const activeId = activeEl && activeEl.id ? activeEl.id : null;
  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;

  const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(empId) : [];
  const grouped = typeof groupUhLegsByProvince === 'function' ? groupUhLegsByProvince(legs) : [];
  const currentByLeg = typeof getMultiProvMixedLegCounts === 'function' ? getMultiProvMixedLegCounts(cfg, grouped) : {};
  const targetLeg = grouped.find(l => (typeof getUhLegKey === 'function' ? getUhLegKey(l) : '') === String(legKey));
  if (!targetLeg || targetLeg.isDkiNoUh) return;

  const legDays = Math.max(0, Number(targetLeg.days) || 0);
  const prev = currentByLeg[legKey] || { daysKdo: 0, daysSewa: 0, daysFull: legDays };
  let kdoVal = prev.daysKdo;
  let sewaVal = prev.daysSewa;
  let fullVal = prev.daysFull;

  let parsed = parseInt(rawVal, 10);
  if (isNaN(parsed) || parsed < 0) parsed = 0;

  if (trigger === 'kdo') {
    kdoVal = Math.min(parsed, legDays);
    sewaVal = Math.min(sewaVal, Math.max(0, legDays - kdoVal));
    fullVal = Math.max(0, legDays - kdoVal - sewaVal);
  } else if (trigger === 'sewa') {
    sewaVal = Math.min(parsed, legDays);
    kdoVal = Math.min(kdoVal, Math.max(0, legDays - sewaVal));
    fullVal = Math.max(0, legDays - kdoVal - sewaVal);
  } else if (trigger === 'full') {
    fullVal = Math.min(parsed, legDays);
    const facilityDays = Math.max(0, legDays - fullVal);
    sewaVal = Math.min(sewaVal, facilityDays);
    kdoVal = facilityDays - sewaVal;
  }

  const nextMap = {};
  grouped.forEach(l => {
    const k = typeof getUhLegKey === 'function' ? getUhLegKey(l) : '';
    if (!k) return;
    nextMap[k] = k === String(legKey)
      ? { daysKdo: kdoVal, daysSewa: sewaVal, daysFull: fullVal }
      : (currentByLeg[k] || { daysKdo: 0, daysSewa: 0, daysFull: l.isDkiNoUh ? 0 : Math.max(0, Number(l.days) || 0) });
  });
  cfg.uhMultiLegMixed = nextMap;

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();

  if (activeId) {
    const refocused = document.getElementById(activeId);
    if (refocused) {
      refocused.focus();
      if (typeof refocused.select === 'function') {
        try { refocused.setSelectionRange(refocused.value.length, refocused.value.length); } catch (_) {}
      }
    }
  }
}

function toggleRincianUhAlasan(empId) {
  const targetId = Number(empId);
  const cfg = typeof getEmployeeCostConfig === 'function' ? getEmployeeCostConfig(targetId) : null;
  if (!cfg) return;
  cfg.isCustomized = true;
  cfg.uhAlasan60 = (cfg.uhAlasan60 === 'Menggunakan Kendaraan Dinas Operasional') ? 'Sewa Kendaraan' : 'Menggunakan Kendaraan Dinas Operasional';

  const selAlasan = document.getElementById('rc_uhAlasan60');
  if (selAlasan) selAlasan.value = cfg.uhAlasan60;

  if (typeof renderRincianCockpit === 'function') renderRincianCockpit(targetId);
  if (typeof renderRincian === 'function') renderRincian();
}

function onCockpitKonsumsiToggle() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hasKonsumsi = !!document.getElementById('rc_hasKonsumsi')?.checked;

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function setCockpitMealMode(mode) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.mealMode = mode;

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function renderCockpitManualMeals(empId) {
  const tbody = document.getElementById('rc_manualMealList') || document.getElementById('rc_manualMealRows');
  if (!tbody) return;

  const cfg = getEmployeeCostConfig(empId);
  const meals = cfg.manualMeals || [];
  const { days } = getEmpDays(empId);

  if (meals.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center; padding:12px; color:var(--text-sub);">
          Belum ada sesi makan riil. Klik <strong>+ Tambah Sesi Makan</strong> di bawah.
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = meals.map((m, idx) => {
    let dayOptions = '';
    const maxDays = Math.max(days || 1, 1);
    for (let d = 1; d <= maxDays; d++) {
      const selected = m.day == d ? 'selected' : '';
      dayOptions += `<option value="${d}" ${selected}>Hari ${d}</option>`;
    }

    const dispAmount = m.price > 0 ? (typeof rp === 'function' ? rp(m.price) : 'Rp ' + m.price) : '';

    return `
      <tr data-idx="${idx}">
        <td style="text-align:center;">${idx + 1}</td>
        <td>
          <select class="cockpit-meal-day form-input-sm" onchange="onCockpitManualMealChange(this, ${idx}, true)">
            ${dayOptions}
          </select>
        </td>
        <td>
          <select class="cockpit-meal-session form-input-sm" onchange="onCockpitManualMealChange(this, ${idx}, true)">
            <option value="Makan Pagi" ${m.session === 'Makan Pagi' ? 'selected' : ''}>Makan Pagi</option>
            <option value="Makan Siang" ${m.session === 'Makan Siang' ? 'selected' : ''}>Makan Siang</option>
            <option value="Makan Malam" ${m.session === 'Makan Malam' ? 'selected' : ''}>Makan Malam</option>
          </select>
        </td>
        <td>
          <input type="text" class="cockpit-meal-price form-input-sm" placeholder="Rp 0" value="${dispAmount}" onfocus="this.select()" oninput="onCockpitManualMealChange(this, ${idx}, false)" onblur="onCockpitManualMealChange(this, ${idx}, true)">
        </td>
        <td style="text-align:center;">
          <button type="button" class="manual-meal-btn-del btn-del-sm" onclick="removeCockpitManualMealRow(${idx})" title="Hapus sesi makan" aria-label="Hapus sesi makan">✕</button>
        </td>
      </tr>
    `;
  }).join('');
}

function addCockpitManualMealRow() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  if (!cfg.manualMeals) cfg.manualMeals = [];

  const { days } = getEmpDays(empId);
  const maxDays = Math.max(days || 1, 1);

  let targetDay = 1;
  let targetSession = 'Makan Siang';
  const sessions = ['Makan Pagi', 'Makan Siang', 'Makan Malam'];

  let found = false;
  for (let d = 1; d <= maxDays; d++) {
    for (const s of sessions) {
      const exists = cfg.manualMeals.some(m => m.day == d && m.session === s);
      if (!exists) {
        targetDay = d;
        targetSession = s;
        found = true;
        break;
      }
    }
    if (found) break;
  }

  if (!found) {
    alert(`Seluruh sesi makan untuk durasi perjalanan (${maxDays} hari) sudah terinput.`);
    return;
  }

  cfg.manualMeals.push({
    day: targetDay,
    session: targetSession,
    price: 0
  });

  renderCockpitManualMeals(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function removeCockpitManualMealRow(idx) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  if (cfg.manualMeals && cfg.manualMeals[idx]) {
    cfg.manualMeals.splice(idx, 1);
  }

  renderCockpitManualMeals(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function onCockpitManualMealChange(el, idx, isBlur = false) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  if (!cfg.manualMeals || !cfg.manualMeals[idx]) return;

  const row = el.closest ? el.closest('tr') : el.parentElement?.closest('tr');
  if (!row) return;

  const dayVal = Number(row.querySelector('.cockpit-meal-day')?.value) || 1;
  const sessionVal = row.querySelector('.cockpit-meal-session')?.value || 'Makan Siang';
  let priceVal = (typeof parseNumber === 'function' ? parseNumber(row.querySelector('.cockpit-meal-price')?.value) : Number(row.querySelector('.cockpit-meal-price')?.value)) || 0;

  if (isBlur) {
    const isDuplicate = cfg.manualMeals.some((m, i) => i !== idx && m.day == dayVal && m.session === sessionVal);
    if (isDuplicate) {
      alert(`Perhatian: Hari ${dayVal} untuk sesi ${sessionVal} sudah pernah diinput.`);
    }

    const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
    if (sbm && sbm.makan > 0 && priceVal > sbm.makan) {
      priceVal = sbm.makan;
      const priceInput = row.querySelector('.cockpit-meal-price');
      if (priceInput) priceInput.value = typeof rp === 'function' ? rp(sbm.makan) : `Rp ${sbm.makan}`;
      openMealLimitModal(`Hari ${dayVal}`, sbm.makan);
    } else {
      const priceInput = row.querySelector('.cockpit-meal-price');
      if (priceInput) {
        if (priceVal > 0) priceInput.value = typeof rp === 'function' ? rp(priceVal) : `Rp ${priceVal}`;
        else if (typeof isFormulaExpression === 'function' && isFormulaExpression(priceInput.value)) priceInput.value = '';
      }
    }
  }

  cfg.isCustomized = true;
  cfg.manualMeals[idx].day = dayVal;
  cfg.manualMeals[idx].session = sessionVal;
  cfg.manualMeals[idx].price = priceVal;

  const deductSummaryEl = document.getElementById('rc_deductionSummary');
  if (deductSummaryEl) {
    const emp = employees.find(e => e.id === empId);
    if (emp) {
      const b = hitungBiaya(emp);
      const totalDeduct = (b.mealDeduction || 0) + (b.snackDeduction || 0);
      deductSummaryEl.innerHTML = `Total Potongan Konsumsi: <strong>${typeof rp === 'function' ? rp(totalDeduct) : 'Rp ' + totalDeduct}</strong>`;
    }
  }

  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

function switchCockpitTab(tabKey) {
  if (!tabKey) tabKey = 'uh';
  currentCockpitTab = tabKey;

  // Update tabs
  const tabs = (typeof document.querySelectorAll === 'function') ? (document.querySelectorAll('.rincian-cockpit-tab') || []) : [];
  tabs.forEach(btn => {
    const isTarget = typeof btn.getAttribute === 'function' ? (btn.getAttribute('data-tab') === tabKey) : (btn.dataset && btn.dataset.tab === tabKey);
    btn.classList.toggle('active', isTarget);
    if (typeof btn.setAttribute === 'function') {
      btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    }
  });

  // Update panes
  const panes = (typeof document.querySelectorAll === 'function') ? (document.querySelectorAll('.rincian-cockpit-pane') || []) : [];
  panes.forEach(pane => {
    pane.classList.remove('active');
  });
  const targetPane = document.getElementById('pane_' + tabKey);
  if (targetPane) {
    targetPane.classList.add('active');
  }

  // Ensure content in active pane is rendered
  const select = document.getElementById('rincianPegawai');
  const empId = select && select.value !== '' ? Number(select.value) : null;
  if (empId !== null && !isNaN(empId)) {
    if (tabKey === 'tiket') {
      if (typeof renderCockpitTickets === 'function') renderCockpitTickets(empId);
    } else if (tabKey === 'transport') {
      if (typeof renderRincianTransportEditor === 'function') renderRincianTransportEditor(empId);
    }
  }
}

function onCockpitHotelModeChange(mode) {
  setCockpitHotelMode(mode);
}

function onCockpitMealModeChange(mode) {
  setCockpitMealMode(mode);
}

function onCockpitHotelChange(isBlur = false, inputEl = null) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
  const emp = employees.find(e => e.id === empId);
  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hotelActive = !!document.getElementById('rc_hotelActive')?.checked;

  const hotelBodyEl = document.getElementById('rc_hotelBody');
  if (hotelBodyEl) hotelBodyEl.style.display = cfg.hotelActive ? 'block' : 'none';

  if (cfg.hotelMode === 'manual') {
    const nameEl = document.getElementById('rc_hotelNameManual') || document.getElementById('rc_hotelName');
    const nightsEl = document.getElementById('rc_hotelNights') || document.getElementById('rc_hotelNightsManual');
    const priceEl = document.getElementById('rc_hotelPrice') || document.getElementById('rc_hotelRateManual');

    if (nameEl) cfg.hotelName = nameEl.value || '';
    if (nightsEl && nightsEl.tagName === 'INPUT') cfg.hotelNights = Number(nightsEl.value) || 1;
    if (priceEl) {
      cfg.hotelPrice = (typeof parseNumber === 'function' ? parseNumber(priceEl.value) : Number(priceEl.value)) || 0;
    }
  } else {
    const nameEl = document.getElementById('rc_hotelName') || document.getElementById('rc_hotelNameManual') || document.getElementById('rc_hotelNameSbm');
    const sbmNightsEl = document.getElementById('rc_hotelSbmNights');
    if (nameEl) cfg.hotelName = nameEl.value || '';
    if (sbmNightsEl && sbmNightsEl.tagName === 'INPUT') cfg.hotelNights = Number(sbmNightsEl.value) || 1;
    const sbmRate = sbm ? getHotelRate(sbm, emp ? emp.gol : '') : 0;
    const hotelSbmTotal = document.getElementById('rc_hotelSbmTotal');
    if (hotelSbmTotal) {
      const activeNights = cfg.hotelNights || 1;
      hotelSbmTotal.textContent = typeof rp === 'function' ? rp(sbmRate * activeNights) : 'Rp ' + (sbmRate * activeNights);
    }
  }

  if (isBlur) {
    const priceEl = document.getElementById('rc_hotelPrice') || document.getElementById('rc_hotelRateManual');
    if (sbm && emp && cfg.hotelMode === 'manual') {
      const sbmHotelRate = typeof getHotelRate === 'function' ? getHotelRate(sbm, emp.gol) : 0;
      if (sbmHotelRate > 0 && cfg.hotelPrice > sbmHotelRate) {
        cfg.hotelPrice = sbmHotelRate;
        if (priceEl) priceEl.value = typeof rp === 'function' ? rp(sbmHotelRate) : `Rp ${sbmHotelRate}`;
        openSbmLimitModal({
          title: 'Melebihi Batas Plafon SBM Hotel',
          component: `Tarif Hotel Golongan ${emp.gol}`,
          maxRate: sbmHotelRate,
          provName: sbm.provinsi,
          msg: `Tarif hotel per malam untuk <strong>Golongan ${emp.gol}</strong> di <strong>${typeof formatProvinsi === 'function' ? formatProvinsi(sbm.provinsi) : sbm.provinsi}</strong> tidak boleh melebihi batas Standar Biaya Masukan (SBM) sebesar <strong>${typeof rp === 'function' ? rp(sbmHotelRate) : 'Rp ' + sbmHotelRate}</strong> / malam. Nilai otomatis disesuaikan ke pagu maksimal SBM.`
        });
      }
    }
    if (priceEl && cfg.hotelPrice > 0) {
      priceEl.value = typeof rp === 'function' ? rp(cfg.hotelPrice) : `Rp ${cfg.hotelPrice}`;
    }
  }

  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

function getEmployeeManualHotelsList(cfg, fallbackNights = 1) {
  if (!cfg) return [];
  if (Array.isArray(cfg.hotels) && cfg.hotels.length > 0) {
    return cfg.hotels.map(h => ({
      name: h?.name || '',
      provId: String(h?.provId || ''),
      nights: Math.max(0, Number(h?.nights) || 0),
      price: Math.max(0, Number(h?.price) || 0)
    }));
  }
  return [{
    name: cfg.hotelName || '',
    provId: String(cfg.hotelProvId || ''),
    nights: (cfg.hotelNights > 0) ? Number(cfg.hotelNights) : Math.max(1, Number(fallbackNights) || 1),
    price: Math.max(0, Number(cfg.hotelPrice) || 0)
  }];
}

function syncLegacyHotelFieldsFromList(cfg) {
  if (!cfg || !Array.isArray(cfg.hotels) || !cfg.hotels.length) return;
  const totalNights = cfg.hotels.reduce((s, h) => s + Math.max(0, Number(h.nights) || 0), 0);
  const first = cfg.hotels[0];
  const names = cfg.hotels.map(h => (h.name || '').trim()).filter(Boolean);
  cfg.hotelName = names.length ? names.join(' dan ') : (first.name || '');
  cfg.hotelProvId = String(first.provId || '');
  cfg.hotelNights = Math.max(1, totalNights || 1);
  cfg.hotelPrice = Number(first.price) || 0;
}

function buildCockpitHotelProvOptionsHtml(selectedProvId, defaultLabel) {
  const list = (typeof sbmData !== 'undefined' && Array.isArray(sbmData)) ? sbmData : [];
  const safeEsc = s => (typeof escHtml === 'function' ? escHtml(s) : String(s || ''));
  const opts = [`<option value="">-- Ikut Provinsi Pegawai (${safeEsc(defaultLabel)}) --</option>`];
  list.forEach(s => {
    const label = typeof formatProvinsi === 'function' ? formatProvinsi(s.provinsi) : s.provinsi;
    const sel = String(selectedProvId || '') === String(s.id) ? 'selected' : '';
    opts.push(`<option value="${s.id}" ${sel}>${safeEsc(label)}</option>`);
  });
  return opts.join('');
}

function resolveHotelRowSbm(empId, provId) {
  if (provId && typeof sbmData !== 'undefined' && Array.isArray(sbmData)) {
    const matched = sbmData.find(s => String(s.id) === String(provId));
    if (matched) return matched;
  }
  return typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
}

function renderCockpitManualHotels(empId) {
  const container = document.getElementById('rc_hotelManualList');
  if (!container) return;
  const emp = employees.find(e => e.id === empId);
  if (!emp) return;
  const cfg = getEmployeeCostConfig(empId);
  const { nights } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { nights: 1 };
  const fallbackNights = Math.max(1, nights || 1);

  if (!Array.isArray(cfg.hotels) || cfg.hotels.length === 0) {
    cfg.hotels = getEmployeeManualHotelsList(cfg, fallbackNights);
  }
  const hotels = cfg.hotels;

  const quickWrap = document.getElementById('rc_hotelMultiQuickWrap');
  if (quickWrap) {
    const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(empId) : [];
    quickWrap.style.display = legs.length >= 2 ? 'flex' : 'none';
  }

  const empSbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
  const defaultProvLabel = empSbm ? (typeof formatProvinsi === 'function' ? formatProvinsi(empSbm.provinsi) : empSbm.provinsi) : 'Utama';
  const safeEsc = s => (typeof escHtml === 'function' ? escHtml(s) : String(s || ''));
  const fmtRp = v => (typeof rp === 'function' ? rp(v) : 'Rp ' + v);

  let totalNights = 0;
  let totalAmount = 0;

  container.innerHTML = hotels.map((h, idx) => {
    const n = Math.max(1, Number(h.nights) || 1);
    const p = Math.max(0, Number(h.price) || 0);
    const sub = n * p;
    totalNights += n;
    totalAmount += sub;
    const rowSbm = resolveHotelRowSbm(empId, h.provId);
    const capRate = rowSbm && typeof getHotelRate === 'function' ? getHotelRate(rowSbm, emp.gol) : 0;
    const dispPrice = p > 0 ? fmtRp(p) : '';

    return `
      <div class="multi-hotel-card" data-idx="${idx}">
        <div class="multi-hotel-card-head">
          <div class="multi-hotel-head-left">
            <span class="multi-hotel-badge">Hotel ${idx + 1}</span>
            <span class="multi-hotel-cap-pill">Maks SBM Gol. ${safeEsc(emp.gol || '-')}: <strong>${fmtRp(capRate)}</strong>/mlm</span>
          </div>
          <div class="multi-hotel-head-right">
            <span class="multi-hotel-sub">${n} mlm × ${fmtRp(p)} = <strong>${fmtRp(sub)}</strong></span>
            ${hotels.length > 1 ? `<button type="button" class="btn btn-warn btn-sm multi-hotel-del" onclick="removeCockpitManualHotel(${idx})" title="Hapus hotel ini">Hapus</button>` : ''}
          </div>
        </div>
        <div class="multi-hotel-grid">
          <div class="hotel-form-group">
            <label class="hotel-form-label">
              <span class="label-text">Nama Penginapan / Hotel ${hotels.length > 1 ? idx + 1 : ''}</span>
            </label>
            <div class="hotel-input-icon-wrap">
              <span class="hotel-input-icon">🏨</span>
              <input type="text" class="cockpit-hotel-name hotel-field-input" placeholder="Contoh: Hotel Aston Bandung" value="${safeEsc(h.name || '')}" oninput="onCockpitManualHotelChange(this, ${idx}, false)" onblur="onCockpitManualHotelChange(this, ${idx}, true)">
            </div>
          </div>
          <div class="hotel-form-group">
            <label class="hotel-form-label">
              <span class="label-text">Provinsi Lokasi Hotel (Plafon SBM)</span>
            </label>
            <select class="cockpit-hotel-prov field-select-pro" onchange="onCockpitManualHotelChange(this, ${idx}, true)">
              ${buildCockpitHotelProvOptionsHtml(h.provId, defaultProvLabel)}
            </select>
          </div>
          <div class="hotel-form-group">
            <label class="hotel-form-label">
              <span class="label-text">Jumlah Malam</span>
            </label>
            <div class="hotel-stepper-control">
              <div class="hotel-stepper-wrap">
                <button type="button" class="stepper-btn" onclick="stepCockpitManualHotelNights(${idx}, -1)" title="Kurangi 1 malam">−</button>
                <input type="number" class="cockpit-hotel-nights stepper-input" min="1" max="60" value="${n}" oninput="onCockpitManualHotelChange(this, ${idx}, false)" onblur="onCockpitManualHotelChange(this, ${idx}, true)">
                <button type="button" class="stepper-btn" onclick="stepCockpitManualHotelNights(${idx}, 1)" title="Tambah 1 malam">+</button>
              </div>
              <span class="stepper-unit-badge">Malam</span>
            </div>
          </div>
          <div class="hotel-form-group">
            <label class="hotel-form-label">
              <span class="label-text">Tarif Riil / Malam (Rp)</span>
            </label>
            <input type="text" class="cockpit-hotel-price hotel-field-input" placeholder="Rp 0" value="${dispPrice}" onfocus="this.select()" oninput="onCockpitManualHotelChange(this, ${idx}, false)" onblur="onCockpitManualHotelChange(this, ${idx}, true)">
          </div>
        </div>
      </div>`;
  }).join('');

  const totalBadge = document.getElementById('rc_hotelManualTotalBadge');
  if (totalBadge) {
    totalBadge.innerHTML = `Total Penginapan (${hotels.length} hotel): <strong>${totalNights} malam · ${fmtRp(totalAmount)}</strong>`;
  }
}

function addCockpitManualHotel() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hotelActive = true;
  cfg.hotelMode = 'manual';
  const { nights } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { nights: 1 };
  if (!Array.isArray(cfg.hotels) || cfg.hotels.length === 0) {
    cfg.hotels = getEmployeeManualHotelsList(cfg, Math.max(1, nights || 1));
  }

  const nextIdx = cfg.hotels.length;
  const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(empId) : [];
  const nextLeg = legs[nextIdx];
  const defaultProvId = nextLeg && nextLeg.sbm ? String(nextLeg.sbm.id || '') : '';
  const defaultNights = nextLeg ? Math.max(1, Number(nextLeg.days) || 1) : 1;

  cfg.hotels.push({
    name: '',
    provId: defaultProvId,
    nights: defaultNights,
    price: 0
  });
  syncLegacyHotelFieldsFromList(cfg);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function removeCockpitManualHotel(idx) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  if (!Array.isArray(cfg.hotels) || cfg.hotels.length <= 1) return;
  cfg.isCustomized = true;
  cfg.hotels.splice(idx, 1);
  syncLegacyHotelFieldsFromList(cfg);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function stepCockpitManualHotelNights(idx, delta) {
  const card = document.querySelector(`#rc_hotelManualList .multi-hotel-card[data-idx="${idx}"]`);
  const input = card ? card.querySelector('.cockpit-hotel-nights') : null;
  if (!input) return;
  const curr = parseInt(input.value, 10) || 1;
  input.value = Math.max(1, curr + delta);
  onCockpitManualHotelChange(input, idx, true);
}

function syncCockpitHotelsWithMultiDest() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(empId) : [];
  if (legs.length < 2) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hotelActive = true;
  cfg.hotelMode = 'manual';
  const existing = Array.isArray(cfg.hotels) ? cfg.hotels : [];
  cfg.hotels = legs.map((leg, i) => {
    const prev = existing[i];
    const cityHint = leg.kota ? `Hotel (${leg.kota.split(',')[0].trim()})` : '';
    return {
      name: (prev && prev.name) ? prev.name : cityHint,
      provId: leg.sbm ? String(leg.sbm.id || '') : (prev?.provId || ''),
      nights: (prev && prev.nights > 0) ? prev.nights : Math.max(1, Number(leg.days) || 1),
      price: (prev && prev.price > 0) ? prev.price : 0
    };
  });
  syncLegacyHotelFieldsFromList(cfg);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function onCockpitManualHotelChange(el, idx, isBlur = false) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const emp = employees.find(e => e.id === empId);
  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hotelActive = !!document.getElementById('rc_hotelActive')?.checked;
  if (!Array.isArray(cfg.hotels) || !cfg.hotels[idx]) return;

  const card = el && el.closest ? el.closest('.multi-hotel-card') : document.querySelector(`#rc_hotelManualList .multi-hotel-card[data-idx="${idx}"]`);
  if (!card) return;

  const nameVal = card.querySelector('.cockpit-hotel-name')?.value || '';
  const provVal = card.querySelector('.cockpit-hotel-prov')?.value || '';
  const nightsVal = Math.max(1, parseInt(card.querySelector('.cockpit-hotel-nights')?.value, 10) || 1);
  const priceInput = card.querySelector('.cockpit-hotel-price');
  let priceVal = Math.max(0, (typeof parseNumber === 'function' ? parseNumber(priceInput?.value) : Number(priceInput?.value)) || 0);

  const rowSbm = resolveHotelRowSbm(empId, provVal);
  if (isBlur && rowSbm && emp) {
    const sbmHotelRate = typeof getHotelRate === 'function' ? getHotelRate(rowSbm, emp.gol) : 0;
    if (sbmHotelRate > 0 && priceVal > sbmHotelRate) {
      priceVal = sbmHotelRate;
      if (priceInput) priceInput.value = typeof rp === 'function' ? rp(sbmHotelRate) : `Rp ${sbmHotelRate}`;
      if (typeof openSbmLimitModal === 'function') {
        openSbmLimitModal({
          title: 'Melebihi Batas Plafon SBM Hotel',
          component: `Tarif Hotel ${idx + 1} (Golongan ${emp.gol})`,
          maxRate: sbmHotelRate,
          provName: rowSbm.provinsi,
          msg: `Tarif hotel per malam untuk <strong>Golongan ${emp.gol}</strong> di <strong>${typeof formatProvinsi === 'function' ? formatProvinsi(rowSbm.provinsi) : rowSbm.provinsi}</strong> tidak boleh melebihi batas SBM sebesar <strong>${typeof rp === 'function' ? rp(sbmHotelRate) : 'Rp ' + sbmHotelRate}</strong> / malam. Nilai otomatis disesuaikan ke pagu maksimal SBM.`
        });
      }
    } else if (priceInput) {
      if (priceVal > 0) priceInput.value = typeof rp === 'function' ? rp(priceVal) : `Rp ${priceVal}`;
      else if (typeof isFormulaExpression === 'function' && isFormulaExpression(priceInput.value)) priceInput.value = '';
    }
  }

  cfg.hotels[idx] = {
    name: nameVal,
    provId: String(provVal || ''),
    nights: nightsVal,
    price: priceVal
  };
  syncLegacyHotelFieldsFromList(cfg);

  const fmtRp = v => (typeof rp === 'function' ? rp(v) : 'Rp ' + v);
  const capRate = rowSbm && emp && typeof getHotelRate === 'function' ? getHotelRate(rowSbm, emp.gol) : 0;
  const capEl = card.querySelector('.multi-hotel-cap-pill strong');
  if (capEl) capEl.textContent = fmtRp(capRate);
  const subEl = card.querySelector('.multi-hotel-sub');
  if (subEl) subEl.innerHTML = `${nightsVal} mlm × ${fmtRp(priceVal)} = <strong>${fmtRp(nightsVal * priceVal)}</strong>`;

  const totalNights = cfg.hotels.reduce((s, h) => s + Math.max(1, Number(h.nights) || 1), 0);
  const totalAmount = cfg.hotels.reduce((s, h) => s + Math.max(1, Number(h.nights) || 1) * Math.max(0, Number(h.price) || 0), 0);
  const totalBadge = document.getElementById('rc_hotelManualTotalBadge');
  if (totalBadge) {
    totalBadge.innerHTML = `Total Penginapan (${cfg.hotels.length} hotel): <strong>${totalNights} malam · ${fmtRp(totalAmount)}</strong>`;
  }

  updateCockpitKpi(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function setCockpitHotelMode(mode) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg.hotelMode = mode;

  if (mode === 'manual' && (!Array.isArray(cfg.hotels) || cfg.hotels.length === 0)) {
    const { nights } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { nights: 1 };
    const legs = typeof getEmpDestinationLegs === 'function' ? getEmpDestinationLegs(empId) : [];
    const hasSingleInput = Boolean((cfg.hotelName || '').trim() || (Number(cfg.hotelPrice) || 0) > 0);
    if (!hasSingleInput && legs.length >= 2) {
      cfg.hotels = legs.map(leg => ({
        name: '',
        provId: leg.sbm ? String(leg.sbm.id || '') : '',
        nights: Math.max(1, Number(leg.days) || 1),
        price: 0
      }));
    } else {
      cfg.hotels = getEmployeeManualHotelsList(cfg, Math.max(1, nights || 1));
    }
    syncLegacyHotelFieldsFromList(cfg);
  }

  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function stepHotelSbmNights(delta) {
  const el = document.getElementById('rc_hotelSbmNights');
  if (!el) return;
  const curr = parseInt(el.value, 10) || 1;
  const next = Math.max(1, curr + delta);
  el.value = next;
  onCockpitHotelChange(false, el);
}

function stepHotelManualNights(delta) {
  const el = document.getElementById('rc_hotelNights');
  if (!el) return;
  const curr = parseInt(el.value, 10) || 1;
  const next = Math.max(1, curr + delta);
  el.value = next;
  onCockpitHotelChange(false, el);
}

function getTicketFieldMeta(name, dir = 'pp') {
  const n = String(name || '').toLowerCase();
  const isPP = dir === 'pp';
  const isPulang = dir === 'pulang';
  if (/pesawat|flight|udara|garuda|citilink|lion|batik|airasia|super\s*air|pelita/.test(n)) {
    return {
      codeLabel: 'No. Penerbangan',
      codePlaceholder: 'Mis: AK849, GA204',
      routeLabel: 'Rute Bandara',
      routePlaceholder: isPP ? 'Mis: CGK - SBY (PP)' : (isPulang ? 'Mis: SBY - CGK' : 'Mis: CGK - SBY')
    };
  }
  if (/whoosh|kcic|cepat/.test(n)) {
    return {
      codeLabel: 'No. Kereta / ID',
      codePlaceholder: 'Mis: G1234',
      routeLabel: 'Stasiun Asal - Tujuan',
      routePlaceholder: isPP ? 'Mis: Halim - Tegalluar (PP)' : (isPulang ? 'Mis: Padalarang - Halim' : 'Mis: Halim - Padalarang')
    };
  }
  if (/kereta|kai|\bka\b|argo|taksaka|bima|sembrani|lodaya/.test(n)) {
    return {
      codeLabel: 'Nama Kereta',
      codePlaceholder: 'Mis: Anggrek, Argo Lawu',
      routeLabel: 'Stasiun Asal - Tujuan',
      routePlaceholder: isPP ? 'Mis: Gambir - Tugu (PP)' : (isPulang ? 'Mis: Tugu - Gambir' : 'Mis: Gambir - Tugu')
    };
  }
  if (/kapal|pelni|ferry|fery|laut|\bkm\b|penyeberangan/.test(n)) {
    return {
      codeLabel: 'Nama / No. Kapal',
      codePlaceholder: 'Mis: KM Kelud',
      routeLabel: 'Pelabuhan / Tujuan',
      routePlaceholder: isPP ? 'Mis: Tg. Priok - Makassar (PP)' : (isPulang ? 'Mis: Makassar - Tg. Priok' : 'Mis: Tg. Priok - Makassar')
    };
  }
  return {
    codeLabel: 'ID / No. Tiket',
    codePlaceholder: 'Mis: AK849 / KA 10',
    routeLabel: 'Rute / Asal - Tujuan',
    routePlaceholder: isPP ? 'Mis: Asal - Tujuan (PP)' : 'Mis: Asal - Tujuan'
  };
}

function updateCockpitTicketRowHints(row, name, dir) {
  if (!row) return;
  const meta = getTicketFieldMeta(name, dir);
  const codeLabelEl = row.querySelector('.cockpit-ticket-code-label');
  const codeInputEl = row.querySelector('.cockpit-ticket-code');
  const routeLabelEl = row.querySelector('.cockpit-ticket-route-label');
  const routeInputEl = row.querySelector('.cockpit-ticket-route');
  if (codeLabelEl) codeLabelEl.textContent = meta.codeLabel;
  if (codeInputEl) codeInputEl.placeholder = meta.codePlaceholder;
  if (routeLabelEl) routeLabelEl.textContent = meta.routeLabel;
  if (routeInputEl) routeInputEl.placeholder = meta.routePlaceholder;
}

function renderCockpitTickets(empId) {
  const container = document.getElementById('rc_ticketList');
  const totalBadge = document.getElementById('rc_ticketTotalBadge');
  if (!container) return;

  const cfg = getEmployeeCostConfig(empId);
  const tickets = cfg.tickets || [];
  let total = 0;

  if (tickets.length === 0) {
    container.innerHTML = `
      <div class="emp-trans-empty">
        Belum ada tiket perjalanan untuk pegawai ini.
        Gunakan tombol <strong>+ Kereta Api</strong>, <strong>+ Pesawat</strong>, <strong>+ Whoosh</strong>, atau <strong>+ Kapal Laut</strong> di atas.
      </div>`;
  } else {
    const fmtAttr = (v) => (typeof escHtml === 'function' ? escHtml(v || '') : String(v || '').replace(/"/g, '&quot;'));
    container.innerHTML = tickets.map((t, idx) => {
      total += (t.amount || 0);
      const dispAmount = t.amount > 0 ? (typeof rp === 'function' ? rp(t.amount) : 'Rp ' + t.amount) : '';
      const dir = t.direction || 'pp';
      const meta = getTicketFieldMeta(t.name, dir);
      return `
        <div class="emp-trans-row cockpit-ticket-row" data-idx="${idx}">
          <div class="emp-trans-col emp-trans-name-col">
            <label class="emp-trans-label">Jenis Tiket</label>
            <input type="text" class="cockpit-ticket-name" placeholder="Tiket Pesawat / Kereta / Kapal..." value="${fmtAttr(t.name)}" oninput="onCockpitTicketChange(this, ${idx}, false)" onblur="onCockpitTicketChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-dir-col">
            <label class="emp-trans-label">Perjalanan / Arah</label>
            <select class="cockpit-ticket-direction" onchange="onCockpitTicketDirectionChange(this, ${idx})">
              <option value="pp" ${dir === 'pp' ? 'selected' : ''}>Pulang-Pergi (PP)</option>
              <option value="pergi" ${dir === 'pergi' ? 'selected' : ''}>Berangkat (Pergi)</option>
              <option value="pulang" ${dir === 'pulang' ? 'selected' : ''}>Pulang Saja</option>
            </select>
          </div>
          <div class="emp-trans-col emp-trans-code-col">
            <label class="emp-trans-label cockpit-ticket-code-label">${meta.codeLabel}</label>
            <input type="text" class="cockpit-ticket-code" placeholder="${meta.codePlaceholder}" value="${fmtAttr(t.code)}" oninput="onCockpitTicketChange(this, ${idx}, false)" onblur="onCockpitTicketChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-route-col">
            <label class="emp-trans-label cockpit-ticket-route-label">${meta.routeLabel}</label>
            <input type="text" class="cockpit-ticket-route" placeholder="${meta.routePlaceholder}" value="${fmtAttr(t.route)}" oninput="onCockpitTicketChange(this, ${idx}, false)" onblur="onCockpitTicketChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-amount-col">
            <label class="emp-trans-label">Harga Tiket (Rp)</label>
            <input type="text" class="cockpit-ticket-amount" placeholder="Rp 0" value="${dispAmount}" onfocus="this.select()" oninput="onCockpitTicketChange(this, ${idx}, false)" onblur="onCockpitTicketChange(this, ${idx}, true)">
          </div>
          <div class="emp-trans-col emp-trans-del-col">
            <label class="emp-trans-label">&nbsp;</label>
            <button type="button" class="btn btn-warn emp-trans-del-btn" onclick="removeCockpitTicket(${idx})">Hapus</button>
          </div>
        </div>
      `;
    }).join('');
  }

  if (totalBadge) {
    const emp = typeof employees !== 'undefined' ? employees.find(e => e.id === empId) : null;
    const b = emp && typeof hitungBiaya === 'function' ? hitungBiaya(emp) : null;
    const fmtMoney = (v) => (typeof rp === 'function' ? rp(v) : 'Rp ' + v);
    if (b && b.ticketRefund > 0) {
      totalBadge.innerHTML = `Total Tiket (Net): <strong>${fmtMoney(b.ticketNet)}</strong> <span style="font-size:11px;color:#dc2626;font-weight:600;">(Gross ${fmtMoney(b.ticketGross)} - Refund ${fmtMoney(b.ticketRefund)})</span>`;
    } else {
      totalBadge.innerHTML = `Total Tiket: <strong>${fmtMoney(total)}</strong>`;
    }
  }
}

function onCockpitTicketDirectionChange(selectEl, idx) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  if (!cfg.tickets || !cfg.tickets[idx]) return;

  const dir = selectEl.value || 'pp';
  cfg.isCustomized = true;
  cfg.tickets[idx].direction = dir;

  const row = selectEl.closest ? selectEl.closest('.emp-trans-row') : selectEl.parentElement?.closest('.emp-trans-row');
  const existingRoute = String(cfg.tickets[idx].route || '').trim();
  if (existingRoute) {
    const cleanedRoute = existingRoute.replace(/\s*\(PP\)\s*$/i, '').trim();
    const updatedRoute = dir === 'pp' ? `${cleanedRoute} (PP)` : cleanedRoute;
    cfg.tickets[idx].route = updatedRoute;
    const routeInput = row ? row.querySelector('.cockpit-ticket-route') : null;
    if (routeInput) routeInput.value = updatedRoute;
  }

  // Update suggested name if generic
  let currentName = cfg.tickets[idx].name || '';
  const baseName = currentName.replace(/\s*\((Berangkat|Pulang|PP|Pergi)\)\s*/gi, '').trim();
  if (baseName) {
    let suggestedName = baseName;
    if (dir === 'pergi') suggestedName = `${baseName} (Berangkat)`;
    else if (dir === 'pulang') suggestedName = `${baseName} (Pulang)`;
    else if (dir === 'pp') suggestedName = baseName;

    cfg.tickets[idx].name = suggestedName;
    const nameInput = row ? row.querySelector('.cockpit-ticket-name') : null;
    if (nameInput) nameInput.value = suggestedName;
  }

  updateCockpitTicketRowHints(row, cfg.tickets[idx].name, dir);
  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

function addCockpitTicketPreset(name, direction = 'pp') {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  if (!cfg.tickets) cfg.tickets = [];

  cfg.tickets.push({
    id: 'tkt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    name: name,
    direction: direction,
    code: '',
    route: '',
    amount: 0
  });

  renderCockpitTickets(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function addCockpitSeparateTicketsPreset(name = 'Tiket Kereta Api') {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  if (!cfg.tickets) cfg.tickets = [];

  cfg.tickets.push({
    id: 'tkt_' + Date.now() + '_dep_' + Math.random().toString(36).substr(2, 4),
    name: `${name} (Berangkat)`,
    direction: 'pergi',
    code: '',
    route: '',
    amount: 0
  });

  cfg.tickets.push({
    id: 'tkt_' + Date.now() + '_ret_' + Math.random().toString(36).substr(2, 4),
    name: `${name} (Pulang)`,
    direction: 'pulang',
    code: '',
    route: '',
    amount: 0
  });

  renderCockpitTickets(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function removeCockpitTicket(idx) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  if (cfg.tickets && cfg.tickets[idx]) {
    cfg.tickets.splice(idx, 1);
  }

  renderCockpitTickets(empId);
  renderRincianCockpit(empId);
  renderRincianEmpPills();
  if (typeof renderRincian === 'function') renderRincian();
}

function onCockpitTicketChange(inputEl, idx, isBlur = false) {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  if (isNaN(empId)) return;

  const cfg = getEmployeeCostConfig(empId);
  if (!cfg.tickets || !cfg.tickets[idx]) return;

  const row = inputEl.closest ? inputEl.closest('.emp-trans-row') : inputEl.parentElement?.closest('.emp-trans-row');
  if (!row) return;

  const nameVal = row.querySelector('.cockpit-ticket-name')?.value || '';
  const dirVal = row.querySelector('.cockpit-ticket-direction')?.value || cfg.tickets[idx].direction || 'pp';
  const codeVal = row.querySelector('.cockpit-ticket-code')?.value || '';
  const routeVal = row.querySelector('.cockpit-ticket-route')?.value || '';
  let amountVal = (typeof parseNumber === 'function' ? parseNumber(row.querySelector('.cockpit-ticket-amount')?.value) : Number(row.querySelector('.cockpit-ticket-amount')?.value)) || 0;

  cfg.isCustomized = true;
  cfg.tickets[idx].name = nameVal;
  cfg.tickets[idx].direction = dirVal;
  cfg.tickets[idx].code = codeVal;
  cfg.tickets[idx].route = routeVal;
  cfg.tickets[idx].amount = amountVal;
  updateCockpitTicketRowHints(row, nameVal, dirVal);

  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);

  if (isBlur) {
    if (sbm) {
      let maxTicket = (sbm.tiket && sbm.tiket > 0) ? sbm.tiket : (sbm.dpr > 0 ? Math.max(sbm.dpr, 1000000) : 2500000);
      if (dirVal === 'pergi' || dirVal === 'pulang') {
        maxTicket = Math.round(maxTicket / 2);
      }
      if (amountVal > maxTicket) {
        // Sesuai PMK: Tiket diperkenankan melebihi SBM kebutuhan riil dengan melampirkan SPTJM
        const dirLabel = dirVal === 'pp' ? 'Tiket Perjalanan (PP)' : (dirVal === 'pergi' ? 'Tiket Berangkat' : 'Tiket Pulang');
        openSbmLimitModal({
          title: 'Perhatian: Tiket Melebihi Pagu SBM (Wajib SPTJM)',
          component: dirLabel,
          maxRate: maxTicket,
          provName: sbm.provinsi,
          msg: `Harga ${dirLabel} sebesar <strong>${typeof rp === 'function' ? rp(amountVal) : 'Rp ' + amountVal}</strong> melebihi pagu Standar Biaya Masukan (SBM) untuk tujuan <strong>${typeof formatProvinsi === 'function' ? formatProvinsi(sbm.provinsi) : sbm.provinsi}</strong> (Pagu SBM: <strong>${typeof rp === 'function' ? rp(maxTicket) : 'Rp ' + maxTicket}</strong>).<br><br>⚠️ <em>Catatan Pertanggungjawaban (PMK):</em><br>Pengeluaran tiket yang melebihi standar biaya diperkenankan sesuai harga riil, <strong>namun jangan lupa untuk membuat dan melampirkan Surat Pernyataan Tanggung Jawab Mutlak (SPTJM)</strong> dari PPK / Pelaksana Perjalanan Dinas.<br><br><em>Nominal riil Rp ${Number(amountVal).toLocaleString('id-ID')} tetap dipertahankan dan dihitung penuh ke dalam kuitansi &amp; rincian biaya.</em>`
        });
      }
    }
    const amtInput = row.querySelector('.cockpit-ticket-amount');
    if (amtInput) {
      if (amountVal > 0) amtInput.value = typeof rp === 'function' ? rp(amountVal) : `Rp ${amountVal}`;
      else if (typeof isFormulaExpression === 'function' && isFormulaExpression(amtInput.value)) amtInput.value = '';
    }
    if (typeof renderRincian === 'function') renderRincian();
  }

  const totalBadge = document.getElementById('rc_ticketTotalBadge');
  if (totalBadge) {
    const total = (cfg.tickets || []).reduce((sum, t) => sum + (t.amount || 0), 0);
    totalBadge.innerHTML = `Total Tiket: <strong>${typeof rp === 'function' ? rp(total) : 'Rp ' + total}</strong>`;
  }

  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
}

const COCKPIT_REFUND_SPEC = {
  hotel: {
    toggleId: 'rc_hasHotelRefund',
    bodyId: 'rc_hotelRefundBody',
    listId: 'rc_hotelRefundList',
    activeKey: 'hotelRefundActive',
    listKey: 'hotelRefunds',
    amountKey: 'hotelRefundAmount',
    noteKey: 'hotelRefundNote',
    targetLabel: 'Hotel yang Di-refund',
    notePlaceholder: 'Contoh: Reschedule / cancel 1 malam',
    emptyText: 'Belum ada baris refund hotel. Klik <strong>+ Tambah Baris Refund Hotel</strong> untuk menambahkan.'
  },
  ticket: {
    toggleId: 'rc_hasTicketRefund',
    bodyId: 'rc_ticketRefundBody',
    listId: 'rc_ticketRefundList',
    activeKey: 'ticketRefundActive',
    listKey: 'ticketRefunds',
    amountKey: 'ticketRefundAmount',
    noteKey: 'ticketRefundNote',
    targetLabel: 'Tiket yang Di-refund',
    notePlaceholder: 'Contoh: Reschedule / selisih / pembatalan',
    emptyText: 'Belum ada baris refund tiket. Klik <strong>+ Tambah Baris Refund Tiket</strong> untuk menambahkan.'
  }
};

function getActiveCockpitEmpId() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return null;
  const empId = Number(select.value);
  return isNaN(empId) ? null : empId;
}

function getCockpitRefundTargetOptions(empId, kind) {
  const cfg = getEmployeeCostConfig(empId);
  const options = [];
  if (kind === 'ticket') {
    const emp = typeof employees !== 'undefined' ? employees.find(e => e.id === empId) : null;
    const cbTiketChecked = !!document.getElementById('cbTiket')?.checked;
    if (cbTiketChecked) {
      const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(empId) : (typeof getSBM === 'function' ? getSBM() : null);
      if (sbm && sbm.tiket > 0) {
        options.push({ key: 'sbm_tiket', label: 'Tiket Pesawat PP (SBM)', shortLabel: 'Tiket Pesawat PP' });
      }
    }
    (cfg.tickets || []).forEach((t, idx) => {
      if (!t) return;
      const base = String(t.name || `Tiket #${idx + 1}`).trim();
      const code = String(t.code || '').trim();
      const route = String(t.route || '').trim();
      const shortLabel = code ? `${base} (${code})` : base;
      const displayLabel = [shortLabel, route ? `— ${route}` : ''].filter(Boolean).join(' ');
      options.push({
        key: t.id || `tkt_idx_${idx}`,
        label: displayLabel,
        shortLabel
      });
    });
  } else {
    if (cfg.hotelMode === 'manual') {
      const { nights } = typeof getEmpDays === 'function' ? getEmpDays(empId) : { nights: 1 };
      const hotels = typeof getEmployeeManualHotelsList === 'function'
        ? getEmployeeManualHotelsList(cfg, nights)
        : (cfg.hotels || []);
      hotels.forEach((h, idx) => {
        if (!h) return;
        const name = String(h.name || `Penginapan/Hotel #${idx + 1}`).trim();
        const hNights = Number(h.nights) || 0;
        const displayLabel = hNights > 0 ? `${name} (${hNights} malam)` : name;
        options.push({
          key: `htl_${idx}`,
          label: displayLabel,
          shortLabel: name
        });
      });
    } else if (cfg.hotelActive) {
      const hotelName = String(cfg.hotelName || '').trim() || 'Penginapan/Hotel (SBM)';
      options.push({
        key: 'htl_sbm',
        label: hotelName,
        shortLabel: hotelName
      });
    }
  }
  options.push({ key: 'manual', label: 'Lainnya / Umum', shortLabel: 'Lainnya / Umum' });
  return options;
}

function buildRefundTargetOptionsHtml(options, selectedKey) {
  const fmt = (v) => (typeof escHtml === 'function' ? escHtml(v || '') : String(v || '').replace(/"/g, '&quot;'));
  const hasMatch = options.some(o => o.key === selectedKey);
  const effKey = hasMatch ? selectedKey : (options[0]?.key || 'manual');
  return options.map(o => `<option value="${fmt(o.key)}" data-short="${fmt(o.shortLabel)}" ${o.key === effKey ? 'selected' : ''}>${fmt(o.label)}</option>`).join('');
}

function refreshCockpitRefundTargetSelects(empId, kind) {
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;
  const container = document.getElementById(spec.listId);
  if (!container) return;
  const cfg = getEmployeeCostConfig(empId);
  const items = getCockpitRefundItems(cfg, kind);
  const options = getCockpitRefundTargetOptions(empId, kind);

  container.querySelectorAll('.rincian-refund-row').forEach((row, idx) => {
    const sel = row.querySelector('.cockpit-refund-target');
    if (!sel || document.activeElement === sel) return;
    const item = items[idx];
    const currentKey = item ? (item.targetKey || '') : sel.value;
    sel.innerHTML = buildRefundTargetOptionsHtml(options, currentKey);
    if (item) {
      const matched = options.find(o => o.key === sel.value);
      if (matched) {
        item.targetKey = matched.key;
        item.targetLabel = matched.key === 'manual' ? '' : matched.shortLabel;
      }
    }
  });
}

function getCockpitRefundItems(cfg, kind) {
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec || !cfg) return [];
  if (!Array.isArray(cfg[spec.listKey])) {
    const legacyAmt = Math.max(0, Number(cfg[spec.amountKey]) || 0);
    const legacyNote = String(cfg[spec.noteKey] || '').trim();
    cfg[spec.listKey] = (legacyAmt > 0 || legacyNote)
      ? [{ targetKey: 'manual', targetLabel: '', note: legacyNote, amount: legacyAmt }]
      : [];
  } else if (cfg[spec.listKey].length === 0) {
    const legacyAmt = Math.max(0, Number(cfg[spec.amountKey]) || 0);
    const legacyNote = String(cfg[spec.noteKey] || '').trim();
    if (legacyAmt > 0 || legacyNote) {
      cfg[spec.listKey].push({ targetKey: 'manual', targetLabel: '', note: legacyNote, amount: legacyAmt });
    }
  }
  return cfg[spec.listKey];
}

function syncCockpitRefundLegacyFields(cfg, kind) {
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec || !cfg) return;
  const items = Array.isArray(cfg[spec.listKey]) ? cfg[spec.listKey] : [];
  cfg[spec.amountKey] = items.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
  cfg[spec.noteKey] = items
    .map(item => [item.targetLabel, item.note].map(s => String(s || '').trim()).filter(Boolean).join(' - '))
    .filter(Boolean)
    .join(', ');
}

function notifyCockpitRefundUpdated(empId) {
  updateCockpitKpi(empId);
  if (typeof renderRincian === 'function') renderRincian();
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function renderCockpitRefundList(empId, kind) {
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;
  const container = document.getElementById(spec.listId);
  if (!container) return;

  const cfg = getEmployeeCostConfig(empId);
  const items = getCockpitRefundItems(cfg, kind);

  if (items.length === 0) {
    container.innerHTML = `<div class="emp-trans-empty">${spec.emptyText}</div>`;
    return;
  }

  const options = getCockpitRefundTargetOptions(empId, kind);
  const fmtSafe = (v) => (typeof escHtml === 'function' ? escHtml(v) : String(v || '').replace(/"/g, '&quot;'));
  container.innerHTML = items.map((item, idx) => {
    const amt = Math.max(0, Number(item.amount) || 0);
    const dispAmt = amt > 0 ? (typeof rp === 'function' ? rp(amt) : 'Rp ' + amt) : '';
    const optsHtml = buildRefundTargetOptionsHtml(options, item.targetKey || '');
    const matchedOpt = options.find(o => o.key === (item.targetKey || '')) || options[0];
    if (matchedOpt && !item.targetKey) {
      item.targetKey = matchedOpt.key;
      item.targetLabel = matchedOpt.key === 'manual' ? '' : matchedOpt.shortLabel;
    }
    return `
      <div class="emp-trans-row rincian-refund-row" data-refund-kind="${kind}" data-idx="${idx}">
        <div class="emp-trans-col">
          <label class="emp-trans-label">${spec.targetLabel} #${idx + 1}</label>
          <select class="cockpit-refund-target" onchange="onCockpitRefundRowChange('${kind}', ${idx}, this, false)">
            ${optsHtml}
          </select>
        </div>
        <div class="emp-trans-col">
          <label class="emp-trans-label">Keterangan (Opsional)</label>
          <input type="text" class="cockpit-refund-note" placeholder="${spec.notePlaceholder}" value="${fmtSafe(item.note || '')}" oninput="onCockpitRefundRowChange('${kind}', ${idx}, this, false)" onblur="onCockpitRefundRowChange('${kind}', ${idx}, this, true)">
        </div>
        <div class="emp-trans-col">
          <label class="emp-trans-label">Nominal Refund (Rp) <span class="rate-pill-mini" style="margin-left:4px;">= Rumus</span></label>
          <input type="text" class="cockpit-refund-amount" placeholder="Rp 0 atau =500000/2" value="${dispAmt}" onfocus="this.select()" oninput="onCockpitRefundRowChange('${kind}', ${idx}, this, false)" onblur="onCockpitRefundRowChange('${kind}', ${idx}, this, true)">
        </div>
        <div class="emp-trans-col emp-trans-del-col">
          <label class="emp-trans-label">&nbsp;</label>
          <button type="button" class="btn btn-warn emp-trans-del-btn" onclick="removeCockpitRefundRow('${kind}', ${idx})">Hapus</button>
        </div>
      </div>
    `;
  }).join('');
}

function pickDefaultRefundTarget(empId, kind, existingItems) {
  const options = getCockpitRefundTargetOptions(empId, kind);
  const usedKeys = new Set((existingItems || []).map(i => i.targetKey).filter(Boolean));
  const candidate = options.find(o => o.key !== 'manual' && !usedKeys.has(o.key)) || options[0] || { key: 'manual', shortLabel: '' };
  return {
    targetKey: candidate.key,
    targetLabel: candidate.key === 'manual' ? '' : candidate.shortLabel
  };
}

function onCockpitRefundToggle(kind) {
  const empId = getActiveCockpitEmpId();
  if (empId === null) return;
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;

  const toggleEl = document.getElementById(spec.toggleId);
  const bodyEl = document.getElementById(spec.bodyId);
  cfg[spec.activeKey] = !!toggleEl?.checked;
  if (bodyEl) bodyEl.style.display = cfg[spec.activeKey] ? 'block' : 'none';

  const items = getCockpitRefundItems(cfg, kind);
  if (cfg[spec.activeKey] && items.length === 0) {
    const defTarget = pickDefaultRefundTarget(empId, kind, items);
    items.push({ ...defTarget, note: '', amount: 0 });
  }
  syncCockpitRefundLegacyFields(cfg, kind);
  renderCockpitRefundList(empId, kind);
  notifyCockpitRefundUpdated(empId);
}

function addCockpitRefundRow(kind) {
  const empId = getActiveCockpitEmpId();
  if (empId === null) return;
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  cfg[spec.activeKey] = true;

  const toggleEl = document.getElementById(spec.toggleId);
  const bodyEl = document.getElementById(spec.bodyId);
  if (toggleEl) toggleEl.checked = true;
  if (bodyEl) bodyEl.style.display = 'block';

  const items = getCockpitRefundItems(cfg, kind);
  const defTarget = pickDefaultRefundTarget(empId, kind, items);
  items.push({ ...defTarget, note: '', amount: 0 });
  syncCockpitRefundLegacyFields(cfg, kind);
  renderCockpitRefundList(empId, kind);
  notifyCockpitRefundUpdated(empId);

  const listEl = document.getElementById(spec.listId);
  const inputs = listEl ? listEl.querySelectorAll('.cockpit-refund-amount') : [];
  if (inputs.length > 0) inputs[inputs.length - 1].focus();
}

function removeCockpitRefundRow(kind, idx) {
  const empId = getActiveCockpitEmpId();
  if (empId === null) return;
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;

  const cfg = getEmployeeCostConfig(empId);
  cfg.isCustomized = true;
  const items = getCockpitRefundItems(cfg, kind);
  items.splice(idx, 1);
  syncCockpitRefundLegacyFields(cfg, kind);
  renderCockpitRefundList(empId, kind);
  notifyCockpitRefundUpdated(empId);
}

function onCockpitRefundRowChange(kind, idx, inputEl, isBlur = false) {
  const empId = getActiveCockpitEmpId();
  if (empId === null) return;
  const spec = COCKPIT_REFUND_SPEC[kind];
  if (!spec) return;

  const cfg = getEmployeeCostConfig(empId);
  const items = getCockpitRefundItems(cfg, kind);
  if (!items[idx]) return;

  cfg.isCustomized = true;
  const row = inputEl ? inputEl.closest('.rincian-refund-row') : null;
  const targetSel = row ? row.querySelector('.cockpit-refund-target') : null;
  const noteInput = row ? row.querySelector('.cockpit-refund-note') : null;
  const amtInput = row ? row.querySelector('.cockpit-refund-amount') : null;

  if (targetSel) {
    const selOpt = targetSel.options[targetSel.selectedIndex];
    items[idx].targetKey = targetSel.value || 'manual';
    items[idx].targetLabel = items[idx].targetKey === 'manual'
      ? ''
      : (selOpt?.dataset?.short || selOpt?.textContent || '').trim();
  }
  if (noteInput) items[idx].note = noteInput.value || '';
  if (amtInput) {
    const rawVal = amtInput.value;
    const isFormula = typeof isFormulaExpression === 'function' && isFormulaExpression(rawVal);
    const parsedVal = Math.max(0, typeof parseNumber === 'function' ? parseNumber(rawVal) : (Number(String(rawVal).replace(/[^\d]/g, '')) || 0));
    items[idx].amount = parsedVal;
    if (isBlur) {
      if (parsedVal > 0) amtInput.value = typeof rp === 'function' ? rp(parsedVal) : 'Rp ' + parsedVal;
      else if (isFormula) amtInput.value = '';
    }
  }

  syncCockpitRefundLegacyFields(cfg, kind);
  notifyCockpitRefundUpdated(empId);
}

function onCockpitHotelRefundToggle() {
  onCockpitRefundToggle('hotel');
}

function onCockpitTicketRefundToggle() {
  onCockpitRefundToggle('ticket');
}

