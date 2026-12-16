/* Gerak Dashboard & Riwayat: muncul saat digulir, kartu miring, angka berhitung, riak tombol. Tampilan saja. */
(function () {
  const tenang = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (tenang || !('IntersectionObserver' in window)) return;
  const $ = id => document.getElementById(id);

  function hitung(el) {
    const teks = el.textContent, m = teks.match(/\d[\d.]*/);
    if (!m || el._jalan) return;
    const akhir = +m[0].replace(/\./g, '');
    if (!akhir) return;
    el._jalan = true;
    let t0, tulisan = teks;
    const tulis = s => { // berhenti bila kode lain sudah mengganti isinya
      if (el.textContent !== tulisan) return false;
      el.textContent = tulisan = s;
      return true;
    };
    const selesai = () => { tulis(teks); el._jalan = false; };
    const langkah = t => {
      t0 = t0 || t;
      const p = Math.min(1, (t - t0) / 800);
      if (p < 1 && tulis(teks.replace(m[0], Math.round(akhir * (1 - Math.pow(1 - p, 3))).toLocaleString('id-ID')))) requestAnimationFrame(langkah);
      else selesai();
    };
    requestAnimationFrame(langkah);
    setTimeout(selesai, 1200); // cadangan bila frame tidak berjalan
  }

  let urut = 0, jeda;
  const lihat = new IntersectionObserver(isi => isi.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    lihat.unobserve(el);
    el.style.setProperty('--urut', urut++ % 4);
    clearTimeout(jeda);
    jeda = setTimeout(() => { urut = 0; }, 150);
    el.classList.add('dr-muncul');
    el.addEventListener('animationend', ev => { if (ev.target === el) el.classList.remove('dr-muncul'); });
    el.querySelectorAll('.cost-text, .kpi-number').forEach(hitung);
  }), { threshold: .08 });

  const SASARAN = '#historyListContainer > .history-card, #tab-dashboard .kpi-card, #tab-dashboard .dashboard-recent-table-wrap tbody tr';
  const pasang = () => document.querySelectorAll(SASARAN).forEach(el => { if (!el._dr) { el._dr = true; lihat.observe(el); } });

  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const k = e.target.closest?.('#tab-dashboard .kpi-card, #tab-dashboard .dash-obsidian-card, #tab-dashboard .dash-holdings-card');
    if (!k) return;
    const r = k.getBoundingClientRect();
    k.style.setProperty('--ry', (((e.clientX - r.left) / r.width - .5) * 9).toFixed(2) + 'deg');
    k.style.setProperty('--rx', ((.5 - (e.clientY - r.top) / r.height) * 9).toFixed(2) + 'deg');
  }, { passive: true });

  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('#tab-dashboard button, #tab-riwayat button');
    if (!b) return;
    if (getComputedStyle(b).position === 'static') b.classList.add('dr-riak-wadah'); else b.style.overflow = 'hidden';
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    const i = document.createElement('i');
    i.className = 'dr-riak';
    i.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(i);
    setTimeout(() => i.remove(), 600);
  }, { passive: true });

  function init() {
    ['tab-dashboard', 'tab-riwayat'].forEach(id => {
      const t = $(id);
      if (!t || t._drPantau) return;
      t._drPantau = true;
      new MutationObserver(pasang).observe(t, { childList: true, subtree: true });
    });
    pasang();
  }
  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
