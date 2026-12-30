// =====================================================================
// RENDER RINCIAN PER ORANG
// =====================================================================
function populateRincianSelect() {
  if (!populateEmpDocSelect(
    'rincianPegawai',
    'rincianOut',
    '<div class="alert-warn">⚠️ Belum ada pegawai dipilih. Kembali ke Input Perjalanan.</div>'
  )) return;
  loadRincianSPD();
  if (typeof renderRincianEmpPills === 'function') renderRincianEmpPills();
  if (typeof renderRincianCockpit === 'function') renderRincianCockpit();
  if (typeof renderRincianTransportEditor === 'function') renderRincianTransportEditor();
  renderRincian();
}

function loadRincianSPD() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  syncEmpSelectTitle(select);
  const fullVal = spdPerEmployee[Number(select.value)] || '';
  const input = document.getElementById('rincianNoSPD');
  if (input) input.value = getSpdNumberPrefix(fullVal);
  updateAllSpdSuffixLabels();
}

function onRincianEmployeeChange() {
  loadRincianSPD();
  if (typeof renderRincianEmpPills === 'function') renderRincianEmpPills();
  if (typeof renderRincianCockpit === 'function') renderRincianCockpit();
  if (typeof renderRincianTransportEditor === 'function') renderRincianTransportEditor();
  renderRincian();
}

function saveRincianSPD() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') return;
  const empId = Number(select.value);
  const input = document.getElementById('rincianNoSPD');
  const numVal = input ? input.value.trim() : '';
  const fullVal = buildFullSpdFromInput(numVal);
  syncEmpSpdInputs(empId, fullVal);
  if (typeof renderRincianEmpPills === 'function') renderRincianEmpPills();
  const tip = document.getElementById('activeSpdTip');
  if (tip) tip.textContent = fullVal ? `Format lengkap: ${fullVal}` : 'Format: [Nomor] + /SPD/Birkom/...';
  renderRincian();
}

function mergeRincianKeterangan(rowsHtml) {
  const tbody = document.createElement('tbody');
  tbody.innerHTML = rowsHtml;
  const rows = [...tbody.children];
  let blankStart = null;
  rows.forEach((tr, index) => {
    const ket = [...tr.children].find(c => c.classList && c.classList.contains('rincian-ket-cell'));
    if (!ket) {
      blankStart = null;
      return;
    }
    if (!ket.textContent.trim()) {
      if (blankStart === null) blankStart = index;
      return;
    }
    if (blankStart !== null && tr.dataset.mergeKetUp === 'true') {
      const target = [...rows[blankStart].children].find(c => c.classList && c.classList.contains('rincian-ket-cell'));
      if (target) {
        target.innerHTML = ket.innerHTML;
        target.rowSpan = index - blankStart + 1;
        for (let i = blankStart + 1; i <= index; i++) {
          [...rows[i].children].find(c => c.classList && c.classList.contains('rincian-ket-cell'))?.remove();
        }
      }
    }
    blankStart = null;
  });
  return tbody.innerHTML;
}

