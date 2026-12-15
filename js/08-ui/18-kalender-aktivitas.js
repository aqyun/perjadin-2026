/* Halaman Kalender Berkas + kartu Aktivitas Terbaru di dashboard.
   Hanya membaca data yang sudah ada (getUnifiedPencairanEntries dan revision_log); tidak mengubah data. */
(function () {
  'use strict';

  const esc = (s) => (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const entries = () => {
    try { return (typeof getUnifiedPencairanEntries === 'function' ? getUnifiedPencairanEntries() : []) || []; } catch (e) { return []; }
  };

  /* ======================= KALENDER ======================= */
  const COLOR = { proc: '#ea7a1a', done: '#0f9d58', kkp: '#2563eb' };
  const LABEL = { proc: 'Diproses', done: 'Dicairkan', kkp: 'KKP' };
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const today = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
  let view = null, sel = null, filter = 'all', bound = false;

  function parseDate(v) {
    const s = String(v || '').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
    if (m) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return null;
  }

  function statusOf(item) {
    if (item.status_berkas === 'dicairkan') return 'done';
    const raw = item.recordType === 'bbm' ? 'BBM' : String(item.metodePembayaran || item.draft?.fields?.metodePembayaran || 'LS').trim().toUpperCase();
    return raw === 'KKP' ? 'kkp' : 'proc';
  }

  function trips() {
    const out = [];
    entries().forEach(item => {
      if (!item) return;
      let a = parseDate(item.tglBerangkat), b = parseDate(item.tglKembali);
      if (!a && !b) return;
      a = a || b; b = b || a;
      if (b < a) { const t = a; a = b; b = t; }
      out.push({
        id: item.id, bbm: item.recordType === 'bbm', st: item.noST || '-', agenda: item.agenda || '',
        kota: item.kotaTujuan || item.provinsiTujuan || '', emp: item.empCount || (item.employees || []).length || 0,
        metode: item.recordType === 'bbm' ? 'BBM' : String(item.metodePembayaran || 'LS').toUpperCase(),
        a, b, s: statusOf(item)
      });
    });
    return out;
  }

  const inTrip = (t, d) => t.a <= d && d <= t.b;

  function renderKal() {
    const grid = document.getElementById('kalGrid');
    if (!grid) return;
    const all = trips().filter(t => filter === 'all' || t.s === filter);
    const y = view.getFullYear(), m = view.getMonth();
    document.getElementById('kalTitle').textContent = MONTHS[m] + ' ' + y;
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), prev = new Date(y, m, 0).getDate();
    const monthStart = iso(new Date(y, m, 1)), monthEnd = iso(new Date(y, m + 1, 0));
    const inMonth = trips().filter(t => t.a <= monthEnd && t.b >= monthStart);
    const put = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };
    put('kalStatTotal', inMonth.length);
    put('kalStatProc', inMonth.filter(t => t.s !== 'done').length);
    put('kalStatDone', inMonth.filter(t => t.s === 'done').length);
    const todayIso = iso(today());
    let h = '';
    for (let i = 0; i < 42; i++) {
      let d, out = false;
      if (i < first) { d = new Date(y, m - 1, prev - first + i + 1); out = true; }
      else if (i >= first + days) { d = new Date(y, m + 1, i - first - days + 1); out = true; }
      else d = new Date(y, m, i - first + 1);
      const k = iso(d), ts = all.filter(t => inTrip(t, k));
      const bar = ts.length ? '<span class="kal-bar' + (ts[0].a === k ? ' s' : '') + (ts[0].b === k ? ' e' : '') + '" style="--c:' + COLOR[ts[0].s] + '"></span>' : '';
      h += '<button type="button" class="kal-day' + (out ? ' out' : '') + (k === todayIso ? ' today' : '') + (k === sel ? ' sel' : '') + (d.getDay() === 0 ? ' sun' : '')
        + '" data-d="' + k + '"' + (out ? ' tabindex="-1" aria-hidden="true"' : '') + ' aria-label="' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + ts.length + ' berkas" title="' + esc(ts.map(t => t.st + ' (' + LABEL[t.s] + ')').join('; ')) + '">'
        + '<span class="kal-n">' + d.getDate() + '</span>'
        + (ts.length ? '<span class="kal-dots">' + ts.slice(0, 3).map(t => '<i style="--c:' + COLOR[t.s] + '"></i>').join('') + (ts.length > 3 ? '<span class="kal-more">+' + (ts.length - 3) + '</span>' : '') + '</span>' : '')
        + (ts.length ? '<span class="kal-chips">' + ts.slice(0, 2).map(t => '<em style="--c:' + COLOR[t.s] + '">' + esc(String(t.st).split('/')[0]) + '</em>').join('') + '</span>' : '')
        + bar + '</button>';
    }
    grid.innerHTML = h;
    renderList(all);
    renderUpcoming(all);
  }

  function renderList(all) {
    all = all || trips().filter(t => filter === 'all' || t.s === filter);
    const ts = all.filter(t => inTrip(t, sel));
    const d = new Date(sel + 'T00:00:00');
    document.getElementById('kalListTitle').textContent = DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    document.getElementById('kalListCount').textContent = ts.length + ' berkas';
    const list = document.getElementById('kalList');
    list.innerHTML = ts.length ? ts.map((t, i) =>
      '<button type="button" class="kal-item" data-id="' + esc(t.id) + '" style="--c:' + COLOR[t.s] + ';--i:' + i + '"><span class="kal-item-main"><b>' + esc(t.st) + '</b>'
      + '<small>' + esc(t.agenda) + '</small><small>' + esc([t.kota, t.emp ? t.emp + ' pegawai' : '', t.metode].filter(Boolean).join(' · ')) + '</small></span>'
      + '<span class="kal-tag">' + LABEL[t.s] + '</span></button>').join('')
      : '<div class="kal-empty">Tidak ada perjalanan dinas pada tanggal ini.</div>';
  }

  function dayDiff(a, b) { return Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 86400000); }

  function renderUpcoming(all) {
    const box = document.getElementById('kalUpcoming');
    if (!box) return;
    const t0 = iso(today());
    const list = all.filter(t => t.b >= t0 && t.s !== 'done').sort((x, y) => x.a.localeCompare(y.a)).slice(0, 5);
    document.getElementById('kalUpCount').textContent = list.length ? list.length + ' berkas' : '';
    box.innerHTML = list.length ? list.map((t, i) => {
      const ongoing = t.a <= t0;
      const total = dayDiff(t.b, t.a) + 1;
      const when = ongoing ? 'Berlangsung \u00b7 hari ke-' + (dayDiff(t0, t.a) + 1) + ' dari ' + total
        : (dayDiff(t.a, t0) === 1 ? 'Besok' : dayDiff(t.a, t0) + ' hari lagi');
      const pct = ongoing ? Math.round((dayDiff(t0, t.a) + 1) / total * 100) : 0;
      return '<button type="button" class="kal-up" data-id="' + esc(t.id) + '" data-d="' + t.a + '" style="--c:' + COLOR[t.s] + ';--i:' + i + '">'
        + '<span class="kal-up-when' + (ongoing ? ' live' : '') + '">' + esc(when) + '</span>'
        + '<b>' + esc(t.st) + '</b><small>' + esc(t.agenda) + '</small>'
        + '<small>' + esc([t.kota, t.a.slice(8) + '/' + t.a.slice(5, 7) + ' \u2013 ' + t.b.slice(8) + '/' + t.b.slice(5, 7)].filter(Boolean).join(' \u00b7 ')) + '</small>'
        + (ongoing ? '<i class="kal-up-bar"><u style="width:' + pct + '%"></u></i>' : '') + '</button>';
    }).join('') : '<div class="kal-empty">Tidak ada perjalanan yang akan datang atau sedang berlangsung.</div>';
  }
  function openInRiwayat(id) {
    if (typeof showTab !== 'function') return;
    showTab('riwayat');
    let n = 0;
    const t = setInterval(function () {
      const sid = (window.CSS && CSS.escape) ? CSS.escape(id) : id;
      const el = document.querySelector('#tab-riwayat.active [data-trip-id="' + sid + '"], #tab-riwayat.active [data-bbm-id="' + sid + '"]');
      if (el || ++n > 30) {
        clearInterval(t);
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('kal-flash'); setTimeout(() => el.classList.remove('kal-flash'), 2200); }
      }
    }, 100);
  }

  function bindKal() {
    if (bound) return;
    const grid = document.getElementById('kalGrid');
    if (!grid) return;
    bound = true;
    const go = (n) => {
      view = new Date(view.getFullYear(), view.getMonth() + n, 1); renderKal();
      const g = document.getElementById('kalGrid');
      g.classList.remove('kal-from-r', 'kal-from-l'); void g.offsetWidth; g.classList.add(n > 0 ? 'kal-from-r' : 'kal-from-l');
    };
    document.getElementById('kalPrev').onclick = () => go(-1);
    document.getElementById('kalNext').onclick = () => go(1);
    document.getElementById('kalToday').onclick = () => { view = new Date(today().getFullYear(), today().getMonth(), 1); sel = iso(today()); renderKal(); };
    grid.addEventListener('click', function (e) {
      const b = e.target.closest('.kal-day:not(.out)');
      if (!b) return;
      sel = b.dataset.d; renderKal();
      const nb = grid.querySelector('.kal-day.sel'); if (nb) nb.focus({ preventScroll: true });
    });
    document.getElementById('kalFilters').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-f]');
      if (!b) return;
      filter = b.dataset.f;
      this.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderKal();
    });
    document.getElementById('kalUpcoming').addEventListener('click', function (e) {
      const b = e.target.closest('.kal-up');
      if (!b) return;
      const d = new Date(b.dataset.d + 'T00:00:00');
      view = new Date(d.getFullYear(), d.getMonth(), 1); sel = b.dataset.d; renderKal();
      const g = document.getElementById('kalGrid'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });    document.getElementById('kalList').addEventListener('click', function (e) {
      const b = e.target.closest('.kal-item');
      if (b) openInRiwayat(b.dataset.id);
    });
  }

  window.initKalenderModule = function () {
    bindKal();
    if (!view) { const t = today(); view = new Date(t.getFullYear(), t.getMonth(), 1); sel = iso(t); }
    renderKal();
  };

  // Jaga-jaga: render kalender setiap kali tab-nya menjadi aktif, apa pun jalur pembukanya.
  function watchKalenderTab() {
    const pane = document.getElementById('tab-kalender');
    if (!pane || pane._kalWatch) return;
    pane._kalWatch = true;
    const check = function () { if (pane.classList.contains('active') && !document.querySelector('#kalGrid .kal-day')) window.initKalenderModule(); };
    new MutationObserver(check).observe(pane, { attributes: true, attributeFilter: ['class'] });
    check();
  }
  document.addEventListener('DOMContentLoaded', watchKalenderTab);
  document.addEventListener('perdinku:modules-ready', watchKalenderTab);
  if (document.readyState !== 'loading') watchKalenderTab();

  /* ================= AKTIVITAS TERBARU (DASHBOARD) ================= */
  const ACT_ICON = { buat: '+', revisi: '✎', cair: '✓', proses: '↺' };
  let actFilter = 'all';

  function relTime(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'baru saja';
    const m = Math.round(s / 60); if (m < 60) return m + ' menit lalu';
    const h = Math.round(m / 60); if (h < 24) return h + ' jam lalu';
    const d = Math.round(h / 24); return d === 1 ? 'kemarin' : d + ' hari lalu';
  }

  function collectActivity() {
    const out = [], seen = new Set();
    entries().forEach(item => {
      if (!item) return;
      const logs = Array.isArray(item.revision_log) ? item.revision_log : [];
      logs.forEach(r => {
        if (!r || !r.at) return;
        const t = new Date(r.at).getTime();
        if (!t || isNaN(t)) return;
        const key = (r.id || '') + '|' + item.id + '|' + r.at;
        const dupe = out.some(o => o.id === item.id && o.note === (r.note || '') && Math.abs(o.t - t) < 600000);
        if (dupe) return;
        if (seen.has(key)) return;
        seen.add(key);
        let k = 'revisi', verb = r.note || 'merevisi berkas';
        if (r.action === 'buat_baru') { k = 'buat'; verb = (item.recordType === 'bbm' ? 'membuat berkas BBM' : 'membuat berkas perjalanan dinas'); }
        else if (r.action === 'status') {
          const cair = /dicairkan|selesai/i.test(String(r.note || '').split('→').pop() || '');
          k = cair ? 'cair' : 'proses';
          verb = cair ? 'mencairkan berkas' : 'mengembalikan berkas ke status diproses';
        }
        out.push({ note: r.note || '', k: k, t: t, who: r.actorName || r.actorEmail || 'Pengguna', role: r.actorRoleLabel || '', verb: verb, st: item.noST || '-', id: item.id });
      });
    });
    return out.sort((a, b) => b.t - a.t);
  }

  function ensureCard() {
    let card = document.getElementById('dashActivityCard');
    if (card) return card;
    const host = document.getElementById('tab-dashboard');
    if (!host || !host.querySelector('.dashboard-recent-card')) return null;
    card = document.createElement('section');
    card.id = 'dashActivityCard';
    card.className = 'card dash-activity-card no-print';
    card.innerHTML = '<div class="act-head"><h3 class="act-title"><span class="act-live" aria-hidden="true"></span>Aktivitas Terbaru</h3>'
      + '<div class="act-chips" id="actChips" role="group" aria-label="Filter aktivitas">'
      + '<button type="button" data-f="all" aria-pressed="true">Semua</button><button type="button" data-f="buat" aria-pressed="false">Dibuat</button>'
      + '<button type="button" data-f="revisi" aria-pressed="false">Revisi</button><button type="button" data-f="cair" aria-pressed="false">Dicairkan</button></div></div>'
      + '<div class="act-layout"><div class="act-main">'
      + '<ul class="act-feed" id="actFeed" aria-live="polite"></ul></div>'
      + '<aside class="act-side" aria-label="Ringkasan aktivitas">'
      + '<div class="act-stat" style="--c:#2563eb"><b id="actStatToday">0</b><span>Aktivitas hari ini</span></div>'
      + '<div class="act-stat" style="--c:#ea7a1a"><b id="actStatRev">0</b><span>Revisi 7 hari terakhir</span></div>'
      + '<div class="act-stat" style="--c:#0f9d58"><b id="actStatCair">0</b><span>Dicairkan 7 hari terakhir</span></div>'
      + '</aside></div>';
    host.appendChild(card);   // paling bawah dashboard
    card.querySelector('#actChips').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-f]');
      if (!b) return;
      actFilter = b.dataset.f;
      this.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderActivity(true);
    });
    card.querySelector('#actFeed').addEventListener('click', function (e) {
      const li = e.target.closest('.act-item[data-id]');
      if (li && typeof openInRiwayat === 'function') openInRiwayat(li.dataset.id);
    });
    return card;
  }

  let lastSig = '';
  function renderActivity(force) {
    const card = ensureCard();
    if (!card) return;
    const all = collectActivity();
    const list = all.filter(a => actFilter === 'all' || a.k === actFilter).slice(0, 5);
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const wk = Date.now() - 7 * 86400000;
    const setN = (id, n) => { const el = card.querySelector('#' + id); if (el) el.textContent = n; };
    setN('actStatToday', all.filter(a => a.t >= d0.getTime()).length);
    setN('actStatRev', all.filter(a => a.k === 'revisi' && a.t >= wk).length);
    setN('actStatCair', all.filter(a => a.k === 'cair' && a.t >= wk).length);
    const sig = actFilter + '|' + list.map(a => a.id + a.t + a.k).join(',');
    const feed = card.querySelector('#actFeed');
    if (!force && sig === lastSig) { feed.querySelectorAll('.act-time').forEach((el, i) => { if (list[i]) el.firstChild.textContent = relTime(list[i].t); }); return; }
    lastSig = sig;
    feed.innerHTML = list.length ? list.map((a, i) =>
      '<li class="act-item" data-k="' + a.k + '" data-id="' + esc(a.id) + '" style="--i:' + i + '" tabindex="0"><span class="act-ico" aria-hidden="true">' + ACT_ICON[a.k] + '</span><div class="act-body">'
      + '<div class="act-line"><b>' + esc(a.who) + '</b> ' + esc(a.verb) + ' <span class="act-st">' + esc(a.st) + '</span></div>'
      + '<div class="act-time"><span>' + relTime(a.t) + '</span>' + (Date.now() - a.t < 600000 ? ' <em class="act-new">BARU</em>' : '') + '</div></div></li>').join('')
      : '<li class="act-empty">Belum ada aktivitas untuk ditampilkan.</li>';
  }

  function initActivity() {
    renderActivity(true);
    const recent = document.getElementById('dashboardRecentList');
    if (recent && !recent._actWatch) {
      recent._actWatch = true;
      new MutationObserver(function () { renderActivity(false); }).observe(recent, { childList: true });
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('act-item')) e.target.click();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initActivity); else initActivity();
  document.addEventListener('perdinku:modules-ready', initActivity);
  setInterval(function () { renderActivity(false); }, 60000);
})();
