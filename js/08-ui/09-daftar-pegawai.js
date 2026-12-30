// =====================================================================
// EMPLOYEE LIST
// =====================================================================
function getInitials(nama) {
  return nama.replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
}

function renderEmployeeList() {
  const box = document.getElementById('empListBox');
  const q = document.getElementById('empSearch').value.toLowerCase();
  // pegawai nonaktif hanya tampil bila memang tercantum di perjalanan yang sedang dibuka
  const filtered = employees.filter(e => (!e.nonaktif || selectedEmpIds.has(e.id))
    && (e.nama.toLowerCase().includes(q) || e.jabatan.toLowerCase().includes(q)));
  box.innerHTML = filtered.map(e => `
    <div class="emp-item ${selectedEmpIds.has(e.id)?'selected':''}" onclick="toggleEmployee(${e.id})">
      <input type="checkbox" ${selectedEmpIds.has(e.id)?'checked':''} onclick="event.stopPropagation();toggleEmployee(${e.id})">
      <span class="emp-avatar">${getInitials(e.nama)}</span>
      <div class="emp-text">
        <div class="emp-name">${e.nama}</div>
        <div class="emp-detail">Gol. ${e.gol}<span class="sep">·</span>${e.jabatan}<span class="sep">·</span>NIP: ${e.nip}</div>
      </div>
    </div>
  `).join('') || '<div style="padding:16px;text-align:center;color:#9aabc0;font-size:13px">Tidak ada hasil</div>';
}

function filterEmployees() { renderEmployeeList(); }

