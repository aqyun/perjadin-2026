/* Dropdown buatan sendiri untuk semua <select> (tampilan saja).
   <select> asli tetap dipakai untuk nilai & event; hanya daftar pilihannya yang diganti.
   Matikan: hapus <script> "99-dropdown" di index.html. */
(function () {
  let pop = null, latar = null, aktif = null;
  const cocok = el => el && el.tagName === 'SELECT' && !el.multiple && el.size <= 1 && !el.disabled;
  const hp = () => window.matchMedia('(max-width: 720px)').matches;

  function tutup(fokus) {
    if (!pop) return;
    pop.remove(); latar?.remove();
    if (fokus) aktif?.focus({ preventScroll: true });
    aktif?.classList.remove('dd-terbuka');
    pop = latar = aktif = null;
  }

  function judul(sel) {
    const l = sel.id && document.querySelector(`label[for="${sel.id}"]`);
    return (l?.textContent || sel.getAttribute('aria-label') || sel.title || 'Pilih').replace('*', '').trim();
  }

  function buka(sel) {
    tutup();
    aktif = sel;
    sel.classList.add('dd-terbuka');
    pop = document.createElement('div');
    pop.className = 'dd-pop' + (hp() ? ' dd-sheet' : '');
    pop.innerHTML = '<div class="dd-judul"></div><input type="text" class="dd-cari" placeholder="Cari..." autocomplete="off"><div class="dd-list" role="listbox"></div>';
    pop.querySelector('.dd-judul').textContent = judul(sel);
    const list = pop.querySelector('.dd-list');
    let grup = null;
    [...sel.options].forEach((o, i) => {
      if (o.hidden) return;
      const g = o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : null;
      if (g && g !== grup) { const h = document.createElement('div'); h.className = 'dd-grup'; h.textContent = g; list.appendChild(h); }
      grup = g;
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'option');
      b.textContent = o.textContent;
      b.disabled = o.disabled;
      if (i === sel.selectedIndex) { b.className = 'on'; b.setAttribute('aria-selected', 'true'); }
      b.onclick = () => {
        const berubah = sel.selectedIndex !== i;
        sel.value = o.value;
        if (sel.selectedIndex !== i) sel.selectedIndex = i;
        tutup(true);
        if (berubah) ['input', 'change'].forEach(t => sel.dispatchEvent(new Event(t, { bubbles: true })));
      };
      list.appendChild(b);
    });
    const cari = pop.querySelector('.dd-cari');
    if (sel.options.length > 10) {
      cari.oninput = () => {
        const q = cari.value.toLowerCase();
        list.querySelectorAll('button').forEach(b => b.hidden = !b.textContent.toLowerCase().includes(q));
        list.querySelectorAll('.dd-grup').forEach(h => h.hidden = !!q);
      };
    } else cari.remove();

    if (hp()) {
      latar = document.createElement('div');
      latar.className = 'dd-latar';
      latar.onclick = e => { e.preventDefault(); tutup(); };
      document.body.appendChild(latar);
    }
    document.body.appendChild(pop);
    if (!hp()) {
      const r = sel.getBoundingClientRect();
      const lebar = Math.min(Math.max(r.width, 220), window.innerWidth - 16);
      const bawah = window.innerHeight - r.bottom - 12, atas = r.top - 12;
      const keAtas = bawah < 260 && atas > bawah;
      pop.style.width = lebar + 'px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - lebar - 8)) + 'px';
      pop.style.maxHeight = Math.min(340, keAtas ? atas : bawah) + 'px';
      if (keAtas) pop.style.bottom = (window.innerHeight - r.top + 6) + 'px';
      else pop.style.top = (r.bottom + 6) + 'px';
    }
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    if (!hp()) (pop.querySelector('.dd-cari') || list.querySelector('.on') || list.querySelector('button'))?.focus({ preventScroll: true });
  }

  document.addEventListener('mousedown', e => {
    if (cocok(e.target)) { e.preventDefault(); e.target === aktif ? tutup() : buka(e.target); return; }
    if (pop && !pop.contains(e.target) && e.target !== latar) tutup();
  }, true);

  // Layar sentuh: cegah pemilih bawaan, tapi tetap bisa digeser.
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
    if (pop && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const b = [...pop.querySelectorAll('.dd-list button:not([hidden]):not(:disabled)')];
      const i = b.indexOf(document.activeElement);
      b[Math.max(0, Math.min(b.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
      e.preventDefault(); return;
    }
    if (pop && e.key === 'Tab') { tutup(); return; }
    if (!pop && cocok(e.target) && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); buka(e.target); }
  }, true);

  window.addEventListener('scroll', e => { if (pop && !hp() && !pop.contains(e.target)) tutup(); }, true);
  window.addEventListener('resize', () => { if (pop && !hp()) tutup(); });
})();

/* Kode MAK: data lama dengan kode di luar daftar tetap dipertahankan, ditambahkan sebagai pilihan */
(function () {
  const asli = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  function jaga() {
    const s = document.getElementById('mak');
    if (!s || s.tagName !== 'SELECT' || s.dataset.jaga) return;
    s.dataset.jaga = '1';
    Object.defineProperty(s, 'value', {
      configurable: true,
      get() { return asli.get.call(this); },
      set(v) {
        v = String(v == null ? '' : v).trim();
        if (v && ![...this.options].some(o => o.value === v)) this.add(new Option(v, v));
        asli.set.call(this, v);
      }
    });
  }
  document.addEventListener('perdinku:modules-ready', jaga);
  if (document.readyState !== 'loading') setTimeout(jaga, 0);
})();
