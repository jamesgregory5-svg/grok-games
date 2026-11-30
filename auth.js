/**
 * Grok Games auth.
 *
 * On the live HTTPS site, each person creates a unique name and a password
 * on the first visit, then signs in with that name and password. After a
 * correct sign-in, a persistent session token (not the password) is stored
 * in localStorage so the launcher and every game stay signed in, including
 * after the browser is closed. The account stays linked to this device.
 * Account passwords are sent only to Firebase Authentication and are never
 * written to Firestore or this file. Activity (last seen, games opened,
 * feed searches, and pasted links) is stored on that account and is visible
 * to the site owner. Online sessions also report live presence (account name
 * and the current game or page) so the owner can see who is online and send
 * that person an alert.
 *
 * The downloaded zip on file:// does not sign in or upload activity; open
 * the live site to create an account or use Messages, multiplayer, and
 * other online features.
 *
 * Backend contract:
 *   hasDeviceLock() -> boolean
 *   linkedUsername() -> string|null
 *   createAccount(username, password) -> Promise<account>
 *     must reject with { code: "DEVICE_LOCKED", message: "This device is already linked to another account." }
 *     if this device is already bound to an account
 *   signIn(username, password) -> Promise<account>
 *     must reject with { code: "DEVICE_LOCKED" } and the same message when the
 *     username is not the one linked to this device
 *     must reject with { code: "BAD_PASSWORD" } on a wrong password
 */
