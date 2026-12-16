/* Kalender buatan sendiri untuk semua <input type="date"> (tampilan saja).
   Input asli tetap menyimpan nilainya. Matikan: hapus <script> "99-tanggal" di index.html. */
(function () {
  let pop = null, latar = null, aktif = null, lihat = null;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const cocok = el => el && el.tagName === 'INPUT' && el.type === 'date' && !el.disabled && !el.readOnly;
  const hp = () => window.matchMedia('(max-width: 720px)').matches;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function tutup(fokus) {
    if (!pop) return;
    pop.remove(); latar?.remove();
    const el = aktif;
    el?.classList.remove('dd-terbuka');
    pop = latar = aktif = null;
    if (fokus) el?.focus({ preventScroll: true });
  }

  function isi(nilai) {
    const el = aktif, berubah = el.value !== nilai;
    el.value = nilai;
    tutup(true);
    if (berubah) ['input', 'change'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
  }

  const boleh = v => !(aktif.min && v < aktif.min) && !(aktif.max && v > aktif.max);

  function gambar() {
    const th = lihat.getFullYear(), bl = lihat.getMonth();
    const mulai = new Date(th, bl, 1 - new Date(th, bl, 1).getDay());
    const hariIni = iso(new Date());
    let sel = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(h => `<span>${h}</span>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate() + i), v = iso(d);
      const kelas = [d.getMonth() !== bl && 'luar', d.getDay() === 0 && 'minggu', v === hariIni && 'kini', v === aktif.value && 'on'].filter(Boolean).join(' ');
      sel += `<button type="button" data-v="${v}" class="${kelas}"${boleh(v) ? '' : ' disabled'}>${d.getDate()}</button>`;
    }
    pop.innerHTML = `<div class="tg-kepala">
        <button type="button" data-g="-12" aria-label="Tahun sebelumnya">«</button><button type="button" data-g="-1" aria-label="Bulan sebelumnya">‹</button>
        <strong>${BULAN[bl]} ${th}</strong>
        <button type="button" data-g="1" aria-label="Bulan berikutnya">›</button><button type="button" data-g="12" aria-label="Tahun berikutnya">»</button>
      </div><div class="tg-kisi">${sel}</div>
      <div class="tg-kaki"><button type="button" data-hapus>Hapus</button><button type="button" data-kini${boleh(hariIni) ? '' : ' disabled'}>Hari ini</button></div>`;
  }

  function tata() {
    if (hp()) return;
    const r = aktif.getBoundingClientRect(), t = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
    const atas = r.bottom + 6 + t > window.innerHeight - 8 ? r.top - t - 6 : r.bottom + 6;
    pop.style.top = Math.max(8, atas) + 'px';
  }

  function buka(el) {
    tutup();
    aktif = el;
    el.classList.add('dd-terbuka');
    lihat = el.value ? new Date(el.value + 'T00:00:00') : new Date();
    lihat.setDate(1);
    pop = document.createElement('div');
    pop.className = 'dd-pop tg-pop' + (hp() ? ' dd-sheet' : '');
    pop.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      e.stopPropagation();
      if (b.dataset.g) { lihat.setMonth(lihat.getMonth() + +b.dataset.g); gambar(); }
      else if (b.dataset.v) isi(b.dataset.v);
      else if (b.hasAttribute('data-kini')) isi(iso(new Date()));
      else if (b.hasAttribute('data-hapus')) isi('');
    });
    pop.addEventListener('mousedown', e => e.preventDefault());
    if (hp()) {
      latar = document.createElement('div');
      latar.className = 'dd-latar';
      latar.onclick = e => { e.preventDefault(); tutup(); };
      document.body.appendChild(latar);
    }
    gambar();
    document.body.appendChild(pop);
    tata();
  }

  document.addEventListener('mousedown', e => {
    if (cocok(e.target)) { e.preventDefault(); e.target === aktif ? tutup() : buka(e.target); return; }
    if (pop && !pop.contains(e.target) && e.target !== latar) tutup();
  }, true);
  document.addEventListener('click', e => { if (cocok(e.target)) e.preventDefault(); }, true);

  let mulai = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; mulai = { x: t.clientX, y: t.clientY }; }, { capture: true, passive: true });
  document.addEventListener('touchend', e => {
    if (!cocok(e.target) || !mulai) return;
    const t = e.changedTouches[0];
    if (Math.abs(t.clientX - mulai.x) > 8 || Math.abs(t.clientY - mulai.y) > 8) return;
    e.preventDefault();
    buka(e.target);
  }, { capture: true, passive: false });

  document.addEventListener('keydown', e => {
    if (pop && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(true); return; }
    if (pop && e.key === 'Tab') { tutup(); return; }
    if (cocok(e.target) && (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); buka(e.target); }
  }, true);

  window.addEventListener('scroll', () => { if (pop && !hp()) tutup(); }, true);
  window.addEventListener('resize', () => { if (pop && !hp()) tutup(); });
})();
