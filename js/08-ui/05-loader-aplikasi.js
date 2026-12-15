// =====================================================================
// TAB LAZY LOADING
// =====================================================================
let pageLoaderTimer = null;
let pageLoaderSafetyTimer = null;

function hidePageLoader() {
  const loader = document.getElementById('pageLoader');
  if (loader) {
    loader.classList.remove('is-active');
  }
}

function showPageTransitionLoader(targetName, onSwitch) {
  const loader = document.getElementById('pageLoader');
  const textEl = document.getElementById('pageLoaderText');

  if (textEl) {
    const meta = (typeof tabMeta !== 'undefined' && tabMeta[targetName]) ? tabMeta[targetName] : null;
    const pageName = meta ? meta[0] : 'Halaman';
    textEl.textContent = `Memuat ${pageName}...`;
  }

  if (!loader) {
    if (onSwitch) {
      try { onSwitch(); } catch (e) { console.error('Error on tab switch:', e); }
    }
    return;
  }

  loader.classList.add('is-active');

  if (pageLoaderTimer) clearTimeout(pageLoaderTimer);
  if (pageLoaderSafetyTimer) clearTimeout(pageLoaderSafetyTimer);

  // Safety hard timeout (1.2 detik): Garansi 100% loader tidak pernah stuck di layar
  pageLoaderSafetyTimer = setTimeout(() => {
    hidePageLoader();
  }, 1200);

  pageLoaderTimer = setTimeout(() => {
    try {
      if (onSwitch) onSwitch();
    } catch (err) {
      console.error('Error during tab switch execution:', err);
    } finally {
      setTimeout(() => {
        hidePageLoader();
      }, 100);
    }
  }, 350);
}

function triggerTabProgress(callback) {
  const bar = document.getElementById('tabProgress');
  if (!bar) {
    if (callback) callback();
    return;
  }
  bar.classList.remove('is-done');
  bar.classList.add('is-loading');

  setTimeout(() => {
    if (callback) callback();
    bar.classList.remove('is-loading');
    bar.classList.add('is-done');
    setTimeout(() => {
      bar.classList.remove('is-done');
    }, 450);
  }, 220);
}

