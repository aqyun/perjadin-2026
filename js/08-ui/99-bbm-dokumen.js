/* Tombol Kembali di Dokumen BBM + pemilih Bulan Berkas berbentuk kisi (tampilan saja). */
(function () {
  const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

  function monthPicker(sel) {
    if (!sel || sel.dataset.mp) return;
    sel.dataset.mp = '1';
    const wrap = document.createElement('div');
    wrap.className = 'mp';
    wrap.innerHTML =
      '<button type="button" class="mp-btn" aria-haspopup="true" aria-expanded="false">' +
      '<svg class="ico"><use href="#i-calendar"></use></svg><span></span><i></i></button>' +
      '<div class="mp-pop" hidden>' + BULAN.map((b, i) => `<button type="button" data-v="${i + 1}">${b.slice(0, 3)}</button>`).join('') + '</div>';
    sel.after(wrap);
    sel.classList.add('mp-native');
    const btn = wrap.querySelector('.mp-btn'), pop = wrap.querySelector('.mp-pop');

    const paint = () => {
      const v = +native.get.call(sel);
      btn.querySelector('span').textContent = BULAN[v - 1] || 'Pilih bulan';
      pop.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
    };
    // Nilai juga diisi dari kode aplikasi, jadi label ikut diperbarui.
    Object.defineProperty(sel, 'value', { configurable: true, get() { return native.get.call(this); }, set(v) { native.set.call(this, v); paint(); } });
    sel.addEventListener('change', paint);

    const open = o => {
      pop.hidden = !o;
      btn.setAttribute('aria-expanded', String(o));
      if (o) pop.classList.toggle('right', btn.getBoundingClientRect().left + 270 > window.innerWidth);
    };
    btn.onclick = e => { e.preventDefault(); open(pop.hidden); };
    pop.querySelectorAll('button').forEach(b => b.onclick = () => {
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      open(false);
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) open(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    paint();
  }

  function init() {
    const docs = document.getElementById('bbm_sub_docs');
    if (!docs || docs.dataset.ready) return;
    docs.dataset.ready = '1';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'bbm-doc-back no-print';
    back.textContent = '← Kembali ke input';
    back.onclick = () => { switchBbmTabSubView('form'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const bar = docs.querySelector('.bbm-doc-actions');
    if (bar) bar.prepend(back); else docs.prepend(back);
    ['bbm_bulanPengerjaan', 'bbm_bulanPengerjaanDoc'].forEach(id => monthPicker(document.getElementById(id)));
  }

  document.addEventListener('perdinku:modules-ready', () => setTimeout(init, 0));
  if (document.readyState !== 'loading') setTimeout(init, 300);
})();
