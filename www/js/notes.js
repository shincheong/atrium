/* Atrium: home dashboard and notes workspace */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, V = F.V;

/* ---------- HOME DASHBOARD ---------- */
const WIDGETS = {
  today: { name: 'Today’s tasks', icon: 'sun', size: 4 }, overdue: { name: 'Overdue', icon: 'flag', size: 4 }, upcoming: { name: 'Next 7 days', icon: 'upcoming', size: 4 },
  projects: { name: 'Projects', icon: 'folder', size: 4 }, notes: { name: 'Pinned & recent notes', icon: 'note', size: 4 }, habits: { name: 'Habits', icon: 'flame', size: 4 },
  focus: { name: 'Focus', icon: 'timer', size: 4 }, stats: { name: 'Completed this week', icon: 'tasks', size: 4 }, minical: { name: 'Month', icon: 'cal', size: 4 }, ribbon: { name: 'Day ribbon', icon: 'clock', size: 12 }
};
F.WIDGETS = WIDGETS;
V.home = root => {
  const td = D.today(), now = new Date(), h = now.getHours();
  const greet = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const name = S.settings.name ? ', ' + S.settings.name : '';
  const tasks = S.all('task');
  const todayT = tasks.filter(t => t.due === td);
  const open = todayT.filter(t => !S.isDone(t)), doneT = todayT.filter(S.isDone);
  const over = tasks.filter(t => t.due && t.due < td && !S.isDone(t));
  const evs = (F.calItems(td, td)[td] || []).filter(x => x.k === 'e');
  const pct = todayT.length ? Math.round(doneT.length / todayT.length * 100) : 0;
  const bits = [];
  if (open.length) bits.push(`${open.length} task${open.length > 1 ? 's' : ''} left today`);
  if (evs.length) bits.push(`${evs.length} event${evs.length > 1 ? 's' : ''}`);
  if (over.length) bits.push(`${over.length} overdue`);
  const sentence = bits.length ? bits.join(', ') + '.' : 'Your day is clear.';
  const R = 30, C = 2 * Math.PI * R;
  const order = (S.settings.widgets || []).filter(k => WIDGETS[k] && !(S.settings.hidden || []).includes(k));
  const sizes = S.settings.wsize || {};
  const sample = !S.settings.sampleCleared && [...S.items.values()].some(x => x.sample && !x.deletedAt);
  let html = `<div class="dash">
    ${sample ? `<div class="banner">${ic('bulb')}<span style="flex:1;min-width:200px">You’re looking at sample content so every view has something to show. Edit it, or clear it when you’re ready.</span><button class="btn sm" id="clrs">Clear sample content</button></div>` : ''}
    <div class="hero"><div><h2>${esc(greet + name)}.</h2><p>${esc(D.long(td))} · ${esc(sentence)}</p></div>
      <div class="ring"><svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label="${pct}% of today done"><circle cx="38" cy="38" r="${R}" fill="none" stroke="var(--soft3)" stroke-width="8"/><circle cx="38" cy="38" r="${R}" fill="none" stroke="var(--acc)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}" transform="rotate(-90 38 38)"/></svg><div><b>${doneT.length}/${todayT.length}</b><span class="small muted">done today</span></div></div>
    </div>`;
  for (const k of order) html += widget(k, sizes[k] || WIDGETS[k].size);
  html += `<div style="grid-column:span 12;display:flex;justify-content:center;padding-top:4px"><button class="btn ghost sm" id="custw">${ic('layout')} Customise dashboard</button></div></div>`;
  root.innerHTML = html;
  const qc = F.$('#qcin', root);
  if (qc) qc.onkeydown = e => { if (e.key === 'Enter' && qc.value.trim()) { F.createFromQuick(qc.value.trim(), { due: td }); qc.value = ''; } };
  const qb = F.$('#qcgo', root); if (qb) qb.onclick = () => { if (qc.value.trim()) { F.createFromQuick(qc.value.trim(), { due: td }); qc.value = ''; } };
  F.$('#custw', root).onclick = customise;
  const cs = F.$('#clrs', root); if (cs) cs.onclick = () => { for (const it of [...S.items.values()]) if (it.sample) S.purge(it.id); S.set({ sampleCleared: true, tags: S.settings.tags.filter(t => !t.sample) }); F.toast('Sample content cleared. It’s all yours now.', 'check'); };
  root.querySelectorAll('[data-hab]').forEach(b => b.onclick = e => { e.stopPropagation(); F.toggleHabit(b.dataset.hab, td); });
  root.querySelectorAll('[data-mday]').forEach(b => b.onclick = () => { F.st.calDate = b.dataset.mday; F.st.calMode = 'day'; F.go('cal'); });
  const fs = F.$('#wfocus', root); if (fs) fs.onclick = () => { F.Focus.toggle(); F.renderView(); };
};
function widget(k, size) {
  const td = D.today(), tasks = S.all('task');
  const head = (title, icon, link, ltxt = 'Open') => `<div class="wh2">${ic(icon)}<h3>${esc(title)}</h3>${link ? `<a href="#${link}" data-go="${link}">${esc(ltxt)}</a>` : ''}</div>`;
  const w = (inner, extra = '') => `<section class="w s${size}" ${extra}>${inner}</section>`;
  switch (k) {
    case 'ribbon': {
      const items = (F.calItems(td, td)[td] || []);
      const sd = S.settings.startDay ?? 7, ed = S.settings.endDay ?? 22, span = (ed - sd) * 60;
      const timed = items.filter(x => x.t).map(x => ({ ...x, s: D.mins(x.t), e: x.end ? D.mins(x.end) : D.mins(x.t) + (x.it.dur || 45) }));
      const minM = span * 84 / Math.max(300, innerWidth - (innerWidth > 900 ? 340 : 60));
      const lanes = []; timed.forEach(x => { const ve = Math.max(x.e, x.s + minM); let l = lanes.findIndex(e => e <= x.s); if (l >= 0) lanes[l] = ve; else { l = lanes.length; lanes.push(ve); } x.l = Math.min(l, 1); });
      const pos = m => Math.max(0, Math.min(100, (m - sd * 60) / span * 100));
      const hrs = []; for (let hh = sd; hh <= ed; hh += (ed - sd > 12 ? 2 : 1)) hrs.push(`<div class="hr" style="left:${pos(hh * 60)}%"><span>${esc(D.time(D.hm(hh * 60)).replace(/:00/, ''))}</span></div>`);
      const nm = D.nowMin();
      const allday = items.filter(x => !x.t);
      return `<section class="ribbon"><div class="wh2">${ic('clock')}<h3>Your day</h3><span class="small muted" style="margin-left:6px">${allday.length ? allday.length + ' untimed: ' + esc(allday.slice(0, 3).map(x => x.it.title).join(', ')) + (allday.length > 3 ? '…' : '') : ''}</span><a href="#cal" data-go="cal">Calendar</a></div>
        <div class="rib">${hrs.join('')}${timed.map(x => `<div class="rb ${x.k === 't' ? 'task' : ''}" style="--c:${esc(x.color)};left:${pos(x.s)}%;width:max(${Math.max(1.5, pos(x.e) - pos(x.s))}%,74px);top:${x.l * 46}px;${x.done ? 'opacity:.5' : ''}" ${x.k === 'e' ? `data-ev="${x.it.id}"` : `data-task="${x.it.id}"`}><b>${esc(x.it.title)}</b><small>${esc(D.time(x.t))}</small></div>`).join('')}${nm >= sd * 60 && nm <= ed * 60 ? `<div class="nw" style="left:${pos(nm)}%"></div>` : ''}
        ${!timed.length ? `<div class="muted small" style="position:absolute;left:0;right:0;top:34px;text-align:center">Nothing scheduled at a set time today. Add a time to a task or create an event.</div>` : ''}</div>
        <div class="qc"><input class="inp" id="qcin" placeholder="Capture anything: “Dentist tue 4pm #health”, “Draft brief !high @Studio”" aria-label="Quick capture"><button class="btn pri" id="qcgo">${ic('plus')} Add</button></div></section>`;
    }
    case 'today': {
      const list = F.sortTasks(tasks.filter(t => t.due === td), 'due');
      return w(head('Today', 'sun', 'today') + `<div class="wl1">${list.length ? list.slice(0, 7).map(t => F.taskRow(t)).join('') : '<p class="muted small">Nothing due today. Pick something from Upcoming, or enjoy it.</p>'}${list.length > 7 ? `<a class="small muted" href="#today" data-go="today">+${list.length - 7} more</a>` : ''}</div>`);
    }
    case 'overdue': {
      const list = F.sortTasks(tasks.filter(t => t.due && t.due < td && !S.isDone(t)), 'due');
      return w(head('Overdue', 'flag', list.length ? 'today' : null) + (list.length ? `<div class="wl1">${list.slice(0, 6).map(t => F.taskRow(t)).join('')}</div><button class="btn sm" data-act="resch">${ic('cal')} Move all to today</button>` : '<p class="muted small">You’re all caught up.</p>'));
    }
    case 'upcoming': {
      let rows = '';
      for (let i = 1; i <= 7; i++) { const d = D.add(td, i); const its = F.calItems(d, d)[d] || []; rows += `<div class="aitem" style="grid-template-columns:76px minmax(0,1fr);padding:7px 0" data-mday="${d}"><span class="at"><b style="color:var(--ink)">${esc(D.DAY[D.dow(d)])}</b> ${D.parse(d).getDate()}</span><span class="small" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${its.length ? its.slice(0, 3).map(x => `<span style="color:${esc(x.color)}">●</span> ${esc(x.it.title)}`).join(' &nbsp;') : '<span class="muted">Free</span>'}${its.length > 3 ? ` <span class="muted">+${its.length - 3}</span>` : ''}</span></div>`; }
      return w(head('Next 7 days', 'upcoming', 'upcoming') + `<div>${rows}</div>`);
    }
    case 'projects': {
      const fs = S.all('folder').map(f => { const ids = S.subFolders(f.id); const ts = tasks.filter(t => ids.has(t.folderId)); return { f, n: ts.length, d: ts.filter(S.isDone).length }; }).filter(x => x.n && !x.f.parentId).sort((a, b) => (b.n - b.d) - (a.n - a.d)).slice(0, 5);
      return w(head('Projects', 'folder') + (fs.length ? fs.map(x => `<div class="prow" data-go="f-${x.f.id}" style="--c:${esc(x.f.color)}"><span class="pn">${ic(x.f.icon || 'folder')}${esc(x.f.name)}${x.f.due ? `<span class="chip out" style="margin-left:4px">${esc(D.label(x.f.due))}</span>` : ''}</span><span class="pv">${x.d}/${x.n}</span><span class="pb"><i style="width:${Math.round(x.d / x.n * 100)}%"></i></span></div>`).join('') : '<p class="muted small">Create a folder and add tasks to track progress here.</p>'));
    }
    case 'notes': {
      const ns = S.all('note');
      const pinned = ns.filter(n => n.pinned), recent = ns.filter(n => !n.pinned).sort((a, b) => b.updated - a.updated).slice(0, Math.max(2, 6 - pinned.length));
      const row = n => `<div class="nli" data-note="${n.id}">${ic(n.pinned ? 'pin' : n.icon || 'note')}<b>${esc(n.title || 'Untitled')}</b><small>${esc(D.rel(n.updated))}</small></div>`;
      return w(head('Notes', 'note', 'notes', 'All notes') + `<div class="nlist">${[...pinned, ...recent].map(row).join('') || '<p class="muted small">No notes yet.</p>'}</div><button class="btn sm" data-act="newnote">${ic('plus')} New note</button>`);
    }
    case 'habits': {
      const hs = S.all('habit').sort((a, b) => a.order - b.order);
      return w(head('Habits', 'flame', 'habits') + (hs.length ? hs.slice(0, 6).map(hb => { const on = !!(hb.log || {})[td]; return `<div class="row" style="flex-wrap:nowrap;padding:4px 0"><button class="ck sq ${on ? 'on' : ''}" data-hab="${hb.id}" style="--pc:${esc(hb.color)};width:24px;height:24px" aria-label="Done today">${ic('check')}</button><span style="flex:1;font-weight:500">${esc(hb.name)}</span><span class="small muted">${ic('flame')} ${F.streak(hb)}</span></div>`; }).join('') : '<p class="muted small">Track something daily, like reading or a walk.</p>'));
    }
    case 'focus': {
      const st = F.Focus.state(), mins = F.Focus.todayMins();
      return w(head('Focus', 'timer', 'focus') + `<div class="row" style="flex-wrap:nowrap;gap:16px"><div style="font:800 40px/1 var(--fd);font-variant-numeric:tabular-nums;letter-spacing:-.03em">${esc(F.Focus.fmt(st.left))}</div><div class="small muted">${esc(st.phase === 'work' ? 'Focus session' : 'Break')}${st.taskId && S.get(st.taskId) ? '<br>' + esc(S.get(st.taskId).title) : ''}</div></div>
        <div class="row"><button class="btn sm pri" id="wfocus">${ic(st.running ? 'pause' : 'play')} ${st.running ? 'Pause' : 'Start'}</button><span class="small muted">${mins} min focused today</span></div>`);
    }
    case 'stats': {
      const days = [...Array(7)].map((_, i) => D.add(td, i - 6));
      const vals = days.map(d => tasks.filter(t => (t.completedAt && D.key(new Date(t.completedAt)) === d) || (t.history || []).includes(d)).length);
      const mx = Math.max(1, ...vals), sum = vals.reduce((a, b) => a + b, 0);
      return w(head(`${sum} done this week`, 'tasks') + `<div class="bars">${days.map((d, i) => `<div class="bc ${d === td ? 'td' : ''}"><em>${vals[i] || ''}</em><i style="height:${vals[i] / mx * 76}px"></i><span>${esc(D.DAY[D.dow(d)].slice(0, 2))}</span></div>`).join('')}</div>`);
    }
    case 'minical': {
      const d0 = D.parse(td), first = D.key(new Date(d0.getFullYear(), d0.getMonth(), 1)), ws = S.settings.weekStart ?? 1, start = D.sow(first, ws);
      const items = F.calItems(start, D.add(start, 41));
      return w(head(D.MONL[d0.getMonth()] + ' ' + d0.getFullYear(), 'cal', 'cal') + `<div class="minical">${[...Array(7)].map((_, i) => `<span class="h">${D.DAY[(ws + i) % 7].slice(0, 2)}</span>`).join('')}${[...Array(42)].map((_, i) => { const d = D.add(start, i); return `<button class="${D.parse(d).getMonth() !== d0.getMonth() ? 'o' : ''} ${d === td ? 't' : ''} ${(items[d] || []).length ? 'has' : ''}" data-mday="${d}">${D.parse(d).getDate()}</button>`; }).join('')}</div>`);
    }
  }
  return '';
}
F.rescheduleOverdue = () => { const td = D.today(); let n = 0; for (const t of S.all('task')) if (t.due && t.due < td && !S.isDone(t)) { t.due = td; S.put(t, true); n++; } S.emit(); F.toast(`${n} task${n === 1 ? '' : 's'} moved to today`, 'cal'); };
function customise() {
  const s = S.settings; let order = [...new Set([...(s.widgets || []), ...Object.keys(WIDGETS)])]; let hidden = new Set(s.hidden || []); const sizes = { ...(s.wsize || {}) };
  const m = F.modal(`<h3>${ic('layout')} Customise your dashboard</h3><p class="muted small" style="margin:0">Turn widgets on or off, reorder them, and choose how wide each one is.</p><div id="wl" style="display:grid;gap:6px"></div><div class="mf"><button class="btn" id="wreset">Reset</button><span class="sp"></span><button class="btn pri" data-x>Done</button></div>`);
  const draw = () => {
    m.querySelector('#wl').innerHTML = order.map((k, i) => `<div class="wtog">${ic(WIDGETS[k].icon)}<b style="font-weight:500">${esc(WIDGETS[k].name)}</b><span class="sp"></span>${k !== 'ribbon' ? `<select class="inp sm" data-sz="${k}" style="width:auto">${[[4, 'Small'], [6, 'Half'], [8, 'Wide'], [12, 'Full']].map(([v, l]) => `<option value="${v}" ${(sizes[k] || WIDGETS[k].size) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}<button class="ib sm" data-up="${i}" aria-label="Move up">${ic('chev-l')}</button><button class="ib sm" data-dn="${i}" aria-label="Move down">${ic('chev-r')}</button><button class="switch ${hidden.has(k) ? '' : 'on'}" data-tg="${k}" aria-label="Show ${esc(WIDGETS[k].name)}"></button></div>`).join('');
  };
  const commit = () => S.set({ widgets: order, hidden: [...hidden], wsize: sizes });
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-up],[data-dn],[data-tg]'); if (!b) return;
    if (b.dataset.tg) { hidden.has(b.dataset.tg) ? hidden.delete(b.dataset.tg) : hidden.add(b.dataset.tg); }
    else { const i = +(b.dataset.up ?? b.dataset.dn), j = b.dataset.up != null ? i - 1 : i + 1; if (j >= 0 && j < order.length) [order[i], order[j]] = [order[j], order[i]]; }
    draw(); commit();
  });
  m.addEventListener('change', e => { const sl = e.target.closest('[data-sz]'); if (sl) { sizes[sl.dataset.sz] = +sl.value; commit(); } });
  m.querySelector('[data-x]').onclick = F.closeLayer;
  m.querySelector('#wreset').onclick = () => { order = ['ribbon', 'today', 'upcoming', 'projects', 'notes', 'habits', 'focus', 'stats', 'minical', 'overdue']; hidden = new Set(); for (const k in sizes) delete sizes[k]; draw(); commit(); };
  draw();
}