function toggleEmployee(id) {
  if (selectedEmpIds.has(id)) {
    selectedEmpIds.delete(id);
    empTripSegments.delete(id);
    if (typeof empTripDestinations !== 'undefined') empTripDestinations.delete(id);
  }
  else selectedEmpIds.add(id);
  renderEmployeeList();
  renderSelectedTags();
  renderTripDates();
  refreshCustomCostAssignments();
  refreshHotelGuests();
  updateSbmWarnings();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function renderSelectedTags() {
  const box = document.getElementById('selectedBox');
  const count = document.getElementById('countSelected');
  const empErr = document.getElementById('empErrorMsg');
  if (selectedEmpIds.size === 0) {
    box.innerHTML = '<span class="empty-note">Belum ada pegawai dipilih</span>';
    count.textContent = '0';
    return;
  }
  if (box) box.classList.remove('has-error');
  if (empErr) empErr.classList.remove('is-visible');
  count.textContent = selectedEmpIds.size;
  box.innerHTML = [...selectedEmpIds].map(id => {
    const e = employees.find(x => x.id === id);
    return `<span class="emp-tag">${e.nama.split(',')[0]} <span class="rm" onclick="toggleEmployee(${id})">×</span></span>`;
  }).join('');
}

function buildProvOptionsHtml(selectedProvId) {
  const list = (typeof sbmData !== 'undefined' && Array.isArray(sbmData)) ? sbmData : [];
  const opts = ['<option value="">-- Pilih Provinsi --</option>'];
  list.forEach(s => {
    const label = typeof formatProvinsi === 'function' ? formatProvinsi(s.provinsi) : s.provinsi;
    const sel = String(selectedProvId || '') === String(s.id) ? 'selected' : '';
    opts.push(`<option value="${s.id}" ${sel}>${typeof escHtml === 'function' ? escHtml(label) : label}</option>`);
  });
  return opts.join('');
}

function getGlobalTujuanPreviewText() {
  const kotaTeks = (document.getElementById('kotaTujuan')?.value || '').trim();
  const txt = typeof getTujuanDisplay === 'function' ? getTujuanDisplay(kotaTeks) : kotaTeks;
  return (txt && txt !== '-') ? txt : 'belum diisi';
}

function getEmpInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'PG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function renderTripDates() {
  const block = document.getElementById('tripDatesBlock');
  const list = document.getElementById('tripDatesList');
  if (!block || !list) return;
  if (selectedEmpIds.size === 0) { block.style.display = 'none'; list.innerHTML = ''; return; }
  block.style.display = '';
  const g1 = document.getElementById('tglBerangkat').value;
  const g2 = document.getElementById('tglKembali').value;
  const globalText = g1 && g2 ? `${formatTgl(g1)} – ${formatTgl(g2)}` : 'belum diisi';
  const globalTujuanText = getGlobalTujuanPreviewText();
  const safeEsc = s => (typeof escHtml === 'function' ? escHtml(s) : String(s || ''));

  list.innerHTML = [...selectedEmpIds].map(id => {
    const e = employees.find(x => x.id === id);
    if (!e) return '';
    const name = e.nama.split(',')[0];
    const initials = getEmpInitials(name);
    const empDaysObj = typeof getEmpDays === 'function' ? getEmpDays(id) : { days: 1 };
    const empTotalDays = Math.max(1, empDaysObj.days || (typeof getDays === 'function' ? getDays().days : 1) || 1);

    const segs = empTripSegments.get(id) || [];
    const customLegs = (typeof empTripDestinations !== 'undefined') ? (empTripDestinations.get(id) || []) : [];
    const empAngkutRaw = (typeof empTripAlatAngkut !== 'undefined') ? (empTripAlatAngkut.get(id) || '') : '';
    const hasCustomDates = segs.length > 0;
    const hasCustomDest = customLegs.length > 0;
    const hasCustomAngkut = !!empAngkutRaw;
    const isAnyCustom = hasCustomDates || hasCustomDest || hasCustomAngkut;

    let statusBadgeText = 'Ikut global';
    let statusBadgeClass = 'is-global';
    const customParts = [];
    if (hasCustomDates) customParts.push('jadwal');
    if (hasCustomDest) customParts.push(customLegs.length > 1 ? `${customLegs.length} kota` : 'tujuan');
    if (hasCustomAngkut) customParts.push('alat angkut');
    if (customParts.length) {
      const cap = customParts[0][0].toUpperCase() + customParts[0].slice(1);
      statusBadgeText = customParts.length === 1
        ? `${cap} khusus`
        : `${cap}${customParts.length > 2 ? ', ' + customParts[1] : ''} & ${customParts[customParts.length - 1]} khusus`;
      statusBadgeClass = 'is-custom';
    }

    // 1. Bagian Tanggal
    let dateSectionHtml = '';
    if (!segs.length) {
      dateSectionHtml = `
        <div class="trip-subrow">
          <span class="trip-sub-label">Tanggal</span>
          <div class="trip-follow-bar">
            <span class="trip-follow-chip">
              <span class="trip-follow-dot" aria-hidden="true"></span>
              <span>Ikut global</span>
              <strong>${safeEsc(globalText)}</strong>
            </span>
            <div class="trip-actions">
              <button type="button" class="trip-btn trip-btn-soft" onclick="setEmpDates(${id})">+ Atur tanggal</button>
            </div>
          </div>
        </div>`;
    } else {
      const segHtml = segs.map((s, i) => `
        <span class="trip-seg">
          <input type="date" value="${s.start}" onchange="updateEmpSegment(${id},${i},'start',this.value)" aria-label="Tanggal berangkat ${name} rentang ${i + 1}">
          <span class="trip-sep">s.d.</span>
          <input type="date" value="${s.end}" onchange="updateEmpSegment(${id},${i},'end',this.value)" aria-label="Tanggal kembali ${name} rentang ${i + 1}">
          <button type="button" class="trip-seg-rm" title="Hapus rentang tanggal" onclick="removeEmpSegment(${id},${i})">×</button>
        </span>`).join('');
      dateSectionHtml = `
        <div class="trip-subrow">
          <span class="trip-sub-label">Tanggal</span>
          <div class="trip-sub-content trip-sub-content--inline">
            <div class="trip-segs">${segHtml}</div>
            <div class="trip-actions">
              <button type="button" class="trip-btn trip-btn-soft" onclick="addEmpSegment(${id})">+ Tanggal</button>
              <button type="button" class="trip-btn trip-btn-reset" onclick="resetEmpDates(${id})">Ikut global</button>
            </div>
          </div>
        </div>`;
    }

    // 2. Bagian Kota & Provinsi Tujuan
    let destSectionHtml = '';
    if (!customLegs.length) {
      destSectionHtml = `
        <div class="trip-subrow">
          <span class="trip-sub-label">Tujuan</span>
          <div class="trip-follow-bar">
            <span class="trip-follow-chip">
              <span class="trip-follow-dot" aria-hidden="true"></span>
              <span>Ikut global</span>
              <strong>${safeEsc(globalTujuanText)}</strong>
            </span>
            <div class="trip-actions">
              <button type="button" class="trip-btn trip-btn-soft" onclick="setEmpDestination(${id}, 1)">1 Kota</button>
              <button type="button" class="trip-btn trip-btn-accent" onclick="setEmpDestination(${id}, 2)">Multi Kota (2+)</button>
            </div>
          </div>
        </div>`;
    } else {
      const isMultiLeg = customLegs.length > 1;
      const sumDays = customLegs.reduce((sum, l) => sum + (parseInt(l.days, 10) || 0), 0);
      const isDaysValid = !isMultiLeg || empTotalDays <= 1 || sumDays === empTotalDays;
      const legsHtml = customLegs.map((leg, i) => `
        <div class="trip-dest-leg ${isMultiLeg ? 'is-multi' : 'is-single'}" data-emp-id="${id}" data-leg-idx="${i}">
          ${isMultiLeg ? `<span class="trip-dest-tag">Kota ${i + 1}</span>` : ''}
          <select class="trip-dest-prov" onchange="updateEmpDestLeg(${id},${i},'provId',this.value,true)" aria-label="Provinsi tujuan ${i + 1} untuk ${safeEsc(name)}">
            ${buildProvOptionsHtml(leg.provId)}
          </select>
          <input type="text" class="trip-dest-kota" placeholder="Kota/Kabupaten tujuan..." value="${safeEsc(leg.kota || '')}" list="listKotaTujuan" oninput="updateEmpDestLeg(${id},${i},'kota',this.value,false)" onchange="updateEmpDestLeg(${id},${i},'kota',this.value,true)" aria-label="Kota tujuan ${i + 1} untuk ${safeEsc(name)}">
          ${isMultiLeg ? `
            <label class="trip-dest-days-wrap" title="Jumlah hari di tujuan ini">
              <input type="number" class="trip-dest-days" min="1" step="1" value="${leg.days || 1}" oninput="updateEmpDestLegDays(${id},${i},this.value)">
              <span>hr</span>
            </label>
            <button type="button" class="trip-seg-rm" title="Hapus kota ini" onclick="removeEmpDestLeg(${id},${i})">×</button>
          ` : ''}
        </div>`).join('');

      const daysNoteHtml = isMultiLeg
        ? `<div class="trip-dest-days-note ${isDaysValid ? 'is-ok' : 'is-warn'}" id="tripDestDaysNote_${id}">${isDaysValid ? `✓ Total ${sumDays}/${empTotalDays} hari sesuai` : `⚠️ Total ${sumDays} hari (durasi pegawai ${empTotalDays} hari)`}</div>`
        : '';

      if (isMultiLeg) {
        destSectionHtml = `
          <div class="trip-subrow">
            <span class="trip-sub-label">Tujuan</span>
            <div class="trip-sub-content trip-sub-content--stack">
              <div class="trip-dest-list">
                ${legsHtml}
              </div>
              <div class="trip-dest-footer">
                ${daysNoteHtml}
                <div class="trip-actions">
                  <button type="button" class="trip-btn trip-btn-soft" onclick="addEmpDestLeg(${id})">+ Tambah Kota</button>
                  <button type="button" class="trip-btn trip-btn-reset" onclick="resetEmpDestination(${id})">Ikut global</button>
                </div>
              </div>
            </div>
          </div>`;
      } else {
        destSectionHtml = `
          <div class="trip-subrow">
            <span class="trip-sub-label">Tujuan</span>
            <div class="trip-sub-content trip-sub-content--inline">
              <div class="trip-dest-list">
                ${legsHtml}
              </div>
              <div class="trip-actions">
                <button type="button" class="trip-btn trip-btn-soft" onclick="addEmpDestLeg(${id})">+ Tambah Kota</button>
                <button type="button" class="trip-btn trip-btn-reset" onclick="resetEmpDestination(${id})">Ikut global</button>
              </div>
            </div>
          </div>`;
      }
    }

    const empAngkutKeys = typeof parseAlatAngkutModeKeys === 'function'
      ? parseAlatAngkutModeKeys(empAngkutRaw)
      : (typeof parseAlatAngkutModeKey === 'function' && parseAlatAngkutModeKey(empAngkutRaw) ? [parseAlatAngkutModeKey(empAngkutRaw)] : []);
    const isEmpAutoAngkut = empAngkutKeys.length === 0 && !empAngkutRaw;
    const globalAngkutLabel = typeof getGlobalAlatAngkutEffective === 'function' ? getGlobalAlatAngkutEffective(id) : 'Transportasi Darat';
    const angkutSectionHtml = `
      <div class="trip-subrow">
        <span class="trip-sub-label">Angkutan</span>
        <div class="trip-angkut-bar">
          <div class="trip-angkut-seg" role="group" aria-label="Pilih satu atau lebih alat angkut untuk ${safeEsc(name)}">
            <button type="button" class="trip-angkut-pill ${isEmpAutoAngkut ? 'is-active' : ''}" aria-pressed="${isEmpAutoAngkut ? 'true' : 'false'}" onclick="setEmpAlatAngkut(${id}, '')">Ikut global (${safeEsc(globalAngkutLabel)})</button>
            <button type="button" class="trip-angkut-pill ${empAngkutKeys.includes('darat') ? 'is-active' : ''}" aria-pressed="${empAngkutKeys.includes('darat') ? 'true' : 'false'}" onclick="setEmpAlatAngkut(${id}, 'darat')">Transportasi Darat</button>
            <button type="button" class="trip-angkut-pill ${empAngkutKeys.includes('laut') ? 'is-active' : ''}" aria-pressed="${empAngkutKeys.includes('laut') ? 'true' : 'false'}" onclick="setEmpAlatAngkut(${id}, 'laut')">Transportasi Laut</button>
            <button type="button" class="trip-angkut-pill ${empAngkutKeys.includes('udara') ? 'is-active' : ''}" aria-pressed="${empAngkutKeys.includes('udara') ? 'true' : 'false'}" onclick="setEmpAlatAngkut(${id}, 'udara')">Transportasi Udara</button>
          </div>
        </div>
      </div>`;

    return `<div class="trip-row ${isAnyCustom ? 'is-custom' : 'is-global'}" data-emp-row="${id}">
      <div class="trip-row-head">
        <div class="trip-row-person">
          <span class="trip-emp-avatar" aria-hidden="true">${safeEsc(initials)}</span>
          <span class="trip-name" title="${safeEsc(e.nama)}">${safeEsc(name)}</span>
          <span class="trip-status-badge ${statusBadgeClass}">${statusBadgeText}</span>
        </div>
        <span class="trip-days-pill">${empTotalDays} hari</span>
      </div>
      <div class="trip-row-body">
        ${dateSectionHtml}
        ${destSectionHtml}
        ${angkutSectionHtml}
      </div>
    </div>`;
  }).join('');
}

