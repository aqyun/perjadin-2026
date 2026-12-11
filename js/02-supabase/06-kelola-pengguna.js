// =====================================================================
// KELOLA PENGGUNA & HAK AKSES (ADMIN ONLY)
// =====================================================================

let cachedUserProfiles = [];

function openUserManagementModal() {
  const overlay = document.getElementById('userMgmtOverlay');
  if (!overlay) return;
  overlay.classList.add('is-open');
  loadUserManagementList();
}

function closeUserManagementModal() {
  const overlay = document.getElementById('userMgmtOverlay');
  if (overlay) overlay.classList.remove('is-open');
}

function closeUserMgmtModal() {
  closeUserManagementModal();
}

function handleUserMgmtBackdrop(event) {
  if (event.target.id === 'userMgmtOverlay') {
    closeUserManagementModal();
  }
}

function updateUserStats(users) {
  const totalEl = document.getElementById('statTotalUsers');
  const adminEl = document.getElementById('statAdminUsers');
  const operatorEl = document.getElementById('statOperatorUsers');
  const viewerEl = document.getElementById('statViewerUsers');
  if (!totalEl) return;

  const total = (users || []).length;
  const adminCount = (users || []).filter(u => (u.role || '').toLowerCase() === 'admin').length;
  const operatorCount = (users || []).filter(u => ['operator', 'editor'].includes((u.role || '').toLowerCase())).length;
  const viewerCount = Math.max(0, total - adminCount - operatorCount);

  totalEl.textContent = total;
  if (adminEl) adminEl.textContent = adminCount;
  if (operatorEl) operatorEl.textContent = operatorCount;
  if (viewerEl) viewerEl.textContent = viewerCount;
}

async function loadUserManagementList() {
  const container = document.getElementById('userMgmtList');
  const alertEl = document.getElementById('userMgmtAlert');
  if (!container) return;

  if (alertEl) alertEl.style.display = 'none';
  container.innerHTML = `
    <div class="user-mgmt-loading">
      <div class="user-mgmt-spinner"></div>
      <span>Memuat data pengguna dari server...</span>
    </div>
  `;

  const client = getSupabaseClient();
  if (!client) {
    container.innerHTML = '<div class="user-mgmt-empty">Server database PerdinKu belum terhubung. Muat ulang halaman dan coba lagi.</div>';
    return;
  }

  try {
    let { data, error } = await client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });

    // Jika pengurutan created_at ditolak server, coba ulang tanpa order
    if (error && error.status === 400) {
      const retry = await client.from('profiles').select('*');
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    cachedUserProfiles = data || [];
    renderUserManagementRows(cachedUserProfiles);
    updateUserStats(cachedUserProfiles);
  } catch (err) {
    console.error('Gagal mengambil daftar pengguna:', err);

    const currentUser = getCurrentAuthUser();
    const fallbackUsers = currentUser ? [{
      id: currentUser.id,
      email: currentUser.email,
      nama_lengkap: currentUser.nama || 'Admin PerdinKu',
      role: currentUser.role || 'admin'
    }] : [];

    cachedUserProfiles = fallbackUsers;
    const rawMsg = String((err && err.message) || 'Gagal terhubung ke server');
    const detailMsg = rawMsg === 'Something went wrong.'
      ? 'Koneksi ke server database (https://perdinku.thearchiver.my.id) sedang terputus atau sesi perlu diperbarui. Klik "Segarkan" atau masuk ulang.'
      : rawMsg;

    container.innerHTML = `<div class="user-mgmt-empty text-danger">Gagal memuat daftar pengguna: ${escapeAttrSafe(detailMsg)}</div>`;
    if (fallbackUsers.length) {
      const fallbackListWrap = document.createElement('div');
      fallbackListWrap.innerHTML = generateUserRowsHtml(fallbackUsers);
      container.appendChild(fallbackListWrap);
    }
    updateUserStats(fallbackUsers);
  }
}

