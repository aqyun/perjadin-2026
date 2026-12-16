/* Alur dipandu Reimburse BBM (lapisan tampilan saja).
   Wajib ada SPT induk aktif, lalu: Kendaraan -> Struk BBM -> Periksa & simpan.
   Matikan: hapus <script> "wizard-bbm" di index.html. */
(function () {
  let step = 1, lastSpt = null, gate = null, nav = null, bot = null;
  const LABEL = ['Kendaraan', 'Struk BBM', 'Periksa & simpan'];
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const sptCheck = () => typeof validateBbmParentSpt === 'function' ? validateBbmParentSpt(window.currentBbmRecord) : { valid: true };
  const total = () => typeof collectBbmFormData === 'function' ? Number(collectBbmFormData().nilaiTotal) || 0 : 0;

  function trips() {
    if (typeof getTripHistoryList !== 'function') return [];
    return getTripHistoryList()
      .filter(t => t && t.recordType !== 'bbm' && t.noST && !(typeof isDkiJakartaTrip === 'function' && isDkiJakartaTrip(t)))
      .filter((t, i, a) => a.findIndex(x => x.noST === t.noST) === i)
      .slice(0, 5);
  }

  const tanggal = (a, b) => {
    const f = (d, opt) => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', opt);
    if (!a) return '';
    const penuh = { day: 'numeric', month: 'short', year: 'numeric' };
    if (!b || b === a) return f(a, penuh);
    return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${f(b, penuh)}` : `${f(a, { day: 'numeric', month: 'short' })} – ${f(b, penuh)}`;
  };

  function kartu(t) {
    const tgl = tanggal(t.tglBerangkat, t.tglKembali);
    const ikon = n => `<svg class="ico"><use href="#i-${n}"></use></svg>`;
    return `<button type="button" class="bw-card" data-trip="${esc(t.id)}">` +
      `<span class="bw-card-head"><strong>${esc(t.noST)}</strong>${tgl ? `<em>${ikon('calendar')}${esc(tgl)}</em>` : ''}</span>` +
      `<span class="bw-card-lok">${ikon('map-pin')}<span>${esc(t.kotaTujuan || t.provinsiTujuan || 'Tujuan belum diisi')}</span></span>` +
      (t.agenda ? `<span class="bw-card-agenda">${esc(t.agenda)}</span>` : '') +
      '<span class="bw-card-go">Pakai SPT ini →</span></button>';
  }

  function renderGate() {
    const tab1 = typeof getActiveTab1SptInfo === 'function' ? getActiveTab1SptInfo() : null;
    const list = trips();
    gate.innerHTML =
      '<div class="bw-gate-ic"><svg class="ico"><use href="#i-file-lines"></use></svg></div>' +
      '<h3>Butuh SPT aktif dulu</h3>' +
      '<p>Berkas BBM satu bundel dengan SPT perjalanan dinas (luar DKI Jakarta). Pilih perjalanannya, lalu isi struk.</p>' +
      (tab1 ? `<button type="button" class="bw-main" data-act="tab1">Pakai SPT yang sedang diisi: ${esc(tab1.noST)} →</button>` : '') +
      (list.length ? '<div class="bw-list-title">Atau pilih dari Riwayat</div><div class="bw-cards">' + list.map(kartu).join('') + '</div>' : '') +
      `<button type="button" class="${tab1 || list.length ? 'bw-alt' : 'bw-main'}" data-act="input">Isi perjalanan baru</button>`;
    gate.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.dataset.trip) openOrCreateBbmForTrip(b.dataset.trip);
      else if (b.dataset.act === 'tab1') syncBbmFromActiveSpt(true);
      else showTab('input');
      setTimeout(render, 400);
    });
  }

  function render() {
    const pane = $('bbm_sub_form');
    if (!pane || !nav) return;
    const c = sptCheck();
    const locked = !c.valid;
    pane.classList.toggle('bw-locked', locked);
    const docs = $('btn_bbm_sub_docs');
    if (docs) docs.disabled = locked;
    if (locked) { step = 1; lastSpt = null; renderGate(); return; }
    if (c.noST !== lastSpt) { lastSpt = c.noST; step = 1; }
    pane.querySelectorAll('[data-bstep]').forEach(el => el.classList.toggle('bw-hide', +el.dataset.bstep !== step && !(step === 3 && el.classList.contains('bbm-total-widget'))));
    nav.querySelectorAll('.bw-step').forEach((s, i) => {
      s.classList.toggle('done', i + 1 < step);
      s.classList.toggle('cur', i + 1 === step);
    });
    nav.querySelector('.bw-fill').style.width = ((step - 1) / 2 * 100) + '%';
    const title = pane.querySelector('.bbm-form-card .card-title span');
    if (title) title.textContent = ['Kendaraan & anggaran', 'Struk pembelian BBM', 'Periksa & simpan'][step - 1];
    bot.querySelector('.bw-back').style.visibility = step > 1 ? 'visible' : 'hidden';
    const nx = bot.querySelector('.bw-next');
    nx.style.display = step === 3 ? 'none' : '';
    nx.textContent = step === 1 ? 'Lanjut: isi struk →' : 'Lanjut: periksa & simpan →';
  }

  function go(n) {
    if (n > 2 && total() <= 0) {
      if (typeof showRefreshToast === 'function') showRefreshToast('Nominal BBM Belum Diisi', 'Isi jumlah rupiah pada struk dulu.');
      else alert('Isi jumlah rupiah pada struk dulu.');
      n = 2;
    }
    step = Math.max(1, Math.min(3, n));
    render();
    nav.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function init() {
    const pane = $('bbm_sub_form');
    const body = pane?.querySelector('.bbm-form-card .card-body');
    if (!body || pane.dataset.bwReady) return;
    pane.dataset.bwReady = '1';

    let s = 1;
    [...body.children].forEach(el => {
      if (el.classList.contains('bbm-section-header') && el.querySelector('use[href="#i-fuel"]')) s = 2;
      if (el.classList.contains('bbm-pejabat-panel')) s = 3;
      el.dataset.bstep = s;
    });

    gate = document.createElement('div');
    gate.className = 'bw-gate no-print';
    pane.prepend(gate);

    nav = document.createElement('div');
    nav.className = 'bw-nav no-print';
    nav.innerHTML = '<div class="bw-line"><i class="bw-fill"></i></div>' +
      LABEL.map((l, i) => `<button type="button" class="bw-step" data-i="${i + 1}"><b>${i + 1}</b><span>${l}</span></button>`).join('');
    nav.querySelectorAll('.bw-step').forEach(b => b.onclick = () => go(+b.dataset.i));
    pane.querySelector('.bbm-form-card').before(nav);

    bot = document.createElement('div');
    bot.className = 'bw-actions no-print';
    bot.innerHTML = '<button type="button" class="bw-back">← Kembali</button><button type="button" class="bw-next"></button>';
    bot.querySelector('.bw-back').onclick = () => go(step - 1);
    bot.querySelector('.bw-next').onclick = () => go(step + 1);
    pane.querySelector('.bbm-form-card').after(bot);

    // Render ulang saat SPT berganti atau tab BBM dibuka
    const lbl = $('bbm_spt_no_lbl');
    if (lbl) new MutationObserver(render).observe(lbl, { childList: true, characterData: true, subtree: true });
    const tab = $('tab-bbm');
    if (tab) new MutationObserver(() => { if (tab.classList.contains('active')) setTimeout(render, 150); }).observe(tab, { attributes: true, attributeFilter: ['class'] });
    render();
  }

  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
  window.wizardBbmGo = go;
})();
