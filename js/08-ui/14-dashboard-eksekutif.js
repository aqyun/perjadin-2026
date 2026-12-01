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

  function initDashboardExecutive() {
    updateDashboardExecutiveUserAndStats();
    setTimeout(triggerKpiCountAnimations, 200);
  }

  window.initDashboardExecutive = initDashboardExecutive;
  window.updateDashboardExecutiveUserAndStats = updateDashboardExecutiveUserAndStats;
  window.animateNumberCount = animateNumberCount;
  window.triggerKpiCountAnimations = triggerKpiCountAnimations;
  window.addEventListener('perdinku:auth-user-changed', updateDashboardExecutiveUserAndStats);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboardExecutive);
  } else {
    setTimeout(initDashboardExecutive, 60);
  }
})();
