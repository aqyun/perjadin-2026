/* Kartu Arsip BBM & Riwayat Perjalanan: kepala berwarna bergaris emas, nominal besar, alur status, inisial pelaksana.
   Lapisan tampilan saja; tombol dan data asli tidak diubah.
   Matikan: hapus <script> "arsip-bbm" di index.html. */
(function () {
  const ALUR = ['Disimpan', 'Diproses Satker', 'Dicairkan'];

  function hias(kartu) {
    if (kartu.classList.contains('abx')) return;
    const top = kartu.querySelector('.history-card-top');
    const item = [...kartu.querySelectorAll('.history-meta-item')];
    const biaya = kartu.querySelector('.history-meta-cost') || item[item.length - 1];
    if (!top || !biaya) return;
    const teks = (el, s) => el.querySelector(s)?.textContent.trim() || '';
    kartu.classList.add('abx');

    const cair = !!kartu.querySelector('.status-dicairkan');
    const proses = !!kartu.querySelector('.status-diproses');
    const langkah = cair ? 3 : proses ? 2 : 1;
    kartu.classList.add(cair ? 'abx-cair' : proses ? 'abx-proses' : 'abx-luar');

    const hero = document.createElement('div');
    hero.className = 'abx-hero';
    hero.innerHTML = '<div class="abx-nilai"><small></small><strong></strong><span></span></div>' +
      (cair || proses
        ? '<ol class="abx-alur">' + ALUR.map((n, i) => `<li class="${i < langkah ? 'ok' : ''}"><i>${i < langkah ? '✓' : i + 1}</i>${n}</li>`).join('') + '</ol>'
        : '<div class="abx-tolak">Tidak masuk pencairan</div>');
    hero.querySelector('small').textContent = teks(biaya, '.meta-label');
    hero.querySelector('strong').textContent = teks(biaya, '.meta-val');
    item.filter(x => x !== biaya).forEach(x => {
      const b = document.createElement('b');
      b.textContent = teks(x, '.meta-val');
      b.title = teks(x, '.meta-label');
      hero.querySelector('.abx-nilai span').appendChild(b);
    });
    top.after(hero);

    kartu.querySelectorAll('.history-emp-pills .emp-pill:not(.more)').forEach(p => {
      p.dataset.ini = p.textContent.trim().split(/\s+/).slice(0, 2).map(k => k[0]).join('').toUpperCase();
    });
  }

  function init() {
    ['bbm_history_tbody', 'historyListContainer'].forEach(id => {
      const wadah = document.getElementById(id);
      if (!wadah || wadah.dataset.abx) return;
      wadah.dataset.abx = '1';
      const semua = () => wadah.querySelectorAll('.history-card').forEach(hias);
      new MutationObserver(semua).observe(wadah, { childList: true });
      semua();
    });
  }

  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
