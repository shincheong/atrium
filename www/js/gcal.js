/* Atrium ↔ Google Calendar two-way sync, using the Google Calendar API with your Google sign-in */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, M = F.MCP;
const SV = 'Google Calendar', API = 'https://www.googleapis.com/calendar/v3';
const PL = () => window.AtriumPlatform;
const G = F.GCal = { busy: false, applying: false };
const DEF = { on: false, cal: 'primary', calName: 'Primary calendar', cals: [], tasks: false, auto: true, last: 0, err: '' };
G.cfg = () => ({ ...DEF, ...(S.settings.gcal || {}) });
G.set = p => S.set({ gcal: { ...G.cfg(), ...p } });
const device = F.ls.get('device', null) || (() => { const d = F.uid('dev'); F.ls.set('device', d); return d; })();

/* ---------- time helpers ---------- */
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } })();
const pad = n => String(n).padStart(2, '0');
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
const cal = () => encodeURIComponent(G.cfg().cal || 'primary');
const api = (path, opts = {}, interactive = false) => { const P = PL(); if (!P || !P.user) throw { code: 'signed_out' }; return P.gfetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } }, interactive); };
G.listCalendars = async interactive => {
  const out = []; let token = '';
  do { const r = await api(`/users/me/calendarList?maxResults=250&minAccessRole=reader${token ? '&pageToken=' + encodeURIComponent(token) : ''}`, {}, interactive); out.push(...(r.items || [])); token = r.nextPageToken || ''; } while (token && out.length < 1000);
  return out.map(c => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, primary: !!c.primary, ro: !['owner', 'writer'].includes(c.accessRole) })).sort((a, b) => b.primary - a.primary || a.ro - b.ro);
};
async function listEvents(from, to) {
  const out = []; let token = '', pages = 0;
  do {
    const q = `timeMin=${encodeURIComponent(rfc(from, '00:00'))}&timeMax=${encodeURIComponent(rfc(to, '23:59'))}&singleEvents=true&maxResults=2500&showDeleted=false${token ? '&pageToken=' + encodeURIComponent(token) : ''}`;
    const r = await api(`/calendars/${cal()}/events?${q}`);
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
const create = async e => (await api(`/calendars/${cal()}/events`, { method: 'POST', body: JSON.stringify(body(e)) })).id;
const update = async (gid, e) => { try { await api(`/calendars/${cal()}/events/${encodeURIComponent(gid)}`, { method: 'PATCH', body: JSON.stringify(body(e)) }); return gid; } catch (x) { if (x && x.code === 'not_found') return create(e); throw x; } };
const remove = async gid => { try { await api(`/calendars/${cal()}/events/${encodeURIComponent(gid)}`, { method: 'DELETE' }); } catch (x) { if (!(x && x.code === 'not_found')) throw x; } };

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
    const ro = (c.cals.find(x => x.id === c.cal) || {}).ro;
    let pushed = 0, pulled = 0;
    if (!ro) {
      for (const e of S.all('event', true)) {
        if (e.deletedAt) { if (e.gid) { await remove(e.gid); e.gid = null; put(e); pushed++; } continue; }
        if (!e.gid) { if (e.sample || (!e.rec && e.date < from)) continue; const id = await create(e); if (id) { e.gid = id; e.gsrc = e.gsrc || 'a'; e.gsig = sig(e); put(e); pushed++; } }
        else if (e.gsig !== sig(e)) { const id = await update(e.gid, e); e.gid = id || e.gid; e.gsig = sig(e); put(e); pushed++; }
      }
      for (const t of S.all('task', true)) {
        const want = c.tasks && !t.sample && !t.deletedAt && !t.gskip && !S.isDone(t) && t.due && t.time && t.due >= from && t.due <= to;
        if (!want && t.gid) { await remove(t.gid); t.gid = null; delete t.gsig; put(t); pushed++; }
        else if (want && !t.gid) { const id = await create(asEvent(t)); if (id) { t.gid = id; t.gsig = tsig(t); put(t); pushed++; } }
        else if (want && t.gsig !== tsig(t)) { t.gid = (await update(t.gid, asEvent(t))) || t.gid; t.gsig = tsig(t); put(t); pushed++; }
      }
    }
    const { events, complete } = await listEvents(from, to);
    const byGid = new Map(); for (const it of [...S.all('event', true), ...S.all('task', true)]) if (it.gid) byGid.set(it.gid, it);
    const seen = new Set();
    for (const ge of events) {
      const id = ge.id; if (!id || ge.status === 'cancelled') continue; seen.add(id);
      const mine = ge.recurringEventId && byGid.get(ge.recurringEventId); if (mine && mine.kind === 'event' && mine.rec) { seen.add(ge.recurringEventId); continue; }
      const st = when(ge.start), en = when(ge.end); if (!st) continue;
      const data = { title: ge.summary || '(No title)', date: st.date, allDay: !!st.allDay, start: st.time || '09:00', end: (en && en.time && en.date === st.date) ? en.time : D.hm(Math.min(1439, D.mins(st.time || '09:00') + 60)), location: ge.location || '', notes: typeof ge.description === 'string' ? ge.description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').slice(0, 4000) : '' };
      const loc = byGid.get(id);
      if (!loc) { G.applying = true; S.create('event', { ...data, color: null, gid: id, gsrc: 'g', gsig: sig(data) }); G.applying = false; pulled++; }
      else if (loc.kind === 'task') { if (loc.due !== data.date || loc.time !== data.start) { loc.due = data.date; loc.time = data.start; loc.gsig = tsig(loc); put(loc); pulled++; } }
      else if (!loc.rec && sig(data) !== loc.gsig) { Object.assign(loc, data); delete loc.deletedAt; loc.gsig = sig(loc); put(loc); pulled++; }
    }
    if (complete) for (const it of byGid.values()) {
      if (seen.has(it.gid) || it.deletedAt) continue;
      if (it.kind === 'event' && !it.rec && it.date >= from && it.date <= to) { it.deletedAt = Date.now(); it.gid = null; put(it); pulled++; }
      if (it.kind === 'task' && it.due >= from && it.due <= to) { it.gid = null; it.gskip = true; put(it); }
    }
    G.set({ last: Date.now(), err: '' });
    if (manual) F.toast(`Google Calendar synced · ${pushed} sent, ${pulled} received${ro ? ' (this calendar is read-only)' : ''}`, 'cal');
  } catch (e) {
    console.error(e); const m = M.msg(e, SV); G.set({ err: m }); if (manual) F.toast(m);
  } finally { G.busy = false; G.applying = false; S.emit(); G.render(); }
};
G.connect = async () => {
  const P = PL();
  if (!P || !P.user) { F.toast('Sign in with Google first (Preferences → Account).'); return; }
  try {
    const cals = await G.listCalendars(true);
    const prim = cals.find(c => c.primary);
    G.set({ on: true, cals: cals.slice(0, 80), cal: prim ? prim.id : 'primary', calName: prim ? prim.name : 'Primary calendar', err: '' });
    F.toast('Google Calendar connected. Syncing now…', 'cal');
    G.sync({ manual: true });
  } catch (e) { const m = M.msg(e, SV); G.set({ err: m }); F.toast(m); }
};
G.switchTo = id => {
  const c = G.cfg(); if (id === c.cal) return;
  const x = c.cals.find(k => k.id === id);
  G.applying = true;
  for (const it of [...S.all('event', true), ...S.all('task', true)]) {
    if (!it.gid && !it.gsig) continue;
    if (it.kind === 'event' && it.gsrc === 'g') { S.items.delete(it.id); F.Sync.mark(it.id); continue; }
    delete it.gid; delete it.gsig; delete it.gskip; S.put(it, true);
  }
  G.applying = false;
  G.set({ cal: id, calName: x ? x.name : id, last: 0, err: '' });
  F.toast('Now syncing with ' + (x ? x.name : 'that calendar') + '. Events from the old calendar were removed from Atrium; they’re still in Google.', 'cal');
  G.sync({ manual: true });
};
G.disconnect = () => { G.set({ on: false }); F.toast('Google Calendar sync stopped. Events already copied stay in both places.', 'cal'); };
G.soon = F.debounce(() => { const c = G.cfg(); if (c.on && c.auto && !G.busy) G.sync(); }, 15000);
setInterval(() => { const c = G.cfg(); if (c.on && c.auto && document.visibilityState === 'visible' && Date.now() - (c.last || 0) > 9 * 60e3) G.sync(); }, 60e3);
document.addEventListener('visibilitychange', () => { const c = G.cfg(); if (document.visibilityState === 'visible' && c.on && c.auto && Date.now() - (c.last || 0) > 3 * 60e3) G.sync(); });

/* ---------- UI ---------- */
G.badge = () => { const c = G.cfg(); return c.on ? `<button class="btn sm ${c.err ? 'dan' : ''}" id="gsync" title="${esc(c.err || 'Sync with Google Calendar')}">${ic(G.busy ? 'clock' : 'repeat')} ${G.busy ? 'Syncing…' : c.err ? 'Sync issue' : c.last ? 'Google · ' + esc(D.rel(c.last)) : 'Sync Google'}</button>` : `<button class="btn sm ghost" id="gsync">${ic('cal')} Connect Google</button>`; };
G.bindBadge = root => { const b = F.$('#gsync', root); if (b) b.onclick = () => G.cfg().on ? G.sync({ manual: true }) : F.go('prefs'); };
G.render = () => { const b = F.$('#gsync'); if (b) { b.outerHTML = G.badge(); G.bindBadge(document); } const s = F.$('#gcalsec'); if (s && !s.contains(document.activeElement)) { s.outerHTML = G.section(); G.bindSection(document); } };
G.section = () => {
  const c = G.cfg(), P = PL(), signed = P && P.user;
  if (!c.on) return `<section class="card2" id="gcalsec"><h2>Google Calendar</h2><p class="sd">Two-way sync: events you add in Atrium appear in Google Calendar, and events from Google Calendar appear here.</p>
    ${c.err ? `<p class="small" style="color:var(--p1);margin:0">${esc(c.err)}</p>` : ''}<div class="row"><button class="btn pri" id="gcon" ${signed ? '' : 'disabled'}>${ic('cal')} Connect Google Calendar</button>${signed ? '' : '<span class="small muted">Sign in with Google first, under Account.</span>'}</div></section>`;
  const list = c.cals.length ? (c.cals.some(x => x.id === c.cal) ? c.cals : [{ id: c.cal, name: c.calName }, ...c.cals]) : [{ id: c.cal, name: c.calName }];
  return `<section class="card2" id="gcalsec"><div class="row"><h2 style="margin:0;flex:1">Google Calendar</h2><span class="chip" style="--c:${c.err ? 'var(--p1)' : '#2fb27a'}">${c.err ? 'Needs attention' : 'Connected'}</span></div>
    <p class="sd">${G.busy ? 'Syncing now…' : c.last ? 'Last synced ' + esc(D.rel(c.last)) + '.' : 'Not synced yet.'} Syncs events from 30 days ago to 6 months ahead.</p>
    ${c.err ? `<p class="small" style="color:var(--p1);margin:0">${esc(c.err)}</p>` : ''}
    <label class="fld" style="max-width:360px">Calendar<select class="inp" id="gcal">${list.map(x => `<option value="${esc(x.id)}" ${x.id === c.cal ? 'selected' : ''}>${esc(x.name)}${x.primary ? ' (primary)' : ''}${x.ro ? ' (read-only)' : ''}</option>`).join('')}</select></label>
    <div class="wtog">${ic('repeat')}<span style="flex:1">Sync automatically<br><small class="muted">Every few minutes while Atrium is open, and soon after you change an event</small></span><button class="switch ${c.auto ? 'on' : ''}" id="gauto" aria-label="Sync automatically"></button></div>
    <div class="wtog">${ic('check')}<span style="flex:1">Also send tasks that have a time<br><small class="muted">They appear in Google Calendar as ☐ blocks and disappear when done</small></span><button class="switch ${c.tasks ? 'on' : ''}" id="gtasks" aria-label="Send timed tasks"></button></div>
    <div class="row"><button class="btn sm pri" id="gnow">${ic('repeat')} Sync now</button><button class="btn sm" id="grefresh">Refresh calendar list</button><span class="sp"></span><button class="btn sm dan" id="goff">Stop syncing</button></div></section>`;
};
G.bindSection = root => {
  const q = s => F.$(s, root); if (!q('#gcalsec')) return;
  const con = q('#gcon'); if (con) con.onclick = G.connect;
  const sel = q('#gcal'); if (sel) sel.onchange = () => G.switchTo(sel.value);
  const a = q('#gauto'); if (a) a.onclick = () => G.set({ auto: !G.cfg().auto });
  const t = q('#gtasks'); if (t) t.onclick = () => { G.set({ tasks: !G.cfg().tasks }); G.sync({ manual: true }); };
  const n = q('#gnow'); if (n) n.onclick = () => G.sync({ manual: true });
  const r = q('#grefresh'); if (r) r.onclick = async () => { try { const cals = await G.listCalendars(true); G.set({ cals }); F.toast(`Found ${cals.length} calendars`, 'cal'); } catch (e) { F.toast(M.msg(e, SV)); } };
  const o = q('#goff'); if (o) o.onclick = G.disconnect;
};
}