function setEmpDestination(id, count = 1) {
  if (typeof empTripDestinations === 'undefined') return;
  const empDaysObj = typeof getEmpDays === 'function' ? getEmpDays(id) : { days: 1 };
  const totalDays = Math.max(1, empDaysObj.days || (typeof getDays === 'function' ? getDays().days : 1) || 1);
  const globalProv = document.getElementById('provinsiTujuan')?.value || '';
  const globalKota = (document.getElementById('kotaTujuan')?.value || '').trim();

  if (count >= 2) {
    const rawGlobalLegs = typeof getGlobalMultiDestLegsRaw === 'function' && typeof isMultiProvActive === 'function' && isMultiProvActive()
      ? getGlobalMultiDestLegsRaw().filter(l => l.provId || l.kota)
      : [];
    if (rawGlobalLegs.length >= 2) {
      const alloc = typeof normalizeMultiLegDays === 'function'
        ? normalizeMultiLegDays(rawGlobalLegs, totalDays)
        : rawGlobalLegs.map(l => l.days || 1);
      empTripDestinations.set(id, rawGlobalLegs.map((l, idx) => ({
        provId: String(l.provId || ''),
        kota: l.kota || (idx === 0 ? globalKota : ''),
        days: alloc[idx]
      })));
    } else {
      const prov1 = document.getElementById('provinsiTujuan1')?.value || globalProv;
      const prov2 = document.getElementById('provinsiTujuan2')?.value || '';
      const d1 = Math.max(1, Math.floor(totalDays / 2));
      const d2 = Math.max(1, totalDays - d1);
      empTripDestinations.set(id, [
        { provId: prov1, kota: globalKota, days: d1 },
        { provId: prov2, kota: '', days: d2 }
      ]);
    }
  } else {
    empTripDestinations.set(id, [
      { provId: globalProv, kota: globalKota, days: totalDays }
    ]);
  }
  renderTripDates();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function addEmpDestLeg(id) {
  if (typeof empTripDestinations === 'undefined') return;
  const empDaysObj = typeof getEmpDays === 'function' ? getEmpDays(id) : { days: 1 };
  const totalDays = Math.max(1, empDaysObj.days || (typeof getDays === 'function' ? getDays().days : 1) || 1);
  const legs = (empTripDestinations.get(id) || []).map(l => ({ ...l }));
  if (legs.length === 1 && totalDays >= 2) {
    const d1 = Math.max(1, totalDays - 1);
    legs[0].days = d1;
    legs.push({ provId: '', kota: '', days: Math.max(1, totalDays - d1) });
  } else {
    // Jika total hari saat ini >= totalDays dan ada tujuan berdurasi > 1 hari, pinjam 1 hari dari tujuan terlama
    const sumNow = legs.reduce((s, l) => s + (parseInt(l.days, 10) || 1), 0);
    if (sumNow >= totalDays) {
      let maxIdx = -1;
      let maxVal = 1;
      legs.forEach((l, i) => {
        const d = parseInt(l.days, 10) || 1;
        if (d > maxVal) {
          maxVal = d;
          maxIdx = i;
        }
      });
      if (maxIdx >= 0) legs[maxIdx].days = maxVal - 1;
    }
    legs.push({ provId: '', kota: '', days: 1 });
  }
  empTripDestinations.set(id, legs);
  renderTripDates();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function updateEmpDestLeg(id, idx, field, value, isCommit = false) {
  if (typeof empTripDestinations === 'undefined') return;
  const legs = (empTripDestinations.get(id) || []).map(l => ({ ...l }));
  if (!legs[idx]) return;
  legs[idx][field] = value;

  if (field === 'kota') {
    const matched = typeof findCityDestinationMatch === 'function' ? findCityDestinationMatch(value) : null;
    if (matched && (!legs[idx].provId || isCommit)) {
      const isSekitar = typeof getSbmSekitarJakarta === 'function' ? getSbmSekitarJakarta(value) : null;
      if (!legs[idx].provId || isSekitar) {
        legs[idx].provId = String(matched.provId);
        const legEl = document.querySelector(`.trip-dest-leg[data-emp-id="${id}"][data-leg-idx="${idx}"]`);
        const provSel = legEl ? legEl.querySelector('.trip-dest-prov') : null;
        if (provSel) provSel.value = String(matched.provId);
      }
    }
  }

  empTripDestinations.set(id, legs);
  if (isCommit) {
    if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
    if (typeof renderCurrentTab === 'function') renderCurrentTab();
  }
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function updateEmpDestLegDays(id, idx, value) {
  if (typeof empTripDestinations === 'undefined') return;
  const legs = (empTripDestinations.get(id) || []).map(l => ({ ...l }));
  if (!legs[idx]) return;
  const empDaysObj = typeof getEmpDays === 'function' ? getEmpDays(id) : { days: 1 };
  const totalDays = Math.max(1, empDaysObj.days || (typeof getDays === 'function' ? getDays().days : 1) || 1);

  let d = parseInt(value, 10);
  if (isNaN(d) || d < 1) d = 1;

  if (legs.length === 2 && totalDays > 1) {
    if (d >= totalDays) {
      d = totalDays - 1;
      const curLegEl = document.querySelector(`.trip-dest-leg[data-emp-id="${id}"][data-leg-idx="${idx}"] .trip-dest-days`);
      if (curLegEl) curLegEl.value = d;
    }
    const otherIdx = idx === 0 ? 1 : 0;
    const otherVal = Math.max(1, totalDays - d);
    legs[idx].days = d;
    legs[otherIdx].days = otherVal;
    const otherLegEl = document.querySelector(`.trip-dest-leg[data-emp-id="${id}"][data-leg-idx="${otherIdx}"] .trip-dest-days`);
    if (otherLegEl) otherLegEl.value = otherVal;
  } else {
    legs[idx].days = d;
  }

  empTripDestinations.set(id, legs);
  const sumDays = legs.reduce((sum, l) => sum + (parseInt(l.days, 10) || 0), 0);
  const noteEl = document.getElementById(`tripDestDaysNote_${id}`);
  if (noteEl) {
    const ok = totalDays <= 1 || sumDays === totalDays;
    noteEl.className = `trip-dest-days-note ${ok ? 'is-ok' : 'is-warn'}`;
    noteEl.textContent = ok ? `✓ Total ${sumDays}/${totalDays} hari sesuai` : `⚠️ Total ${sumDays} hari (durasi pegawai ${empTotalDaysOr(totalDays)} hari)`;
  }
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function empTotalDaysOr(n) {
  return n;
}

function removeEmpDestLeg(id, idx) {
  if (typeof empTripDestinations === 'undefined') return;
  const legs = (empTripDestinations.get(id) || []).map(l => ({ ...l }));
  legs.splice(idx, 1);
  if (legs.length) empTripDestinations.set(id, legs);
  else empTripDestinations.delete(id);
  renderTripDates();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function resetEmpDestination(id) {
  if (typeof empTripDestinations !== 'undefined') empTripDestinations.delete(id);
  renderTripDates();
  if (typeof updateSbmWarnings === 'function') updateSbmWarnings();
  if (typeof renderCurrentTab === 'function') renderCurrentTab();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function setEmpDates(id) {
  const g1 = document.getElementById('tglBerangkat').value;
  const g2 = document.getElementById('tglKembali').value || g1;
  if (!g1) return;
  empTripSegments.set(id, [{ start: g1, end: g2 }]);
  renderTripDates();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function addEmpSegment(id) {
  const segs = [...(empTripSegments.get(id) || [])];
  segs.push({ start: '', end: '' });
  empTripSegments.set(id, segs);
  renderTripDates();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function updateEmpSegment(id, index, field, value) {
  const segs = [...(empTripSegments.get(id) || [])];
  if (!segs[index]) return;
  segs[index][field] = value;
  if (field === 'start' && (!segs[index].end || segs[index].end < value)) segs[index].end = value;
  if (field === 'end' && segs[index].start && value && value < segs[index].start) segs[index].start = value;
  empTripSegments.set(id, segs);
  renderTripDates();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function removeEmpSegment(id, index) {
  const segs = [...(empTripSegments.get(id) || [])];
  segs.splice(index, 1);
  if (segs.length) empTripSegments.set(id, segs);
  else empTripSegments.delete(id);
  renderTripDates();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function resetEmpDates(id) {
  empTripSegments.delete(id);
  renderTripDates();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function setEmpAlatAngkut(id, modeKey) {
  if (typeof empTripAlatAngkut === 'undefined') return;
  const numId = Number(id);
  const order = ['darat', 'laut', 'udara'];
  const labels = {
    darat: 'Transportasi Darat',
    laut: 'Transportasi Laut',
    udara: 'Transportasi Udara'
  };
  if (!modeKey || !labels[modeKey]) {
    empTripAlatAngkut.delete(numId);
  } else {
    const curRaw = empTripAlatAngkut.get(numId) || '';
    const curKeys = typeof parseAlatAngkutModeKeys === 'function'
      ? parseAlatAngkutModeKeys(curRaw)
      : [];
    const nextKeys = curKeys.includes(modeKey)
      ? curKeys.filter(k => k !== modeKey)
      : order.filter(k => curKeys.includes(k) || k === modeKey);
    const formatted = typeof formatAlatAngkutLabels === 'function'
      ? formatAlatAngkutLabels(nextKeys)
      : nextKeys.map(k => labels[k]).join(' dan ');
    if (!formatted) {
      empTripAlatAngkut.delete(numId);
    } else {
      empTripAlatAngkut.set(numId, formatted);
    }
  }
  renderTripDates();
  if (document.getElementById('tab-sppd-perorangan')?.classList.contains('active') && typeof renderSPPDPerorangan === 'function') {
    renderSPPDPerorangan();
  }
  if (typeof markPerjadinUnsaved === 'function') markPerjadinUnsaved(true);
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

function clearAll() {
  selectedEmpIds.clear();
  empTripSegments.clear();
  if (typeof empTripDestinations !== 'undefined') empTripDestinations.clear();
  if (typeof empTripAlatAngkut !== 'undefined') empTripAlatAngkut.clear();
  renderEmployeeList();
  renderSelectedTags();
  renderTripDates();
  refreshCustomCostAssignments();
  refreshHotelGuests();
  updateSbmWarnings();
  if (typeof scheduleAutoSaveDraft === 'function') scheduleAutoSaveDraft();
}

