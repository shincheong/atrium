/* Atrium block editor: slash commands, markdown shortcuts, [[links]], inline toolbar, attachments */
{
const F = window.F, S = F.S, D = F.D;
const E = F.Editor = { noteId: null, lastSaved: 0 };
const TEXT = ['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'callout', 'code', 'toggle'];
const LIST = ['ul', 'ol', 'todo'];
const PH = { p: "Write, or press '/' for blocks and '[[' to link", h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3', ul: 'List', ol: 'List', todo: 'To-do', quote: 'Quote', callout: 'Callout', code: 'Code', toggle: 'Toggle heading' };
E.BLOCKS = [
  { t: 'p', label: 'Text', icon: 'type', sub: 'Plain paragraph', k: 'text paragraph' },
  { t: 'h1', label: 'Heading 1', icon: 'h1', sub: 'Big section title', k: 'heading title h1' },
  { t: 'h2', label: 'Heading 2', icon: 'h2', sub: 'Medium heading', k: 'heading h2 subtitle' },
  { t: 'h3', label: 'Heading 3', icon: 'h3', sub: 'Small heading', k: 'heading h3' },
  { t: 'todo', label: 'To-do list', icon: 'tasks', sub: 'Checkboxes', k: 'todo checkbox check task' },
  { t: 'ul', label: 'Bulleted list', icon: 'list', sub: 'Simple bullets', k: 'bullet list ul' },
  { t: 'ol', label: 'Numbered list', icon: 'ol', sub: '1, 2, 3', k: 'numbered ordered list ol' },
  { t: 'toggle', label: 'Toggle', icon: 'toggle', sub: 'Hide details inside', k: 'toggle collapse fold details' },
  { t: 'quote', label: 'Quote', icon: 'quote', sub: 'Pull quote', k: 'quote blockquote' },
  { t: 'callout', label: 'Callout', icon: 'bulb', sub: 'Highlighted note', k: 'callout info tip warning' },
  { t: 'code', label: 'Code', icon: 'code', sub: 'Monospace block', k: 'code snippet pre' },
  { t: 'table', label: 'Table', icon: 'table', sub: 'Simple grid', k: 'table grid' },
  { t: 'divider', label: 'Divider', icon: 'divider', sub: 'Horizontal rule', k: 'divider line hr rule' },
  { t: 'image', label: 'Image', icon: 'image', sub: 'Upload a picture', k: 'image picture photo upload' },
  { t: 'file', label: 'File attachment', icon: 'clip', sub: 'PDF, text, video…', k: 'file attachment pdf upload' },
  { t: 'bookmark', label: 'Web bookmark', icon: 'link', sub: 'Link card', k: 'bookmark link url web' },
  { t: 'task', label: 'New task', icon: 'check', sub: 'Create a linked task', k: 'task todo action' },
  { t: 'date', label: 'Today’s date', icon: 'cal', sub: 'Insert date', k: 'date today now' }
];
const bid = () => F.uid('b');

/* ---------- note helpers used across the app ---------- */
F.noteText = n => (n.blocks || []).map(b => b.t === 'table' ? (b.rows || []).flat().map(F.plain).join(' ') : F.plain(b.h) + (b.body ? ' ' + F.plain(b.body) : '') + (b.cap ? ' ' + b.cap : '')).join('\n');
F.noteLinks = n => { const out = []; const re = /class="wl" data-id="([\w.:-]+)" data-k="(\w)"/g; for (const b of n.blocks || []) { let m; const s = (b.h || '') + (b.body || ''); while ((m = re.exec(s))) out.push({ id: m[1], k: m[2] }); } return out; };
F.excerpt = n => F.noteText(n).replace(/\s+/g, ' ').trim().slice(0, 160);

/* ---------- templates ---------- */
const P = (h, t = 'p', x = {}) => ({ id: bid(), t, h: F.esc(h), ...x });
F.TEMPLATES = [
  { id: 'blank', name: 'Blank page', icon: 'note', blocks: () => [P('')] },
  { id: 'meeting', name: 'Meeting notes', icon: 'user', blocks: () => [P('Attendees', 'h3'), P('', 'ul'), P('Agenda', 'h3'), P('', 'ol'), P('Notes', 'h3'), P(''), P('Decisions', 'h3'), P('', 'ul'), P('Action items', 'h3'), P('', 'todo')] },
  { id: 'journal', name: 'Daily journal', icon: 'sun', blocks: () => [P('Grateful for', 'h3'), P('', 'ul'), P('Top three for today', 'h3'), P('', 'todo'), P('', 'todo'), P('', 'todo'), P('Notes', 'h3'), P(''), P('How did today go?', 'callout')] },
  { id: 'brief', name: 'Project brief', icon: 'rocket', blocks: () => [P('Why this matters, in two sentences.', 'callout'), P('Goals', 'h2'), P('', 'ul'), P('Scope', 'h2'), P('In', 'h3'), P('', 'ul'), P('Out', 'h3'), P('', 'ul'), P('Milestones', 'h2'), { id: bid(), t: 'table', rows: [['Milestone', 'Owner', 'Date'], ['', '', ''], ['', '', '']] }, P('Risks', 'h2'), P('', 'ul')] },
  { id: 'weekly', name: 'Weekly review', icon: 'cal', blocks: () => [P('Wins', 'h2'), P('', 'ul'), P('What got stuck', 'h2'), P('', 'ul'), P('Lessons', 'h2'), P(''), P('Next week’s priorities', 'h2'), P('', 'todo'), P('', 'todo'), P('', 'todo')] },
  { id: 'reading', name: 'Reading notes', icon: 'book', blocks: () => [P('Author · Year', 'quote'), P('Summary', 'h2'), P(''), P('Key ideas', 'h2'), P('', 'ol'), P('Quotes', 'h2'), P('', 'quote'), P('How I’ll use this', 'h2'), P('')] },
  { id: 'cornell', name: 'Cornell notes', icon: 'cap', blocks: () => [P('Topic', 'h1'), { id: bid(), t: 'table', rows: [['Cues & questions', 'Notes'], ['', ''], ['', ''], ['', '']] }, P('Summary', 'h3'), P('')] },
  { id: 'decision', name: 'Decision log', icon: 'flag', blocks: () => [P('Decision', 'h2'), P(''), P('Context', 'h2'), P(''), P('Options considered', 'h2'), { id: bid(), t: 'toggle', h: 'Option A', body: 'Pros, cons' }, { id: bid(), t: 'toggle', h: 'Option B', body: 'Pros, cons' }, P('Outcome & owner', 'h2'), P('')] },
  { id: 'trip', name: 'Trip planner', icon: 'plane', blocks: () => [P('Itinerary', 'h2'), { id: bid(), t: 'table', rows: [['Day', 'Plan', 'Booked'], ['1', '', ''], ['2', '', ''], ['3', '', '']] }, P('Packing', 'h2'), P('Passport', 'todo'), P('Chargers', 'todo'), P('', 'todo'), P('Budget', 'h2'), P('')] }
];
F.userTemplates = () => S.all('template');

/* ---------- rendering ---------- */
function blockEl(b) {
  const el = document.createElement('div');
  el.className = 'bk ' + b.t + (b.ck ? ' dn' : '') + (b.open ? ' open' : '');
  el.dataset.id = b.id || bid(); el.dataset.t = b.t;
  if (b.ind) el.style.setProperty('--ind', b.ind);
  if (b.c) el.style.setProperty('--c', b.c), el.dataset.c = b.c;
  const hd = `<div class="hd" contenteditable="false"><button class="add" tabindex="-1" aria-label="Add block">${F.ic('plus')}</button><button class="gr" tabindex="-1" aria-label="Block menu" draggable="true">${F.ic('grip')}</button></div>`;
  const bc = (html, ph) => `<div class="bc" contenteditable="true" spellcheck="true" data-ph="${F.esc(ph || '')}">${F.sanitize(html || '')}</div>`;
  let inner = '';
  switch (b.t) {
    case 'ul': case 'ol': inner = `<div class="lm" contenteditable="false"></div>${bc(b.h, PH[b.t])}`; break;
    case 'todo': inner = `<div class="lm" contenteditable="false"><button class="ck sq ${b.ck ? 'on' : ''}" tabindex="-1" aria-label="Toggle done">${F.ic('check')}</button></div>${bc(b.h, PH.todo)}`; break;
    case 'callout': inner = `<div class="lm" contenteditable="false">${F.ic('bulb')}</div>${bc(b.h, PH.callout)}`; break;
    case 'toggle': inner = `<div class="lm" contenteditable="false">${F.ic('chev-r')}</div><div class="tw2">${bc(b.h, PH.toggle)}<div class="tbody" contenteditable="true">${F.sanitize(b.body || '')}</div></div>`; break;
    case 'divider': inner = `<div class="bc" tabindex="0"></div>`; break;
    case 'image': inner = `<figure><img alt="${F.esc(b.cap || b.att?.name || 'Image')}" src="${F.esc(F.attUrl(b.att || {}))}"><figcaption contenteditable="true">${F.esc(b.cap || '')}</figcaption></figure>`; break;
    case 'file': { const a = b.att || {}; inner = `<a class="fcard" href="${a.drive ? F.esc(F.attUrl(a)) : '#'}" target="_blank" rel="noopener" data-bid="${F.esc(a.bid || '')}" contenteditable="false"><span class="fi">${F.ic('clip')}</span><span style="flex:1;min-width:0"><b>${F.esc(a.name || 'File')}</b><small>${F.esc((a.type || '').split('/').pop() || 'file')} · ${F.fmtSize(a.size || 0)}</small></span>${F.ic('download')}</a>`; break; }
    case 'bookmark': { const u = /^https?:\/\//.test(b.url || '') ? b.url : ''; let host = ''; try { host = new URL(u).host; } catch {} inner = `<a class="fcard" href="${F.esc(u || '#')}" target="_blank" rel="noopener" contenteditable="false"><span class="fi">${F.ic('globe')}</span><span style="flex:1;min-width:0"><b>${F.esc(b.h ? F.plain(b.h) : host || 'Link')}</b><small>${F.esc(u)}</small></span>${F.ic('arrow-r')}</a>`; break; }
    case 'table': { const rows = b.rows && b.rows.length ? b.rows : [['', ''], ['', '']]; inner = `<div class="tbx"><table><tbody>${rows.map(r => `<tr>${r.map(c => `<td contenteditable="true">${F.sanitize(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="tbt" contenteditable="false"><button class="btn sm ghost" data-tb="row">${F.ic('plus')} Row</button><button class="btn sm ghost" data-tb="col">${F.ic('plus')} Column</button><button class="btn sm ghost" data-tb="delrow">Remove row</button><button class="btn sm ghost" data-tb="delcol">Remove column</button></div></div>`; break; }
    default: inner = bc(b.h, PH[b.t]);
  }
  el.innerHTML = hd + inner;
  return el;
}
function readBlock(el) {
  const t = el.dataset.t, b = { id: el.dataset.id, t };
  const ind = +el.style.getPropertyValue('--ind') || 0; if (ind) b.ind = ind;
  if (el.dataset.c) b.c = el.dataset.c;
  const bc = el.querySelector(':scope > .bc, :scope > .tw2 > .bc');
  if (TEXT.includes(t)) b.h = t === 'code' ? F.esc(bc.innerText.replace(/\n$/, '')) : F.sanitize(bc.innerHTML);
  if (t === 'todo') b.ck = el.classList.contains('dn');
  if (t === 'toggle') { b.body = F.sanitize(el.querySelector('.tbody').innerHTML); b.open = el.classList.contains('open'); }
  if (t === 'image' || t === 'file') { const old = E.cache[b.id] || {}; b.att = old.att; if (t === 'image') b.cap = el.querySelector('figcaption').textContent; }
  if (t === 'bookmark') { const old = E.cache[b.id] || {}; b.url = old.url; b.h = old.h; }
  if (t === 'table') b.rows = [...el.querySelectorAll('tr')].map(tr => [...tr.children].map(td => F.sanitize(td.innerHTML)));
  return b;
}

/* ---------- mount ---------- */
E.cache = {};
E.mount = (root, note) => {
  E.unmount();
  E.root = root; E.noteId = note.id; E.cache = {};
  const blocks = note.blocks && note.blocks.length ? note.blocks : [{ id: bid(), t: 'p', h: '' }];
  blocks.forEach(b => { E.cache[b.id] = b; root.appendChild(blockEl(b)); });
  refresh();
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', onKey);
  root.addEventListener('paste', onPaste);
  root.addEventListener('click', onClick);
  root.addEventListener('dragstart', onDragStart);
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('drop', onDrop);
  root.addEventListener('dragend', clearDrop);
  document.addEventListener('selectionchange', onSel);
  E.lastSaved = note.updated; E.lastStr = JSON.stringify(note.blocks || []);
};
E.unmount = () => {
  if (E.root) { E.flush(); document.removeEventListener('selectionchange', onSel); }
  E.root = null; E.noteId = null; hideTb(); closeSug();
};
E.focused = () => E.root && E.root.contains(document.activeElement);
const blocksOf = () => [...E.root.children].filter(x => x.classList.contains('bk'));
const save = F.debounce(() => E.flush(), 450);
E.flush = () => {
  if (!E.root || !E.noteId) return;
  const n = S.get(E.noteId); if (!n) return;
  const blocks = blocksOf().map(readBlock);
  const s1 = JSON.stringify(blocks);
  if (s1 === JSON.stringify(n.blocks || [])) return;
  blocks.forEach(b => E.cache[b.id] = b);
  n.blocks = blocks; n.links = F.noteLinks(n).map(l => l.id);
  S.put(n); E.lastSaved = n.updated; E.lastStr = s1;
};
function refresh() {
  const bs = blocksOf();
  let cnt = {};
  bs.forEach(el => {
    el.classList.toggle('only', bs.length === 1);
    const ind = +el.style.getPropertyValue('--ind') || 0;
    if (el.dataset.t === 'ol') { for (const k in cnt) if (+k > ind) delete cnt[k]; cnt[ind] = (cnt[ind] || 0) + 1; el.querySelector('.lm').textContent = cnt[ind] + '.'; }
    else if (!(LIST.includes(el.dataset.t) && ind > 0)) cnt = {};
  });
  F.$$('a.wl', E.root).forEach(a => { a.contentEditable = 'false'; const it = S.get(a.dataset.id); a.classList.toggle('miss', !it || !!it.deletedAt); if (it) a.textContent = it.title || it.name || 'Untitled'; });
}

/* ---------- caret helpers ---------- */
const sel = () => getSelection();
const rng = () => { const s = sel(); return s.rangeCount ? s.getRangeAt(0) : null; };
const bcOf = node => { const el = node && (node.nodeType === 1 ? node : node.parentElement); return el && el.closest('.bc, .tbody, figcaption, td'); };
const bkOf = node => { const el = node && (node.nodeType === 1 ? node : node.parentElement); return el && el.closest('.bk'); };
function textBefore(el) { const r = rng(); if (!r) return ''; const p = r.cloneRange(); p.selectNodeContents(el); p.setEnd(r.startContainer, r.startOffset); return p.toString(); }
function atStart(el) { const r = rng(); return r && r.collapsed && textBefore(el).length === 0 && !beforeHasBr(el, r); }
function beforeHasBr(el, r) { const p = r.cloneRange(); p.selectNodeContents(el); p.setEnd(r.startContainer, r.startOffset); const d = document.createElement('div'); d.appendChild(p.cloneContents()); return !!d.querySelector('br,img,a.wl'); }
function atEnd(el) { const r = rng(); if (!r || !r.collapsed) return false; const p = r.cloneRange(); p.selectNodeContents(el); p.setStart(r.endContainer, r.endOffset); const d = document.createElement('div'); d.appendChild(p.cloneContents()); return d.textContent.length === 0 && !d.querySelector('a.wl,img'); }
function caretTo(el, start) { if (!el) return; el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(!!start); const s = sel(); s.removeAllRanges(); s.addRange(r); }
function caretAt(el, off) {
  el.focus(); const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, left = off;
  while ((n = w.nextNode())) { if (left <= n.length) { const r = document.createRange(); r.setStart(n, left); r.collapse(true); const s = sel(); s.removeAllRanges(); s.addRange(r); return; } left -= n.length; }
  caretTo(el, false);
}
function splitAfter(el) {
  const r = rng(); if (!r) return '';
  if (!r.collapsed) r.deleteContents();
  const tail = document.createRange(); tail.setStart(r.endContainer, r.endOffset); tail.setEnd(el, el.childNodes.length);
  const d = document.createElement('div'); d.appendChild(tail.extractContents());
  if (el.innerHTML === '<br>') el.innerHTML = '';
  return d.innerHTML.replace(/^<br>$/, '');
}
const editables = () => F.$$('.bc[contenteditable=true], .tbody, figcaption, td[contenteditable]', E.root).filter(x => x.offsetParent !== null);

/* ---------- block operations ---------- */
function insertAfter(ref, b, focus = true) { E.cache[b.id] = b; const el = blockEl(b); if (ref) ref.after(el); else E.root.appendChild(el); refresh(); if (focus) { const t = el.querySelector('.bc[contenteditable=true], figcaption, td'); t && caretTo(t, true); } save(); return el; }
function convert(el, t, extra = {}) {
  const old = readBlock(el); const b = { ...old, ...extra, t };
  if (!TEXT.includes(t)) delete b.h;
  if (t !== 'todo') delete b.ck;
  if (t === 'code' && old.h) b.h = F.esc(F.plain(old.h));
  const nel = blockEl(b); E.cache[b.id] = b; el.replaceWith(nel); refresh(); save();
  const f = nel.querySelector('.bc[contenteditable=true]'); if (f) caretTo(f, false);
  return nel;
}
E.addBlockAt = (el, t) => {
  if (t === 'image' || t === 'file') return pickFiles(el, t === 'image');
  if (t === 'bookmark') return askUrl(el);
  if (t === 'table') return insertAfter(el, { id: bid(), t: 'table', rows: [['', '', ''], ['', '', ''], ['', '', '']] });
  if (t === 'divider') { const d = insertAfter(el, { id: bid(), t: 'divider' }, false); return insertAfter(d, { id: bid(), t: 'p', h: '' }); }
};
function applyType(el, t) {
  const bc = el.querySelector('.bc');
  const empty = bc && !bc.textContent.trim() && !bc.querySelector('a.wl');
  if (t === 'task') return makeTask(el);
  if (t === 'date') { document.execCommand('insertText', false, D.long(D.today())); return; }
  if (['image', 'file', 'bookmark', 'table', 'divider'].includes(t)) {
    if (empty && el.dataset.t === 'p') { const prev = el.previousElementSibling; el.remove(); return E.addBlockAt(prev || null, t) || (refresh()); }
    return E.addBlockAt(el, t);
  }
  convert(el, t);
}
function makeTask(el) {
  const b = readBlock(el); const title = F.plain(b.h).trim() || 'New task';
  const t = S.create('task', { title, noteId: E.noteId, folderId: (S.get(E.noteId) || {}).folderId || null });
  const nb = { id: b.id, t: 'todo', h: `<a class="wl" data-id="${t.id}" data-k="t">${F.esc(title)}</a>`, ck: false };
  const nel = blockEl(nb); el.replaceWith(nel); refresh(); save();
  F.toast('Task created and linked to this note', 'check', [{ label: 'Open', fn: () => F.openTask(t.id) }]);
}
function pickFiles(after, imgOnly) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; if (imgOnly) inp.accept = 'image/*';
  inp.onchange = () => uploadInto([...inp.files], after); inp.click();
}
async function uploadInto(files, after) {
  let ref = after;
  for (const f of files) {
    F.toast('Uploading ' + f.name + '…', 'upload');
    try {
      const att = await F.upload(f);
      ref = insertAfter(ref, { id: bid(), t: F.isImg(att) ? 'image' : 'file', att }, false);
      const n = S.get(E.noteId); if (n) { n.attachments = [...(n.attachments || []), att]; }
    } catch (e) { F.toast(e.message || 'Upload failed'); }
  }
  save();
}
function askUrl(after) {
  const m = F.modal(`<h3>${F.ic('link')} Add a web bookmark</h3><label class="fld">Link<input class="inp" id="bu" placeholder="https://…" autofocus></label><label class="fld">Title (optional)<input class="inp" id="bt"></label><div class="mf"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Add</button></div>`);
  m.querySelector('[data-x]').onclick = F.closeLayer;
  const ok = () => { let u = m.querySelector('#bu').value.trim(); if (u && !/^https?:\/\//.test(u)) u = 'https://' + u; if (!u) return; F.closeLayer(); insertAfter(after, { id: bid(), t: 'bookmark', url: u, h: F.esc(m.querySelector('#bt').value.trim()) }, false); };
  m.querySelector('[data-ok]').onclick = ok; m.querySelector('#bu').onkeydown = e => e.key === 'Enter' && ok();
}

/* ---------- suggestion popup (slash menu and [[ link picker) ---------- */
let sug = null;
function openSug(mode, q, el) {
  const items = mode === 'slash' ? E.BLOCKS.filter(b => !q || (b.label + ' ' + b.k).toLowerCase().includes(q.toLowerCase())) : linkItems(q);
  if (!items.length) return closeSug();
  if (!sug || sug.mode !== mode) { closeSug(); sug = { mode, i: 0, el: document.createElement('div') }; sug.el.className = 'pop'; document.body.appendChild(sug.el); sug.el.addEventListener('mousedown', e => { e.preventDefault(); const b = e.target.closest('[data-i]'); if (b) { sug.i = +b.dataset.i; pickSug(); } }); }
  sug.q = q; sug.items = items; sug.block = el; sug.i = Math.min(sug.i, items.length - 1);
  sug.el.innerHTML = `<div class="ph2">${mode === 'slash' ? 'Blocks' : 'Link to'}</div>` + items.map((b, i) => `<button class="mi ${i === sug.i ? 'on' : ''}" data-i="${i}"><span class="mib">${F.ic(b.icon)}</span><span style="flex:1">${F.esc(b.label)}<small>${F.esc(b.sub || '')}</small></span></button>`).join('');
  const r = rng(); const rect = r && (r.getClientRects()[0] || r.startContainer.parentElement?.getBoundingClientRect());
  if (rect) { let y = rect.bottom + 6; const h = sug.el.offsetHeight; if (y + h > innerHeight - 8) y = rect.top - h - 6; sug.el.style.left = Math.min(rect.left, innerWidth - sug.el.offsetWidth - 8) + 'px'; sug.el.style.top = Math.max(8, y) + 'px'; }
  const on = sug.el.querySelector('.mi.on'); on && on.scrollIntoView({ block: 'nearest' });
}
function closeSug() { if (sug) { sug.el.remove(); sug = null; } }
function linkItems(q) {
  const ql = (q || '').toLowerCase();
  const out = [];
  for (const n of S.all('note')) if (n.id !== E.noteId && (n.title || 'Untitled').toLowerCase().includes(ql)) out.push({ id: n.id, k: 'n', label: n.title || 'Untitled', icon: n.icon || 'note', sub: 'Note', u: n.updated });
  for (const f of S.all('folder')) if (f.name.toLowerCase().includes(ql)) out.push({ id: f.id, k: 'f', label: f.name, icon: f.icon || 'folder', sub: 'Folder', u: f.updated });
  if (ql) for (const t of S.all('task')) if (t.title.toLowerCase().includes(ql)) out.push({ id: t.id, k: 't', label: t.title, icon: 'check', sub: 'Task', u: t.updated });
  out.sort((a, b) => b.u - a.u);
  const res = out.slice(0, 8);
  if (q && q.trim()) res.push({ create: true, label: `Create note “${q.trim()}”`, icon: 'plus', sub: 'New linked note' });
  return res;
}
function pickSug() {
  if (!sug) return;
  const it = sug.items[sug.i], mode = sug.mode, q = sug.q, el = sug.block;
  closeSug();
  const s = sel(); const n = (mode === 'slash' ? 1 : 2) + q.length;
  for (let i = 0; i < n; i++) s.modify('extend', 'backward', 'character');
  document.execCommand('delete');
  if (mode === 'slash') applyType(el, it.t);
  else {
    let id = it.id, k = it.k, label = it.label;
    if (it.create) { const cur = S.get(E.noteId) || {}; const nn = S.create('note', { title: q.trim(), folderId: cur.folderId || null, blocks: [{ id: bid(), t: 'p', h: '' }] }); id = nn.id; k = 'n'; label = nn.title; }
    document.execCommand('insertHTML', false, `<a class="wl" data-id="${F.esc(id)}" data-k="${k}" contenteditable="false">${F.esc(label)}</a>&nbsp;`);
    refresh(); save();
  }
}

/* ---------- events ---------- */
const MD = [[/^#\s/, 'h1', 2], [/^##\s/, 'h2', 3], [/^###\s/, 'h3', 4], [/^[-*•]\s/, 'ul', 2], [/^1[.)]\s/, 'ol', 3], [/^\[\s?\]\s/, 'todo', 0], [/^\[x\]\s/i, 'todo', 4], [/^>\s/, 'quote', 2], [/^>>\s/, 'toggle', 3], [/^!\s/, 'callout', 2], [/^```\s?/, 'code', 0]];
function onInput(e) {
  const bc = bcOf(e.target); const el = bkOf(e.target);
  if (!el) return;
  if (bc && bc.classList.contains('bc') && ['p', 'ul', 'ol', 'todo'].includes(el.dataset.t) && e.inputType === 'insertText') {
    const txt = bc.textContent.replace(/ /g, ' ');
    if (txt === '---' && el.dataset.t === 'p') { const nel = convert(el, 'divider'); insertAfter(nel, { id: bid(), t: 'p', h: '' }); return; }
    for (const [re, t, len] of MD) {
      const m = txt.match(re);
      if (m && textBefore(bc).replace(/ /g, ' ') === m[0] && (el.dataset.t === 'p' || (t !== el.dataset.t && el.dataset.t !== 'todo'))) {
        const L = len || m[0].length; const s = sel(); for (let i = 0; i < L; i++) s.modify('extend', 'backward', 'character'); document.execCommand('delete');
        convert(el, t, /x/i.test(m[0]) ? { ck: true } : {}); return;
      }
    }
  }
  if (bc && bc.classList.contains('bc') && el.dataset.t !== 'code') {
    const before = textBefore(bc).replace(/ /g, ' ');
    const ms = before.match(/(?:^|\s)\/([\w ]{0,20})$/);
    const ml = before.match(/\[\[([^\]\[]{0,40})$/);
    if (ml) openSug('link', ml[1], el);
    else if (ms && !/\s{2}/.test(ms[1])) openSug('slash', ms[1], el);
    else closeSug();
  } else closeSug();
  save();
}
function onKey(e) {
  if (sug) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sug.i = (sug.i + (e.key === 'ArrowDown' ? 1 : -1) + sug.items.length) % sug.items.length; openSug(sug.mode, sug.q, sug.block); return; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickSug(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSug(); return; }
  }
  const target = e.target, el = bkOf(target); if (!el) return;
  const t = el.dataset.t, bc = bcOf(target);
  const mod = e.metaKey || e.ctrlKey;
  if (mod && !e.shiftKey && ['b', 'i', 'u'].includes(e.key.toLowerCase())) { e.preventDefault(); document.execCommand({ b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]); save(); return; }
  if (mod && e.key.toLowerCase() === 'e') { e.preventDefault(); wrap('code'); return; }
  if (mod && e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); wrap('mark'); return; }
  if (mod && e.key.toLowerCase() === 'd' && t !== 'code') { e.preventDefault(); const b = readBlock(el); insertAfter(el, { ...b, id: bid() }); return; }
  if (mod && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const sib = e.key === 'ArrowUp' ? el.previousElementSibling : el.nextElementSibling; if (sib) { e.key === 'ArrowUp' ? sib.before(el) : sib.after(el); refresh(); save(); bc && bc.focus(); } return; }
  if (target.tagName === 'TD') {
    if (e.key === 'Tab') { e.preventDefault(); const tds = F.$$('td', el); const i = tds.indexOf(target); const nx = tds[i + (e.shiftKey ? -1 : 1)]; if (nx) caretTo(nx, false); else if (!e.shiftKey) { tableOp(el, 'row'); const t2 = F.$$('td', el); caretTo(t2[t2.length - (el.querySelector('tr').children.length)], true); } }
    return;
  }
  if (target.classList.contains('tbody') || target.tagName === 'FIGCAPTION') {
    if (e.key === 'Enter' && !e.shiftKey && target.tagName === 'FIGCAPTION') { e.preventDefault(); insertAfter(el, { id: bid(), t: 'p', h: '' }); }
    return;
  }
  if (!bc) return;
  if (t === 'divider') {
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); const p = el.previousElementSibling; el.remove(); refresh(); save(); p && caretTo(p.querySelector('.bc'), false); }
    if (e.key === 'Enter') { e.preventDefault(); insertAfter(el, { id: bid(), t: 'p', h: '' }); }
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    if (t === 'code') { document.execCommand('insertText', false, '  '); return; }
    const ind = +el.style.getPropertyValue('--ind') || 0, ni = Math.max(0, Math.min(4, ind + (e.shiftKey ? -1 : 1)));
    el.style.setProperty('--ind', ni); refresh(); save(); return;
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    if (t === 'code' && !mod) { e.preventDefault(); document.execCommand('insertText', false, '\n'); return; }
    e.preventDefault();
    const ind = +el.style.getPropertyValue('--ind') || 0;
    if (LIST.includes(t) && !bc.textContent.trim() && !bc.querySelector('a.wl')) { if (ind) { el.style.setProperty('--ind', ind - 1); refresh(); save(); } else convert(el, 'p'); return; }
    if (t === 'toggle' && atEnd(bc)) { el.classList.add('open'); caretTo(el.querySelector('.tbody'), true); save(); return; }
    const startEmpty = atStart(bc) && (bc.textContent.length || bc.querySelector('a.wl'));
    if (startEmpty) { const nb = { id: bid(), t: LIST.includes(t) ? t : 'p', h: '' }; if (ind) nb.ind = ind; E.cache[nb.id] = nb; el.before(blockEl(nb)); refresh(); save(); return; }
    const after = splitAfter(bc);
    const nt = LIST.includes(t) ? t : 'p';
    const nb = { id: bid(), t: nt, h: after }; if (ind && LIST.includes(t)) nb.ind = ind;
    insertAfter(el, nb);
    return;
  }
  if (e.key === 'Enter' && e.shiftKey && t !== 'code') { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
  if (e.key === 'Backspace' && atStart(bc) && sel().isCollapsed) {
    const ind = +el.style.getPropertyValue('--ind') || 0;
    if (ind) { e.preventDefault(); el.style.setProperty('--ind', ind - 1); refresh(); save(); return; }
    if (t !== 'p') { e.preventDefault(); convert(el, 'p'); caretTo(F.$(`.bk[data-id="${el.dataset.id}"] .bc`, E.root), true); return; }
    const prev = el.previousElementSibling; if (!prev) return;
    e.preventDefault();
    const pbc = prev.querySelector(':scope > .bc[contenteditable=true], :scope > .tw2 > .bc');
    if (pbc && prev.dataset.t !== 'code') { const off = pbc.textContent.length; pbc.insertAdjacentHTML('beforeend', bc.innerHTML); el.remove(); refresh(); caretAt(pbc, off); save(); }
    else if (!bc.textContent) { el.remove(); refresh(); save(); const ed = editables(); const p2 = prev.querySelector('figcaption, td, .bc'); p2 && caretTo(p2, false); }
    else { prev.remove(); refresh(); save(); }
    return;
  }
  if (e.key === 'Delete' && atEnd(bc)) {
    const next = el.nextElementSibling; const nbc = next && next.querySelector(':scope > .bc[contenteditable=true]');
    if (nbc && t !== 'code') { e.preventDefault(); const off = bc.textContent.length; bc.insertAdjacentHTML('beforeend', nbc.innerHTML); next.remove(); refresh(); caretAt(bc, off); save(); }
    return;
  }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
    const r = rng(); if (!r) return;
    const rect = r.getClientRects()[0], er = bc.getBoundingClientRect(), lh = parseFloat(getComputedStyle(bc).lineHeight) || 24;
    const up = e.key === 'ArrowUp';
    const edge = !rect ? true : up ? rect.top - er.top < lh * .8 : er.bottom - rect.bottom < lh * .8;
    if (!edge) return;
    const list = editables(); const i = list.indexOf(bc); const nx = list[i + (up ? -1 : 1)];
    if (nx) { e.preventDefault(); caretTo(nx, !up); }
  }
}
function onPaste(e) {
  const files = [...(e.clipboardData?.files || [])];
  const el = bkOf(e.target);
  if (files.length) { e.preventDefault(); uploadInto(files, el); return; }
  const txt = e.clipboardData?.getData('text/plain'); if (txt == null) return;
  e.preventDefault();
  if (!el || el.dataset.t === 'code' || e.target.tagName === 'TD' || e.target.classList?.contains('tbody') || e.target.tagName === 'FIGCAPTION') { document.execCommand('insertText', false, txt); save(); return; }
  if (/^https?:\/\/\S+$/.test(txt.trim())) { const s = sel(); if (!s.isCollapsed) { document.execCommand('createLink', false, txt.trim()); save(); return; } }
  const lines = txt.replace(/\r/g, '').split('\n');
  if (lines.length === 1) { document.execCommand('insertText', false, txt); save(); return; }
  document.execCommand('insertText', false, lines[0]);
  let ref = el;
  let inCode = false, code = [];
  for (const raw of lines.slice(1)) {
    if (/^```/.test(raw)) { if (inCode) { ref = insertAfter(ref, { id: bid(), t: 'code', h: F.esc(code.join('\n')) }, false); code = []; } inCode = !inCode; continue; }
    if (inCode) { code.push(raw); continue; }
    let t = 'p', s = raw, ck = false, ind = 0;
    const lead = raw.match(/^(\s+)/); if (lead) ind = Math.min(4, Math.floor(lead[1].replace(/\t/g, '  ').length / 2));
    s = raw.trim();
    let m;
    if ((m = s.match(/^(#{1,3})\s+(.*)/))) { t = 'h' + m[1].length; s = m[2]; }
    else if ((m = s.match(/^[-*•]\s+\[( |x)\]\s+(.*)/i))) { t = 'todo'; ck = m[1].toLowerCase() === 'x'; s = m[2]; }
    else if ((m = s.match(/^[-*•]\s+(.*)/))) { t = 'ul'; s = m[1]; }
    else if ((m = s.match(/^\d+[.)]\s+(.*)/))) { t = 'ol'; s = m[1]; }
    else if ((m = s.match(/^>\s?(.*)/))) { t = 'quote'; s = m[1]; }
    else if (/^-{3,}$/.test(s)) { ref = insertAfter(ref, { id: bid(), t: 'divider' }, false); continue; }
    if (!s && t === 'p' && !raw) continue;
    const h = F.esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    ref = insertAfter(ref, { id: bid(), t, h, ck, ind: ind || undefined }, false);
  }
  const last = ref.querySelector('.bc'); last && caretTo(last, false);
  save();
}
function onClick(e) {
  const el = bkOf(e.target);
  const wl = e.target.closest('a.wl');
  if (wl) { e.preventDefault(); const id = wl.dataset.id, k = wl.dataset.k; if (!S.get(id)) return F.toast('That item was deleted'); if (k === 't') F.openTask(id); else if (k === 'f') F.go('f-' + id); else F.openNote(id); return; }
  const ext = e.target.closest('a.ext');
  if (ext) { e.preventDefault(); const href = ext.getAttribute('href'); F.menu(ext, [{ html: `<a class="mi" href="${F.esc(href)}" target="_blank" rel="noopener">${F.ic('globe')}<span style="flex:1;overflow:hidden;text-overflow:ellipsis">Open ${F.esc(href.replace(/^https?:\/\//, '').slice(0, 40))}</span></a>` }, { label: 'Remove link', icon: 'x', fn: () => { const r = document.createRange(); r.selectNodeContents(ext); const s = sel(); s.removeAllRanges(); s.addRange(r); document.execCommand('unlink'); save(); } }]); return; }
  const fc = e.target.closest('a.fcard[data-bid]');
  if (fc && fc.dataset.bid) { e.preventDefault(); const b = S.get(fc.dataset.bid); if (b) F.saveFile(b.name, F.dataUrlToBlob(b.data)); return; }
  if (!el) return;
  if (e.target.closest('.ck')) { el.classList.toggle('dn'); e.target.closest('.ck').classList.toggle('on'); const wl2 = el.querySelector('a.wl[data-k=t]'); if (wl2) { const tk = S.get(wl2.dataset.id); if (tk && S.isDone(tk) !== el.classList.contains('dn')) S.toggleTask(tk.id); } save(); return; }
  if (el.dataset.t === 'toggle' && e.target.closest('.lm')) { el.classList.toggle('open'); save(); return; }
  const tb = e.target.closest('[data-tb]'); if (tb) { tableOp(el, tb.dataset.tb); return; }
  if (e.target.closest('.hd .add')) { const nel = insertAfter(el, { id: bid(), t: 'p', h: '' }); document.execCommand('insertText', false, '/'); onInput({ target: nel.querySelector('.bc'), inputType: 'x' }); return; }
  if (e.target.closest('.hd .gr')) { blockMenu(el, e.target.closest('.gr')); return; }
}
function tableOp(el, op) {
  const tbody = el.querySelector('tbody'); const rows = [...tbody.rows]; const cols = rows[0].cells.length;
  if (op === 'row') tbody.insertAdjacentHTML('beforeend', `<tr>${'<td contenteditable="true"></td>'.repeat(cols)}</tr>`);
  if (op === 'col') rows.forEach(r => r.insertAdjacentHTML('beforeend', '<td contenteditable="true"></td>'));
  if (op === 'delrow' && rows.length > 1) rows[rows.length - 1].remove();
  if (op === 'delcol' && cols > 1) rows.forEach(r => r.lastElementChild.remove());
  save();
}
function blockMenu(el, anchor) {
  const t = el.dataset.t;
  const turn = E.BLOCKS.filter(b => TEXT.includes(b.t)).map(b => ({ label: b.label, icon: b.icon, on: b.t === t, fn: () => convert(el, b.t) }));
  const items = [{ head: 'Turn into' }, ...turn, { sep: 1 }];
  if (t === 'callout') items.push({ head: 'Callout colour' }, ...['#f0a020', '#3e8bff', '#2fb27a', '#e5484d', '#a36bf0'].map(c => ({ label: { '#f0a020': 'Amber', '#3e8bff': 'Blue', '#2fb27a': 'Green', '#e5484d': 'Red', '#a36bf0': 'Purple' }[c], swatch: c, fn: () => { el.dataset.c = c; el.style.setProperty('--c', c); save(); } })), { sep: 1 });
  if (TEXT.includes(t) && t !== 'code') items.push({ label: 'Convert to task', icon: 'check', fn: () => makeTask(el) });
  items.push({ label: 'Duplicate', icon: 'copy', kbd: '⌘D', fn: () => insertAfter(el, { ...readBlock(el), id: bid() }) },
    { label: 'Move up', icon: 'chev-l', fn: () => { const p = el.previousElementSibling; if (p) { p.before(el); refresh(); save(); } } },
    { label: 'Move down', icon: 'chev-r', fn: () => { const n = el.nextElementSibling; if (n) { n.after(el); refresh(); save(); } } },
    { sep: 1 }, { label: 'Delete block', icon: 'trash', danger: 1, fn: () => { el.remove(); if (!blocksOf().length) insertAfter(null, { id: bid(), t: 'p', h: '' }); refresh(); save(); } });
  F.menu(anchor, items);
}

/* drag & drop: reorder blocks via the grip, drop files to attach */
let dragEl = null;
function onDragStart(e) { const g = e.target.closest && e.target.closest('.gr'); if (!g) return; dragEl = bkOf(g); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'block'); try { e.dataTransfer.setDragImage(dragEl, 20, 16); } catch {} }
function onDragOver(e) {
  const files = e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  if (!dragEl && !files) return;
  e.preventDefault(); clearDrop();
  const el = bkOf(e.target); if (!el || el === dragEl) return;
  const r = el.getBoundingClientRect(); el.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-t' : 'drop-b');
}
function onDrop(e) {
  const el = bkOf(e.target); const files = [...(e.dataTransfer?.files || [])];
  if (files.length) { e.preventDefault(); clearDrop(); uploadInto(files, el || blocksOf().pop()); return; }
  if (!dragEl || !el) return clearDrop();
  e.preventDefault();
  const top = el.classList.contains('drop-t'); clearDrop();
  if (el !== dragEl) { top ? el.before(dragEl) : el.after(dragEl); refresh(); save(); }
  dragEl = null;
}
function clearDrop() { F.$$('.drop-t,.drop-b', E.root || document).forEach(x => x.classList.remove('drop-t', 'drop-b')); }

/* ---------- inline formatting toolbar ---------- */
let tb = null;
function hideTb() { if (tb) { tb.remove(); tb = null; } }
const onSel = F.debounce(() => {
  if (!E.root) return;
  const s = sel(); if (!s.rangeCount || s.isCollapsed) return hideTb();
  const r = s.getRangeAt(0); const bc = bcOf(r.commonAncestorContainer);
  if (!bc || !E.root.contains(bc) || bkOf(bc)?.dataset.t === 'code') return hideTb();
  const rect = r.getBoundingClientRect(); if (!rect.width) return hideTb();
  if (!tb) {
    tb = document.createElement('div'); tb.className = 'ftb';
    tb.innerHTML = [['bold', 'bold', 'Bold'], ['italic', 'italic', 'Italic'], ['underline', 'underline', 'Underline'], ['strike', 'strikeThrough', 'Strikethrough'], ['code', 'code', 'Inline code'], ['marker', 'mark', 'Highlight'], ['link', 'link', 'Link']].map(([i, c, l]) => `<button data-c="${c}" title="${l}" aria-label="${l}">${F.ic(i)}</button>`).join('') + `<span class="vs"></span><button data-c="note" title="Link selection to a note">${F.ic('note')}</button><button data-c="task" title="Make a task">${F.ic('check')}</button>`;
    tb.addEventListener('mousedown', e => { e.preventDefault(); const b = e.target.closest('button'); if (!b) return; fmt(b.dataset.c, b); });
    document.body.appendChild(tb);
  }
  tb.style.left = Math.max(8, Math.min(rect.left + rect.width / 2 - tb.offsetWidth / 2, innerWidth - tb.offsetWidth - 8)) + 'px';
  tb.style.top = Math.max(8, rect.top - tb.offsetHeight - 8) + 'px';
}, 120);
function wrap(tag) {
  const s = sel(); if (!s.rangeCount) return;
  const r = s.getRangeAt(0); const anc = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement).closest(tag);
  if (anc) { const t = document.createTextNode(anc.textContent); anc.replaceWith(t); save(); return; }
  if (r.collapsed) return;
  const txt = r.toString();
  document.execCommand('insertHTML', false, `<${tag}>${F.esc(txt)}</${tag}>`); save();
}
function fmt(c, btn) {
  if (['bold', 'italic', 'underline', 'strikeThrough'].includes(c)) { document.execCommand(c); save(); return; }
  if (c === 'code' || c === 'mark') { wrap(c); hideTb(); return; }
  if (c === 'link') {
    const s = sel(); const r = s.getRangeAt(0).cloneRange();
    const p = F.menu(btn, [{ html: `<div style="padding:6px;display:flex;gap:6px"><input class="inp sm" id="lnk" placeholder="Paste a link"><button class="btn sm pri" id="lnko">Add</button></div>` }]);
    const inp = p.querySelector('#lnk'); inp.focus();
    const go = () => { let u = inp.value.trim(); if (!u) return; if (!/^(https?:|mailto:)/.test(u)) u = 'https://' + u; F.closePop(); s.removeAllRanges(); s.addRange(r); document.execCommand('createLink', false, u); save(); };
    p.querySelector('#lnko').onclick = go; inp.onkeydown = e => e.key === 'Enter' && go();
    return;
  }
  if (c === 'note' || c === 'task') {
    const s = sel(); const txt = s.toString().trim(); if (!txt) return;
    let it;
    if (c === 'note') it = S.all('note').find(n => (n.title || '').toLowerCase() === txt.toLowerCase()) || S.create('note', { title: txt, folderId: (S.get(E.noteId) || {}).folderId || null, blocks: [{ id: bid(), t: 'p', h: '' }] });
    else it = S.create('task', { title: txt, noteId: E.noteId, folderId: (S.get(E.noteId) || {}).folderId || null });
    document.execCommand('insertHTML', false, `<a class="wl" data-id="${it.id}" data-k="${c === 'note' ? 'n' : 't'}" contenteditable="false">${F.esc(txt)}</a>`);
    hideTb(); refresh(); save();
    F.toast(c === 'note' ? 'Linked to note' : 'Task created', c === 'note' ? 'link' : 'check');
  }
}
E.insertAtEnd = b => { const last = blocksOf().pop(); insertAfter(last, b); };
E.refresh = () => E.root && refresh();
}
