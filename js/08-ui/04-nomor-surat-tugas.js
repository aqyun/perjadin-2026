// =====================================================================
// NOMOR SURAT TUGAS (ST) PREFIX & SUFFIX HANDLER
// =====================================================================
function getStYear() {
  const tgl = document.getElementById('tglST')?.value;
  if (tgl) {
    const yr = new Date(tgl + 'T00:00:00').getFullYear();
    if (yr && !isNaN(yr)) return yr;
  }
  return 2026;
}

function updateStSuffixOptions() {
  const yr = getStYear();
  const sel = document.getElementById('noSTSuffix');
  const opt1Val = `/ST/Sj.07/${yr}`;
  const opt2Val = `/ST/Sj/${yr}`;

  if (sel && sel.options && sel.options.length >= 2) {
    const curVal = sel.value;
    const isCustom = curVal === '__custom__';
    const isSjOnly = curVal.includes('/ST/Sj/') && !curVal.includes('/ST/Sj.');
    sel.options[0].value = opt1Val;
    sel.options[0].textContent = opt1Val;
    sel.options[1].value = opt2Val;
    sel.options[1].textContent = opt2Val;
    if (sel.options[2] && sel.options[2].value === '__custom__') {
      sel.options[2].textContent = `Custom (/ST/.../${yr})`;
    }
    if (isCustom) {
      sel.value = '__custom__';
    } else {
      sel.value = isSjOnly ? opt2Val : opt1Val;
    }
  }

  const customYrEl = document.getElementById('stCustomYearLabel');
  if (customYrEl) customYrEl.textContent = `/${yr}`;
}

function toggleStCustomSuffixUI(focusInput = false) {
  const sel = document.getElementById('noSTSuffix');
  const wrap = document.getElementById('stCustomSuffixWrap');
  const customInput = document.getElementById('noSTCustomPart');
  const isCustom = sel?.value === '__custom__';
  if (wrap) {
    wrap.style.display = isCustom ? 'flex' : 'none';
    if (isCustom && customInput) {
      wrap.classList.toggle('is-empty', !customInput.value.trim());
    }
  }
  if (isCustom && focusInput && customInput) {
    setTimeout(() => customInput.focus(), 20);
  }
}

function setStSuffix(suffixPattern) {
  const yr = getStYear();
  const sel = document.getElementById('noSTSuffix');
  if (!sel) return;
  if (suffixPattern === '__custom__') {
    sel.value = '__custom__';
    onStSuffixSelectChange(true);
    return;
  }
  const actualSuffix = suffixPattern.replace(/\/\d{4}$/, `/${yr}`);
  sel.value = actualSuffix;
  onStSuffixSelectChange(false);
}

function onStSuffixSelectChange(focusCustom = true) {
  toggleStCustomSuffixUI(focusCustom);
  syncNoSTFromInputs();
}

function syncNoSTFromInputs() {
  const numInput = document.getElementById('noSTNum');
  const suffixSel = document.getElementById('noSTSuffix');
  const customInput = document.getElementById('noSTCustomPart');
  const customWrap = document.getElementById('stCustomSuffixWrap');
  const fullInput = document.getElementById('noST');
  if (!fullInput) return;

  const yr = getStYear();
  const num = (numInput?.value || '').trim();
  const selVal = suffixSel?.value || `/ST/Sj.07/${yr}`;
  const isCustom = selVal === '__custom__';

  let suffix = selVal;
  let customPart = '';
  if (isCustom) {
    customPart = (customInput?.value || '').trim().replace(/^\/+|\/+$/g, '');
    suffix = customPart ? `/ST/${customPart}/${yr}` : '';
    if (customWrap) {
      customWrap.classList.toggle('is-empty', !customPart);
    }
  }

  if (!num) {
    fullInput.value = '';
  } else if (num.includes('/')) {
    fullInput.value = num;
  } else if (isCustom && !customPart) {
    fullInput.value = '';
  } else {
    fullInput.value = `${num}${suffix}`;
  }

  const group = fullInput.closest('.form-group');
  if (group) {
    if (fullInput.value) {
      group.classList.remove('has-error');
      const wrap = group.querySelector('.st-prefix-wrap');
      if (wrap) wrap.classList.remove('has-error');
    }
  }
}

