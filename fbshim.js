/* Firebase sync for the hosted (GitHub Pages) version.
   It gives the app the same tiny "claude.use('db'|'user'|'downloads')" interface the Claude-hosted version has. */
(function () {
  var CFG = {
    apiKey: "AIzaSyBt1wKIrY_6A4AfI8JkGFgi64c1CK347ys",
    authDomain: "grif-s-study-app.firebaseapp.com",
    projectId: "grif-s-study-app",
    storageBucket: "grif-s-study-app.firebasestorage.app",
    messagingSenderId: "1018088190131",
    appId: "1:1018088190131:web:03694ac2092899e9ad80c6"
  };
  var V = '10.12.2', B = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var fb = null, user = null, listeners = [];
  var AUTH = window.FBAuth = {
    ready: false, error: '',
    user: function () { return user ? { uid: user.uid, name: user.displayName || '', email: user.email || '' } : null; },
    onChange: function (f) { listeners.push(f); },
    signIn: async function () {
      var m = await load(); if (!m) { AUTH.error = 'Could not reach Google. Check your connection.'; return; }
      AUTH.error = '';
      try { await m.auth_.signInWithPopup(m.auth, new m.auth_.GoogleAuthProvider()); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { try { await m.auth_.signInWithRedirect(m.auth, new m.auth_.GoogleAuthProvider()); return; } catch (e2) { e = e2; } }
        if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') AUTH.error = 'Sign-in failed (' + (e.code || e.message || 'unknown') + ').';
        listeners.forEach(function (f) { try { f(); } catch (x) {} });
      }
    },
    test: async function () {
      var m = await load(); if (!m) return 'Could not load Firebase from Google (blocked or offline).';
      if (!user) return 'Not signed in.';
      var out = [];
      var wd = function (p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej({ code: 'timeout-after-' + ms / 1000 + 's' }); }, ms); })]); };
      var ref = m.fs.doc(m.db, 'users/' + user.uid + '/data/test');
      try { await wd(m.fs.setDoc(ref, { t: Date.now() }), 9000); out.push('write OK'); } catch (e) { out.push('write FAILED: ' + (e.code || e.message)); }
      try { await wd(m.fs.getDocFromServer(ref), 9000); out.push('read OK'); } catch (e) { out.push('read FAILED: ' + (e.code || e.message)); }
      return out.join(' · ');
    },
    signOut: async function () { var m = await load(); if (m) await m.auth_.signOut(m.auth); }
  };
  var loading = null, authReady;
  var authReadyP = new Promise(function (r) { authReady = r; });
  function load() {
    if (loading) return loading;
    loading = (async function () {
      try {
        var a = await import(B + 'firebase-app.js'), au = await import(B + 'firebase-auth.js'), fs = await import(B + 'firebase-firestore.js');
        var app = a.initializeApp(CFG), auth = au.getAuth(app), db = fs.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
        fb = { app: app, auth: auth, auth_: au, db: db, fs: fs };
        au.onAuthStateChanged(auth, function (u) {
          var was = user && user.uid; user = u; AUTH.ready = true; authReady();
          if ((u && u.uid) !== was) listeners.forEach(function (f) { try { f(); } catch (x) {} });
        });
        return fb;
      } catch (e) { AUTH.ready = true; AUTH.error = 'Could not reach Google. Check your connection.'; authReady(); return null; }
    })();
    return loading;
  }
  load();
  var uidP = async function () { await load(); await authReadyP; return user ? user.uid : null; };
  var caps = {
    user: { id: uidP },
    db: {
      doc: function (path) {
        var p = path.replace(/^data\/users\/([^/]+)\/(.*)$/, 'users/$1/data/$2');
        var ref = function () { return fb.fs.doc(fb.db, p); };
        return {
          set: function (obj) { return fb.fs.setDoc(ref(), { json: JSON.stringify(obj), updated: Date.now() }); },
          onSnapshot: function (cb, err) {
            return fb.fs.onSnapshot(ref(), { includeMetadataChanges: true }, function (snap) {
              var d = null; try { var raw = snap.exists() ? snap.data() : null; d = raw && raw.json ? JSON.parse(raw.json) : null; } catch (e) { d = null; }
              cb({ exists: !!d, data: function () { return d; }, metadata: snap.metadata });
            }, err);
          }
        };
      }
    },
    downloads: {
      save: async function (o) {
        var blob = o.data instanceof Blob ? o.data : new Blob([o.data]);
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = o.filename; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }
    }
  };
  window.claude = {
    use: async function (name) {
      if (name === 'downloads') return caps.downloads;
      if (name !== 'db' && name !== 'user') return null;
      var m = await load(); if (!m) return null;
      if (!(await uidP())) return name === 'user' ? caps.user : null;
      return caps[name];
    }
  };
})();
