/* Atrium ↔ Google Calendar two-way sync across the calendars you choose, using the Google Calendar API */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, M = F.MCP;
const SV = 'Google Calendar', API = 'https://www.googleapis.com/calendar/v3';
const PL = () => window.AtriumPlatform;
const G = F.GCal = { busy: false, applying: false };
const DEF = { on: false, cals: [], sel: null, def: null, taskCal: '', tasks: false, auto: true, last: 0, err: '' };
/* settings, upgraded from the one-calendar version (cal/calName) */
G.cfg = () => {
  const c = { ...DEF, ...(S.settings.gcal || {}) };
  if (!Array.isArray(c.sel) || !c.sel.length) c.sel = [c.cal || 'primary'];
  if (!c.def || !c.sel.includes(c.def)) c.def = c.sel.find(id => !G.isRo(id, c)) || c.sel[0];
  return c;
};
G.set = p => S.set({ gcal: { ...G.cfg(), ...p } });
G.cal = (id, c = G.cfg()) => c.cals.find(x => x.id === id) || null;
G.isRo = (id, c = G.cfg()) => !!(c.cals.find(x => x.id === id) || {}).ro;
G.calName = id => { const x = G.cal(id); return x ? x.name : id === 'primary' ? 'Primary calendar' : id; };
G.color = id => { const x = id && G.cal(id); return x && x.color ? x.color : null; };
G.writable = () => { const c = G.cfg(); return c.sel.filter(id => !G.isRo(id, c)); };
const device = F.ls.get('device', null) || (() => { const d = F.uid('dev'); F.ls.set('device', d); return d; })();