function escapeAttrSafe(str) {
  if (typeof escapeHtml === 'function') return escapeHtml(str);
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getRoleMeta(rawRole) {
  const r = String(rawRole || 'viewer').toLowerCase().trim();
  if (r === 'admin') {
    return {
      key: 'admin',
      label: 'ADMIN',
      fullName: 'ADMIN (Akses Penuh)',
      badgeClass: 'badge-role-admin',
      selectClass: 'select-role-admin'
    };
  }
  if (r === 'operator' || r === 'editor') {
    return {
      key: 'operator',
      label: 'OPERATOR',
      fullName: 'OPERATOR (Buat & Update Progres)',
      badgeClass: 'badge-role-operator',
      selectClass: 'select-role-operator'
    };
  }
  return {
    key: 'viewer',
    label: 'VIEWER',
    fullName: 'VIEWER (Hanya Dashboard)',
    badgeClass: 'badge-role-viewer',
    selectClass: 'select-role-viewer'
  };
}

function applyUserRowRoleVisual(userId, roleValue, selectEl) {
  const meta = getRoleMeta(roleValue);
  const safeId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(String(userId)) : String(userId);
  const rowEl = document.querySelector(`.user-mgmt-row[data-user-id="${safeId}"]`);
  if (rowEl) {
    const roleWrap = rowEl.querySelector('.user-mgmt-role-wrap');
    if (roleWrap) {
      roleWrap.innerHTML = `<span class="${meta.badgeClass}">${meta.label}</span>`;
    }
    const sel = selectEl || rowEl.querySelector('.user-role-select');
    if (sel) {
      sel.value = meta.key;
      sel.classList.remove('select-role-admin', 'select-role-operator', 'select-role-viewer');
      sel.classList.add(meta.selectClass);
    }
  } else if (selectEl) {
    selectEl.value = meta.key;
    selectEl.classList.remove('select-role-admin', 'select-role-operator', 'select-role-viewer');
    selectEl.classList.add(meta.selectClass);
  }
}

function filterUserManagementList() {
  const q = String(document.getElementById('userMgmtSearch')?.value || '').trim().toLowerCase();
  const container = document.getElementById('userMgmtList');
  if (!container) return;
  if (!q) {
    renderUserManagementRows(cachedUserProfiles);
    return;
  }
  const filtered = cachedUserProfiles.filter(u => {
    return (u.nama_lengkap || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
  });
  container.innerHTML = generateUserRowsHtml(filtered);
  updateUserStats(cachedUserProfiles);
}

function generateUserRowsHtml(users) {
  if (!users || users.length === 0) {
    return '<div class="user-mgmt-empty">Tidak ada pengguna yang cocok dengan pencarian.</div>';
  }

  const currentUser = getCurrentAuthUser();

  return users.map(u => {
    const isRootAdmin = ['aqyunrm@gmail.com', 'aqyun.maulidin@pkp.go.id'].includes((u.email || '').toLowerCase());
    const isSelf = currentUser && (currentUser.id === u.id || (currentUser.email && currentUser.email.toLowerCase() === (u.email || '').toLowerCase()));
    const roleMeta = getRoleMeta(u.role);
    const role = roleMeta.key;
    const isAdm = role === 'admin';
    const isOperator = role === 'operator';
    const roleBadge = `<span class="${roleMeta.badgeClass}">${roleMeta.label}</span>`;

    const rawName = u.nama_lengkap || u.email || 'Pengguna';
    const safeName = escapeAttrSafe(rawName);
    const safeEmail = escapeAttrSafe(u.email || '-');
    const safeId = escapeAttrSafe(u.id);
    const initials = rawName.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'U';

    let actionBtnHtml = '';
    if (isRootAdmin) {
      actionBtnHtml = '<span class="user-mgmt-protected" title="Admin Utama PerdinKu (Hak Akses Penuh Permanen)">👑 Admin Utama</span>';
    } else if (isSelf) {
      actionBtnHtml = '<span class="badge-self-pill" title="Akun Anda yang sedang aktif">Akun Anda</span>';
    } else {
      actionBtnHtml = `
        <select class="user-role-select ${roleMeta.selectClass}"
                data-user-id="${safeId}"
                data-user-email="${escapeAttrSafe(u.email || '')}"
                onchange="updateUserRole(this.dataset.userId, this.dataset.userEmail, this.value, this)"
                title="Ubah peran pengguna">
          <option value="viewer" ${role === 'viewer' ? 'selected' : ''}>Viewer (Hanya Dashboard)</option>
          <option value="operator" ${isOperator ? 'selected' : ''}>Operator (Buat &amp; Update Progres)</option>
          <option value="admin" ${isAdm ? 'selected' : ''}>Admin (Akses Penuh)</option>
        </select>
      `;
    }

    return `
      <div class="user-mgmt-row" data-user-id="${safeId}">
        <div class="user-mgmt-avatar" title="${safeName}">${initials}</div>
        <div class="user-mgmt-info">
          <div class="user-mgmt-name-wrap">
            <strong class="user-mgmt-name">${safeName}</strong>
            ${isSelf ? '<span class="badge-self-pill">Anda</span>' : ''}
          </div>
          <span class="user-mgmt-email">${safeEmail}</span>
        </div>
        <div class="user-mgmt-role-wrap">
          ${roleBadge}
        </div>
        <div class="user-mgmt-action-wrap">
          ${actionBtnHtml}
        </div>
      </div>
    `;
  }).join('');
}

function renderUserManagementRows(users) {
  const container = document.getElementById('userMgmtList');
  if (!container) return;
  container.innerHTML = generateUserRowsHtml(users);
  updateUserStats(cachedUserProfiles.length ? cachedUserProfiles : users);
}

async function updateUserRole(userId, userEmail, newRole, selectEl) {
  const client = getSupabaseClient();
  if (!client || !isCurrentUserAdmin()) {
    alert('Hanya Admin yang berhak mengubah peran pengguna.');
    filterUserManagementList();
    return;
  }

  const targetMeta = getRoleMeta(newRole);
  const targetRole = targetMeta.key;
  const targetUser = cachedUserProfiles.find(u => String(u.id) === String(userId));
  const previousRole = targetUser ? getRoleMeta(targetUser.role).key : 'viewer';

  // Auto-update instan di UI (nama badge, warna badge, warna dropdown, dan counter statistik)
  if (targetUser) targetUser.role = targetRole;
  applyUserRowRoleVisual(userId, targetRole, selectEl);
  updateUserStats(cachedUserProfiles);

  const alertEl = document.getElementById('userMgmtAlert');
  if (alertEl) {
    alertEl.style.display = 'none';
    alertEl.innerHTML = '';
  }

  if (selectEl) selectEl.disabled = true;

  try {
    let updateSuccess = false;
    let verifiedRow = null;
    let lastErrMsg = '';

    // Cara 1: Update langsung ke tabel profiles dengan .select() untuk memverifikasi baris benar-benar berubah di DB
    try {
      const { data, error } = await client
        .from('profiles')
        .update({ role: targetRole })
        .eq('id', userId)
        .select();

      if (!error && Array.isArray(data) && data.length > 0 && getRoleMeta(data[0].role).key === targetRole) {
        updateSuccess = true;
        verifiedRow = data[0];
      } else if (error) {
        lastErrMsg = error.message;
      } else {
        lastErrMsg = 'Update langsung ditolak kebijakan RLS Supabase (0 baris berubah).';
      }
    } catch (e1) {
      lastErrMsg = e1.message;
    }

    // Cara 2: Jika Cara 1 diblokir RLS, panggil RPC admin_set_user_role (Security Definer)
    if (!updateSuccess) {
      try {
        const { data: rpcRes, error: rpcErr } = await client.rpc('admin_set_user_role', {
          target_user_id: userId,
          new_role: targetRole
        });
        if (!rpcErr && rpcRes && rpcRes.success && getRoleMeta(rpcRes.role).key === targetRole) {
          updateSuccess = true;
          verifiedRow = { ...(targetUser || {}), id: userId, role: rpcRes.role };
        } else if (rpcErr) {
          lastErrMsg = rpcErr.message || lastErrMsg;
        }
      } catch (e2) {
        lastErrMsg = e2.message || lastErrMsg;
      }
    }

    if (!updateSuccess) {
      throw new Error(lastErrMsg || 'Izin RLS / fungsi admin_set_user_role di Supabase belum diaktifkan.');
    }

    // Sinkronkan cache lokal dengan hasil terverifikasi dari database
    if (verifiedRow) {
      const idx = cachedUserProfiles.findIndex(u => String(u.id) === String(userId));
      if (idx !== -1) {
        cachedUserProfiles[idx] = { ...cachedUserProfiles[idx], ...verifiedRow, role: targetRole };
      }
    }

    applyUserRowRoleVisual(userId, targetRole, selectEl);
    updateUserStats(cachedUserProfiles);

    if (typeof showRefreshToast === 'function') {
      showRefreshToast('Hak Akses Diperbarui di Database', `Peran untuk ${userEmail} berhasil disimpan sebagai [${targetMeta.fullName}].`);
    }

    // Jika yang diubah adalah akun pengguna yang sedang login saat ini, perbarui status aktifnya
    if (currentAuthUser && String(currentAuthUser.id) === String(userId)) {
      setCurrentAuthUser({ ...currentAuthUser, role: targetRole });
      if (typeof applyRolePermissions === 'function') applyRolePermissions();
      if (typeof renderAuthWidget === 'function') renderAuthWidget();
    }
  } catch (err) {
    console.error('Gagal memperbarui peran:', err);
    // Kembalikan state & visual ke role sebelumnya di database agar UI selalu jujur
    if (targetUser) targetUser.role = previousRole;
    applyUserRowRoleVisual(userId, previousRole, selectEl);
    updateUserStats(cachedUserProfiles);

    const safeErrMsg = escapeAttrSafe(err.message || 'Gagal memperbarui peran di database.');
    if (alertEl) {
      showAuthAlert(alertEl, 'error', `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <span><strong>Gagal menyimpan ke Supabase:</strong> ${safeErrMsg}</span>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;">Jika belum pernah dijalankan, salin lalu jalankan query SQL perbaikan di <strong>SQL Editor</strong> Supabase:</span>
            <button type="button" class="btn-copy-sql" onclick="copySchemaSqlToClipboard(this)">
              <span>Salin Perintah SQL Perbaikan</span>
            </button>
          </div>
        </div>
      `);
    } else {
      alert(`Gagal mengubah peran: ${err.message}`);
    }
  } finally {
    if (selectEl) selectEl.disabled = false;
  }
}

document.addEventListener('perdinku:modules-ready', initSupabaseAuth, { once: true });

// Export fungsi ke window scope
window.initSupabaseAuth = initSupabaseAuth;
window.getSupabaseClient = getSupabaseClient;
window.isCurrentUserAdmin = isCurrentUserAdmin;
window.isCurrentUserRoleKhusus = isCurrentUserRoleKhusus;
window.canCurrentUserEdit = canCurrentUserEdit;
window.getCurrentAuthUser = getCurrentAuthUser;
window.setCurrentAuthUser = setCurrentAuthUser;
window.renderAuthWidget = renderAuthWidget;
window.toggleUserDropdown = toggleUserDropdown;
window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.switchAuthTab = switchAuthTab;
window.handleAuthLogin = handleAuthLogin;
window.handleAuthSignUp = handleAuthSignUp;
window.authLogout = authLogout;
window.syncTripsFromCloud = syncTripsFromCloud;
window.uploadTripToCloud = uploadTripToCloud;
window.removeTripFromCloud = removeTripFromCloud;
function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPass = input.type === 'password';
  input.type = isPass ? 'text' : 'password';
  if (btnEl) {
    btnEl.classList.toggle('is-visible', isPass);
    btnEl.title = isPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi';
    const useEl = btnEl.querySelector('use');
    if (useEl) {
      useEl.setAttribute('href', isPass ? '#i-eye-off' : '#i-eye');
    }
  }
}

window.togglePasswordVisibility = togglePasswordVisibility;
window.handleAuthForgotPassword = handleAuthForgotPassword;
async function resendVerificationLink(email) {
  if (!email) return;
  const client = getSupabaseClient();
  try {
    if (client && client.auth && typeof client.auth.resendVerificationEmail === 'function') {
      const res = await client.auth.resendVerificationEmail(email);
      if (res && res.error) {
        if (typeof showRefreshToast === 'function') showRefreshToast('Gagal Mengirim', res.error.message || 'Silakan coba lagi nanti.');
        return;
      }
    }
    if (typeof showRefreshToast === 'function') {
      showRefreshToast('Email Terkirim', `Tautan verifikasi baru telah dikirim ke ${email}.`);
    }
  } catch (e) {
    if (typeof showRefreshToast === 'function') {
      showRefreshToast('Gagal Mengirim', 'Silakan coba beberapa saat lagi.');
    }
  }
}

window.resendVerificationLink = resendVerificationLink;
window.openUpdatePasswordModal = openUpdatePasswordModal;
window.closeUpdatePasswordModal = closeUpdatePasswordModal;
window.handleAuthUpdatePassword = handleAuthUpdatePassword;
window.openUserManagementModal = openUserManagementModal;
window.closeUserManagementModal = closeUserManagementModal;
window.closeUserMgmtModal = closeUserMgmtModal;
if (typeof copySchemaSqlToClipboard === 'function') {
  window.copySchemaSqlToClipboard = copySchemaSqlToClipboard;
}
window.handleUserMgmtBackdrop = handleUserMgmtBackdrop;
window.loadUserManagementList = loadUserManagementList;
window.filterUserManagementList = filterUserManagementList;
window.updateUserRole = updateUserRole;
window.lockAuthGate = lockAuthGate;
window.unlockAuthGate = unlockAuthGate;
window.switchGateTab = switchGateTab;
window.handleGateLogin = handleGateLogin;
window.handleGateSignUp = handleGateSignUp;
window.handleGateForgotPassword = handleGateForgotPassword;