function buildRincianHtml(emp) {
  if (!emp) return '';
  const sbm = typeof getEmpSbm === 'function' ? getEmpSbm(emp.id) : (typeof getSBM === 'function' ? getSBM() : null);
  const { days, nights } = typeof getEmpDays === 'function' ? getEmpDays(emp.id) : { days: 1, nights: 0 };
  const b = typeof hitungBiaya === 'function' ? hitungBiaya(emp) : { total: 0, customCosts: [] };
  const kotaTeks = (document.getElementById('kotaTujuan')?.value || '').trim();
  const kotaTujuan = typeof getEmpTujuanDisplay === 'function'
    ? getEmpTujuanDisplay(emp.id)
    : (typeof getTujuanDisplay === 'function' ? getTujuanDisplay(kotaTeks) : kotaTeks);
  const rawSPD = (typeof spdPerEmployee !== 'undefined' && spdPerEmployee[emp.id] ? spdPerEmployee[emp.id].trim() : '');
  const noSPD = rawSPD || ('&nbsp;'.repeat(20) + getSpdSuffix());
  const tglSPD = document.getElementById('tglSPD')?.value || '';
  const kotaAsal = document.getElementById('cfg_kotaAsal')?.value || 'Jakarta';
  const ppkNama = document.getElementById('cfg_ppkNama')?.value || '';
  const ppkNip = document.getElementById('cfg_ppkNip')?.value || '';
  const ppkJabatan = document.getElementById('cfg_ppkJabatan')?.value || '';
  const bendNama = document.getElementById('cfg_bendNama')?.value || '';
  const bendNip = document.getElementById('cfg_bendNip')?.value || '';
  const agenda = document.getElementById('agenda')?.value || '-';
  const cfg = typeof getEmployeeCostConfig === 'function' ? getEmployeeCostConfig(emp.id) : null;
  const cbUH = cfg ? cfg.uhActive : (document.getElementById('cbUH')?.checked ?? true);
  const cbHotel = cfg ? cfg.hotelActive : (document.getElementById('cbHotel')?.checked ?? false);
  const cbDPR = document.getElementById('cbDPR')?.checked ?? true;
  const cbTiket = document.getElementById('cbTiket')?.checked ?? false;
  const uhPercent = cfg ? (cfg.uhPercent ?? 1) : (Number(document.getElementById('uhPersentase')?.value) || 1);

  let rincianRows = '';
  let no = 1;
  const isMealManual = !!b.isMealManual || !!document.getElementById('cbTarifMakanManual')?.checked;
  const mealKet = isMealManual ? 'Biaya makan at-cost' : '';
  const uhAlasan60 = cfg?.uhAlasan60 || b.uhAlasan60 || 'Sewa Kendaraan';
  const is60 = Number(uhPercent) === 0.6;
  const facilityDescription = uhAlasan60 === 'Menggunakan Kendaraan Dinas Operasional'
    ? 'Menggunakan Kendaraan Dinas Operasional, maka Uang Harian dikurangi transport lokal sebesar Rp170.000'
    : 'Sewa Kendaraan';
  const uhAppliedRate = is60 ? getUhFacilityRate(b.uhBaseRate, uhAlasan60) : b.uhBaseRate;
  const uhDisplayDays = b.uhDays || days;
  const uhCalculationDetail = is60
    ? `${uhDisplayDays} hari &nbsp; X &nbsp; ${rp(uhAppliedRate)} / hari`
    : `${uhDisplayDays} hari &nbsp; X &nbsp; ${rp(b.uhBaseRate)}`;

  const uhHariNote = b.uhPaidReduced ? `Uang harian dibayarkan ${b.uhDays} dari ${b.uhTripDays} hari` : '';
  const uhKeteranganDasar = b.jenisKeg === 'fullboard'
    ? 'Paket Fullboard'
    : b.jenisKeg === 'diklat'
    ? 'Diklat / Pelatihan'
    : b.isMixedUh
    ? [
        b.uhDaysKdo > 0 ? `${b.uhDaysKdo} hari KDO, transport dikurangi transport lokal sebesar Rp170.000` : '',
        b.uhDaysSewa > 0 ? `Sewa Kendaraan selama ${b.uhDaysSewa} Hari` : ''
      ].filter(Boolean).join('; ')
    : (is60 ? facilityDescription : '');
  const uhKeterangan = [uhKeteranganDasar, uhHariNote].filter(Boolean).join('; ');

  if (cbUH && (b.uhGross > 0 || b.uh > 0)) {
    const hasMultiDisplayRows = !!(b.isMultiProv && Array.isArray(b.uhMultiDisplayRows) && b.uhMultiDisplayRows.length > 0);
    const legList = hasMultiDisplayRows
      ? b.uhMultiDisplayRows
      : (b.isMultiProv && Array.isArray(b.multiLegs) && b.multiLegs.length >= 2)
      ? b.multiLegs
      : (b.isMultiProv && b.multiProvData
        ? [
            { title: b.multiProvData.title1, days: b.multiProvData.days1, uhRate: b.multiProvData.uhRate1, uhGross: b.multiProvData.uhGross1 },
            { title: b.multiProvData.title2, days: b.multiProvData.days2, uhRate: b.multiProvData.uhRate2, uhGross: b.multiProvData.uhGross2 }
          ]
        : null);

    if (legList) {
      const hasMeal = b.mealDeduction > 0;
      const hasSnack = b.snackDeduction > 0;
      const hasDeductions = hasMeal || hasSnack;
      const totalRows = legList.length + (hasDeductions ? (1 + (hasMeal ? 1 : 0) + (hasSnack ? 1 : 0)) : 0);

      let deductionNativeRows = '';
      if (hasDeductions) {
        deductionNativeRows += `
          <tr class="rincian-item-sub">
            <td class="live-editable" contenteditable="true" style="padding-left:12px;">Terpotong konsumsi:</td>
            <td></td>
            <td></td>
          </tr>`;
        if (hasMeal) {
          const isMealLast = !hasSnack;
          if (b.mealDetails && b.mealDetails.length > 0) {
            const detailRowsHtml = b.mealDetails.map(m =>
              `<span style="padding-left:12px; display:block;">• ${escHtml(m.day)} (${escHtml(m.session)}): 1 &times; ${rp(m.price)}</span>`
            ).join('');
            deductionNativeRows += `
              <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
                <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                  * Makan (${b.mealDetails.length} kali makan):<br>
                  ${detailRowsHtml}
                </td>
                <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
                <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
              </tr>`;
          } else {
            deductionNativeRows += `
              <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
                <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                  * Makan<br>
                  <span style="padding-left:12px;">${b.mealDays} hari &times; ${b.mealCount} kali &times; ${rp(b.mealRate)}</span>
                </td>
                <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
                <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
              </tr>`;
          }
        }
        if (hasSnack) {
          deductionNativeRows += `
            <tr class="rincian-item-sub rincian-item-last">
              <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                * Snack<br>
                <span style="padding-left:12px;">${b.snackDays} hari &times; ${b.snackCount} kali &times; ${rp(b.snackRate)}</span>
              </td>
              <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.snackDeduction)}</td>
              <td class="live-editable" contenteditable="true"></td>
            </tr>`;
        }
      }

      const legRowsHtml = legList.map((leg, idx) => {
        const isFirst = idx === 0;
        const isLastLeg = idx === legList.length - 1;
        const rowKet = hasMultiDisplayRows ? (leg.keterangan || '') : (isFirst ? uhKeterangan : '');
        return `
        <tr class="rincian-item-${isFirst ? 'main has-sub' : 'sub'}${isLastLeg && !hasDeductions ? ' rincian-item-last' : ''}">
          ${isFirst ? `<td class="tc rincian-no-cell" rowspan="${totalRows}">${no++}</td>` : ''}
          <td class="live-editable" contenteditable="true">${leg.title}<br><span style="padding-left:12px">${leg.days} hari &nbsp; X &nbsp; ${rp(leg.uhRate)}</span></td>
          <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:${isFirst ? 'top' : 'bottom'};">${rp(leg.uhGross)}</td>
          <td class="live-editable" contenteditable="true" style="vertical-align:top;">${rowKet}</td>
        </tr>`;
      }).join('');

      rincianRows += `
        ${legRowsHtml}
        ${deductionNativeRows}`;
    } else if (b.isMixedUh) {
      const hasMeal = b.mealDeduction > 0;
      const hasSnack = b.snackDeduction > 0;
      const hasDeductions = hasMeal || hasSnack;
      const facilityRows = [
        {
          days: b.uhDaysKdo,
          rate: b.uhRateKdo,
          gross: b.uhGrossKdo,
          title: 'Uang Harian',
          detail: 'Menggunakan Kendaraan Dinas Operasional, transport dikurangi transport lokal sebesar Rp170.000'
        },
        {
          days: b.uhDaysSewa,
          rate: b.uhRateSewa,
          gross: b.uhGrossSewa,
          title: 'Uang Harian 60%',
          detail: 'Sewa Kendaraan'
        },
        {
          days: b.uhDaysFull,
          rate: b.uhRateFull,
          gross: b.uhGrossFull,
          title: 'Uang Harian',
          detail: ''
        }
      ].filter(row => row.days > 0);
      const totalRows = facilityRows.length + (hasDeductions ? (1 + (hasMeal ? 1 : 0) + (hasSnack ? 1 : 0)) : 0);

      let deductionNativeRows = '';
      if (hasDeductions) {
        deductionNativeRows += `
          <tr class="rincian-item-sub">
            <td class="live-editable" contenteditable="true" style="padding-left:12px;">Terpotong konsumsi:</td>
            <td></td>
            <td></td>
          </tr>`;
        if (hasMeal) {
          const isMealLast = !hasSnack;
          if (b.mealDetails && b.mealDetails.length > 0) {
            const detailRowsHtml = b.mealDetails.map(m =>
              `<span style="padding-left:12px; display:block;">• ${escHtml(m.day)} (${escHtml(m.session)}): 1 &times; ${rp(m.price)}</span>`
            ).join('');
            deductionNativeRows += `
              <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
                <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                  * Makan (${b.mealDetails.length} kali makan):<br>
                  ${detailRowsHtml}
                </td>
                <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
                <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
              </tr>`;
          } else {
            deductionNativeRows += `
              <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
                <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                  * Makan<br>
                  <span style="padding-left:12px;">${b.mealDays} hari &times; ${b.mealCount} kali &times; ${rp(b.mealRate)}</span>
                </td>
                <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
                <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
              </tr>`;
          }
        }
        if (hasSnack) {
          deductionNativeRows += `
            <tr class="rincian-item-sub rincian-item-last">
              <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                * Snack<br>
                <span style="padding-left:12px;">${b.snackDays} hari &times; ${b.snackCount} kali &times; ${rp(b.snackRate)}</span>
              </td>
              <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.snackDeduction)}</td>
              <td class="live-editable" contenteditable="true"></td>
            </tr>`;
        }
      }

      const facilityRowsHtml = facilityRows.map((row, index) => `
        <tr class="rincian-item-${index === 0 ? 'main has-sub' : 'sub'}${index === facilityRows.length - 1 && !hasDeductions ? ' rincian-item-last' : ''}">
          ${index === 0 ? `<td class="tc rincian-no-cell" rowspan="${totalRows}">${no++}</td>` : ''}
          <td class="live-editable" contenteditable="true">${row.title}<br><span style="padding-left:12px">${row.days} hari &nbsp; X &nbsp; ${rp(row.rate)}</span></td>
          <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:top;">${rp(row.gross)}</td>
          <td class="rincian-ket-cell live-editable" contenteditable="true">${[row.detail, index === 0 ? uhHariNote : ''].filter(Boolean).join('; ')}</td>
        </tr>`).join('');

      rincianRows += `
        ${facilityRowsHtml}
        ${deductionNativeRows}`;
    } else if (b.mealDeduction > 0 || b.snackDeduction > 0) {
      const hasMeal = b.mealDeduction > 0;
      const hasSnack = b.snackDeduction > 0;
      const totalRows = 1 + 1 + (hasMeal ? 1 : 0) + (hasSnack ? 1 : 0);

      let deductionNativeRows = '';
      if (hasMeal) {
        const isMealLast = !hasSnack;
        if (b.mealDetails && b.mealDetails.length > 0) {
          const detailRowsHtml = b.mealDetails.map(m =>
            `<span style="padding-left:12px; display:block;">• ${escHtml(m.day)} (${escHtml(m.session)}): 1 &times; ${rp(m.price)}</span>`
          ).join('');
          deductionNativeRows += `
            <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
              <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                * Makan (${b.mealDetails.length} kali makan):<br>
                ${detailRowsHtml}
              </td>
              <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
              <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
            </tr>`;
        } else {
          deductionNativeRows += `
            <tr class="rincian-item-sub${isMealLast ? ' rincian-item-last' : ''}">
              <td class="live-editable" contenteditable="true" style="padding-left:24px;">
                * Makan<br>
                <span style="padding-left:12px;">${b.mealDays} hari &times; ${b.mealCount} kali &times; ${rp(b.mealRate)}</span>
              </td>
              <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.mealDeduction)}</td>
              <td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${mealKet}</td>
            </tr>`;
        }
      }
      if (hasSnack) {
        deductionNativeRows += `
          <tr class="rincian-item-sub rincian-item-last">
            <td class="live-editable" contenteditable="true" style="padding-left:24px;">
              * Snack<br>
              <span style="padding-left:12px;">${b.snackDays} hari &times; ${b.snackCount} kali &times; ${rp(b.snackRate)}</span>
            </td>
            <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(b.snackDeduction)}</td>
            <td class="live-editable" contenteditable="true"></td>
          </tr>`;
      }

      rincianRows += `
        <tr class="rincian-item-main has-sub">
          <td class="tc rincian-no-cell" rowspan="${totalRows}">${no++}</td>
          <td class="live-editable" contenteditable="true" style="vertical-align:top;">${b.uhTitle || (is60 ? 'Uang Harian 60%' : 'Uang Harian')}<br><span style="padding-left:12px">${uhCalculationDetail}</span></td>
          <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:top;">${rp(b.uhGross)}</td>
          <td class="live-editable" contenteditable="true" style="vertical-align:top;">${uhKeterangan}</td>
        </tr>
        <tr class="rincian-item-sub">
          <td class="live-editable" contenteditable="true" style="padding-left:12px;">Terpotong konsumsi:</td>
          <td></td>
          <td></td>
        </tr>
        ${deductionNativeRows}`;
    } else {
      rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">${b.uhTitle || (is60 ? 'Uang Harian 60%' : 'Uang Harian')}<br><span style="padding-left:12px">${uhCalculationDetail}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(b.uh)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${uhKeterangan}</td></tr>`;
    }
  }
  if (b.representatif > 0) {
    const representatifKet = (typeof isEmpOnlyDkiNoUh === 'function' ? isEmpOnlyDkiNoUh(emp.id) : (sbm && sbm.provinsi === 'DKI JAKARTA')) ? 'Dalam kota' : 'Luar kota';
    rincianRows += `<tr class="rincian-ket-row" data-merge-ket-up="true"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">Biaya Representatif<br><span style="padding-left:12px">${days} hari &nbsp; X &nbsp; ${rp(b.representatifRate)}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(b.representatif)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${representatifKet}</td></tr>`;
  }
  const hotelGrossVal = (b.hotelGross !== undefined ? b.hotelGross : b.hotel) || 0;
  const hotelRefundVal = b.hotelRefund || 0;
  const hotelRefundItems = (Array.isArray(b.hotelRefundItems) && b.hotelRefundItems.length > 0)
    ? b.hotelRefundItems
    : (hotelRefundVal > 0 ? [{ note: b.hotelRefundNote || '', amount: hotelRefundVal }] : []);
  if (cbHotel && (hotelGrossVal > 0 || b.hotel > 0)) {
    const hasHotelRefund = hotelRefundItems.length > 0;
    const hotelRefundRowHtml = hotelRefundItems.map((item, idx) => {
      const isLastRefund = idx === hotelRefundItems.length - 1;
      const refTarget = item.targetLabel && item.targetLabel !== 'Lainnya / Umum' ? item.targetLabel : 'Penginapan';
      return `<tr class="rincian-item-sub${isLastRefund ? ' rincian-item-last' : ''}"><td class="live-editable" contenteditable="true" style="padding-left:14px;font-style:italic;">* Potongan / Refund ${escHtml(refTarget)}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(item.amount)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${escHtml(item.note || '')}</td></tr>`;
    }).join('');
    if (b.hotelDetails.length > 0) {
      const totalHotelRows = b.hotelDetails.length + hotelRefundItems.length;
      if (totalHotelRows > 1) {
        rincianRows += b.hotelDetails.map((item, idx) => {
          const isFirst = idx === 0;
          const isLast = !hasHotelRefund && idx === b.hotelDetails.length - 1;
          return `<tr class="rincian-item-${isFirst ? 'main has-sub' : 'sub'}${isLast ? ' rincian-item-last' : ''}">${isFirst ? `<td class="tc rincian-no-cell" rowspan="${totalHotelRows}">${no++}</td>` : ''}<td class="live-editable" contenteditable="true">Penginapan/Hotel<br><span style="padding-left:12px">${item.nights} malam &nbsp; X &nbsp; ${rp(item.price)}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">${rp(item.total)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${escHtml(item.name)}</td></tr>`;
        }).join('') + hotelRefundRowHtml;
      } else {
        const item = b.hotelDetails[0];
        rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">Penginapan/Hotel<br><span style="padding-left:12px">${item.nights} malam &nbsp; X &nbsp; ${rp(item.price)}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(item.total)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${escHtml(item.name)}</td></tr>`;
      }
    } else if (hasHotelRefund) {
      rincianRows += `<tr class="rincian-item-main has-sub"><td class="tc rincian-no-cell" rowspan="${1 + hotelRefundItems.length}">${no++}</td><td class="live-editable" contenteditable="true">Penginapan/Hotel<br><span style="padding-left:12px">${nights} malam &nbsp; X &nbsp; ${rp(getHotelRate(sbm,emp.gol))}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">${rp(hotelGrossVal)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;"></td></tr>` + hotelRefundRowHtml;
    } else {
      rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">Penginapan/Hotel<br><span style="padding-left:12px">${nights} malam &nbsp; X &nbsp; ${rp(getHotelRate(sbm,emp.gol))}</span></td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(b.hotel)}</td><td class="rincian-ket-cell live-editable" contenteditable="true"></td></tr>`;
    }
  }
  // 4. Tiket Perjalanan
  const ticketCosts = b.customCosts.filter(item => item.isTicket && item.amount > 0);
  const transportCosts = b.customCosts.filter(item => item.isTransport && item.amount > 0);
  const otherCosts = b.customCosts.filter(item => !item.isTransport && !item.isTicket && item.amount > 0);

  const getTicketGroupKey = (name) => {
    const n = String(name || '').toLowerCase();
    if (/whoosh|kcic|cepat/.test(n)) return 'whoosh';
    if (/pesawat|flight|udara|garuda|citilink|lion|batik|airasia|super\s*air|pelita/.test(n)) return 'pesawat';
    if (/kereta|kai|\bka\b|argo|taksaka|bima|sembrani|lodaya/.test(n)) return 'kereta';
    if (/kapal|pelni|ferry|fery|laut|\bkm\b|penyeberangan/.test(n)) return 'kapal';
    const base = String(name || '').replace(/\s*\((Berangkat|Pulang|PP|Pergi)\)\s*/gi, '').trim().toLowerCase();
    return 'other:' + (base || 'tiket');
  };

  const ticketGroups = [];
  const groupByKey = new Map();
  const groupByTicketId = new Map();
  const addTicketToGroup = (entry) => {
    const gKey = getTicketGroupKey(entry.label);
    let grp = groupByKey.get(gKey);
    if (!grp) {
      grp = { key: gKey, tickets: [], refunds: [] };
      groupByKey.set(gKey, grp);
      ticketGroups.push(grp);
    }
    grp.tickets.push(entry);
    if (entry.ticketId) groupByTicketId.set(entry.ticketId, grp);
  };

  if (cbTiket && b.tiket > 0) {
    addTicketToGroup({
      ticketId: 'sbm_tiket',
      label: 'Tiket Pesawat PP',
      code: '',
      route: [kotaAsal, kotaTujuan].filter(Boolean).join(' - '),
      amount: b.tiket
    });
  }
  ticketCosts.forEach(item => {
    addTicketToGroup({
      ticketId: item.ticketId || '',
      label: item.name,
      code: String(item.code || '').trim(),
      route: [item.pickup, item.dropoff].filter(Boolean).join(' - '),
      amount: item.amount
    });
  });

  const ticketRefundItems = (Array.isArray(b.ticketRefundItems) && b.ticketRefundItems.length > 0)
    ? b.ticketRefundItems
    : ((b.ticketRefund || 0) > 0 ? [{ targetKey: '', targetLabel: '', note: b.ticketRefundNote || '', amount: b.ticketRefund }] : []);

  const unmatchedTicketRefunds = [];
  ticketRefundItems.forEach(refItem => {
    let targetGrp = refItem.targetKey ? groupByTicketId.get(refItem.targetKey) : null;
    if (!targetGrp && refItem.targetLabel) {
      targetGrp = groupByKey.get(getTicketGroupKey(refItem.targetLabel)) || null;
    }
    if (!targetGrp && ticketGroups.length === 1) {
      targetGrp = ticketGroups[0];
    }
    if (targetGrp) targetGrp.refunds.push(refItem);
    else unmatchedTicketRefunds.push(refItem);
  });

  ticketGroups.forEach(grp => {
    const groupRowsTotal = grp.tickets.length + grp.refunds.length;
    if (groupRowsTotal === 1) {
      const entry = grp.tickets[0];
      const descHtml = entry.code
        ? `${escHtml(entry.label)}<br><span style="padding-left:12px">${escHtml(entry.code)}</span>`
        : escHtml(entry.label);
      rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">${descHtml}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(entry.amount)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${escHtml(entry.route)}</td></tr>`;
    } else if (groupRowsTotal > 1) {
      const groupNoCell = `<td class="tc rincian-no-cell" rowspan="${groupRowsTotal}">${no++}</td>`;
      const ticketRowsHtml = grp.tickets.map((entry, idx) => {
        const isFirst = idx === 0;
        const isLast = grp.refunds.length === 0 && idx === grp.tickets.length - 1;
        const descHtml = entry.code
          ? `${escHtml(entry.label)}<br><span style="padding-left:12px">${escHtml(entry.code)}</span>`
          : escHtml(entry.label);
        return `<tr class="rincian-item-${isFirst ? 'main has-sub' : 'sub'}${isLast ? ' rincian-item-last' : ''}">${isFirst ? groupNoCell : ''}<td class="live-editable" contenteditable="true">${descHtml}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">${rp(entry.amount)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${escHtml(entry.route)}</td></tr>`;
      }).join('');
      const refundRowsHtml = grp.refunds.map((refItem, idx) => {
        const isLast = idx === grp.refunds.length - 1;
        const refTitle = refItem.targetLabel && refItem.targetLabel !== 'Lainnya / Umum'
          ? `* Potongan / Refund ${escHtml(refItem.targetLabel)}`
          : '* Potongan / Refund Tiket';
        return `<tr class="rincian-item-sub${isLast ? ' rincian-item-last' : ''}"><td class="live-editable" contenteditable="true" style="padding-left:14px;font-style:italic;">${refTitle}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(refItem.amount)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${escHtml(refItem.note || '')}</td></tr>`;
      }).join('');
      rincianRows += ticketRowsHtml + refundRowsHtml;
    }
  });

  if (unmatchedTicketRefunds.length === 1) {
    const refItem = unmatchedTicketRefunds[0];
    const refLabel = refItem.targetLabel && refItem.targetLabel !== 'Lainnya / Umum'
      ? `Potongan / Refund ${escHtml(refItem.targetLabel)}`
      : 'Potongan / Refund Tiket';
    rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true" style="font-style:italic;">${refLabel}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">- ${rp(refItem.amount)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${escHtml(refItem.note || '')}</td></tr>`;
  } else if (unmatchedTicketRefunds.length > 1) {
    const totalUR = unmatchedTicketRefunds.length;
    const noCell = `<td class="tc rincian-no-cell" rowspan="${totalUR}">${no++}</td>`;
    rincianRows += unmatchedTicketRefunds.map((refItem, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === totalUR - 1;
      const refTitle = refItem.targetLabel && refItem.targetLabel !== 'Lainnya / Umum'
        ? `* Potongan / Refund ${escHtml(refItem.targetLabel)}`
        : '* Potongan / Refund Tiket';
      return `<tr class="rincian-item-${isFirst ? 'main has-sub' : 'sub'}${isLast ? ' rincian-item-last' : ''}">${isFirst ? noCell : ''}<td class="live-editable" contenteditable="true" style="padding-left:14px;font-style:italic;">${refTitle}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()" style="vertical-align:bottom;">- ${rp(refItem.amount)}</td><td class="live-editable" contenteditable="true" style="vertical-align:bottom;">${escHtml(refItem.note || '')}</td></tr>`;
    }).join('');
  }
  otherCosts.forEach(item => {
    const route = [item.pickup, item.dropoff].filter(Boolean).join(' - ');
    rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">${escHtml(item.name)}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(item.amount)}</td><td class="rincian-ket-cell live-editable" contenteditable="true">${escHtml(route)}</td></tr>`;
  });

  // 5. Transport Lokal / DPR (Paling Bawah)
  const transportExtra = transportCosts.reduce((total, item) => total + item.amount, 0);
  if (b.dpr > 0 || transportExtra > 0) {
    const empHasDki = typeof hasEmpDkiDpr === 'function' ? hasEmpDkiDpr(emp.id) : (sbm?.provinsi === 'DKI JAKARTA');
    const dprUraian = (empHasDki && b.dpr > 0)
      ? `Daftar Pengeluaran Riil:<br>${kotaAsal} - ${kotaTujuan} PP`
      : `Transport ${kotaAsal} - ${kotaTujuan} (PP)`;
    const transportTotal = b.dpr + transportExtra;
    if (transportCosts.length) {
      const hasDates = transportCosts.some(t => t.date);
      let detailRows = '';
      // Baris yang melebihi tarif taksi sekali jalan diberi keterangan (ikut tercetak)
      const ketTarif = item => {
        const batas = item.oneWay || (typeof window.batasSekaliJalan === 'function' ? window.batasSekaliJalan(item, sbm) : 0);
        return batas ? `<br><strong>Tarif one-way ${rp(batas)}</strong>` : '';
      };
      let subRowCount = 1; // starts with 1 for the "Rincian Transport:" label row
      if (hasDates) {
        const groups = {};
        transportCosts.forEach(item => {
          const dKey = item.date || 'tanpa_tanggal';
          if (!groups[dKey]) groups[dKey] = [];
          groups[dKey].push(item);
        });
        const sortedKeys = Object.keys(groups).sort((a, b) => {
          if (a === 'tanpa_tanggal') return 1;
          if (b === 'tanpa_tanggal') return -1;
          return a.localeCompare(b);
        });

        let totalItems = 0;
        sortedKeys.forEach(dateKey => {
          if (dateKey !== 'tanpa_tanggal') subRowCount++;
          subRowCount += groups[dateKey].length;
          totalItems += groups[dateKey].length;
        });

        let itemIndex = 0;
        detailRows = sortedKeys.map(dateKey => {
          let headerHtml = '';
          const items = groups[dateKey];
          const groupColor = (typeof getTransportDateColor === 'function') ? getTransportDateColor(emp.id, dateKey) : '#fef3c7';

          if (dateKey !== 'tanpa_tanggal') {
            const dateDisplay = typeof formatTgl === 'function' ? formatTgl(dateKey) : dateKey;
            headerHtml = `
              <tr class="rincian-item-sub rincian-date-group-row" style="background-color: ${groupColor}; font-weight: 700;">
                <td class="live-editable" contenteditable="true" style="padding-left: 18px; font-weight: 700; color: #000; background-color: ${groupColor};">
                  ${dateDisplay}
                  <input type="color" class="date-color-picker no-print" value="${groupColor}" onchange="setTransportDateColorForDate('${emp.id}', '${dateKey}', this.value)" title="Ganti warna baris ${dateDisplay}">
                </td>
                <td class="tr" style="background-color: ${groupColor};"></td>
                <td class="live-editable" contenteditable="true" style="background-color: ${groupColor};"></td>
              </tr>`;
          }

          const itemsHtml = items.map(item => {
            itemIndex++;
            const isLast = itemIndex === totalItems;
            const route = [item.pickup, item.dropoff].filter(Boolean).join(' - ');
            const paddingLeft = dateKey !== 'tanpa_tanggal' ? '28px' : '24px';
            return `<tr class="rincian-item-sub${isLast ? ' rincian-item-last' : ''}"><td class="live-editable" contenteditable="true" style="padding-left: ${paddingLeft};"><em>${escHtml(item.name)}</em></td><td class="tr live-editable" contenteditable="true"><em>${rp(item.amount)}</em></td><td class="live-editable" contenteditable="true">${escHtml(route)}${ketTarif(item)}</td></tr>`;
          }).join('');

          return headerHtml + itemsHtml;
        }).join('');
      } else {
        subRowCount += transportCosts.length;
        detailRows = transportCosts.map((item, idx) => {
          const isLast = idx === transportCosts.length - 1;
          const route = [item.pickup, item.dropoff].filter(Boolean).join(' - ');
          return `<tr class="rincian-item-sub${isLast ? ' rincian-item-last' : ''}"><td class="live-editable" contenteditable="true" style="padding-left: 24px;"><em>${escHtml(item.name)}</em></td><td class="tr live-editable" contenteditable="true"><em>${rp(item.amount)}</em></td><td class="live-editable" contenteditable="true">${escHtml(route)}${ketTarif(item)}</td></tr>`;
        }).join('');
      }
      const totalRows = 1 + subRowCount;
      rincianRows += `
        <tr class="rincian-item-main has-sub">
          <td class="tc rincian-no-cell" rowspan="${totalRows}">${no++}</td>
          <td class="live-editable" contenteditable="true">${dprUraian}</td>
          <td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()"><strong>${rp(transportTotal)}</strong></td>
          <td class="live-editable" contenteditable="true"></td>
        </tr>
        <tr class="rincian-item-sub">
          <td class="live-editable" contenteditable="true" style="padding-left:12px"><em>Rincian Transport:</em></td>
          <td></td>
          <td></td>
        </tr>
        ${detailRows}`;
    } else {
      rincianRows += `<tr class="rincian-ket-row"><td class="tc">${no++}</td><td class="live-editable" contenteditable="true">${dprUraian}</td><td class="tr live-editable tr-amount" contenteditable="true" oninput="onRincianDocAmountChange()">${rp(transportTotal)}</td><td class="rincian-ket-cell live-editable" contenteditable="true"></td></tr>`;
    }
  }

  return `
    <div class="rincian-doc" style="background:#fff; color:#000;">
      <h3>RINCIAN &nbsp; PERJALANAN &nbsp; DINAS</h3>
      <table class="rincian-meta-top">
        <tr><td>Lampiran SPD No.</td><td>:</td><td><span class="live-editable" id="rincianDocSpd" contenteditable="true" oninput="onRincianDocSpdInput(this)">${noSPD}</span></td></tr>
        <tr><td>Tanggal</td><td>:</td><td><span class="live-editable" contenteditable="true">${formatTgl(tglSPD)}</span></td></tr>
      </table>

      <table class="rincian-tbl">
        <colgroup><col class="col-rincian-no" style="width:36px"><col class="col-rincian-biaya"><col class="col-rincian-jumlah" style="width:125px"><col class="col-rincian-ket" style="width:280px"></colgroup>
        <thead>
          <tr>
            <th>NO</th>
            <th>PERINCIAN BIAYA</th>
            <th>J u m l a h</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${mergeRincianKeterangan(rincianRows) || '<tr><td colspan="4" style="text-align:center;color:#a0aec0;padding:16px">Tidak ada komponen biaya yang dipilih</td></tr>'}
          <tr class="rincian-total-row">
            <td colspan="2" style="text-align:center;font-weight:700">J u m l a h</td>
            <td class="tr" id="rincianDocGrandTotal" style="font-weight:700">${rp(b.total)}</td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <div class="rincian-terbilang">terbilang : <em id="rincianDocTerbilang">${terbilang(b.total)}</em></div>

      <div class="rincian-payment-row">
        <div class="rincian-payment-col">
          <div style="visibility:hidden">placeholder</div>
          <div>Telah dibayar sejumlah</div>
          <div class="rincian-amount-box rincian-sync-total">${rp(b.total)}</div>
          <div class="rincian-signatory-label">Bendahara Pengeluaran</div>
          <div class="rincian-sig-space"></div>
          <div class="rincian-name live-editable" contenteditable="true">${bendNama}</div>
          <div>NIP. ${bendNip.replace('NIP.','').trim()}</div>
        </div>
        <div class="rincian-payment-col">
          <div><span class="live-editable" contenteditable="true">${kotaAsal}</span>, <span class="live-editable" contenteditable="true">${formatTgl(tglSPD)}</span></div>
          <div>Telah menerima jumlah uang</div>
          <div class="rincian-amount-box rincian-sync-total">${rp(b.total)}</div>
          <div class="rincian-signatory-label">Yang Menerima</div>
          <div class="rincian-sig-space"></div>
          <div class="rincian-name live-editable" contenteditable="true">${emp.nama}</div>
          <div>NIP.${emp.nip}</div>
        </div>
      </div>

      <div class="rincian-spd-rampung">
        <div style="font-weight:700;text-align:center;margin-bottom:8px">PERHITUNGAN SPD RAMPUNG</div>
        <table class="rincian-spd-tbl">
          <tr><td>Ditetapkan sejumlah</td><td style="text-align:right" id="spdRampungDitetapkan">${rp(b.total)}</td></tr>
          <tr><td>Yang telah dibayar semula</td><td style="text-align:right" id="spdRampungDibayar">${rp(b.total)}</td></tr>
          <tr><td>Sisa/Kurang</td><td style="text-align:right">-</td></tr>
        </table>
      </div>

      <div class="rincian-ppk-sig">
        <div>${jabatanDuaBaris(ppkJabatan)}</div>
        <div class="rincian-sig-space"></div>
        <div class="rincian-name live-editable" contenteditable="true">${ppkNama}</div>
        <div>${ppkNip}</div>
      </div>
    </div>
  `;
}

