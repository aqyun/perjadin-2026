/* Kartu "Dokumen per pegawai" di halaman Input Perjalanan.
   Satu kartu per pegawai terpilih, berisi tombol SPPD / Kuitansi / Rincian / DPR.
   Hanya lapisan tampilan: tombol membuka halaman dokumen lama dan memilih pegawainya.
   Matikan: hapus <script> dan <link> "dokumen-per-pegawai" di index.html. */
(function () {
  const DOCS = [
    ['kuitansi-perorangan', 'kuitansiPeroranganPegawai', 'Kuitansi', 'Bukti pembayaran', 'receipt'],
    ['rincian', 'rincianPegawai', 'Rincian', 'Rincian biaya', 'list'],
    ['dpr', 'dprPegawai', 'DPR', 'Pengeluaran riil', 'wallet'],
    ['sppd-perorangan', 'sppdPegawai', 'SPPD', 'Surat perjalanan dinas', 'file']
  ];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const initials = n => String(n).replace(/,.*/, '').split(/\s+/).slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('');

  function render() {
    const host = document.getElementById('empDocCards');
    if (!host || typeof selectedEmpIds === 'undefined') return;
    const emps = [...selectedEmpIds].map(id => employees.find(e => e.id === id)).filter(Boolean);
    if (!emps.length) {
      host.innerHTML = '<div class="edc-empty">Pilih pegawai di langkah <b>Pegawai yang Ditugaskan</b>, lalu dokumen tiap pegawai muncul di sini.</div>';
      return;
    }
    host.innerHTML = emps.map(e => `
      <div class="edc-card">
        <div class="edc-who"><span class="edc-av">${esc(initials(e.nama))}</span>
          <div><strong>${esc(e.nama.replace(/,.*/, ''))}</strong><small>${esc(e.jabatan || '')}</small></div></div>
        <div class="edc-btns">${DOCS.map(d => `<button type="button" data-tab="${d[0]}" data-sel="${d[1]}" data-emp="${e.id}"><span class="edc-ico"><svg class="ico"><use href="#i-${d[4]}"></use></svg></span><span class="edc-lbl"><strong>${d[2]}</strong><small>${esc(d[3])}</small></span></button>`).join('')}</div>
      </div>`).join('');
  }

  function open(tab, selId, empId) {
    showTab(tab);
    let n = 0;
    const t = setInterval(() => {
      n++;
      const sel = document.getElementById(selId);
      const active = document.getElementById('tab-' + tab)?.classList.contains('active');
      if (active && sel && [...sel.options].some(o => o.value === String(empId))) {
        clearInterval(t);
        sel.value = String(empId);
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (n > 40) clearInterval(t);
    }, 150);
  }

  function init() {
    const body = document.querySelector('#tab-input .action-panel');
    if (!body || document.getElementById('empDocCards')) return;
    const host = document.createElement('div');
    host.id = 'empDocCards';
    host.className = 'edc-list';
    const ttl = document.createElement('p');
    ttl.className = 'edc-title';
    ttl.textContent = 'Dokumen per pegawai';
    body.before(ttl, host);
    host.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-tab]');
      if (b) open(b.dataset.tab, b.dataset.sel, b.dataset.emp);
    });
    const box = document.getElementById('selectedBox');
    if (box) new MutationObserver(render).observe(box, { childList: true, subtree: true });
    render();
  }

  document.addEventListener('perdinku:modules-ready', init);
  if (document.readyState !== 'loading') setTimeout(init, 0);
})();
