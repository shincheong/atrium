/* Atrium app shell: routing, sidebar, top bar, settings pages, sample content, boot */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, V = F.V;
F.st = { route: 'home', filter: {}, showDone: false, sel: null };

/* ---------- routing ---------- */
const MODES = [['list', 'List', 'list'], ['board', 'Board', 'board'], ['table', 'Table', 'table'], ['calendar', 'Calendar', 'cal'], ['timeline', 'Timeline', 'timeline'], ['gallery', 'Gallery', 'gallery']];
F.modeFor = r => (S.settings.views || {})[r] || (r === 'cal' ? 'calendar' : 'list');
F.setMode = (r, m) => { S.set({ views: { ...(S.settings.views || {}), [r]: m } }); };
F.go = route => {
  route = String(route || 'home').replace(/^#/, '');
  if (route.startsWith('n-')) { F.st.noteId = route.slice(2); }
  else if (route !== F.st.route && !(route.startsWith('f-') && F.st.route === route)) F.st.noteId = route === 'notes' ? null : F.st.noteId;
  if (route === 'notes') F.st.noteId = null;
  F.st.route = route;
  if (location.hash.slice(1) !== route) { try { history.replaceState(null, '', '#' + route); } catch { location.hash = route; } }
  F.$('#side').classList.remove('open'); F.$('#scrim').classList.remove('open');
  renderAll(true);
  F.$('#view').scrollTop = 0;
};
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== F.st.route) F.go(h); });