function renderRincian(targetEmp) {
  const sel = document.getElementById('rincianPegawai');
  const out = document.getElementById('rincianOut');
  if (!out) return;
  let emp = targetEmp;
  if (!emp) {
    if (!sel || !sel.value) {
      if (typeof selectedEmpIds !== 'undefined' && selectedEmpIds.size > 0 && sel) {
        sel.value = String([...selectedEmpIds][0]);
      } else {
        out.innerHTML = '<div class="alert-warn no-print">⚠️ Silakan pilih pegawai untuk melihat rincian biaya.</div>';
        return;
      }
    }
    const id = parseInt(sel.value);
    if (isNaN(id)) { out.innerHTML = ''; return; }
    emp = (typeof employees !== 'undefined' ? employees : []).find(e => e.id === id);
  }
  if (!emp) { out.innerHTML = ''; return; }
  out.innerHTML = buildRincianHtml(emp) + `
    <div class="btn-row no-print" style="margin-top:16px;justify-content:center">
      <button class="btn btn-success" onclick="printRincian()">🖨️ Print Rincian</button>
    </div>
  `;
}

function buildDPRHtml(emp, extraClass = '') {
  const isKKP = ((document.getElementById('metodePembayaran')?.value || document.getElementById('lk_metodePembayaran')?.value || 'LS') === 'KKP');
  return isKKP ? buildDPRKKPHtml(emp, extraClass) : buildDPRLSHtml(emp, extraClass);
}

