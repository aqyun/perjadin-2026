/* Tanggal bukti transport harus dalam masa perjalanan dinas; setelah pulang ditoleransi H+1.
   Tanggal di luar itu tidak bisa dipilih di kalender; data lama hanya diberi peringatan, tidak diubah.
   Matikan: hapus <script> "99-batas-tanggal" di index.html. */
(function () {
  let antre = false;
  const hariBerikut = iso => {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  };
  const tulis = iso => new Date(iso + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  function periksa() {
    antre = false;
    const id = document.getElementById('rincianPegawai')?.value;
    if (id === undefined || id === '' || typeof getEmpSegments !== 'function') return;
    const masa = getEmpSegments(Number(id)).map(s => ({ awal: s.start, akhir: hariBerikut(s.end) }));
    const awal = masa.map(m => m.awal).sort()[0] || '';
    const akhir = masa.map(m => m.akhir).sort().pop() || '';

    document.querySelectorAll('#rincianTransportRows .emp-trans-row').forEach(baris => {
      const isian = baris.querySelector('.emp-trans-date');
      if (!isian) return;
      if (isian.min !== awal) isian.min = awal;
      if (isian.max !== akhir) isian.max = akhir;
      const v = isian.value;
      const salah = v && masa.length && !masa.some(m => v >= m.awal && v <= m.akhir);
      let p = baris.querySelector('.bt-tanggal');
      if (!salah) { p?.remove(); return; }
      const teks = `⚠️ Tanggal bukti di luar masa dinas. Yang diperbolehkan: ${masa.map(m => `${tulis(m.awal)} s.d. ${tulis(m.akhir)}`).join('; ')} (termasuk H+1).`;
      if (!p) { p = document.createElement('div'); p.className = 'bt-peringatan bt-tanggal'; p.setAttribute('role', 'alert'); baris.appendChild(p); }
      if (p.textContent !== teks) p.textContent = teks;
    });
  }

  const jadwalkan = () => { if (!antre) { antre = true; setTimeout(periksa, 80); } };
  function init() {
    const tab = document.body;
    if (tab.dataset.btTgl) return;
    tab.dataset.btTgl = '1';
    new MutationObserver(jadwalkan).observe(tab, { childList: true, subtree: true });
    tab.addEventListener('input', jadwalkan, true);
    tab.addEventListener('change', jadwalkan, true);
    jadwalkan();
  }
  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
