/* Atrium: connector helpers and scheduled backups (kept in your account, optionally copied to Google Drive) */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic;

/* ---------- Google helpers (Calendar and Drive are called directly with your Google sign-in) ---------- */
const M = F.MCP = {};
const PL = () => window.AtriumPlatform;
M.msg = (e, server) => ({
  needs_reauth: `Atrium needs your permission for ${server} again. Tap “Reconnect Google” in Preferences.`,
  signed_out: `Sign in with Google (Preferences → Account) to use ${server}.`,
  api_disabled: `The ${server} API isn’t switched on for your Firebase project. Turn it on in console.cloud.google.com → APIs & Services → Library.`,
  server_unavailable: `${server} isn’t responding right now. Try again in a minute.`,
  not_found: `That item no longer exists in ${server}.`,
  tool_error: `${server} reported a problem: ${String((e && e.message) || '').slice(0, 180)}`,
  map: String((e && e.message) || '')
}[e && e.code] || (e && e.message) || (navigator.onLine ? 'Something went wrong.' : 'You’re offline. Atrium will try again when you’re back online.'));
M.b64 = s => { const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const DRIVE = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
const folders = {};
F.driveFolder = async (name, interactive) => {
  const P = PL(); if (!P || !P.user) throw { code: 'signed_out' };
  const key = 'drivefolder:' + name; if (folders[name]) return folders[name];
  const cached = F.ls.get(key, null); if (cached) return (folders[name] = cached);
  const q = encodeURIComponent(`name='${name.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const found = await P.gfetch(`${DRIVE}/files?q=${q}&fields=files(id)&spaces=drive`, {}, interactive);
  let id = found && found.files && found.files[0] && found.files[0].id;
  if (!id) { const r = await P.gfetch(`${DRIVE}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder' }) }, interactive); id = r.id; }
  F.ls.set(key, id); return (folders[name] = id);
};
F.driveUpload = async (blob, name, type, folderName, interactive) => {
  const P = PL(); if (!P || !P.user) throw { code: 'signed_out' };
  let parent; try { parent = await F.driveFolder(folderName, interactive); } catch (e) { if (e && e.code === 'not_found') { F.ls.set('drivefolder:' + folderName, null); delete folders[folderName]; parent = await F.driveFolder(folderName, interactive); } else throw e; }
  const meta = { name, mimeType: type, parents: [parent] };
  if (blob.size <= 4.5 * 1048576) {
    const b = 'atrium' + Date.now().toString(36);
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]);
    return P.gfetch(`${UP}/files?uploadType=multipart&fields=id,webViewLink`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body }, interactive);
  }
  const tok = await P.googleToken(interactive);
  const start = await fetch(`${UP}/files?uploadType=resumable&fields=id,webViewLink`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type }, body: JSON.stringify(meta) });
  const loc = start.headers.get('Location'); if (!start.ok || !loc) throw { code: 'tool_error', message: 'Google Drive didn’t accept the upload.' };
  const put = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': type }, body: blob });
  if (!put.ok) throw { code: 'tool_error', message: 'Upload to Google Drive failed.' };
  return put.json();
};

