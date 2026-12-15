// =====================================================================
// GERAK DINAMIS: angka berhitung, kartu masuk bertahap, skeleton saat sinkron pertama
// Tidak mengubah logika hitung; hanya menganimasikan tampilan yang sudah ada.
// =====================================================================
(function () {
  'use strict';

  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmtNum = n => Math.round(n).toLocaleString('id-ID');

  // -------------------------------------------------------------------
  // Angka berhitung: mengamati elemen yang diisi kode lain, lalu menggerakkan angkanya
  // -------------------------------------------------------------------
  function tween(from, to, dur, onFrame, onDone) {
    const t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      onFrame(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else onDone();
    })(t0);
  }

  // Elemen teks biasa, mis. "Rp 9.825.361" atau "3 Berkas": hanya bagian angka pertama yang bergerak
  function watchText(el) {
    if (!el || el._numWatch) return;
    el._numWatch = true;
    el._last = 0;
    new MutationObserver(() => {
      if (el._busy) return;
      const text = el.textContent;
      const m = text.match(/\d[\d.]*/);
      if (!m) return;
      const to = parseInt(m[0].replace(/\./g, ''), 10);
      const from = el._last || 0;
      el._last = to;
      if (from === to || reduceMotion() || !el.offsetParent) return;
      el._busy = true;
      tween(from, to, 800, v => { el.textContent = text.replace(m[0], fmtNum(v)); },
        () => { el.textContent = text; setTimeout(() => { el._busy = false; }, 0); });
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  // Angka hero dashboard: Rp + angka utama + sisa dua-nada (.xxx)
  function twoTone(n) {
    const f = Math.max(0, Math.round(n)).toLocaleString('id-ID');
    const i = f.lastIndexOf('.');
    return i > 0
      ? `<span class="amt-prefix">Rp</span><strong>${f.slice(0, i)}</strong><span class="amt-tail">${f.slice(i)}</span>`
      : `<span class="amt-prefix">Rp</span><strong>${f}</strong>`;
  }
  function watchHero(el) {
    if (!el || el._numWatch) return;
    el._numWatch = true;
    el._last = 0;
    new MutationObserver(() => {
      if (el._busy) return;
      const html = el.innerHTML;
      const to = parseInt((el.textContent.replace(/^\s*Rp/, '').match(/[\d.]+/) || ['0'])[0].replace(/\./g, ''), 10) || 0;
      const from = el._last || 0;
      el._last = to;
      if (from === to || reduceMotion() || !el.offsetParent) return;
      el._busy = true;
      tween(from, to, 1000, v => { el.innerHTML = twoTone(v); },
        () => { el.innerHTML = html; setTimeout(() => { el._busy = false; }, 0); });
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  function watchAll() {
    watchHero(document.getElementById('dashHeroTotalDicairkan'));
    ['dashHoldValLS', 'dashHoldValKKP', 'dashHoldValBBM', 'dashHoldValProc',
      'dashDonutTotal', 'kpiNominalDicairkan', 'simResGrandTotal'
    ].forEach(id => watchText(document.getElementById(id)));
  }

  // -------------------------------------------------------------------
  // Kartu masuk bertahap saat membuka halaman
  // -------------------------------------------------------------------
  const REVEAL_SELECTOR = '.card, .kpi-card, .action-card, .history-card, .dash-hero-card, .dash-obsidian-card, .dash-feat-card, .dash-holdings-card, .dash-insight-card, .dash-donut-card, .dashboard-progress-card, .dashboard-recent-card';

  function reveal(pane) {
    if (!pane || reduceMotion()) return;
    const items = [...pane.querySelectorAll(REVEAL_SELECTOR)]
      .filter(n => n.offsetParent && n.getBoundingClientRect().top < innerHeight * 1.2)
      .slice(0, 14);
    items.forEach((n, i) => {
      n.style.setProperty('--rv-i', i);
      n.classList.remove('rv-in');
      void n.offsetWidth;
      n.classList.add('rv-in');
    });
    setTimeout(() => items.forEach(n => n.classList.remove('rv-in')), 1200);
  }

  function wrapShowTab() {
    const orig = window.showTab;
    if (typeof orig !== 'function' || orig._wrapped) return;
    const wrapped = function (name) {
      const before = document.querySelector('.tab-content.active')?.id;
      const result = orig.apply(this, arguments);
      // Perpindahan halaman memakai jeda pemuat, jadi tunggu sampai panel tujuan benar-benar aktif
      let tries = 0;
      (function waitActive() {
        const pane = document.querySelector('.tab-content.active');
        if (pane && pane.id !== before) { setTimeout(() => reveal(pane), 60); return; }
        if (++tries < 25) setTimeout(waitActive, 60);
      })();
      return result;
    };
    wrapped._wrapped = true;
    window.showTab = wrapped;
  }

  // -------------------------------------------------------------------
  // Skeleton selama sinkron cloud pertama
  // -------------------------------------------------------------------
  function wrapFirstSync() {
    const orig = window.syncTripsFromCloud;
    if (typeof orig !== 'function' || orig._wrapped) return;
    let done = false;
    const wrapped = async function () {
      const first = !done;
      let safety = null;
      if (first) {
        document.body.classList.add('is-first-sync');
        safety = setTimeout(() => document.body.classList.remove('is-first-sync'), 8000);
      }
      try {
        return await orig.apply(this, arguments);
      } finally {
        if (first) {
          done = true;
          clearTimeout(safety);
          document.body.classList.remove('is-first-sync');
        }
      }
    };
    wrapped._wrapped = true;
    window.syncTripsFromCloud = wrapped;
  }

  function init() {
    watchAll();
    wrapShowTab();
    wrapFirstSync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  document.addEventListener('perdinku:modules-ready', init);
  window.PerdinKuMotion = { reveal, watchText };
})();