(function (global) {
  "use strict";

  // v2 so pre-v1.11.3 per-user unlocks and hashes no longer count.
  var UNLOCK_KEY = "gg.unlock.v2";
  var SESSION_KEY = "gg.session";
  var DEVICE_KEY = "gg.deviceId";
  var LINKED_KEY = "gg.linkedUser";
  var LOCK_MESSAGE = "This device is already linked to another account.";
  var ACCOUNT_LOCK_MESSAGE = "That account is already in use on another device.";
  var EMAIL_DOMAIN = "users.grok-games-hub.web.app";
  var ADMIN_UID = "Mv5DlgpDkKdNcAo2ET19icf67ho1";
  var FB_VERSION = "11.6.0";
  var ACTIVITY_NOTICE =
    "Activity on this site — including games you open, feed searches, and pasted links — is visible to the site owner. Other signed-in players can see your name and which game or page you are on while you are online, and the owner can send you an alert.";

  function fail(code, message) {
    var err = new Error(message);
    err.code = code;
    return err;
  }

  function normalizeUsername(raw) {
    return String(raw || "").trim();
  }

  function usernameLower(raw) {
    return normalizeUsername(raw).toLowerCase();
  }

  function validateUsername(raw) {
    var u = normalizeUsername(raw);
    if (!/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(u)) {
      var msg = "Use 3–20 letters, numbers, or underscores, starting with a letter. Spaces aren't allowed.";
      if (/\s/.test(u)) {
        msg = "Names can't have spaces. Use 3–20 letters, numbers, or underscores, starting with a letter.";
      }
      return Promise.reject(fail("VALIDATION", msg));
    }
    return Promise.resolve(u);
  }

  function accountEmail(username) {
    return usernameLower(username) + "@" + EMAIL_DOMAIN;
  }

  function getDeviceId() {
    try {
      var id = localStorage.getItem(DEVICE_KEY);
      if (id && id.length >= 8) return id;
      id = "";
      if (global.crypto && crypto.randomUUID) id = crypto.randomUUID();
      else {
        id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
          var r = (Math.random() * 16) | 0;
          return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
        });
      }
      localStorage.setItem(DEVICE_KEY, id);
      return id;
    } catch (e) {
      return "unknown";
    }
  }

  function getLinkedUsername() {
    try {
      return localStorage.getItem(LINKED_KEY) || null;
    } catch (e) {
      return null;
    }
  }

  function setLinkedUsername(username) {
    try {
      if (!username) localStorage.removeItem(LINKED_KEY);
      else localStorage.setItem(LINKED_KEY, usernameLower(username));
    } catch (e) {}
  }

  var LocalBackend = {
    name: "local",

    hasDeviceLock: function () {
      return true;
    },

    linkedUsername: function () {
      return "player";
    },

    createAccount: function () {
      return Promise.reject(fail("UNAVAILABLE", "Create an account on the online site."));
    },

    signIn: function () {
      return Promise.reject(fail("UNAVAILABLE", "Sign in on the online site."));
    }
  };

  var backend = LocalBackend;
  var fbApp = null;
  var fbAuth = null;
  var fbDb = null;
  var fbRtdb = null;
  var fbUser = null;
  var fbReady = false;
  var readyResolve;
  var readyPromise = new Promise(function (resolve) { readyResolve = resolve; });

  function onlineMode() {
    return location.protocol === "https:";
  }

  function scriptBase() {
    var scripts = document.getElementsByTagName("script");
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].src || "";
      if (src && /auth\.js(\?.*)?$/.test(src)) {
        try { return new URL(".", src).href; } catch (e) {}
      }
    }
    return "";
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    });
  }

  function currentPath() {
    try {
      return (location.pathname || "/") + (location.search || "");
    } catch (e) {
      return "/";
    }
  }

  function gameIdFromPath(path) {
    var m = String(path || "").match(/\/games\/([^/]+)/);
    return m ? m[1] : null;
  }

  function mapAuthError(err) {
    var code = (err && err.code) || "";
    var msg = (err && err.message) || "Something went wrong.";
    if (code === "DEVICE_LOCKED" || code === "ACCOUNT_LOCKED" || code === "VALIDATION" || code === "BAD_PASSWORD" || code === "TAKEN" || code === "BLOCKED") {
      return err;
    }
    if (code === "auth/wrong-password" || code === "auth/user-not-found" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials") {
      return fail("BAD_PASSWORD", "Incorrect name or password.");
    }
    if (code === "auth/email-already-in-use") return fail("TAKEN", "That name is already taken.");
    if (code === "auth/weak-password") return fail("VALIDATION", "Choose a password of at least 6 characters.");
    if (code === "auth/too-many-requests") return fail("RATE", "Too many tries. Wait a moment and try again.");
    if (code === "auth/network-request-failed") return fail("NETWORK", "Could not reach the sign-in service. Check your connection.");
    if (/CONFIGURATION_NOT_FOUND/i.test(msg) || code === "auth/configuration-not-found") {
      return fail("UNAVAILABLE", "Online accounts are not available yet. Try again in a little while.");
    }
    return fail(code || "AUTH", msg);
  }

  function FirebaseBackend() {}
  FirebaseBackend.prototype.name = "firebase";
  FirebaseBackend.prototype.hasDeviceLock = function () { return true; };
  FirebaseBackend.prototype.linkedUsername = function () { return getLinkedUsername(); };

  FirebaseBackend.prototype.createAccount = function (username, password) {
    var self = this;
    var uname;
    var device = getDeviceId();
    var linked = getLinkedUsername();
    return validateUsername(username).then(function (u) {
      uname = u;
      if (usernameLower(uname) === "james") {
        return Promise.reject(fail("TAKEN", "That name is reserved."));
      }
      if (linked && usernameLower(linked) !== usernameLower(uname)) {
        return Promise.reject(fail("DEVICE_LOCKED", LOCK_MESSAGE));
      }
      if (!password || password.length < 6) {
        return Promise.reject(fail("VALIDATION", "Choose a password of at least 6 characters."));
      }
    }).then(function () {
      return fbAuth.createUserWithEmailAndPassword(accountEmail(uname), password);
    }).then(function (cred) {
      fbUser = cred.user;
      var now = Date.now();
      var lower = usernameLower(uname);
      var userRef = fbDb.collection("users").doc(fbUser.uid);
      var nameRef = fbDb.collection("usernames").doc(lower);
      return nameRef.get().then(function (snap) {
        if (snap.exists) {
          return fbUser.delete().then(function () {
            return Promise.reject(fail("TAKEN", "That name is already taken."));
          });
        }
        var batch = fbDb.batch();
        batch.set(nameRef, { uid: fbUser.uid });
        batch.set(userRef, {
          username: uname,
          usernameLower: lower,
          createdAt: now,
          lastSeen: now,
          lastPath: currentPath(),
          deviceId: device
        });
        return batch.commit();
      }).then(function () {
        setLinkedUsername(uname);
        return { username: uname, uid: fbUser.uid, at: now };
      });
    }).catch(function (err) {
      if (fbUser && err && err.code === "TAKEN") return Promise.reject(err);
      return Promise.reject(mapAuthError(err));
    });
  };

  FirebaseBackend.prototype.signIn = function (username, password) {
    var uname;
    var device = getDeviceId();
    var linked = getLinkedUsername();
    return validateUsername(username).then(function (u) {
      uname = u;
      if (linked && usernameLower(linked) !== usernameLower(uname)) {
        return Promise.reject(fail("DEVICE_LOCKED", LOCK_MESSAGE));
      }
      if (!password) return Promise.reject(fail("VALIDATION", "Enter the password."));
      return fbAuth.signInWithEmailAndPassword(accountEmail(uname), password);
    }).then(function (cred) {
      fbUser = cred.user;
      var isAdm = fbUser.uid === ADMIN_UID;
      var ref = fbDb.collection("users").doc(fbUser.uid);
      return fbDb.runTransaction(function (tx) {
        return tx.get(ref).then(function (snap) {
          if (!snap.exists) {
            if (usernameLower(uname) === "james" && !isAdm) {
              throw fail("TAKEN", "That name is reserved.");
            }
            var now = Date.now();
            var data = {
              username: uname,
              usernameLower: usernameLower(uname),
              createdAt: now,
              lastSeen: now,
              lastPath: currentPath(),
              deviceId: isAdm ? "" : device
            };
            tx.set(ref, data);
            return data;
          }
          var data = snap.data() || {};
          if (data.blocked) {
            throw fail("BLOCKED", "This account has been blocked by the site owner.");
          }
          if (!isAdm && data.deviceId && data.deviceId !== device) {
            throw fail("ACCOUNT_LOCKED", ACCOUNT_LOCK_MESSAGE);
          }
          var patch = { lastSeen: Date.now(), lastPath: currentPath() };
          if (!isAdm && !data.deviceId) patch.deviceId = device;
          tx.update(ref, patch);
          data.lastSeen = patch.lastSeen;
          data.lastPath = patch.lastPath;
          if (patch.deviceId) data.deviceId = patch.deviceId;
          return data;
        });
      });
    }).then(function (data) {
      var finalName = data.username || uname;
      if (!isAdminUser()) setLinkedUsername(finalName);
      startBlockedWatch();
      return { username: finalName, uid: fbUser.uid, at: Date.now() };
    }).catch(function (err) {
      if (fbAuth && fbAuth.currentUser && (err.code === "ACCOUNT_LOCKED" || err.code === "DEVICE_LOCKED" || err.code === "BLOCKED")) {
        return fbAuth.signOut().then(function () {
          fbUser = null;
          if (err.code === "BLOCKED") accountBlocked = true;
          return Promise.reject(err);
        });
      }
      return Promise.reject(mapAuthError(err));
    });
  };

  var accountBlocked = false;
  var blockedUnsub = null;

  function isAdminUser() {
    return !!(fbUser && fbUser.uid === ADMIN_UID);
  }

  function stopBlockedWatch() {
    if (blockedUnsub) {
      try { blockedUnsub(); } catch (e) {}
      blockedUnsub = null;
    }
  }

  function applyBlocked() {
    accountBlocked = true;
    var cleared = stopPresence();
    stopBlockedWatch();
    clearUnlock();
    var go = function () {
      if (typeof GrokAuth.onBlocked === "function") {
        try { GrokAuth.onBlocked(); } catch (e) {}
      } else if (onlineMode()) {
        var url = launcherUrl() + (launcherUrl().indexOf("?") >= 0 ? "&" : "?") + "blocked=1";
        try { location.replace(url); } catch (e) { location.href = url; }
      }
    };
    Promise.resolve(cleared).then(function () {
      fbUser = null;
      if (fbAuth) {
        return fbAuth.signOut().catch(function () {});
      }
    }).then(go);
  }

  function startBlockedWatch() {
    stopBlockedWatch();
    if (!fbUser || !fbDb) return;
    blockedUnsub = fbDb.collection("users").doc(fbUser.uid).onSnapshot(function (snap) {
      var data = snap.exists ? (snap.data() || {}) : {};
      if (data.blocked) applyBlocked();
    }, function () {});
  }

  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    if (!session) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function getUnlock() {
    try {
      var raw = localStorage.getItem(UNLOCK_KEY);
      var u = raw ? JSON.parse(raw) : null;
      if (u && u.ok) return u;
    } catch (e) {}
    return null;
  }

  function setUnlock(session) {
    if (!session) localStorage.removeItem(UNLOCK_KEY);
    else localStorage.setItem(UNLOCK_KEY, JSON.stringify(session));
  }

  function persistUnlock(account) {
    var session = { ok: true, username: account.username || "player", at: Date.now() };
    if (account.uid) session.uid = account.uid;
    setUnlock(session);
    setSession(session);
    return account;
  }

  function clearUnlock() {
    setUnlock(null);
    setSession(null);
  }

  function launcherUrl() {
    var scripts = document.getElementsByTagName("script");
    for (var i = 0; i < scripts.length; i++) {
      var s = scripts[i];
      var src = s.src || "";
      if (src && /auth\.js(\?.*)?$/.test(src)) {
        try { return new URL("index.html", src).href; } catch (e) {}
      }
    }
    return "../../index.html";
  }

  function sanitizeActivity(payload) {
    var out = {};
    var type = payload && payload.type;
    if (type !== "game" && type !== "search" && type !== "paste" && type !== "page") return null;
    out.type = type;
    out.at = typeof payload.at === "number" ? payload.at : Date.now();
    function clip(val, n) {
      var s = String(val || "").trim();
      if (!s) return "";
      return s.length > n ? s.slice(0, n) : s;
    }
    if (payload.game) out.game = clip(payload.game, 80);
    if (payload.title) out.title = clip(payload.title, 200);
    if (payload.query) out.query = clip(payload.query, 500);
    if (payload.url) out.url = clip(payload.url, 500);
    if (payload.path) out.path = clip(payload.path, 200);
    return out;
  }

  function writeActivity(payload) {
    if (!fbUser || !fbDb) return Promise.resolve();
    var data = sanitizeActivity(payload);
    if (!data) return Promise.resolve();
    return fbDb.collection("users").doc(fbUser.uid).collection("activity").add(data).catch(function () {});
  }

  function touchLastSeen(extraActivity) {
    if (!fbUser || !fbDb) return Promise.resolve();
    var path = currentPath();
    var patch = { lastSeen: Date.now(), lastPath: path };
    var p = fbDb.collection("users").doc(fbUser.uid).update(patch).catch(function () {});
    var game = gameIdFromPath(path);
    var act = extraActivity;
    if (!act && game) act = { type: "game", game: game, title: game, path: path, at: Date.now() };
    return p.then(function () { return act ? writeActivity(act) : null; });
  }


  var PAGE_TITLES = {
    "tour-sim": "Tour Sim",
    "city-sim": "City Sim",
    "feed": "Link Player",
    "messages": "Messages",
    "casino": "Grok Casino",
    "grok-blast": "Grok Blast",
    "grok-snake": "Grok Snake",
    "2048": "2048",
    "g2048": "2048",
    "grok-asylum": "Grok Asylum",
    "mlb-gm": "MLB GM Mode"
  };

  function pageLabel(path) {
    var game = gameIdFromPath(path);
    if (game) return PAGE_TITLES[game] || game;
    return "Hub";
  }

  var presenceState = {
    started: false,
    sid: null,
    connUnsub: null,
    beat: null,
    meRef: null,
    alertRef: null,
    shownAlerts: null
  };

  function newSessionId() {
    var id = "";
    try {
      if (global.crypto && crypto.randomUUID) id = crypto.randomUUID().replace(/-/g, "");
    } catch (e) {}
    if (!id || id.length < 8) {
      id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    }
    return id.slice(0, 20);
  }

  function presenceName() {
    var u = getUnlock();
    var name = (u && u.username) || getLinkedUsername() || "player";
    name = String(name).trim();
    if (!name) name = "player";
    return name.length > 24 ? name.slice(0, 24) : name;
  }

  function writePresence() {
    if (!presenceState.meRef) return;
    var path = currentPath();
    var page = pageLabel(path);
    presenceState.meRef.set({
      name: presenceName(),
      at: firebase.database.ServerValue.TIMESTAMP,
      page: page,
      path: String(path || "/").slice(0, 200)
    }).catch(function () {});
    if (presenceState.pubRef) {
      presenceState.pubRef.set({ name: presenceName(), page: page }).catch(function () {});
    }
  }

  function ensureAlertStyle() {
    if (document.getElementById("gg-owner-alert-style")) return;
    var css = document.createElement("style");
    css.id = "gg-owner-alert-style";
    css.textContent =
      "#gg-owner-alert{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;" +
      "background:rgba(0,0,0,.55);font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;padding:16px;}" +
      "#gg-owner-alert .gg-box{width:min(420px,100%);background:#fff;color:#111;border-radius:14px;padding:22px 20px 18px;" +
      "box-shadow:0 16px 50px rgba(0,0,0,.35);}" +
      "#gg-owner-alert h2{margin:0 0 6px;font-size:18px;letter-spacing:-.03em;}" +
      "#gg-owner-alert p{margin:0 0 16px;font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;}" +
      "#gg-owner-alert .gg-sub{margin:0 0 10px;color:#555;font-size:12px;font-weight:600;}" +
      "#gg-owner-alert button{height:40px;padding:0 16px;border:0;border-radius:8px;background:#111;color:#fff;" +
      "font-size:14px;font-weight:650;cursor:pointer;width:100%;}";
    document.head.appendChild(css);
  }

  function hideOwnerAlert() {
    var el = document.getElementById("gg-owner-alert");
    if (el && el.parentNode) el.parentNode.removeChild(el);
    presenceState.currentAlertId = null;
  }

  function showOwnerAlert(item) {
    if (!item) return;
    var mount = function () {
      if (!document.body) {
        setTimeout(mount, 50);
        return;
      }
      if (document.getElementById("gg-owner-alert")) return;
      ensureAlertStyle();
      var wrap = document.createElement("div");
      wrap.id = "gg-owner-alert";
      wrap.setAttribute("role", "alertdialog");
      wrap.setAttribute("aria-modal", "true");
      wrap.setAttribute("data-alert-id", item.id || "");
      var data = item.data || {};
      var from = data.from ? String(data.from) : "the site owner";
      var message = data.text ? String(data.text) : "";
      wrap.innerHTML =
        '<div class="gg-box">' +
          '<div class="gg-sub">Message from ' + escapeAlertHtml(from) + "</div>" +
          "<h2>Alert</h2>" +
          "<p>" + escapeAlertHtml(message) + "</p>" +
          '<button type="button">OK</button>' +
        "</div>";
      var btn = wrap.querySelector("button");
      btn.addEventListener("click", function () {
        hideOwnerAlert();
        if (item.ref) item.ref.remove().catch(function () {});
        flushAlertQueue();
      });
      presenceState.currentAlertId = item.id;
      document.body.appendChild(wrap);
      try { btn.focus(); } catch (e) {}
    };
    mount();
  }

  function flushAlertQueue() {
    if (document.getElementById("gg-owner-alert")) return;
    var q = presenceState.alertQueue || [];
    while (q.length && presenceState.shownAlerts && presenceState.shownAlerts[q[0].id] === "done") q.shift();
    if (!q.length) return;
    showOwnerAlert(q.shift());
  }

  function escapeAlertHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function startAlertWatch() {
    if (!fbRtdb || !fbUser) return;
    stopAlertWatch();
    presenceState.shownAlerts = {};
    presenceState.alertQueue = [];
    presenceState.alertRef = fbRtdb.ref("alerts/" + fbUser.uid);
    var ref = presenceState.alertRef;
    var onAdd = ref.on("child_added", function (snap) {
      var id = snap.key;
      if (!id || (presenceState.shownAlerts && presenceState.shownAlerts[id])) return;
      if (presenceState.shownAlerts) presenceState.shownAlerts[id] = true;
      presenceState.alertQueue.push({ id: id, data: snap.val() || {}, ref: snap.ref });
      flushAlertQueue();
    });
    var onRem = ref.on("child_removed", function (snap) {
      if (presenceState.shownAlerts && snap.key) presenceState.shownAlerts[snap.key] = "done";
      if (presenceState.alertQueue) {
        presenceState.alertQueue = presenceState.alertQueue.filter(function (it) { return it.id !== snap.key; });
      }
      if (presenceState.currentAlertId === snap.key) {
        hideOwnerAlert();
        flushAlertQueue();
      }
    });
    presenceState.alertUnsub = function () {
      try { ref.off("child_added", onAdd); } catch (e) {}
      try { ref.off("child_removed", onRem); } catch (e) {}
    };
  }

  function stopAlertWatch() {
    if (presenceState.alertUnsub) {
      try { presenceState.alertUnsub(); } catch (e) {}
      presenceState.alertUnsub = null;
    }
    presenceState.alertRef = null;
    presenceState.shownAlerts = null;
    presenceState.alertQueue = null;
    hideOwnerAlert();
  }

  function startPresence() {
    if (!onlineMode() || !fbRtdb || !fbUser || !firebase || !firebase.database) return;
    if (presenceState.started && presenceState.meRef) {
      writePresence();
      return;
    }
    stopPresence(true);
    presenceState.started = true;
    presenceState.sid = newSessionId();
    presenceState.meRef = fbRtdb.ref("presence/" + fbUser.uid + "/" + presenceState.sid);
    presenceState.pubRef = fbRtdb.ref("online/" + fbUser.uid + "/" + presenceState.sid);
    var connected = fbRtdb.ref(".info/connected");
    var connHandler = connected.on("value", function (s) {
      if (s.val() === true && presenceState.meRef) {
        if (presenceState.pubRef) presenceState.pubRef.onDisconnect().remove().catch(function () {});
        presenceState.meRef.onDisconnect().remove().then(function () {
          writePresence();
        }).catch(function () { writePresence(); });
      }
    });
    presenceState.connUnsub = function () {
      try { connected.off("value", connHandler); } catch (e) {}
    };
    if (presenceState.beat) clearInterval(presenceState.beat);
    presenceState.beat = setInterval(function () { writePresence(); }, 25000);
    startAlertWatch();
  }

  function stopPresence(keepAuth) {
    if (presenceState.beat) {
      clearInterval(presenceState.beat);
      presenceState.beat = null;
    }
    if (presenceState.connUnsub) {
      try { presenceState.connUnsub(); } catch (e) {}
      presenceState.connUnsub = null;
    }
    var removeP = Promise.resolve();
    if (presenceState.meRef) {
      try { presenceState.meRef.onDisconnect().cancel(); } catch (e) {}
      try { removeP = presenceState.meRef.remove().catch(function () {}); } catch (e) {}
    }
    if (presenceState.pubRef) {
      var pub = presenceState.pubRef;
      try { pub.onDisconnect().cancel(); } catch (e) {}
      try { removeP = Promise.all([removeP, pub.remove().catch(function () {})]); } catch (e) {}
    }
    presenceState.pubRef = null;
    presenceState.meRef = null;
    presenceState.sid = null;
    presenceState.started = false;
    if (!keepAuth) stopAlertWatch();
    return removeP;
  }

  function isUnlocked() {
    if (onlineMode()) return !!(fbUser && getUnlock() && getUnlock().ok);
    var u = getUnlock();
    return !!(u && u.ok);
  }

  var GrokAuth = {
    setBackend: function (b) { backend = b; },
    getBackend: function () { return backend; },
    activityNotice: ACTIVITY_NOTICE,
    whenReady: function () { return readyPromise; },
    usesOnlineAccounts: function () { return onlineMode() && backend && backend.name === "firebase"; },

    hasAccount: function () { return true; },

    isSignedIn: function () {
      return isUnlocked() && !accountBlocked;
    },

    isBlocked: function () {
      return !!accountBlocked;
    },

    onBlocked: null,

    currentUser: function () {
      var u = getUnlock();
      return u && u.ok ? u.username : null;
    },

    // Live list of signed-in players (name + page only). cb(list); returns unsubscribe.
    watchOnline: function (cb) {
      if (!fbRtdb || !fbUser) return function () {};
      var ref = fbRtdb.ref("online");
      var h = ref.on("value", function (snap) {
        var val = snap.val() || {};
        var out = [];
        Object.keys(val).forEach(function (uid) {
          var sessions = val[uid] || {};
          var pages = [], name = null;
          Object.keys(sessions).forEach(function (sid) {
            var s = sessions[sid];
            if (!s || typeof s !== "object") return;
            if (s.name) name = s.name;
            if (s.page && pages.indexOf(s.page) < 0) pages.push(s.page);
          });
          if (name) out.push({ uid: uid, name: name, pages: pages, me: uid === fbUser.uid });
        });
        out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        cb(out);
      }, function () { cb(null); });
      return function () { try { ref.off("value", h); } catch (e) {} };
    },

    currentUid: function () {
      return fbUser ? fbUser.uid : null;
    },

    // Same Firestore instance as sign-in (for Tour Sim online multiplayer, etc.).
    firestore: function () {
      return fbDb || null;
    },

    linkedUsername: function () { return backend.linkedUsername(); },

    createAccount: function (username, password) {
      return backend.createAccount(username, password).then(persistUnlock).then(function (account) {
        touchLastSeen({ type: "page", path: currentPath(), at: Date.now() });
        startPresence();
        return account;
      });
    },

    signIn: function (username, password) {
      return backend.signIn(username, password).then(persistUnlock).then(function (account) {
        touchLastSeen({ type: "page", path: currentPath(), at: Date.now() });
        startPresence();
        return account;
      });
    },

    signOut: function () {
      var done = stopPresence();
      stopBlockedWatch();
      accountBlocked = false;
      clearUnlock();
      return Promise.resolve(done).then(function () {
        if (fbAuth) {
          return fbAuth.signOut().then(function () { fbUser = null; });
        }
        setSession(null);
      });
    },

    logActivity: function (payload) {
      if (!onlineMode() || !fbUser) return Promise.resolve();
      return writeActivity(payload);
    },

    requireSession: function () {
      if (!onlineMode()) {
        if (this.isSignedIn()) return true;
        // Chrome treats each file:// path as its own origin, so the launcher
        // unlock cannot be read from a game page. Gate only the launcher then.
        if (location.protocol === "file:") return true;
        var url = launcherUrl();
        try { location.replace(url); } catch (e) { location.href = url; }
        return false;
      }
      if (fbReady) {
        if (accountBlocked) {
          var blockedUrl = launcherUrl() + (launcherUrl().indexOf("?") >= 0 ? "&" : "?") + "blocked=1";
          try { location.replace(blockedUrl); } catch (e) { location.href = blockedUrl; }
          return false;
        }
        if (this.isSignedIn()) {
          touchLastSeen();
          startBlockedWatch();
          startPresence();
          return true;
        }
        try { location.replace(launcherUrl()); } catch (e) { location.href = launcherUrl(); }
        return false;
      }
      try { document.documentElement.style.visibility = "hidden"; } catch (e) {}
      var self = this;
      readyPromise.then(function () {
        try { document.documentElement.style.visibility = ""; } catch (e) {}
        if (accountBlocked) {
          var blockedUrl = launcherUrl() + (launcherUrl().indexOf("?") >= 0 ? "&" : "?") + "blocked=1";
          try { location.replace(blockedUrl); } catch (e) { location.href = blockedUrl; }
        } else if (self.isSignedIn()) {
          touchLastSeen();
          startBlockedWatch();
          startPresence();
        } else {
          try { location.replace(launcherUrl()); } catch (e) { location.href = launcherUrl(); }
        }
      });
      return false;
    }
  };

  function markReady() {
    fbReady = true;
    readyResolve();
  }

  function startFirebase() {
    if (!onlineMode()) {
      backend = LocalBackend;
      markReady();
      return;
    }
    var base = scriptBase();
    var cfgUrl = base ? new URL("firebase-config.js", base).href : "firebase-config.js";
    var gstatic = "https://www.gstatic.com/firebasejs/" + FB_VERSION + "/";
    loadScript(cfgUrl).then(function () {
      var cfg = global.GG_FIREBASE_CONFIG;
      if (!cfg || !cfg.apiKey) throw new Error("Missing Firebase config");
      return loadScript(gstatic + "firebase-app-compat.js").then(function () {
        return loadScript(gstatic + "firebase-auth-compat.js");
      }).then(function () {
        return loadScript(gstatic + "firebase-firestore-compat.js");
      }).then(function () {
        return loadScript(gstatic + "firebase-database-compat.js").catch(function () {});
      }).then(function () { return cfg; });
    }).then(function (cfg) {
      if (!global.firebase) throw new Error("Firebase SDK failed to load");
      if (!cfg.databaseURL) cfg.databaseURL = "https://grok-games-hub-default-rtdb.firebaseio.com";
      fbApp = firebase.apps && firebase.apps.length ? firebase.apps[0] : firebase.initializeApp(cfg);
      fbAuth = firebase.auth();
      fbDb = firebase.firestore();
      try { fbRtdb = firebase.database ? firebase.database() : null; } catch (e) { fbRtdb = null; }
      backend = new FirebaseBackend();
      return new Promise(function (resolve) {
        var unsub = fbAuth.onAuthStateChanged(function (user) {
          unsub();
          fbUser = user || null;
          if (fbUser) {
            var u = getUnlock();
            if (!u || !u.ok) {
              var name = getLinkedUsername() || "player";
              persistUnlock({ username: name, uid: fbUser.uid, at: Date.now() });
            }
            startBlockedWatch();
            startPresence();
          } else if (getUnlock() && getUnlock().ok) {
            // Stale local unlock from the old shared-password gate, or a dropped session.
            clearUnlock();
          }
          resolve();
        });
      });
    }).then(markReady).catch(function (err) {
      console.warn("GrokAuth: online accounts unavailable", err && err.message ? err.message : err);
      backend = LocalBackend;
      // Do not keep an old unlock as a signed-in HTTPS session without Firebase.
      if (getUnlock() && getUnlock().ok && !fbUser) clearUnlock();
      markReady();
    });
  }

  global.GrokAuth = GrokAuth;
  startFirebase();
})(typeof window !== "undefined" ? window : this);