/* ---------- backups ---------- */
const B = F.Backup = {};
const CH = 150000, SKIP = ['backup', 'bkpart'];
const DEF = { auto: true, every: 24, keep: 14, drive: false, last: 0 };
B.cfg = () => ({ ...DEF, ...(S.settings.backup || {}) });
B.set = p => S.set({ backup: { ...B.cfg(), ...p } });
B.list = () => S.all('backup').sort((a, b) => b.at - a.at);
B.data = () => [...S.items.values()].filter(i => !SKIP.includes(i.kind));
B.run = async (reason = 'manual') => {
  const at = Date.now(), id = 'bk_' + at.toString(36);
  const items = B.data();
  const json = JSON.stringify({ app: 'Atrium', version: 1, exported: new Date(at).toISOString(), items });
  const parts = Math.max(1, Math.ceil(json.length / CH));
  for (let i = 0; i < parts; i++) S.put({ id: id + '_' + i, kind: 'bkpart', bk: id, n: i, data: json.slice(i * CH, (i + 1) * CH) }, true);
  const cnt = k => items.filter(x => x.kind === k && !x.deletedAt).length;
  S.put({ id, kind: 'backup', at, parts, size: json.length, reason, counts: { notes: cnt('note'), tasks: cnt('task'), events: cnt('event'), folders: cnt('folder'), habits: cnt('habit') } }, true);
  B.prune(); B.set({ last: at });
  const c = B.cfg();
  if (c.drive && reason !== 'before restore') B.toDrive(json, at).then(() => B.set({ driveLast: Date.now(), driveErr: '' })).catch(e => { const m = M.msg(e, 'Google Drive'); B.set({ driveErr: m }); if (reason === 'manual') F.toast('Saved in Atrium, but the Google Drive copy failed. ' + m); });
  return id;
};
B.prune = () => { const keep = B.cfg().keep; B.list().slice(keep).forEach(b => { for (let i = 0; i < (b.parts || 1); i++) S.items.delete(b.id + '_' + i), F.Sync.mark(b.id + '_' + i); S.items.delete(b.id); F.Sync.mark(b.id); }); S.emit(); };
B.json = id => { const b = S.get(id); if (!b) throw new Error('Backup not found'); let s = ''; for (let i = 0; i < b.parts; i++) { const p = S.get(id + '_' + i); if (!p) throw new Error('Part of this backup hasn’t finished syncing to this device yet. Try again in a moment.'); s += p.data; } return s; };
B.restore = async (id, mode) => {
  const data = JSON.parse(B.json(id));
  await B.run('before restore');
  const keepCfg = { backup: S.settings.backup, gcal: S.settings.gcal };
  if (mode === 'replace') for (const it of [...S.items.values()]) if (it.id !== 'settings' && !SKIP.includes(it.kind)) { S.items.delete(it.id); F.Sync.mark(it.id); }
  let n = 0;
  for (const it of data.items || []) { if (!it || !it.id || SKIP.includes(it.kind)) continue; if (it.id === 'settings') { S.set({ ...it, ...keepCfg, id: 'settings' }); continue; } S.items.set(it.id, { ...it, updated: Date.now() }); F.Sync.mark(it.id); n++; }
  S.emit(); F.applyTheme();
  F.toast(`Restored ${n} items from ${new Date(data.exported).toLocaleString()}. A copy of what you had before was saved too.`, 'reset');
};
B.check = () => { const c = B.cfg(); if (!c.auto || !F.Sync.ready) return; if (Date.now() - (c.last || 0) >= c.every * 3600e3 && B.data().some(x => ['note', 'task', 'event'].includes(x.kind))) B.run('auto').catch(e => console.error(e)); };
setInterval(() => B.check(), 15 * 60e3);
B.toDrive = async (json, at) => {
  const name = `Atrium backup ${D.key(new Date(at))} ${new Date(at).toTimeString().slice(0, 5).replace(':', '')}.json`;
  await F.driveUpload(new Blob([json], { type: 'application/json' }), name, 'application/json', 'Atrium backups', false);
};
B.connectDrive = async () => {
  const P = PL(); if (!P || !P.user) { F.toast(M.msg({ code: 'signed_out' }, 'Google Drive')); return; }
  try { await F.driveFolder('Atrium backups', true); } catch (e) { F.toast(M.msg(e, 'Google Drive')); return; }
  B.set({ drive: true, driveErr: '' }); F.toast('Each backup will also be saved to “Atrium backups” in your Google Drive', 'cloud');
};