/* ---------- render ---------- */
let lastKey = '';
const typing = () => { const a = document.activeElement; if (!a || !F.$('#view').contains(a)) return false; return (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range', 'color'].includes(a.type)) || a.tagName === 'TEXTAREA' || a.isContentEditable; };
const isNotesRoute = r => r === 'notes' || r.startsWith('n-') || (r.startsWith('f-') && F.modeFor(r) === 'notes');
F.renderView = (force) => {
  const r = F.st.route, view = F.$('#view');
  if (!isNotesRoute(r) && F.Editor.root) F.Editor.unmount();
  if (!force && !isNotesRoute(r) && typing()) { F.dirtyView = true; return; }
  F.dirtyView = false;
  renderTop();
  const mode = F.modeFor(r);
  const key = r + '|' + mode;
  let root = view.firstElementChild;
  const reuse = isNotesRoute(r) && key === lastKey && root && root.classList.contains('vin');
  if (!reuse) { root = document.createElement('div'); root.className = 'vin'; view.replaceChildren(root); }
  lastKey = key;
  view.classList.toggle('flush', ['notes', 'graph'].includes(r) || r.startsWith('n-'));
  root.style.height = view.classList.contains('flush') ? '100%' : '';
  try {
    if (r === 'home') V.home(root);
    else if (r === 'notes' || r.startsWith('n-')) V.notes(root, r, { noteId: r.startsWith('n-') ? r.slice(2) : null });
    else if (r === 'habits') V.habits(root);
    else if (r === 'focus') V.focus(root);
    else if (r === 'graph') V.graph(root);
    else if (r === 'export') V.export(root);
    else if (r === 'appearance') V.appearance(root);
    else if (r === 'prefs') V.prefs(root);
    else if (r === 'trash') V.trash(root);
    else if (r === 'cal') V.calendar(root, 'cal', S.all('task'));
    else taskScope(root, r, mode);
  } catch (e) { console.error(e); root.innerHTML = `<div class="empty"><b>Something went wrong drawing this view</b><span>${esc(e.message)}</span><button class="btn" data-go="home">Go home</button></div>`; }
};
function taskScope(root, r, mode) {
  const sc = F.scope(r);
  if (r.startsWith('f-') && !sc.folder) { root.innerHTML = F.emptyArt('Folder not found', 'It may have been deleted.', '<button class="btn" data-go="home">Go home</button>'); return; }
  let base = S.all('task').filter(sc.f);
  const head = r.startsWith('f-') ? folderHeader(sc.folder, base) : '';
  if (mode === 'notes') { root.innerHTML = head + '<div class="vin2"></div>'; V.notes(F.$('.vin2', root), r, { scope: sc, inFolder: true }); return; }
  const showBar = mode !== 'calendar';
  const list = F.applyFilters(base, { keepDone: mode === 'board' || mode === 'table' || mode === 'calendar' || mode === 'timeline', route: r });
  root.innerHTML = head + (showBar ? F.filterBar(r, mode) : '') + '<div class="vbody"></div>';
  if (showBar) F.bindFilterBar(root, r);
  const body = F.$('.vbody', root);
  ({ list: V.list, board: V.board, table: V.table, calendar: V.calendar, timeline: V.timeline, gallery: V.gallery }[mode] || V.list)(body, r, list);
  if (r.startsWith('f-') && mode === 'list') {
    const notes = S.all('note').filter(sc.nf).sort((a, b) => b.updated - a.updated);
    if (notes.length) body.insertAdjacentHTML('beforeend', `<div class="grp" style="margin-top:28px"><div class="gh"><h3>Notes in this folder</h3><span class="n">${notes.length}</span></div><div class="gal" style="margin-top:12px">${notes.slice(0, 8).map(n => `<div class="gcard" data-note="${n.id}"><div class="cv" style="height:64px;${F.coverCss(n.cover)}">${ic(n.icon || 'note')}</div><div class="gb"><h4>${esc(n.title || 'Untitled')}</h4><p>${esc(F.excerpt(n))}</p></div></div>`).join('')}</div></div>`);
  }
  const eb = F.$('#fedit', root); if (eb) eb.onclick = () => F.editFolder(sc.folder.id);
  const sf = F.$('#fsub', root); if (sf) sf.onclick = () => F.editFolder(null, { parentId: sc.folder.id, color: sc.folder.color });
}
function folderHeader(f, tasks) {
  const done = tasks.filter(S.isDone).length, n = tasks.length, pct = n ? Math.round(done / n * 100) : 0;
  const subs = S.all('folder').filter(x => x.parentId === f.id);
  const notes = S.all('note').filter(x => S.subFolders(f.id).has(x.folderId)).length;
  return `<div class="fhead">
    <div><p class="muted" style="margin:0 0 6px">${esc(f.desc || 'Folder')}${f.due ? ` · deadline ${esc(D.label(f.due))}` : ''}</p>
      <div class="row">${subs.map(s => `<button class="chip" style="--c:${esc(s.color)};height:28px;padding:0 10px" data-go="f-${s.id}">${ic(s.icon || 'folder')}${esc(s.name)}</button>`).join('')}<button class="btn sm ghost" id="fsub">${ic('plus')} Subfolder</button><button class="btn sm ghost" id="fedit">${ic('pencil')} Edit</button></div></div>
    <div style="min-width:220px"><div class="row small" style="justify-content:space-between"><b style="font:800 26px/1 var(--fd)">${pct}%</b><span class="muted">${done}/${n} tasks · ${notes} notes</span></div><div style="height:8px;border-radius:4px;background:var(--soft3);margin-top:8px;overflow:hidden"><i style="display:block;height:100%;width:${pct}%;background:${esc(f.color)};border-radius:4px"></i></div></div></div>`;
}
const TITLES = { home: ['Home', 'home'], inbox: ['Inbox', 'inbox'], today: ['Today', 'sun'], upcoming: ['Upcoming', 'upcoming'], tasks: ['All tasks', 'tasks'], cal: ['Calendar', 'cal'], notes: ['Notes', 'note'], habits: ['Habits', 'flame'], focus: ['Focus', 'timer'], graph: ['Graph', 'graph'], export: ['Export & import', 'download'], appearance: ['Appearance', 'palette'], prefs: ['Preferences', 'sliders'], trash: ['Trash', 'trash'] };
function renderTop() {
  const r = F.st.route; let title, icon, color, crumb = '';
  if (TITLES[r]) [title, icon] = TITLES[r];
  else if (r.startsWith('n-')) [title, icon] = ['Notes', 'note'];
  else { const sc = F.scope(r); title = sc.title; icon = sc.icon; color = sc.color; if (sc.folder && sc.folder.parentId) crumb = S.folderPath(sc.folder.id).slice(0, -1).map(x => x.name).join(' / '); }
  const taskish = ['inbox', 'today', 'upcoming', 'tasks'].includes(r) || r.startsWith('f-') || r.startsWith('tag-');
  const mode = F.modeFor(r);
  const modes = r.startsWith('f-') ? [...MODES.slice(0, 1), ['notes', 'Notes', 'note'], ...MODES.slice(1)] : MODES;
  const tod = r === 'today' ? `<span class="crumb">${esc(D.long(D.today()))}</span>` : '';
  F.$('#top').innerHTML = `<button class="ib mbtn" id="mmenu" aria-label="Menu">${ic('menu')}</button>
    <div style="display:grid;gap:2px">${crumb ? `<span class="crumb">${esc(crumb)}</span>` : ''}<h1>${color ? `<svg class="i" style="color:${esc(color)}"><use href="#i-${esc(icon)}"/></svg>` : ic(icon)}${esc(title)}${tod}</h1></div>
    <span class="sp"></span>
    ${taskish ? `<div class="tabs" role="tablist">${modes.map(([k, l, i]) => `<button class="tab ${mode === k ? 'on' : ''}" data-mode="${k}" role="tab">${ic(i)}<span>${l}</span></button>`).join('')}</div>` : ''}
    ${r === 'habits' ? '' : `<button class="btn pri" id="tnewbtn">${ic('plus')}<span>New</span></button>`}`;
  F.$('#mmenu').onclick = () => { F.$('#side').classList.add('open'); F.$('#scrim').classList.add('open'); };
  F.$$('[data-mode]').forEach(b => b.onclick = () => { F.setMode(r, b.dataset.mode); F.renderView(true); });
  const nb = F.$('#tnewbtn'); if (nb) nb.onclick = e => {
    const sc = taskish ? F.scope(r).def : r === 'today' ? { due: D.today() } : {};
    if (r === 'notes' || r.startsWith('n-')) return F.newNote();
    F.menu(e.currentTarget, [{ label: 'Task', icon: 'check', kbd: 'Q', fn: () => F.quickAdd(sc) }, { label: 'Note', icon: 'note', kbd: 'N', fn: () => F.newNote(sc.folderId ? { folderId: sc.folderId } : {}) }, { label: 'Event', icon: 'cal', kbd: 'E', fn: () => F.editEvent(null, sc.folderId ? { folderId: sc.folderId } : {}) }, { label: 'Folder', icon: 'folder', fn: () => F.editFolder(null, r.startsWith('f-') ? { parentId: r.slice(2) } : {}) }, { label: 'Habit', icon: 'flame', fn: () => F.editHabit() }, { sep: 1 }, { label: `From a template (${F.allTemplates().length})…`, icon: 'layout', fn: () => F.templateGallery(sc.folderId ? { folderId: sc.folderId } : {}) }], { right: true });
  };
}

/* ---------- sidebar ---------- */
const NAV = [['home', 'Home', 'home'], ['inbox', 'Inbox', 'inbox'], ['today', 'Today', 'sun'], ['upcoming', 'Upcoming', 'upcoming'], ['cal', 'Calendar', 'cal'], ['notes', 'Notes', 'note'], ['tasks', 'All tasks', 'tasks'], ['habits', 'Habits', 'flame'], ['focus', 'Focus', 'timer'], ['graph', 'Graph', 'graph']];
F.NAV = NAV;
let installState = null;
F.renderSync = () => {
  const el = F.$('#syncst'); if (!el) return;
  const st = F.Sync.status;
  const map = { synced: ['', 'cloud', 'Synced across your devices'], saving: ['saving', 'cloud', 'Saving…'], offline: ['off', 'cloud-off', 'Offline: changes are kept on this device'], local: ['off', 'cloud-off', 'Saved on this device only'] };
  const [cls, i, label] = map[st] || map.local;
  el.className = 'sync ' + cls; el.innerHTML = `<span class="dot"></span>${esc(label)}`;
  el.title = st === 'local' ? 'Sign in with Google (Preferences → Account) to sync across devices.' : '';
};
function renderSide() {
  const r = F.st.route, td = D.today(), tasks = S.all('task');
  const cnt = { inbox: tasks.filter(t => !t.folderId && !S.isDone(t)).length, today: tasks.filter(t => t.due && t.due <= td && !S.isDone(t)).length, upcoming: tasks.filter(t => t.due > td && t.due <= D.add(td, 7) && !S.isDone(t)).length };
  const over = tasks.some(t => t.due && t.due < td && !S.isDone(t));
  const open = new Set(F.ls.get('fopen', []));
  const folders = S.all('folder');
  const tree = (pid, depth) => folders.filter(f => (f.parentId || null) === pid).sort((a, b) => a.order - b.order).map(f => {
    const kids = folders.some(x => x.parentId === f.id); const ids = S.subFolders(f.id); const n = tasks.filter(t => ids.has(t.folderId) && !S.isDone(t)).length;
    return `<button class="nv ${r === 'f-' + f.id ? 'on' : ''}" data-go="f-${f.id}" data-dropf="${f.id}" style="padding-left:${10 + depth * 16}px">${kids ? `<span class="tw ${open.has(f.id) ? 'op' : ''}" data-tw="${f.id}">${ic('chev-r')}</span>` : ''}<svg class="i" style="color:${esc(f.color)}"><use href="#i-${esc(f.icon || 'folder')}"/></svg><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</span><span class="n">${n || ''}</span></button>` + (kids && open.has(f.id) ? tree(f.id, depth + 1) : '');
  }).join('');
  const favs = S.all('note').filter(n => n.fav);
  const hidden = new Set(S.settings.navHidden || []);
  const tagsOpen = F.ls.get('tagsOpen', true);
  F.$('#side').innerHTML = `<div class="brand"><span class="logo">A</span><b>Atrium</b><span class="sp"></span><button class="ib sm" id="sclose" aria-label="Hide sidebar" title="Hide sidebar ( [ )">${ic('sidebar')}</button></div>
    <div class="sbtns"><button class="sbtn" id="ssearch">${ic('search')}Search<kbd>⌘K</kbd></button><button class="qadd" id="sqadd" aria-label="Quick add" title="Quick add (Q)">${ic('plus')}</button></div>
    <nav class="snav">
      ${NAV.filter(([k]) => !hidden.has(k)).map(([k, l, i]) => `<button class="nv ${r === k || (k === 'notes' && r.startsWith('n-')) ? 'on' : ''}" data-go="${k}" ${k === 'inbox' ? 'data-dropf=""' : k === 'today' ? 'data-dropd="today"' : ''}>${ic(i)}${l}${cnt[k] ? `<span class="n ${k === 'today' && over ? 'hot' : ''}">${cnt[k]}</span>` : ''}</button>`).join('')}
      ${favs.length ? `<div class="shead">Starred</div>${favs.map(n => `<button class="nv ${r === 'n-' + n.id ? 'on' : ''}" data-note="${n.id}">${ic(n.icon || 'note')}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(n.title || 'Untitled')}</span></button>`).join('')}` : ''}
      <div class="shead">Folders<button id="snewf" aria-label="New folder">${ic('plus')}</button></div>
      ${tree(null, 0) || '<p class="small muted" style="padding:0 10px">Group notes and tasks by project or area.</p>'}
      <div class="shead"><span style="display:flex;align-items:center;gap:4px;cursor:pointer" id="stg">${ic(tagsOpen ? 'chev-d' : 'chev-r')}Tags</span><button data-go="prefs" aria-label="Manage tags">${ic('sliders')}</button></div>
      ${tagsOpen ? S.settings.tags.map((t, k) => `<button class="nv ${r === 'tag-' + k ? 'on' : ''}" data-go="tag-${k}"><span class="sw" style="background:${esc(t.color)};border-radius:50%"></span>${esc(t.name)}<span class="n">${tasks.filter(x => (x.tags || []).includes(t.name) && !S.isDone(x)).length || ''}</span></button>`).join('') : ''}
    </nav>
    <div class="sfoot">
      ${installState === 'available' || installState === 'installed' ? `<button class="nv" id="sinstall">${ic('app')}${installState === 'installed' ? 'Open desktop app' : 'Install as desktop app'}</button>` : ''}
      <button class="nv ${r === 'appearance' ? 'on' : ''}" data-go="appearance">${ic('palette')}Appearance</button>
      <button class="nv ${r === 'export' ? 'on' : ''}" data-go="export">${ic('download')}Export & import</button>
      <button class="nv ${r === 'prefs' ? 'on' : ''}" data-go="prefs">${ic('sliders')}Preferences</button>
      <button class="nv ${r === 'trash' ? 'on' : ''}" data-go="trash">${ic('trash')}Trash${S.trash().length ? `<span class="n">${S.trash().length}</span>` : ''}</button>
      <div class="sync" id="syncst"></div>
    </div>`;
  F.renderSync();
  F.$('#ssearch').onclick = F.palette; F.$('#sqadd').onclick = () => F.quickAdd(F.st.route === 'today' ? { due: D.today() } : F.st.route.startsWith('f-') ? { folderId: F.st.route.slice(2) } : {});
  F.$('#snewf').onclick = () => F.editFolder();
  F.$('#stg').onclick = () => { F.ls.set('tagsOpen', !tagsOpen); renderSide(); };
  F.$('#sclose').onclick = toggleSide;
  F.$$('[data-tw]').forEach(t => t.onclick = e => { e.stopPropagation(); const s = new Set(F.ls.get('fopen', [])); s.has(t.dataset.tw) ? s.delete(t.dataset.tw) : s.add(t.dataset.tw); F.ls.set('fopen', [...s]); renderSide(); });
  /* drop tasks or notes on folders, inbox, today */
  F.$$('[data-dropf],[data-dropd]', F.$('#side')).forEach(el => {
    el.ondragover = e => { e.preventDefault(); el.classList.add('drop'); };
    el.ondragleave = () => el.classList.remove('drop');
    el.ondrop = e => { e.preventDefault(); el.classList.remove('drop'); const v = e.dataTransfer.getData('text/plain') || ''; const [k, id] = v.split(':'); const it = S.get(id); if (!it) return; if (el.dataset.dropd === 'today') { if (it.kind === 'task') { it.due = D.today(); S.put(it); F.toast('Moved to today', 'sun'); } return; } it.folderId = el.dataset.dropf || null; S.put(it); F.toast(`Moved to ${el.dataset.dropf ? S.get(el.dataset.dropf).name : 'Inbox'}`, 'folder'); };
  });
}
const toggleSide = () => { if (innerWidth <= 900) { F.$('#side').classList.remove('open'); F.$('#scrim').classList.remove('open'); return; } const hid = document.documentElement.style.getPropertyValue('--sw') === '0px'; document.documentElement.style.setProperty('--sw', hid ? (S.settings.sideW || 264) + 'px' : '0px'); F.$('#side').style.visibility = hid ? '' : 'hidden'; if (!hid) F.toast('Sidebar hidden. Press [ to bring it back.', 'sidebar'); };
function renderMnav() {
  const r = F.st.route;
  F.$('#mnav').innerHTML = [['home', 'Home', 'home'], ['today', 'Today', 'sun'], ['add', '', 'plus'], ['cal', 'Calendar', 'cal'], ['notes', 'Notes', 'note']].map(([k, l, i]) => k === 'add' ? `<button class="add" id="madd" aria-label="Quick add">${ic(i)}</button>` : `<button class="${r === k || (k === 'notes' && r.startsWith('n-')) ? 'on' : ''}" data-go="${k}">${ic(i)}${l}</button>`).join('');
  F.$('#madd').onclick = () => F.quickAdd(F.st.route === 'today' ? { due: D.today() } : {});
}
function renderAll(force) { renderSide(); renderMnav(); F.renderView(force); F.renderDrawer(); }
S.on(() => { renderSide(); F.renderView(); F.renderDrawer(); });
F.$('#view').addEventListener('focusout', () => setTimeout(() => { if (F.dirtyView && !typing()) F.renderView(); }, 60));

/* ---------- global delegation ---------- */
document.addEventListener('click', e => {
  const act = e.target.closest('[data-act]');
  if (act) { const a = act.dataset.act; if (a === 'shortcuts') F.shortcuts(); else if (a === 'resch') F.rescheduleOverdue(); else if (a === 'newnote') F.newNote(); return; }
  const ck = e.target.closest('[data-ck]');
  if (ck) { e.preventDefault(); e.stopPropagation(); S.toggleTask(ck.dataset.ck); return; }
  if (e.target.closest('.ed') && !e.target.closest('a.wl')) return;
  if (e.target.closest('.pop') && !e.target.closest('[data-go],[data-note],[data-task]')) return;
  const el = e.target.closest('[data-go],[data-note],[data-task],[data-ev]');
  if (!el) return;
  if (el.closest('.ed')) return;
  if (el.dataset.go) { e.preventDefault(); F.go(el.dataset.go); }
  else if (el.dataset.note) { if (e.target.closest('[data-tpl]')) return; F.openNote(el.dataset.note); }
  else if (el.dataset.task && !e.target.closest('input,select,textarea')) F.openTask(el.dataset.task);
  else if (el.dataset.ev) F.editEvent(el.dataset.ev);
});
document.addEventListener('dragstart', e => { const n = e.target.closest && e.target.closest('.nitem[data-note]'); if (n) e.dataTransfer.setData('text/plain', 'note:' + n.dataset.note); const t = e.target.closest && e.target.closest('[data-drag]'); if (t && !e.dataTransfer.getData('text/plain')) e.dataTransfer.setData('text/plain', 'task:' + t.dataset.drag); });
F.$('#scrim').onclick = () => { F.$('#side').classList.remove('open'); F.$('#scrim').classList.remove('open'); };
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); F.palette(); return; }
  const a = document.activeElement; const inField = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
  if (e.key === 'Escape' && !F.$('#layer').innerHTML && !inField) { if (F.st.sel) F.closeDrawer(); return; }
  if (inField || mod || e.altKey || F.$('#layer').innerHTML) return;
  const k = e.key;
  if (k === 'q' || k === 'Q') { e.preventDefault(); F.quickAdd(F.st.route === 'today' ? { due: D.today() } : F.st.route.startsWith('f-') ? { folderId: F.st.route.slice(2) } : {}); }
  else if (k === 'n' || k === 'N') { e.preventDefault(); F.newNote(); }
  else if (k === 'e' || k === 'E') { e.preventDefault(); F.editEvent(); }
  else if (k === 't' || k === 'T') F.go('today');
  else if (k === 'h' || k === 'H') F.go('home');
  else if (k === 'c' || k === 'C') F.go('cal');
  else if (k === '[') toggleSide();
  else if (k === '?') F.shortcuts();
});

