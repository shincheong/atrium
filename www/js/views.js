/* Atrium views: dashboard, task list, board, table, calendar, timeline, gallery, task drawer, event editor */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic;
const V = F.V = {};
F.PRI = [{ v: 3, l: 'High', c: 'var(--p1)', k: 'p1' }, { v: 2, l: 'Medium', c: 'var(--p2)', k: 'p2' }, { v: 1, l: 'Low', c: 'var(--p3)', k: 'p3' }, { v: 0, l: 'None', c: 'var(--mute)', k: '' }];
F.priOf = v => F.PRI.find(p => p.v === (v || 0)) || F.PRI[3];
F.fcolor = id => (S.get(id) || {}).color || 'var(--acc)';
F.evColor = e => e.color || (e.gcal && e.gcal !== 'none' && F.GCal && F.GCal.color(e.gcal)) || (e.folderId ? F.fcolor(e.folderId) : 'var(--a2)');
F.tColor = t => t.folderId ? F.fcolor(t.folderId) : F.priOf(t.priority).v ? F.priOf(t.priority).c : 'var(--acc)';
const tagColor = n => (S.tag(n) || {}).color || 'var(--mute)';
F.tagChip = n => `<span class="chip" style="--c:${esc(tagColor(n))}">#${esc(n)}</span>`;
F.dueChip = (t, cls = '') => {
  if (!t.due) return '';
  const td = D.today(), over = t.due < td && !S.isDone(t), today = t.due === td;
  return `<span class="chip ${over ? 'due-over' : today ? 'due-today' : 'out'} ${cls}">${ic('cal')}${esc(D.label(t.due))}${t.time ? ' · ' + esc(D.time(t.time)) : ''}</span>`;
};

/* ---------- task row ---------- */
F.taskRow = (t, o = {}) => {
  const done = S.isDone(t), p = F.priOf(t.priority), f = S.get(t.folderId);
  const subs = t.subtasks || [], sd = subs.filter(s => s.done).length;
  const meta = [];
  if (t.due) meta.push(F.dueChip(t));
  if (t.rec) meta.push(`<span title="${esc(F.recLabel(t.rec))}">${ic('repeat')}</span>`);
  if (t.remind != null && t.due) meta.push(`<span>${ic('bell')}</span>`);
  if (subs.length) meta.push(`<span>${ic('tasks')}${sd}/${subs.length}</span>`);
  if ((t.attachments || []).length) meta.push(`<span>${ic('clip')}${t.attachments.length}</span>`);
  if (t.noteId && S.get(t.noteId)) meta.push(`<span>${ic('note')}${esc((S.get(t.noteId).title || 'Note').slice(0, 24))}</span>`);
  if (f && !o.noFolder) meta.push(`<span class="chip" style="--c:${esc(f.color)}">${ic(f.icon || 'folder')}${esc(f.name)}</span>`);
  if (o.status) { const st = S.status(t.status); meta.push(`<span class="chip" style="--c:${esc(st.color)}">${esc(st.name)}</span>`); }
  (t.tags || []).forEach(n => meta.push(F.tagChip(n)));
  return `<div class="tr ${done ? 'done' : ''} ${F.st.sel === t.id ? 'sel' : ''}" data-task="${t.id}" draggable="true" data-drag="${t.id}">
    <span class="grab">${ic('grip')}</span>
    <button class="ck ${p.k}${done ? ' on' : ''}" data-ck="${t.id}" aria-label="${done ? 'Mark not done' : 'Complete'}">${ic('check')}</button>
    <div class="bd"><div class="tt">${esc(t.title || 'Untitled task')}</div>${meta.length ? `<div class="mt">${meta.join('')}</div>` : ''}</div>
  </div>`;
};
F.emptyArt = (title, sub, btn = '') => `<div class="empty"><svg class="art" viewBox="0 0 120 90"><rect x="18" y="14" width="84" height="64" rx="10" fill="var(--soft)" stroke="var(--line)"/><rect x="30" y="30" width="12" height="12" rx="4" fill="none" stroke="var(--acc)" stroke-width="2.5"/><path d="m33 36 3 3 5-6" stroke="var(--acc)" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="48" y="32" width="40" height="6" rx="3" fill="var(--soft3)"/><rect x="30" y="52" width="12" height="12" rx="4" fill="none" stroke="var(--line)" stroke-width="2.5"/><rect x="48" y="54" width="28" height="6" rx="3" fill="var(--soft3)"/><circle cx="96" cy="16" r="9" fill="var(--a2)"/></svg><b>${esc(title)}</b><span>${esc(sub)}</span>${btn}</div>`;