/* ---------- NOTES ---------- */
F.newNote = (def = {}, tpl) => {
  const t = tpl ? (F.TEMPLATES.find(x => x.id === tpl) || F.userTemplates().find(x => x.id === tpl)) : null;
  const blocks = t ? (t.blocks ? (typeof t.blocks === 'function' ? t.blocks() : F.clone(t.blocks).map(b => ({ ...b, id: F.uid('b') }))) : []) : [{ id: F.uid('b'), t: 'p', h: '' }];
  const sc = F.st.route && F.st.route.startsWith('f-') ? { folderId: F.st.route.slice(2) } : {};
  const n = S.create('note', { title: '', icon: t && t.icon || 'note', ...sc, ...def, blocks });
  F.openNote(n.id, true);
  return n;
};
F.openNote = (id, fresh) => { F.st.noteFresh = !!fresh; const r = F.st.route || ''; if (r.startsWith('f-') && F.modeFor(r) === 'notes') { F.st.noteId = id; F.renderView(); return; } F.go('n-' + id); };
F.dailyNote = () => {
  const td = D.today(), title = D.long(td);
  let n = S.all('note').find(x => x.daily === td);
  if (!n) { let jf = S.all('folder').find(f => f.name === 'Journal'); if (!jf) jf = S.create('folder', { name: 'Journal', icon: 'sun', color: F.COLORS[2] }); n = S.create('note', { title, daily: td, folderId: jf.id, icon: 'sun', blocks: F.TEMPLATES.find(x => x.id === 'journal').blocks() }); }
  F.openNote(n.id);
};
V.notes = (root, route, opts = {}) => {
  const sc = opts.scope;
  const noteId = opts.noteId || F.st.noteId;
  const fl = F.st.nfilter = F.st.nfilter || { q: '', show: 'all', sort: 'updated' };
  let list = S.all('note').filter(n => sc && sc.nf ? sc.nf(n) : true);
  if (fl.show === 'pinned') list = list.filter(n => n.pinned); if (fl.show === 'fav') list = list.filter(n => n.fav);
  const q = fl.q.toLowerCase();
  if (q) list = list.filter(n => ((n.title || '') + ' ' + F.noteText(n) + ' ' + (n.tags || []).join(' ')).toLowerCase().includes(q));
  list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (fl.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : fl.sort === 'created' ? b.created - a.created : b.updated - a.updated));
  const cur = noteId && S.get(noteId);
  const existing = F.$('.nwrap', root);
  const listHtml = list.length ? list.map(n => `<button class="nitem ${cur && cur.id === n.id ? 'on' : ''}" data-note="${n.id}" draggable="true"><b>${n.pinned ? ic('pin') : ''}${esc(n.title || 'Untitled')}</b><p>${esc(F.excerpt(n) || 'Empty note')}</p><small>${esc(D.rel(n.updated))}${n.folderId && S.get(n.folderId) ? ' · ' + esc(S.get(n.folderId).name) : ''}${(n.tags || []).length ? ' · #' + esc(n.tags.join(' #')) : ''}</small></button>`).join('') : `<p class="muted small" style="padding:14px">${q ? 'No notes match.' : 'No notes yet.'}</p>`;
  if (existing && cur && E().noteId === cur.id && E().root && document.body.contains(E().root) && (E().focused() || JSON.stringify(cur.blocks || []) === E().lastStr)) {
    F.$('.nls', root).innerHTML = listHtml;
    refreshSidePanels(cur);
    return;
  }
  root.innerHTML = `<div class="nwrap ${cur ? 'ed-open' : ''}" style="height:${opts.inFolder ? 'calc(100vh - 210px)' : '100%'}">
    <div class="nside"><div class="nh"><div class="row" style="flex-wrap:nowrap"><label class="srch" style="position:relative;flex:1">${ic('search')}<input class="inp sm" id="nq" placeholder="Search notes" value="${esc(fl.q)}" style="padding-left:32px" aria-label="Search notes"></label><button class="btn sm pri" id="nnew" aria-label="New note">${ic('plus')}</button><button class="ib sm" id="ntpl" aria-label="New from template">${ic('chev-d')}</button></div>
      <div class="row" style="justify-content:space-between"><div class="seg">${[['all', 'All'], ['pinned', 'Pinned'], ['fav', 'Starred']].map(([k, l]) => `<button class="${fl.show === k ? 'on' : ''}" data-ns="${k}">${l}</button>`).join('')}</div><button class="ib sm" id="nsort" aria-label="Sort">${ic('sort')}</button></div></div>
      <div class="nls">${listHtml}</div></div>
    <div class="nmain" id="nmain">${cur ? '' : notesHome(sc)}</div></div>`;
  F.$('#nq', root).oninput = F.debounce(e => { fl.q = F.$('#nq').value; F.renderView(true); setTimeout(() => { const i = F.$('#nq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 200);
  F.$('#nnew', root).onclick = () => F.newNote(sc && sc.folder ? { folderId: sc.folder.id } : {});
  F.$('#ntpl', root).onclick = e => templateMenu(e.currentTarget, sc);
  root.querySelectorAll('[data-ns]').forEach(b => b.onclick = () => { fl.show = b.dataset.ns; F.renderView(); });
  F.$('#nsort', root).onclick = e => F.menu(e.currentTarget, [['updated', 'Last edited'], ['created', 'Newest first'], ['title', 'Title A–Z']].map(([k, l]) => ({ label: l, on: fl.sort === k, fn: () => { fl.sort = k; F.renderView(); } })));
  root.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => F.newNote(sc && sc.folder ? { folderId: sc.folder.id } : {}, b.dataset.tpl));
  const tga = F.$('#tgall', root); if (tga) tga.onclick = () => F.templateGallery(sc && sc.folder ? { folderId: sc.folder.id } : {});
  if (cur) renderNote(F.$('#nmain', root), cur);
};
const E = () => F.Editor;
function templateMenu(anchor, sc) {
  const def = sc && sc.folder ? { folderId: sc.folder.id } : {};
  const pop = ['meeting', 'journal', 'dayplan', 'weekly', 'brief', 'lecture', 'checklist'];
  F.menu(anchor, [{ head: 'Start from a template' }, ...pop.map(id => F.TEMPLATES.find(t => t.id === id)).filter(Boolean).map(t => ({ label: t.name, icon: t.icon, fn: () => F.newNote(def, t.id) })), ...(F.userTemplates().length ? [{ sep: 1 }, { head: 'Your templates' }, ...F.userTemplates().slice(0, 6).map(t => ({ label: t.name, icon: t.icon || 'note', fn: () => F.newNote(def, t.id) }))] : []), { sep: 1 }, { label: `Browse all ${F.allTemplates().length} templates…`, icon: 'layout', fn: () => F.templateGallery(def) }, { label: 'Today’s journal', icon: 'sun', fn: F.dailyNote }]);
}
function notesHome(sc) {
  const pop = ['blank', 'meeting', 'journal', 'dayplan', 'weekplan', 'brief', 'lecture', 'oneone', 'reading', 'goal', 'meals', 'budget'];
  return `<div class="page wide"><h2 style="font:800 30px/1.1 var(--fd);letter-spacing:-.02em;margin:10px 0 6px">Start writing</h2><p class="muted" style="margin:0 0 22px">Pick a note on the left, or begin from one of ${F.allTemplates().length} templates. Type <kbd>/</kbd> inside a note for blocks and <kbd>[[</kbd> to link notes, folders and tasks.</p>
  <div class="tgl">${[...pop.map(id => F.TEMPLATES.find(t => t.id === id)).filter(Boolean), ...F.userTemplates().map(t => ({ ...t, cat: 'Yours', desc: 'Your template' }))].map(t => `<button class="tgi" data-tpl="${esc(t.id)}"><span class="tgic">${ic(t.icon || 'note')}</span><span style="min-width:0"><b>${esc(t.name)}</b><small>${esc(t.desc || '')}</small></span><em>${esc(t.cat || '')}</em></button>`).join('')}</div>
  <button class="btn" id="tgall" style="margin-top:16px">${ic('layout')} Browse all templates</button></div>`;
}
function renderNote(host, n) {
  const f = S.get(n.folderId);
  const words = F.noteText(n).split(/\s+/).filter(Boolean).length;
  host.innerHTML = `<div class="nact"><button class="ib sm mbtn" id="nback" aria-label="Back to list">${ic('chev-l')}</button><button class="ib sm ${n.pinned ? 'on' : ''}" id="npin" title="Pin">${ic('pin')}</button><button class="ib sm ${n.fav ? 'on' : ''}" id="nfav" title="Star">${ic('star')}</button><button class="ib sm ${n.wide ? 'on' : ''}" id="nwide" title="Full width">${ic('sidebar')}</button><button class="ib sm" id="nmore" aria-label="More">${ic('more')}</button></div>
    ${n.cover ? `<div class="cover" style="${F.coverCss(n.cover)}"><div class="cvb"><button class="btn sm" id="ccv">Change cover</button><button class="btn sm" id="rcv">Remove</button></div></div>` : ''}
    <div class="page ${n.wide ? 'wide' : ''}">
      <button class="nicon" id="nicon" title="Change icon">${ic(n.icon || 'note')}</button>
      <h1 class="ntitle" id="ntitle" contenteditable="true" spellcheck="true">${esc(n.title || '')}</h1>
      <div class="nmeta">
        <button class="pp" id="nfold">${ic(f ? f.icon || 'folder' : 'inbox')}${esc(f ? S.folderPath(f.id).map(x => x.name).join(' / ') : 'No folder')}</button>
        <span class="row" style="gap:4px" id="ntags">${(n.tags || []).map(F.tagChip).join('')}<button class="pp" id="naddtag">${ic('tag')}${(n.tags || []).length ? '' : 'Add tag'}</button></span>
        ${!n.cover ? `<button class="pp" id="acv">${ic('image')} Cover</button>` : ''}
        <span class="pp" style="pointer-events:none">${ic('clock')} Edited ${esc(D.rel(n.updated))}</span><span class="pp" style="pointer-events:none" id="nwc">${words} words</span>
      </div>
      <div class="ed" id="ed"></div>
      <div class="npanel" id="npanel"></div>
    </div>`;
  const ed = F.$('#ed', host);
  E().mount(ed, n);
  refreshSidePanels(n);
  const title = F.$('#ntitle', host);
  title.oninput = F.debounce(() => { n.title = title.textContent.trim(); S.put(n); }, 400);
  title.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const first = F.$('.bc[contenteditable=true]', ed); first && first.focus(); } };
  title.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\n/g, ' ')); };
  if (F.st.noteFresh) { title.focus(); F.st.noteFresh = false; }
  const q = s => F.$(s, host);
  q('#nback').onclick = () => { E().unmount(); F.go(F.st.route.startsWith('n-') ? 'notes' : F.st.route); F.st.noteId = null; F.renderView(); };
  q('#npin').onclick = () => { n.pinned = !n.pinned; S.put(n); q('#npin').classList.toggle('on', n.pinned); };
  q('#nfav').onclick = () => { n.fav = !n.fav; S.put(n); q('#nfav').classList.toggle('on', n.fav); };
  q('#nwide').onclick = () => { n.wide = !n.wide; S.put(n); q('.page').classList.toggle('wide', n.wide); q('#nwide').classList.toggle('on', n.wide); };
  q('#nicon').onclick = e => { const p = F.menu(e.currentTarget, [{ html: `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:6px">${F.ICONS.map(i => `<button class="ib sm ${n.icon === i ? 'on' : ''}" data-ni="${i}">${ic(i)}</button>`).join('')}</div>` }]); p.onclick = ev => { const b = ev.target.closest('[data-ni]'); if (b) { n.icon = b.dataset.ni; S.put(n); F.closePop(); rerender(); } }; };
  q('#nfold').onclick = e => F.menu(e.currentTarget, [{ label: 'No folder', icon: 'inbox', on: !n.folderId, fn: () => { n.folderId = null; S.put(n); rerender(); } }, ...S.all('folder').sort((a, b) => a.order - b.order).map(ff => ({ label: S.folderPath(ff.id).map(x => x.name).join(' / '), icon: ff.icon || 'folder', on: n.folderId === ff.id, fn: () => { n.folderId = ff.id; S.put(n); rerender(); } })), { sep: 1 }, { label: 'New folder…', icon: 'plus', fn: () => F.editFolder() }]);
  bindTagBtn(n);
  const cv = () => { const p = F.menu(q('#acv') || q('#ccv'), [{ head: 'Cover' }, { html: `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px">${F.COVERS.map((c, i) => `<button data-cv="${i}" style="height:40px;border-radius:8px;background:${c}" aria-label="Cover ${i + 1}"></button>`).join('')}</div>` }, { label: 'Upload an image…', icon: 'upload', fn: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { try { const a = await F.upload(i.files[0]); n.cover = { att: a }; S.put(n); rerender(); } catch (er) { F.toast(er.message); } }; i.click(); } }]); p.addEventListener('click', ev => { const b = ev.target.closest('[data-cv]'); if (b) { n.cover = { g: +b.dataset.cv }; S.put(n); F.closePop(); rerender(); } }); };
  if (q('#acv')) q('#acv').onclick = cv; if (q('#ccv')) q('#ccv').onclick = cv;
  if (q('#rcv')) q('#rcv').onclick = () => { delete n.cover; S.put(n); rerender(); };
  q('#nmore').onclick = e => F.menu(e.currentTarget, [
    { label: 'Export this note…', icon: 'download', fn: () => { F.st.export = { scope: 'note', id: n.id }; F.go('export'); } },
    { label: 'Copy as Markdown', icon: 'copy', fn: () => { E().flush(); navigator.clipboard.writeText(F.toMarkdown([S.get(n.id)])).then(() => F.toast('Copied as Markdown', 'copy'), () => F.toast('Copy was blocked here')); } },
    { label: 'Save as template', icon: 'layout', fn: () => { E().flush(); S.create('template', { name: n.title || 'My template', icon: n.icon, blocks: F.clone(S.get(n.id).blocks) }); F.toast('Saved as a template', 'layout'); } },
    { label: 'Duplicate', icon: 'copy', fn: () => { E().flush(); const c = F.clone(S.get(n.id)); delete c.id; c.title = (c.title || 'Untitled') + ' (copy)'; c.pinned = false; const nn = S.create('note', c); F.openNote(nn.id); } },
    { label: 'Add a task linked to this note', icon: 'check', fn: () => { const t = S.create('task', { title: 'Follow up: ' + (n.title || 'note'), noteId: n.id, folderId: n.folderId, due: D.today() }); F.openTask(t.id); } },
    { sep: 1 }, { label: 'Move to trash', icon: 'trash', danger: 1, fn: () => { E().unmount(); S.remove(n.id); F.go('notes'); F.toast('Note moved to trash', 'trash', [{ label: 'Undo', fn: () => { S.restore(n.id); F.openNote(n.id); } }]); } }]);
  function rerender() { E().flush(); renderNote(host, S.get(n.id)); }
}
function refreshSidePanels(n) {
  const host = F.$('#npanel'); if (!host) return;
  const back = S.all('note').filter(x => x.id !== n.id && (x.links || F.noteLinks(x).map(l => l.id)).includes(n.id));
  const fwd = F.noteLinks(n).map(l => S.get(l.id)).filter(x => x && !x.deletedAt);
  const tasks = S.all('task').filter(t => t.noteId === n.id);
  const heads = (n.blocks || []).filter(b => /^h[123]$/.test(b.t) && F.plain(b.h).trim());
  const atts = (n.blocks || []).filter(b => b.t === 'image' || b.t === 'file');
  const tg = F.$('#ntags'); if (tg && !tg.contains(document.activeElement)) { tg.innerHTML = (n.tags || []).map(F.tagChip).join('') + `<button class="pp" id="naddtag">${ic('tag')}${(n.tags || []).length ? '' : 'Add tag'}</button>`; bindTagBtn(n); }
  const wc = F.$('#nwc'); if (wc) wc.textContent = F.noteText(n).split(/\s+/).filter(Boolean).length + ' words';
  host.innerHTML = `
    ${heads.length > 1 ? `<section class="outline"><h4>${ic('list')} Outline</h4>${heads.map(b => `<a href="#" data-blk="${esc(b.id)}" style="--lv:${+b.t[1] - 1}">${esc(F.plain(b.h))}</a>`).join('')}</section>` : ''}
    <section><h4>${ic('link')} Linked from · ${back.length}</h4>${back.length ? back.map(x => `<button class="lk" data-note="${x.id}">${esc(x.title || 'Untitled')}</button>`).join('') : '<span class="small muted">No backlinks yet. Type [[ in another note to link here.</span>'}</section>
    ${fwd.length ? `<section><h4>${ic('arrow-r')} Links to · ${fwd.length}</h4>${fwd.map(x => `<button class="lk" ${x.kind === 'task' ? `data-task="${x.id}"` : x.kind === 'folder' ? `data-go="f-${x.id}"` : `data-note="${x.id}"`}>${esc(x.title || x.name || 'Untitled')}</button>`).join('')}</section>` : ''}
    <section><h4>${ic('tasks')} Tasks · ${tasks.length}</h4>${tasks.map(t => `<button class="lk" data-task="${t.id}" style="${S.isDone(t) ? 'text-decoration:line-through;color:var(--mute)' : ''}">${esc(t.title)}</button>`).join('') || '<span class="small muted">Select text and press the check button, or use /task.</span>'}</section>
    ${atts.length ? `<section><h4>${ic('clip')} Attachments · ${atts.length}</h4>${atts.map(b => `<button class="lk" data-blk="${esc(b.id)}">${esc((b.att || {}).name || 'File')}</button>`).join('')}</section>` : ''}`;
  host.querySelectorAll('[data-blk]').forEach(a => a.onclick = e => { e.preventDefault(); const el = F.$(`.bk[data-id="${a.dataset.blk}"]`); el && el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
function bindTagBtn(n) { const b = F.$('#naddtag'); if (b) b.onclick = e => F.tagPicker(e.currentTarget, S.get(n.id)); }
F.refreshNotePanels = () => { const n = E().noteId && S.get(E().noteId); if (n) refreshSidePanels(n); };
}