/* ---------- time helpers ---------- */
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } })();
const rfc = (date, time) => { const d = D.parse(date); const [h, m] = (time || '00:00').split(':').map(Number); d.setHours(h, m, 0, 0); return d.toISOString(); };
const local = (date, time) => `${date}T${time || '00:00'}:00`;
const when = v => {
  if (!v) return null;
  if (v.dateTime) { const d = new Date(v.dateTime); return isNaN(d) ? null : { date: D.key(d), time: D.hm(d.getHours() * 60 + d.getMinutes()) }; }
  if (v.date) return { date: String(v.date).slice(0, 10), allDay: true };
  return null;
};
const rrule = r => { if (!r) return null; if (r.f === 'weekdays') return 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'; const by = r.f === 'weekly' && r.days && r.days.length ? ';BYDAY=' + r.days.map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',') : ''; return `RRULE:FREQ=${r.f.toUpperCase()}${r.n > 1 ? ';INTERVAL=' + r.n : ''}${by}`; };
const sig = e => JSON.stringify([e.title || '', e.date, e.allDay ? '' : e.start, e.allDay ? '' : e.end, !!e.allDay, e.location || '', e.notes || '', e.rec ? e.rec.f + (e.rec.n || 1) : '']);
const tsig = t => JSON.stringify([t.title || '', t.due, t.time, t.dur || 30, S.isDone(t)]);

/* ---------- Google Calendar API ---------- */
const enc = encodeURIComponent;
const api = (path, opts = {}, interactive = false) => { const P = PL(); if (!P || !P.user) throw { code: 'signed_out' }; return P.gfetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } }, interactive); };
G.listCalendars = async interactive => {
  const out = []; let token = '';
  do { const r = await api(`/users/me/calendarList?maxResults=250&minAccessRole=reader${token ? '&pageToken=' + enc(token) : ''}`, {}, interactive); out.push(...(r.items || [])); token = r.nextPageToken || ''; } while (token && out.length < 1000);
  return out.map(c => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, primary: !!c.primary, ro: !['owner', 'writer'].includes(c.accessRole), color: /^#[0-9a-f]{6}$/i.test(c.backgroundColor || '') ? c.backgroundColor : null })).sort((a, b) => b.primary - a.primary || a.ro - b.ro || a.name.localeCompare(b.name));
};
async function listEvents(cal, from, to) {
  const out = []; let token = '', pages = 0;
  do {
    const q = `timeMin=${enc(rfc(from, '00:00'))}&timeMax=${enc(rfc(to, '23:59'))}&singleEvents=true&maxResults=2500&showDeleted=false${token ? '&pageToken=' + enc(token) : ''}`;
    const r = await api(`/calendars/${enc(cal)}/events?${q}`);
    out.push(...(r.items || [])); token = r.nextPageToken || '';
  } while (token && ++pages < 10);
  return { events: out, complete: !token };
}
const body = e => ({
  summary: e.title || 'Untitled', description: e.notes || '', location: e.location || '',
  start: e.allDay ? { date: e.date } : { dateTime: local(e.date, e.start), timeZone: tz },
  end: e.allDay ? { date: D.add(e.date, 1) } : { dateTime: local(e.date, e.end && D.mins(e.end) > D.mins(e.start) ? e.end : D.hm(Math.min(1439, D.mins(e.start) + 30))), timeZone: tz },
  ...(e.rec ? { recurrence: [rrule(e.rec)] } : {})
});
const asEvent = t => ({ title: '☐ ' + t.title, date: t.due, start: t.time, end: D.hm(Math.min(1439, D.mins(t.time) + (t.dur || 30))), allDay: false, notes: (t.desc ? t.desc + '\n\n' : '') + 'Task from Atrium' });
const create = async (cal, e) => (await api(`/calendars/${enc(cal)}/events`, { method: 'POST', body: JSON.stringify(body(e)) })).id;
const update = async (cal, gid, e) => { try { await api(`/calendars/${enc(cal)}/events/${enc(gid)}`, { method: 'PATCH', body: JSON.stringify(body(e)) }); return gid; } catch (x) { if (x && x.code === 'not_found') return create(cal, e); throw x; } };
const remove = async (cal, gid) => { try { await api(`/calendars/${enc(cal)}/events/${enc(gid)}`, { method: 'DELETE' }); } catch (x) { if (!(x && x.code === 'not_found')) throw x; } };
const move = async (from, to, gid) => (await api(`/calendars/${enc(from)}/events/${enc(gid)}/move?destination=${enc(to)}`, { method: 'POST' })).id;

/* ---------- sync ---------- */
G.sync = async ({ manual } = {}) => {
  const c = G.cfg(); const P = PL();
  if (!c.on || G.busy || !P || !P.user) return;
  if (!navigator.onLine) { if (manual) F.toast('You’re offline. Calendar will sync when you’re back online.'); return; }
  G.busy = true; G.render();
  try {
    if (F.Sync.col) { try { const r = await F.Sync.col.doc('gcal').acquire({ holder: device, ttlMs: 120000 }); if (!r.acquired) { if (manual) F.toast('Another of your devices is syncing Google Calendar right now'); return; } } catch {} }
    if (manual) await P.googleToken(true);
    const td = D.today(), from = D.add(td, -30), to = D.add(td, 180);
    const put = it => { G.applying = true; S.put(it, true); G.applying = false; };
    const can = id => c.sel.includes(id) && !G.isRo(id, c);
    let pushed = 0, pulled = 0;
    /* events: moves, deletions, new ones and edits */
    for (const e of S.all('event', true)) {
      if (e.gid && !e.gcal) e.gcal = c.def;
      if (e.gmove) {
        const fromCal = e.gmove;
        delete e.gmove;
        if (e.gid) {
          if (e.gcal === 'none' || e.deletedAt) { if (can(fromCal)) await remove(fromCal, e.gid); e.gid = null; delete e.gsig; }
          else if (can(fromCal) && can(e.gcal)) { e.gid = (await move(fromCal, e.gcal, e.gid)) || e.gid; e.gsig = ''; }
          else { e.gid = null; delete e.gsig; }
        }
        put(e); pushed++;
      }
      if (e.deletedAt) { if (e.gid) { if (can(e.gcal)) await remove(e.gcal, e.gid); e.gid = null; put(e); pushed++; } continue; }
      if (e.gcal === 'none') continue;
      if (!e.gid) {
        const target = e.gcal || c.def;
        if (e.sample || (!e.rec && e.date < from) || !can(target)) continue;
        const id = await create(target, e); if (id) { e.gid = id; e.gcal = target; e.gsrc = e.gsrc || 'a'; e.gsig = sig(e); put(e); pushed++; }
      } else if (e.gsig !== sig(e) && can(e.gcal)) { e.gid = (await update(e.gcal, e.gid, e)) || e.gid; e.gsig = sig(e); put(e); pushed++; }
    }
    /* timed tasks, as blocks in the chosen calendar */
    const tcal = can(c.taskCal) ? c.taskCal : c.def;
    for (const t of S.all('task', true)) {
      const want = c.tasks && can(tcal) && !t.sample && !t.deletedAt && !t.gskip && !S.isDone(t) && t.due && t.time && t.due >= from && t.due <= to;
      if (t.gid && (!want || (t.gcal && t.gcal !== tcal))) { if (can(t.gcal || tcal)) await remove(t.gcal || tcal, t.gid); t.gid = null; delete t.gsig; delete t.gcal; put(t); pushed++; }
      if (want && !t.gid) { const id = await create(tcal, asEvent(t)); if (id) { t.gid = id; t.gcal = tcal; t.gsig = tsig(t); put(t); pushed++; } }
      else if (want && t.gsig !== tsig(t)) { t.gid = (await update(tcal, t.gid, asEvent(t))) || t.gid; t.gsig = tsig(t); put(t); pushed++; }
    }
    /* pull every chosen calendar */
    const byKey = new Map(); for (const it of [...S.all('event', true), ...S.all('task', true)]) if (it.gid) byKey.set((it.gcal || c.def) + '|' + it.gid, it);
    const seen = new Set(), done = new Set();
    for (const calId of c.sel) {
      const { events, complete } = await listEvents(calId, from, to);
      if (complete) done.add(calId);
      for (const ge of events) {
        const id = ge.id; if (!id || ge.status === 'cancelled') continue; seen.add(calId + '|' + id);
        const mine = ge.recurringEventId && byKey.get(calId + '|' + ge.recurringEventId); if (mine && mine.kind === 'event' && mine.rec) { seen.add(calId + '|' + ge.recurringEventId); continue; }
        const st = when(ge.start), en = when(ge.end); if (!st) continue;
        const data = { title: ge.summary || '(No title)', date: st.date, allDay: !!st.allDay, start: st.time || '09:00', end: (en && en.time && en.date === st.date) ? en.time : D.hm(Math.min(1439, D.mins(st.time || '09:00') + 60)), location: ge.location || '', notes: typeof ge.description === 'string' ? ge.description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').slice(0, 4000) : '' };
        const loc = byKey.get(calId + '|' + id);
        if (!loc) { G.applying = true; S.create('event', { ...data, color: null, gid: id, gcal: calId, gsrc: 'g', gsig: sig(data) }); G.applying = false; pulled++; }
        else if (loc.kind === 'task') { if (loc.due !== data.date || loc.time !== data.start) { loc.due = data.date; loc.time = data.start; loc.gsig = tsig(loc); put(loc); pulled++; } }
        else if (!loc.rec && sig(data) !== loc.gsig) { Object.assign(loc, data); delete loc.deletedAt; loc.gsig = sig(loc); put(loc); pulled++; }
      }
    }
    for (const [key, it] of byKey) {
      const calId = key.split('|')[0];
      if (!done.has(calId) || seen.has(key) || it.deletedAt) continue;
      if (it.kind === 'event' && !it.rec && it.date >= from && it.date <= to) { it.deletedAt = Date.now(); it.gid = null; put(it); pulled++; }
      if (it.kind === 'task' && it.due >= from && it.due <= to) { it.gid = null; it.gskip = true; put(it); }
    }
    G.set({ last: Date.now(), err: '' });
    if (manual) F.toast(`Google Calendar synced · ${pushed} sent, ${pulled} received`, 'cal');
  } catch (e) {
    console.error(e); const m = M.msg(e, SV); G.set({ err: m }); if (manual) F.toast(m);
  } finally { G.busy = false; G.applying = false; S.emit(); G.render(); }
};
G.connect = async () => {
  const P = PL();
  if (!P || !P.user) { F.toast('Sign in with Google first (Preferences → Account).'); return; }
  try {
    const cals = await G.listCalendars(true);
    const prim = cals.find(c => c.primary) || cals.find(c => !c.ro);
    const id = prim ? prim.id : 'primary';
    G.set({ on: true, cals: cals.slice(0, 100), sel: [id], def: id, err: '' });
    F.toast('Google Calendar connected. Choose more calendars in Preferences if you like.', 'cal');
    G.sync({ manual: true });
  } catch (e) { const m = M.msg(e, SV); G.set({ err: m }); F.toast(m); }
};
/* turning a calendar off: its events leave Atrium (they stay in Google); events you made in Atrium stay, unsynced */
G.toggleCal = id => {
  const c = G.cfg(); const on = c.sel.includes(id);
  if (on && c.sel.length === 1) { F.toast('Keep at least one calendar, or use Stop syncing'); return; }
  const sel = on ? c.sel.filter(x => x !== id) : [...c.sel, id];
  if (on) {
    G.applying = true;
    for (const it of [...S.all('event', true), ...S.all('task', true)]) {
      if ((it.gcal || c.def) !== id || !it.gid) continue;
      if (it.kind === 'event' && it.gsrc === 'g') { S.items.delete(it.id); F.Sync.mark(it.id); continue; }
      delete it.gid; delete it.gsig; if (it.kind === 'event') it.gcal = 'none'; else delete it.gcal; S.put(it, true);
    }
    G.applying = false;
  }
  const def = sel.includes(c.def) ? c.def : (sel.find(x => !G.isRo(x, c)) || sel[0]);
  G.set({ sel, def, taskCal: sel.includes(c.taskCal) ? c.taskCal : '' });
  F.toast(on ? `${G.calName(id)} is no longer synced. Its events were removed from Atrium; they’re still in Google.` : `Now syncing ${G.calName(id)}`, 'cal');
  if (!on) G.sync({ manual: true }); else S.emit();
};
G.disconnect = () => { G.set({ on: false }); F.toast('Google Calendar sync stopped. Events already copied stay in both places.', 'cal'); };
G.soon = F.debounce(() => { const c = G.cfg(); if (c.on && c.auto && !G.busy) G.sync(); }, 15000);
setInterval(() => { const c = G.cfg(); if (c.on && c.auto && document.visibilityState === 'visible' && Date.now() - (c.last || 0) > 9 * 60e3) G.sync(); }, 60e3);
document.addEventListener('visibilitychange', () => { const c = G.cfg(); if (document.visibilityState === 'visible' && c.on && c.auto && Date.now() - (c.last || 0) > 3 * 60e3) G.sync(); });

/* calendar picker for the event editor */
G.pickerHtml = cur => {
  const c = G.cfg(); if (!c.on) return '';
  const w = G.writable(); const val = cur === undefined || cur === null ? c.def : cur;
  const opts = [...w.map(id => `<option value="${esc(id)}" ${val === id ? 'selected' : ''}>${esc(G.calName(id))}${id === c.def ? ' (default)' : ''}</option>`), `<option value="none" ${val === 'none' ? 'selected' : ''}>Atrium only (not in Google)</option>`];
  if (val && val !== 'none' && !w.includes(val)) opts.unshift(`<option value="${esc(val)}" selected>${esc(G.calName(val))} (read-only)</option>`);
  return `<label class="fld">Calendar<select class="inp" id="egcal" ${val && val !== 'none' && G.isRo(val) ? 'disabled' : ''}>${opts.join('')}</select></label>`;
};

/* ---------- UI ---------- */
G.badge = () => { const c = G.cfg(); return c.on ? `<button class="btn sm ${c.err ? 'dan' : ''}" id="gsync" title="${esc(c.err || 'Sync with Google Calendar')}">${ic(G.busy ? 'clock' : 'repeat')} ${G.busy ? 'Syncing…' : c.err ? 'Sync issue' : c.last ? 'Google · ' + esc(D.rel(c.last)) : 'Sync Google'}</button>` : `<button class="btn sm ghost" id="gsync">${ic('cal')} Connect Google</button>`; };
G.bindBadge = root => { const b = F.$('#gsync', root); if (b) b.onclick = () => G.cfg().on ? G.sync({ manual: true }) : F.go('prefs'); };
G.render = () => { const b = F.$('#gsync'); if (b) { b.outerHTML = G.badge(); G.bindBadge(document); } const s = F.$('#gcalsec'); if (s && !s.contains(document.activeElement)) { s.outerHTML = G.section(); G.bindSection(document); } };
G.section = () => {
  const c = G.cfg(), P = PL(), signed = P && P.user;
  if (!c.on) return `<section class="card2" id="gcalsec"><h2>Google Calendar</h2><p class="sd">Two-way sync: events you add in Atrium appear in Google Calendar, and events from Google Calendar appear here. You choose which calendars Atrium can use.</p>
    ${c.err ? `<p class="small" style="color:var(--p1);margin:0">${esc(c.err)}</p>` : ''}<div class="row"><button class="btn pri" id="gcon" ${signed ? '' : 'disabled'}>${ic('cal')} Connect Google Calendar</button>${signed ? '' : '<span class="small muted">Sign in with Google first, under Account.</span>'}</div></section>`;
  const cals = c.cals.length ? c.cals : c.sel.map(id => ({ id, name: G.calName(id) }));
  const w = G.writable();
  const opt = (id, cur, extra = '') => `<option value="${esc(id)}" ${id === cur ? 'selected' : ''}>${esc(G.calName(id))}${extra}</option>`;
  return `<section class="card2" id="gcalsec"><div class="row"><h2 style="margin:0;flex:1">Google Calendar</h2><span class="chip" style="--c:${c.err ? 'var(--p1)' : '#2fb27a'}">${c.err ? 'Needs attention' : 'Connected'}</span></div>
    <p class="sd">${G.busy ? 'Syncing now…' : c.last ? 'Last synced ' + esc(D.rel(c.last)) + '.' : 'Not synced yet.'} Atrium only reads and changes the calendars switched on below, from 30 days ago to 6 months ahead.</p>
    ${c.err ? `<p class="small" style="color:var(--p1);margin:0">${esc(c.err)}</p>` : ''}
    <div class="fld">Calendars Atrium can use<div style="display:grid;gap:6px;margin-top:4px">${cals.map(x => `<div class="wtog"><span class="sw" style="width:12px;height:12px;border-radius:4px;background:${esc(x.color || 'var(--acc)')};flex:none"></span><span style="flex:1;min-width:0;color:var(--ink)">${esc(x.name)}${x.primary ? ' <small class="muted">(primary)</small>' : ''}${x.ro ? ' <small class="muted">(read-only: shown, not changed)</small>' : ''}</span><button class="switch ${c.sel.includes(x.id) ? 'on' : ''}" data-gtog="${esc(x.id)}" aria-label="Sync ${esc(x.name)}"></button></div>`).join('')}</div></div>
    <div class="grid2"><label class="fld">New events go to<select class="inp" id="gdef">${w.length ? w.map(id => opt(id, c.def)).join('') : '<option>No writable calendar switched on</option>'}</select></label>
    ${c.tasks ? `<label class="fld">Timed tasks go to<select class="inp" id="gtcal"><option value="" ${c.taskCal ? '' : 'selected'}>Same as new events</option>${w.map(id => opt(id, c.taskCal)).join('')}</select></label>` : ''}</div>
    <div class="wtog">${ic('repeat')}<span style="flex:1">Sync automatically<br><small class="muted">Every few minutes while Atrium is open, and soon after you change an event</small></span><button class="switch ${c.auto ? 'on' : ''}" id="gauto" aria-label="Sync automatically"></button></div>
    <div class="wtog">${ic('check')}<span style="flex:1">Also send tasks that have a time<br><small class="muted">They appear in Google Calendar as ☐ blocks and disappear when done</small></span><button class="switch ${c.tasks ? 'on' : ''}" id="gtasks" aria-label="Send timed tasks"></button></div>
    <div class="row"><button class="btn sm pri" id="gnow">${ic('repeat')} Sync now</button><button class="btn sm" id="grefresh">Refresh calendar list</button><span class="sp"></span><button class="btn sm dan" id="goff">Stop syncing</button></div></section>`;
};
G.bindSection = root => {
  const q = s => F.$(s, root); if (!q('#gcalsec')) return;
  const con = q('#gcon'); if (con) con.onclick = G.connect;
  F.$$('[data-gtog]', root).forEach(b => b.onclick = () => G.toggleCal(b.dataset.gtog));
  const d = q('#gdef'); if (d) d.onchange = () => { G.set({ def: d.value }); F.toast('New events will go to ' + G.calName(d.value), 'cal'); };
  const tc = q('#gtcal'); if (tc) tc.onchange = () => { G.set({ taskCal: tc.value }); G.sync({ manual: true }); };
  const a = q('#gauto'); if (a) a.onclick = () => G.set({ auto: !G.cfg().auto });
  const t = q('#gtasks'); if (t) t.onclick = () => { G.set({ tasks: !G.cfg().tasks }); G.sync({ manual: true }); };
  const n = q('#gnow'); if (n) n.onclick = () => G.sync({ manual: true });
  const r = q('#grefresh'); if (r) r.onclick = async () => { try { const cals = await G.listCalendars(true); G.set({ cals }); F.toast(`Found ${cals.length} calendars`, 'cal'); } catch (e) { F.toast(M.msg(e, SV)); } };
  const o = q('#goff'); if (o) o.onclick = G.disconnect;
};
}
