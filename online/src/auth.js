// Online build only: tests/scripts/build-web.mjs --online copies this file over
// webapp/auth.js in online/dist. It keeps window.FCAuth's surface (every page
// and screen calls it the same way) but backs it with server/ instead of a
// local profile list, and adds window.FCCloud, which store.js notifies on every
// write. Device-local, never uploaded: the session marker, the PIN hash, the
// pin-lock flag and the queue of writes not yet acknowledged by the server.

(function () {
  var KEY_PROFILES = 'fc.profiles.v1';         // [cached server profile], so synchronous readers keep working
  var KEY_SESSION  = 'fc.session.v1';
  var KEY_PIN_LOCK = 'fc.pinLocked.v1';
  var KEY_PIN      = 'fc.pin.v1';              // a hash of four digits is the four digits; it stays on this device
  var KEY_REV      = 'fc.cloud.rev';           // users.data_rev at the last hydrate
  var KEY_VERSIONS = 'fc.cloud.versions';      // per-key version last seen from the server
  var KEY_PENDING  = 'fc.cloud.pending';       // key -> queue entry (see FCCloud below); shared by every tab
  var KEY_PENDING_PROFILE = 'fc.cloud.pendingProfile';
  var KEY_OWNER    = 'fc.cloud.owner';         // whose PIN and unsent profile change are on this device; survives sign-out
  var BULK_MAX = 64;
  var HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'FinchOnline' };

  function load(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; }
  }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  function api(method, path, body, extra) {
    var init = { method: method, headers: HEADERS, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) };
    if (extra) for (var key in extra) init[key] = extra[key];
    return fetch(path, init).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try { json = text ? JSON.parse(text) : null; } catch (e) { /* non-JSON error page */ }
        if (!res.ok) {
          var err = new Error((json && json.message) || ('Request failed (' + res.status + ')'));
          err.status = res.status;
          err.code = json && json.error;
          throw err;
        }
        return json;
      });
    }, function () {
      var err = new Error('Cannot reach the server. Check your connection and try again.');
      err.status = 0;
      throw err;
    });
  }

  function hashSha256(s) {
    var enc = new TextEncoder().encode(String(s));
    return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
      var b = new Uint8Array(buf), hex = '';
      for (var i = 0; i < b.length; i++) hex += b[i].toString(16).padStart(2, '0');
      return hex;
    });
  }

  function nowIso() { return new Date().toISOString(); }
  function userId() { var s = load(KEY_SESSION, null); return s ? s.profileId : null; }
  function dataPrefix() { var id = userId(); return id ? 'fc.data.' + id + '.' : null; }
  function cached() { return load(KEY_PROFILES, [])[0] || null; }
  function withPin(p) { return p ? Object.assign({}, p, { pin: load(KEY_PIN, null) }) : null; }

  // Paint the signed-in profile's look before the first frame (same rule as
  // webapp/auth.js): auth.js loads in <head> and the pages carry no data-theme,
  // so the page would otherwise paint the default look until page.js runs.
  (function applyEarlyTheme() {
    var s = load(KEY_SESSION, null), p = cached();
    if (!s || !p || p.id !== s.profileId) return;
    var html = document.documentElement;
    if (p.theme) html.dataset.theme = p.theme;
    if (p.accent) html.dataset.accent = p.accent;
    html.dataset.style = p.style || html.dataset.style || 'glass';
  })();

  function cacheMe(me) {
    var profile = Object.assign({}, me.profile, { id: me.user.id, email: me.user.email });
    var unsent = load(KEY_PENDING_PROFILE, null);
    if (unsent) Object.assign(profile, unsent, { id: me.user.id, email: me.user.email });
    save(KEY_PROFILES, [profile]);
    save(KEY_SESSION, { profileId: me.user.id, loggedInAt: nowIso() });
    save(KEY_OWNER, me.user.id);
    return profile;
  }

  function removeDataKeys(prefix) {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf(prefix) === 0) localStorage.removeItem(k); });
  }
  // Before a table disappears from the device, copy the value of every write
  // the server has not acknowledged into its queue entry, so the account's
  // next sign-in on this device can still push it.
  function keepUnsentValues(prefix) {
    var pending = load(KEY_PENDING, {});
    Object.keys(pending).forEach(function (k) {
      if (k.indexOf(prefix) === 0 && !pending[k].del && pending[k].v === undefined) pending[k].v = load(k, null);
    });
    save(KEY_PENDING, pending);
  }
  // Drop the local copy of this account's tables (sign-out, lost session).
  function wipeDataCache() {
    var p = dataPrefix();
    if (p) { keepUnsentValues(p); removeDataKeys(p); }
    localStorage.removeItem(KEY_VERSIONS);
    localStorage.removeItem(KEY_REV);
  }
  // A different account is taking over this device: drop every cached table,
  // the PIN and the profile patch, but keep other accounts' unsent writes
  // (namespaced by user id, they wait for their owner to sign back in).
  // `dropQueueOf` removes one account's queue as well (account deletion).
  function clearCloudCache(dropQueueOf) {
    keepUnsentValues('fc.data.');
    removeDataKeys('fc.data.');
    [KEY_PENDING_PROFILE, KEY_VERSIONS, KEY_REV, KEY_PIN].forEach(function (k) { localStorage.removeItem(k); });
    if (dropQueueOf) {
      var pending = load(KEY_PENDING, {});
      Object.keys(pending).forEach(function (k) { if (k.indexOf(dropQueueOf) === 0) delete pending[k]; });
      save(KEY_PENDING, pending);
    }
  }
  // Pushes report the server's data_rev. It means "cache is current" only
  // when it is the revision right after the one this device last saw: a gap
  // is another device's write, which the next boot must fetch. With no
  // revision stored (sign-out removes it) there is no cache to call current.
  function noteRev(rev) {
    var seen = load(KEY_REV, null);
    if (seen !== null && rev === seen + 1) save(KEY_REV, rev);
  }
  function clearSession() {
    localStorage.removeItem(KEY_SESSION);
    localStorage.removeItem(KEY_PIN_LOCK);
  }
  function rootPrefix() {
    var inSub = location.pathname.indexOf('/desktop/') >= 0 || location.pathname.indexOf('/mobile/') >= 0;
    return inSub ? '../' : '';
  }
  function onAuthLost() {
    wipeDataCache();
    clearSession();
    location.replace(rootPrefix() + 'login.html');
  }

  // ---- FCAuth ------------------------------------------------------------

  var FCAuth = {
    // login.html / signup.html copy; the server enforces the password floor
    // (validate.js PASSWORD_MIN).
    copy: {
      login: 'Sign in to your Finch account.',
      signup: 'Your data is stored in your Finch account and follows you to any device.',
      passwordMin: 12,
    },

    listProfiles: function () { var p = withPin(cached()); return p ? [p] : []; },
    hasAnyProfile: function () { return !!cached(); },

    currentProfile: function () {
      var s = load(KEY_SESSION, null), p = cached();
      return s && p && p.id === s.profileId ? withPin(p) : null;
    },
    isLoggedIn: function () { return !!this.currentProfile(); },

    isPinLocked: function () {
      var p = this.currentProfile();
      if (!p || !p.pin) return false;
      return load(KEY_PIN_LOCK, false) === true;
    },
    setPinLocked: function (locked) { save(KEY_PIN_LOCK, !!locked); },

    signup: function (data) {
      var initials = (data.name || data.email).split(/\s+/).filter(function (w) { return w.length > 0; }).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
      var profile = {
        name: data.name,
        initials: initials,
        baseCurrency: data.baseCurrency || 'EUR',
        activeCurrencies: data.activeCurrencies || ['EUR', 'USD', 'GBP'],
        createdAt: nowIso(),
        theme: 'dark',
        accent: 'teal',
        density: 'comfortable',
        privacyDefault: false,
        idleLockMinutes: 0,
        startBlurred: false,
        householdId: 'h_' + Date.now(),
      };
      return api('POST', '/api/auth/signup', { email: data.email, password: data.password, profile: profile }).then(function (me) {
        clearCloudCache();
        return withPin(cacheMe(me));
      });
    },

    login: function (email, password) {
      return api('POST', '/api/auth/login', { email: email, password: password }).then(function (me) {
        // Sign-out leaves the PIN and an unsent profile change behind for their
        // owner. Anyone else, or an owner this device cannot name, starts clean.
        var previous = load(KEY_OWNER, null) || userId() || (cached() && cached().id);
        if (previous !== me.user.id) clearCloudCache();
        var p = cacheMe(me);
        save(KEY_PIN_LOCK, !!load(KEY_PIN, null));
        return withPin(p);
      });
    },

    updateProfileById: function (id, patch) { return this.updateProfile(patch); },

    updateProfile: function (patch) {
      var p = cached();
      if (!p) return null;
      patch = Object.assign({}, patch);
      if ('pin' in patch) {
        if (patch.pin) save(KEY_PIN, patch.pin); else localStorage.removeItem(KEY_PIN);
        delete patch.pin;
      }
      delete patch.id;      // identity comes from the account, not from a settings form
      delete patch.email;
      var next = Object.assign({}, p, patch, { id: p.id, email: p.email });
      save(KEY_PROFILES, [next]);
      if (Object.keys(patch).length) FCCloud.queueProfile(patch);
      return withPin(next);
    },

    setPin: function (pin) {
      var self = this;
      if (!this.currentProfile()) return Promise.resolve(null);
      if (!pin) { this.updateProfile({ pin: null }); return Promise.resolve(null); }
      return hashSha256(pin).then(function (h) { self.updateProfile({ pin: h }); return h; });
    },

    verifyPin: function (pin) {
      var p = this.currentProfile();
      if (!p || !p.pin) return Promise.resolve(true);
      return hashSha256(pin).then(function (sha) { return sha === p.pin; });
    },

    // Signing out revokes every session of the account on the server (a cookie
    // left on a shared machine is useless afterwards) and removes the account's
    // data from this device. Unsent writes stay queued for the next sign-in.
    logout: function () {
      api('POST', '/api/auth/logout', {}, { keepalive: true }).catch(function () {});
      wipeDataCache();
      clearSession();
      localStorage.removeItem(KEY_PROFILES);
    },

    // Asks for the password (the server requires it), deletes the account and
    // everything cached on this device. Resolves false when the prompt is dismissed.
    deleteProfile: function () {
      var password = prompt('Enter your password to permanently delete this account:');
      if (password == null) return Promise.resolve(false);
      return api('DELETE', '/api/auth/account', { password: password }).then(function () {
        clearCloudCache(dataPrefix());
        clearSession();
        localStorage.removeItem(KEY_PROFILES);
        return true;
      });
    },

    firstRoute: function () {
      if (!this.isLoggedIn()) return 'login.html';
      if (this.isPinLocked()) return 'pin.html';
      if (!this.currentProfile().onboarded) return 'desktop/onboarding.html';
      return 'desktop/home.html';
    },

    requireSession: function () {
      var here = location.pathname.split('/').pop();
      var prefix = rootPrefix();
      if (!this.isLoggedIn()) { location.replace(prefix + 'login.html'); return false; }
      if (this.isPinLocked() && here !== 'pin.html') { location.replace(prefix + 'pin.html'); return false; }
      var p = this.currentProfile();
      if (p && !p.onboarded && here !== 'onboarding.html') { location.replace(prefix + 'desktop/onboarding.html'); return false; }
      return true;
    },
  };

  // ---- FCCloud -----------------------------------------------------------
  //
  // Write-through: store.js writes localStorage synchronously as always and
  // calls onSave/onRemove. The queue (fc.cloud.pending) lives in localStorage
  // so every tab and every reload sees the same one, and it holds no values:
  // the table in localStorage IS the value, read at send time. An entry is
  //   { seq, base, del?, stuck?, v? }
  //   seq   — identifies this write across a round trip, so a newer write to
  //           the same key made while a push is in flight is never settled away
  //   base  — the version last seen from the server, sent as baseVersion so
  //           the server can refuse to overwrite another device's write
  //   del   — the key was removed locally
  //   stuck — the server refused this write (too large, invalid); kept and
  //           protected from hydrate, not retried until the key is written again
  //   v     — the value, kept only when the device cache was wiped at sign-out
  // Transient failures (network, 5xx, 429) retry with backoff. On boot, ready()
  // flushes the queue, then hydrates from the server when its data_rev moved.
  // A key another device changed meanwhile comes back as a conflict: the
  // server's value wins, is written locally, and a banner says so.

  var seqCounter = 0;
  function nextSeq() { return Date.now().toString(36) + '-' + (++seqCounter).toString(36) + '-' + Math.random().toString(36).slice(2, 6); }
  function isSynced(k) { var p = dataPrefix(); return !!p && k.indexOf(p) === 0; }
  function isTransient(err) { return err.status === 0 || err.status >= 500 || err.status === 429; }

  function enqueue(k, del) {
    if (!isSynced(k)) return;
    var pending = load(KEY_PENDING, {}), versions = load(KEY_VERSIONS, {});
    var prev = pending[k];
    pending[k] = { seq: nextSeq(), base: prev ? prev.base : (versions[k] == null ? null : versions[k]), del: !!del };
    save(KEY_PENDING, pending);
    schedule();
  }

  function hasPending() {
    var p = dataPrefix();
    if (!p) return false;
    var pending = load(KEY_PENDING, {});
    return Object.keys(pending).some(function (k) { return k.indexOf(p) === 0 && !pending[k].stuck; }) || !!load(KEY_PENDING_PROFILE, null);
  }

  // After a result for `k`: gone if it is still the write we sent, otherwise
  // the newer queued write must build on the version the server just assigned.
  function settle(pending, k, seq, version) {
    if (!pending[k]) return;
    if (pending[k].seq === seq) delete pending[k];
    else pending[k].base = version == null ? null : version;
  }

  function pushChunk(keys, batch, state) {
    if (state.transient) return;
    var items = keys.map(function (k) {
      var e = batch[k];
      return { key: k, value: e.v !== undefined ? e.v : load(k, null), baseVersion: e.base };
    });
    return api('PUT', '/api/data/bulk', { items: items }).then(function (res) {
      var pending = load(KEY_PENDING, {}), versions = load(KEY_VERSIONS, {});
      Object.keys(res.results).forEach(function (k) {
        versions[k] = res.results[k].version;
        settle(pending, k, batch[k].seq, res.results[k].version);
      });
      Object.keys(res.conflicts).forEach(function (k) {
        var c = res.conflicts[k];
        if (pending[k] && pending[k].seq !== batch[k].seq) {
          // Written again during the round trip: that newer write stands and
          // goes up next, built on the version the server just reported.
          pending[k].base = c.value === null ? null : c.version;
          return;
        }
        if (c.value === null) { localStorage.removeItem(k); delete versions[k]; }
        else { localStorage.setItem(k, JSON.stringify(c.value)); versions[k] = c.version; }
        delete pending[k];   // the server's copy wins outright for this key
        state.conflicts.push(k);
      });
      save(KEY_PENDING, pending);
      save(KEY_VERSIONS, versions);
      noteRev(res.rev);
    }, function (err) {
      if (err.status === 401) throw err;
      if (isTransient(err)) { state.transient = true; return; }
      if (keys.length > 1) {
        // One of them was refused; push them one by one so the others still land.
        return keys.reduce(function (chain, k) { return chain.then(function () { return pushChunk([k], batch, state); }); }, Promise.resolve());
      }
      var pending = load(KEY_PENDING, {});
      if (pending[keys[0]] && pending[keys[0]].seq === batch[keys[0]].seq) {
        pending[keys[0]].stuck = err.message || 'refused';
        save(KEY_PENDING, pending);
      }
      state.rejected = err.message;
    });
  }

  function pushDelete(k, batch, state) {
    if (state.transient) return;
    return api('DELETE', '/api/data/' + encodeURIComponent(k)).then(function (res) {
      var pending = load(KEY_PENDING, {}), versions = load(KEY_VERSIONS, {});
      delete versions[k];
      settle(pending, k, batch[k].seq, null);
      save(KEY_PENDING, pending);
      save(KEY_VERSIONS, versions);
      noteRev(res.rev);
    }, function (err) {
      if (err.status === 401) throw err;
      if (isTransient(err)) { state.transient = true; return; }
      var pending = load(KEY_PENDING, {});
      if (pending[k] && pending[k].seq === batch[k].seq) { delete pending[k]; save(KEY_PENDING, pending); }
      state.rejected = err.message;
    });
  }

  function pushProfile(patch, state) {
    if (state.transient) return;
    return api('PATCH', '/api/auth/profile', patch).then(function () {
      if (JSON.stringify(load(KEY_PENDING_PROFILE, null)) === JSON.stringify(patch)) localStorage.removeItem(KEY_PENDING_PROFILE);
    }, function (err) {
      if (err.status === 401) throw err;
      if (isTransient(err)) { state.transient = true; return; }
      localStorage.removeItem(KEY_PENDING_PROFILE);
      state.rejected = err.message;
    });
  }

  var timer = null, inflight = null, backoff = 0;
  function schedule(ms) {
    if (timer) return;
    timer = setTimeout(function () { timer = null; return flush(); }, ms == null ? 300 : ms);
  }

  // One tab pushes at a time: the queue is shared, and two tabs sending the
  // same entry would have the second one answered with a conflict.
  function withFlushLock(fn) {
    var locks = typeof navigator !== 'undefined' && navigator.locks;
    return locks ? locks.request('fc.cloud.flush', fn) : new Promise(function (resolve) { resolve(fn()); });
  }

  function flush() {
    if (inflight) return inflight;
    if (!hasPending()) return Promise.resolve();   // nothing queued, or signed out: the queue waits for the account's next sign-in
    inflight = withFlushLock(pushQueue).then(null, function (err) {
      if (err && err.status === 401) { onAuthLost(); return; }
      // Anything unexpected (a full device store, a malformed answer): the
      // writes stay queued, the user is told, and the next attempt is delayed.
      console.error('[finch] sync failed: ' + (err && err.message));
      backoff = Math.min(backoff ? backoff * 2 : 2000, 60000);
      setBanner('rejected', err && err.message);
      schedule(backoff);
    }).then(function () {
      inflight = null;
      if (!backoff && hasPending()) schedule();
    });
    return inflight;
  }

  // Runs under the flush lock, so the queue is read after any other tab's push settled.
  function pushQueue() {
    var p = dataPrefix();
    if (!p) return;
    var pending = load(KEY_PENDING, {});
    var keys = Object.keys(pending).filter(function (k) { return k.indexOf(p) === 0 && !pending[k].stuck; });
    var profilePatch = load(KEY_PENDING_PROFILE, null);
    if (!keys.length && !profilePatch) return;

    var batch = {};
    keys.forEach(function (k) { batch[k] = pending[k]; });
    var state = { transient: false, rejected: null, conflicts: [] };
    var puts = keys.filter(function (k) { return !batch[k].del; });
    var steps = [];
    for (var i = 0; i < puts.length; i += BULK_MAX) steps.push(pushChunk.bind(null, puts.slice(i, i + BULK_MAX), batch, state));
    keys.filter(function (k) { return batch[k].del; }).forEach(function (k) { steps.push(pushDelete.bind(null, k, batch, state)); });
    if (profilePatch) steps.push(pushProfile.bind(null, profilePatch, state));

    return steps.reduce(function (chain, step) { return chain.then(step); }, Promise.resolve()).then(function () {
      if (state.transient) {
        backoff = Math.min(backoff ? backoff * 2 : 2000, 60000);
        setBanner('offline');
        schedule(backoff);
        return;
      }
      backoff = 0;
      if (state.conflicts.length) setBanner('conflict');
      else if (state.rejected) setBanner('rejected', state.rejected);
      else showParked();
    });
  }

  function hydrate(d) {
    var p = dataPrefix(), pending = load(KEY_PENDING, {}), versions = {}, seen = {};
    Object.keys(d.items).forEach(function (k) {
      if (k.indexOf(p) !== 0) return;
      seen[k] = true;
      if (pending[k]) return;                      // a local write not yet acknowledged outranks the snapshot
      localStorage.setItem(k, JSON.stringify(d.items[k].value));
      versions[k] = d.items[k].version;
    });
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf(p) === 0 && !seen[k] && !pending[k]) localStorage.removeItem(k);
    });
    save(KEY_VERSIONS, versions);
    save(KEY_REV, d.rev);
  }

  // A parked (refused) write is still parked after a reload; keep saying so.
  function showParked() {
    var p = dataPrefix(), pending = load(KEY_PENDING, {});
    var stuck = p && Object.keys(pending).filter(function (k) { return k.indexOf(p) === 0 && pending[k].stuck; });
    setBanner(stuck && stuck.length ? 'rejected' : null, stuck && stuck.length ? pending[stuck[0]].stuck : null);
  }

  function ready() {
    if (!userId()) return Promise.resolve(false);
    return flush().then(function () {
      return api('GET', '/api/auth/me');
    }).then(function (me) {
      if (me.user.id !== userId()) clearCloudCache();   // the cookie belongs to another account than this device's marker
      cacheMe(me);
      if (load(KEY_REV, null) === me.dataRev) { showParked(); return true; }
      return api('GET', '/api/data').then(function (d) { hydrate(d); showParked(); return true; });
    }).catch(function (err) {
      if (err.status === 401) { onAuthLost(); return new Promise(function () {}); }
      if (err.status === 0 && cached() && load(KEY_REV, null) !== null) {
        setBanner('offline');   // no network, but the device cache is a complete copy: keep working, queue writes
        return true;
      }
      throw err;
    });
  }

  function showBootError(err) {
    var root = document.getElementById('root') || document.body;
    root.innerHTML = '';
    var box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'max-width:460px;margin:15vh auto;padding:28px;font-family:var(--font-system,system-ui);color:var(--text-primary);background:var(--surface);border:1px solid var(--border);border-radius:14px';
    var h = document.createElement('h2'); h.textContent = 'Finch is offline'; h.style.margin = '0 0 8px';
    var m = document.createElement('p'); m.textContent = (err && err.message) || 'The server did not answer.'; m.style.cssText = 'color:var(--text-secondary);margin:0 0 18px';
    var b = document.createElement('button'); b.textContent = 'Try again'; b.className = 'fc-btn fc-btn-primary';
    b.addEventListener('click', function () { location.reload(); });
    box.appendChild(h); box.appendChild(m); box.appendChild(b);
    root.appendChild(box);
  }

  // The sync banner. Mobile: a strip above the bottom tab bar, clear of the
  // add button. Desktop: bottom right, with the page given room underneath
  // so the last row of content can scroll out from behind it. After an
  // offline spell ends it says "Synced" for a moment, then goes. A dismissed
  // banner stays away until the state changes.
  var banner = null, bannerState = null, dismissed = null, syncedTimer = null, padBefore = null;
  var SYNCED_MS = 2500;
  function onMobile() { return location.pathname.indexOf('/mobile/') >= 0; }
  function removeBanner() {
    if (banner) { banner.remove(); banner = null; }
    if (padBefore !== null && document.body) { document.body.style.paddingBottom = padBefore; padBefore = null; }
  }
  function setBanner(state, detail) {
    if (syncedTimer) { clearTimeout(syncedTimer); syncedTimer = null; }
    if (!state && bannerState === 'offline' && banner) state = 'synced';
    if (state !== bannerState) dismissed = null;
    bannerState = state;
    if (!state || dismissed === state) { removeBanner(); return; }
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'fc-cloud-banner';
      banner.className = 'fc-rise';
      banner.setAttribute('role', 'status');
      banner.style.cssText = (onMobile()
        ? 'left:16px;right:88px;bottom:calc(80px + env(safe-area-inset-bottom, 0px));'
        : 'right:24px;bottom:24px;max-width:min(420px,calc(100vw - 48px));')
        + 'position:fixed;z-index:var(--z-toast,300);padding:10px 8px 10px 14px;border-radius:var(--r-card,12px);font:13px/18px var(--font-system,system-ui);color:var(--text-primary);background:var(--surface-raised,var(--surface));border:1px solid var(--border);box-shadow:var(--shadow-modal,var(--shadow-card));display:flex;gap:10px;align-items:center';
      (document.body || document.documentElement).appendChild(banner);
      if (!onMobile() && document.body) { padBefore = document.body.style.paddingBottom || ''; document.body.style.paddingBottom = '96px'; }
    }
    banner.dataset.state = state;
    banner.innerHTML = '';
    var text = document.createElement('span');
    text.style.flex = '1';
    text.textContent = state === 'conflict'
      ? 'This data was updated on another device; the latest version is now on this one. Reload to see it.'
      : state === 'offline'
        ? 'Changes are kept on this device and will reach your account as soon as the server is reachable.'
        : state === 'synced'
          ? 'Synced. Your changes reached your account.'
          : 'The server refused a change (' + (detail || 'invalid data') + '). It is kept on this device only.';
    banner.appendChild(text);
    if (state === 'conflict') {
      var b = document.createElement('button');
      b.textContent = 'Reload';
      b.className = 'fc-btn fc-btn-primary';
      b.style.height = '30px';
      b.addEventListener('click', function () { location.reload(); });
      banner.appendChild(b);
    }
    var x = document.createElement('button');
    x.className = 'fc-btn fc-btn-ghost';
    x.setAttribute('aria-label', 'Dismiss');
    x.textContent = '×';
    x.style.cssText = 'width:28px;height:28px;padding:0;font-size:16px;flex:none';
    x.addEventListener('click', function () { dismissed = bannerState; removeBanner(); });
    banner.appendChild(x);
    if (state === 'synced') syncedTimer = setTimeout(function () { syncedTimer = null; bannerState = null; removeBanner(); }, SYNCED_MS);
  }

  window.addEventListener('online', function () { if (hasPending()) flush(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && hasPending()) flush(); });

  var FCCloud = {
    ready: ready,
    flush: flush,
    hasPending: hasPending,
    onSave: function (k) { enqueue(k, false); },
    onRemove: function (k) { enqueue(k, true); },
    queueProfile: function (patch) {
      save(KEY_PENDING_PROFILE, Object.assign({}, load(KEY_PENDING_PROFILE, null) || {}, patch));
      schedule();
    },
    showBootError: showBootError,
  };

  window.FCAuth = FCAuth;
  window.FCCloud = FCCloud;
})();