function isDPRAvailableForTrip(empId) {
  const isKKP = ((document.getElementById('metodePembayaran')?.value || document.getElementById('lk_metodePembayaran')?.value || 'LS') === 'KKP');
  if (isKKP) return true;
  if (typeof hasEmpDkiDpr === 'function') {
    return hasEmpDkiDpr(empId);
  }
  return typeof isTripToDki === 'function' ? isTripToDki(empId) : false;
}

function buildAllDocsHtmlForEmp(emp) {
  if (!emp) return '';
  const sections = [];
  // 1. Kuitansi Perorangan
  sections.push(buildKuitansiHtml(emp));
  // 2. Rekap / Rincian Biaya Perorangan (dan DPR jika ada)
  sections.push(buildRincianHtml(emp));
  if (typeof isDPRAvailableForTrip === 'function' && isDPRAvailableForTrip(emp.id)) {
    sections.push(buildDPRHtml(emp));
  }
  // 3. SPPD Perorangan
  sections.push(buildSPPDHtml(emp));
  return `
    <div class="emp-bundle-doc" style="background:#ffffff; color:#000000; margin:0; padding:0;">
      ${sections.map((sec, idx) => `
        <div class="doc-page-section" style="${idx > 0 ? 'page-break-before: always; break-before: page;' : ''} margin:0; padding:0;">
          ${sec}
        </div>
      `).join('')}
    </div>
  `;
}

