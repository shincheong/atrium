/* Atrium platform layer: Firebase sign-in and sync, Google access tokens, files and notifications.
   Bundled by esbuild into dist/js/platform.js and exposed as window.AtriumPlatform. */
import { initializeApp } from 'firebase/app';
import { initializeAuth, getAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithCredential, signInWithPopup, onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot, runTransaction } from 'firebase/firestore';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App } from '@capacitor/app';

const AtriumGoogle = registerPlugin('AtriumGoogle');
export const SCOPES = ['https://www.googleapis.com/auth/calendar', 'https://www.googleapis.com/auth/drive.file'];
const cfg = window.ATRIUM_CONFIG || {};
const native = Capacitor.isNativePlatform();
const configured = !!(cfg.firebase && cfg.firebase.apiKey && !/PASTE/.test(cfg.firebase.apiKey));
const P = { native, configured, user: null };

let app, auth, fs;
if (configured) {
  app = initializeApp(cfg.firebase);
  try { auth = initializeAuth(app, native ? { persistence: indexedDBLocalPersistence } : { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver }); }
  catch { auth = getAuth(app); }
  fs = initializeFirestore(app, { localCache: persistentLocalCache(native ? {} : { tabManager: persistentMultipleTabManager() }) });
}

/* ---------- auth ---------- */
const userOf = u => u ? { uid: u.uid, email: u.email || '', name: u.displayName || '', photo: u.photoURL || '' } : null;
let readyP = null;
P.ready = () => readyP || (readyP = new Promise(res => { if (!configured) return res(null); const off = onAuthStateChanged(auth, u => { off(); P.user = userOf(u); res(P.user); }); }));
if (configured) onAuthStateChanged(auth, u => { P.user = userOf(u); });

/* access token for Google Calendar and Drive, kept for its lifetime (about an hour) */
let tok = (() => { try { return JSON.parse(localStorage.getItem('atrium:gtok') || 'null'); } catch { return null; } })();
const keepTok = (t, life = 3300) => { tok = t ? { t, exp: Date.now() + life * 1000 } : null; try { localStorage.setItem('atrium:gtok', JSON.stringify(tok)); } catch {} };
P.clearToken = () => keepTok(null);
P.hasToken = () => !!(tok && tok.exp > Date.now());

P.signIn = async () => {
  if (!configured) throw new Error('Atrium isn’t set up with Firebase yet.');
  if (native) {
    const r = await FirebaseAuthentication.signInWithGoogle({ scopes: SCOPES });
    const c = r.credential || {};
    const cred = GoogleAuthProvider.credential(c.idToken, c.accessToken);
    const res = await signInWithCredential(auth, cred);
    if (c.accessToken) keepTok(c.accessToken);
    P.user = userOf(res.user); return P.user;
  }
  const provider = new GoogleAuthProvider();
  SCOPES.forEach(s => provider.addScope(s));
  provider.setCustomParameters({ prompt: 'select_account' });
  const res = await signInWithPopup(auth, provider);
  const c = GoogleAuthProvider.credentialFromResult(res);
  if (c && c.accessToken) keepTok(c.accessToken);
  P.user = userOf(res.user); return P.user;
};
P.signOut = async () => { try { if (native) await FirebaseAuthentication.signOut(); } catch {} await fbSignOut(auth); keepTok(null); P.user = null; };

/* interactive=false never shows a screen; it throws {code:'needs_reauth'} when Google wants the person to tap */
P.googleToken = async (interactive = false) => {
  if (P.hasToken()) return tok.t;
  if (!P.user) throw { code: 'signed_out' };
  if (native) {
    try { const r = await AtriumGoogle.authorize({ scopes: SCOPES }); keepTok(r.accessToken); return r.accessToken; }
    catch (e) { if (!interactive) throw { code: 'needs_reauth' }; }
    const r = await FirebaseAuthentication.signInWithGoogle({ scopes: SCOPES });
    if (!r.credential || !r.credential.accessToken) throw { code: 'needs_reauth' };
    keepTok(r.credential.accessToken); return r.credential.accessToken;
  }
  if (!interactive) throw { code: 'needs_reauth' };
  const provider = new GoogleAuthProvider(); SCOPES.forEach(s => provider.addScope(s));
  provider.setCustomParameters({ login_hint: P.user.email });
  const res = await signInWithPopup(auth, provider);
  const c = GoogleAuthProvider.credentialFromResult(res);
  if (!c || !c.accessToken) throw { code: 'needs_reauth' };
  keepTok(c.accessToken); return c.accessToken;
};
/* fetch a Google API with the token; refreshes once on 401 */
P.gfetch = async (url, opts = {}, interactive = false) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await P.googleToken(interactive);
    const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + t } });
    if (r.status === 401) { keepTok(null); if (attempt === 0 && native) continue; throw { code: 'needs_reauth' }; }
    if (r.status === 403) { const j = await r.json().catch(() => ({})); const m = (j.error && j.error.message) || 'Access denied'; throw { code: /insufficient|scope/i.test(m) ? 'needs_reauth' : /not been used|disabled/i.test(m) ? 'api_disabled' : 'tool_error', message: m }; }
    if (r.status === 404 || r.status === 410) throw { code: 'not_found' };
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw { code: r.status >= 500 ? 'server_unavailable' : 'tool_error', message: (j.error && j.error.message) || r.statusText }; }
    return r.status === 204 ? null : r.json();
  }
};

