/**
 * =====================================================================
 * MODUL DASHBOARD EKSEKUTIF PERDINKU 2026
 * Biro Komunikasi Publik - Kementerian PKP RI
 * =====================================================================
 * Mengelola widget interaktif:
 * - Ucapan Selamat Datang dinamis (Pagi/Siang/Sore/Malam + Nama User)
 * - Jam Digital Real-Time & Kalender Interaktif
 * - Widget Info Cuaca (Live / Fallback Jakarta Selatan Pusat PKP)
 * - Peluncur Cepat Fitur-Fitur Utama PerdinKu
 * =====================================================================
 */

(function() {
  'use strict';

  let _clockInterval = null;

  /**
   * Mengambil nama user yang sedang aktif
   */
  function resolveCurrentUserName() {
    // 1. Dari Auth Supabase user
    if (window.currentAuthUser && window.currentAuthUser.nama) {
      return window.currentAuthUser.nama;
    }
    // 2. Dari pill akun di Topbar
    const topbarName = document.querySelector('.user-pill-name')?.textContent?.trim();
    if (topbarName) return topbarName;

    // 3. Dari localStorage jika pernah login/disimpan
    try {
      const savedAuth = JSON.parse(localStorage.getItem('perjadin_auth_user') || 'null');
      if (savedAuth && savedAuth.nama) return savedAuth.nama;
    } catch (e) {}

    // 4. Dari pelaksana di formulir
    const bbmPelaksana = document.getElementById('bbm_pelaksanaNama')?.value?.trim();
    if (bbmPelaksana) return bbmPelaksana;

    const lkPelaksana = document.getElementById('lk_pelaksana')?.value?.trim();
    if (lkPelaksana) return lkPelaksana;

    // 5. Default Pengelola Utama Biro Komunikasi Publik
    return 'Aqyun Rista Maulidin, S.Tr.Kom.';
  }

  /**
   * Mengambil role hak akses user
   */
  function resolveCurrentUserRole() {
    if (window.currentAuthUser && window.currentAuthUser.role) {
      const r = String(window.currentAuthUser.role).toLowerCase();
      if (r === 'admin') return { label: 'Administrator', class: 'role-badge-admin' };
      if (r === 'operator' || r === 'editor') return { label: 'Operator Pengelola', class: 'role-badge-operator' };
      if (r === 'viewer') return { label: 'Viewer Eksekutif', class: 'role-badge-viewer' };
      return { label: window.currentAuthUser.role, class: 'role-badge-default' };
    }
    return { label: 'Administrator', class: 'role-badge-admin' };
  }

  /**
   * Menentukan ucapan berdasarkan jam lokal
   */
  function getTimeGreeting() {
    const hr = new Date().getHours();
    if (hr >= 4 && hr < 11) return 'Selamat Pagi';
    if (hr >= 11 && hr < 15) return 'Selamat Siang';
    if (hr >= 15 && hr < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }

  /**
   * Format hari dan tanggal bahasa Indonesia lengkap / ringkas
   */
  function formatIndonesianDate(date, compact = false) {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const monthsFull = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const monthsShort = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    const dayName = days[date.getDay()];
    const d = date.getDate();
    if (compact) {
      return `${dayName}, ${d} ${monthsShort[date.getMonth()]}`;
    }
    const m = monthsFull[date.getMonth()];
    const y = date.getFullYear();
    return `${dayName}, ${d} ${m} ${y}`;
  }

  /**
   * Menentukan kode zona waktu perangkat (WIB, WITA, WIT)
   */
  function getDeviceTimezoneInfo() {
    const offsetMinutes = -new Date().getTimezoneOffset();
    const offsetHours = offsetMinutes / 60;
    let tzCode = 'WIB';
    if (offsetHours >= 8.5) tzCode = 'WIT';
    else if (offsetHours >= 7.5) tzCode = 'WITA';
    else if (offsetHours >= 6.5) tzCode = 'WIB';
    else {
      tzCode = Intl.DateTimeFormat().resolvedOptions().timeZone || 'WIB';
    }
    return {
      code: tzCode,
      label: `LIVE (${tzCode})`
    };
  }

  /**
   * Memperbarui Jam Digital Modern dan Tanggal
   */
  function updateLiveClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');

    const elH = document.getElementById('clockHours');
    const elM = document.getElementById('clockMinutes');
    const elS = document.getElementById('clockSeconds');

    if (elH && elH.textContent !== h) elH.textContent = h;
    if (elM && elM.textContent !== m) elM.textContent = m;
    if (elS && elS.textContent !== s) elS.textContent = s;

    // Sinkronisasi zona waktu perangkat
    const tzInfo = getDeviceTimezoneInfo();
    const tzLabelEl = document.getElementById('dashClockTzLabel');
    if (tzLabelEl && tzLabelEl.textContent !== tzInfo.label) {
      tzLabelEl.textContent = tzInfo.label;
    }

    const tzValEl = document.getElementById('dashClockTzVal');
    if (tzValEl && tzValEl.textContent !== tzInfo.code) {
      tzValEl.textContent = tzInfo.code;
    }

    // Fallback bila elemen lama dashLiveClock masih ada
    const oldClockEl = document.getElementById('dashLiveClock');
    if (oldClockEl && !elH) {
      oldClockEl.innerHTML = `<span class="clock-digits">${h}:${m}:${s}</span> <span class="clock-zone">${tzInfo.code}</span>`;
    }

    const dateEl = document.getElementById('dashLiveDate');
    if (dateEl) {
      dateEl.textContent = formatIndonesianDate(now, true);
    }

    const liveCard = document.getElementById('dashLiveCard');
    if (liveCard) {
      const fullDate = formatIndonesianDate(now, false);
      const tempText = document.getElementById('dashWeatherTemp')?.textContent || '';
      const descText = document.getElementById('dashWeatherDesc')?.textContent || '';
      const locText = liveCard.getAttribute('data-device-location') || 'Lokasi Perangkat';
      liveCard.title = `${fullDate} • ${h}:${m}:${s} ${tzInfo.code}\n${locText} • ${tempText} ${descText}`;
    }

    const greetingEl = document.getElementById('dashGreetingTime');
    if (greetingEl) {
      greetingEl.textContent = getTimeGreeting();
    }
  }

  const CAL_STORAGE_KEY = 'perdinku_calendar_tasks_v1';
  let _calViewYear = new Date().getFullYear();
  let _calViewMonth = new Date().getMonth();
  let _selectedCalDateKey = '';

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTodayDateKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getAllCalendarTasks() {
    try {
      const raw = localStorage.getItem(CAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveAllCalendarTasks(tasksObj) {
    try {
      localStorage.setItem(CAL_STORAGE_KEY, JSON.stringify(tasksObj));
    } catch (e) {}
  }

  function getCalendarTasksForDate(dateStr) {
    const all = getAllCalendarTasks();
    return Array.isArray(all[dateStr]) ? all[dateStr] : [];
  }

  function getPerjadinTripsForDate(dateStr) {
    try {
      const raw = localStorage.getItem('perjadin_history') || localStorage.getItem('perdinku_history');
      let list = raw ? JSON.parse(raw) : [];
      if ((!Array.isArray(list) || list.length === 0) && typeof window !== 'undefined' && Array.isArray(window.INITIAL_TRIPS_ARCHIVE)) {
        list = window.INITIAL_TRIPS_ARCHIVE;
      }
      if (!Array.isArray(list)) return [];

      const targetTime = new Date(dateStr).setHours(0, 0, 0, 0);

      return list.filter(item => {
        const fields = item?.draft?.fields || item || {};
        const tglBerangkat = fields.tglBerangkat || item.tglBerangkat;
        const tglKembali = fields.tglKembali || item.tglKembali || tglBerangkat;
        if (!tglBerangkat) return false;

        const startTime = new Date(tglBerangkat).setHours(0, 0, 0, 0);
        const endTime = new Date(tglKembali).setHours(0, 0, 0, 0);

        return targetTime >= startTime && targetTime <= endTime;
      });
    } catch (e) {
      return [];
    }
  }

  function initDefaultCalendarTasksIfEmpty() {
    try {
      if (!localStorage.getItem(CAL_STORAGE_KEY)) {
        const todayStr = getTodayDateKey();
        const initialTasks = {};
        initialTasks[todayStr] = [
          {
            id: 'tsk_sample_1',
            text: 'Verifikasi berkas & kelengkapan SPPD ke Satker',
            type: 'tugas',
            time: '09:00',
            done: false,
            createdAt: Date.now() - 3600000
          },
          {
            id: 'tsk_sample_2',
            text: 'Pengujian berkas pencairan & SP2D Kemenkeu',
            type: 'reminder',
            time: '14:30',
            done: false,
            createdAt: Date.now() - 1800000
          }
        ];
        saveAllCalendarTasks(initialTasks);
      }
    } catch (e) {}
  }

  /**
   * Render Kalender Mini Interaktif untuk Bulan yang Dipilih
   */
  function renderMiniCalendar() {
    const calContainer = document.getElementById('dashMiniCalendarBody');
    const calMonthEl = document.getElementById('dashCalMonthLabel');
    if (!calContainer) return;

    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    if (calMonthEl) {
      calMonthEl.textContent = `${months[_calViewMonth]} ${_calViewYear}`;
    }

    const firstDay = new Date(_calViewYear, _calViewMonth, 1).getDay(); // 0 = Minggu
    const daysInMonth = new Date(_calViewYear, _calViewMonth + 1, 0).getDate();

    let html = '';
    // Kosongkan slot sebelum tanggal 1
    for (let i = 0; i < firstDay; i++) {
      html += '<span class="cal-day cal-day-empty"></span>';
    }

    const allTasks = getAllCalendarTasks();

    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = _calViewYear === todayYear && _calViewMonth === todayMonth && day === todayDate;
      const isWeekend = (firstDay + day - 1) % 7 === 0 || (firstDay + day - 1) % 7 === 6;
      const dateKey = `${_calViewYear}-${String(_calViewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isSelected = dateKey === _selectedCalDateKey;

      const tasks = Array.isArray(allTasks[dateKey]) ? allTasks[dateKey] : [];
      const trips = getPerjadinTripsForDate(dateKey);

      const hasTask = tasks.some(t => t.type === 'tugas' && !t.done);
      const hasReminder = tasks.some(t => t.type === 'reminder' && !t.done);
      const hasCatatan = tasks.some(t => t.type === 'catatan');
      const hasTrip = trips.length > 0;

      const cls = ['cal-day'];
      if (isToday) cls.push('cal-today');
      if (isWeekend) cls.push('cal-weekend');
      if (isSelected) cls.push('cal-day-selected');

      let dotsHtml = '';
      if (hasTask || hasReminder || hasCatatan || hasTrip) {
        dotsHtml += '<span class="cal-day-dots">';
        if (hasTask) dotsHtml += '<span class="cal-dot dot-task" title="Ada Tugas Aktif"></span>';
        if (hasReminder) dotsHtml += '<span class="cal-dot dot-reminder" title="Ada Reminder"></span>';
        if (hasCatatan && !hasTask && !hasReminder) dotsHtml += '<span class="cal-dot dot-catatan" title="Ada Catatan"></span>';
        if (hasTrip) dotsHtml += '<span class="cal-dot dot-trip" title="Ada Perjalanan Dinas"></span>';
        dotsHtml += '</span>';
      }

      let tooltip = `${day} ${months[_calViewMonth]} ${_calViewYear}`;
      if (isToday) tooltip += ' (Hari Ini)';
      if (tasks.length > 0) tooltip += ` • ${tasks.length} Catatan/Tugas`;
      if (hasTrip) tooltip += ` • ${trips.length} Perjadin`;

      html += `
        <button type="button" class="${cls.join(' ')}" onclick="window.openCalendarDateModal('${dateKey}')" title="${tooltip}">
          <span class="cal-day-num">${day}</span>
          ${dotsHtml}
        </button>
      `;
    }

    calContainer.innerHTML = html;
    updateCalendarTodayStrip();
  }

  function updateCalendarTodayStrip() {
    const stripTextEl = document.getElementById('calTodayTaskText');
    const summaryEl = document.getElementById('calTaskStatusSummary');
    const todayDateKey = getTodayDateKey();

    const tasks = getCalendarTasksForDate(todayDateKey);
    const trips = getPerjadinTripsForDate(todayDateKey);
    const pendingTasks = tasks.filter(t => !t.done);

    if (stripTextEl) {
      if (pendingTasks.length > 0) {
        const topTask = pendingTasks[0];
        const timeBadge = topTask.time ? `[${topTask.time}] ` : '';
        stripTextEl.innerHTML = `<strong>Hari Ini:</strong> ${timeBadge}${escapeHtml(topTask.text)}${pendingTasks.length > 1 ? ` <span style="opacity:0.8;">(+${pendingTasks.length - 1} lainnya)</span>` : ''}`;
      } else if (trips.length > 0) {
        const topTrip = trips[0];
        const dest = topTrip.kotaTujuan || topTrip.tujuan || 'Luar Kota';
        stripTextEl.innerHTML = `<strong>Perjadin Hari Ini:</strong> Dinas ke ${escapeHtml(dest)}`;
      } else if (tasks.length > 0) {
        stripTextEl.innerHTML = `<strong>Hari Ini:</strong> Seluruh catatan (${tasks.length}) telah selesai ✨`;
      } else {
        stripTextEl.textContent = 'Klik tanggal untuk menambah catatan & reminder';
      }
    }

    if (summaryEl) {
      const allTasks = getAllCalendarTasks();
      let totalActive = 0;
      Object.keys(allTasks).forEach(k => {
        totalActive += allTasks[k].filter(t => !t.done).length;
      });
      summaryEl.textContent = `${totalActive} Catatan & Reminder Aktif`;
    }
  }

  function navigateCalMonth(direction) {
    _calViewMonth += direction;
    if (_calViewMonth < 0) {
      _calViewMonth = 11;
      _calViewYear--;
    } else if (_calViewMonth > 11) {
      _calViewMonth = 0;
      _calViewYear++;
    }
    renderMiniCalendar();
  }

  function openCalendarDateModal(dateKey) {
    if (!dateKey) {
      dateKey = getTodayDateKey();
    }
    _selectedCalDateKey = dateKey;

    const overlay = document.getElementById('modalCalendarTaskOverlay');
    const titleEl = document.getElementById('calModalDateTitle');
    const dateInput = document.getElementById('calTaskDateInput');

    if (dateInput) dateInput.value = dateKey;

    if (titleEl) {
      const parts = dateKey.split('-');
      if (parts.length === 3) {
        const dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        titleEl.textContent = formatIndonesianDate(dObj, false);
      } else {
        titleEl.textContent = dateKey;
      }
    }

    renderCalendarTasksList(dateKey);

    if (overlay) {
      overlay.style.display = 'flex';
      overlay.classList.add('active');
    }

    renderMiniCalendar();

    setTimeout(() => {
      document.getElementById('calTaskTextInput')?.focus();
    }, 120);
  }

  function closeCalendarDateModal() {
    const overlay = document.getElementById('modalCalendarTaskOverlay');
    if (overlay) {
      overlay.style.display = 'none';
      overlay.classList.remove('active');
    }
  }

  function handleCalendarModalBackdrop(event) {
    if (event.target && event.target.id === 'modalCalendarTaskOverlay') {
      closeCalendarDateModal();
    }
  }

  function renderCalendarTasksList(dateKey) {
    const container = document.getElementById('calTaskListContainer');
    const countBadge = document.getElementById('calTaskCountBadge');
    if (!container) return;

    const tasks = getCalendarTasksForDate(dateKey);
    const trips = getPerjadinTripsForDate(dateKey);

    const totalCount = tasks.length + trips.length;
    if (countBadge) {
      countBadge.textContent = `${totalCount} Item`;
    }

    if (totalCount === 0) {
      container.innerHTML = `
        <div class="cal-empty-state">
          <svg class="ico"><use href="#i-calendar"></use></svg>
          <p>Belum ada catatan atau reminder untuk tanggal ini.<br>Tambahkan tugas atau pengingat melalui form di atas.</p>
        </div>
      `;
      return;
    }

    let html = '';

    // Render Perjadin Trips terlebih dahulu jika ada
    trips.forEach(trip => {
      const dest = trip.kotaTujuan || trip.tujuan || 'Perjalanan Dinas Luar Kota';
      const noST = trip.nomorSuratTugas || 'Surat Tugas';
      const tglRange = trip.tglKembali ? `${trip.tglBerangkat} s.d. ${trip.tglKembali}` : trip.tglBerangkat;
      html += `
        <div class="cal-task-item" style="border-left: 3px solid #8b5cf6;">
          <div style="font-size:18px; line-height:1;">✈️</div>
          <div class="cal-task-info">
            <div class="cal-task-title-row">
              <span class="cal-task-text">Perjalanan Dinas: <strong>${escapeHtml(dest)}</strong></span>
              <span class="cal-badge-type type-trip">Perjadin Resmi</span>
            </div>
            <span class="cal-task-time">ST: ${escapeHtml(noST)} • ${escapeHtml(tglRange)}</span>
          </div>
        </div>
      `;
    });

    // Render Catatan & Tasks User
    tasks.forEach(task => {
      const isDone = Boolean(task.done);
      const typeLabel = task.type === 'reminder' ? 'Reminder' : (task.type === 'catatan' ? 'Catatan' : 'Tugas');
      html += `
        <div class="cal-task-item ${isDone ? 'is-done' : ''}">
          <label class="cal-checkbox-wrap" title="${isDone ? 'Tandai belum selesai' : 'Tandai selesai'}">
            <input type="checkbox" ${isDone ? 'checked' : ''} onchange="window.toggleCalendarTask('${dateKey}', '${task.id}')">
          </label>
          <div class="cal-task-info">
            <div class="cal-task-title-row">
              <span class="cal-task-text">${escapeHtml(task.text)}</span>
              <span class="cal-badge-type type-${task.type}">${typeLabel}</span>
            </div>
            ${task.time ? `<span class="cal-task-time"><svg class="ico"><use href="#i-calendar"></use></svg> Pukul ${task.time} WIB</span>` : ''}
          </div>
          <button type="button" class="cal-btn-del" onclick="window.deleteCalendarTask('${dateKey}', '${task.id}')" title="Hapus catatan">
            <svg class="ico"><use href="#i-trash"></use></svg>
          </button>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  function handleCalendarTaskSubmit(event) {
    if (event) event.preventDefault();

    const dateKey = document.getElementById('calTaskDateInput')?.value || getTodayDateKey();
    const textInput = document.getElementById('calTaskTextInput');
    const timeInput = document.getElementById('calTaskTimeInput');
    const typeRadios = document.querySelectorAll('input[name="calTaskType"]');

    const text = textInput ? textInput.value.trim() : '';
    if (!text) return;

    const time = timeInput ? timeInput.value.trim() : '';
    let type = 'tugas';
    typeRadios.forEach(r => {
      if (r.checked) type = r.value;
    });

    const all = getAllCalendarTasks();
    if (!Array.isArray(all[dateKey])) {
      all[dateKey] = [];
    }

    const newTask = {
      id: 'tsk_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      text: text,
      time: time,
      type: type,
      done: false,
      createdAt: Date.now()
    };

    all[dateKey].unshift(newTask);
    saveAllCalendarTasks(all);

    if (textInput) textInput.value = '';
    if (timeInput) timeInput.value = '';

    renderCalendarTasksList(dateKey);
    renderMiniCalendar();
  }

  function toggleCalendarTask(dateKey, taskId) {
    const all = getAllCalendarTasks();
    if (!Array.isArray(all[dateKey])) return;

    const task = all[dateKey].find(t => t.id === taskId);
    if (task) {
      task.done = !task.done;
      saveAllCalendarTasks(all);
      renderCalendarTasksList(dateKey);
      renderMiniCalendar();
    }
  }

  function deleteCalendarTask(dateKey, taskId) {
    const all = getAllCalendarTasks();
    if (!Array.isArray(all[dateKey])) return;

    all[dateKey] = all[dateKey].filter(t => t.id !== taskId);
    if (all[dateKey].length === 0) {
      delete all[dateKey];
    }
    saveAllCalendarTasks(all);

    renderCalendarTasksList(dateKey);
    renderMiniCalendar();
  }

  /**
   * Mengambil Cuaca dan Lokasi Real-Time Sesuai Perangkat Pengguna
   */
  function fetchDeviceLocationAndWeather() {
    // 1. Coba deteksi via Geolocation Perangkat (GPS / Akurat)
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          resolvePlaceNameAndWeather(lat, lon, true);
        },
        () => {
          // Jika izin ditolak atau timeout, fallback ke IP jaringan perangkat
          resolveIpBasedLocationAndWeather();
        },
        { timeout: 5000, maximumAge: 180000, enableHighAccuracy: false }
      );
    } else {
      resolveIpBasedLocationAndWeather();
    }
  }

  function resolvePlaceNameAndWeather(lat, lon, isGps = false) {
    const locTextEl = document.getElementById('dashWeatherLocText');
    const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`;

    fetch(geoUrl)
      .then(r => r.json())
      .then(geo => {
        let place = '';
        if (geo) {
          const city = geo.city || geo.locality || geo.principalSubdivision || '';
          const prov = geo.principalSubdivision || '';
          if (city && prov && city !== prov) {
            place = `${city}, ${prov}`;
          } else {
            place = city || prov || '';
          }
        }
        if (!place) place = 'Lokasi Perangkat';
        const liveCard = document.getElementById('dashLiveCard');
        if (liveCard) {
          liveCard.setAttribute('data-device-location', `${place} (${isGps ? 'GPS Perangkat' : 'Jaringan Perangkat'})`);
        }
        if (locTextEl) {
          locTextEl.textContent = `${place} • Real-Time`;
          locTextEl.title = `Koordinat: ${lat.toFixed(4)}, ${lon.toFixed(4)} (${isGps ? 'GPS Perangkat' : 'Jaringan Perangkat'})`;
        }
        queryOpenMeteoWeather(lat, lon);
      })
      .catch(() => {
        if (locTextEl) locTextEl.textContent = 'Lokasi Perangkat • Real-Time';
        queryOpenMeteoWeather(lat, lon);
      });
  }

  function resolveIpBasedLocationAndWeather() {
    const locTextEl = document.getElementById('dashWeatherLocText');
    // Reverse geocode IP perangkat secara otomatis
    fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=id')
      .then(r => r.json())
      .then(geo => {
        if (geo && typeof geo.latitude === 'number' && typeof geo.longitude === 'number') {
          const city = geo.city || geo.locality || geo.principalSubdivision || 'Lokasi Perangkat';
          const prov = geo.principalSubdivision || '';
          const place = (city && prov && city !== prov) ? `${city}, ${prov}` : city;
          if (locTextEl) {
            locTextEl.textContent = `${place} • Real-Time`;
            locTextEl.title = `Jaringan Perangkat (${geo.latitude.toFixed(4)}, ${geo.longitude.toFixed(4)})`;
          }
          queryOpenMeteoWeather(geo.latitude, geo.longitude);
        } else {
          applyFallbackLocationAndWeather();
        }
      })
      .catch(() => {
        applyFallbackLocationAndWeather();
      });
  }

  function applyFallbackLocationAndWeather() {
    const locTextEl = document.getElementById('dashWeatherLocText');
    if (locTextEl && (!locTextEl.textContent || locTextEl.textContent.includes('Mendeteksi'))) {
      locTextEl.textContent = 'Lokasi Perangkat Aktif';
    }
    queryOpenMeteoWeather(-6.2088, 106.8456);
  }

  /**
   * Menghasilkan Vector SVG Cuaca Interaktif & Beranimasi Real-Time
   */
  function getAnimatedWeatherSvg(wCode) {
    // 1. Cerah Terang / Sunny (wCode == 0)
    if (wCode === 0) {
      return `
        <svg class="weather-vector-svg" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="wSunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fde047"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
            <filter id="wSunGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur"/>
              <feComposite in="SourceGraphic" in2="blur" operator="over"/>
            </filter>
          </defs>
          <g class="weather-anim-sun-rays">
            <line x1="22" y1="3" x2="22" y2="7" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
            <line x1="22" y1="37" x2="22" y2="41" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
            <line x1="3" y1="22" x2="7" y2="22" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
            <line x1="37" y1="22" x2="41" y2="22" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
            <line x1="8.5" y1="8.5" x2="11.5" y2="11.5" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
            <line x1="32.5" y1="32.5" x2="35.5" y2="35.5" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
            <line x1="8.5" y1="35.5" x2="11.5" y2="32.5" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
            <line x1="32.5" y1="11.5" x2="35.5" y2="8.5" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
          </g>
          <circle cx="22" cy="22" r="10" fill="url(#wSunGrad)" filter="url(#wSunGlow)"/>
        </svg>
      `;
    }

    // 2. Cerah Berawan / Partly Cloudy (wCode 1, 2)
    if (wCode === 1 || wCode === 2) {
      return `
        <svg class="weather-vector-svg" viewBox="0 0 46 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="wSunGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fde047"/>
              <stop offset="100%" stop-color="#f97316"/>
            </linearGradient>
            <linearGradient id="wCloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </linearGradient>
          </defs>
          <g class="weather-anim-sun-peek">
            <circle cx="31" cy="15" r="8" fill="url(#wSunGrad2)"/>
            <g class="weather-anim-sun-rays">
              <line x1="31" y1="3" x2="31" y2="5.5" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
              <line x1="41" y1="15" x2="43.5" y2="15" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
              <line x1="38" y1="8" x2="40" y2="6" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="24" y1="8" x2="22" y2="6" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>
            </g>
          </g>
          <g class="weather-anim-cloud">
            <path d="M12 34 h22 a7 7 0 0 0 0-14 a8 8 0 0 0-15-2 a6 6 0 0 0-4.5 7 a5.5 5.5 0 0 0-2.5 9 z" fill="url(#wCloudGrad)" filter="drop-shadow(0 2px 4px rgba(15, 23, 42, 0.14))"/>
          </g>
        </svg>
      `;
    }

    // 3. Berawan / Fog (wCode 3, 45..48)
    if (wCode === 3 || (wCode >= 45 && wCode <= 48)) {
      return `
        <svg class="weather-vector-svg" viewBox="0 0 46 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="wCloudBack" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#94a3b8"/>
              <stop offset="100%" stop-color="#64748b"/>
            </linearGradient>
            <linearGradient id="wCloudFront" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </linearGradient>
          </defs>
          <g class="weather-anim-cloud-back">
            <path d="M20 25 h16 a6 6 0 0 0 0-12 a7 7 0 0 0-13-1.5 a5 5 0 0 0-3 6.5 z" fill="url(#wCloudBack)" opacity="0.6"/>
          </g>
          <g class="weather-anim-cloud">
            <path d="M11 34 h22 a7 7 0 0 0 0-14 a8 8 0 0 0-15-2 a6 6 0 0 0-4.5 7 a5.5 5.5 0 0 0-2.5 9 z" fill="url(#wCloudFront)" filter="drop-shadow(0 2px 4px rgba(15, 23, 42, 0.12))"/>
          </g>
        </svg>
      `;
    }

    // 4. Hujan & Petir / Thunderstorm (wCode >= 95)
    if (wCode >= 95) {
      return `
        <svg class="weather-vector-svg" viewBox="0 0 46 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="wCloudStorm" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#64748b"/>
              <stop offset="100%" stop-color="#334155"/>
            </linearGradient>
          </defs>
          <g class="weather-anim-cloud">
            <path d="M11 25 h24 a7 7 0 0 0 0-14 a8 8 0 0 0-15-2 a6 6 0 0 0-4.5 7 a5.5 5.5 0 0 0-4.5 9 z" fill="url(#wCloudStorm)"/>
          </g>
          <polygon class="weather-anim-bolt" points="23,24 18,33 23,33 20,41 28,30 23,30" fill="#facc15" filter="drop-shadow(0 0 5px #eab308)"/>
        </svg>
      `;
    }

    // 5. Default Hujan / Rain (wCode 51..82)
    return `
      <svg class="weather-vector-svg" viewBox="0 0 46 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="wCloudRain" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f1f5f9"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
        </defs>
        <g class="weather-anim-cloud">
          <path d="M11 25 h24 a7 7 0 0 0 0-14 a8 8 0 0 0-15-2 a6 6 0 0 0-4.5 7 a5.5 5.5 0 0 0-4.5 9 z" fill="url(#wCloudRain)" filter="drop-shadow(0 2px 4px rgba(15, 23, 42, 0.15))"/>
        </g>
        <g class="weather-rain-drops">
          <line class="rain-drop drop-1" x1="16" y1="28" x2="13" y2="36" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
          <line class="rain-drop drop-2" x1="24" y1="28" x2="21" y2="37" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>
          <line class="rain-drop drop-3" x1="32" y1="28" x2="29" y2="36" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
        </g>
      </svg>
    `;
  }

  /**
   * Animasi smooth count-up angka (misal 0 -> 14)
   */
  function animateNumberCount(el, target, duration = 800) {
    if (!el) return;
    const targetNum = parseInt(target, 10);
    if (isNaN(targetNum) || targetNum === 0) {
      el.textContent = '0';
      return;
    }
    const start = 0;
    const startTime = performance.now();

    function update(nowTime) {
      const elapsed = nowTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3); // Ease-out cubic
      const current = Math.round(start + (targetNum - start) * easeProgress);
      el.textContent = current;
      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        el.textContent = targetNum;
      }
    }
    requestAnimationFrame(update);
  }

  function queryOpenMeteoWeather(lat, lon) {
    const tempEl = document.getElementById('dashWeatherTemp');
    const descEl = document.getElementById('dashWeatherDesc');
    const humEl = document.getElementById('dashWeatherHumidity');
    const windEl = document.getElementById('dashWeatherWind');
    const iconWrap = document.getElementById('dashWeatherIconWrap');

    const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m&timezone=auto`;

    fetch(apiUrl, { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data && data.current_weather) {
          const temp = Math.round(data.current_weather.temperature);
          const wind = Math.round(data.current_weather.windspeed);
          const wCode = data.current_weather.weathercode;

          let desc = 'Cerah Berawan';
          if (wCode === 0) {
            desc = 'Cerah';
          } else if (wCode === 1 || wCode === 2) {
            desc = 'Cerah Berawan';
          } else if (wCode === 3) {
            desc = 'Berawan';
          } else if (wCode >= 45 && wCode <= 48) {
            desc = 'Berkabut';
          } else if (wCode >= 51 && wCode <= 67) {
            desc = 'Hujan';
          } else if (wCode >= 80 && wCode <= 82) {
            desc = 'Hujan';
          } else if (wCode >= 95) {
            desc = 'Hujan Petir';
          }

          if (tempEl) tempEl.textContent = `${temp}°C`;
          if (descEl) descEl.textContent = desc;
          if (windEl) windEl.textContent = `${wind} km/j`;

          if (iconWrap) {
            iconWrap.innerHTML = getAnimatedWeatherSvg(wCode);
          }

          if (data.hourly && Array.isArray(data.hourly.relativehumidity_2m) && humEl) {
            const curHour = new Date().getHours();
            const curHum = data.hourly.relativehumidity_2m[curHour] || 68;
            humEl.textContent = `${curHum}%`;
          }
        }
      })
      .catch(() => {
        if (tempEl && (tempEl.textContent === '--°C' || !tempEl.textContent)) tempEl.textContent = '26°C';
        if (descEl && (descEl.textContent === 'Memuat Cuaca...' || !descEl.textContent)) descEl.textContent = 'Hujan';
        if (humEl && !humEl.textContent) humEl.textContent = '75%';
        if (windEl && !windEl.textContent) windEl.textContent = '5 km/j';
        if (iconWrap && !iconWrap.querySelector('.weather-vector-svg')) {
          iconWrap.innerHTML = getAnimatedWeatherSvg(61);
        }
      });
  }

  /**
   * Sinkronisasi data user dan role ke tampilan dashboard
   */
  function updateDashboardExecutiveUserAndStats() {
    const nameEl = document.getElementById('dashUserName');
    const rolePillEl = document.getElementById('dashUserRolePill');
    const roleTextEl = document.getElementById('dashUserRoleText');

    const userName = resolveCurrentUserName();
    const userRole = resolveCurrentUserRole();

    if (nameEl) {
      nameEl.textContent = userName;
    }

    if (roleTextEl) {
      roleTextEl.textContent = userRole.label;
    }

    if (rolePillEl) {
      rolePillEl.className = `dash-role-pill ${userRole.class}`;
    }

    updateLiveClock();
  }

  /**
   * Memicu animasi counter angka pada kartu KPI Dashboard
   */
  function triggerKpiCountAnimations() {
    ['kpiCountDiproses', 'kpiCountDicairkan', 'kpiCountTotal'].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.textContent) {
        const val = parseInt(el.textContent, 10);
        if (!isNaN(val) && val > 0) {
          animateNumberCount(el, val, 750);
        }
      }
    });
  }

  /**
   * Booting & Inisialisasi Dashboard Utama
   */
  function initDashboardExecutive() {
    const iconWrap = document.getElementById('dashWeatherIconWrap');
    if (iconWrap && !iconWrap.querySelector('.weather-vector-svg')) {
      iconWrap.innerHTML = getAnimatedWeatherSvg(61);
    }

    initDefaultCalendarTasksIfEmpty();
    updateDashboardExecutiveUserAndStats();
    renderMiniCalendar();
    fetchDeviceLocationAndWeather();

    setTimeout(triggerKpiCountAnimations, 200);

    if (!_clockInterval) {
      _clockInterval = setInterval(updateLiveClock, 1000);
    }
  }

  // Keyboard shortcut ESC untuk menutup modal kalender
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCalendarDateModal();
    }
  });

  // Publikasikan ke window agar dapat dipanggil dari mana saja
  window.initDashboardExecutive = initDashboardExecutive;
  window.updateDashboardExecutiveUserAndStats = updateDashboardExecutiveUserAndStats;
  window.animateNumberCount = animateNumberCount;
  window.getAnimatedWeatherSvg = getAnimatedWeatherSvg;
  window.triggerKpiCountAnimations = triggerKpiCountAnimations;
  window.navigateCalMonth = navigateCalMonth;
  window.openCalendarDateModal = openCalendarDateModal;
  window.closeCalendarDateModal = closeCalendarDateModal;
  window.handleCalendarModalBackdrop = handleCalendarModalBackdrop;
  window.handleCalendarTaskSubmit = handleCalendarTaskSubmit;
  window.toggleCalendarTask = toggleCalendarTask;
  window.deleteCalendarTask = deleteCalendarTask;
  window.renderMiniCalendar = renderMiniCalendar;

  // Jalankan saat halaman siap
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboardExecutive);
  } else {
    setTimeout(initDashboardExecutive, 60);
  }
})();