function onRincianDocSpdInput(el) {
  const select = document.getElementById('rincianPegawai');
  if (!select || !select.value) return;
  const empId = Number(select.value);
  const newSpd = (el.innerText || el.textContent || '').trim();
  if (typeof spdPerEmployee !== 'undefined') {
    spdPerEmployee[empId] = newSpd;
  }
  const input = document.getElementById('rincianNoSPD');
  if (input) {
    const match = newSpd.match(/^([^\/]+)/);
    if (match) input.value = match[1].trim();
  }
  if (typeof renderRincianEmpPills === 'function') renderRincianEmpPills();
}

function onRincianDocAmountChange() {
  const table = document.querySelector('.rincian-tbl tbody');
  if (!table) return;
  let total = 0;
  const amountCells = table.querySelectorAll('.tr-amount');
  amountCells.forEach(cell => {
    const text = (cell.innerText || cell.textContent || '').trim();
    if (!text) return;
    const isNegative = text.includes('-');
    const digits = text.replace(/[^0-9]/g, '');
    if (!digits) return;
    const val = parseInt(digits, 10) || 0;
    if (isNegative) {
      total -= val;
    } else {
      total += val;
    }
  });

  if (total < 0) total = 0;

  const grandTotalEl = document.getElementById('rincianDocGrandTotal');
  if (grandTotalEl) grandTotalEl.textContent = (typeof rp === 'function') ? rp(total) : 'Rp ' + total;

  const terbilangEl = document.getElementById('rincianDocTerbilang');
  if (terbilangEl) terbilangEl.textContent = (typeof terbilang === 'function') ? terbilang(total) : '';

  const syncBoxes = document.querySelectorAll('.rincian-sync-total');
  syncBoxes.forEach(box => {
    box.textContent = (typeof rp === 'function') ? rp(total) : 'Rp ' + total;
  });

  const ditetapkan = document.getElementById('spdRampungDitetapkan');
  if (ditetapkan) ditetapkan.textContent = (typeof rp === 'function') ? rp(total) : 'Rp ' + total;
  const dibayar = document.getElementById('spdRampungDibayar');
  if (dibayar) dibayar.textContent = (typeof rp === 'function') ? rp(total) : 'Rp ' + total;
}

function printRincian() {
  const select = document.getElementById('rincianPegawai');
  if (!select || select.value === '') {
    alert('Pilih pegawai terlebih dahulu sebelum mencetak.');
    return;
  }
  if (typeof renderRincian === 'function') renderRincian();
  const clearPrintMode = () => document.body.classList.remove('print-rincian');
  document.body.classList.add('print-rincian');
  window.addEventListener('afterprint', clearPrintMode, { once: true });
  window.print();
}

