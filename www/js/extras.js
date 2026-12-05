/* Atrium extras: natural-language quick add, command palette, habits, focus timer, graph, reminders */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, V = F.V;

/* ---------- natural language parser ---------- */
const WD = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
const MO = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const WDRE = 'mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?';
const MORE = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const hhmm = (h, m, ap) => { h = +h; m = +(m || 0); if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; } if (h > 23 || m > 59) return null; return D.hm(h * 60 + m); };
const norm = s => s.toLowerCase().replace(/[\s_-]+/g, '');
F.parseQuick = (txt, opts = {}) => {
  let s = ' ' + txt.replace(/\s+/g, ' ') + ' ';
  const f = {}, td = D.today();
  let type = null;
  const pre = s.match(/^\s(note|n|event|e|task|t):\s*/i); if (pre) { type = { n: 'note', note: 'note', e: 'event', event: 'event', t: 'task', task: 'task' }[pre[1].toLowerCase()]; s = ' ' + s.slice(pre[0].length); }
  const take = (re, fn) => { s = s.replace(re, (...m) => { const r = fn(...m); return r === false ? m[0] : ' '; }); };
  take(/\s#([\p{L}\p{N}_\-/]+)/gu, (m, t) => { (f.tags = f.tags || []).push(t); });
  take(/\s!(high|hi|h|3|med|medium|m|2|low|lo|l|1)(?=\s)/gi, (m, p) => { f.priority = /^(high|hi|h|3)$/i.test(p) ? 3 : /^(med|medium|m|2)$/i.test(p) ? 2 : 1; });
  take(/\s(!!!|!!)(?=\s)/g, (m, p) => { f.priority = p.length === 3 ? 3 : 2; });
  take(/\sp([123])(?=\s)/gi, (m, p) => { f.priority = 4 - +p; });
  take(/\s@([\p{L}\p{N}_\-]+)/gu, (m, name) => { const n = norm(name); const fo = S.all('folder').find(x => norm(x.name) === n) || S.all('folder').find(x => norm(x.name).startsWith(n)); if (!fo) return false; f.folderId = fo.id; });
  take(new RegExp(`\\s(?:every\\s+(\\d+)\\s+(day|week|month|year)s?|every\\s+(day|weekday|week|month|year|other\\s+week|(?:(?:${WDRE})(?:\\s*(?:,|and)\\s*)?)+)|(daily|weekly|monthly|yearly|annually|weekdays))(?=\\s)`, 'i'), (m, n, unit, every, adv) => {
    if (n) f.rec = { f: unit.toLowerCase() === 'day' ? 'daily' : unit.toLowerCase() + 'ly', n: +n };
    else if (adv) f.rec = { f: { daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly', annually: 'yearly', weekdays: 'weekdays' }[adv.toLowerCase()], n: 1 };
    else { const e = every.toLowerCase(); if (e === 'day') f.rec = { f: 'daily', n: 1 }; else if (e === 'weekday') f.rec = { f: 'weekdays', n: 1 }; else if (/other/.test(e)) f.rec = { f: 'weekly', n: 2 }; else if (['week', 'month', 'year'].includes(e)) f.rec = { f: e + 'ly', n: 1 }; else { const days = [...e.matchAll(new RegExp(WDRE, 'gi'))].map(x => WD[x[0].toLowerCase()]); f.rec = { f: 'weekly', n: 1, days: [...new Set(days)] }; } }
    if (f.rec && f.rec.f === 'dayly') f.rec.f = 'daily';
  });
  take(/\sremind(?:\s+me)?(?:\s+(\d+)\s*(m|min|mins|minutes?|h|hrs?|hours?|d|days?)(?:\s+before)?)?(?=\s)/i, (m, n, u) => { f.remind = !n ? 0 : +n * (/^h/i.test(u) ? 60 : /^d/i.test(u) ? 1440 : 1); });
  take(/\sfor\s+(\d+(?:\.\d+)?)\s*(m|mins?|minutes?|h|hrs?|hours?)(?=\s)/i, (m, n, u) => { f.dur = Math.round(+n * (/^h/i.test(u) ? 60 : 1)); });
  take(/\s(?:at\s+|from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i, (m, h1, m1, a1, h2, m2, a2) => { const t1 = hhmm(h1, m1, a1 || (a2 && +h1 <= +h2 ? a2 : null)), t2 = hhmm(h2, m2, a2); if (!t1 || !t2) return false; f.time = t1; f.dur = Math.max(15, D.mins(t2) - D.mins(t1)); });
  take(/\s(?:at\s+|@)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i, (m, h, mi, ap) => { const t = hhmm(h, mi, ap); if (!t) return false; f.time = t; });
  take(/\s(?:at\s+)?(\d{1,2}):(\d{2})(?=\s)/, (m, h, mi) => { const t = hhmm(h, mi); if (!t) return false; f.time = t; });
  take(/\sat\s+(\d{1,2})(?=\s)/i, (m, h) => { h = +h; if (h > 23) return false; f.time = D.hm((h < 8 ? h + 12 : h) * 60); });
  take(/\s(noon|midday|midnight)(?=\s)/i, (m, w) => { f.time = /mid(night)/i.test(w) ? '23:59' : '12:00'; });
  take(/\s(tonight)(?=\s)/i, () => { f.time = f.time || '20:00'; f.due = td; });
  take(/\s(?:this\s+|in\s+the\s+)?(morning|afternoon|evening)(?=\s)/i, (m, w) => { f.time = f.time || { morning: '09:00', afternoon: '14:00', evening: '19:00' }[w.toLowerCase()]; });
  take(/\s(today|tod)(?=\s)/i, () => { f.due = td; });
  take(/\s(tomorrow|tmrw?|tmr|tom)(?=\s)/i, () => { f.due = D.add(td, 1); });
  take(/\s(day after tomorrow)(?=\s)/i, () => { f.due = D.add(td, 2); });
  take(/\snext\s+week(?=\s)/i, () => { f.due = D.add(D.sow(td, 1), 7); });
  take(/\snext\s+month(?=\s)/i, () => { const d = D.parse(td); f.due = D.key(new Date(d.getFullYear(), d.getMonth() + 1, 1)); });
  take(/\s(?:this\s+)?weekend(?=\s)/i, () => { const w = D.dow(td); f.due = D.add(td, w === 6 || w === 0 ? 0 : 6 - w); });
  take(/\s(?:end\s+of\s+(?:the\s+)?month|eom)(?=\s)/i, () => { const d = D.parse(td); f.due = D.key(new Date(d.getFullYear(), d.getMonth() + 1, 0)); });
  take(/\s(?:end\s+of\s+(?:the\s+)?week|eow)(?=\s)/i, () => { f.due = D.add(D.sow(td, 1), 4); });
  take(/\sin\s+(\d+|a|an|one|two|three)\s+(days?|weeks?|months?)(?=\s)/i, (m, n, u) => { n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[n.toLowerCase()] || +n; f.due = /^d/i.test(u) ? D.add(td, n) : /^w/i.test(u) ? D.add(td, n * 7) : D.addM(td, n); });
  take(/\s(\d{4})-(\d{2})-(\d{2})(?=\s)/, (m, y, mo, d) => { f.due = `${y}-${mo}-${d}`; });
  const fixYear = (mo, d) => { const now = D.parse(td); let y = now.getFullYear(); let k = D.key(new Date(y, mo, d)); if (k < td) k = D.key(new Date(y + 1, mo, d)); return k; };
  take(new RegExp(`\\s(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MORE})(?:\\s+(\\d{4}))?(?=\\s)`, 'i'), (m, d, mo, y) => { const mm = MO[mo.toLowerCase().slice(0, 3)]; f.due = y ? D.key(new Date(+y, mm, +d)) : fixYear(mm, +d); });
  take(new RegExp(`\\s(?:on\\s+)?(${MORE})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?=\\s)`, 'i'), (m, mo, d, y) => { const mm = MO[mo.toLowerCase().slice(0, 3)]; f.due = y ? D.key(new Date(+y, mm, +d)) : fixYear(mm, +d); });
  take(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, (m, a, b, y) => { let d = +a, mo = +b; if (S.settings.dateOrder === 'mdy') [d, mo] = [mo, d]; if (mo > 12 || d > 31) return false; f.due = y ? D.key(new Date(+(y.length === 2 ? '20' + y : y), mo - 1, d)) : fixYear(mo - 1, d); });
  take(new RegExp(`\\s(?:on\\s+|(next)\\s+|this\\s+)?(${WDRE})(?=\\s)`, 'i'), (m, nx, w) => { const target = WD[w.toLowerCase()]; let ahead = (target - D.dow(td) + 7) % 7; if (nx && ahead === 0) ahead = 7; f.due = D.add(td, ahead); });
  if (f.rec && !f.due) { if (f.rec.days && f.rec.days.length) { let d = td; for (let i = 0; i < 7; i++) { if (f.rec.days.includes(D.dow(d))) break; d = D.add(d, 1); } f.due = d; } else if (f.rec.f === 'weekdays') { let d = td; while ([0, 6].includes(D.dow(d))) d = D.add(d, 1); f.due = d; } else f.due = td; }
  if (f.time && !f.due) f.due = D.nowMin() > D.mins(f.time) ? D.add(td, 1) : td;
  const title = s.replace(/\s+/g, ' ').trim();
  return { title: title || (type === 'note' ? 'Untitled' : 'New task'), fields: f, type };
};
F.quickChips = p => {
  const f = p.fields, out = [];
  if (f.due) out.push(`<span class="chip" style="--c:var(--acc)">${ic('cal')}${esc(D.label(f.due))}</span>`);
  if (f.time) out.push(`<span class="chip" style="--c:var(--acc)">${ic('clock')}${esc(D.time(f.time))}${f.dur ? ' · ' + f.dur + ' min' : ''}</span>`);
  else if (f.dur) out.push(`<span class="chip out">${f.dur} min</span>`);
  if (f.priority) { const pp = F.priOf(f.priority); out.push(`<span class="chip" style="--c:${pp.c}">${ic('flag')}${pp.l}</span>`); }
  if (f.folderId) { const fo = S.get(f.folderId); out.push(`<span class="chip" style="--c:${esc(fo.color)}">${ic(fo.icon || 'folder')}${esc(fo.name)}</span>`); }
  if (f.rec) out.push(`<span class="chip" style="--c:var(--a2)">${ic('repeat')}${esc(F.recLabel(f.rec))}</span>`);
  if (f.remind != null) out.push(`<span class="chip out">${ic('bell')}${f.remind ? f.remind + ' min before' : 'At time'}</span>`);
  (f.tags || []).forEach(t => out.push(F.tagChip(t)));
  return out.join('');
};
F.createFromQuick = (txt, def = {}, type) => {
  const p = F.parseQuick(txt); type = p.type || type || 'task';
  const f = { ...p.fields };
  if (type === 'note') { const n = S.create('note', { title: p.title, folderId: f.folderId || def.folderId || null, tags: f.tags || def.tags || [], blocks: [{ id: F.uid('b'), t: 'p', h: '' }] }); F.toast('Note created', 'note', [{ label: 'Open', fn: () => F.openNote(n.id) }]); return n; }
  if (type === 'event') { const st = f.time || D.hm(Math.min(23, Math.ceil((D.nowMin() + 1) / 60)) * 60); const e = S.create('event', { title: p.title, date: f.due || def.due || D.today(), start: st, end: D.hm(Math.min(1439, D.mins(st) + (f.dur || 60))), folderId: f.folderId || def.folderId || null, rec: f.rec || null, remind: f.remind ?? null }); F.toast(`Event added for ${D.label(e.date)} at ${D.time(e.start)}`, 'cal'); return e; }
  const t = S.create('task', { ...def, ...f, title: p.title, tags: [...new Set([...(def.tags || []), ...(f.tags || [])])], recAnchor: f.rec ? f.due : undefined });
  F.toast(`Added${t.due ? ' for ' + D.label(t.due) : ''}`, 'check', [{ label: 'Open', fn: () => F.openTask(t.id) }]);
  return t;
};
F.quickAdd = (def = {}, type = 'task') => {
  const m = F.modal(`<div class="qa" style="display:grid;gap:12px"><div class="row"><div class="seg" id="qty">${[['task', 'Task', 'check'], ['note', 'Note', 'note'], ['event', 'Event', 'cal']].map(([k, l, i]) => `<button data-t="${k}" class="${type === k ? 'on' : ''}">${ic(i)}${l}</button>`).join('')}</div><span class="sp"></span><span class="small muted">Enter to save · ⌘Enter to add another</span></div>
    <input class="inp qin" id="qin" autofocus placeholder="What’s on your mind?" aria-label="Quick add">
    <div class="prev" id="qprev"></div>
    <div class="hint">Try <code>Pay rent every month on 1st</code> · <code>Call Mia fri 3pm #family !high</code> · <code>Review deck @Studio tomorrow for 30m remind 10m</code> · <code>event: Yoga sat 9-10am</code>. Folders use <code>@name</code>, tags <code>#tag</code>, priority <code>!high !med !low</code>.</div>
    <div class="mf"><button class="btn" data-x>Cancel</button><button class="btn pri" id="qok">${ic('plus')} Add</button></div></div>`);
  const inp = m.querySelector('#qin'), prev = m.querySelector('#qprev');
  const draw = () => { const p = F.parseQuick(inp.value || ''); const extra = def.due && !p.fields.due ? `<span class="chip out">${ic('cal')}${esc(D.label(def.due))}</span>` : ''; prev.innerHTML = inp.value.trim() ? `<span class="chip out">${ic(p.type === 'note' || type === 'note' ? 'note' : p.type === 'event' || type === 'event' ? 'cal' : 'check')}${esc(p.title)}</span>` + F.quickChips(p) + extra : ''; };
  inp.oninput = draw;
  m.querySelector('#qty').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; type = b.dataset.t; m.querySelectorAll('#qty button').forEach(x => x.classList.toggle('on', x === b)); draw(); inp.focus(); };
  const go = keep => { if (!inp.value.trim()) return; F.createFromQuick(inp.value.trim(), def, type); if (keep) { inp.value = ''; draw(); inp.focus(); } else F.closeLayer(); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(e.metaKey || e.ctrlKey); } };
  m.querySelector('#qok').onclick = () => go(false);
  m.querySelector('[data-x]').onclick = F.closeLayer;
};

/* ---------- command palette ---------- */
F.palette = () => {
  const m = F.modal(`<div class="ci">${ic('search')}<input id="cq" placeholder="Search notes, tasks, folders, or type a command" autofocus aria-label="Search"><kbd>esc</kbd></div><div class="cl" id="cl"></div>`, 'cmd lg');
  const inp = m.querySelector('#cq'), cl = m.querySelector('#cl'); let i = 0, items = [];
  const cmds = [
    ['New task', 'plus', () => F.quickAdd()], ['New note', 'note', () => F.newNote()], ['New event', 'cal', () => F.editEvent()], ['New folder', 'folder', () => F.editFolder()], ['New note from template', 'layout', () => F.templateGallery()], ['Today’s journal', 'sun', F.dailyNote],
    ['Go to Home', 'home', () => F.go('home')], ['Go to Inbox', 'inbox', () => F.go('inbox')], ['Go to Today', 'sun', () => F.go('today')], ['Go to Upcoming', 'upcoming', () => F.go('upcoming')], ['Go to Calendar', 'cal', () => F.go('cal')], ['Go to Notes', 'note', () => F.go('notes')], ['Go to All tasks', 'tasks', () => F.go('tasks')], ['Go to Habits', 'flame', () => F.go('habits')], ['Go to Focus timer', 'timer', () => F.go('focus')], ['Go to Graph', 'graph', () => F.go('graph')],
    ['Appearance & themes', 'palette', () => F.go('appearance')], ['Preferences', 'sliders', () => F.go('prefs')], ['Export & import', 'download', () => F.go('export')], ['Trash', 'trash', () => F.go('trash')],
    ['Switch to dark mode', 'moon', () => S.set({ mode: 'dark' })], ['Switch to light mode', 'sun', () => S.set({ mode: 'light' })], ['Follow system appearance', 'monitor', () => S.set({ mode: 'auto' })],
    ['Start focus session', 'play', () => { F.Focus.start(); F.go('focus'); }], ['Move overdue tasks to today', 'cal', F.rescheduleOverdue], ['Keyboard shortcuts', 'type', F.shortcuts]
  ].map(([label, icon, fn]) => ({ label, icon, fn, sub: 'Command' }));
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const res = [];
    if (!q) res.push(...cmds.slice(0, 5), ...S.all('note').sort((a, b) => b.updated - a.updated).slice(0, 5).map(n => ({ label: n.title || 'Untitled', icon: n.icon || 'note', sub: 'Recent note', fn: () => F.openNote(n.id) })));
    else {
      const sc = (txt, extra = '') => { const t = (txt || '').toLowerCase(); return t.startsWith(q) ? 3 : t.includes(q) ? 2 : extra.toLowerCase().includes(q) ? 1 : 0; };
      const add = (x, s) => s && res.push({ ...x, s });
      cmds.forEach(c => add(c, sc(c.label) * 1.2));
      S.all('note').forEach(n => add({ label: n.title || 'Untitled', icon: n.icon || 'note', sub: 'Note' + (S.get(n.folderId) ? ' · ' + S.get(n.folderId).name : ''), fn: () => F.openNote(n.id) }, sc(n.title, F.noteText(n))));
      S.all('task').forEach(t => add({ label: t.title, icon: S.isDone(t) ? 'tasks' : 'check', sub: 'Task' + (t.due ? ' · ' + D.label(t.due) : ''), fn: () => F.openTask(t.id) }, sc(t.title, t.desc || '')));
      S.all('folder').forEach(f => add({ label: f.name, icon: f.icon || 'folder', sub: 'Folder', fn: () => F.go('f-' + f.id) }, sc(f.name) * 1.1));
      S.all('event').forEach(e => add({ label: e.title, icon: 'cal', sub: 'Event · ' + D.label(e.date), fn: () => F.editEvent(e.id) }, sc(e.title, e.notes || '')));
      S.settings.tags.forEach((t, k) => add({ label: '#' + t.name, icon: 'hash', sub: 'Tag', fn: () => F.go('tag-' + k) }, sc(t.name)));
      if (/theme|look|style|dark|light/.test(q)) F.allThemes().forEach(t => res.push({ label: 'Theme: ' + t.name, icon: 'palette', sub: t.fam, s: 1, fn: () => S.set(t.dark ? { darkTheme: t.id, mode: 'dark' } : { lightTheme: t.id, mode: 'light' }) }));
      res.sort((a, b) => b.s - a.s);
      res.push({ label: `Create task “${inp.value.trim()}”`, icon: 'plus', sub: 'Quick add', fn: () => F.createFromQuick(inp.value.trim()) }, { label: `Create note “${inp.value.trim()}”`, icon: 'note', sub: 'Quick add', fn: () => F.createFromQuick(inp.value.trim(), {}, 'note') });
    }
    items = res.slice(0, 40); i = Math.min(i, items.length - 1);
    cl.innerHTML = items.map((x, k) => `<button class="mi ${k === i ? 'on' : ''}" data-k="${k}">${ic(x.icon)}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.label)}</span><small>${esc(x.sub || '')}</small></button>`).join('');
    const on = cl.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' });
  };
  const run = k => { const x = items[k]; if (!x) return; F.closeLayer(); x.fn(); };
  inp.oninput = () => { i = 0; draw(); };
  inp.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); } if (e.key === 'Enter') { e.preventDefault(); run(i); } };
  cl.onclick = e => { const b = e.target.closest('[data-k]'); if (b) run(+b.dataset.k); };
  draw();
};
F.shortcuts = () => {
  const rows = [['⌘K / Ctrl K', 'Search and commands'], ['Q', 'Quick add anything'], ['N', 'New note'], ['E', 'New event'], ['T', 'Go to Today'], ['H', 'Go to Home'], ['C', 'Go to Calendar'], ['[', 'Show or hide the sidebar'], ['Esc', 'Close panel'], ['/', 'Block menu (in a note)'], ['[[', 'Link a note, folder or task'], ['⌘B ⌘I ⌘U', 'Bold, italic, underline'], ['⌘E', 'Inline code'], ['⌘⇧H', 'Highlight'], ['⌘D', 'Duplicate block'], ['Tab / ⇧Tab', 'Indent or outdent'], ['⌘⇧↑ ⌘⇧↓', 'Move block']];
  const m = F.modal(`<h3>${ic('type')} Keyboard shortcuts</h3><div style="display:grid;grid-template-columns:auto 1fr;gap:8px 18px;font-size:14px">${rows.map(([k, l]) => `<kbd style="justify-self:start">${esc(k)}</kbd><span>${esc(l)}</span>`).join('')}</div><div class="mf"><button class="btn pri" data-x>Got it</button></div>`);
  m.querySelector('[data-x]').onclick = F.closeLayer;
};