/* ---------- appearance ---------- */
const themeCard = (t, on) => `<button class="th ${on ? 'on' : ''}" data-th="${t.id}" style="font-family:${F.fontStack(t.fb)}"><div class="tp" style="background:${t.bg}"><div class="s" style="background:${t.side};border-right:1px solid ${t.line}"><i style="background:${t.ink}"></i><i style="background:${t.ink};width:70%"></i><i style="background:${t.acc};opacity:1;width:80%"></i><i style="background:${t.ink};width:60%"></i></div><div class="m"><b style="color:${t.ink};font-family:${F.fontStack(t.fd)}">Aa</b><i style="background:${t.acc};width:60%"></i><i style="background:${t.ink};opacity:.25;width:90%"></i><i style="background:${t.a2};width:35%"></i></div></div><div class="tn"><span>${esc(t.name)}</span><small>${esc(t.fd)}</small></div></button>`;
V.appearance = root => {
  const s = S.settings, o = s.over || {}, cur = F.currentTheme();
  { let l = F.$('#prevfont'); if (!l) { l = document.createElement('link'); l.id = 'prevfont'; l.rel = 'stylesheet'; document.head.appendChild(l); l.href = 'https://fonts.googleapis.com/css2?' + [...new Set(F.THEMES.map(t => t.fd))].filter(n => F.FONTS[n]).map(n => 'family=' + F.FONTS[n]).join('&') + '&display=swap'; } }
  const fams = ['Clean minimal', 'Cozy pastel', 'Dark & moody', 'Bold editorial', 'Your themes'];
  const fontOpts = (cv, label) => `<option value="">${esc(label)}</option>` + Object.keys(F.FONTS).sort().map(f => `<option value="${esc(f)}" ${cv === f ? 'selected' : ''}>${esc(f)}</option>`).join('');
  root.innerHTML = `<div class="set">
    <section class="sec"><h2>Appearance</h2><p class="sd">Pick a theme for light and dark mode. Atrium follows your system, or you can fix one.</p>
      <div class="seg">${[['auto', 'Match system', 'monitor'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']].map(([k, l, i]) => `<button class="${(s.mode || 'auto') === k ? 'on' : ''}" data-mo="${k}">${ic(i)}${l}</button>`).join('')}</div>
      <p class="small muted" style="margin:0">Light theme: <b>${esc(F.themeById(s.lightTheme).name)}</b> · Dark theme: <b>${esc(F.themeById(s.darkTheme).name)}</b> · Now showing <b>${esc(cur.name)}</b></p></section>
    ${fams.map(fm => { const ts = F.allThemes().filter(t => (fm === 'Your themes' ? t.custom : t.fam === fm && !t.custom)); return ts.length ? `<section class="sec"><div class="fam">${esc(fm)}</div><div class="thg">${ts.map(t => themeCard(t, t.id === s.lightTheme || t.id === s.darkTheme)).join('')}</div></section>` : ''; }).join('')}
    <section class="card2"><h2>Make it yours</h2><p class="sd">These adjust whichever theme is showing. Save the result as your own theme.</p>
      <div class="fld">Accent colour<div class="row"><div class="sw-row" id="acc">${['', ...F.COLORS, '#111111'].map(c => `<button class="swc ${(o.acc || '') === c ? 'on' : ''}" data-c="${c}" style="background:${c || `conic-gradient(${cur.acc} 0 50%,${cur.a2} 0)`}" aria-label="${c || 'Theme default'}"></button>`).join('')}</div><input type="color" id="accx" value="${esc(o.acc || cur.acc)}" style="width:40px;height:32px;border:0;background:none" aria-label="Custom accent"></div></div>
      <div class="grid2"><label class="fld">Heading font<select class="inp" id="ffd">${fontOpts(o.fd, 'Theme default (' + cur.fd + ')')}</select></label><label class="fld">Text font<select class="inp" id="ffb">${fontOpts(o.fb, 'Theme default (' + cur.fb + ')')}</select></label></div>
      <div class="grid3"><label class="fld">Corner roundness · ${o.r ?? cur.r}px<input type="range" id="frad" min="0" max="24" value="${o.r ?? cur.r}"></label><label class="fld">Text size · ${s.fontSize || 15}px<input type="range" id="ffs" min="13" max="19" value="${s.fontSize || 15}"></label><label class="fld">Sidebar width · ${s.sideW || 264}px<input type="range" id="fsw" min="220" max="360" step="4" value="${s.sideW || 264}"></label></div>
      <div class="grid2"><div class="fld">Density<div class="seg">${[['compact', 'Compact'], ['cozy', 'Cozy'], ['roomy', 'Roomy']].map(([k, l]) => `<button class="${(s.density || 'cozy') === k ? 'on' : ''}" data-dn="${k}">${l}</button>`).join('')}</div></div>
      <div class="fld">Background texture<div class="seg">${[['', 'Theme'], ['none', 'None'], ['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Ruled'], ['grain', 'Paper grain']].map(([k, l]) => `<button class="${(o.tex || '') === k ? 'on' : ''}" data-tx="${k}">${l}</button>`).join('')}</div></div></div>
      <div class="row"><button class="btn" id="ovreset">${ic('reset')} Reset adjustments</button><span class="sp"></span><input class="inp" id="tname" placeholder="Name your theme" style="max-width:220px"><button class="btn pri" id="tsave">${ic('plus')} Save as my theme</button></div></section>
  </div>`;
  F.loadFonts([cur.fd, cur.fb]);
  root.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => S.set({ mode: b.dataset.mo }));
  root.querySelectorAll('[data-th]').forEach(b => {
    b.onclick = () => { const t = F.themeById(b.dataset.th); const sysDark = matchMedia('(prefers-color-scheme: dark)').matches; const p = t.dark ? { darkTheme: t.id } : { lightTheme: t.id }; if (s.mode !== 'auto' || sysDark !== !!t.dark) p.mode = t.dark ? 'dark' : 'light'; S.set(p); };
    b.oncontextmenu = e => { const t = F.themeById(b.dataset.th); if (!t.custom) return; e.preventDefault(); F.menu({ x: e.clientX, y: e.clientY }, [{ label: 'Delete theme', icon: 'trash', danger: 1, fn: () => S.set({ customThemes: s.customThemes.filter(x => x.id !== t.id), lightTheme: s.lightTheme === t.id ? 'porcelain' : s.lightTheme, darkTheme: s.darkTheme === t.id ? 'midnight' : s.darkTheme }) }]); };
  });
  const setO = p => S.set({ over: { ...(S.settings.over || {}), ...p } });
  F.$('#acc', root).onclick = e => { const b = e.target.closest('[data-c]'); if (b) setO({ acc: b.dataset.c || null }); };
  F.$('#accx', root).onchange = e => setO({ acc: e.target.value });
  F.$('#ffd', root).onchange = e => setO({ fd: e.target.value || null }); F.$('#ffb', root).onchange = e => setO({ fb: e.target.value || null });
  F.$('#frad', root).onchange = e => setO({ r: +e.target.value }); F.$('#frad', root).oninput = e => document.documentElement.style.setProperty('--r', e.target.value + 'px');
  F.$('#ffs', root).onchange = e => S.set({ fontSize: +e.target.value }); F.$('#fsw', root).onchange = e => S.set({ sideW: +e.target.value });
  root.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => S.set({ density: b.dataset.dn }));
  root.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => setO({ tex: b.dataset.tx || null }));
  F.$('#ovreset', root).onclick = () => S.set({ over: {} });
  F.$('#tsave', root).onclick = () => { const t = { ...F.currentTheme() }, ov = S.settings.over || {}; const nt = { ...t, id: F.uid('th'), name: F.$('#tname').value.trim() || t.name + ' custom', custom: true, fam: 'Your themes', acc: ov.acc || t.acc, accInk: ov.acc ? '#fff' : t.accInk, fd: ov.fd || t.fd, fb: ov.fb || t.fb, r: ov.r ?? t.r, tex: ov.tex || t.tex }; S.set({ customThemes: [...(S.settings.customThemes || []), nt], over: {}, [t.dark ? 'darkTheme' : 'lightTheme']: nt.id }); F.toast('Theme saved. Right-click it to delete.', 'palette'); };
};

