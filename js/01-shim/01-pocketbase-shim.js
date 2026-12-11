// =====================================================================
// PERDINKU 2026 - LAPISAN PENGHUBUNG POCKETBASE
// Meniru bagian kecil dari antarmuka supabase-js (auth + from() + rpc())
// di atas PocketBase, supaya js/02-supabase/ tidak perlu ditulis ulang.
// Dimuat setelah vendor/pocketbase.umd.js dan sebelum js/02-supabase/.
// =====================================================================
(function () {
  'use strict';

  const SAFE_COL = /^[a-zA-Z0-9_.]+$/;

  // Peta nama tabel Supabase lama -> koleksi PocketBase
  const TABLES = {
    profiles: {
      collection: 'users',
      colIn: { nama_lengkap: 'name', created_at: 'created', updated_at: 'updated' },
      rowOut: (r) => ({
        id: r.id,
        email: r.email || '',
        nama_lengkap: r.name || '',
        role: r.role || 'viewer',
        created_at: fixDate(r.created),
        updated_at: fixDate(r.updated)
      }),
      dataIn: (d) => {
        const o = {};
        if (d.nama_lengkap !== undefined) o.name = d.nama_lengkap;
        if (d.role !== undefined) o.role = d.role;
        return o;
      }
    },
    riwayat_perjadin: {
      collection: 'riwayat_perjadin',
      colIn: { created_at: 'created_at', updated_at: 'updated_at' },
      rowOut: (r) => {
        const o = { ...r };
        delete o.collectionId; delete o.collectionName;
        o.created_at = fixDate(o.created_at || o.created);
        o.updated_at = fixDate(o.updated_at || o.updated);
        return o;
      },
      dataIn: (d) => {
        const o = { ...d };
        // diisi otomatis oleh server
        delete o.updated_at; delete o.created_at; delete o.id;
        delete o.created; delete o.updated;
        // relasi harus berupa id pengguna yang valid atau kosong
        if (!o.created_by) delete o.created_by;
        return o;
      }
    },
    riwayat_bbm: {
      collection: 'riwayat_bbm',
      colIn: { created_at: 'created_at', updated_at: 'updated_at' },
      rowOut: (r) => {
        const o = { ...r };
        delete o.collectionId; delete o.collectionName;
        o.created_at = fixDate(o.created_at || o.created);
        o.updated_at = fixDate(o.updated_at || o.updated);
        return o;
      },
      dataIn: (d) => {
        const o = { ...d };
        delete o.updated_at; delete o.created_at; delete o.id;
        delete o.created; delete o.updated;
        if (!o.created_by) delete o.created_by;
        return o;
      }
    }
  };

  // PocketBase memakai "2026-11-25 09:00:00.000Z"; Safari butuh format ISO
  function fixDate(s) {
    return (typeof s === 'string') ? s.replace(' ', 'T') : s;
  }

  function errOut(e) {
    const status = (e && e.status) || 0;
    let msg = (e && e.response && e.response.message) || (e && e.message) || 'Terjadi kesalahan';
    const data = e && e.response && e.response.data;
    if (data && typeof data === 'object') {
      const first = Object.values(data)[0];
      if (first && first.message) msg = first.message;
    }
    if (msg === 'Something went wrong.') {
      if (status === 0 || status === 502 || status === 503 || status === 530) {
        msg = `Koneksi ke server database terputus sementara (HTTP ${status || 'Network'}). Silakan coba lagi sebentar lagi.`;
      }
    }
    return { message: msg, status, code: (e && e.response && e.response.code) || status };
  }

  function makeClient(baseUrl) {
    let targetUrl = baseUrl;
    if (!targetUrl || targetUrl.includes('supabase.co')) {
      const host = (typeof window !== 'undefined' && window.location && window.location.hostname) || '';
      const useSameOrigin = host.includes('thearchiver.my.id') || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
      targetUrl = useSameOrigin
        ? window.location.origin
        : 'https://perdinku.thearchiver.my.id';
    }
    const pb = new window.PocketBase(targetUrl);
    pb.autoCancellation(false); // aplikasi sering memanggil paralel

    const listeners = [];
    let recoveryToken = null;

    // Verifikasi email baru berfungsi bila server punya SMTP (PocketBase: Settings > Mail).
    // Selama SMTP belum diatur, biarkan MATI supaya email verifikasi tidak dikirim; akun baru
    // otomatis bertanda verified di server dan diarahkan ke halaman login setelah daftar.
    // Hidupkan dengan menaruh <script>window.PERDINKU_REQUIRE_EMAIL_VERIFICATION = true;</script>
    // di index.html sebelum pb-shim.js, setelah SMTP dites dan trigger auto-verify dicabut.
    const requireVerify = () => window.PERDINKU_REQUIRE_EMAIL_VERIFICATION === true;

    function userOut(r) {
      if (!r) return null;
      const defaultRole = (r.email === 'aqyunmaulidin@gmail.com') ? 'admin' : 'viewer';
      return {
        id: r.id,
        email: r.email,
        user_metadata: { full_name: r.name || '', role: r.role || defaultRole },
        identities: [{}]
      };
    }
    function sessionOut() {
      if (!pb.authStore.isValid || !pb.authStore.record) return null;
      return { user: userOut(pb.authStore.record), access_token: pb.authStore.token };
    }
    function emit(event, session) {
      listeners.slice().forEach((cb) => {
        try { cb(event, session); } catch (e) { console.warn('auth listener error', e); }
      });
    }

    // Akun baru belum punya peran: aktif tetapi menunggu admin memberi hak akses
    let pendingShown = false;
    function notifyPending() {
      const r = pb.authStore.record;
      if (!r || r.role || pendingShown) return;
      pendingShown = true;
      setTimeout(() => {
        if (typeof window.showRefreshToast === 'function') {
          window.showRefreshToast('Menunggu persetujuan admin', 'Akun Anda sudah aktif, tetapi belum diberi hak akses. Hubungi admin agar dibukakan akses.');
        }
      }, 1500);
    }

    // Tautan reset kata sandi atau verifikasi email dari email:
    try {
      const h = new URLSearchParams((window.location.hash || '').replace(/^#\??/, ''));
      const s = new URLSearchParams((window.location.search || '').replace(/^\??/, ''));
      const token = h.get('token') || s.get('token');
      const type = h.get('type') || s.get('type');
      if (type === 'recovery' && token) recoveryToken = token;
      if ((type === 'verify' || type === 'verification') && token) {
        pb.collection('users').confirmVerification(token).then(() => {
          try {
            window.history.replaceState(null, '', window.location.pathname);
          } catch (e) {}
          setTimeout(() => {
            if (typeof window.showRefreshToast === 'function') {
              window.showRefreshToast('Email Terverifikasi', 'Email Anda telah berhasil diverifikasi! Silakan masuk ke akun Anda.');
            }
            const alertEl = document.getElementById('gateLoginAlert') || document.getElementById('authLoginAlert');
            if (alertEl && typeof window.showAuthAlert === 'function') {
              window.showAuthAlert(alertEl, 'success', '✅ Email Anda telah berhasil diverifikasi! Silakan masuk menggunakan kata sandi Anda.');
            }
          }, 400);
        }).catch((err) => {
          console.warn('Gagal konfirmasi verifikasi email:', err);
          setTimeout(() => {
            const alertEl = document.getElementById('gateLoginAlert') || document.getElementById('authLoginAlert');
            if (alertEl && typeof window.showAuthAlert === 'function') {
              window.showAuthAlert(alertEl, 'error', 'Tautan verifikasi email sudah kedaluwarsa atau tidak valid. Silakan coba masuk atau minta kirim ulang verifikasi.');
            }
          }, 400);
        });
      }
    } catch (e) { /* abaikan */ }

    function jwtEmail(tok) {
      try {
        const p = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return p.email || null;
      } catch (e) { return null; }
    }

    const auth = {
      async getSession() {
        if (pb.authStore.isValid) {
          try { await pb.collection('users').authRefresh(); } catch (e) {
            if (e && (e.status === 401 || e.status === 403 || e.status === 404)) pb.authStore.clear();
          }
        }
        notifyPending();
        return { data: { session: sessionOut() }, error: null };
      },
      onAuthStateChange(cb) {
        listeners.push(cb);
        setTimeout(() => {
          cb('INITIAL_SESSION', sessionOut());
          if (recoveryToken) cb('PASSWORD_RECOVERY', null);
        }, 0);
        return { data: { subscription: { unsubscribe() {
          const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1);
        } } } };
      },
      async signInWithPassword({ email, password }) {
        try {
          await pb.collection('users').authWithPassword(email, password);
          const r = pb.authStore.record;
          // Pengecekan keamanan verifikasi email:
          // Jika akun belum diverifikasi, tolak login dan minta konfirmasi email
          if (requireVerify() && r && r.verified === false) {
            pb.authStore.clear();
            return {
              data: { user: null, session: null },
              error: {
                message: `Email belum dikonfirmasi. Harap periksa kotak masuk (inbox atau spam) di email Anda (${email}) dan klik tautan verifikasi sebelum masuk.`,
                isUnverified: true,
                email
              }
            };
          }
          const session = sessionOut();
          notifyPending();
          emit('SIGNED_IN', session);
          return { data: { user: session.user, session }, error: null };
        } catch (e) {
          const status = e && e.status;
          return {
            data: { user: null, session: null },
            error: { message: (status === 400 || status === 401) ? 'Invalid login credentials' : errOut(e).message, status }
          };
        }
      },
      async signUp({ email, password, options }) {
        const full = (options && options.data && options.data.full_name) || '';
        let rec = null;
        try {
          // role sengaja tidak dikirim: akun baru menunggu admin memberi peran
          rec = await pb.collection('users').create({
            email, password, passwordConfirm: password, name: full, emailVisibility: true
          });
          // Kirim email verifikasi ke pengguna hanya bila verifikasi email dihidupkan
          if (requireVerify()) {
            try {
              await pb.collection('users').requestVerification(email);
            } catch (vErr) {
              console.warn('requestVerification notice:', vErr);
            }
          }
        } catch (e) {
          const d = e && e.response && e.response.data;
          if (d && d.email) {
            return { data: { user: null, session: null }, error: { message: 'User already registered', status: 422, code: 'user_already_exists' } };
          }
          return { data: { user: null, session: null }, error: errOut(e) };
        }
        // Jangan auto-login setelah pendaftaran: bersihkan sesi dan arahkan ke halaman login dulu
        pb.authStore.clear();
        return { data: { user: userOut(rec), session: null }, error: null };
      },
      async resendVerificationEmail(email) {
        try {
          await pb.collection('users').requestVerification(email);
          return { data: {}, error: null };
        } catch (e) {
          return { data: null, error: errOut(e) };
        }
      },
      async signOut() {
        pb.authStore.clear();
        pendingShown = false;
        emit('SIGNED_OUT', null);
        return { error: null };
      },
      async resetPasswordForEmail(email) {
        try {
          await pb.collection('users').requestPasswordReset(email);
          return { data: {}, error: null };
        } catch (e) {
          return { data: null, error: errOut(e) };
        }
      },
      async updateUser({ password }) {
        if (recoveryToken) {
          try {
            const email = jwtEmail(recoveryToken);
            await pb.collection('users').confirmPasswordReset(recoveryToken, password, password);
            recoveryToken = null;
            if (email) {
              const r = await auth.signInWithPassword({ email, password });
              if (r.error) return { data: null, error: r.error };
              return { data: { user: r.data.user }, error: null };
            }
            return { data: { user: null }, error: null };
          } catch (e) {
            return { data: null, error: errOut(e) };
          }
        }
        return { data: null, error: { message: 'Ubah kata sandi saat sudah login belum tersedia. Gunakan "Lupa Kata Sandi".' } };
      }
    };

    // ---- Query builder gaya supabase-js ----
    class Query {
      constructor(table) {
        this.tbl = TABLES[table];
        this.tblName = table;
        this.op = 'select';
        this.filters = [];
        this.sortBy = null;
        this.max = null;
        this.body = null;
        this.wantRows = false;
        this.mode = 'many'; // many | single | maybe
      }
      col(c) {
        if (!SAFE_COL.test(c)) throw new Error('Nama kolom tidak valid: ' + c);
        return this.tbl.colIn[c] || c;
      }
      select() { if (this.op !== 'select') this.wantRows = true; return this; }
      eq(c, v) { this.filters.push([this.col(c), '=', v]); return this; }
      // ilike dipakai untuk cek email: dibandingkan persis, tapi tak peka huruf besar/kecil
      ilike(c, v) { this.filters.push([this.col(c) + ':lower', '=', String(v).toLowerCase()]); return this; }
      contains(c, obj) {
        const base = this.col(c);
        Object.keys(obj || {}).forEach((k) => {
          if (!SAFE_COL.test(k)) throw new Error('Kunci JSON tidak valid');
          this.filters.push([base + '.' + k, '=', obj[k]]);
        });
        return this;
      }
      order(c, o) { this.sortBy = ((o && o.ascending === false) ? '-' : '') + this.col(c); return this; }
      limit(n) { this.max = n; return this; }
      maybeSingle() { this.mode = 'maybe'; return this; }
      single() { this.mode = 'single'; return this; }
      insert(d) { this.op = 'insert'; this.body = d; return this; }
      update(d) { this.op = 'update'; this.body = d; return this; }
      delete() { this.op = 'delete'; return this; }

      filterStr() {
        if (!this.filters.length) return { expr: '', params: {} };
        const params = {};
        const parts = this.filters.map((f, i) => { params['p' + i] = f[2]; return f[0] + ' ' + f[1] + ' {:p' + i + '}'; });
        return { expr: pb.filter(parts.join(' && '), params) };
      }
      shape(rows) {
        const out = rows.map((r) => this.tbl.rowOut(r));
        if (this.mode === 'many') return out;
        if (out.length === 0) {
          if (this.mode === 'single') throw Object.assign(new Error('JSON object requested, multiple (or no) rows returned'), { status: 406 });
          return null;
        }
        return out[0];
      }
      async run() {
        const coll = pb.collection(this.tbl.collection);
        const { expr } = this.filterStr();
        if (this.op === 'select') {
          const opts = { filter: expr, sort: this.sortBy || undefined };
          let rows;
          if (this.mode !== 'many' || this.max) {
            const res = await coll.getList(1, this.max || 1, opts);
            rows = res.items;
          } else {
            rows = await coll.getFullList({ ...opts, batch: 200 });
          }
          return this.shape(rows);
        }
        if (this.op === 'insert') {
          const rec = await coll.create(this.tbl.dataIn(this.body));
          return this.wantRows ? [this.tbl.rowOut(rec)] : null;
        }
        // update / delete: cari baris target dulu
        const idf = this.filters.find((f) => f[0] === 'id' && f[1] === '=');
        let ids;
        if (idf && this.filters.length === 1) ids = [idf[2]];
        else ids = (await coll.getFullList({ filter: expr, fields: 'id', batch: 200 })).map((r) => r.id);
        const out = [];
        for (const id of ids) {
          if (this.op === 'update') {
            const rec = await coll.update(id, this.tbl.dataIn(this.body));
            out.push(this.tbl.rowOut(rec));
          } else {
            await coll.delete(id);
          }
        }
        return this.op === 'update' && this.wantRows ? out : null;
      }
      then(resolve, reject) {
        return this.run().then(
          (data) => ({ data, error: null }),
          (e) => ({ data: null, error: errOut(e) })
        ).then(resolve, reject);
      }
    }

    return {
      auth,
      from(table) {
        if (!TABLES[table]) throw new Error('Tabel tidak dikenal: ' + table);
        return new Query(table);
      },
      async rpc(name, args) {
        if (name === 'admin_set_user_role') {
          try {
            const rec = await pb.collection('users').update(args.target_user_id, { role: args.new_role });
            return { data: { success: true, id: rec.id, email: rec.email, role: rec.role }, error: null };
          } catch (e) {
            return { data: null, error: errOut(e) };
          }
        }
        return { data: null, error: { message: 'Fungsi tidak dikenal: ' + name } };
      },
      _pb: pb
    };
  }

  // js/02-supabase/ memanggil window.supabase.createClient(url, key, opts)
  window.supabase = {
    createClient(url) { return makeClient(url || window.location.origin); }
  };
})();
