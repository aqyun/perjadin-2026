/**
 * Dashboard helpers for the executive overview.
 */

(function () {
  'use strict';

  function getCurrentUser() {
    return window.currentAuthUser || (typeof getCurrentAuthUser === 'function' ? getCurrentAuthUser() : null);
  }

  function resolveCurrentUserName() {
    const user = getCurrentUser();
    const name = String(user?.nama || '').trim();
    if (name) return name;

    const emailName = String(user?.email || '').split('@')[0].trim();
    return emailName || 'Pengguna';
  }

  function resolveCurrentUserRole() {
    const user = getCurrentUser();
    if (!user) return { label: 'Belum Masuk', class: 'role-badge-default' };

    const userRole = String(user.role || '').trim();
    const role = userRole.toLowerCase();
    if (role === 'admin') return { label: 'Administrator', class: 'role-badge-admin' };
    if (role === 'operator' || role === 'editor') return { label: 'Operator Pengelola', class: 'role-badge-operator' };
    if (role === 'viewer') return { label: 'Viewer', class: 'role-badge-viewer' };
    return { label: userRole || 'Belum ditetapkan', class: 'role-badge-default' };
  }

  function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }

  function animateNumberCount(element, target, duration = 800) {
    if (!element) return;
    const targetNum = parseInt(target, 10);
    if (isNaN(targetNum) || targetNum === 0) {
      element.textContent = '0';
      return;
    }

    const startTime = performance.now();
    function update(nowTime) {
      const progress = Math.min((nowTime - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      element.textContent = Math.round(targetNum * easedProgress);
      if (progress < 1) requestAnimationFrame(update);
      else element.textContent = targetNum;
    }
    requestAnimationFrame(update);
  }

  function updateDashboardExecutiveUserAndStats() {
    const nameElement = document.getElementById('dashUserName');
    const rolePillElement = document.getElementById('dashUserRolePill');
    const roleTextElement = document.getElementById('dashUserRoleText');

    const userRole = resolveCurrentUserRole();
    if (nameElement) nameElement.textContent = resolveCurrentUserName();
    if (roleTextElement) roleTextElement.textContent = userRole.label;
    if (rolePillElement) rolePillElement.className = `dash-role-pill ${userRole.class}`;

    const greetingElement = document.getElementById('dashGreetingTime');
    if (greetingElement) greetingElement.textContent = getTimeGreeting();
  }

  function triggerKpiCountAnimations() {
    ['kpiCountDiproses', 'kpiCountDicairkan', 'kpiCountTotal'].forEach(id => {
      const element = document.getElementById(id);
      if (!element || !element.textContent) return;
      const value = parseInt(element.textContent, 10);
      if (!isNaN(value) && value > 0) animateNumberCount(element, value, 750);
    });
  }

  function formatTwoToneRupiahHtml(amount) {
    const num = Math.max(0, Math.round(Number(amount) || 0));
    const formatted = num.toLocaleString('id-ID');
    const lastDot = formatted.lastIndexOf('.');
    if (lastDot > 0) {
      const mainPart = formatted.slice(0, lastDot);
      const tailPart = formatted.slice(lastDot);
      return `<span class="amt-prefix">Rp</span><strong>${mainPart}</strong><span class="amt-tail">${tailPart}</span>`;
    }
    return `<span class="amt-prefix">Rp</span><strong>${formatted}</strong>`;
  }

  function updateDribbbleDashboardWidgets(stats = {}) {
    const list = Array.isArray(stats.list) ? stats.list : [];
    const totalAll = Number(stats.totalAll) || 0;
    const totalDiproses = Number(stats.totalDiproses) || 0;
    const totalDicairkan = Number(stats.totalDicairkan) || 0;
    const pct = Number(stats.pct) || 0;
    const sumNominalDicairkan = Number(stats.sumNominalDicairkan) || 0;
    const countLS = Number(stats.countLS) || 0;
    const countBBM = Number(stats.countBBM) || 0;
    const countKKP = Number(stats.countKKP) || 0;
    const fmt = (n) => (typeof rp === 'function' ? rp(n) : 'Rp ' + Number(n || 0).toLocaleString('id-ID'));

    const heroAmtEl = document.getElementById('dashHeroTotalDicairkan');
    if (heroAmtEl) heroAmtEl.innerHTML = formatTwoToneRupiahHtml(sumNominalDicairkan);

    const heroPctEl = document.getElementById('dashHeroPctBadge');
    if (heroPctEl) heroPctEl.innerHTML = `&#8593; ${pct}% tuntas`;

    const heroSubEl = document.getElementById('dashHeroSubText');
    if (heroSubEl) heroSubEl.textContent = `${totalDicairkan} dari ${totalAll} berkas selesai dicairkan`;

    const sparkEl = document.getElementById('dashHeroSparkMarker');
    if (sparkEl) sparkEl.textContent = `${totalAll} Berkas`;

    let sumLS = 0;
    let sumKKP = 0;
    let sumBBM = 0;
    list.forEach(item => {
      if (!item) return;
      const val = Number(item.totalBiaya) || 0;
      if (item.recordType === 'bbm') {
        sumBBM += val;
      } else {
        const raw = item.metodePembayaran || item.draft?.fields?.metodePembayaran || item.draft?.fields?.lk_metodePembayaran || 'LS';
        if (String(raw).trim().toUpperCase() === 'KKP') sumKKP += val;
        else sumLS += val;
      }
    });

    const setElText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setElText('dashHoldSubLS', `${countLS} berkas tercatat`);
    setElText('dashHoldValLS', fmt(sumLS));
    setElText('dashHoldSubKKP', `${countKKP} berkas non-tunai`);
    setElText('dashHoldValKKP', fmt(sumKKP));
    setElText('dashHoldSubBBM', `${countBBM} berkas SPBU`);
    setElText('dashHoldValBBM', fmt(sumBBM));
    setElText('dashHoldSubProc', totalDiproses > 0 ? 'Verifikasi Satker' : 'Semua tuntas');
    setElText('dashHoldValProc', `${totalDiproses} Berkas`);

    // Portfolio Donut Ring (r = 36 => circumference = 226.195)
    const C = 226.195;
    const segLS = document.getElementById('donutSegLS');
    const segKKP = document.getElementById('donutSegKKP');
    const segBBM = document.getElementById('donutSegBBM');
    const totalSeg = countLS + countKKP + countBBM;
    if (segLS && segKKP && segBBM) {
      if (totalSeg > 0) {
        const lenLS = (countLS / totalSeg) * C;
        const lenKKP = (countKKP / totalSeg) * C;
        const lenBBM = (countBBM / totalSeg) * C;
        segLS.setAttribute('stroke-dasharray', `${lenLS.toFixed(2)} ${C}`);
        segLS.setAttribute('stroke-dashoffset', '0');
        segKKP.setAttribute('stroke-dasharray', `${lenKKP.toFixed(2)} ${C}`);
        segKKP.setAttribute('stroke-dashoffset', (-lenLS).toFixed(2));
        segBBM.setAttribute('stroke-dasharray', `${lenBBM.toFixed(2)} ${C}`);
        segBBM.setAttribute('stroke-dashoffset', (-(lenLS + lenKKP)).toFixed(2));
      } else {
        segLS.setAttribute('stroke-dasharray', `0 ${C}`);
        segKKP.setAttribute('stroke-dasharray', `0 ${C}`);
        segBBM.setAttribute('stroke-dasharray', `0 ${C}`);
      }
    }

    const pctLS = totalSeg > 0 ? Math.round((countLS / totalSeg) * 100) : 0;
    const pctKKP = totalSeg > 0 ? Math.round((countKKP / totalSeg) * 100) : 0;
    const pctBBM = totalSeg > 0 ? Math.max(0, 100 - pctLS - pctKKP) : 0;
    setElText('dashDonutTotal', String(totalAll));
    setElText('legendPctLS', `LS ${pctLS}%`);
    setElText('legendPctKKP', `KKP ${pctKKP}%`);
    setElText('legendPctBBM', `BBM ${pctBBM}%`);
  }

  function initDashboardExecutive() {
    updateDashboardExecutiveUserAndStats();
    setTimeout(triggerKpiCountAnimations, 200);
  }

  window.initDashboardExecutive = initDashboardExecutive;
  window.updateDashboardExecutiveUserAndStats = updateDashboardExecutiveUserAndStats;
  window.updateDribbbleDashboardWidgets = updateDribbbleDashboardWidgets;
  window.animateNumberCount = animateNumberCount;
  window.triggerKpiCountAnimations = triggerKpiCountAnimations;
  window.addEventListener('perdinku:auth-user-changed', updateDashboardExecutiveUserAndStats);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboardExecutive);
  } else {
    setTimeout(initDashboardExecutive, 60);
  }
})();