/* ---------- scopes ---------- */
F.scope = route => {
  const td = D.today();
  const notDel = t => !t.deletedAt;
  if (route === 'inbox') return { title: 'Inbox', icon: 'inbox', f: t => !t.folderId && (!S.isDone(t) || F.st.showDone), def: {} };
  if (route === 'today') return { title: 'Today', icon: 'sun', f: t => (t.due && t.due <= td && !S.isDone(t)) || (S.isDone(t) && t.completedAt && D.key(new Date(t.completedAt)) === td), def: { due: td } };
  if (route === 'upcoming') return { title: 'Upcoming', icon: 'upcoming', f: t => t.due && t.due >= td && t.due <= D.add(td, 13) && (!S.isDone(t) || F.st.showDone), def: { due: D.add(td, 1) } };
  if (route === 'tasks') return { title: 'All tasks', icon: 'tasks', f: notDel, def: {} };
  if (route.startsWith('f-')) { const id = route.slice(2), f = S.get(id); const ids = S.subFolders(id); return { title: f ? f.name : 'Folder', icon: f ? f.icon || 'folder' : 'folder', color: f && f.color, folder: f, f: t => ids.has(t.folderId), nf: n => ids.has(n.folderId), def: { folderId: id } }; }
  if (route.startsWith('tag-')) { const tg = S.settings.tags[+route.slice(4)]; const n = tg ? tg.name : ''; return { title: '#' + n, icon: 'hash', color: tg && tg.color, f: t => (t.tags || []).includes(n), nf: x => (x.tags || []).includes(n), def: { tags: n ? [n] : [] } }; }
  return { title: 'Tasks', icon: 'tasks', f: notDel, def: {} };
};
F.applyFilters = (list, opts = {}) => {
  const fl = F.st.filter || {};
  const q = (fl.q || '').toLowerCase();
  return list.filter(t => {
    if (q && !((t.title || '') + ' ' + (t.desc || '') + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q)) return false;
    if (fl.pri != null && fl.pri !== '' && (t.priority || 0) !== +fl.pri) return false;
    if (fl.tag && !(t.tags || []).includes(fl.tag)) return false;
    if (fl.status && t.status !== fl.status) return false;
    if (!opts.keepDone && !F.st.showDone && S.isDone(t) && !opts.route?.startsWith('today')) return false;
    return true;
  });
};
F.sortTasks = (list, by) => {
  const cmp = {
    manual: (a, b) => (a.order || 0) - (b.order || 0),
    due: (a, b) => (a.due || '9999') .localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99') || (b.priority || 0) - (a.priority || 0),
    priority: (a, b) => (b.priority || 0) - (a.priority || 0) || (a.due || '9999').localeCompare(b.due || '9999'),
    title: (a, b) => (a.title || '').localeCompare(b.title || ''),
    created: (a, b) => b.created - a.created
  }[by] || ((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (b.priority || 0) - (a.priority || 0));
  return [...list].sort((a, b) => (S.isDone(a) - S.isDone(b)) || cmp(a, b));
};

/* ---------- filter bar ---------- */
F.filterBar = (route, mode) => {
  const fl = F.st.filter || {};
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const lv = F.ls.get('lv:' + route, { g: route === 'upcoming' ? 'date' : route === 'today' ? 'none' : 'date', s: 'due', bg: 'status' });
  return `<div class="fbar">
    <label class="srch">${ic('search')}<input class="inp" id="fq" placeholder="Filter tasks" value="${esc(fl.q || '')}" aria-label="Filter tasks"></label>
    <select class="inp" id="fpri" aria-label="Priority">${opt('', 'Any priority', fl.pri)}${F.PRI.map(p => opt(p.v, p.l + ' priority', fl.pri)).join('')}</select>
    <select class="inp" id="ftag" aria-label="Tag">${opt('', 'Any tag', fl.tag)}${S.settings.tags.map(t => opt(t.name, '#' + t.name, fl.tag)).join('')}</select>
    ${mode === 'list' ? `<select class="inp" id="fgrp" aria-label="Group by">${[['date', 'Group by date'], ['folder', 'Group by folder'], ['priority', 'Group by priority'], ['status', 'Group by status'], ['tag', 'Group by tag'], ['none', 'No grouping']].map(([v, l]) => opt(v, l, lv.g)).join('')}</select>
    <select class="inp" id="fsort" aria-label="Sort">${[['due', 'Sort: due date'], ['priority', 'Sort: priority'], ['manual', 'Sort: manual'], ['title', 'Sort: A–Z'], ['created', 'Sort: newest']].map(([v, l]) => opt(v, l, lv.s)).join('')}</select>` : ''}
    ${mode === 'board' ? `<select class="inp" id="fbg" aria-label="Columns">${[['status', 'Columns: status'], ['priority', 'Columns: priority'], ['folder', 'Columns: folder']].map(([v, l]) => opt(v, l, lv.bg)).join('')}</select>` : ''}
    <button class="btn sm ${F.st.showDone ? 'pri' : ''}" id="fdone">${ic('check')} Completed</button>
    ${(fl.q || fl.pri !== undefined && fl.pri !== '' || fl.tag) ? `<button class="btn sm ghost" id="fclr">Clear</button>` : ''}
  </div>`;
};
F.bindFilterBar = (root, route) => {
  const re = () => F.renderView();
  const fl = F.st.filter = F.st.filter || {};
  const q = F.$('#fq', root); if (q) q.oninput = F.debounce(() => { fl.q = q.value; F.renderView(true); setTimeout(() => { const n = F.$('#fq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 180);
  const bindSel = (id, fn) => { const el = F.$(id, root); if (el) el.onchange = () => { fn(el.value); re(); }; };
  bindSel('#fpri', v => fl.pri = v); bindSel('#ftag', v => fl.tag = v);
  const lvk = 'lv:' + route, lv = () => F.ls.get(lvk, { g: route === 'upcoming' ? 'date' : 'date', s: 'due', bg: 'status' });
  bindSel('#fgrp', v => F.ls.set(lvk, { ...lv(), g: v })); bindSel('#fsort', v => F.ls.set(lvk, { ...lv(), s: v })); bindSel('#fbg', v => F.ls.set(lvk, { ...lv(), bg: v }));
  const d = F.$('#fdone', root); if (d) d.onclick = () => { F.st.showDone = !F.st.showDone; re(); };
  const c = F.$('#fclr', root); if (c) c.onclick = () => { F.st.filter = {}; re(); };
};

/* ---------- LIST ---------- */
V.list = (root, route, tasks) => {
  const lv = F.ls.get('lv:' + route, { g: route === 'upcoming' ? 'date' : route === 'today' ? 'none' : 'date', s: 'due' });
  const sc = F.scope(route);
  let list = F.sortTasks(tasks, lv.s);
  const groups = [];
  const td = D.today();
  if (route === 'upcoming') {
    for (let i = 0; i < 14; i++) { const d = D.add(td, i); groups.push({ k: d, title: D.label(d), sub: i > 1 ? D.short(d) : '', items: list.filter(t => t.due === d), def: { due: d } }); }
  } else if (lv.g === 'date') {
    const wk = D.add(td, 7);
    const G = [['over', 'Overdue', t => t.due && t.due < td && !S.isDone(t)], ['today', 'Today', t => t.due === td && !S.isDone(t), { due: td }], ['tom', 'Tomorrow', t => t.due === D.add(td, 1) && !S.isDone(t), { due: D.add(td, 1) }], ['week', 'Next 7 days', t => t.due > D.add(td, 1) && t.due <= wk && !S.isDone(t)], ['later', 'Later', t => t.due > wk && !S.isDone(t)], ['none', 'No date', t => !t.due && !S.isDone(t), {}], ['done', 'Completed', t => S.isDone(t)]];
    for (const [k, title, fn, def] of G) { const items = list.filter(fn); if (items.length || k === 'today' && route !== 'inbox') groups.push({ k, title, items, def: def || null }); }
  } else if (lv.g === 'folder') {
    const fs = [...S.all('folder').sort((a, b) => a.order - b.order), { id: null, name: 'No folder', icon: 'inbox' }];
    for (const f of fs) { const items = list.filter(t => (t.folderId || null) === f.id); if (items.length) groups.push({ k: f.id || 'none', title: f.name, items, def: { folderId: f.id }, color: f.color }); }
  } else if (lv.g === 'priority') {
    for (const p of F.PRI) { const items = list.filter(t => (t.priority || 0) === p.v); if (items.length) groups.push({ k: 'p' + p.v, title: p.l + ' priority', items, def: { priority: p.v }, color: p.c }); }
  } else if (lv.g === 'status') {
    for (const s of S.settings.statuses) { const items = list.filter(t => t.status === s.id); groups.push({ k: s.id, title: s.name, items, def: { status: s.id }, color: s.color }); }
  } else if (lv.g === 'tag') {
    for (const tg of S.settings.tags) { const items = list.filter(t => (t.tags || []).includes(tg.name)); if (items.length) groups.push({ k: tg.name, title: '#' + tg.name, items, def: { tags: [tg.name] }, color: tg.color }); }
    const un = list.filter(t => !(t.tags || []).length); if (un.length) groups.push({ k: 'untagged', title: 'Untagged', items: un, def: {} });
  } else groups.push({ k: 'all', title: '', items: list, def: {} });
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  let html = '';
  if (!total && route !== 'upcoming') html = F.emptyArt(route === 'today' ? 'Nothing due today' : 'No tasks here yet', route === 'today' ? 'Enjoy the space, or plan something below.' : 'Add your first one below, or press Q anywhere.');
  html += groups.map(g => {
    if (route === 'upcoming' && !g.items.length) return `<div class="grp"><div class="gh"><h3>${esc(g.title)}</h3><span class="n">${esc(g.sub || '')}</span></div><button class="addrow" data-add='${esc(JSON.stringify(g.def || {}))}'>${ic('plus')} Add task</button></div>`;
    return `<div class="grp">${g.title ? `<div class="gh">${g.color ? `<span class="sw" style="width:9px;height:9px;border-radius:3px;background:${esc(g.color)}"></span>` : ''}<h3>${esc(g.title)}</h3><span class="n">${g.items.length}${g.sub ? ' · ' + esc(g.sub) : ''}</span></div>` : ''}
      <div class="tl" data-grp="${esc(g.k)}">${g.items.map(t => F.taskRow(t, { noFolder: route.startsWith('f-') && lv.g !== 'folder' })).join('')}</div>
      ${g.def ? `<button class="addrow" data-add='${esc(JSON.stringify(g.def))}'>${ic('plus')} Add task</button>` : ''}</div>`;
  }).join('');
  root.innerHTML = html;
  bindInlineAdd(root, sc.def);
  bindListDrag(root);
};
function bindInlineAdd(root, scopeDef) {
  root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const def = { ...scopeDef, ...JSON.parse(b.dataset.add || '{}') };
    const wrap = document.createElement('div'); wrap.className = 'inl';
    wrap.innerHTML = `<input class="inp" placeholder="Task name — try “call Sam fri 3pm #work !high”" aria-label="New task"><button class="btn pri sm">Add</button>`;
    b.replaceWith(wrap);
    const inp = wrap.querySelector('input'); inp.focus();
    const add = () => { const v = inp.value.trim(); if (!v) return; const p = F.parseQuick(v); const t = S.create('task', { ...def, ...p.fields, title: p.title, tags: [...new Set([...(def.tags || []), ...(p.fields.tags || [])])] }); inp.value = ''; wrap.insertAdjacentHTML('beforebegin', F.taskRow(t)); };
    inp.onkeydown = e => { if (e.key === 'Enter') add(); if (e.key === 'Escape') { inp.blur(); F.renderView(true); } };
    wrap.querySelector('button').onclick = add;
  });
}
function bindListDrag(root) {
  let dragId = null;
  root.addEventListener('dragstart', e => { const r = e.target.closest('[data-drag]'); if (!r) return; dragId = r.dataset.drag; e.dataTransfer.setData('text/plain', 'task:' + dragId); e.dataTransfer.effectAllowed = 'move'; });
  root.addEventListener('dragover', e => { const r = e.target.closest('.tr'); if (!r || !dragId) return; e.preventDefault(); F.$$('.ph', root).forEach(x => x.remove()); const ph = document.createElement('div'); ph.className = 'ph'; const rect = r.getBoundingClientRect(); e.clientY < rect.top + rect.height / 2 ? r.before(ph) : r.after(ph); });
  root.addEventListener('drop', e => {
    const ph = F.$('.ph', root); if (!ph || !dragId) return; e.preventDefault();
    const prev = ph.previousElementSibling?.closest('.tr'), next = ph.nextElementSibling?.closest('.tr');
    const po = prev ? (S.get(prev.dataset.task) || {}).order || 0 : null, no = next ? (S.get(next.dataset.task) || {}).order || 0 : null;
    const order = po != null && no != null ? (po + no) / 2 : po != null ? po + 1000 : no != null ? no - 1000 : Date.now();
    ph.remove(); const t = S.get(dragId); if (t) { t.order = order; const lv = F.ls.get('lv:' + F.st.route, {}); if (lv.s !== 'manual') F.ls.set('lv:' + F.st.route, { ...lv, s: 'manual' }); S.put(t); }
    dragId = null;
  });
  root.addEventListener('dragend', () => { F.$$('.ph', root).forEach(x => x.remove()); dragId = null; });
}

/* ---------- BOARD ---------- */
V.board = (root, route, tasks) => {
  const lv = F.ls.get('lv:' + route, { bg: 'status' });
  const sc = F.scope(route);
  let cols;
  if (lv.bg === 'priority') cols = F.PRI.map(p => ({ id: p.v, name: p.l, color: p.c, f: t => (t.priority || 0) === p.v, set: { priority: p.v } }));
  else if (lv.bg === 'folder') cols = [{ id: '', name: 'No folder', color: 'var(--mute)', f: t => !t.folderId, set: { folderId: null } }, ...S.all('folder').sort((a, b) => a.order - b.order).map(f => ({ id: f.id, name: f.name, color: f.color, f: t => t.folderId === f.id, set: { folderId: f.id } }))];
  else cols = S.settings.statuses.map(s => ({ id: s.id, name: s.name, color: s.color, f: t => t.status === s.id, set: { status: s.id } }));
  const all = F.sortTasks(tasks.filter(t => lv.bg === 'status' || !S.isDone(t) || F.st.showDone), 'manual');
  root.innerHTML = `<div class="board">${cols.map((c, ci) => {
    const items = all.filter(c.f);
    return `<div class="col" data-col="${ci}"><div class="colh"><span class="sw" style="background:${esc(c.color)}"></span>${esc(c.name)}<span class="n">${items.length}</span><span class="sp"></span><button class="ib sm" data-cadd="${ci}" aria-label="Add to ${esc(c.name)}">${ic('plus')}</button></div>
      <div class="cards">${items.map(t => card(t)).join('')}</div>
      <button class="addrow" data-cadd="${ci}">${ic('plus')} Add</button></div>`;
  }).join('')}${lv.bg === 'status' ? `<button class="col" style="flex:0 0 200px;background:none;border:2px dashed var(--line);align-items:center;justify-content:center;color:var(--mute);min-height:120px" id="addcol">${ic('plus')} Add status</button>` : ''}</div>`;
  function card(t) {
    const p = F.priOf(t.priority), subs = t.subtasks || [], sd = subs.filter(s => s.done).length, f = S.get(t.folderId);
    const img = (t.attachments || []).find(F.isImg);
    return `<div class="card" draggable="true" data-card="${t.id}" data-task="${t.id}">${img ? `<div class="cv" style="background-image:url('${esc(F.attUrl(img))}')"></div>` : ''}
      <div class="row" style="align-items:flex-start;flex-wrap:nowrap"><button class="ck ${p.k}${S.isDone(t) ? ' on' : ''}" data-ck="${t.id}" aria-label="Complete">${ic('check')}</button><div class="tt" style="flex:1">${esc(t.title || 'Untitled')}</div></div>
      <div class="mt">${F.dueChip(t)}${p.v ? `<span class="chip" style="--c:${p.c}">${ic('flag')}${p.l}</span>` : ''}${f && lv.bg !== 'folder' ? `<span class="chip" style="--c:${esc(f.color)}">${esc(f.name)}</span>` : ''}${(t.tags || []).map(F.tagChip).join('')}${t.rec ? `<span class="chip out">${ic('repeat')}</span>` : ''}</div>
      ${subs.length ? `<div class="row small muted" style="gap:8px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${Math.round(sd / subs.length * 100)}%"></i></div>${sd}/${subs.length}</div>` : ''}</div>`;
  }
  let dragId = null;
  root.querySelectorAll('[data-card]').forEach(c => {
    c.ondragstart = e => { dragId = c.dataset.card; c.classList.add('dragging'); e.dataTransfer.setData('text/plain', 'task:' + dragId); e.dataTransfer.effectAllowed = 'move'; };
    c.ondragend = () => { c.classList.remove('dragging'); F.$$('.ph', root).forEach(x => x.remove()); F.$$('.col.over', root).forEach(x => x.classList.remove('over')); };
  });
  root.querySelectorAll('.col[data-col]').forEach(col => {
    const cards = col.querySelector('.cards');
    col.ondragover = e => {
      if (!dragId) return; e.preventDefault(); col.classList.add('over');
      F.$$('.ph', root).forEach(x => x.remove()); const ph = document.createElement('div'); ph.className = 'ph';
      const after = [...cards.querySelectorAll('.card:not(.dragging)')].find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      after ? after.before(ph) : cards.appendChild(ph);
    };
    col.ondragleave = e => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); };
    col.ondrop = e => {
      if (!dragId) return; e.preventDefault();
      const t = S.get(dragId), c = cols[+col.dataset.col], ph = F.$('.ph', col);
      const prev = ph && ph.previousElementSibling, next = ph && ph.nextElementSibling;
      const po = prev ? (S.get(prev.dataset.card) || {}).order : null, no = next ? (S.get(next.dataset.card) || {}).order : null;
      t.order = po != null && no != null ? (po + no) / 2 : po != null ? po + 1000 : no != null ? no - 1000 : Date.now();
      Object.assign(t, c.set);
      if (lv.bg === 'status') { if (c.id === S.doneId() && !t.completedAt) { t.completedAt = Date.now(); F.chime('done'); } if (c.id !== S.doneId()) delete t.completedAt; }
      S.put(t); dragId = null;
    };
  });
  root.querySelectorAll('[data-cadd]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const c = cols[+b.dataset.cadd], colEl = b.closest('.col'), cards = colEl.querySelector('.cards');
    const w = document.createElement('div'); w.innerHTML = `<input class="inp sm" placeholder="Task name" aria-label="New card">`; cards.appendChild(w);
    const inp = w.firstChild; inp.focus();
    inp.onkeydown = ev => { if (ev.key === 'Enter' && inp.value.trim()) { const p = F.parseQuick(inp.value.trim()); const t = S.create('task', { ...sc.def, ...p.fields, ...c.set, title: p.title, order: Date.now() }); inp.value = ''; w.insertAdjacentHTML('beforebegin', `<div class="card"><div class="tt">${esc(t.title)}</div></div>`); } if (ev.key === 'Escape') inp.blur(); };
    inp.onblur = () => setTimeout(() => { w.remove(); F.renderView(true); }, 150);
  });
  const ac = F.$('#addcol', root); if (ac) ac.onclick = () => F.go('prefs');
};

/* ---------- TABLE ---------- */
const BASECOLS = [['status', 'Status'], ['priority', 'Priority'], ['due', 'Due'], ['time', 'Time'], ['start', 'Start'], ['folder', 'Folder'], ['tags', 'Tags'], ['rec', 'Repeat'], ['est', 'Estimate (min)'], ['created', 'Created']];
V.table = (root, route, tasks) => {
  const st = F.ls.get('tb:' + route, { by: 'due', dir: 1 });
  const fields = S.settings.fields || [];
  const shown = S.settings.tableCols || ['status', 'priority', 'due', 'folder', 'tags', ...fields.map(f => 'cf:' + f.id)];
  const cols = [...BASECOLS, ...fields.map(f => ['cf:' + f.id, f.name])].filter(c => shown.includes(c[0]));
  const val = (t, k) => k === 'folder' ? (S.get(t.folderId) || {}).name || '' : k === 'tags' ? (t.tags || []).join(',') : k.startsWith('cf:') ? (t.props || {})[k.slice(3)] ?? '' : k === 'title' ? t.title : t[k] ?? '';
  let list = [...tasks].sort((a, b) => { const x = val(a, st.by), y = val(b, st.by); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x || '￿').localeCompare(String(y || '￿'))) * st.dir; });
  const opt = (v, l, c) => `<option value="${esc(v)}" ${String(c ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const cell = (t, k) => {
    const id = t.id;
    switch (k) {
      case 'status': return `<select class="ce" data-f="status" data-id="${id}">${S.settings.statuses.map(s => opt(s.id, s.name, t.status)).join('')}</select>`;
      case 'priority': return `<select class="ce" data-f="priority" data-id="${id}" style="color:${F.priOf(t.priority).c}">${F.PRI.map(p => opt(p.v, p.l, t.priority || 0)).join('')}</select>`;
      case 'due': case 'start': return `<input type="date" class="ce" data-f="${k}" data-id="${id}" value="${esc(t[k] || '')}">`;
      case 'time': return `<input type="time" class="ce" data-f="time" data-id="${id}" value="${esc(t.time || '')}">`;
      case 'folder': return `<select class="ce" data-f="folderId" data-id="${id}">${opt('', '—', t.folderId || '')}${S.all('folder').map(f => opt(f.id, f.name, t.folderId)).join('')}</select>`;
      case 'tags': return `<button class="ce" data-tags="${id}" style="text-align:left;display:flex;gap:4px;align-items:center">${(t.tags || []).map(F.tagChip).join('') || '<span class="muted">Add</span>'}</button>`;
      case 'rec': return `<span class="muted small" style="padding:0 6px">${esc(F.recLabel(t.rec) || '—')}</span>`;
      case 'est': return `<input type="number" min="0" class="ce num" data-f="est" data-id="${id}" value="${esc(t.est ?? '')}">`;
      case 'created': return `<span class="muted small" style="padding:0 6px">${esc(D.short(D.key(new Date(t.created))))}</span>`;
    }
    if (k.startsWith('cf:')) {
      const f = fields.find(x => x.id === k.slice(3)); const v = (t.props || {})[f.id];
      if (f.type === 'select') return `<select class="ce" data-cf="${f.id}" data-id="${id}">${opt('', '—', v ?? '')}${(f.options || []).map(o => opt(o, o, v)).join('')}</select>`;
      if (f.type === 'check') return `<button class="ck sq ${v ? 'on' : ''}" data-cfk="${f.id}" data-id="${id}" style="margin-left:8px">${ic('check')}</button>`;
      return `<input class="ce ${f.type === 'number' ? 'num' : ''}" type="${{ number: 'number', date: 'date', url: 'url' }[f.type] || 'text'}" data-cf="${f.id}" data-id="${id}" value="${esc(v ?? '')}">`;
    }
    return '';
  };
  const done = list.filter(S.isDone).length;
  const sums = cols.map(([k]) => { const f = k.startsWith('cf:') && fields.find(x => x.id === k.slice(3)); if (k === 'est' || (f && f.type === 'number')) { const s = list.reduce((n, t) => n + (+(k === 'est' ? t.est : (t.props || {})[f.id]) || 0), 0); return s ? `<td class="num">Σ ${s}</td>` : '<td></td>'; } return '<td></td>'; });
  root.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="muted small">${list.length} tasks · ${done} done</span><span class="sp"></span><button class="btn sm" id="tcols">${ic('sliders')} Columns</button><button class="btn sm" id="tfield">${ic('plus')} Custom field</button></div>
  <div class="tbw"><table class="tb"><thead><tr><th style="width:44px"></th><th data-sort="title">Task ${st.by === 'title' ? ic(st.dir > 0 ? 'chev-d' : 'chev-r') : ''}</th>${cols.map(([k, l]) => `<th data-sort="${k}">${esc(l)} ${st.by === k ? ic(st.dir > 0 ? 'chev-d' : 'chev-r') : ''}</th>`).join('')}<th></th></tr></thead>
  <tbody>${list.map(t => `<tr class="${S.isDone(t) ? 'done' : ''}"><td style="padding-left:10px"><button class="ck ${F.priOf(t.priority).k}${S.isDone(t) ? ' on' : ''}" data-ck="${t.id}">${ic('check')}</button></td><td class="tc"><input class="ce" data-f="title" data-id="${t.id}" value="${esc(t.title)}" style="font-weight:500;${S.isDone(t) ? 'text-decoration:line-through;color:var(--mute)' : ''}"></td>${cols.map(([k]) => `<td>${cell(t, k)}</td>`).join('')}<td><button class="ib sm" data-task="${t.id}" aria-label="Open">${ic('arrow-r')}</button></td></tr>`).join('')}
  <tr><td></td><td colspan="${cols.length + 2}"><input class="ce" id="tnew" placeholder="+ New task (press Enter)"></td></tr></tbody>
  <tfoot><tr><td></td><td>${list.length} rows</td>${sums.join('')}<td></td></tr></tfoot></table></div>`;
  root.querySelectorAll('[data-sort]').forEach(th => th.onclick = () => { const k = th.dataset.sort; F.ls.set('tb:' + route, { by: k, dir: st.by === k ? -st.dir : 1 }); F.renderView(); });
  root.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => {
    const t = S.get(inp.dataset.id); let v = inp.value; const f = inp.dataset.f;
    if (f === 'priority' || f === 'est') v = v === '' ? null : +v;
    if (f === 'folderId' && !v) v = null;
    if (f === 'status') { if (v === S.doneId()) t.completedAt = t.completedAt || Date.now(); else delete t.completedAt; }
    t[f] = v || (f === 'title' ? t.title : v); S.put(t);
  });
  root.querySelectorAll('[data-cf]').forEach(inp => inp.onchange = () => { const t = S.get(inp.dataset.id); t.props = t.props || {}; t.props[inp.dataset.cf] = inp.type === 'number' ? (inp.value === '' ? null : +inp.value) : inp.value; S.put(t); });
  root.querySelectorAll('[data-cfk]').forEach(b => b.onclick = () => { const t = S.get(b.dataset.id); t.props = t.props || {}; t.props[b.dataset.cfk] = !t.props[b.dataset.cfk]; S.put(t); });
  root.querySelectorAll('[data-tags]').forEach(b => b.onclick = e => { e.stopPropagation(); F.tagPicker(b, S.get(b.dataset.tags)); });
  const nw = F.$('#tnew', root); nw.onkeydown = e => { if (e.key === 'Enter' && nw.value.trim()) { const p = F.parseQuick(nw.value.trim()); const t = S.create('task', { ...F.scope(route).def, ...p.fields, title: p.title }); nw.value = ''; nw.closest('tr').insertAdjacentHTML('beforebegin', `<tr><td></td><td class="tc" style="padding:0 10px">${esc(t.title)}</td></tr>`); } };
  F.$('#tcols', root).onclick = e => F.menu(e.currentTarget, [{ head: 'Show columns' }, ...[...BASECOLS, ...fields.map(f => ['cf:' + f.id, f.name])].map(([k, l]) => ({ label: l, on: shown.includes(k), keep: 1, fn: () => { const s = new Set(shown); s.has(k) ? s.delete(k) : s.add(k); S.set({ tableCols: [...s] }); F.closePop(); } }))]);
  F.$('#tfield', root).onclick = () => F.editField();
};
F.editField = (fid) => {
  const fields = S.settings.fields || []; const f = fields.find(x => x.id === fid) || { id: F.uid('cf'), name: '', type: 'text', options: [] };
  const m = F.modal(`<h3>${ic('table')} ${fid ? 'Edit' : 'New'} custom field</h3>
  <div class="grid2"><label class="fld">Name<input class="inp" id="cfn" value="${esc(f.name)}" placeholder="e.g. Client, Effort, Link"></label>
  <label class="fld">Type<select class="inp" id="cft">${[['text', 'Text'], ['number', 'Number'], ['select', 'Select'], ['date', 'Date'], ['check', 'Checkbox'], ['url', 'Link']].map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <label class="fld" id="cfo">Options (comma separated)<input class="inp" id="cfopt" value="${esc((f.options || []).join(', '))}"></label>
  <div class="mf">${fid ? `<button class="btn dan" id="cfdel">Delete field</button><span class="sp"></span>` : ''}<button class="btn" data-x>Cancel</button><button class="btn pri" id="cfok">Save</button></div>`);
  const typ = m.querySelector('#cft'), o = m.querySelector('#cfo'); const sync = () => o.style.display = typ.value === 'select' ? '' : 'none'; typ.onchange = sync; sync();
  m.querySelector('[data-x]').onclick = F.closeLayer;
  m.querySelector('#cfok').onclick = () => { f.name = m.querySelector('#cfn').value.trim() || 'Field'; f.type = typ.value; f.options = m.querySelector('#cfopt').value.split(',').map(s => s.trim()).filter(Boolean); const list = fields.filter(x => x.id !== f.id); list.push(f); const tc = S.settings.tableCols; S.set({ fields: list, tableCols: tc && !tc.includes('cf:' + f.id) ? [...tc, 'cf:' + f.id] : tc }); F.closeLayer(); };
  const del = m.querySelector('#cfdel'); if (del) del.onclick = () => { S.set({ fields: fields.filter(x => x.id !== f.id) }); F.closeLayer(); };
};

