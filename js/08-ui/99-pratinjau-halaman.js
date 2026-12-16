/* Pratinjau halaman (thumbnail) di berkas rekap, seperti panel halaman pada pembaca PDF.
   Lapisan tampilan saja. Matikan: hapus <script> "pratinjau-halaman" di index.html. */
(function () {
  const REKAP = [
    ['lembar-kendali', 'lembarKendaliOut', 'renderLembarKendali', 'Lembar Kendali'],
    ['rekap-kuitansi', 'rekapKuitansiOut', 'renderRekapKuitansi', 'Rekap Kuitansi'],
    ['nominatif', 'nominatifOut', 'renderNominatif', 'Daftar Nominatif'],
    ['rekap-rincian', 'rekapRincianOut', 'renderRekapRincian', 'Rekap Rincian'],
    ['rekap-spt', 'rekapSPTOut', 'renderRekapSPT', 'Rekap Surat Tugas']
  ];
  // Berkas perorangan: [tab, hasil, fungsi ganti pegawai, judul, id pilihan pegawai]
  const ORANG = [
    ['kuitansi-perorangan', 'kuitansiPeroranganOut', 'onKuitansiPeroranganEmployeeChange', 'Kuitansi', 'kuitansiPeroranganPegawai', 'populateKuitansiPeroranganSelect'],
    ['rincian', 'rincianOut', 'onRincianEmployeeChange', 'Rincian', 'rincianPegawai', 'populateRincianSelect'],
    ['dpr', 'dprOut', 'onDPREmployeeChange', 'DPR', 'dprPegawai', 'populateDPRSelect'],
    ['sppd-perorangan', 'sppdOut', 'onSPPDEmployeeChange', 'SPPD', 'sppdPegawai', 'populateSPPDSelect']
  ];
  const DOKUMEN = REKAP.concat(ORANG);
  const grup = d => (d[4] ? ORANG : REKAP);
  const pegawai = d => (d[4] ? document.getElementById(d[4])?.value || '' : '');
  let samaUntuk = '';

  // Samakan pegawai di berkas perorangan lain dengan yang sedang dibuka
  function samakan(kini) {
    const id = pegawai(kini);
    samaUntuk = id;
    if (!id) return;
    ORANG.forEach(d => {
      const pilih = document.getElementById(d[4]);
      if (d === kini || !pilih || typeof window[d[2]] !== 'function') return;
      try { window[d[5]]?.(); } catch (e) {}
      if (![...pilih.options].some(o => o.value === id)) return;
      try { pilih.value = id; window[d[2]](); } catch (e) { console.warn('Pratinjau: ' + d[3] + ' gagal disiapkan', e); }
    });
  }
  const LEBAR_KERTAS = 890, LEBAR_KECIL = 118;
  let panel, timer;

  const aktif = () => DOKUMEN.find(d => document.getElementById('tab-' + d[0])?.classList.contains('active'));

  // Layar lebar: panel menempel di body supaya diam saat digulir; layar sempit: strip di atas kertas
  function letakkan(kini) {
    const tab = document.getElementById('tab-' + kini[0]);
    if (window.matchMedia('(min-width: 1200px)').matches) {
      if (panel.parentElement !== document.body) document.body.appendChild(panel);
      panel.style.left = Math.round(tab.getBoundingClientRect().left) + 'px';
    } else {
      panel.style.left = '';
      if (panel.parentElement !== tab) tab.querySelector('#' + kini[1])?.before(panel);
    }
  }

  function gambar() {
    const kini = aktif();
    panel.hidden = !kini;
    document.body.classList.toggle('pv-ada', !!kini);
    if (!kini) return;
    letakkan(kini);
    if (kini[4] && pegawai(kini) !== samaUntuk) samakan(kini);
    const pilih = kini[4] && document.getElementById(kini[4]);
    const nama = pilih && pilih.value ? pilih.options[pilih.selectedIndex].text.split(' - ')[0].split(' (')[0] : '';
    panel.querySelector('.pv-judul').textContent = nama ? 'Halaman · ' + nama : 'Halaman';
    const daftar = panel.querySelector('.pv-daftar');
    const geser = [daftar.scrollTop, daftar.scrollLeft];
    daftar.textContent = '';
    let nomor = 0;
    grup(kini).forEach(([nama, outId, , judul]) => {
      const out = document.getElementById(outId);
      [...(out ? out.children : [])].filter(el => !el.classList.contains('no-print')).forEach((lembar, i) => {
        nomor++;
        const tombol = document.createElement('button');
        tombol.type = 'button';
        tombol.className = 'pv-item' + (nama === kini[0] ? ' on' : '');
        tombol.title = judul;
        tombol.innerHTML = '<span class="pv-kertas" aria-hidden="true"><span class="pv-isi"></span></span><span class="pv-nama"></span>';
        const salin = lembar.cloneNode(true);
        salin.removeAttribute('id');
        salin.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
        salin.querySelectorAll('input, select, textarea, button, a').forEach(e => e.setAttribute('tabindex', '-1'));
        const isi = tombol.querySelector('.pv-isi');
        isi.style.width = LEBAR_KERTAS + 'px';
        isi.style.transform = 'scale(' + (LEBAR_KECIL / LEBAR_KERTAS) + ')';
        isi.appendChild(salin);
        tombol.querySelector('.pv-nama').textContent = nomor + '. ' + judul;
        tombol.onclick = () => buka(nama, outId, i);
        daftar.appendChild(tombol);
      });
    });
    daftar.scrollTop = geser[0];
    daftar.scrollLeft = geser[1];
  }

  function buka(nama, outId, i) {
    const gulir = () => [...(document.getElementById(outId)?.children || [])].filter(el => !el.classList.contains('no-print'))[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (aktif()?.[0] === nama) return gulir();
    showTab(nama);
    setTimeout(gulir, 900);
  }

  const jadwalkan = () => { clearTimeout(timer); timer = setTimeout(gambar, 250); };

  function siapkanSemua() {
    const kini = aktif();
    if (kini && kini[4]) samakan(kini);
    else if (kini) REKAP.forEach(d => {
      if (d === kini || typeof window[d[2]] !== 'function') return;
      try { window[d[2]](); } catch (e) { console.warn('Pratinjau: ' + d[3] + ' gagal disiapkan', e); }
    });
    jadwalkan();
  }

  function init() {
    if (panel || !document.getElementById('tab-lembar-kendali')) return;
    panel = document.createElement('aside');
    panel.className = 'pv-panel no-print';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Pratinjau halaman');
    panel.innerHTML = '<div class="pv-judul">Halaman</div><div class="pv-daftar"></div>';
    document.body.appendChild(panel);
    window.addEventListener('resize', () => { if (aktif()) jadwalkan(); });
    document.addEventListener('transitionend', e => { const k = aktif(); if (k && !panel.contains(e.target)) letakkan(k); });
    let terakhir = null;
    DOKUMEN.forEach(([nama, outId]) => {
      const tab = document.getElementById('tab-' + nama), out = document.getElementById(outId);
      if (tab) new MutationObserver(() => {
        const n = aktif()?.[0] || null;
        if (n === terakhir) return;
        terakhir = n;
        if (n) setTimeout(siapkanSemua, 400); else jadwalkan();
      }).observe(tab, { attributes: true, attributeFilter: ['class'] });
      if (out) new MutationObserver(() => { if (aktif()) jadwalkan(); }).observe(out, { childList: true });
    });
  }

  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