function syncInputsFromFullNoST(fullVal) {
  const numInput = document.getElementById('noSTNum');
  const suffixSel = document.getElementById('noSTSuffix');
  const customInput = document.getElementById('noSTCustomPart');
  const fullInput = document.getElementById('noST');
  if (!fullInput) return;

  const raw = String(fullVal || '').trim();
  fullInput.value = raw;

  if (!numInput || !suffixSel) return;
  updateStSuffixOptions();
  if (!raw) {
    numInput.value = '';
    if (customInput) customInput.value = '';
    toggleStCustomSuffixUI(false);
    return;
  }

  const match = raw.match(/^([^\/]+)(\/.*)$/);
  if (match) {
    numInput.value = match[1].trim();
    const matchedSuffix = match[2].trim();
    let foundPreset = false;
    for (let i = 0; i < suffixSel.options.length; i++) {
      const optVal = suffixSel.options[i].value;
      if (optVal !== '__custom__' && optVal === matchedSuffix) {
        suffixSel.selectedIndex = i;
        foundPreset = true;
        break;
      }
    }
    if (!foundPreset) {
      const customMatch = matchedSuffix.match(/^\/ST\/(.+)\/(\d{4})$/i);
      const hasCustomOption = Array.from(suffixSel.options).some(o => o.value === '__custom__');
      if (customMatch && hasCustomOption) {
        suffixSel.value = '__custom__';
        if (customInput) customInput.value = customMatch[1].trim();
        const customYrEl = document.getElementById('stCustomYearLabel');
        if (customYrEl) customYrEl.textContent = `/${customMatch[2]}`;
      } else {
        const opt = document.createElement('option');
        opt.value = matchedSuffix;
        opt.textContent = matchedSuffix;
        suffixSel.appendChild(opt);
        suffixSel.value = matchedSuffix;
      }
    } else if (customInput) {
      customInput.value = '';
    }
  } else {
    numInput.value = raw;
  }
  onStSuffixSelectChange(false);
}

window.getStYear = getStYear;
window.updateStSuffixOptions = updateStSuffixOptions;
window.toggleStCustomSuffixUI = toggleStCustomSuffixUI;
window.setStSuffix = setStSuffix;
window.onStSuffixSelectChange = onStSuffixSelectChange;
window.syncNoSTFromInputs = syncNoSTFromInputs;
window.syncInputsFromFullNoST = syncInputsFromFullNoST;

function updateFieldFilledStatus(el) {
  if (!el) return;
  const ctrl = el.closest('.field-control');
  if (!ctrl) return;
  const icon = ctrl.querySelector('.field-inner-icon');
  const val = (el.value || '').trim();
  if (val) {
    ctrl.classList.add('is-filled');
    if (icon) {
      icon.style.display = 'none';
      icon.textContent = '';
      icon.title = '';
    }
  } else {
    ctrl.classList.remove('is-filled');
    if (icon) {
      icon.style.display = 'inline-flex';
      icon.textContent = '!';
      icon.title = 'Wajib diisi';
    }
  }
}

function setupRealtimeValidation() {
  REQUIRED_FIELDS.forEach(f => {
    const el = document.getElementById(f.id);
    if (!el) return;
    const group = el.closest('.form-group');
    // Set initial status
    updateFieldFilledStatus(el);

    ['input', 'change'].forEach(evt => {
      el.addEventListener(evt, () => {
        updateFieldFilledStatus(el);
        if ((el.value || '').trim()) {
          if (group) group.classList.remove('has-error');
        }
      });
    });
    el.addEventListener('blur', () => {
      updateFieldFilledStatus(el);
      if (!(el.value || '').trim()) {
        if (group) group.classList.add('has-error');
      }
    });
  });

  const stNum = document.getElementById('noSTNum');
  const stCustomPart = document.getElementById('noSTCustomPart');
  const handleStBlur = () => {
    syncNoSTFromInputs();
    const el = document.getElementById('noST');
    const group = el?.closest('.form-group');
    if (group && !(el?.value || '').trim()) {
      group.classList.add('has-error');
    }
  };
  if (stNum) {
    ['input', 'change'].forEach(evt => {
      stNum.addEventListener(evt, () => {
        syncNoSTFromInputs();
      });
    });
    stNum.addEventListener('blur', handleStBlur);
  }
  if (stCustomPart) {
    ['input', 'change'].forEach(evt => {
      stCustomPart.addEventListener(evt, () => {
        syncNoSTFromInputs();
      });
    });
    stCustomPart.addEventListener('blur', handleStBlur);
  }

  ['provinsiTujuan1', 'provinsiTujuan2'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const group = el.closest('.form-group');
    updateFieldFilledStatus(el);
    ['input', 'change'].forEach(evt => {
      el.addEventListener(evt, () => {
        updateFieldFilledStatus(el);
        if ((el.value || '').trim()) {
          if (group) group.classList.remove('has-error');
        }
      });
    });
    el.addEventListener('blur', () => {
      updateFieldFilledStatus(el);
      if (!(el.value || '').trim() && typeof isMultiProvActive === 'function' && isMultiProvActive()) {
        if (group) group.classList.add('has-error');
      }
    });
  });
}

