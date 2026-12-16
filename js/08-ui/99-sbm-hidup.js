/* Gerak untuk Kamus SBM & Simulasi Biaya: angka berhitung, penggeser hari, donat komposisi.
   Hanya tampilan; perhitungan tetap dari kode asli. */
(function () {
  const tenang = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const POLA = /Rp\s?([\d.]+)/;
  const fmt = n => Math.round(n).toLocaleString('id-ID');

  function hitungNaik(el) {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && POLA.test(n.nodeValue));
    if (!node) return;
    const teks = node.nodeValue;
    if (node._tulisan === teks) return; // perubahan dari animasi sendiri
    const akhir = +teks.match(POLA)[1].replace(/\./g, '');
    const awal = el._angka || 0;
    el._angka = akhir;
    if (tenang || awal === akhir || !el.offsetParent) return;
    cancelAnimationFrame(el._raf);
    let t0;
    const tulis = s => { node._tulisan = s; node.nodeValue = s; };
    const langkah = t => {
      t0 = t0 || t;
      const p = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - p, 3);
      tulis(p < 1 ? teks.replace(POLA, 'Rp ' + fmt(awal + (akhir - awal) * e)) : teks);
      if (p < 1) el._raf = requestAnimationFrame(langkah);
    };
    el._raf = requestAnimationFrame(langkah);
    // Cadangan bila frame tidak berjalan (tab di latar): pastikan angka akhir tetap benar.
    clearTimeout(el._cadangan);
    el._cadangan = setTimeout(() => { cancelAnimationFrame(el._raf); tulis(teks); }, 1000);
  }

  function pantau(root, selektor, setelah) {
    let antre = false;
    new MutationObserver(muts => {
      muts.forEach(m => {
        const el = (m.target.nodeType === 3 ? m.target.parentElement : m.target);
        if (!el) return;
        const t = el.closest(selektor);
        if (t) hitungNaik(t);
        m.addedNodes.forEach(n => n.nodeType === 1 && n.querySelectorAll(selektor).forEach(hitungNaik));
      });
      if (setelah && !antre) { antre = true; setTimeout(() => { antre = false; setelah(); }, 60); }
    }).observe(root, { subtree: true, childList: true, characterData: true, attributes: !!setelah, attributeFilter: setelah ? ['style'] : undefined });
  }

  function penggeser() {
    const hari = document.getElementById('simHari');
    if (!hari || hari.dataset.hd) return;
    hari.dataset.hd = '1';
    const s = document.createElement('input');
    s.type = 'range'; s.min = 1; s.max = 30; s.className = 'hd-slider';
    s.setAttribute('aria-label', 'Geser lama tugas');
    hari.closest('.sim-control-box').appendChild(s);
    const cat = () => { s.value = hari.value || 1; s.style.setProperty('--isi', ((s.value - 1) / 29 * 100) + '%'); };
    s.addEventListener('input', () => { hari.value = s.value; onSimHariChange(); cat(); });
    s.cat = cat; cat();
  }

  function donat() {
    const wrap = document.querySelector('#tab-simulasi .sim-comp-wrap');
    if (!wrap) return;
    document.querySelector('#tab-simulasi .hd-slider')?.cat?.();
    let d = wrap.querySelector('.hd-donat');
    if (!d) { d = document.createElement('div'); d.className = 'hd-donat'; d.innerHTML = '<span></span>'; wrap.prepend(d); }
    let dari = 0, besar = 0, nama = '';
    const LABEL = { simSegUh: 'Uang harian', simSegHotel: 'Hotel', simSegTrans: 'Transport', simSegLain: 'Lainnya' };
    const irisan = [];
    Object.keys(LABEL).forEach(id => {
      const el = document.getElementById(id), p = parseFloat(el?.style.width) || 0;
      if (!p) return;
      const cs = getComputedStyle(el);
      const warna = cs.backgroundImage !== 'none' ? (cs.backgroundImage.match(/rgba?\([^)]+\)/) || ['#F4C842'])[0] : cs.backgroundColor;
      irisan.push(`${warna} ${dari}% ${dari + p}%`);
      dari += p;
      if (p > besar) { besar = p; nama = LABEL[id]; }
    });
    const bg = irisan.length ? `conic-gradient(${irisan.join(',')}, rgba(255,255,255,.14) ${dari}% 100%)` : 'conic-gradient(rgba(255,255,255,.14) 0 100%)';
    if (d.dataset.bg === bg) return;
    d.dataset.bg = bg;
    d.style.background = bg;
    d.firstChild.innerHTML = besar ? `<b>${Math.round(besar)}%</b>${nama}` : 'Belum ada<br>biaya';
    const total = document.getElementById('simResGrandTotal');
    total.classList.remove('hd-denyut'); void total.offsetWidth; total.classList.add('hd-denyut');
  }

  function init() {
    const sbm = document.getElementById('tab-sbm'), sim = document.getElementById('tab-simulasi');
    if (sbm && !sbm.dataset.hd) { sbm.dataset.hd = '1'; pantau(sbm, '.sbm-card-val'); }
    if (sim && !sim.dataset.hd && sim.querySelector('#simHari')) {
      sim.dataset.hd = '1';
      penggeser();
      pantau(sim, '#simResGrandTotal, #simResSbmCap, #simResHotelCap', donat);
      donat();
    }
  }

  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