/* ---------- habits ---------- */
F.toggleHabit = (id, day) => { const h = S.get(id); if (!h) return; h.log = h.log || {}; if (h.log[day]) delete h.log[day]; else { h.log[day] = 1; F.chime('done'); } S.put(h); };
F.streak = h => { const log = h.log || {}; let d = D.today(), n = 0; if (!log[d]) d = D.add(d, -1); while (log[d]) { n++; d = D.add(d, -1); } return n; };
F.editHabit = id => {
  const h = id ? S.get(id) : { name: '', color: F.COLORS[3], target: 7, icon: 'flame' };
  const m = F.modal(`<h3>${ic('flame')} ${id ? 'Edit habit' : 'New habit'}</h3><label class="fld">Habit<input class="inp" id="hn" value="${esc(h.name)}" placeholder="Read 20 pages, walk, stretch…" autofocus></label>
    <label class="fld">Days per week<select class="inp" id="ht">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option ${h.target === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="fld">Colour<div class="sw-row" id="hc">${F.COLORS.map(c => `<button class="swc ${h.color === c ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour"></button>`).join('')}</div></div>
    <div class="mf">${id ? `<button class="btn dan" id="hdel">${ic('trash')} Delete</button><span class="sp"></span>` : ''}<button class="btn" data-x>Cancel</button><button class="btn pri" id="hok">Save</button></div>`);
  let color = h.color;
  m.querySelector('#hc').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { color = b.dataset.c; m.querySelectorAll('.swc').forEach(x => x.classList.toggle('on', x === b)); } };
  m.querySelector('[data-x]').onclick = F.closeLayer;
  const ok = () => { const d = { name: m.querySelector('#hn').value.trim() || 'Habit', target: +m.querySelector('#ht').value, color }; id ? S.patch(id, d) : S.create('habit', d); F.closeLayer(); };
  m.querySelector('#hok').onclick = ok; m.querySelector('#hn').onkeydown = e => e.key === 'Enter' && ok();
  const del = m.querySelector('#hdel'); if (del) del.onclick = () => { S.remove(id); F.closeLayer(); };
};
V.habits = root => {
  const hs = S.all('habit').sort((a, b) => a.order - b.order), td = D.today();
  const days = [...Array(7)].map((_, i) => D.add(td, i - 6));
  const wkStart = D.sow(td, S.settings.weekStart ?? 1);
  const weeks = 20, hStart = D.sow(D.add(td, -(weeks - 1) * 7), 0);
  root.innerHTML = `<div class="hab">${hs.length ? hs.map(h => {
    const log = h.log || {}, wk = Object.keys(log).filter(d => d >= wkStart && d <= td).length, total = Object.keys(log).length;
    return `<div class="hcard" style="--c:${esc(h.color)}"><div><h3><span class="sw" style="width:12px;height:12px;border-radius:4px;background:${esc(h.color)}"></span>${esc(h.name)}<button class="ib sm" data-hedit="${h.id}" aria-label="Edit">${ic('pencil')}</button></h3><div class="hs">${ic('flame')} ${F.streak(h)} day streak · ${wk}/${h.target} this week · ${total} total</div></div>
      <div class="hweek">${days.map(d => `<button class="${log[d] ? 'on' : ''} ${d === td ? 'td' : ''}" data-hd="${d}" data-h="${h.id}" aria-label="${esc(D.long(d))}">${esc(D.DAY[D.dow(d)].slice(0, 2))}<b>${D.parse(d).getDate()}</b></button>`).join('')}</div>
      <div class="heat" aria-hidden="true">${[...Array(weeks * 7)].map((_, i) => { const d = D.add(hStart, i); return d > td ? '<i style="opacity:.25"></i>' : `<i class="${log[d] ? 'on' : ''}" title="${esc(D.short(d))}"></i>`; }).join('')}</div></div>`;
  }).join('') : F.emptyArt('Build a habit', 'Track anything you want to do regularly. Streaks build themselves.')}
  <button class="btn pri" id="hnew" style="justify-self:start">${ic('plus')} New habit</button></div>`;
  root.querySelectorAll('[data-hd]').forEach(b => b.onclick = () => F.toggleHabit(b.dataset.h, b.dataset.hd));
  root.querySelectorAll('[data-hedit]').forEach(b => b.onclick = () => F.editHabit(b.dataset.hedit));
  F.$('#hnew', root).onclick = () => F.editHabit();
};

