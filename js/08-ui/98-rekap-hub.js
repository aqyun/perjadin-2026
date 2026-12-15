/* Halaman "Rekap & Laporan": satu pintu ke lima rekap + unduh ZIP. Lapisan tampilan saja. */
(function () {
  const ITEMS = [
    ['lembar-kendali', 'clipboard', 'Lembar Kendali', 'Checklist kelengkapan berkas perjalanan'],
    ['rekap-kuitansi', 'receipt', 'Rekap Kuitansi', 'Gabungan semua kuitansi dalam satu perjalanan'],
    ['nominatif', 'file-lines', 'Daftar Nominatif', 'Daftar peserta beserta rincian biayanya'],
    ['rekap-rincian', 'chart', 'Rekap Rincian', 'Rincian biaya seluruh peserta'],
    ['rekap-spt', 'files', 'Rekap Surat Tugas', 'Daftar surat tugas dan SPD'],
    ['zip', 'package', 'Unduh Paket ZIP', 'Semua dokumen PDF (kuitansi, rincian, rekap) dalam satu berkas']
  ];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const val = id => (document.getElementById(id)?.value || '').trim();
  const fmt = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  function summary() {
    const box = document.getElementById('rhSummary');
    if (!box) return;
    const n = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? selectedEmpIds.size : 0;
    const prov = document.getElementById('provinsiTujuan');
    const provTxt = prov && prov.selectedIndex > 0 ? prov.options[prov.selectedIndex].text : '';
    const tujuan = [val('kotaTujuan'), provTxt].filter(Boolean).join(', ');
    const noST = val('noST') || (val('noSTNum') ? val('noSTNum') + (val('noSTSuffix') !== '__custom__' ? val('noSTSuffix') : '') : '');
    const ready = !!(noST && val('tglBerangkat') && val('tglKembali') && tujuan && n);
    document.querySelectorAll('#tab-rekap .rh-card').forEach(c => c.classList.toggle('rh-locked', !ready));
    if (!noST && !tujuan && !n) {
      box.innerHTML = '<div class="rh-sum-empty"><strong>Belum ada perjalanan yang diisi</strong><span>Isi dulu data perjalanan dan pegawainya, lalu rekap bisa dibuka.</span></div><button type="button" class="rh-sum-btn" onclick="showTab(\x27input\x27)">Isi perjalanan →</button>';
      return;
    }
    const tgl = val('tglBerangkat') ? fmt(val('tglBerangkat')) + (val('tglKembali') && val('tglKembali') !== val('tglBerangkat') ? ' – ' + fmt(val('tglKembali')) : '') : '';
    const cell = (k, v) => `<div class="rh-sum-cell"><small>${k}</small><strong>${esc(v) || '-'}</strong></div>`;
    box.innerHTML = cell('Surat Tugas', noST) + cell('Tanggal', tgl) + cell('Tujuan', tujuan) + cell('Pegawai', n ? n + ' orang' : '') +
      (ready ? '' : '<div class="rh-sum-warn">Data belum lengkap. Lengkapi dulu di halaman Input agar rekap bisa dibuka.</div>') +
      '<button type="button" class="rh-sum-btn" onclick="showTab(\x27input\x27)">' + (ready ? 'Ubah data' : 'Lengkapi data') + '</button>';
  }

  function init() {
    const el = document.getElementById('tab-rekap');
    if (!el || el.dataset.ready) return;
    el.dataset.ready = '1';
    el.innerHTML = '<div class="rh-head"><h2>Berkas Rekap</h2><p>Pilih rekap yang ingin dibuka. Data diambil dari perjalanan yang sedang diisi di halaman Input.</p></div>' +
      '<div class="rh-sum" id="rhSummary"></div>' +
      '<div class="rh-grid">' + ITEMS.map(i =>
        `<button type="button" class="rh-card${i[0] === 'zip' ? ' rh-zip' : ''}" data-t="${i[0]}"><span class="rh-ico"><svg class="ico"><use href="#i-${i[1]}"></use></svg></span>` +
        `<span class="rh-txt"><strong>${i[2]}</strong><small>${i[3]}</small></span><span class="rh-go">→</span></button>`).join('') + '</div>';
    new MutationObserver(() => { if (el.classList.contains('active')) summary(); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    summary();
    el.addEventListener('click', e => {
      const b = e.target.closest('.rh-card');
      if (!b) return;
      if (b.classList.contains('rh-locked')) {
        const s = document.getElementById('rhSummary');
        s.classList.remove('rh-pulse'); void s.offsetWidth; s.classList.add('rh-pulse');
        return;
      }
      if (b.dataset.t === 'zip') exportPerjadinExcel('zip'); else showTab(b.dataset.t);
    });
  }
  document.addEventListener('perdinku:modules-ready', init);
  if (document.readyState !== 'loading') setTimeout(init, 0);
})();
