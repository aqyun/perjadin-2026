/* Wizard Input Perjalanan (lapisan tampilan saja).
   Satu kartu per langkah di #tab-input: Data -> Pegawai -> Dokumen (kartu per pegawai).
   Formulir & mesin hitung tidak diubah.
   Matikan: hapus <script> dan <link> "wizard-input" di index.html, atau klik "Tampilkan semua". */
(function () {
  const KEY = 'perdinku_wizard_off';
  let step = 1;
  let navEl = null;
  let botEl = null;

  const root = () => document.getElementById('tab-input');
  const cards = () => [...(root()?.querySelectorAll('section.card') || [])].slice(0, 3);
  const enabled = () => true;
  const LABEL = ['Data perjalanan', 'Pegawai', 'Dokumen'];
  const HINT = [
    'Isi nomor surat tugas, tanggal, tujuan, dan agenda. Kolom bertanda * wajib diisi.',
    'Cari nama lalu klik untuk memilih pegawai yang ditugaskan.',
    'Pilih dokumen yang ingin dicetak untuk tiap pegawai.'
  ];

  function toast(list, msg) {
    if (typeof showValidationToast === 'function') showValidationToast(list, msg);
    else alert(msg);
  }

  function canLeave(from) {
    if (from === 1) {
      const v0 = typeof validateTripForm === 'function' ? validateTripForm() : { valid: true, missing: [] };
      // Pegawai dipilih di langkah 2, jadi belum dianggap kurang di langkah 1.
      const miss = (v0.missing || []).filter(m => m.id !== 'selectedBox');
      document.getElementById('selectedBox')?.classList.remove('has-error');
      document.getElementById('empErrorMsg')?.classList.remove('is-visible');
      if (miss.length) {
        toast(miss, v0.dateMismatch ? 'Tanggal kembali tidak boleh sebelum tanggal berangkat!' : null);
        const bad = root().querySelector('.form-group.has-error');
        if (bad) bad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
    }
    if (from === 2) {
      const n = (typeof selectedEmpIds !== 'undefined' && selectedEmpIds) ? selectedEmpIds.size : 0;
      if (!n) { toast([{ label: 'Pegawai' }], 'Pilih minimal satu pegawai yang ditugaskan.'); return false; }
    }
    return true;
  }

  function render() {
    const r = root(); if (!r) return;
    const on = enabled();
    r.classList.toggle('wizard-on', on);
    cards().forEach((c, i) => c.classList.toggle('wiz-hide', on && i + 1 !== step));
    r.querySelectorAll('.flow-steps li').forEach((li, i) => {
      li.classList.toggle('on', !on || i + 1 <= step);
      li.classList.toggle('wiz-current', on && i + 1 === step);
    });
    if (!navEl) return;
    navEl.classList.toggle('wiz-off', !on);
    navEl.querySelectorAll('.wiz-step').forEach((s, i) => {
      s.classList.toggle('done', on && i + 1 < step);
      s.classList.toggle('cur', on && i + 1 === step);
    });
    navEl.querySelector('.wiz-fill').style.width = on ? ((step - 1) / 2 * 100) + '%' : '100%';
    navEl.querySelector('.wiz-back').style.visibility = on && step > 1 ? 'visible' : 'hidden';
    navEl.querySelector('.wiz-next').textContent = step === 1 ? 'Lanjut: pilih pegawai →' : step === 2 ? 'Lanjut: dokumen per pegawai →' : 'Lanjut: berkas rekap →';
    if (botEl) {
      const nx = navEl.querySelector('.wiz-next'), bk = navEl.querySelector('.wiz-back');
      botEl.querySelector('.wiz-next').textContent = nx.textContent;
      botEl.querySelector('.wiz-back').style.visibility = bk.style.visibility;
    }
  }

  function go(n) {
    if (n > step) { for (let s = step; s < n; s++) if (!canLeave(s)) return; }
    step = Math.max(1, Math.min(3, n));
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function init() {
    const r = root();
    if (!r || r.dataset.wizReady || cards().length < 3) return;
    r.dataset.wizReady = '1';
    navEl = document.createElement('div');
    navEl.className = 'wiz-nav no-print';
    navEl.innerHTML =
      '<div class="wiz-track"><div class="wiz-line"><i class="wiz-fill"></i></div>' +
      LABEL.map((l, i) => `<button type="button" class="wiz-step" data-i="${i + 1}"><b>${i + 1}</b><span>${l}</span></button>`).join('') + '</div>' +
      '<div class="wiz-actions">' +
      '<button type="button" class="wiz-back">← Kembali</button><span class="wiz-sp"></span><button type="button" class="wiz-next"></button></div>';
    navEl.querySelectorAll('.wiz-step').forEach(b => b.onclick = () => { if (enabled()) go(+b.dataset.i); });
    cards()[0].before(navEl);
    botEl = document.createElement('div');
    botEl.className = 'wiz-actions-bot no-print';
    botEl.innerHTML = '<button type="button" class="wiz-back">← Kembali</button><button type="button" class="wiz-next"></button>';
    cards()[2].after(botEl);
    botEl.querySelector('.wiz-back').onclick = () => go(step - 1);
    botEl.querySelector('.wiz-next').onclick = () => { if (step === 3) showTab('rekap'); else go(step + 1); };
    navEl.querySelector('.wiz-back').onclick = () => go(step - 1);
    navEl.querySelector('.wiz-next').onclick = () => { if (step === 3) showTab('rekap'); else go(step + 1); };
    r.querySelectorAll('.flow-steps li').forEach((li, i) => {
      li.tabIndex = 0; li.setAttribute('role', 'button');
      const h = () => { if (enabled()) go(i + 1); };
      li.addEventListener('click', h);
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h(); } });
    });
    render();
  }

  document.addEventListener('perdinku:modules-ready', init);
  if (document.readyState !== 'loading') setTimeout(init, 0);
  window.wizardInputGo = go;
})();