/* ---------- focus timer ---------- */
const PRESETS = [{ id: 'pomo', name: 'Pomodoro', w: 25, b: 5 }, { id: 'deep', name: 'Deep work', w: 50, b: 10 }, { id: 'sprint', name: 'Sprint', w: 15, b: 3 }, { id: 'long', name: 'Flow', w: 90, b: 20 }];
const Fo = F.Focus = {};
let fs = F.ls.get('focus', null);
const preset = () => PRESETS.find(p => p.id === (fs && fs.preset)) || PRESETS[0];
if (!fs) fs = { preset: 'pomo', phase: 'work', left: 25 * 60, running: false, endsAt: 0, taskId: null, cycles: 0 };
Fo.state = () => fs;
Fo.fmt = s => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const persist = () => F.ls.set('focus', fs);
Fo.len = () => (fs.phase === 'work' ? (fs.custom || preset().w) : (fs.customB || preset().b)) * 60;
Fo.start = () => { if (fs.running) return; fs.running = true; fs.endsAt = Date.now() + fs.left * 1000; persist(); tick(); };
Fo.pause = () => { if (!fs.running) return; fs.left = Math.max(0, Math.round((fs.endsAt - Date.now()) / 1000)); fs.running = false; persist(); tick(); };
Fo.toggle = () => fs.running ? Fo.pause() : Fo.start();
Fo.reset = () => { fs.running = false; fs.left = Fo.len(); persist(); tick(); };
Fo.skip = () => finish(true);
Fo.setPreset = id => { fs.preset = id; delete fs.custom; delete fs.customB; fs.phase = 'work'; fs.running = false; fs.left = Fo.len(); persist(); };
Fo.todayMins = (day = D.today()) => { const d = S.get('focus_' + day.slice(0, 7)); return d ? (d.sessions || []).filter(s => s.d === day).reduce((n, s) => n + s.m, 0) : 0; };
function finish(skipped) {
  const wasWork = fs.phase === 'work';
  if (wasWork && !skipped) {
    const day = D.today(), id = 'focus_' + day.slice(0, 7), doc = S.get(id) || { id, kind: 'focuslog', sessions: [] };
    doc.sessions = [...doc.sessions, { d: day, m: Math.round(Fo.len() / 60), t: fs.taskId || null, at: Date.now() }];
    S.put(doc, true); fs.cycles++;
    F.chime('bell'); F.notify('Focus session complete. Time for a break.');
    F.toast('Session complete. Take a break.', 'timer');
  } else if (!skipped) { F.chime('bell'); F.notify('Break over. Ready for the next session?'); F.toast('Break over', 'timer'); }
  fs.phase = wasWork ? 'break' : 'work'; fs.running = false; fs.left = Fo.len(); persist(); S.emit();
}
function tick() {
  if (fs.running) { fs.left = Math.round((fs.endsAt - Date.now()) / 1000); if (fs.left <= 0) return finish(false); }
  const t = F.$('#ftime'); if (t) t.textContent = Fo.fmt(fs.left);
  const ring = F.$('#fring'); if (ring) { const C = +ring.dataset.c; ring.style.strokeDashoffset = C * (1 - (1 - fs.left / Fo.len())); }
  const pb = F.$('#fplay'); if (pb) pb.innerHTML = ic(fs.running ? 'pause' : 'play');
  document.title = fs.running ? `${Fo.fmt(fs.left)} · Atrium` : 'Atrium';
}
setInterval(() => { if (fs.running) tick(); }, 1000);
V.focus = root => {
  if (F.focusTask) { fs.taskId = F.focusTask; F.focusTask = null; persist(); }
  const R = 150, C = 2 * Math.PI * R, td = D.today();
  const days = [...Array(7)].map((_, i) => D.add(td, i - 6)); const vals = days.map(d => Fo.todayMins(d)); const mx = Math.max(25, ...vals);
  const month = S.get('focus_' + td.slice(0, 7)); const recent = month ? [...month.sessions].reverse().slice(0, 8) : [];
  const open = S.all('task').filter(t => !S.isDone(t)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 60);
  const p = preset();
  root.innerHTML = `<div class="focus"><div class="w" style="align-items:center;padding:26px">
      <div class="seg">${PRESETS.map(x => `<button class="${fs.preset === x.id ? 'on' : ''}" data-fp="${x.id}">${esc(x.name)} ${x.w}/${x.b}</button>`).join('')}</div>
      <div class="dial"><svg viewBox="0 0 340 340"><circle cx="170" cy="170" r="${R}" fill="none" stroke="var(--soft3)" stroke-width="14"/><circle id="fring" data-c="${C}" cx="170" cy="170" r="${R}" fill="none" stroke="${fs.phase === 'work' ? 'var(--acc)' : 'var(--a2)'}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (fs.left / Fo.len())}"/></svg>
        <div class="tm"><b id="ftime">${Fo.fmt(fs.left)}</b><span>${fs.phase === 'work' ? 'Focus' : 'Break'} · session ${fs.cycles + 1}</span></div></div>
      <div class="fctl"><button class="ib" id="freset" aria-label="Reset">${ic('reset')}</button><button class="big" id="fplay" aria-label="Start or pause">${ic(fs.running ? 'pause' : 'play')}</button><button class="ib" id="fskip" aria-label="Skip">${ic('skip')}</button></div>
      <label class="fld" style="width:min(380px,100%);margin-top:12px">Working on<select class="inp" id="ftask"><option value="">Nothing specific</option>${open.map(t => `<option value="${t.id}" ${fs.taskId === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
      <div class="row small muted">Custom length <input type="number" class="inp sm" id="fcw" min="1" max="240" value="${fs.custom || p.w}" style="width:72px"> min focus <input type="number" class="inp sm" id="fcb" min="1" max="60" value="${fs.customB || p.b}" style="width:64px"> min break</div>
    </div>
    <div style="display:grid;gap:16px"><div class="stat3"><div><b>${Fo.todayMins()}</b><span>minutes today</span></div><div><b>${vals.reduce((a, b) => a + b, 0)}</b><span>this week</span></div><div><b>${(month ? month.sessions.length : 0)}</b><span>sessions this month</span></div></div>
      <div class="w s12" style="min-height:0"><div class="wh2">${ic('timer')}<h3>Last 7 days</h3></div><div class="bars">${days.map((d, i) => `<div class="bc ${d === td ? 'td' : ''}"><em>${vals[i] || ''}</em><i style="height:${vals[i] / mx * 76}px"></i><span>${esc(D.DAY[D.dow(d)].slice(0, 2))}</span></div>`).join('')}</div></div>
      <div class="w s12" style="min-height:0"><div class="wh2">${ic('clock')}<h3>Recent sessions</h3></div>${recent.length ? recent.map(s => `<div class="row small" style="justify-content:space-between;padding:4px 0;flex-wrap:nowrap"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.t && S.get(s.t) ? S.get(s.t).title : 'Focus session')}</span><span class="muted" style="white-space:nowrap">${s.m} min · ${esc(D.label(s.d))}</span></div>`).join('') : '<p class="muted small">Finish a session to see it here.</p>'}</div></div></div>`;
  root.querySelectorAll('[data-fp]').forEach(b => b.onclick = () => { Fo.setPreset(b.dataset.fp); F.renderView(); });
  F.$('#fplay', root).onclick = () => { Fo.toggle(); };
  F.$('#freset', root).onclick = () => { Fo.reset(); F.renderView(); };
  F.$('#fskip', root).onclick = () => { Fo.skip(); F.renderView(); };
  F.$('#ftask', root).onchange = e => { fs.taskId = e.target.value || null; persist(); };
  F.$('#fcw', root).onchange = e => { fs.custom = Math.max(1, Math.min(240, +e.target.value || 25)); if (!fs.running && fs.phase === 'work') fs.left = Fo.len(); persist(); F.renderView(); };
  F.$('#fcb', root).onchange = e => { fs.customB = Math.max(1, Math.min(60, +e.target.value || 5)); if (!fs.running && fs.phase === 'break') fs.left = Fo.len(); persist(); F.renderView(); };
  tick();
};

/* ---------- graph ---------- */
let G = null;
V.graph = root => {
  const opt = F.ls.get('gopt', { folders: true, tags: false, tasks: false });
  root.innerHTML = `<div class="gwrap"><div class="gctl"><button class="btn sm ${opt.folders ? 'pri' : ''}" data-go2="folders">${ic('folder')} Folders</button><button class="btn sm ${opt.tags ? 'pri' : ''}" data-go2="tags">${ic('hash')} Tags</button><button class="btn sm ${opt.tasks ? 'pri' : ''}" data-go2="tasks">${ic('check')} Tasks</button></div><canvas id="gc" aria-label="Graph of linked notes"></canvas><div class="gleg">Drag to move · scroll to zoom · click a dot to open</div></div>`;
  root.style.height = '100%';
  root.querySelectorAll('[data-go2]').forEach(b => b.onclick = () => { opt[b.dataset.go2] = !opt[b.dataset.go2]; F.ls.set('gopt', opt); F.renderView(); });
  const cv = F.$('#gc', root), ctx = cv.getContext('2d');
  const nodes = [], edges = [], idx = {};
  const add = (id, label, kind, color, item) => { if (idx[id] != null) return; idx[id] = nodes.length; const prev = G && G.pos[id]; nodes.push({ id, label, kind, color, item, x: prev ? prev.x : (Math.random() - .5) * 400, y: prev ? prev.y : (Math.random() - .5) * 400, vx: 0, vy: 0, deg: 0 }); };
  const link = (a, b) => { if (idx[a] == null || idx[b] == null || a === b) return; edges.push([idx[a], idx[b]]); nodes[idx[a]].deg++; nodes[idx[b]].deg++; };
  const notes = S.all('note');
  notes.forEach(n => add(n.id, n.title || 'Untitled', 'n', n.folderId ? F.fcolor(n.folderId) : null, n));
  if (opt.folders) S.all('folder').forEach(f => add(f.id, f.name, 'f', f.color, f));
  if (opt.tags) S.settings.tags.forEach(t => add('#' + t.name, '#' + t.name, 'g', t.color));
  if (opt.tasks) S.all('task').filter(t => t.noteId || notes.some(n => F.noteLinks(n).some(l => l.id === t.id))).forEach(t => add(t.id, t.title, 't', null, t));
  notes.forEach(n => { F.noteLinks(n).forEach(l => link(n.id, l.id)); if (opt.folders && n.folderId) link(n.id, n.folderId); if (opt.tags) (n.tags || []).forEach(t => link(n.id, '#' + t)); });
  if (opt.folders) S.all('folder').forEach(f => f.parentId && link(f.id, f.parentId));
  if (opt.tasks) S.all('task').forEach(t => t.noteId && link(t.id, t.noteId));
  const css = getComputedStyle(document.documentElement);
  const col = k => css.getPropertyValue(k).trim();
  let W = 0, H = 0, dpr = devicePixelRatio || 1, scale = 1, ox = 0, oy = 0, hover = -1, dragN = -1, panning = null, alpha = 1, raf;
  const resize = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  const ro = new ResizeObserver(() => { resize(); draw(); }); ro.observe(cv); resize();
  if (G && G.cancel) G.cancel();
  G = { pos: G ? G.pos : {}, cancel: () => { cancelAnimationFrame(raf); ro.disconnect(); } };
  const step = () => {
    const k = 60;
    for (let i = 0; i < nodes.length; i++) { const a = nodes[i]; for (let j = i + 1; j < nodes.length; j++) { const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y; let d2 = dx * dx + dy * dy || .01; if (d2 > 160000) continue; const f = 900 / d2; dx *= f; dy *= f; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy; } }
    for (const [i, j] of edges) { const a = nodes[i], b = nodes[j]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1; const f = (d - k) * .02; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
    for (const n of nodes) { n.vx -= n.x * .004; n.vy -= n.y * .004; if (nodes.indexOf(n) !== dragN) { n.x += n.vx * alpha; n.y += n.vy * alpha; } n.vx *= .55; n.vy *= .55; G.pos[n.id] = { x: n.x, y: n.y }; }
    alpha = Math.max(.02, alpha * .985);
  };
  const toS = n => [W / 2 + (n.x + ox) * scale, H / 2 + (n.y + oy) * scale];
  const rad = n => (n.kind === 'f' ? 9 : n.kind === 'g' ? 6 : 4) + Math.min(10, Math.sqrt(n.deg) * 2.2);
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const nb = new Set(); if (hover >= 0) { nb.add(hover); edges.forEach(([i, j]) => { if (i === hover) nb.add(j); if (j === hover) nb.add(i); }); }
    ctx.lineWidth = 1;
    for (const [i, j] of edges) { const [x1, y1] = toS(nodes[i]), [x2, y2] = toS(nodes[j]); ctx.strokeStyle = hover >= 0 && (i === hover || j === hover) ? col('--acc') : col('--line'); ctx.globalAlpha = hover >= 0 && !(i === hover || j === hover) ? .35 : 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.globalAlpha = 1;
    nodes.forEach((n, i) => {
      const [x, y] = toS(n), r = rad(n) * Math.max(.7, Math.min(1.6, scale));
      ctx.globalAlpha = hover >= 0 && !nb.has(i) ? .3 : 1;
      ctx.fillStyle = n.color || (n.kind === 't' ? col('--a2') : col('--acc'));
      ctx.beginPath(); if (n.kind === 'f') ctx.roundRect ? ctx.roundRect(x - r, y - r, r * 2, r * 2, 4) : ctx.rect(x - r, y - r, r * 2, r * 2); else ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (i === hover) { ctx.strokeStyle = col('--ink'); ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; }
      if (i === hover || nb.has(i) && hover >= 0 || nodes.length < 60 || n.deg >= 2 || scale > 1.3 || n.kind === 'f') {
        ctx.font = `${n.kind === 'f' ? 600 : 500} 12px ${col('--fb')}`; ctx.fillStyle = col('--ink'); ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = col('--bg'); const label = n.label.length > 28 ? n.label.slice(0, 27) + '…' : n.label; ctx.strokeText(label, x, y + r + 14); ctx.fillText(label, x, y + r + 14); ctx.lineWidth = 1;
      }
    });
    ctx.globalAlpha = 1;
    if (!nodes.length) { ctx.fillStyle = col('--mute'); ctx.font = `15px ${col('--fb')}`; ctx.textAlign = 'center'; ctx.fillText('Create notes and link them with [[ to grow your graph.', W / 2, H / 2); }
  }
  const loop = () => { if (!document.body.contains(cv)) return G.cancel(); if (alpha > .03 || dragN >= 0) step(); draw(); raf = requestAnimationFrame(loop); };
  loop();
  const pick = (mx, my) => { for (let i = nodes.length - 1; i >= 0; i--) { const [x, y] = toS(nodes[i]); if ((mx - x) ** 2 + (my - y) ** 2 < (rad(nodes[i]) + 4) ** 2) return i; } return -1; };
  const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let downAt = null;
  cv.onpointerdown = e => { const [mx, my] = pt(e); downAt = [mx, my]; dragN = pick(mx, my); if (dragN < 0) panning = [mx, my, ox, oy]; cv.setPointerCapture(e.pointerId); alpha = Math.max(alpha, .3); };
  cv.onpointermove = e => { const [mx, my] = pt(e); if (dragN >= 0) { const n = nodes[dragN]; n.x = (mx - W / 2) / scale - ox; n.y = (my - H / 2) / scale - oy; alpha = Math.max(alpha, .3); } else if (panning) { ox = panning[2] + (mx - panning[0]) / scale; oy = panning[3] + (my - panning[1]) / scale; } else { const h = pick(mx, my); if (h !== hover) { hover = h; cv.style.cursor = h >= 0 ? 'pointer' : 'grab'; } } };
  cv.onpointerup = e => { const [mx, my] = pt(e); const moved = downAt && Math.hypot(mx - downAt[0], my - downAt[1]) > 4; if (!moved && dragN >= 0) { const n = nodes[dragN]; if (n.kind === 'n') F.openNote(n.id); else if (n.kind === 'f') F.go('f-' + n.id); else if (n.kind === 't') F.openTask(n.id); else if (n.kind === 'g') { const k = S.settings.tags.findIndex(t => '#' + t.name === n.id); if (k >= 0) F.go('tag-' + k); } } dragN = -1; panning = null; };
  cv.onwheel = e => { e.preventDefault(); scale = Math.max(.3, Math.min(3, scale * (e.deltaY < 0 ? 1.1 : .9))); };
};

/* ---------- reminders & notifications ---------- */
F.notify = msg => { const P = window.AtriumPlatform; if (P) P.notify(msg); };
/* on the phone, reminders are handed to Android so they ring even when Atrium is closed */
F.reminderList = (days = 14) => {
  const td = D.today(), out = [];
  for (const t of S.all('task')) { if (S.isDone(t) || t.remind == null || !t.due || !t.time || t.due > D.add(td, days)) continue; out.push({ key: 't' + t.id + t.due + t.time + t.remind, at: D.parse(t.due).getTime() + D.mins(t.time) * 6e4 - t.remind * 6e4, title: t.title, body: `${D.label(t.due)} at ${D.time(t.time)}`, open: 'task:' + t.id }); }
  const ev = F.calItems(td, D.add(td, days));
  for (const d in ev) for (const x of ev[d]) { if (x.k !== 'e' || x.it.remind == null) continue; out.push({ key: 'e' + x.it.id + d + x.it.remind, at: D.parse(d).getTime() + (x.it.allDay ? 9 * 60 : D.mins(x.it.start)) * 6e4 - x.it.remind * 6e4, title: x.it.title, body: `${D.label(d)}${x.it.allDay ? '' : ' at ' + D.time(x.it.start)}${x.it.location ? ' · ' + x.it.location : ''}`, open: 'event:' + x.it.id }); }
  return out.sort((a, b) => a.at - b.at);
};
F.scheduleNative = F.debounce(() => { const P = window.AtriumPlatform; if (P && P.native) P.scheduleReminders(F.reminderList()); }, 2000);
S.on(() => F.scheduleNative());
F.checkReminders = () => {
  const now = Date.now(), td = D.today(), tm = D.add(td, 1);
  const due = [];
  for (const t of S.all('task')) { if (S.isDone(t) || t.remind == null || !t.due || !t.time) continue; const at = D.parse(t.due).getTime() + D.mins(t.time) * 6e4 - t.remind * 6e4; due.push({ key: 't' + t.id + t.due + t.time + t.remind, at, title: t.title, when: `${D.label(t.due)} ${D.time(t.time)}`, open: () => F.openTask(t.id), done: () => S.toggleTask(t.id) }); }
  const ev = F.calItems(td, tm);
  for (const d of [td, tm]) for (const x of ev[d] || []) { if (x.k !== 'e' || x.it.remind == null) continue; const at = D.parse(d).getTime() + (x.it.allDay ? 9 * 60 : D.mins(x.it.start)) * 6e4 - x.it.remind * 6e4; due.push({ key: 'e' + x.it.id + d + x.it.remind, at, title: x.it.title, when: `${D.label(d)}${x.it.allDay ? '' : ' ' + D.time(x.it.start)}`, open: () => F.editEvent(x.it.id) }); }
  for (const r of due) {
    if (fired.has(r.key) || now < r.at || now > r.at + 2 * 3600e3) continue;
    fired.add(r.key); F.ls.set('fired', [...fired].slice(-300));
    F.chime('bell'); if (!(window.AtriumPlatform && window.AtriumPlatform.native)) F.notify(`${r.title} · ${r.when}`);
    F.toast(`Reminder: ${r.title} · ${r.when}`, 'bell', [{ label: 'Open', fn: r.open }, ...(r.done ? [{ label: 'Done', fn: r.done }] : [])]);
  }
};
setInterval(() => F.checkReminders(), 30000);
}
