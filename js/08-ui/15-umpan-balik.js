// =====================================================================
// UMPAN BALIK UI: toast, dialog notifikasi, dialog konfirmasi, pesan error kolom
// Menggantikan alert()/confirm() bawaan browser dengan komponen yang menyatu dengan tampilan aplikasi.
// =====================================================================
(function () {
  'use strict';

  const ICONS = { success: '✓', error: '!', warning: '!', info: 'i' };
  const TITLES = { success: 'Berhasil', error: 'Terjadi kesalahan', warning: 'Perhatian', info: 'Informasi' };
  const MAX_TOASTS = 3;

  // -------------------------------------------------------------------
  // Util
  // -------------------------------------------------------------------
  function detectType(message) {
    const m = String(message || '');
    if (/^\s*(✓|✔)|berhasil/i.test(m)) return 'success';
    if (/gagal|error|tidak (ditemukan|termuat|tersedia|memenuhi)|belum (terhubung|dimuat)/i.test(m)) return 'error';
    if (/⚠|perhatian|melebihi|hanya (akun )?(admin|administrator)|tidak memiliki|berhak|izin|sudah (pernah )?(diinput|terinput)|belum ada|pilih pegawai|minimal/i.test(m)) return 'warning';
    return 'info';
  }

  function cleanMessage(message) {
    return String(message == null ? '' : message).replace(/^\s*(✓|✔|⚠️?)\s*/, '').trim();
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function getToastHost() {
    let host = document.getElementById('uiToastHost');
    if (!host) {
      host = el('div', 'ui-toast-host no-print');
      host.id = 'uiToastHost';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    return host;
  }

  // -------------------------------------------------------------------
  // Toast
  // -------------------------------------------------------------------
  function uiToast(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    const type = o.type || detectType(o.message);
    const host = getToastHost();

    while (host.children.length >= MAX_TOASTS) host.firstElementChild.remove();

    const toast = el('div', 'ui-toast ui-toast-' + type);
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.appendChild(el('div', 'ui-toast-dot', ICONS[type]));
    const body = el('div', 'ui-toast-body');
    if (o.title) body.appendChild(el('b', '', o.title));
    body.appendChild(el('span', '', cleanMessage(o.message)));
    toast.appendChild(body);
    const close = el('button', 'ui-toast-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Tutup notifikasi');
    toast.appendChild(close);
    host.appendChild(toast);

    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      toast.classList.add('is-out');
      setTimeout(() => toast.remove(), 260);
    };
    close.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, o.duration || (type === 'error' ? 6500 : 4200));
    return dismiss;
  }

  // -------------------------------------------------------------------
  // Dialog (notifikasi satu tombol & konfirmasi dua tombol), diantre satu per satu
  // -------------------------------------------------------------------
  const queue = [];
  let active = null;

  function openDialog(cfg) {
    return new Promise(resolve => {
      queue.push({ cfg, resolve });
      if (!active) showNext();
    });
  }

  function showNext() {
    const next = queue.shift();
    if (!next) { active = null; return; }
    const { cfg, resolve } = next;
    const type = cfg.type || (cfg.danger ? 'error' : 'warning');
    const lastFocus = document.activeElement;

    const overlay = el('div', 'ui-overlay no-print');
    const dialog = el('div', 'ui-dialog');
    dialog.setAttribute('role', cfg.cancelText === null ? 'dialog' : 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');
    const titleId = 'uiDlgT' + Date.now();
    const descId = 'uiDlgD' + Date.now();
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.setAttribute('aria-describedby', descId);

    dialog.appendChild(el('div', 'ui-dialog-ico ui-ico-' + type, ICONS[type]));
    const h = el('h2', '', cfg.title || TITLES[type]);
    h.id = titleId;
    dialog.appendChild(h);
    const p = el('p', 'ui-dialog-msg', cleanMessage(cfg.message));
    p.id = descId;
    dialog.appendChild(p);

    const row = el('div', 'ui-dialog-actions');
    let cancelBtn = null;
    if (cfg.cancelText !== null) {
      cancelBtn = el('button', 'ui-btn ui-btn-cancel', cfg.cancelText || 'Batal');
      cancelBtn.type = 'button';
      row.appendChild(cancelBtn);
    }
    const okBtn = el('button', 'ui-btn ' + (cfg.danger ? 'ui-btn-danger' : 'ui-btn-ok'), cfg.confirmText || 'OK');
    okBtn.type = 'button';
    row.appendChild(okBtn);
    dialog.appendChild(row);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    active = overlay;

    let closed = false;
    const finish = result => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.classList.remove('is-open');
      setTimeout(() => overlay.remove(), 220);
      if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) lastFocus.focus();
      resolve(result);
      active = null;
      showNext();
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      if (e.key === 'Tab') {
        const items = [cancelBtn, okBtn].filter(Boolean);
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    okBtn.addEventListener('click', () => finish(true));
    if (cancelBtn) cancelBtn.addEventListener('click', () => finish(false));
    overlay.addEventListener('click', e => { if (e.target === overlay && cancelBtn) finish(false); });

    requestAnimationFrame(() => {
      overlay.classList.add('is-open');
      // Fokus awal pada pilihan yang aman: Batal untuk aksi berbahaya, OK untuk lainnya
      setTimeout(() => (cfg.danger && cancelBtn ? cancelBtn : okBtn).focus(), 60);
    });
  }

  function uiConfirm(cfg) {
    return openDialog(Object.assign({ confirmText: 'Ya, lanjutkan' }, cfg || {}));
  }

  function uiConfirmText(message, cfg) {
    return uiConfirm(Object.assign({ title: 'Konfirmasi', message }, cfg || {}));
  }

  function uiNotice(message, cfg) {
    return openDialog(Object.assign({
      message,
      type: detectType(message),
      cancelText: null,
      confirmText: 'Mengerti'
    }, cfg || {}));
  }

  // -------------------------------------------------------------------
  // alert() bawaan: pesan pendek jadi toast, pesan panjang jadi dialog
  // -------------------------------------------------------------------
  const nativeAlert = window.alert ? window.alert.bind(window) : null;
  window.alert = function (message) {
    const text = String(message == null ? '' : message);
    try {
      if (text.length > 140 || text.indexOf('\n') !== -1) {
        uiNotice(text);
      } else {
        uiToast({ message: text });
      }
    } catch (e) {
      if (nativeAlert) nativeAlert(text);
    }
  };

  // -------------------------------------------------------------------
  // Pesan error di bawah kolom (melengkapi ikon "!" yang sudah ada)
  // -------------------------------------------------------------------
  const FIELD_HINTS = {
    noST: 'Isi nomor Surat Tugas.',
    tglST: 'Pilih tanggal Surat Tugas.',
    tglSPD: 'Pilih tanggal SPD.',
    tglBerangkat: 'Pilih tanggal berangkat.',
    tglKembali: 'Pilih tanggal kembali.',
    provinsiTujuan: 'Pilih provinsi tujuan supaya tarif SBM bisa dihitung.',
    kotaTujuan: 'Isi kota atau kabupaten tujuan.',
    agenda: 'Isi agenda atau maksud perjalanan dinas.',
    kodeKegiatan: 'Isi kode kegiatan.',
    kodeSubKegiatan: 'Isi kode sub kegiatan.',
    mak: 'Isi MAK (Mata Anggaran Kegiatan).'
  };

  function decorateFieldErrors(missing) {
    document.querySelectorAll('.form-group .field-error-msg').forEach(n => {
      if (!n.parentElement.classList.contains('has-error')) n.remove();
    });
    (missing || []).forEach(m => {
      const input = m && m.el;
      const group = input && input.closest && input.closest('.form-group');
      if (!group || !group.classList.contains('has-error') || m.el.matches('.trip-dest-leg')) return;
      const text = m.customError ? m.label : (FIELD_HINTS[m.id] || (m.label + ' wajib diisi.'));
      // Sebagian besar kolom sudah punya teks bawaan di markup; di sini hanya diperjelas dan dihubungkan ke kolomnya
      let msg = group.querySelector('.field-error-msg');
      if (!msg) {
        msg = el('div', 'field-error-msg');
        group.appendChild(msg);
      }
      if (!msg.id) msg.id = 'err_' + (m.id || Math.random().toString(36).slice(2));
      msg.setAttribute('role', 'alert');
      msg.textContent = text;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', msg.id);
    });
  }

  // Tombol dalam keadaan sibuk: spinner dan label, mengembalikan fungsi pemulih
  function uiBusy(btn, label) {
    if (!btn) return () => {};
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '';
    btn.appendChild(el('span', 'btn-spin'));
    btn.appendChild(document.createTextNode(label || 'Memproses...'));
    return () => {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.innerHTML = original;
    };
  }

  window.uiToast = uiToast;
  window.uiConfirm = uiConfirm;
  window.uiConfirmText = uiConfirmText;
  window.uiNotice = uiNotice;
  window.uiBusy = uiBusy;
  window.decorateFieldErrors = decorateFieldErrors;
})();
