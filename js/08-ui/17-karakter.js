/* Tahap 3: karakter visual (cuaca di sapaan, ilustrasi keadaan kosong, konfeti saat berhasil).
   Semua tambahan bersifat dekoratif: bila gagal, aplikasi tetap berjalan seperti biasa. */
(function () {
  'use strict';

  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Cuaca di sapaan dashboard ---------- */
  // Koordinat umum Jakarta; tidak ada data pengguna yang dikirim.
  const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-6.2&longitude=106.82&current=temperature_2m,weather_code&timezone=Asia%2FJakarta';
  const WX_KEY = 'perdinku_cuaca_v1';
  const WX_TTL = 30 * 60 * 1000;
  const WX_TEXT = { clear: 'Cerah', cloud: 'Berawan', rain: 'Hujan', storm: 'Hujan petir' };

  function kindFromCode(c) {
    if (c >= 95) return 'storm';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    if (c === 0 || c === 1) return 'clear';
    return 'cloud';
  }

  const SUN = '<g class="kx-rays" stroke="#f5a524" stroke-width="4" stroke-linecap="round"><path d="M42 6v10M42 68v10M6 42h10M68 42h10M16 16l7 7M61 61l7 7M16 68l7-7M61 23l7-7"/></g><circle class="kx-core" cx="42" cy="42" r="17" fill="#f5c542" stroke="#0b0b0b" stroke-width="3"/>';
  const MOON = '<path d="M56 12a30 30 0 1 0 16 46A24 24 0 0 1 56 12z" fill="#f5c542" stroke="#0b0b0b" stroke-width="3" stroke-linejoin="round"/>';
  const cloud = (x, y, fill) => '<g class="kx-cloud" transform="translate(' + x + ' ' + y + ')"><path d="M14 30h34a10 10 0 0 0 1-20 14 14 0 0 0-27-3 12 12 0 0 0-8 23z" fill="' + fill + '" stroke="#0b0b0b" stroke-width="3" stroke-linejoin="round"/></g>';

  function iconSvg(kind, night) {
    const body = night ? MOON : SUN;
    let out;
    if (kind === 'clear') out = body;
    else if (kind === 'cloud') out = '<g transform="translate(8 -8) scale(.8)">' + body + '</g>' + cloud(10, 34, '#fff');
    else {
      out = (night ? '' : '<g transform="translate(18 -14) scale(.55)" opacity=".7">' + body + '</g>')
        + cloud(10, 22, kind === 'storm' ? '#94a3b8' : '#cbd5e1')
        + '<g><line class="kx-drop" x1="26" y1="62" x2="23" y2="70"/><line class="kx-drop" x1="38" y1="62" x2="35" y2="70"/><line class="kx-drop" x1="50" y1="62" x2="47" y2="70"/><line class="kx-drop" x1="62" y1="62" x2="59" y2="70"/></g>'
        + (kind === 'storm' ? '<path class="kx-bolt" d="M44 52l-8 12h7l-4 11 11-15h-7l5-8z"/>' : '');
    }
    return '<svg viewBox="0 0 84 84" aria-hidden="true">' + out + '</svg>';
  }

  let wxData = null;

  function readCache() {
    try {
      const c = JSON.parse(sessionStorage.getItem(WX_KEY) || 'null');
      if (c && Date.now() - c.t < WX_TTL) return c.d;
    } catch (e) { /* abaikan */ }
    return null;
  }

  async function fetchWeather() {
    const cached = readCache();
    if (cached) return cached;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(WX_URL, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      const d = { kind: kindFromCode(j.current.weather_code), temp: Math.round(j.current.temperature_2m) };
      try { sessionStorage.setItem(WX_KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* abaikan */ }
      return d;
    } finally { clearTimeout(timer); }
  }

  function paintWeather() {
    const host = document.querySelector('.dash-greeting-copy');
    if (!host || !wxData) return;
    let chip = document.getElementById('dashWeather');
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'dashWeather';
      chip.className = 'kx-weather';
      chip.setAttribute('role', 'status');
      const sub = host.querySelector('.dash-hero-subtitle');
      host.insertBefore(chip, sub || null);
    }
    const h = new Date().getHours();
    const night = h >= 18 || h < 5;
    const label = WX_TEXT[wxData.kind] + ' · Jakarta';
    const sig = wxData.kind + wxData.temp + night;
    if (chip.dataset.sig === sig) return;
    chip.dataset.sig = sig;
    chip.dataset.kind = wxData.kind;
    chip.classList.toggle('is-night', night);
    chip.innerHTML = '<span class="kx-wx-icon">' + iconSvg(wxData.kind, night) + '</span>'
      + '<b>' + wxData.temp + '°C</b><span>' + label + '</span>';
    chip.setAttribute('aria-label', 'Cuaca ' + label + ', ' + wxData.temp + ' derajat Celsius');
  }

  async function refreshWeather() {
    try {
      wxData = await fetchWeather();
      paintWeather();
    } catch (e) { /* tanpa internet: chip tidak ditampilkan, sapaan tetap normal */ }
  }

  /* ---------- 2. Ilustrasi keadaan kosong ---------- */
  const BOX = '<svg viewBox="0 0 150 130" aria-hidden="true"><ellipse class="kx-shadow" cx="75" cy="118" rx="42" ry="6" fill="#0b0b0b" opacity=".12"/>'
    + '<g class="kx-bob"><path d="M35 52 L75 34 L115 52 L115 92 L75 110 L35 92 Z" fill="#f5c542" stroke="#0b0b0b" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M35 52 L75 70 L115 52 M75 70 L75 110" fill="none" stroke="#0b0b0b" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M55 43 L95 61" stroke="#0b0b0b" stroke-width="3" stroke-linecap="round" opacity=".35"/></g>'
    + '<circle class="kx-dust" cx="38" cy="40" r="3" fill="#d9cc9d"/><circle class="kx-dust" cx="112" cy="36" r="2.5" fill="#d9cc9d"/><circle class="kx-dust" cx="75" cy="24" r="2" fill="#d9cc9d"/></svg>';

  function decorateEmpty(root) {
    if (!root) return;
    root.querySelectorAll('.history-empty-card:not([data-kx])').forEach(function (card) {
      card.dataset.kx = '1';
      const icon = card.querySelector('.history-empty-icon');
      if (!icon) return;
      // Pencarian tanpa hasil tetap memakai ikon kaca pembesar; hanya "belum ada riwayat" memakai kotak.
      if (icon.querySelector('use[href="#i-history"]')) {
        icon.classList.add('kx-empty-art');
        icon.innerHTML = BOX;
      }
    });
  }

  function decorateRecent(el) {
    if (!el || el.querySelector('.history-card, [data-kx]')) return;
    if (!/Belum ada pengajuan/i.test(el.textContent || '')) return;
    el.innerHTML = '<div class="kx-recent-empty" data-kx="1"><span class="kx-empty-art">' + BOX + '</span>'
      + '<p>Belum ada pengajuan berkas yang tercatat.</p>'
      + '<button type="button" class="btn btn-primary" onclick="showTab(\'input\')"><span>+ Buat perjalanan pertama</span></button></div>';
  }

  function watchEmpty() {
    [['historyListContainer', decorateEmpty], ['dashboardRecentList', decorateRecent]].forEach(function (p) {
      const el = document.getElementById(p[0]);
      if (!el || el._kxWatch) return;
      el._kxWatch = true;
      p[1](el);
      new MutationObserver(function () { p[1](el); }).observe(el, { childList: true });
    });
  }

  /* ---------- 3. Konfeti saat berhasil ---------- */
  const WIN = /(Tersimpan ke Web|Tersimpan di Database|Revisi Tersimpan|Telah Dicairkan|Unduh PDF Berhasil|Pendaftaran Berhasil)/i;
  let confettiBusy = false;

  function confetti() {
    if (reduce() || confettiBusy) return;
    confettiBusy = true;
    const cv = document.createElement('canvas');
    cv.className = 'kx-confetti';
    cv.setAttribute('aria-hidden', 'true');
    cv.width = innerWidth;
    cv.height = innerHeight;
    document.body.appendChild(cv);
    const c = cv.getContext('2d');
    const colors = ['#f5c542', '#0b0b0b', '#4ade80', '#f4a58a', '#c7d2fe'];
    const ox = cv.width / 2, oy = Math.min(cv.height * 0.35, 260);
    const P = Array.from({ length: 90 }, function () {
      return { x: ox, y: oy, vx: (Math.random() - .5) * 13, vy: -Math.random() * 11 - 3, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5,
        r: Math.random() * 6, vr: (Math.random() - .5) * .35, col: colors[(Math.random() * colors.length) | 0] };
    });
    const t0 = performance.now();
    (function loop(now) {
      c.clearRect(0, 0, cv.width, cv.height);
      let alive = 0;
      P.forEach(function (p) {
        p.vy += .3; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= .99;
        if (p.y < cv.height + 20) {
          alive++;
          c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
        }
      });
      if (alive && now - t0 < 3500) requestAnimationFrame(loop);
      else { cv.remove(); confettiBusy = false; }
    })(t0);
  }

  function wrapToast() {
    const orig = window.showRefreshToast;
    if (typeof orig !== 'function' || orig._kx) return;
    const wrapped = function (title) {
      const r = orig.apply(this, arguments);
      try { if (WIN.test(String(title || ''))) confetti(); } catch (e) { /* dekoratif */ }
      return r;
    };
    wrapped._kx = true;
    window.showRefreshToast = wrapped;
  }

  /* ---------- Mulai ---------- */
  function init() {
    wrapToast();
    watchEmpty();
    refreshWeather();
  }

  window.PerdinKuKarakter = { confetti: confetti, refreshWeather: refreshWeather };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('perdinku:modules-ready', init);
  setInterval(function () { paintWeather(); watchEmpty(); }, 60000);
  setInterval(refreshWeather, WX_TTL);
})();