/* ---------- Firestore, shaped like the store API the app was written for ---------- */
const enc = d => ({ k: d.kind || '', u: d.updated || 0, j: JSON.stringify(d) });
const dec = d => { if (!d) return undefined; if (typeof d.j === 'string') { try { return JSON.parse(d.j); } catch { return undefined; } } return d; };
const wrap = d => ({ id: d.id, exists: d.exists(), data: () => dec(d.data()), metadata: d.metadata });
const errCode = e => ({ 'permission-denied': 'revoked', unauthenticated: 'revoked', 'resource-exhausted': 'quota_exceeded', 'invalid-argument': 'invalid_argument', unavailable: 'unavailable' }[e && e.code] || 'unavailable');
P.dbFor = uid => ({
  collection: () => {
    const col = collection(fs, 'users', uid, 'items');
    return {
      onSnapshot: (next, err) => onSnapshot(col, { includeMetadataChanges: true }, snap => next({
        docs: snap.docs.map(wrap), empty: snap.empty, size: snap.size,
        metadata: { fromCache: snap.metadata.fromCache, hasPendingWrites: snap.metadata.hasPendingWrites },
        docChanges: () => snap.docChanges().map(c => ({ type: c.type, doc: wrap(c.doc) }))
      }), e => err && err({ code: errCode(e), message: e.message })),
      doc: id => ({
        set: async data => { try { await setDoc(doc(col, id), enc(data)); } catch (e) { throw { code: errCode(e), message: e.message }; } },
        delete: async () => { try { await deleteDoc(doc(col, id)); } catch (e) { throw { code: errCode(e), message: e.message }; } },
        acquire: async ({ holder, ttlMs = 30000 }) => {
          const ref = doc(fs, 'users', uid, 'locks', id);
          try {
            return await runTransaction(fs, async tx => { const s = await tx.get(ref); const v = s.exists() ? s.data() : null; if (v && v.until > Date.now() && v.holder !== holder) return { acquired: false }; tx.set(ref, { holder, until: Date.now() + ttlMs }); return { acquired: true }; });
          } catch { return { acquired: true }; }
        }
      })
    };
  }
});

/* ---------- files ---------- */
const blobToB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(b); });
P.saveFile = async (name, data) => {
  const blob = typeof data === 'string' ? new Blob([data], { type: 'text/plain;charset=utf-8' }) : data;
  if (native) {
    const path = 'exports/' + name;
    const w = typeof data === 'string'
      ? await Filesystem.writeFile({ path, data, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })
      : await Filesystem.writeFile({ path, data: await blobToB64(blob), directory: Directory.Cache, recursive: true });
    try { await Share.share({ title: name, files: [w.uri], dialogTitle: 'Save or send ' + name }); }
    catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; return false; }
    return true;
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); return true;
};

/* ---------- notifications ---------- */
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 2000000000; };
P.notifyPermission = async () => { if (native) { const r = await LocalNotifications.requestPermissions(); return r.display === 'granted'; } if ('Notification' in window) return (await Notification.requestPermission()) === 'granted'; return false; };
/* replaces every reminder Atrium scheduled with this list: [{key, at (ms), title, body}] */
P.scheduleReminders = async list => {
  if (!native) return;
  try {
    const perm = await LocalNotifications.checkPermissions(); if (perm.display !== 'granted') return;
    const pending = await LocalNotifications.getPending();
    const mine = (pending.notifications || []).filter(n => n.extra && n.extra.atrium);
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map(n => ({ id: n.id })) });
    const now = Date.now();
    const notes = list.filter(r => r.at > now).slice(0, 60).map(r => ({ id: hash(r.key), title: r.title, body: r.body, schedule: { at: new Date(r.at), allowWhileIdle: true }, extra: { atrium: 1, open: r.open || '' }, smallIcon: 'ic_stat_atrium' }));
    if (notes.length) await LocalNotifications.schedule({ notifications: notes });
  } catch (e) { console.warn('reminders', e); }
};
P.onNotificationTap = fn => { if (native) LocalNotifications.addListener('localNotificationActionPerformed', a => fn(a.notification && a.notification.extra || {})); };
P.notify = msg => { if (native) return; try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Atrium', { body: msg }); } catch {} };

/* ---------- look and back button ---------- */
P.setBars = (bg, dark) => { if (!native) return; StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {}); StatusBar.setBackgroundColor({ color: bg }).catch(() => {}); };
P.onBack = fn => { if (native) App.addListener('backButton', fn); };
P.exitApp = () => native && App.exitApp();
P.onResume = fn => { if (native) App.addListener('resume', fn); };

window.AtriumPlatform = P;
window.dispatchEvent(new Event('atrium-platform'));