/* ---------- preferences ---------- */
V.prefs = root => {
  const s = S.settings; const hidden = new Set(s.navHidden || []);
  root.innerHTML = `<div class="set" style="max-width:860px">
    ${accountSection()}
    <section class="card2"><h2>You</h2><label class="fld">Your first name, for the greeting<input class="inp" id="pname" value="${esc(s.name || '')}" placeholder="Optional"></label></section>
    <section class="card2"><h2>Task statuses</h2><p class="sd">These become your board columns. Drag order with the arrows. “Done” marks tasks complete.</p>
      <div style="display:grid;gap:6px">${s.statuses.map((st, i) => `<div class="wtog"><input type="color" value="${esc(st.color)}" data-stc="${i}" style="width:30px;height:28px;border:0;background:none" aria-label="Colour"><input class="inp sm" value="${esc(st.name)}" data-stn="${i}" style="max-width:240px"><span class="sp"></span>${st.id === 'done' ? '<span class="chip out">Completes tasks</span>' : ''}<button class="ib sm" data-stu="${i}" aria-label="Move up">${ic('chev-l')}</button><button class="ib sm" data-std="${i}" aria-label="Move down">${ic('chev-r')}</button>${st.id !== 'done' && st.id !== 'todo' ? `<button class="ib sm" data-stx="${i}" aria-label="Delete">${ic('trash')}</button>` : ''}</div>`).join('')}</div>
      <button class="btn sm" id="stadd" style="justify-self:start">${ic('plus')} Add status</button></section>
    <section class="card2"><h2>Tags</h2><p class="sd">Rename or recolour a tag and every note and task follows.</p><div style="display:grid;gap:6px">${s.tags.length ? s.tags.map((t, i) => `<div class="wtog"><input type="color" value="${esc(t.color)}" data-tgc="${i}" style="width:30px;height:28px;border:0;background:none" aria-label="Colour"><input class="inp sm" value="${esc(t.name)}" data-tgn="${i}" style="max-width:240px"><span class="sp"></span><button class="ib sm" data-tgx="${i}" aria-label="Delete tag">${ic('trash')}</button></div>`).join('') : '<span class="small muted">No tags yet. Type #tag when adding a task.</span>'}</div><div class="row"><input class="inp sm" id="tgnew" placeholder="New tag" style="max-width:240px"><button class="btn sm" id="tgadd">${ic('plus')} Add</button></div></section>
    <section class="card2"><h2>Custom fields</h2><p class="sd">Extra properties for tasks, shown in the table view and task details.</p><div style="display:grid;gap:6px">${(s.fields || []).map(f => `<div class="wtog">${ic('sliders')}<b style="font-weight:500">${esc(f.name)}</b><span class="chip out">${esc(f.type)}</span><span class="sp"></span><button class="btn sm" data-cfe="${f.id}">Edit</button></div>`).join('') || '<span class="small muted">None yet.</span>'}</div><button class="btn sm" id="cfadd" style="justify-self:start">${ic('plus')} Add field</button></section>
    <section class="card2"><h2>Calendar & time</h2><div class="grid2">
      <label class="fld">Week starts on<select class="inp" id="pws">${[[1, 'Monday'], [0, 'Sunday'], [6, 'Saturday']].map(([v, l]) => `<option value="${v}" ${(s.weekStart ?? 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fld">Dates typed as<select class="inp" id="pdo"><option value="dmy" ${s.dateOrder !== 'mdy' ? 'selected' : ''}>Day/Month (5/12)</option><option value="mdy" ${s.dateOrder === 'mdy' ? 'selected' : ''}>Month/Day (12/5)</option></select></label>
      <label class="fld">Day starts at<select class="inp" id="psd">${[...Array(13)].map((_, h) => `<option value="${h}" ${(s.startDay ?? 7) === h ? 'selected' : ''}>${esc(D.time(D.hm(h * 60)))}</option>`).join('')}</select></label>
      <label class="fld">Day ends at<select class="inp" id="ped">${[...Array(10)].map((_, i) => { const h = 15 + i; return `<option value="${h}" ${(s.endDay ?? 22) === h ? 'selected' : ''}>${esc(D.time(D.hm(h * 60 % 1440)))}</option>`; }).join('')}</select></label></div>
      <div class="wtog">${ic('clock')}<span>24-hour clock</span><span class="sp"></span><button class="switch ${s.clock24 ? 'on' : ''}" id="p24" aria-label="24-hour clock"></button></div></section>
    <section class="card2"><h2>Sidebar</h2><div style="display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${NAV.map(([k, l, i]) => `<div class="wtog">${ic(i)}<span>${l}</span><span class="sp"></span><button class="switch ${hidden.has(k) ? '' : 'on'}" data-nv="${k}" aria-label="Show ${l}"></button></div>`).join('')}</div>
      <label class="fld" style="max-width:280px">Open Atrium on<select class="inp" id="pdv">${NAV.map(([k, l]) => `<option value="${k}" ${s.defaultView === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></section>
    <section class="card2"><h2>Reminders & sound</h2>
      <div class="wtog">${ic('bell')}<span>Sounds for completions, timers and reminders</span><span class="sp"></span><button class="switch ${s.sounds ? 'on' : ''}" id="psnd" aria-label="Sounds"></button></div>
      <div class="row"><button class="btn sm" id="pnotif">${ic('bell')} Allow system notifications</button><span class="small muted">On your phone, reminders ring even when Atrium is closed once notifications are allowed. On a computer they show while Atrium is open in your browser.</span></div></section>
    ${F.GCal ? F.GCal.section() : ''}
    <section class="card2"><h2>Your data</h2><p class="sd">${F.Sync.status === 'local' ? 'You are using Atrium on this device only. Sign in with Google under Account to sync between your phone and computer.' : 'Everything is saved to your own Firebase database within a second of each change, and your phone and computer update live. Each device also keeps a copy so you can keep working offline. Only your Google account can read your data.'} Automatic backups are under Export & import.</p>
      <div class="row"><button class="btn sm" data-go="export">${ic('download')} Export or back up</button><button class="btn sm" id="psample">${ic('bulb')} Load sample content</button><button class="btn sm" data-act="shortcuts">${ic('type')} Keyboard shortcuts</button><span class="sp"></span><button class="btn sm dan" id="pwipe">${ic('trash')} Delete everything</button></div></section>
  </div>`;
  const q = sel => F.$(sel, root);
  F.GCal && F.GCal.bindSection(root);
  bindAccount(root);
  q('#pname').onchange = e => S.set({ name: e.target.value.trim() });
  const st = () => F.clone(S.settings.statuses);
  root.querySelectorAll('[data-stc]').forEach(i => i.onchange = () => { const a = st(); a[+i.dataset.stc].color = i.value; S.set({ statuses: a }); });
  root.querySelectorAll('[data-stn]').forEach(i => i.onchange = () => { const a = st(); a[+i.dataset.stn].name = i.value.trim() || 'Status'; S.set({ statuses: a }); });
  root.querySelectorAll('[data-stu],[data-std]').forEach(b => b.onclick = () => { const a = st(); const i = +(b.dataset.stu ?? b.dataset.std), j = b.dataset.stu != null ? i - 1 : i + 1; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; S.set({ statuses: a }); });
  root.querySelectorAll('[data-stx]').forEach(b => b.onclick = () => { const a = st(); const [rm] = a.splice(+b.dataset.stx, 1); for (const t of S.all('task')) if (t.status === rm.id) { t.status = 'todo'; S.put(t, true); } S.set({ statuses: a }); });
  q('#stadd').onclick = () => { const a = st(); a.splice(a.length - 1, 0, { id: F.uid('st'), name: 'New status', color: F.COLORS[a.length % F.COLORS.length] }); S.set({ statuses: a }); };
  const renameTag = (i, name) => { const tags = F.clone(S.settings.tags); const old = tags[i].name; name = name.replace(/^#/, '').trim(); if (!name || name === old) return; tags[i].name = name; for (const it of [...S.all('task'), ...S.all('note')]) if ((it.tags || []).includes(old)) { it.tags = it.tags.map(x => x === old ? name : x); S.put(it, true); } S.set({ tags }); };
  root.querySelectorAll('[data-tgn]').forEach(i => i.onchange = () => renameTag(+i.dataset.tgn, i.value));
  root.querySelectorAll('[data-tgc]').forEach(i => i.onchange = () => { const tags = F.clone(S.settings.tags); tags[+i.dataset.tgc].color = i.value; S.set({ tags }); });
  root.querySelectorAll('[data-tgx]').forEach(b => b.onclick = () => { const tags = F.clone(S.settings.tags); const [rm] = tags.splice(+b.dataset.tgx, 1); for (const it of [...S.all('task'), ...S.all('note')]) if ((it.tags || []).includes(rm.name)) { it.tags = it.tags.filter(x => x !== rm.name); S.put(it, true); } S.set({ tags }); });
  const tgadd = () => { const v = q('#tgnew').value.trim(); if (v) { S.ensureTag(v); } }; q('#tgadd').onclick = tgadd; q('#tgnew').onkeydown = e => e.key === 'Enter' && tgadd();
  root.querySelectorAll('[data-cfe]').forEach(b => b.onclick = () => F.editField(b.dataset.cfe)); q('#cfadd').onclick = () => F.editField();
  q('#pws').onchange = e => S.set({ weekStart: +e.target.value }); q('#pdo').onchange = e => S.set({ dateOrder: e.target.value });
  q('#psd').onchange = e => S.set({ startDay: +e.target.value }); q('#ped').onchange = e => S.set({ endDay: +e.target.value });
  q('#p24').onclick = () => S.set({ clock24: !s.clock24 }); q('#psnd').onclick = () => S.set({ sounds: !s.sounds });
  root.querySelectorAll('[data-nv]').forEach(b => b.onclick = () => { const h = new Set(S.settings.navHidden || []); h.has(b.dataset.nv) ? h.delete(b.dataset.nv) : h.add(b.dataset.nv); S.set({ navHidden: [...h] }); });
  q('#pdv').onchange = e => S.set({ defaultView: e.target.value });
  q('#pnotif').onclick = async () => { const P = window.AtriumPlatform; if (P) { const ok = await P.notifyPermission().catch(() => false); F.toast(ok ? 'Notifications are on. Reminders will ring even when Atrium is closed.' : 'Notifications weren’t allowed. You can turn them on in your phone’s settings → Apps → Atrium.', 'bell'); F.scheduleNative && F.scheduleNative(); return; } try { const d = await window.claude?.use?.('desktop'); if (d && d.permissions) { const r = await d.permissions.request(['notifications']); F.toast(r.notifications === 'granted' ? 'Notifications are on' : 'Notifications were not allowed', 'bell'); return; } if ('Notification' in window) { const p = await Notification.requestPermission(); F.toast(p === 'granted' ? 'Notifications are on' : 'Your browser blocked notifications here. Reminders still show inside Atrium.', 'bell'); } else F.toast('Notifications aren’t available here. Reminders still show inside Atrium.', 'bell'); } catch { F.toast('Notifications aren’t available here. Reminders still show inside Atrium.', 'bell'); } };
  q('#psample').onclick = () => { seed(true); F.toast('Sample content added', 'bulb'); F.go('home'); };
  q('#pwipe').onclick = e => { const b = e.currentTarget; if (b.dataset.arm) { for (const id of [...S.items.keys()]) if (id !== 'settings') S.purge(id); S.set({ seeded: true, sampleCleared: true, tags: [], fields: [] }); F.toast('Everything was deleted', 'trash'); F.go('home'); } else { b.dataset.arm = 1; b.textContent = 'Click again to delete all notes, tasks and events'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.innerHTML = ic('trash') + ' Delete everything'; } }, 5000); } };
};

/* ---------- account ---------- */
function accountSection() {
  const P = window.AtriumPlatform;
  if (!P || !P.configured) return `<section class="card2"><h2>Account</h2><p class="sd">This copy of Atrium isn’t connected to Firebase yet, so it saves on this device only.</p></section>`;
  const u = P.user;
  if (!u) return `<section class="card2" id="acct"><h2>Account</h2><p class="sd">Sign in with Google to sync between your phone and computer, back up to Google Drive and connect Google Calendar.</p><div class="row"><button class="btn pri" id="asignin">${ic('user')} Sign in with Google</button></div></section>`;
  return `<section class="card2" id="acct"><h2>Account</h2><div class="row" style="flex-wrap:nowrap"><span class="logo" style="width:42px;height:42px;border-radius:50%;font-size:18px">${esc((u.name || u.email || '?')[0].toUpperCase())}</span><span style="flex:1;min-width:0"><b>${esc(u.name || 'Signed in')}</b><br><small class="muted">${esc(u.email)}</small></span></div>
    <div class="row"><button class="btn sm" id="areconnect">${ic('repeat')} Reconnect Google</button><span class="small muted">Use this if Calendar or Drive says it needs permission again.</span><span class="sp"></span><button class="btn sm dan" id="asignout">Sign out</button></div></section>`;
}
function bindAccount(root) {
  const P = window.AtriumPlatform; if (!P) return;
  const si = F.$('#asignin', root); if (si) si.onclick = F.signIn;
  const rc = F.$('#areconnect', root); if (rc) rc.onclick = async () => { try { P.clearToken(); await P.googleToken(true); F.GCal && F.GCal.set({ err: '' }); F.Backup && F.Backup.set({ driveErr: '' }); F.toast('Google reconnected', 'check'); F.GCal && F.GCal.sync({ manual: true }); } catch (e) { F.toast(F.MCP.msg(e, 'Google')); } };
  const so = F.$('#asignout', root); if (so) so.onclick = e => { const b = e.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again to sign out'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = 'Sign out'; } }, 4000); return; } F.signOut(); };
}
F.signIn = async () => {
  const P = window.AtriumPlatform;
  try { const u = await P.signIn(); F.ls.set('localOnly', false); F.closeLayer(); F.toast('Signed in as ' + (u.email || u.name), 'check'); await F.Sync.start(); F.renderView(true); }
  catch (e) { const m = String((e && (e.message || e.code)) || ''); if (/cancel|closed|12501|16:/i.test(m)) return; F.toast('Sign-in didn’t work: ' + m.slice(0, 160)); }
};
F.signOut = async () => {
  const P = window.AtriumPlatform; await P.signOut();
  try { for (const k of Object.keys(localStorage)) if (/^(folio|atrium):/.test(k)) localStorage.removeItem(k); } catch {}
  location.reload();
};
F.welcome = () => {
  if (F.$('.welcome')) return;
  const m = F.modal(`<div class="welcome" style="display:grid;gap:16px;justify-items:center;text-align:center;padding:10px 4px">
    <span class="logo" style="width:64px;height:64px;border-radius:18px;font-size:30px">A</span>
    <h3 style="font-size:26px;justify-content:center">Welcome to Atrium</h3>
    <p class="muted" style="margin:0;max-width:360px">Notes, tasks, calendar and habits in one place. Sign in with Google to sync your phone and computer, keep backups in Drive and connect Google Calendar.</p>
    <button class="btn pri" id="wsign" style="height:48px;padding:0 22px;font-size:16px">${ic('user')} Continue with Google</button>
    <button class="btn ghost sm" id="wlocal">Use without an account on this device</button></div>`);
  m.parentElement.onmousedown = null;
  F.$('#wsign', m).onclick = F.signIn;
  F.$('#wlocal', m).onclick = () => { F.ls.set('localOnly', true); F.closeLayer(); };
};

/* ---------- trash ---------- */
V.trash = root => {
  const items = S.trash().sort((a, b) => b.deletedAt - a.deletedAt);
  const label = { note: 'Note', task: 'Task', event: 'Event', folder: 'Folder', habit: 'Habit' };
  root.innerHTML = items.length ? `<div style="max-width:820px"><div class="row" style="margin-bottom:12px"><span class="muted small">${items.length} item${items.length > 1 ? 's' : ''}. Restore anything, or empty the trash to free space.</span><span class="sp"></span><button class="btn sm dan" id="tempty">${ic('trash')} Empty trash</button></div>
    ${items.map(it => `<div class="tr" style="cursor:default"><span class="chip out">${esc(label[it.kind])}</span><div class="bd"><div class="tt">${esc(it.title || it.name || 'Untitled')}</div><div class="mt">Deleted ${esc(D.rel(it.deletedAt))}</div></div><button class="btn sm" data-rs="${it.id}">Restore</button><button class="ib sm" data-pg="${it.id}" aria-label="Delete forever">${ic('x')}</button></div>`).join('')}</div>` : F.emptyArt('Trash is empty', 'Deleted notes, tasks and events land here so you can bring them back.');
  root.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { S.restore(b.dataset.rs); F.toast('Restored', 'reset'); });
  root.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => S.purge(b.dataset.pg));
  const te = F.$('#tempty', root); if (te) te.onclick = () => { items.forEach(it => S.purge(it.id)); F.toast('Trash emptied', 'trash'); };
};

/* ---------- sample content ---------- */
function seed(force) {
  if (!force && S.settings.seeded) return;
  if (!force && window.ATRIUM_CONFIG && window.ATRIUM_CONFIG.sample === false) {
    const Pb = (h, t = 'p', x = {}) => ({ id: F.uid('b'), t, h, ...x });
    S.set({ seeded: true, sampleCleared: true });
    S.items.set('welcome', { id: 'welcome', kind: 'note', title: 'Welcome to Atrium', icon: 'star', pinned: true, tags: [], folderId: null, cover: { g: 8 }, created: Date.now(), updated: Date.now(), blocks: [
      Pb('This page is a quick tour. Edit it or delete it whenever you like.', 'callout'),
      Pb('Capture anything', 'h2'), Pb('Tap <b>+</b> and type in plain language: <code>Call Sam fri 3pm #admin !high</code> becomes a task with a date, time, tag and priority.'),
      Pb('Write with blocks', 'h2'), Pb('Type <b>/</b> for headings, to-dos, tables, toggles and images. Type <b>[[</b> to link another note, a folder or a task.'),
      Pb('Try ticking this', 'todo'), Pb('Browse 67 templates from New → From a template', 'todo'),
      Pb('Make it yours', 'h2'), Pb('Appearance has 24 themes. Preferences connects Google Calendar. Export & import turns on automatic backups to Google Drive.')
    ] });
    F.Sync.mark('welcome'); S.emit(); return;
  }
  const td = D.today(), d = n => D.add(td, n), ago = n => Date.now() - n * 864e5;
  const s = { sample: true };
  const P = (h, t = 'p', x = {}) => ({ id: F.uid('b'), t, h, ...x });
  const tags = [['design', '#5b5bd6'], ['writing', '#e93d82'], ['admin', '#64748b'], ['health', '#2fb27a'], ['ideas', '#f0a020'], ['errands', '#12a594']];
  const tl = F.clone(S.settings.tags); for (const [n, c] of tags) if (!tl.find(t => t.name === n)) tl.push({ name: n, color: c, sample: true });
  S.set({ tags: tl, seeded: true, sampleCleared: false });
  const put = it => { it.created = it.created || ago(6); S.items.set(it.id, { ...it, updated: Date.now() }); F.Sync.mark(it.id); };
  put({ id: 's_f_studio', kind: 'folder', name: 'Studio', icon: 'briefcase', color: '#3e8bff', parentId: null, order: 1, desc: 'Client work and the business', ...s });
  put({ id: 's_f_web', kind: 'folder', name: 'Website relaunch', icon: 'rocket', color: '#f76b15', parentId: 's_f_studio', order: 2, desc: 'New site for Harbour & Co', due: d(18), ...s });
  put({ id: 's_f_home', kind: 'folder', name: 'Personal', icon: 'home', color: '#2fb27a', parentId: null, order: 3, desc: 'Life admin, health and plans', ...s });
  put({ id: 's_f_learn', kind: 'folder', name: 'Learning', icon: 'cap', color: '#a36bf0', parentId: null, order: 4, desc: 'Courses, books and practice', ...s });
  const T = (id, title, x) => put({ id: 's_t_' + id, kind: 'task', title, status: 'todo', priority: 0, tags: [], subtasks: [], desc: '', order: Date.now() + Math.random() * 1000, ...x, ...s });
  T('hero', 'Finalise homepage hero copy', { due: td, time: '10:00', dur: 60, priority: 3, status: 'doing', folderId: 's_f_web', tags: ['writing'], start: d(-3), noteId: 's_n_brief', subtasks: [{ id: 'a', text: 'Three headline options', done: true }, { id: 'b', text: 'Pick one with Mei', done: false }, { id: 'c', text: 'Write supporting line', done: false }] });
  T('wire', 'Review mobile wireframes', { due: td, time: '14:30', dur: 45, priority: 2, status: 'review', folderId: 's_f_web', tags: ['design'], start: d(-5) });
  T('invoice', 'Send November invoice', { due: d(-1), priority: 3, folderId: 's_f_studio', tags: ['admin'], remind: 0, time: '09:00' });
  T('groceries', 'Groceries: oat milk, eggs, basil', { due: td, folderId: 's_f_home', tags: ['errands'] });
  T('plants', 'Water the plants', { due: td, rec: { f: 'daily', n: 3 }, recAnchor: td, folderId: 's_f_home' });
  T('ia', 'Sitemap and navigation', { due: d(2), start: d(-2), status: 'doing', priority: 2, folderId: 's_f_web', tags: ['design'] });
  T('cms', 'Set up CMS collections', { due: d(9), start: d(4), folderId: 's_f_web' });
  T('photos', 'Brief the photographer', { due: d(1), time: '16:00', priority: 2, folderId: 's_f_web', tags: ['admin'] });
  T('launch', 'Launch day checklist', { due: d(18), folderId: 's_f_web', priority: 3, subtasks: [{ id: 'a', text: 'Redirects mapped', done: false }, { id: 'b', text: 'Analytics verified', done: false }, { id: 'c', text: 'Announcement post', done: false }] });
  T('qa', 'Cross-browser QA pass', { due: d(15), start: d(12), folderId: 's_f_web' });
  T('tax', 'Book a call with the accountant', { due: d(-2), folderId: 's_f_studio', tags: ['admin'] });
  T('dentist', 'Confirm dentist appointment', { due: d(3), folderId: 's_f_home', tags: ['health'] });
  T('course', 'Finish lesson 4 of the typography course', { due: d(5), folderId: 's_f_learn', tags: ['design'] });
  T('review', 'Weekly review', { due: d((7 - D.dow(td)) % 7), time: '18:00', rec: { f: 'weekly', n: 1, days: [0] }, recAnchor: d((7 - D.dow(td)) % 7), tags: ['writing'] });
  T('rent', 'Pay rent', { due: D.key(new Date(D.parse(td).getFullYear(), D.parse(td).getMonth() + 1, 1)), rec: { f: 'monthly', n: 1 }, priority: 2, folderId: 's_f_home', tags: ['admin'] });
  T('gift', 'Ideas for Mum’s birthday gift', { tags: ['ideas'] });
  T('podcast', 'Listen to the episode Sam recommended', {});
  T('logo', 'Export logo files', { status: 'done', completedAt: Date.now() - 3 * 3600e3, due: td, folderId: 's_f_web', tags: ['design'] });
  T('mood', 'Moodboard round two', { status: 'done', completedAt: ago(1), due: d(-1), folderId: 's_f_web', tags: ['design'] });
  T('kickoff', 'Kickoff notes sent to client', { status: 'done', completedAt: ago(3), due: d(-3), folderId: 's_f_web' });
  T('bike', 'Pump bike tyres', { status: 'done', completedAt: ago(2), folderId: 's_f_home' });
  T('read', 'Read chapter 2', { status: 'done', completedAt: ago(4), folderId: 's_f_learn' });
  const E = (id, title, x) => put({ id: 's_e_' + id, kind: 'event', title, allDay: false, color: null, folderId: null, ...x, ...s });
  E('brunch', 'Brunch with Mei', { date: td, start: '11:30', end: '13:00', location: 'Tiong Bahru', folderId: 's_f_home' });
  E('gym', 'Gym', { date: td, start: '17:30', end: '18:30', rec: { f: 'weekly', n: 1 }, color: '#2fb27a' });
  E('checkin', 'Client check-in', { date: D.add(D.sow(td, 1), 7), start: '10:00', end: '10:30', rec: { f: 'weekly', n: 1 }, folderId: 's_f_web', remind: 10, location: 'Video call' });
  E('review', 'Design review', { date: d(4), start: '14:00', end: '15:00', folderId: 's_f_web' });
  E('dentist', 'Dentist', { date: d(5), start: '16:30', end: '17:15', color: '#e93d82', remind: 60 });
  E('dinner', 'Team dinner', { date: d(6), start: '19:00', end: '21:00', color: '#f0a020', location: 'Keong Saik' });
  E('launch', 'Launch', { date: d(18), allDay: true, folderId: 's_f_web', color: '#f76b15' });
  const wl = (id, k) => `<a class="wl" data-id="${id}" data-k="${k}">x</a>`;
  put({ id: 's_n_welcome', kind: 'note', title: 'Welcome to Atrium', icon: 'star', pinned: true, fav: true, tags: [], folderId: null, cover: { g: 8 }, created: ago(6), blocks: [
    P('Atrium keeps notes, tasks, events and habits in one calm place, synced to your account. This page is a quick tour you can edit or delete.', 'callout'),
    P('Capture anything fast', 'h2'), P('Press <b>Q</b> anywhere, or use the box on Home. Atrium reads plain language, so <code>Call Sam fri 3pm #admin !high @Studio</code> becomes a task with a date, time, tag, priority and folder.'),
    P('Write with blocks', 'h2'), P('Type <b>/</b> for headings, to-dos, toggles, tables, callouts, code, images and files. Type <b>[[</b> to link to another note, a folder or a task, like the ' + wl('s_n_brief', 'n') + ' or the ' + wl('s_f_web', 'f') + ' folder.'),
    P('Try ticking this', 'todo', { ck: false }), P('Select text to bold it, highlight it, or turn it into a task', 'todo', { ck: true }), P('Drag the ⋮⋮ handle to reorder blocks', 'todo'),
    P('See your work every way', 'h2'), P('Every task list can switch between List, Board, Table, Calendar, Timeline and Gallery views from the tabs at the top right.'),
    { id: F.uid('b'), t: 'table', rows: [['Shortcut', 'What it does'], ['Q', 'Quick add'], ['⌘K', 'Search everything'], ['N', 'New note'], ['[', 'Hide the sidebar']] },
    { id: F.uid('b'), t: 'toggle', h: 'Make it look like yours', body: 'Open Appearance for 24 themes across minimal, pastel, dark and editorial styles, then adjust the accent, fonts, roundness, density and texture.' },
    P('Take it anywhere', 'h2'), P('Export & import turns notes, tasks or your schedule into PDF, Word, HTML, Markdown, CSV, JSON or calendar files, with 18 page styles.')
  ].map(b => ({ ...b, h: b.h && b.h.replace(/>x<\/a>/g, '>link</a>') })) });
  put({ id: 's_n_brief', kind: 'note', title: 'Relaunch brief', icon: 'rocket', folderId: 's_f_web', tags: ['design', 'writing'], cover: { g: 3 }, created: ago(5), blocks: [
    P('Harbour & Co want a site that feels as warm as their shop and makes booking a table take under a minute.', 'callout'),
    P('Goals', 'h2'), P('Online bookings up 30% by March', 'ul'), P('Menu updates without calling us', 'ul'), P('Page speed score above 90 on mobile', 'ul'),
    P('Milestones', 'h2'), { id: F.uid('b'), t: 'table', rows: [['Milestone', 'Owner', 'Date'], ['Wireframes signed off', 'Mei', D.short(d(1))], ['Copy final', 'You', D.short(td)], ['Build complete', 'Arjun', D.short(d(12))], ['Launch', 'Everyone', D.short(d(18))]] },
    P('Open questions', 'h2'), P('Do they want online ordering in phase one?', 'todo'), P('Who owns photography rights?', 'todo', { ck: true }),
    P('Related: ' + wl('s_n_kickoff', 'n') + ' and the task ' + wl('s_t_hero', 't') + '.')
  ].map(b => ({ ...b, h: b.h && b.h.replace(/>x<\/a>/g, '>link</a>') })) });
  put({ id: 's_n_kickoff', kind: 'note', title: 'Kickoff with Harbour & Co', icon: 'user', folderId: 's_f_web', tags: [], created: ago(4), blocks: [
    P('Attendees', 'h3'), P('Lena (owner), Mei (design), Arjun (dev), me', 'ul'),
    P('Notes', 'h3'), P('They love the current logo, but the website feels “like a parking lot”. Most bookings come by phone between 4 and 6pm.'),
    P('Decisions', 'h3'), P('Keep the logo, refresh colours', 'ul'), P('Launch before the Lunar New Year rush', 'ul'),
    P('Action items', 'h3'), P(wl('s_t_photos', 't'), 'todo'), P('Share moodboard round two', 'todo', { ck: true })
  ].map(b => ({ ...b, h: b.h && b.h.replace(/>x<\/a>/g, '>link</a>') })) });
  put({ id: 's_n_ideas', kind: 'note', title: 'Ideas inbox', icon: 'bulb', folderId: null, tags: ['ideas'], created: ago(3), blocks: [P('Small ideas worth keeping. Promote the good ones to tasks.', 'quote'), P('A newsletter for past clients with one useful tip a month', 'ul'), P('Template pack for café websites', 'ul'), P('Teach a weekend workshop on type pairing', 'ul'), P('Sunday walk-and-plan ritual', 'ul')] });
  put({ id: 's_n_reading', kind: 'note', title: 'Reading list', icon: 'book', folderId: 's_f_learn', tags: [], created: ago(8), blocks: [P('Now', 'h3'), P('Thinking with Type, Ellen Lupton', 'todo'), P('Next', 'h3'), P('Four Thousand Weeks, Oliver Burkeman', 'todo'), P('The Elements of Typographic Style, Robert Bringhurst', 'todo'), P('Finished', 'h3'), P('Show Your Work, Austin Kleon', 'todo', { ck: true })] });
  put({ id: 's_n_trip', kind: 'note', title: 'Kyoto in spring', icon: 'plane', folderId: 's_f_home', tags: [], cover: { g: 9 }, created: ago(2), blocks: [P('Itinerary', 'h2'), { id: F.uid('b'), t: 'table', rows: [['Day', 'Plan', 'Booked'], ['1', 'Arrive, walk Philosopher’s Path', 'Hotel'], ['2', 'Fushimi Inari at sunrise, Nishiki market', ''], ['3', 'Arashiyama, tea ceremony', 'Tea']] }, P('Packing', 'h2'), P('Passport', 'todo', { ck: true }), P('Rail pass', 'todo'), P('Comfortable shoes', 'todo')] });
  const H = (id, name, color, target, pat) => { const log = {}; for (let i = 0; i < 70; i++) if (pat(i)) log[d(-i)] = 1; put({ id: 's_h_' + id, kind: 'habit', name, color, target, log, order: Date.now() + id.length, ...s }); };
  H('read', 'Read 20 pages', '#a36bf0', 7, i => i > 0 && (i % 9 !== 4) && i < 60);
  H('walk', 'Walk 8,000 steps', '#2fb27a', 5, i => (i * 7) % 5 !== 1);
  H('phone', 'No phone after 11pm', '#3e8bff', 6, i => i > 0 && i % 4 !== 2 && i < 40);
  const fid = 'focus_' + td.slice(0, 7); if (!S.get(fid)) put({ id: fid, kind: 'focuslog', sessions: [-1, -1, -2, -3, -3, -4, -5].map((k, j) => ({ d: d(k), m: j % 3 ? 25 : 50, t: j % 2 ? 's_t_hero' : null, at: ago(-k) })), ...s });
  S.emit();
}

/* ---------- boot ---------- */
F.afterLoad = (localOnly, empty, noSeed) => {
  if (!noSeed && !S.settings.seeded && !S.all('note').length && !S.all('task').length) seed();
  const w = S.get('s_n_welcome'); if (w && /Folio/.test(JSON.stringify([w.title, w.blocks]))) { w.title = w.title.replace(/Folio/g, 'Atrium'); w.blocks = JSON.parse(JSON.stringify(w.blocks).replace(/Folio/g, 'Atrium')); S.put(w, true); }
  F.applyTheme(); renderAll(true); F.checkReminders();
  setTimeout(() => F.Backup && F.Backup.check(), 8000);
  if (F.GCal && F.GCal.cfg().on && F.GCal.cfg().auto) setTimeout(() => F.GCal.sync(), 4000);
};
S.loadLocal();
F.applyTheme();
new MutationObserver(() => F.applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => F.applyTheme());
F.st.route = (location.hash.slice(1)) || S.settings.defaultView || 'home';
if (F.st.route.startsWith('n-')) F.st.noteId = F.st.route.slice(2);
renderAll(true);
F.Sync.start();
setInterval(() => { if (F.st.route === 'home' && !typing()) F.renderView(); }, 60000);
/* ---------- phone integration ---------- */
{
  const P = window.AtriumPlatform;
  if (P) {
    P.onBack(() => {
      if (F.$('#layer').innerHTML) return F.closeLayer();
      if (F._pop) return F.closePop();
      if (F.st.sel) return F.closeDrawer();
      if (F.$('#side').classList.contains('open')) { F.$('#side').classList.remove('open'); F.$('#scrim').classList.remove('open'); return; }
      if (F.st.route.startsWith('n-') && F.Editor.root) { F.Editor.unmount(); return F.go('notes'); }
      if (F.st.route !== 'home') return F.go('home');
      P.exitApp();
    });
    P.onNotificationTap(x => { const [k, id] = String(x.open || '').split(':'); if (k === 'task' && S.get(id)) F.openTask(id); else if (k === 'event' && S.get(id)) F.editEvent(id); });
    P.onResume(() => { F.checkReminders(); if (F.st.route === 'home') F.renderView(); });
  }
}
}