/* UI card used on the Export page */
B.card = () => {
  const c = B.cfg(), list = B.list();
  const opt = (v, l, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`;
  return `<div class="card2" id="bkcard"><div class="row"><b style="font:700 15px var(--fd)">${ic('archive')} Automatic backups</b><span class="sp"></span><button class="switch ${c.auto ? 'on' : ''}" id="bkauto" aria-label="Automatic backups"></button></div>
    <div class="grid2"><label class="fld">How often<select class="inp" id="bkevery">${opt(6, 'Every 6 hours', c.every)}${opt(12, 'Twice a day', c.every)}${opt(24, 'Daily', c.every)}${opt(168, 'Weekly', c.every)}</select></label><label class="fld">Keep<select class="inp" id="bkkeep">${opt(7, 'Last 7', c.keep)}${opt(14, 'Last 14', c.keep)}${opt(30, 'Last 30', c.keep)}${opt(60, 'Last 60', c.keep)}</select></label></div>
    <div class="wtog">${ic('cloud')}<span style="flex:1">Also copy each backup to Google Drive${c.drive && c.driveLast ? `<br><small class="muted">Last copied ${esc(D.rel(c.driveLast))}</small>` : ''}${c.driveErr ? `<br><small style="color:var(--p1)">${esc(c.driveErr)}</small>` : ''}</span><button class="switch ${c.drive ? 'on' : ''}" id="bkdrive" aria-label="Copy backups to Google Drive"></button></div>
    <div class="row"><button class="btn sm pri" id="bknow">${ic('archive')} Back up now</button><span class="small muted">${c.last ? 'Last backup ' + esc(D.rel(c.last)) : 'No backups yet'} · runs while Atrium is open on any of your devices</span></div>
    ${list.length ? `<div style="display:grid;gap:4px;max-height:260px;overflow:auto">${list.map(b => `<div class="wtog" style="padding:6px 10px"><span style="flex:1;min-width:0"><b style="font-weight:600;font-size:13.5px">${esc(new Date(b.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</b><br><small class="muted">${b.counts ? `${b.counts.notes} notes · ${b.counts.tasks} tasks · ${b.counts.events} events` : ''} · ${F.fmtSize(b.size || 0)}${b.reason && b.reason !== 'auto' ? ' · ' + esc(b.reason) : ''}</small></span><button class="btn sm" data-bkdl="${b.id}" aria-label="Download">${ic('download')}</button><button class="btn sm" data-bkrs="${b.id}">Restore</button></div>`).join('')}</div>` : ''}
  </div>`;
};
B.bind = root => {
  const q = s => F.$(s, root); if (!q('#bkcard')) return;
  q('#bkauto').onclick = () => B.set({ auto: !B.cfg().auto });
  q('#bkevery').onchange = e => B.set({ every: +e.target.value });
  q('#bkkeep').onchange = e => { B.set({ keep: +e.target.value }); B.prune(); };
  q('#bkdrive').onclick = () => B.cfg().drive ? B.set({ drive: false }) : B.connectDrive();
  q('#bknow').onclick = async () => { await B.run('manual'); F.toast('Backup saved to your account', 'archive'); };
  root.querySelectorAll('[data-bkdl]').forEach(b => b.onclick = () => { try { const b2 = S.get(b.dataset.bkdl); F.saveFile(`Atrium backup ${D.key(new Date(b2.at))}.json`, B.json(b.dataset.bkdl)); } catch (e) { F.toast(e.message); } });
  root.querySelectorAll('[data-bkrs]').forEach(b => b.onclick = () => {
    const bk = S.get(b.dataset.bkrs);
    const m = F.modal(`<h3>${ic('reset')} Restore this backup?</h3><p style="margin:0">From <b>${esc(new Date(bk.at).toLocaleString())}</b>${bk.counts ? ` · ${bk.counts.notes} notes, ${bk.counts.tasks} tasks, ${bk.counts.events} events` : ''}.</p><p class="muted small" style="margin:0">Atrium saves a backup of what you have now first, so you can undo this.</p>
      <div class="mf"><button class="btn" data-x>Cancel</button><button class="btn" id="rsm">Merge into current</button><button class="btn pri" id="rsr">Replace everything</button></div>`);
    m.querySelector('[data-x]').onclick = F.closeLayer;
    const go = mode => { F.closeLayer(); B.restore(bk.id, mode).catch(e => F.toast(e.message || 'Restore failed')); };
    m.querySelector('#rsm').onclick = () => go('merge'); m.querySelector('#rsr').onclick = () => go('replace');
  });
};
}
