/* Tarif taksi sekali jalan (PMK 32/2025).
   Rute dari/ke bandara, stasiun, terminal, atau pelabuhan yang melebihi tarif otomatis dihitung sebesar tarif;
   biaya riil tetap disimpan (amountAsli) dan kembali bila rutenya diubah. Rute lain hanya diberi peringatan.
   Matikan: hapus <script> "99-batas-taksi" di index.html. */
(function () {
  const rupiah = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
  const BUKAN_TAKSI = /sewa|bensin|bbm|\btol\b|\bkrl\b|\bmrt\b|\blrt\b/i;
  const SIMPUL = /bandara|airport|soekarno|soetta|halim|cengkareng|stasiun|gambir|senen|terminal|pelabuhan/i;
  const SIMPUL_JKT = /jakarta|gambir|senen|soekarno|soetta|cengkareng|halim|manggarai|tanah abang|jatinegara/i;
  let antre = false;

  function tarif(s) {
    if (!s || s.isSekitarJakarta || !(s.jktPP > 0) || !(s.taxi > 0)) return null;
    return { jkt: s.jktPP / 2, tuj: s.taxi / 2, kota: s.ibukota || s.provinsi, prov: s.provinsi };
  }

  // Sisi mana yang tarifnya berlaku untuk rute ini: ['jkt'|'tuj', nama] atau null bila tak dikenali
  function sisi(item, t) {
    const ujung = [item.pickup || '', item.dropoff || ''];
    const rute = ujung.join(' ').toLowerCase();
    const tujuan = [t.kota, t.prov, document.getElementById('kotaTujuan')?.value]
      .filter(Boolean).map(x => String(x).toLowerCase());
    const hub = ujung.filter(x => SIMPUL.test(x));
    const keTujuan = ['tuj', t.kota], keJkt = ['jkt', 'Jakarta'];
    if (hub.some(x => x.toLowerCase().includes(String(t.kota).toLowerCase()))) return keTujuan;
    if (hub.some(x => SIMPUL_JKT.test(x))) return keJkt;
    if (/hotel|penginapan/.test(rute) || tujuan.some(x => rute.includes(x))) return keTujuan;
    if (/jakarta|rumah|kantor/.test(rute) || SIMPUL_JKT.test(rute)) return keJkt;
    return hub.length ? keTujuan : null;
  }

  // Tarif pemotong untuk rute bandara/stasiun (0 bila rute ini tidak dipotong)
  function batasSimpul(item, s) {
    const t = tarif(s);
    if (!t || BUKAN_TAKSI.test(item.name || '') || !SIMPUL.test((item.pickup || '') + ' ' + (item.dropoff || ''))) return 0;
    return t[sisi(item, t)[0]];
  }

  function potong(empId) {
    const list = typeof employeeTransports !== 'undefined' ? employeeTransports[String(empId)] : null;
    if (!list || !list.length || typeof getEmpSbm !== 'function') return;
    const s = getEmpSbm(Number(empId));
    list.forEach(item => {
      if (!item) return;
      const masihDipotong = item.amountBatas && item.amount === item.amountBatas && item.amountAsli;
      const riil = masihDipotong ? item.amountAsli : (item.amount || 0);
      const batas = batasSimpul(item, s);
      if (batas && riil > batas) { item.amount = batas; item.amountBatas = batas; item.amountAsli = riil; }
      else { item.amount = riil; delete item.amountBatas; delete item.amountAsli; }
    });
  }

  function pasangPotong() {
    const ambil = window.getEmployeeTransports, simpan = window.setEmployeeTransports;
    if (typeof ambil !== 'function' || ambil.bt) return;
    window.getEmployeeTransports = function (empId) { potong(empId); return ambil.apply(this, arguments); };
    window.getEmployeeTransports.bt = true;
    window.setEmployeeTransports = function (empId) { const r = simpan.apply(this, arguments); potong(empId); return r; };
  }

  // Dipakai dokumen Rincian: tarif yang dilampaui baris yang tidak dipotong (0 bila tidak)
  window.batasSekaliJalan = (item, s) => {
    const t = tarif(s);
    if (!t || BUKAN_TAKSI.test(item.name || '')) return 0;
    const kena = sisi(item, t);
    const batas = kena ? t[kena[0]] : Math.max(t.jkt, t.tuj);
    return item.amount > batas ? batas : 0;
  };

  function periksa() {
    antre = false;
    const id = document.getElementById('rincianPegawai')?.value;
    const ada = id !== undefined && id !== '' && typeof getEmpSbm === 'function' && typeof getEmployeeTransports === 'function';
    const t = ada ? tarif(getEmpSbm(Number(id))) : null;
    const list = ada ? getEmployeeTransports(Number(id)) : [];

    document.querySelectorAll('#rincianTransportRows .emp-trans-row').forEach(baris => {
      const item = list[+baris.dataset.idx];
      let teks = '';
      if (item && t) {
        const isian = baris.querySelector('.emp-trans-amount');
        if (isian && document.activeElement !== isian && item.amount > 0 && +isian.value.replace(/\D/g, '') !== item.amount) isian.value = rupiah(item.amount);
        const kena = sisi(item, t);
        const batas = kena ? t[kena[0]] : Math.max(t.jkt, t.tuj);
        if (item.amountBatas) teks = `Dihitung tarif one-way ${rupiah(item.amountBatas)} (biaya riil ${rupiah(item.amountAsli)})`;
        else if (item.amount > batas && !BUKAN_TAKSI.test(item.name || '')) teks = `⚠️ Melebihi tarif sekali jalan${kena ? ' ' + kena[1] : ''} ${rupiah(batas)} (lebih ${rupiah(item.amount - batas)})`;
      }
      let p = baris.querySelector('.bt-peringatan:not(.bt-tanggal)');
      if (teks) {
        if (!p) { p = document.createElement('div'); p.className = 'bt-peringatan'; p.setAttribute('role', 'status'); baris.appendChild(p); }
        if (p.textContent !== teks) p.textContent = teks;
      } else p?.remove();
      baris.classList.toggle('bt-lebih', !!teks);
    });

    const wadah = document.getElementById('rincianTransportRows');
    if (!wadah || !wadah.querySelector(':scope > .emp-trans-row, :scope > .emp-trans-empty')) return;
    let ket = wadah.querySelector(':scope > .bt-keterangan');
    if (!t) { ket?.remove(); return; }
    const html = `ℹ️ <strong>Tarif taksi sekali jalan (PMK 32/2025):</strong> Jakarta <strong>${rupiah(t.jkt)}</strong> · ${String(t.kota).replace(/</g, '')} <strong>${rupiah(t.tuj)}</strong>`;
    if (!ket) {
      ket = document.createElement('div');
      ket.className = 'bt-keterangan';
      wadah.insertBefore(ket, wadah.querySelector(':scope > .emp-trans-row, :scope > .emp-trans-empty'));
    }
    if (ket.dataset.isi !== html) { ket.dataset.isi = html; ket.innerHTML = html; }
  }

  const jadwalkan = () => { if (!antre) { antre = true; setTimeout(periksa, 60); } };
  function init() {
    pasangPotong();
    const tab = document.body;
    if (tab.dataset.bt) return;
    tab.dataset.bt = '1';
    new MutationObserver(jadwalkan).observe(tab, { childList: true, subtree: true });
    tab.addEventListener('input', jadwalkan, true);
    tab.addEventListener('change', jadwalkan, true);
    tab.addEventListener('focusout', jadwalkan, true);
    jadwalkan();
  }
  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