/* ---------- CALENDAR ---------- */
F.calItems = (a, b, taskFilter) => {
  const map = {}; const push = (d, x) => (map[d] = map[d] || []).push(x);
  for (const e of S.all('event')) {
    const base = { k: 'e', it: e, t: e.allDay ? null : e.start, end: e.allDay ? null : e.end, color: F.evColor(e) };
    if (!e.rec) { if (e.date >= a && e.date <= b) push(e.date, base); continue; }
    for (let d = e.date > a ? e.date : a; d <= b; d = D.add(d, 1)) if (F.occurs(e.rec, e.date, d) && !(e.skip || []).includes(d)) push(d, { ...base, occ: d });
  }
  for (const t of S.all('task')) {
    if (taskFilter && !taskFilter(t)) continue;
    if (!t.due) continue;
    const end = t.time && t.dur ? D.hm(D.mins(t.time) + t.dur) : null;
    const base = { k: 't', it: t, t: t.time || null, end, color: F.tColor(t), done: S.isDone(t) };
    if (t.due >= a && t.due <= b) push(t.due, base);
    if (t.rec && !S.isDone(t)) for (let d = D.add(t.due, 1) > a ? D.add(t.due, 1) : a; d <= b; d = D.add(d, 1)) if (F.occurs(t.rec, t.recAnchor || t.due, d)) push(d, { ...base, ghost: true });
  }
  for (const k in map) map[k].sort((x, y) => (x.t ? 1 : 0) - (y.t ? 1 : 0) || (x.t || '').localeCompare(y.t || ''));
  return map;
};
const evAttr = x => x.k === 'e' ? `data-ev="${x.it.id}" draggable="true" data-dragev="${x.it.id}"` : `data-task="${x.it.id}" draggable="true" data-drag="${x.it.id}"`;
V.calendar = (root, route, tasks) => {
  const ids = new Set(tasks.map(t => t.id));
  const tf = route === 'cal' ? null : t => ids.has(t.id);
  const mode = F.st.calMode || F.ls.get('calMode', 'month');
  const cur = F.st.calDate || D.today();
  const ws = S.settings.weekStart ?? 1;
  const td = D.today();
  let title = '', body = '';
  const navLabel = { month: 'month', week: 'week', day: 'day', agenda: 'month' }[mode];
  if (mode === 'month') {
    const d0 = D.parse(cur); const first = D.key(new Date(d0.getFullYear(), d0.getMonth(), 1));
    const start = D.sow(first, ws), end = D.add(start, 41); const items = F.calItems(start, end, tf);
    title = `${D.MONL[d0.getMonth()]} ${d0.getFullYear()}`;
    const heads = [...Array(7)].map((_, i) => `<div class="dh">${D.DAY[(ws + i) % 7]}</div>`).join('');
    const days = [...Array(42)].map((_, i) => {
      const d = D.add(start, i), list = items[d] || [], out = D.parse(d).getMonth() !== d0.getMonth();
      const max = 3;
      return `<div class="mday ${out ? 'out' : ''} ${d === td ? 'today' : ''}" data-day="${d}"><span class="dn">${D.parse(d).getDate()}</span>${list.slice(0, max).map(x => `<div class="ev ${x.k === 't' ? 'task' : ''} ${x.done ? 'done' : ''}" style="--c:${esc(x.color)};${x.ghost ? 'opacity:.55' : ''}" ${evAttr(x)} title="${esc(x.it.title)}">${x.t ? `<b>${esc(D.time(x.t))}</b>` : ''}${x.k === 't' ? (x.done ? '✓ ' : '○ ') : ''}${esc(x.it.title || 'Untitled')}</div>`).join('')}${list.length > max ? `<div class="more">+${list.length - max} more</div>` : ''}</div>`;
    }).join('');
    body = `<div class="month">${heads}${days}</div>`;
  } else if (mode === 'week' || mode === 'day') {
    const n = mode === 'week' ? 7 : 1, start = mode === 'week' ? D.sow(cur, ws) : cur, end = D.add(start, n - 1);
    const items = F.calItems(start, end, tf);
    const sd = S.settings.startDay ?? 7, ed = S.settings.endDay ?? 22, H = 48;
    const a = D.parse(start), b = D.parse(end);
    title = mode === 'day' ? D.long(start) : (a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${D.MONL[a.getMonth()]}` : `${a.getDate()} ${D.MON[a.getMonth()]} – ${b.getDate()} ${D.MON[b.getMonth()]}`) + ` ${b.getFullYear()}`;
    const days = [...Array(n)].map((_, i) => D.add(start, i));
    const heads = `<div class="wh"></div>` + days.map(d => `<div class="wh ${d === td ? 'today' : ''}">${D.DAY[D.dow(d)]}<b>${D.parse(d).getDate()}</b></div>`).join('');
    const allday = `<div class="ad" style="border-left:0;font-size:10.5px;color:var(--mute);justify-content:center">All day</div>` + days.map(d => `<div class="ad" data-day="${d}">${(items[d] || []).filter(x => !x.t).map(x => `<div class="ev ${x.k === 't' ? 'task' : ''} ${x.done ? 'done' : ''}" style="--c:${esc(x.color)}" ${evAttr(x)}>${esc(x.it.title || 'Untitled')}</div>`).join('')}</div>`).join('');
    const hours = `<div class="hours">${[...Array(ed - sd)].map((_, i) => `<div class="hl">${esc(D.time(D.hm((sd + i) * 60)))}</div>`).join('')}</div>`;
    const cols = days.map(d => {
      const timed = (items[d] || []).filter(x => x.t);
      const lanes = []; timed.forEach(x => { const s = D.mins(x.t), e = x.end ? Math.max(D.mins(x.end), s + 20) : s + 30; x.s = s; x.e = e; let l = lanes.findIndex(end => end <= s); if (l < 0) { l = lanes.length; lanes.push(e); } else lanes[l] = e; x.l = l; });
      const L = Math.max(1, lanes.length);
      const blocks = timed.map(x => { const top = (x.s - sd * 60) / 60 * H, h = Math.max(22, (x.e - x.s) / 60 * H - 2); return `<div class="blk ${x.k === 't' ? 'task' : ''}" style="--c:${esc(x.color)};top:${top}px;height:${h}px;left:calc(${x.l / L * 100}% + 2px);width:calc(${100 / L}% - 4px);right:auto;${x.done ? 'opacity:.5' : ''}" ${evAttr(x)}><b>${esc(x.it.title || 'Untitled')}</b>${esc(D.time(x.t))}${x.end ? '–' + esc(D.time(x.end)) : ''}</div>`; }).join('');
      const now = d === td ? `<div class="now" style="top:${(D.nowMin() - sd * 60) / 60 * H}px"></div>` : '';
      return `<div class="dcol ${d === td ? 'today' : ''}" data-dcol="${d}" style="height:${(ed - sd) * H}px">${blocks}${now}</div>`;
    }).join('');
    body = `<div class="week" style="--n:${n};max-height:calc(100vh - 230px);overflow:auto" id="wk">${heads}${allday}${hours}${cols}</div>`;
  } else {
    const start = cur, end = D.add(start, 30); const items = F.calItems(start, end, tf);
    title = 'Agenda · from ' + D.short(start);
    const days = Object.keys(items).sort();
    body = days.length ? `<div class="agenda">${days.map(d => `<div class="aday ${d === td ? 'today' : ''}"><div><div class="ad1">${D.parse(d).getDate()}</div><div class="ad2">${esc(D.label(d))}</div></div><div>${items[d].map(x => `<div class="aitem" style="--c:${esc(x.color)}" ${x.k === 'e' ? `data-ev="${x.it.id}"` : `data-task="${x.it.id}"`}><span class="at">${x.t ? esc(D.time(x.t)) + (x.end ? '–' + esc(D.time(x.end)) : '') : 'All day'}</span><span class="ab"><span class="bar"></span>${x.k === 't' ? `<button class="ck ${F.priOf(x.it.priority).k} ${x.done ? 'on' : ''}" data-ck="${x.it.id}">${ic('check')}</button>` : ''}<span style="${x.done ? 'text-decoration:line-through;color:var(--mute)' : ''}">${esc(x.it.title || 'Untitled')}${x.it.location ? `<br><small class="muted">${esc(x.it.location)}</small>` : ''}</span></span></div>`).join('')}</div></div>`).join('')}</div>` : F.emptyArt('A clear month ahead', 'Nothing scheduled in the next 30 days.');
  }
  root.innerHTML = `<div class="calh"><h2>${esc(title)}</h2><button class="ib" id="cprev" aria-label="Previous ${navLabel}">${ic('chev-l')}</button><button class="btn sm" id="ctoday">Today</button><button class="ib" id="cnext" aria-label="Next ${navLabel}">${ic('chev-r')}</button><span class="sp"></span>
    <div class="seg">${[['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['agenda', 'Agenda']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-cm="${k}">${l}</button>`).join('')}</div>
    ${F.GCal ? F.GCal.badge() : ''}<button class="btn sm pri" id="cnew">${ic('plus')} Event</button></div>${body}`;
  F.GCal && F.GCal.bindBadge(root);
  const step = dir => { F.st.calDate = mode === 'month' || mode === 'agenda' ? D.addM(cur, dir) : D.add(cur, dir * (mode === 'week' ? 7 : 1)); F.renderView(); };
  F.$('#cprev', root).onclick = () => step(-1); F.$('#cnext', root).onclick = () => step(1);
  F.$('#ctoday', root).onclick = () => { F.st.calDate = D.today(); F.renderView(); };
  root.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { F.st.calMode = b.dataset.cm; F.ls.set('calMode', b.dataset.cm); F.renderView(); });
  F.$('#cnew', root).onclick = () => F.editEvent(null, { date: mode === 'month' ? td : cur });
  root.querySelectorAll('.mday').forEach(c => c.onclick = e => { if (e.target.closest('.ev')) return; if (e.target.closest('.more') || e.target.closest('.dn')) { F.st.calDate = c.dataset.day; F.st.calMode = 'day'; F.renderView(); return; } F.quickAdd({ due: c.dataset.day }); });
  root.querySelectorAll('.dcol').forEach(c => c.onclick = e => { if (e.target.closest('.blk')) return; const r = c.getBoundingClientRect(); const m = Math.round(((e.clientY - r.top) / 48 * 60 + (S.settings.startDay ?? 7) * 60) / 30) * 30; F.editEvent(null, { date: c.dataset.dcol, start: D.hm(m), end: D.hm(Math.min(m + 60, 1439)) }); });
  /* drag to reschedule */
  let drag = null;
  root.addEventListener('dragstart', e => { const t = e.target.closest('[data-drag],[data-dragev]'); if (!t) return; drag = t.dataset.drag ? { k: 't', id: t.dataset.drag } : { k: 'e', id: t.dataset.dragev }; const r = t.getBoundingClientRect(); drag.dy = e.clientY - r.top; e.dataTransfer.setData('text/plain', drag.k + ':' + drag.id); });
  root.addEventListener('dragover', e => { if (!drag) return; const c = e.target.closest('[data-day],[data-dcol]'); if (c) { e.preventDefault(); F.$$('.over', root).forEach(x => x.classList.remove('over')); c.classList.add('over'); } });
  root.addEventListener('drop', e => {
    if (!drag) return; const c = e.target.closest('[data-day],[data-dcol]'); if (!c) return; e.preventDefault();
    const it = S.get(drag.id); if (!it) return;
    if (c.dataset.dcol) {
      const r = c.getBoundingClientRect(); const m = Math.max(0, Math.round(((e.clientY - drag.dy - r.top) / 48 * 60 + (S.settings.startDay ?? 7) * 60) / 15) * 15);
      if (drag.k === 'e') { const dur = it.allDay ? 60 : Math.max(15, D.mins(it.end) - D.mins(it.start)); it.date = c.dataset.dcol; it.start = D.hm(m); it.end = D.hm(Math.min(1439, m + dur)); it.allDay = false; }
      else { it.due = c.dataset.dcol; it.time = D.hm(m); }
    } else { if (drag.k === 'e') it.date = c.dataset.day; else { it.due = c.dataset.day; if (c.classList.contains('ad')) it.time = null; } }
    S.put(it); drag = null;
  });
  root.addEventListener('dragend', () => { drag = null; F.$$('.over', root).forEach(x => x.classList.remove('over')); });
  const wk = F.$('#wk', root); if (wk) { const sd = S.settings.startDay ?? 7; const target = Math.max(0, (Math.max(D.nowMin(), (sd + 1) * 60) / 60 - sd - 1.5) * 48); wk.scrollTop = target; }
};

/* ---------- TIMELINE ---------- */
V.timeline = (root, route, tasks) => {
  const zoom = F.ls.get('tlz', 30);
  const td = D.today();
  const dated = tasks.filter(t => t.due);
  const hidden = tasks.length - dated.length;
  if (!dated.length) { root.innerHTML = F.emptyArt('Nothing to plot yet', 'Give tasks a due date (and a start date for bars) to see them on the timeline.'); return; }
  let a = D.add(td, -7), b = D.add(td, 35);
  for (const t of dated) { const s = t.start || t.due; if (s < a) a = s; if (t.due > b) b = t.due; }
  a = D.sow(D.add(a, -2), 1); if (D.diff(a, b) > 180) b = D.add(a, 180);
  const n = D.diff(a, b) + 1, W = zoom;
  const groups = {};
  for (const t of F.sortTasks(dated, 'due')) (groups[t.folderId || ''] = groups[t.folderId || ''] || []).push(t);
  const order = Object.keys(groups).sort((x, y) => ((S.get(x) || {}).order || 9e15) - ((S.get(y) || {}).order || 9e15));
  const scale = [...Array(n)].map((_, i) => { const d = D.add(a, i), dd = D.parse(d); const lab = W >= 26 ? dd.getDate() : (dd.getDay() === 1 ? dd.getDate() + ' ' + D.MON[dd.getMonth()] : ''); return `<div style="width:${W}px" class="${d === td ? 'td' : dd.getDay() === 1 ? 'wk' : ''}">${W >= 26 && dd.getDate() === 1 ? D.MON[dd.getMonth()] : lab}</div>`; }).join('');
  const todayX = D.diff(a, td) * W + W / 2;
  let rows = '';
  for (const g of order) {
    const f = S.get(g);
    rows += `<div class="gl gp">${f ? `<span class="sw" style="width:10px;height:10px;border-radius:3px;background:${esc(f.color)}"></span>${esc(f.name)}` : 'No folder'}</div><div class="gt gp" style="width:${n * W}px"></div>`;
    for (const t of groups[g]) {
      const s = t.start && t.start <= t.due ? t.start : t.due; const x = D.diff(a, s) * W + 2, w = (D.diff(s, t.due) + 1) * W - 4; const pt = !t.start;
      rows += `<div class="gl" data-task="${t.id}" style="cursor:pointer"><button class="ck ${F.priOf(t.priority).k}${S.isDone(t) ? ' on' : ''}" data-ck="${t.id}" style="width:16px;height:16px">${ic('check')}</button>${esc(t.title || 'Untitled')}</div>
      <div class="gt" style="width:${n * W}px"><div class="gbar ${S.isDone(t) ? 'done' : ''} ${pt ? 'pt' : ''}" data-bar="${t.id}" style="left:${pt ? x + W / 2 - 9 : x}px;width:${w}px;--c:${esc(F.tColor(t))}" title="${esc(t.title)}">${pt ? '' : esc(t.title)}</div></div>`;
    }
  }
  root.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="muted small">Drag bars to reschedule. Tasks with a start date show as bars, others as milestones.${hidden ? ` ${hidden} undated task${hidden > 1 ? 's' : ''} hidden.` : ''}</span><span class="sp"></span><div class="seg">${[[14, 'Quarter'], [30, 'Month'], [52, 'Week']].map(([z, l]) => `<button class="${zoom === z ? 'on' : ''}" data-z="${z}">${l}</button>`).join('')}</div></div>
  <div class="gantt" id="gantt"><div class="gg"><div class="gl" style="position:sticky;top:0;z-index:4;font-weight:600;color:var(--mute);font-size:12px">Task</div><div class="gscale">${scale}</div>${rows}</div></div>`;
  F.$$('.gt', root).forEach((r, i) => { if (i === 0) return; });
  const g = F.$('.gg', root); const tl = document.createElement('div'); tl.className = 'gtoday'; tl.style.left = (220 + todayX) + 'px'; if (innerWidth <= 700) tl.style.left = (130 + todayX) + 'px'; g.style.position = 'relative'; g.appendChild(tl);
  root.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { F.ls.set('tlz', +b.dataset.z); F.renderView(); });
  const gw = F.$('#gantt', root); gw.scrollLeft = Math.max(0, todayX - 200);
  root.querySelectorAll('[data-bar]').forEach(bar => {
    bar.onpointerdown = e => {
      e.preventDefault(); const x0 = e.clientX, l0 = parseFloat(bar.style.left); let moved = 0;
      bar.setPointerCapture(e.pointerId);
      bar.onpointermove = ev => { moved = Math.round((ev.clientX - x0) / W); bar.style.left = (l0 + moved * W) + 'px'; };
      bar.onpointerup = () => { bar.onpointermove = null; const t = S.get(bar.dataset.bar); if (moved) { t.due = D.add(t.due, moved); if (t.start) t.start = D.add(t.start, moved); S.put(t); } else F.openTask(t.id); };
    };
  });
};

/* ---------- GALLERY ---------- */
F.COVERS = ['linear-gradient(135deg,#ffd3a5,#fd6585)', 'linear-gradient(135deg,#a1c4fd,#c2e9fb)', 'linear-gradient(135deg,#d4fc79,#96e6a1)', 'linear-gradient(135deg,#f6d365,#fda085)', 'linear-gradient(135deg,#cfd9df,#e2ebf0)', 'linear-gradient(135deg,#a18cd1,#fbc2eb)', 'linear-gradient(120deg,#89f7fe,#66a6ff)', 'linear-gradient(135deg,#fdfcfb,#e2d1c3)', 'radial-gradient(circle at 20% 30%,#ffb199 0,transparent 45%),radial-gradient(circle at 80% 60%,#7f7fd5 0,transparent 50%),#91eae4', 'radial-gradient(circle at 30% 70%,#f093fb 0,transparent 50%),radial-gradient(circle at 75% 25%,#f5576c 0,transparent 45%),#ffd86f', 'linear-gradient(160deg,#0f2027,#2c5364)', 'linear-gradient(135deg,#232526,#414345)', 'repeating-linear-gradient(45deg,var(--acc) 0 14px,var(--a2) 14px 28px)', 'linear-gradient(90deg,var(--acc),var(--a2))'];
F.coverCss = c => !c ? '' : c.att ? `background-image:url('${esc(F.attUrl(c.att))}')` : `background:${F.COVERS[c.g % F.COVERS.length]}`;
V.gallery = (root, route, tasks) => {
  const sc = F.scope(route);
  const notes = S.all('note').filter(n => sc.nf ? sc.nf(n) : route === 'notes').sort((a, b) => b.updated - a.updated);
  const ncard = n => `<div class="gcard" data-note="${n.id}"><div class="cv" style="${F.coverCss(n.cover) || ''}">${ic(n.icon || 'note')}</div><div class="gb"><h4>${esc(n.title || 'Untitled')}</h4><p>${esc(F.excerpt(n) || 'Empty note')}</p><div class="row small muted">${(n.tags || []).map(F.tagChip).join('')}<span class="sp"></span>${esc(D.rel(n.updated))}</div></div></div>`;
  const tcard = t => { const st = S.status(t.status); return `<div class="gcard" data-task="${t.id}"><div class="gb"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><button class="ck ${F.priOf(t.priority).k}${S.isDone(t) ? ' on' : ''}" data-ck="${t.id}">${ic('check')}</button><h4 style="flex:1">${esc(t.title || 'Untitled')}</h4></div><p>${esc(t.desc || '')}</p><div class="row">${F.dueChip(t)}<span class="chip" style="--c:${esc(st.color)}">${esc(st.name)}</span>${(t.tags || []).map(F.tagChip).join('')}</div></div></div>`; };
  root.innerHTML = (notes.length ? `<div class="gh" style="margin-bottom:12px"><h3>Notes</h3><span class="n">${notes.length}</span></div><div class="gal" style="margin-bottom:28px">${notes.map(ncard).join('')}</div>` : '') +
    (tasks.length ? `<div class="gh" style="margin-bottom:12px"><h3>Tasks</h3><span class="n">${tasks.length}</span></div><div class="gal">${F.sortTasks(tasks, 'due').map(tcard).join('')}</div>` : '') || F.emptyArt('Nothing here yet', 'Notes and tasks you add here show up as cards.');
};

/* ---------- task drawer ---------- */
F.openTask = id => { F.st.sel = id; F.renderDrawer(); F.$$('.tr.sel').forEach(x => x.classList.remove('sel')); F.$$(`.tr[data-task="${id}"]`).forEach(x => x.classList.add('sel')); };
F.closeDrawer = () => { F.st.sel = null; F.renderDrawer(); F.$$('.tr.sel').forEach(x => x.classList.remove('sel')); };
F.renderDrawer = () => {
  const dr = F.$('#drawer'); const t = F.st.sel && S.get(F.st.sel);
  if (!t || t.deletedAt) { dr.classList.remove('open'); dr.innerHTML = ''; return; }
  if (dr.contains(document.activeElement) && dr.dataset.id === t.id && document.activeElement.matches('input,textarea')) return;
  dr.dataset.id = t.id; dr.classList.add('open');
  const p = F.priOf(t.priority), done = S.isDone(t);
  const opt = (v, l, c) => `<option value="${esc(v)}" ${String(c ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const fields = S.settings.fields || [];
  const recSel = t.rec ? (t.rec.f === 'weekly' && t.rec.n === 2 ? 'biweekly' : t.rec.f) : '';
  dr.innerHTML = `<div class="dr"><div class="drh"><span class="chip" style="--c:${esc(S.status(t.status).color)}">${esc(S.status(t.status).name)}</span><span class="sp"></span>
    <button class="ib sm" id="dfocus" title="Focus on this task">${ic('timer')}</button><button class="ib sm" id="dmore" aria-label="More">${ic('more')}</button><button class="ib sm" id="dclose" aria-label="Close">${ic('x')}</button></div>
  <div class="drb">
    <div class="dtitle"><button class="ck ${p.k}${done ? ' on' : ''}" data-ck="${t.id}" style="margin-top:6px">${ic('check')}</button><textarea id="dt" rows="1" aria-label="Task title">${esc(t.title)}</textarea></div>
    <div class="props">
      <label>${ic('dot')} Status</label><select class="inp" id="dst">${S.settings.statuses.map(s => opt(s.id, s.name, t.status)).join('')}</select>
      <label>${ic('flag')} Priority</label><div class="seg" id="dpri">${F.PRI.map(x => `<button class="${(t.priority || 0) === x.v ? 'on' : ''}" data-v="${x.v}"><span class="pdia" style="background:${x.c}"></span>${x.l}</button>`).join('')}</div>
      <label>${ic('cal')} Due</label><div class="row" style="flex-wrap:nowrap"><input type="date" class="inp" id="ddue" value="${esc(t.due || '')}"><input type="time" class="inp" id="dtime" value="${esc(t.time || '')}" style="max-width:130px"></div>
      <label>${ic('timeline')} Start</label><input type="date" class="inp" id="dstart" value="${esc(t.start || '')}">
      <label>${ic('clock')} Duration</label><select class="inp" id="ddur">${opt('', 'None', t.dur || '')}${[15, 30, 45, 60, 90, 120, 180, 240].map(m => opt(m, m < 60 ? m + ' min' : m / 60 + ' h', t.dur)).join('')}</select>
      <label>${ic('repeat')} Repeat</label><select class="inp" id="drec">${[['', 'Never'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']].map(([v, l]) => opt(v, l, recSel)).join('')}</select>
      <label>${ic('bell')} Remind</label><select class="inp" id="drem">${[['', 'No reminder'], [0, 'At time due'], [5, '5 min before'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']].map(([v, l]) => opt(v, l, t.remind ?? '')).join('')}</select>
      <label>${ic('folder')} Folder</label><select class="inp" id="dfold">${opt('', 'Inbox (no folder)', t.folderId || '')}${F.folderOptions(t.folderId)}</select>
      <label>${ic('tag')} Tags</label><div class="tagin" id="dtags">${(t.tags || []).map(n => `<span class="chip" style="--c:${esc(tagColor(n))}">#${esc(n)}<button data-rmtag="${esc(n)}" aria-label="Remove tag">${ic('x')}</button></span>`).join('')}<input id="dtagin" placeholder="Add tag" list="taglist"><datalist id="taglist">${S.settings.tags.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist></div>
      <label>${ic('note')} Note</label><select class="inp" id="dnote">${opt('', 'No linked note', t.noteId || '')}${S.all('note').sort((a, b) => (a.title || '').localeCompare(b.title || '')).map(n => opt(n.id, n.title || 'Untitled', t.noteId)).join('')}</select>
      ${fields.map(f => { const v = (t.props || {})[f.id]; return `<label>${ic('sliders')} ${esc(f.name)}</label>` + (f.type === 'select' ? `<select class="inp" data-cf="${f.id}">${opt('', '—', v ?? '')}${(f.options || []).map(o => opt(o, o, v)).join('')}</select>` : f.type === 'check' ? `<button class="ck sq ${v ? 'on' : ''}" data-cfk="${f.id}">${ic('check')}</button>` : `<input class="inp" data-cf="${f.id}" type="${{ number: 'number', date: 'date', url: 'url' }[f.type] || 'text'}" value="${esc(v ?? '')}">`); }).join('')}
    </div>
    <div class="dsec"><h4>${ic('tasks')} Subtasks ${(t.subtasks || []).length ? `· ${(t.subtasks || []).filter(s => s.done).length}/${t.subtasks.length}` : ''}</h4><div class="subs">${(t.subtasks || []).map((s, i) => `<div class="sub ${s.done ? 'dn' : ''}"><button class="ck sq ${s.done ? 'on' : ''}" data-sck="${i}" style="width:18px;height:18px">${ic('check')}</button><input value="${esc(s.text)}" data-stx="${i}" aria-label="Subtask"><button class="ib sm" data-srm="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}
      <div class="sub"><span style="width:18px;display:grid;place-items:center;color:var(--mute)">${ic('plus')}</span><input id="dsub" placeholder="Add a subtask"></div></div></div>
    <div class="dsec"><h4>${ic('pencil')} Notes</h4><textarea class="inp" id="ddesc" rows="5" placeholder="Details, links, context…">${esc(t.desc || '')}</textarea></div>
    <div class="dsec"><h4>${ic('clip')} Attachments</h4><div class="atts">${(t.attachments || []).map((a, i) => `<div class="att">${F.isImg(a) ? `<img src="${esc(F.attUrl(a))}" alt="">` : `<span class="fi">${ic('clip')}</span>`}<b>${esc(a.name)}</b><button class="ib sm" data-aopen="${i}" aria-label="Open">${ic('download')}</button><button class="ib sm" data-arm="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}<div class="dropz" id="dz">${ic('upload')} Drop files or click to attach</div></div></div>
    <p class="small muted">Created ${esc(D.rel(t.created))}${t.completedAt ? ' · completed ' + esc(D.rel(t.completedAt)) : ''}${(t.history || []).length ? ` · done ${t.history.length}× before` : ''}</p>
  </div></div>`;
  const q = s => F.$(s, dr);
  const ta = q('#dt'); const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }; fit();
  ta.oninput = F.debounce(() => { t.title = ta.value.replace(/\n/g, ' '); S.put(t); }, 400); ta.addEventListener('input', fit);
  ta.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ta.blur(); } };
  q('#dclose').onclick = F.closeDrawer;
  q('#dfocus').onclick = () => { F.focusTask = t.id; F.go('focus'); };
  q('#dmore').onclick = e => F.menu(e.currentTarget, [
    { label: 'Duplicate', icon: 'copy', fn: () => { const c = F.clone(t); delete c.id; delete c.completedAt; c.title += ' (copy)'; const n = S.create('task', c); F.openTask(n.id); } },
    { label: 'Convert to note', icon: 'note', fn: () => { const n = S.create('note', { title: t.title, folderId: t.folderId, tags: t.tags, blocks: [{ id: F.uid('b'), t: 'p', h: esc(t.desc || '') }, ...(t.subtasks || []).map(s => ({ id: F.uid('b'), t: 'todo', h: esc(s.text), ck: s.done }))] }); S.remove(t.id); F.closeDrawer(); F.openNote(n.id); } },
    { label: 'Add to calendar as event', icon: 'cal', fn: () => F.editEvent(null, { title: t.title, date: t.due || D.today(), start: t.time || '09:00', end: t.time ? D.hm(D.mins(t.time) + (t.dur || 60)) : '10:00', folderId: t.folderId }) },
    { sep: 1 }, { label: 'Delete task', icon: 'trash', danger: 1, fn: () => { S.remove(t.id); F.closeDrawer(); F.toast('Task moved to trash', 'trash', [{ label: 'Undo', fn: () => S.restore(t.id) }]); } }]);
  q('#dst').onchange = e => { t.status = e.target.value; if (t.status === S.doneId()) t.completedAt = t.completedAt || Date.now(); else delete t.completedAt; S.put(t); };
  q('#dpri').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { t.priority = +b.dataset.v; S.put(t); } };
  q('#ddue').onchange = e => { t.due = e.target.value || null; if (t.rec) t.recAnchor = t.due; S.put(t); };
  q('#dtime').onchange = e => { t.time = e.target.value || null; S.put(t); };
  q('#dstart').onchange = e => { t.start = e.target.value || null; S.put(t); };
  q('#ddur').onchange = e => { t.dur = e.target.value ? +e.target.value : null; S.put(t); };
  q('#drec').onchange = e => { const v = e.target.value; t.rec = !v ? null : v === 'biweekly' ? { f: 'weekly', n: 2 } : { f: v, n: 1 }; if (t.rec && !t.due) t.due = D.today(); t.recAnchor = t.due; S.put(t); };
  q('#drem').onchange = e => { t.remind = e.target.value === '' ? null : +e.target.value; S.put(t); if (t.remind != null && !t.time) F.toast('Add a time so the reminder knows when to ring', 'bell'); };
  q('#dfold').onchange = e => { t.folderId = e.target.value || null; S.put(t); };
  q('#dnote').onchange = e => { t.noteId = e.target.value || null; S.put(t); };
  const tin = q('#dtagin'); tin.onkeydown = e => { if ((e.key === 'Enter' || e.key === ',') && tin.value.trim()) { e.preventDefault(); const n = S.ensureTag(tin.value); t.tags = [...new Set([...(t.tags || []), n])]; S.put(t); tin.value = ''; setTimeout(() => F.$('#dtagin')?.focus(), 30); } };
  q('#dtags').onclick = e => { const b = e.target.closest('[data-rmtag]'); if (b) { t.tags = t.tags.filter(x => x !== b.dataset.rmtag); S.put(t); } };
  dr.querySelectorAll('[data-cf]').forEach(inp => inp.onchange = () => { t.props = t.props || {}; t.props[inp.dataset.cf] = inp.type === 'number' ? +inp.value : inp.value; S.put(t); });
  dr.querySelectorAll('[data-cfk]').forEach(b => b.onclick = () => { t.props = t.props || {}; t.props[b.dataset.cfk] = !t.props[b.dataset.cfk]; S.put(t); });
  const ds = q('#dsub'); ds.onkeydown = e => { if (e.key === 'Enter' && ds.value.trim()) { t.subtasks = [...(t.subtasks || []), { id: F.uid('s'), text: ds.value.trim(), done: false }]; S.put(t); F.renderDrawerForce(); setTimeout(() => F.$('#dsub')?.focus(), 20); } };
  dr.querySelectorAll('[data-sck]').forEach(b => b.onclick = () => { const s = t.subtasks[+b.dataset.sck]; s.done = !s.done; S.put(t); });
  dr.querySelectorAll('[data-stx]').forEach(inp => inp.onchange = () => { t.subtasks[+inp.dataset.stx].text = inp.value; S.put(t); });
  dr.querySelectorAll('[data-srm]').forEach(b => b.onclick = () => { t.subtasks.splice(+b.dataset.srm, 1); S.put(t); });
  q('#ddesc').oninput = F.debounce(e => { t.desc = q('#ddesc').value; S.put(t); }, 500);
  const dz = q('#dz');
  const addFiles = async files => { for (const f of files) { try { F.toast('Uploading ' + f.name + '…', 'upload'); const a = await F.upload(f); t.attachments = [...(t.attachments || []), a]; S.put(t); F.renderDrawerForce(); } catch (er) { F.toast(er.message); } } };
  dz.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = () => addFiles([...i.files]); i.click(); };
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('on'); }; dz.ondragleave = () => dz.classList.remove('on');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('on'); addFiles([...e.dataTransfer.files]); };
  dr.querySelectorAll('[data-aopen]').forEach(b => b.onclick = () => F.openAtt(t.attachments[+b.dataset.aopen]));
  dr.querySelectorAll('[data-arm]').forEach(b => b.onclick = () => { t.attachments.splice(+b.dataset.arm, 1); S.put(t); F.renderDrawerForce(); });
};
F.renderDrawerForce = () => { const a = document.activeElement; a && a.blur && F.$('#drawer').contains(a) && a.blur(); F.renderDrawer(); };
F.openAtt = a => { if (!a) return; if (a.bid) { const b = S.get(a.bid); if (b) F.saveFile(a.name, F.dataUrlToBlob(b.data)); } else { const l = document.createElement('a'); l.href = F.attUrl(a); l.target = '_blank'; l.rel = 'noopener'; document.body.appendChild(l); l.click(); l.remove(); } };
F.folderOptions = (cur, exclude) => {
  const out = []; const walk = (pid, depth) => S.all('folder').filter(f => (f.parentId || null) === pid && f.id !== exclude).sort((a, b) => a.order - b.order).forEach(f => { out.push(`<option value="${f.id}" ${cur === f.id ? 'selected' : ''}>${' '.repeat(depth)}${esc(f.name)}</option>`); walk(f.id, depth + 1); });
  walk(null, 0); return out.join('');
};
F.tagPicker = (anchor, item) => {
  const items = [{ head: 'Tags' }, ...S.settings.tags.map(tg => ({ label: '#' + tg.name, swatch: tg.color, on: (item.tags || []).includes(tg.name), keep: 1, fn: () => { const s = new Set(item.tags || []); s.has(tg.name) ? s.delete(tg.name) : s.add(tg.name); item.tags = [...s]; S.put(item); F.closePop(); } })), { sep: 1 },
    { html: `<div style="padding:6px"><input class="inp sm" id="newtag" placeholder="New tag, press Enter"></div>` }];
  const p = F.menu(anchor, items); const ni = p.querySelector('#newtag');
  ni.onkeydown = e => { if (e.key === 'Enter' && ni.value.trim()) { const n = S.ensureTag(ni.value); item.tags = [...new Set([...(item.tags || []), n])]; S.put(item); F.closePop(); } };
};

/* ---------- event editor ---------- */
F.editEvent = (id, def = {}) => {
  const e = id ? S.get(id) : { title: '', date: D.today(), start: '09:00', end: '10:00', allDay: false, color: null, folderId: null, rec: null, remind: null, notes: '', location: '', ...def };
  const opt = (v, l, c) => `<option value="${esc(v)}" ${String(c ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const m = F.modal(`<h3>${ic('cal')} ${id ? 'Edit event' : 'New event'}</h3>
    <input class="inp" id="et" placeholder="Event title" value="${esc(e.title)}" style="font-size:18px;height:46px" autofocus>
    <div class="grid3"><label class="fld">Date<input type="date" class="inp" id="ed" value="${esc(e.date)}"></label><label class="fld">Starts<input type="time" class="inp" id="es" value="${esc(e.start || '')}"></label><label class="fld">Ends<input type="time" class="inp" id="ee" value="${esc(e.end || '')}"></label></div>
    <div class="row"><button class="btn sm ${e.allDay ? 'pri' : ''}" id="ead">${ic('sun')} All day</button><span class="sp"></span><div class="sw-row" id="ecol">${[null, ...F.COLORS].map(c => `<button class="swc ${(e.color || null) === c ? 'on' : ''}" data-c="${c || ''}" style="background:${c || 'linear-gradient(135deg,var(--a2),var(--acc))'}" aria-label="${c ? 'Colour' : 'Default colour'}"></button>`).join('')}</div></div>
    <div class="grid3"><label class="fld">Repeat<select class="inp" id="er">${[['', 'Never'], ['daily', 'Daily'], ['weekdays', 'Weekdays'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']].map(([v, l]) => opt(v, l, e.rec ? e.rec.f : '')).join('')}</select></label>
    <label class="fld">Reminder<select class="inp" id="erm">${[['', 'None'], [0, 'At start'], [10, '10 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']].map(([v, l]) => opt(v, l, e.remind ?? '')).join('')}</select></label>
    <label class="fld">Folder<select class="inp" id="ef">${opt('', 'None', e.folderId || '')}${F.folderOptions(e.folderId)}</select></label></div>
    ${F.GCal && F.GCal.cfg().on ? `<div class="grid2">${F.GCal.pickerHtml(e.gcal)}<label class="fld">Location<input class="inp" id="el" value="${esc(e.location || '')}" placeholder="Room, address or call link"></label></div>` : `<label class="fld">Location<input class="inp" id="el" value="${esc(e.location || '')}" placeholder="Room, address or call link"></label>`}
    <label class="fld">Notes<textarea class="inp" id="en" rows="3">${esc(e.notes || '')}</textarea></label>
    ${e.gid ? `<p class="small muted" style="margin:0">${ic('repeat')} Synced with ${esc(F.GCal ? F.GCal.calName(e.gcal) : 'Google Calendar')}${F.GCal && F.GCal.isRo(e.gcal) ? '. This calendar is read-only, so changes stay in Atrium' : '. Changes here are sent there too'}.</p>` : ''}
    <div class="mf">${id ? `<button class="btn dan" id="edel">${ic('trash')} Delete</button><span class="sp"></span>` : ''}<button class="btn" data-x>Cancel</button><button class="btn pri" id="eok">${id ? 'Save' : 'Add event'}</button></div>`);
  let allDay = !!e.allDay, color = e.color || null;
  m.querySelector('#ead').onclick = ev => { allDay = !allDay; ev.currentTarget.classList.toggle('pri', allDay); };
  m.querySelector('#ecol').onclick = ev => { const b = ev.target.closest('[data-c]'); if (!b) return; color = b.dataset.c || null; m.querySelectorAll('.swc').forEach(x => x.classList.toggle('on', x === b)); };
  m.querySelector('[data-x]').onclick = F.closeLayer;
  const save = () => {
    const v = s => m.querySelector(s).value;
    const data = { title: v('#et').trim() || 'Untitled event', date: v('#ed') || D.today(), start: v('#es') || '09:00', end: v('#ee') || v('#es') || '10:00', allDay, color, folderId: v('#ef') || null, rec: v('#er') ? { f: v('#er'), n: 1 } : null, remind: v('#erm') === '' ? null : +v('#erm'), location: v('#el'), notes: v('#en') };
    if (D.mins(data.end) < D.mins(data.start)) data.end = data.start;
    const gc = m.querySelector('#egcal');
    if (gc && !gc.disabled) { const nv = gc.value, old = e.gcal || (e.gid && F.GCal ? F.GCal.cfg().def : undefined); if (!id) data.gcal = nv; else if (nv !== (old || F.GCal.cfg().def)) { data.gcal = nv; if (e.gid) data.gmove = e.gmove || old; } }
    if (id) S.patch(id, data); else S.create('event', data);
    F.closeLayer();
  };
  m.querySelector('#eok').onclick = save;
  m.querySelector('#et').onkeydown = ev => ev.key === 'Enter' && save();
  const del = m.querySelector('#edel'); if (del) del.onclick = () => { S.remove(id); F.closeLayer(); F.toast('Event deleted', 'trash', [{ label: 'Undo', fn: () => S.restore(id) }]); };
};

/* ---------- folder editor ---------- */
F.editFolder = (id, def = {}) => {
  const f = id ? S.get(id) : { name: '', color: F.COLORS[(S.all('folder').length * 3) % F.COLORS.length], icon: 'folder', parentId: null, desc: '', due: null, ...def };
  const m = F.modal(`<h3>${ic('folder')} ${id ? 'Edit folder' : 'New folder'}</h3>
    <label class="fld">Name<input class="inp" id="fn" value="${esc(f.name)}" placeholder="Project, area or category" autofocus></label>
    <div class="grid2"><label class="fld">Inside<select class="inp" id="fp"><option value="">Top level</option>${F.folderOptions(f.parentId, id)}</select></label><label class="fld">Project deadline (optional)<input type="date" class="inp" id="fdue" value="${esc(f.due || '')}"></label></div>
    <label class="fld">Description<input class="inp" id="fdesc" value="${esc(f.desc || '')}" placeholder="What is this folder for?"></label>
    <div class="fld">Colour<div class="sw-row" id="fc">${F.COLORS.map(c => `<button class="swc ${f.color === c ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour"></button>`).join('')}</div></div>
    <div class="fld">Icon<div class="sw-row" id="fi">${F.ICONS.map(n => `<button class="ib sm ${f.icon === n ? 'on' : ''}" data-i="${n}" aria-label="${n}">${ic(n)}</button>`).join('')}</div></div>
    <div class="mf">${id ? `<button class="btn dan" id="fdel">${ic('trash')} Delete</button><span class="sp"></span>` : ''}<button class="btn" data-x>Cancel</button><button class="btn pri" id="fok">${id ? 'Save' : 'Create folder'}</button></div>`);
  let color = f.color, icon = f.icon;
  m.querySelector('#fc').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { color = b.dataset.c; m.querySelectorAll('#fc .swc').forEach(x => x.classList.toggle('on', x === b)); } };
  m.querySelector('#fi').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { icon = b.dataset.i; m.querySelectorAll('#fi .ib').forEach(x => x.classList.toggle('on', x === b)); } };
  m.querySelector('[data-x]').onclick = F.closeLayer;
  const ok = () => { const d = { name: m.querySelector('#fn').value.trim() || 'Untitled folder', parentId: m.querySelector('#fp').value || null, color, icon, desc: m.querySelector('#fdesc').value, due: m.querySelector('#fdue').value || null }; let nf; if (id) S.patch(id, d); else { nf = S.create('folder', d); F.go('f-' + nf.id); } F.closeLayer(); };
  m.querySelector('#fok').onclick = ok; m.querySelector('#fn').onkeydown = e => e.key === 'Enter' && ok();
  const del = m.querySelector('#fdel'); if (del) del.onclick = () => {
    const ids = S.subFolders(id); const inside = [...S.all('note'), ...S.all('task'), ...S.all('event')].filter(x => ids.has(x.folderId));
    for (const x of inside) { x.folderId = f.parentId || null; S.put(x, true); }
    for (const fid of ids) { const ff = S.get(fid); if (ff) { ff.deletedAt = Date.now(); S.put(ff, true); } }
    S.emit(); F.closeLayer(); F.go('home'); F.toast(`Folder deleted. ${inside.length} item${inside.length === 1 ? '' : 's'} moved ${f.parentId ? 'up a level' : 'to Inbox'}.`, 'trash');
  };
};
}
