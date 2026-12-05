/* Atrium export & import: PDF, HTML, Markdown, Word, CSV, JSON, iCalendar with style presets */
{
const F = window.F, S = F.S, D = F.D, esc = F.esc, ic = F.ic, V = F.V;

/* ---------- files ---------- */
F.dataUrlToBlob = du => { const [h, b] = String(du).split(','); const mime = (h.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream'; const bin = atob(b || ''); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); };
F.saveFile = async (name, data) => {
  const P = window.AtriumPlatform;
  try {
    if (P) { const ok = await P.saveFile(name, data); if (ok && !P.native) F.toast('Saved ' + name, 'download'); return ok; }
    const blob = typeof data === 'string' ? new Blob([data]) : data; const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); return true;
  } catch (e) { F.toast('Couldn’t save the file: ' + ((e && e.message) || 'unknown error')); return false; }
};
const libs = {};
F.lib = (url, globalName) => libs[url] || (libs[url] = new Promise((res, rej) => { if (globalName && window[globalName]) return res(window[globalName]); const s = document.createElement('script'); s.src = url; s.onload = () => res(window[globalName]); s.onerror = () => { delete libs[url]; rej(new Error('Could not load the export tools.')); }; document.head.appendChild(s); }));
const JSZIP = 'vendor/jszip.min.js', JSPDF = 'vendor/jspdf.umd.min.js', H2C = 'vendor/html2canvas.min.js';
const fileSafe = s => (String(s || 'Untitled').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)) || 'Untitled';

/* ---------- style presets ---------- */
const X = (id, name, bg, ink, mute, acc, a2, fd, fb, deco = '', head = 'plain', extra = {}) => ({ id, name, bg, ink, mute, acc, a2, fd, fb, deco, head, line: extra.line || 'rgba(0,0,0,.12)', hl: extra.hl || '#fff2a8', ...extra });
F.EXPORT_STYLES = [
  X('clean', 'Clean', '#ffffff', '#16171b', '#6b6f78', '#3a5cff', '#ff8a3d', 'Inter Tight', 'Inter'),
  X('report', 'Report', '#ffffff', '#101418', '#5c6470', '#1d3cff', '#ffd84a', 'IBM Plex Sans', 'IBM Plex Sans', '', 'band'),
  X('editorial', 'Editorial', '#faf9f6', '#111111', '#5e5b55', '#d4211b', '#1a4fd6', 'Playfair Display', 'Newsreader', '', 'rule'),
  X('swiss', 'Swiss', '#ffffff', '#0b0b0b', '#5f5f5f', '#e4002b', '#0b0b0b', 'Archivo', 'Archivo', '', 'huge'),
  X('planner', 'Planner', '#ffffff', '#1c1d22', '#71737c', '#2f6f73', '#f0a020', 'Outfit', 'Outfit', 'grid', 'band'),
  X('notebook', 'Notebook', '#fffef8', '#22303f', '#6a7686', '#3e8bff', '#e5484d', 'Caveat', 'Nunito', 'lines margin', 'plain'),
  X('bujo', 'Bullet journal', '#fdfcf8', '#2b2b2b', '#77756f', '#2fb27a', '#e93d82', 'Caveat', 'Quicksand', 'dots', 'plain'),
  X('pastel', 'Peach pastel', '#fff5ef', '#3b2621', '#8a6a62', '#ff7b54', '#8f7bff', 'Fredoka', 'Nunito', 'dots', 'pill', { line: '#f6d9cc' }),
  X('lavender', 'Lavender', '#f6f2ff', '#2c2440', '#7a7091', '#8a63f2', '#ff8fb1', 'Quicksand', 'Nunito', '', 'pill', { line: '#e2d9f7' }),
  X('matcha', 'Matcha', '#f3f6e9', '#28311c', '#6f7a5c', '#6c9a3c', '#d98e5f', 'Baloo 2', 'Nunito', 'lines', 'pill', { line: '#dbe3c6' }),
  X('midnight', 'Midnight', '#0f1117', '#e8eaf0', '#8b90a0', '#7c9cff', '#ff9e64', 'Inter Tight', 'Inter', '', 'plain', { line: 'rgba(255,255,255,.14)', hl: '#4a4320' }),
  X('forest', 'Forest night', '#0d1814', '#e3efe8', '#86a094', '#5fd39a', '#f2c14e', 'Manrope', 'Manrope', '', 'band', { line: 'rgba(255,255,255,.12)', hl: '#3b3a17' }),
  X('typewriter', 'Typewriter', '#f4f1ea', '#22201c', '#6b665c', '#b3261e', '#2d5d7b', 'Courier Prime', 'Courier Prime', '', 'rule'),
  X('brutal', 'Brutalist', '#ffffff', '#000000', '#333333', '#000000', '#ffe600', 'Space Grotesk', 'Space Grotesk', '', 'box', { line: '#000', hl: '#ffe600' }),
  X('academic', 'Academic', '#ffffff', '#1d1a17', '#625b53', '#5b1f2a', '#3c5a7a', 'Literata', 'Literata', '', 'center'),
  X('riso', 'Riso print', '#f5efe3', '#1b1a3a', '#5e5a73', '#ff48b0', '#0078bf', 'Syne', 'Work Sans', '', 'riso', { line: '#1b1a3a33', hl: '#ffe800' }),
  X('kraft', 'Kraft', '#e9dcc4', '#2a1f14', '#6d5a45', '#b3261e', '#2d5d7b', 'Bebas Neue', 'Courier Prime', '', 'huge', { line: '#c9b493' }),
  X('mono', 'Terminal', '#0b0f0a', '#c8f7c0', '#6f9a69', '#7dff6a', '#ffb000', 'JetBrains Mono', 'IBM Plex Mono', '', 'plain', { line: '#1e2b1c', hl: '#2b3d16' })
];
F.matchThemeStyle = () => { const t = F.currentTheme(), o = S.settings.over || {}; return X('theme', 'Match my theme', t.bg, t.ink, t.mute, o.acc || t.acc, t.a2, o.fd || t.fd, o.fb || t.fb, '', 'plain', { line: t.line, hl: t.hl }); };
const styleById = id => id === 'theme' ? F.matchThemeStyle() : F.EXPORT_STYLES.find(s => s.id === id) || F.EXPORT_STYLES[0];
const XCSS = `
.xp{box-sizing:border-box;background:var(--xbg);color:var(--xink);font:400 13.5px/1.6 var(--xfb);position:relative;overflow:hidden}
.xp *{box-sizing:border-box}
.xp .xin{position:absolute;inset:64px 70px 70px 70px}
.xp.deco-lines{background-image:repeating-linear-gradient(to bottom,transparent 0 25px,var(--xline) 25px 26px);background-position:0 8px}
.xp.deco-grid{background-image:linear-gradient(var(--xline) 1px,transparent 1px),linear-gradient(90deg,var(--xline) 1px,transparent 1px);background-size:22px 22px}
.xp.deco-dots{background-image:radial-gradient(var(--xline) 1.2px,transparent 1.4px);background-size:20px 20px}
.xp.deco-margin::before{content:"";position:absolute;left:56px;top:0;bottom:0;width:1.5px;background:var(--xa2);opacity:.55}
.xp .xf{position:absolute;left:70px;right:70px;bottom:28px;display:flex;justify-content:space-between;font-size:10px;color:var(--xmute)}
.xp h1{font:700 32px/1.12 var(--xfd);margin:0 0 6px;letter-spacing:-.02em}
.xp .xmeta{color:var(--xmute);font-size:11.5px;margin-bottom:18px}
.xp .xh1{font:700 21px/1.25 var(--xfd);margin:18px 0 6px}
.xp .xh2{font:700 17px/1.3 var(--xfd);margin:14px 0 4px}
.xp .xh3{font:650 14.5px/1.35 var(--xfd);margin:10px 0 2px}
.xp p{margin:0 0 7px}
.xp .li{display:flex;gap:8px;margin:2px 0 2px calc(var(--i,0)*20px)}
.xp .lm{min-width:16px;color:var(--xacc);font-weight:700}
.xp .cb{width:12px;height:12px;border:1.6px solid var(--xacc);border-radius:3px;margin-top:4px;flex:none;display:grid;place-items:center;font-size:9px;line-height:1;color:var(--xbg)}
.xp .cb.on{background:var(--xacc)}
.xp .dn{text-decoration:line-through;color:var(--xmute)}
.xp blockquote{margin:8px 0;padding:2px 0 2px 14px;border-left:3px solid var(--xacc);font-style:italic}
.xp .callout{background:var(--xa2_16);border-radius:8px;padding:10px 12px;margin:8px 0}
.xp pre{font:11.5px/1.55 'JetBrains Mono',ui-monospace,monospace;background:var(--xink_6);border-radius:6px;padding:10px 12px;white-space:pre-wrap;margin:8px 0}
.xp code{font:.9em 'JetBrains Mono',monospace;background:var(--xink_8);padding:0 4px;border-radius:3px}
.xp mark{background:var(--xhl);color:inherit}
.xp hr{border:0;border-top:1px solid var(--xline);margin:12px 0}
.xp img{max-width:100%;max-height:420px;border-radius:6px;display:block;margin:6px 0}
.xp .cap{font-size:11px;color:var(--xmute)}
.xp .wl{color:var(--xacc);font-weight:600}
.xp a{color:var(--xacc)}
.xp table{border-collapse:collapse;width:100%;margin:8px 0;font-size:12px}
.xp td,.xp th{border:1px solid var(--xline);padding:5px 8px;text-align:left;vertical-align:top}
.xp th,.xp tr.hd td{background:var(--xacc_10);font-weight:700}
.xp .sec{font:700 15px/1.3 var(--xfd);margin:16px 0 6px;padding-bottom:4px;border-bottom:1.5px solid var(--xacc);color:var(--xacc)}
.xp .xrow{display:flex;gap:10px;padding:5px 0;border-bottom:1px solid var(--xline)}
.xp .xrow .t{flex:1}
.xp .xrow .m{color:var(--xmute);font-size:11px;white-space:nowrap}
.xp .xchip{display:inline-block;font-size:10px;padding:0 6px;border-radius:9px;background:var(--xacc_14);color:var(--xacc);margin-left:4px}
.xp .wk{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.xp .wd{border:1.5px solid var(--xline);border-radius:8px;padding:7px 9px;min-height:112px}
.xp .wd b{font:700 13px var(--xfd);display:block;margin-bottom:4px}
.xp .wd b span{color:var(--xmute);font-weight:400}
.xp .wd div{font-size:10.5px;padding:2px 0;border-bottom:1px dotted var(--xline)}
.xp.h-band h1{background:var(--xacc);color:var(--xbg);padding:16px 18px;border-radius:6px;margin-bottom:10px}
.xp.h-rule h1{border-top:5px solid var(--xink);padding-top:12px;font-size:36px}
.xp.h-rule .xh1{border-top:1px solid var(--xink);padding-top:8px}
.xp.h-huge h1{font-size:52px;line-height:.98;letter-spacing:-.04em;text-transform:none}
.xp.h-huge .xh1{font-size:24px}
.xp.h-center h1,.xp.h-center .xmeta{text-align:center}
.xp.h-center h1{font-weight:600}
.xp.h-pill h1{display:inline-block;background:var(--xacc_18);padding:6px 18px;border-radius:999px;font-size:28px}
.xp.h-pill .xh1,.xp.h-pill .xh2{color:var(--xacc)}
.xp.h-box h1{border:3px solid #000;padding:12px 14px;box-shadow:6px 6px 0 #000;background:var(--xa2)}
.xp.h-box .xh1{background:var(--xa2);display:inline-block;padding:0 6px}
.xp.h-riso h1{color:var(--xacc);text-shadow:3px 3px 0 var(--xa2);mix-blend-mode:multiply}
.xp.h-riso .xh1{color:var(--xa2)}`;
function ensureCss() { if (!F.$('#xpcss')) { const st = document.createElement('style'); st.id = 'xpcss'; st.textContent = XCSS; document.head.appendChild(st); } }
let xfonts = '';
function loadXFonts(st) { const q = [...new Set([st.fd, st.fb, 'JetBrains Mono'])].filter(n => F.FONTS[n]).map(n => 'family=' + F.FONTS[n]).join('&'); if (q === xfonts) return; xfonts = q; let l = F.$('#xpfont'); if (!l) { l = document.createElement('link'); l.id = 'xpfont'; l.rel = 'stylesheet'; document.head.appendChild(l); } l.href = 'https://fonts.googleapis.com/css2?' + q + '&display=swap'; }
const hexA = (c, a) => { const m = /^#([0-9a-f]{6})/i.exec(c || ''); if (!m) return 'rgba(0,0,0,' + a + ')'; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const styleVars = st => `--xacc_10:${hexA(st.acc, .1)};--xacc_14:${hexA(st.acc, .14)};--xacc_18:${hexA(st.acc, .18)};--xa2_16:${hexA(st.a2, .16)};--xink_6:${hexA(st.ink, .06)};--xink_8:${hexA(st.ink, .08)};--xbg:${st.bg};--xink:${st.ink};--xmute:${st.mute};--xacc:${st.acc};--xa2:${st.a2};--xline:${st.line};--xhl:${st.hl};--xfd:${F.fontStack(st.fd)};--xfb:${F.fontStack(st.fb)}`;

/* ---------- content builders (HTML) ---------- */
const inl = h => { const d = document.createElement('div'); d.innerHTML = F.sanitize(h || ''); d.querySelectorAll('a.wl').forEach(a => { const it = S.get(a.dataset.id); const s = document.createElement('span'); s.className = 'wl'; s.textContent = it ? it.title || it.name || a.textContent : a.textContent; a.replaceWith(s); }); return d.innerHTML; };
F.blocksHtml = (blocks, opt = {}) => {
  const out = []; let n = {};
  for (const b of blocks || []) {
    const i = b.ind || 0;
    if (b.t !== 'ol') n = {};
    switch (b.t) {
      case 'h1': case 'h2': case 'h3': out.push(`<div class="x${b.t}">${inl(b.h)}</div>`); break;
      case 'ul': out.push(`<div class="li" style="--i:${i}"><span class="lm">•</span><span>${inl(b.h)}</span></div>`); break;
      case 'ol': n[i] = (n[i] || 0) + 1; out.push(`<div class="li" style="--i:${i}"><span class="lm">${n[i]}.</span><span>${inl(b.h)}</span></div>`); break;
      case 'todo': out.push(`<div class="li" style="--i:${i}"><span class="cb ${b.ck ? 'on' : ''}">${b.ck ? '✓' : ''}</span><span class="${b.ck ? 'dn' : ''}">${inl(b.h)}</span></div>`); break;
      case 'quote': out.push(`<blockquote>${inl(b.h)}</blockquote>`); break;
      case 'callout': out.push(`<div class="callout">${inl(b.h)}</div>`); break;
      case 'code': out.push(`<pre>${b.h || ''}</pre>`); break;
      case 'divider': out.push('<hr>'); break;
      case 'toggle': out.push(`<div><p><b>▸ ${inl(b.h)}</b></p>${b.body ? `<p style="margin-left:16px">${inl(b.body)}</p>` : ''}</div>`); break;
      case 'image': { const u = F.attUrl(b.att || {}); out.push(u ? `<figure style="margin:6px 0"><img src="${esc(opt.abs && u.startsWith('/') ? location.origin + u : u)}" alt="${esc(b.cap || '')}">${b.cap ? `<div class="cap">${esc(b.cap)}</div>` : ''}</figure>` : ''); break; }
      case 'file': out.push(`<p>📎 ${esc((b.att || {}).name || 'Attachment')}</p>`); break;
      case 'bookmark': out.push(`<p>🔗 <a href="${esc(b.url || '')}">${esc(F.plain(b.h) || b.url || '')}</a></p>`); break;
      case 'table': out.push(`<table>${(b.rows || []).map((r, k) => `<tr class="${k === 0 ? 'hd' : ''}">${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</table>`); break;
      default: out.push(b.h ? `<p>${inl(b.h)}</p>` : '<p>&nbsp;</p>');
    }
  }
  return out;
};
const taskMeta = t => [t.due ? D.label(t.due) + (t.time ? ' ' + D.time(t.time) : '') : '', F.priOf(t.priority).v ? F.priOf(t.priority).l : '', (t.tags || []).map(x => '#' + x).join(' ')].filter(Boolean).join(' · ');
function taskList(o) { let ts = S.all('task'); if (o.folder) { const ids = S.subFolders(o.folder); ts = ts.filter(t => ids.has(t.folderId)); } if (!o.done) ts = ts.filter(t => !S.isDone(t)); return F.sortTasks(ts, 'due'); }
function noteList(o) { if (o.scope === 'note') return [S.get(o.id)].filter(Boolean); let ns = S.all('note'); if (o.scope === 'folder' && o.folder) { const ids = S.subFolders(o.folder); ns = ns.filter(n => ids.has(n.folderId)); } return ns.sort((a, b) => (a.title || '').localeCompare(b.title || '')); }
function buildDoc(o) {
  const parts = []; let title = 'Atrium export', sub = '';
  const today = D.long(D.today());
  if (o.scope === 'note' || o.scope === 'folder' || o.scope === 'notes') {
    const ns = noteList(o);
    title = o.scope === 'note' ? (ns[0] && ns[0].title) || 'Untitled' : o.scope === 'folder' ? (S.get(o.folder) || {}).name || 'Folder' : 'All notes';
    sub = o.scope === 'note' && ns[0] ? [S.get(ns[0].folderId)?.name, (ns[0].tags || []).map(t => '#' + t).join(' '), 'Updated ' + D.short(D.key(new Date(ns[0].updated)))].filter(Boolean).join(' · ') : `${ns.length} notes · ${today}`;
    ns.forEach((n, k) => { if (o.scope !== 'note') parts.push({ html: `<div class="xh1" style="${k ? 'margin-top:26px' : ''}">${esc(n.title || 'Untitled')}</div>`, keep: true }); F.blocksHtml(n.blocks, o).forEach(h => parts.push({ html: h })); });
  } else if (o.scope === 'tasks') {
    const ts = taskList(o); title = o.folder ? (S.get(o.folder) || {}).name + ' · tasks' : 'Tasks'; sub = `${ts.length} tasks · ${today}`;
    if (o.layout === 'table') {
      const head = `<tr><th>Task</th><th>Status</th><th>Priority</th><th>Due</th><th>Folder</th><th>Tags</th></tr>`;
      for (let i = 0; i < ts.length; i += 18) parts.push({ html: `<table>${head}${ts.slice(i, i + 18).map(t => `<tr><td class="${S.isDone(t) ? 'dn' : ''}">${esc(t.title)}</td><td>${esc(S.status(t.status).name)}</td><td>${esc(F.priOf(t.priority).l)}</td><td>${esc(t.due ? D.short(t.due) + (t.time ? ' ' + D.time(t.time) : '') : '')}</td><td>${esc((S.get(t.folderId) || {}).name || '')}</td><td>${esc((t.tags || []).join(', '))}</td></tr>`).join('')}</table>` });
    } else {
      const groups = {}; ts.forEach(t => (groups[t.folderId || ''] = groups[t.folderId || ''] || []).push(t));
      for (const g of Object.keys(groups)) { parts.push({ html: `<div class="sec">${esc(g ? (S.get(g) || {}).name : 'Inbox')}</div>`, keep: true }); groups[g].forEach(t => { parts.push({ html: `<div class="xrow"><span class="cb ${S.isDone(t) ? 'on' : ''}">${S.isDone(t) ? '✓' : ''}</span><span class="t ${S.isDone(t) ? 'dn' : ''}">${esc(t.title)}${(t.subtasks || []).length ? `<br><span style="color:var(--xmute);font-size:11px">${t.subtasks.map(s => (s.done ? '☑ ' : '☐ ') + esc(s.text)).join(' &nbsp; ')}</span>` : ''}</span><span class="m">${esc(taskMeta(t))}</span></div>` }); }); }
    }
  } else if (o.scope === 'schedule') {
    const a = o.from, b = o.to; const items = F.calItems(a, b);
    title = 'Schedule'; sub = `${D.long(a)} – ${D.long(b)}`;
    if (o.layout === 'planner') {
      for (let w = D.sow(a, S.settings.weekStart ?? 1); w <= b; w = D.add(w, 7)) {
        const days = [...Array(7)].map((_, i) => D.add(w, i));
        parts.push({ html: `<div class="sec">Week of ${esc(D.short(w))}</div><div class="wk">${days.map(d => `<div class="wd"><b>${esc(D.DAYL[D.dow(d)])} <span>${esc(D.short(d))}</span></b>${(items[d] || []).map(x => `<div>${x.t ? esc(D.time(x.t)) + ' · ' : ''}${x.k === 't' ? (x.done ? '☑ ' : '☐ ') : ''}${esc(x.it.title)}</div>`).join('')}</div>`).join('')}<div class="wd"><b>Notes</b></div></div>`, keep: true, page: true });
      }
    } else {
      for (let d = a; d <= b; d = D.add(d, 1)) { const its = items[d] || []; if (!its.length && !o.empties) continue; parts.push({ html: `<div class="xh2">${esc(D.long(d))}</div>`, keep: true }); its.forEach(x => parts.push({ html: `<div class="xrow"><span class="m" style="width:84px">${x.t ? esc(D.time(x.t)) + (x.end ? '–' + esc(D.time(x.end)) : '') : 'All day'}</span><span class="t ${x.done ? 'dn' : ''}">${x.k === 't' ? (x.done ? '☑ ' : '☐ ') : ''}${esc(x.it.title)}${x.it.location ? ` <span style="color:var(--xmute)">· ${esc(x.it.location)}</span>` : ''}</span></div>` })); if (!its.length) parts.push({ html: '<p style="color:var(--xmute)">Free</p>' }); }
    }
  }
  return { title: o.title || title, sub, parts };
}
/* paginate into fixed-size pages */
async function paginate(docm, st, size) {
  ensureCss(); loadXFonts(st);
  try { await document.fonts.ready; } catch {}
  const [PW, PH] = size === 'letter' ? [816, 1056] : [794, 1123];
  const holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-20000px;top:0;'; document.body.appendChild(holder);
  const pages = [];
  const newPage = () => { const p = document.createElement('div'); p.className = `xp ${(st.deco || '').split(' ').filter(Boolean).map(x => 'deco-' + x).join(' ')} h-${st.head}`; p.style.cssText = styleVars(st) + `;width:${PW}px;height:${PH}px`; p.innerHTML = `<div class="xin"></div><div class="xf"><span>${esc(docm.title)}</span><span>${pages.length + 1}</span></div>`; holder.appendChild(p); pages.push(p); return p.firstChild; };
  let body = newPage();
  body.insertAdjacentHTML('beforeend', `<h1>${esc(docm.title)}</h1><div class="xmeta">${esc(docm.sub || '')}</div>`);
  const limit = PH - 64 - 70;
  const items = docm.parts;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.page && body.children.length > 2) body = newPage();
    const wrap = document.createElement('div'); wrap.innerHTML = it.html; body.appendChild(wrap);
    const over = () => body.scrollHeight > limit + 1;
    if (over() && body.children.length > 1) {
      wrap.remove(); body = newPage(); body.appendChild(wrap);
    }
    if (it.keep && i + 1 < items.length) { const nx = document.createElement('div'); nx.innerHTML = items[i + 1].html; body.appendChild(nx); const o2 = over(); nx.remove(); if (o2 && body.children.length > 1) { wrap.remove(); body = newPage(); body.appendChild(wrap); } }
  }
  return { pages, holder, PW, PH };
}
const fullHtml = (docm, st) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(docm.title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${[...new Set([st.fd, st.fb, 'JetBrains Mono'])].filter(n => F.FONTS[n]).map(n => 'family=' + F.FONTS[n]).join('&')}&display=swap"><style>body{margin:0;background:${st.bg}}${XCSS}.xp{max-width:860px;margin:0 auto;min-height:100vh;overflow:visible}.xp .xin{position:static;padding:56px clamp(20px,6vw,70px) 80px}</style></head><body><div class="xp ${(st.deco || '').split(' ').filter(Boolean).map(x => 'deco-' + x).join(' ')} h-${st.head}" style="${styleVars(st)}"><div class="xin"><h1>${esc(docm.title)}</h1><div class="xmeta">${esc(docm.sub || '')}</div>${docm.parts.map(p => p.html).join('\n')}<p class="xmeta" style="margin-top:40px">Exported from Atrium · ${esc(D.long(D.today()))}</p></div></div></body></html>`;

/* ---------- Markdown ---------- */
const inlMd = (h, flavor) => { const d = document.createElement('div'); d.innerHTML = F.sanitize(h || ''); const walk = n => [...n.childNodes].map(c => { if (c.nodeType === 3) return c.nodeValue.replace(/\u00a0/g, ' '); const t = c.tagName.toLowerCase(), inner = walk(c); if (t === 'b') return `**${inner}**`; if (t === 'i') return `*${inner}*`; if (t === 's') return `~~${inner}~~`; if (t === 'u') return `<u>${inner}</u>`; if (t === 'code') return '`' + inner + '`'; if (t === 'mark') return flavor === 'obsidian' ? `==${inner}==` : inner; if (t === 'br') return '  \n'; if (t === 'a') { if (c.classList.contains('wl')) { const it = S.get(c.dataset.id); const name = it ? it.title || it.name : inner; return flavor === 'obsidian' ? `[[${name}]]` : `**${name}**`; } return `[${inner}](${c.getAttribute('href') || ''})`; } return inner; }).join(''); return walk(d); };
F.toMarkdown = (notes, flavor = 'obsidian') => notes.map(n => {
  const lines = [];
  if (flavor === 'obsidian') { lines.push('---', `title: "${(n.title || 'Untitled').replace(/"/g, '\\"')}"`, `created: ${new Date(n.created).toISOString()}`, `updated: ${new Date(n.updated).toISOString()}`); if ((n.tags || []).length) lines.push('tags: [' + n.tags.join(', ') + ']'); if (S.get(n.folderId)) lines.push(`folder: "${S.folderPath(n.folderId).map(f => f.name).join('/')}"`); lines.push('---', ''); }
  lines.push('# ' + (n.title || 'Untitled'), '');
  let num = {};
  for (const b of n.blocks || []) {
    const pad = '  '.repeat(b.ind || 0), t = inlMd(b.h, flavor);
    if (b.t !== 'ol') num = {};
    switch (b.t) {
      case 'h1': lines.push('', '## ' + t, ''); break; case 'h2': lines.push('', '### ' + t, ''); break; case 'h3': lines.push('', '#### ' + t, ''); break;
      case 'ul': lines.push(pad + '- ' + t); break;
      case 'ol': num[b.ind || 0] = (num[b.ind || 0] || 0) + 1; lines.push(pad + num[b.ind || 0] + '. ' + t); break;
      case 'todo': lines.push(pad + `- [${b.ck ? 'x' : ' '}] ` + t); break;
      case 'quote': lines.push('> ' + t, ''); break;
      case 'callout': lines.push(flavor === 'obsidian' ? '> [!note]\n> ' + t : '> **Note:** ' + t, ''); break;
      case 'code': lines.push('```', F.plain(b.h), '```', ''); break;
      case 'divider': lines.push('', '---', ''); break;
      case 'toggle': lines.push(`<details><summary>${t}</summary>`, '', inlMd(b.body, flavor), '', '</details>', ''); break;
      case 'image': lines.push(`![${b.cap || (b.att || {}).name || 'image'}](${(b.att || {}).aid ? location.origin + F.attUrl(b.att) : (b.att || {}).name || ''})`, ''); break;
      case 'file': lines.push(`📎 ${(b.att || {}).name || 'Attachment'}`, ''); break;
      case 'bookmark': lines.push(`[${F.plain(b.h) || b.url}](${b.url || ''})`, ''); break;
      case 'table': { const rows = (b.rows || []).map(r => '| ' + r.map(c => inlMd(c, flavor).replace(/\|/g, '\\|')).join(' | ') + ' |'); if (rows.length) { rows.splice(1, 0, '| ' + (b.rows[0] || []).map(() => '---').join(' | ') + ' |'); lines.push('', ...rows, ''); } break; }
      default: lines.push(t, '');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}).join('\n\n');
const tasksMd = ts => { const g = {}; ts.forEach(t => (g[t.folderId || ''] = g[t.folderId || ''] || []).push(t)); return '# Tasks\n\n' + Object.keys(g).map(k => `## ${k ? (S.get(k) || {}).name : 'Inbox'}\n\n` + g[k].map(t => `- [${S.isDone(t) ? 'x' : ' '}] ${t.title}${t.due ? ` 📅 ${t.due}${t.time ? ' ' + t.time : ''}` : ''}${t.priority === 3 ? ' ⏫' : t.priority === 2 ? ' 🔼' : t.priority === 1 ? ' 🔽' : ''}${t.rec ? ' 🔁 ' + F.recLabel(t.rec).toLowerCase() : ''}${(t.tags || []).map(x => ' #' + x).join('')}` + (t.subtasks || []).map(s => `\n  - [${s.done ? 'x' : ' '}] ${s.text}`).join('')).join('\n')).join('\n\n') + '\n'; };
const schedMd = (a, b) => { const it = F.calItems(a, b); return `# Schedule ${a} – ${b}\n\n` + Object.keys(it).sort().map(d => `## ${D.long(d)}\n\n` + it[d].map(x => `- ${x.t ? D.time(x.t) + (x.end ? '–' + D.time(x.end) : '') : 'All day'} · ${x.k === 't' ? `[${x.done ? 'x' : ' '}] ` : ''}${x.it.title}`).join('\n')).join('\n\n') + '\n'; };

/* ---------- CSV / ICS / JSON ---------- */
const csvCell = (v, sep) => { v = v == null ? '' : String(v); return /["\n\r]/.test(v) || v.includes(sep) ? '"' + v.replace(/"/g, '""') + '"' : v; };
F.toCSV = (ts, sep = ',') => { const fields = S.settings.fields || []; const head = ['Title', 'Status', 'Priority', 'Due', 'Time', 'Start', 'Duration (min)', 'Folder', 'Tags', 'Repeat', 'Notes', 'Subtasks', 'Created', 'Completed', ...fields.map(f => f.name)]; const rows = ts.map(t => [t.title, S.status(t.status).name, F.priOf(t.priority).l, t.due || '', t.time || '', t.start || '', t.dur || '', (S.get(t.folderId) || {}).name || '', (t.tags || []).join('; '), F.recLabel(t.rec), t.desc || '', (t.subtasks || []).map(s => (s.done ? '[x] ' : '[ ] ') + s.text).join(' | '), new Date(t.created).toISOString().slice(0, 10), t.completedAt ? new Date(t.completedAt).toISOString().slice(0, 10) : '', ...fields.map(f => (t.props || {})[f.id] ?? '')]); return '\ufeff' + [head, ...rows].map(r => r.map(c => csvCell(c, sep)).join(sep)).join('\r\n'); };
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const fold = l => { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join('\r\n'); };
const icsDate = d => d.replace(/-/g, ''), icsDT = (d, t) => icsDate(d) + 'T' + t.replace(':', '') + '00';
const rrule = r => { if (!r) return null; if (r.f === 'weekdays') return 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'; const by = r.f === 'weekly' && r.days && r.days.length ? ';BYDAY=' + r.days.map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',') : ''; return `RRULE:FREQ=${r.f.toUpperCase()}${r.n > 1 ? ';INTERVAL=' + r.n : ''}${by}`; };
F.toICS = (opts = {}) => {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atrium//Notes and Tasks//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Atrium'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = (uid, title, date, start, end, allDay, rec, remind, desc, loc, cat) => {
    L.push('BEGIN:VEVENT', 'UID:' + uid + '@folio', 'DTSTAMP:' + stamp, 'SUMMARY:' + icsEsc(title));
    if (allDay || !start) L.push('DTSTART;VALUE=DATE:' + icsDate(date), 'DTEND;VALUE=DATE:' + icsDate(D.add(date, 1)));
    else L.push('DTSTART:' + icsDT(date, start), 'DTEND:' + icsDT(date, end || D.hm(D.mins(start) + 60)));
    const rr = rrule(rec); if (rr) L.push(rr);
    if (desc) L.push('DESCRIPTION:' + icsEsc(desc)); if (loc) L.push('LOCATION:' + icsEsc(loc)); if (cat) L.push('CATEGORIES:' + cat);
    if (remind != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), `TRIGGER:-PT${remind}M`, 'END:VALARM');
    L.push('END:VEVENT');
  };
  if (opts.events !== false) for (const e of S.all('event')) if (!opts.from || e.rec || (e.date >= opts.from && e.date <= opts.to)) ev(e.id, e.title, e.date, e.start, e.end, e.allDay, e.rec, e.remind, e.notes, e.location, 'Event');
  if (opts.tasks !== false) for (const t of S.all('task')) { if (!t.due || (!opts.done && S.isDone(t))) continue; if (opts.from && !t.rec && (t.due < opts.from || t.due > opts.to)) continue; if (opts.folder && !S.subFolders(opts.folder).has(t.folderId)) continue; ev(t.id, (S.isDone(t) ? '✓ ' : '') + t.title, t.due, t.time, t.time ? D.hm(Math.min(1439, D.mins(t.time) + (t.dur || 30))) : null, !t.time, t.rec, t.remind, t.desc, null, 'Task'); }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
};
F.backup = () => JSON.stringify({ app: 'Atrium', version: 1, exported: new Date().toISOString(), items: [...S.items.values()].filter(i => !['backup', 'bkpart'].includes(i.kind)) }, null, 1);

/* ---------- DOCX (WordprocessingML) ---------- */
const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dark = c => { const h = hex(c); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * .299 + g * .587 + b * .114) < 110; };
const hex = c => (/^#([0-9a-f]{6})$/i.exec(c) || [, '222222'])[1];
function runs(h) {
  const d = document.createElement('div'); d.innerHTML = F.sanitize(h || ''); const out = [];
  const walk = (n, f) => { for (const c of n.childNodes) { if (c.nodeType === 3) { if (c.nodeValue) out.push(run(c.nodeValue.replace(/\u00a0/g, ' '), f)); continue; } const t = c.tagName.toLowerCase(); if (t === 'br') { out.push('<w:r><w:br/></w:r>'); continue; } const g = { ...f }; if (t === 'b') g.b = 1; if (t === 'i') g.i = 1; if (t === 'u') g.u = 1; if (t === 's') g.s = 1; if (t === 'code') g.code = 1; if (t === 'mark') g.hl = 1; if (t === 'a') g.link = 1; walk(c, g); } };
  walk(d, {}); return out.join('');
}
const run = (txt, f = {}) => `<w:r><w:rPr>${f.b ? '<w:b/>' : ''}${f.i ? '<w:i/>' : ''}${f.u || f.link ? '<w:u w:val="single"/>' : ''}${f.s ? '<w:strike/>' : ''}${f.code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:shd w:val="clear" w:fill="EEEEEE"/>' : ''}${f.hl ? '<w:highlight w:val="yellow"/>' : ''}${f.link ? '<w:color w:val="1D3CFF"/>' : ''}${f.color ? `<w:color w:val="${f.color}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xe(txt)}</w:t></w:r>`;
const para = (inner, style, ind) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${ind ? `<w:ind w:left="${ind * 360}"/>` : ''}</w:pPr>${inner}</w:p>`;
async function toDocx(o, st) {
  const JSZip = await F.lib(JSZIP, 'JSZip');
  const body = [];
  const docm = buildDoc(o);
  body.push(para(run(docm.title), 'Title')); if (docm.sub) body.push(para(run(docm.sub, { color: hex(st.mute) }), 'Subtitle'));
  const addBlocks = blocks => { let num = {}; for (const b of blocks || []) { const i = b.ind || 0; if (b.t !== 'ol') num = {}; switch (b.t) {
    case 'h1': body.push(para(runs(b.h), 'Heading1')); break; case 'h2': body.push(para(runs(b.h), 'Heading2')); break; case 'h3': body.push(para(runs(b.h), 'Heading3')); break;
    case 'ul': body.push(para(run('•  ') + runs(b.h), 'ListParagraph', i + 1)); break;
    case 'ol': num[i] = (num[i] || 0) + 1; body.push(para(run(num[i] + '.  ') + runs(b.h), 'ListParagraph', i + 1)); break;
    case 'todo': body.push(para(run(b.ck ? '☑  ' : '☐  ') + runs(b.h), 'ListParagraph', i + 1)); break;
    case 'quote': case 'callout': body.push(para(runs(b.h), 'Quote')); break;
    case 'code': F.plain(b.h).split('\n').forEach(l => body.push(para(run(l, { code: 1 }), 'Code'))); break;
    case 'divider': body.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BBBBBB"/></w:pBdr></w:pPr></w:p>'); break;
    case 'toggle': body.push(para(run('▸ ' + F.plain(b.h), { b: 1 }))); if (b.body) body.push(para(runs(b.body), null, 1)); break;
    case 'image': body.push(para(run(`[Image: ${b.cap || (b.att || {}).name || 'image'}]`, { i: 1, color: hex(st.mute) }))); break;
    case 'file': body.push(para(run(`📎 ${(b.att || {}).name || 'Attachment'}`, { i: 1 }))); break;
    case 'bookmark': body.push(para(run(F.plain(b.h) || b.url, { link: 1 }) + run('  ' + (b.url || ''), { color: hex(st.mute) }))); break;
    case 'table': body.push(tbl(b.rows || [])); break;
    default: body.push(para(runs(b.h)));
  } } };
  const tbl = rows => `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:color="BBBBBB"/>`).join('')}</w:tblBorders></w:tblPr>${rows.map((r, k) => `<w:tr>${r.map(c => `<w:tc><w:tcPr>${k === 0 ? `<w:shd w:val="clear" w:fill="${hex(st.acc)}22"/>` : ''}</w:tcPr>${para(k === 0 ? run(F.plain(c), { b: 1 }) : runs(c))}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
  if (['note', 'folder', 'notes'].includes(o.scope)) noteList(o).forEach(n => { if (o.scope !== 'note') body.push(para(run(n.title || 'Untitled'), 'Heading1')); addBlocks(n.blocks); });
  else if (o.scope === 'tasks') { const ts = taskList(o); if (o.layout === 'table') body.push(tbl([['Task', 'Status', 'Priority', 'Due', 'Folder', 'Tags'], ...ts.map(t => [esc(t.title), esc(S.status(t.status).name), esc(F.priOf(t.priority).l), esc(t.due || ''), esc((S.get(t.folderId) || {}).name || ''), esc((t.tags || []).join(', '))])])); else ts.forEach(t => { body.push(para(run(S.isDone(t) ? '☑  ' : '☐  ') + run(t.title, S.isDone(t) ? { s: 1 } : {}) + run('   ' + taskMeta(t), { color: hex(st.mute) }), 'ListParagraph')); (t.subtasks || []).forEach(s => body.push(para(run((s.done ? '☑  ' : '☐  ') + s.text), 'ListParagraph', 2))); }); }
  else if (o.scope === 'schedule') { const it = F.calItems(o.from, o.to); Object.keys(it).sort().forEach(d => { body.push(para(run(D.long(d)), 'Heading2')); it[d].forEach(x => body.push(para(run((x.t ? D.time(x.t) + (x.end ? '–' + D.time(x.end) : '') : 'All day') + '   ', { b: 1, color: hex(st.acc) }) + run(x.it.title), 'ListParagraph'))); }); }
  const font = n => xe(n);
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font(st.fb)}" w:hAnsi="${font(st.fb)}" w:cs="${font(st.fb)}"/><w:sz w:val="22"/><w:color w:val="${dark(st.bg) ? '222222' : hex(st.ink)}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:rFonts w:ascii="${font(st.fd)}" w:hAnsi="${font(st.fd)}"/><w:b/><w:sz w:val="56"/><w:color w:val="${hex(st.acc)}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="320"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style>
${[1, 2, 3].map(n => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="${360 - n * 60}" w:after="80"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:rFonts w:ascii="${font(st.fd)}" w:hAnsi="${font(st.fd)}"/><w:b/><w:sz w:val="${[0, 36, 30, 26][n]}"/>${n === 1 ? `<w:color w:val="${hex(st.acc)}"/>` : ''}</w:rPr></w:style>`).join('')}
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${hex(st.acc)}"/></w:pBdr><w:ind w:left="240"/></w:pPr><w:rPr><w:i/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/><w:shd w:val="clear" w:fill="F2F2F2"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/></w:pPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style></w:styles>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="${o.size === 'letter' ? 12240 : 11906}" w:h="${o.size === 'letter' ? 15840 : 16838}"/><w:pgMar w:top="1300" w:right="1300" w:bottom="1300" w:left="1300" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  zip.file('word/document.xml', doc); zip.file('word/styles.xml', styles);
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(docm.title)}</dc:title><dc:creator>Atrium</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+/, '')}</dcterms:created></cp:coreProperties>`);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ---------- PDF ---------- */
async function toPdf(o, st, onProgress) {
  const [{ jsPDF }, h2c] = await Promise.all([F.lib(JSPDF, 'jspdf'), F.lib(H2C, 'html2canvas')]);
  const { pages, holder, PW, PH } = await paginate(buildDoc(o), st, o.size);
  const pdf = new jsPDF({ unit: 'px', format: [PW, PH], hotfixes: ['px_scaling'], compress: true });
  for (let i = 0; i < pages.length; i++) {
    onProgress && onProgress(i + 1, pages.length);
    const c = await h2c(pages[i], { scale: 2, backgroundColor: st.bg, useCORS: true, logging: false });
    if (i) pdf.addPage([PW, PH]);
    pdf.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, PW, PH);
  }
  holder.remove();
  return pdf.output('blob');
}

/* ---------- export view ---------- */
const FORMATS = { pdf: ['PDF', 'Styled pages'], html: ['HTML', 'Web page'], md: ['Markdown', '.md'], docx: ['Word', '.docx'], csv: ['CSV', 'Spreadsheet'], json: ['JSON', 'Data'], ics: ['Calendar', '.ics'], zip: ['MD zip', 'One file each'] };
const SCOPEFMT = { note: ['pdf', 'html', 'md', 'docx', 'json'], folder: ['pdf', 'html', 'md', 'docx', 'zip', 'json'], notes: ['pdf', 'html', 'md', 'docx', 'zip', 'json'], tasks: ['pdf', 'html', 'csv', 'md', 'docx', 'ics', 'json'], schedule: ['pdf', 'html', 'ics', 'md', 'docx'], backup: ['json'] };
V.export = root => {
  const o = F.st.export = { scope: 'notes', fmt: 'pdf', style: 'clean', size: 'a4', layout: 'checklist', flavor: 'obsidian', sep: ',', done: false, range: 'week', from: D.today(), to: D.add(D.today(), 6), ...F.ls.get('exopt', {}), ...(F.st.export || {}) };
  if (o.scope === 'note' && !S.get(o.id)) o.scope = 'notes';
  if (!SCOPEFMT[o.scope].includes(o.fmt)) o.fmt = SCOPEFMT[o.scope][0];
  const opt = (v, l, c) => `<option value="${esc(v)}" ${String(c ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const styled = ['pdf', 'html', 'docx'].includes(o.fmt);
  const scopes = [['notes', 'All notes', 'note'], ['folder', 'A folder', 'folder'], ['tasks', 'Tasks', 'tasks'], ['schedule', 'Schedule', 'cal'], ['backup', 'Full backup', 'archive']];
  if (o.id && S.get(o.id)) scopes.unshift(['note', 'This note', 'pencil']);
  const allStyles = [F.matchThemeStyle(), ...F.EXPORT_STYLES];
  root.innerHTML = `<div class="exw"><div class="exo">
    <div class="fld">What to export<div class="seg" id="xsc">${scopes.map(([k, l, i]) => `<button class="${o.scope === k ? 'on' : ''}" data-sc="${k}">${ic(i)}${l}</button>`).join('')}</div></div>
    ${o.scope === 'note' ? `<div class="small muted">${ic('note')} ${esc(S.get(o.id).title || 'Untitled')}</div>` : ''}
    ${o.scope === 'folder' || o.scope === 'tasks' ? `<label class="fld">${o.scope === 'folder' ? 'Folder' : 'From folder'}<select class="inp" id="xfo">${o.scope === 'tasks' ? opt('', 'All folders', o.folder || '') : ''}${F.folderOptions(o.folder)}</select></label>` : ''}
    ${o.scope === 'schedule' ? `<div class="grid2"><label class="fld">From<input type="date" class="inp" id="xfrom" value="${esc(o.from)}"></label><label class="fld">To<input type="date" class="inp" id="xto" value="${esc(o.to)}"></label></div><div class="seg">${[['week', 'This week'], ['2w', 'Next 2 weeks'], ['month', 'This month']].map(([k, l]) => `<button data-rg="${k}">${l}</button>`).join('')}</div>` : ''}
    <div class="fld">Format<div class="fmt">${SCOPEFMT[o.scope].map(k => `<button class="${o.fmt === k ? 'on' : ''}" data-fm="${k}">${FORMATS[k][0]}<small>${FORMATS[k][1]}</small></button>`).join('')}</div></div>
    ${styled ? `<div class="fld">Style · ${esc(styleById(o.style).name)}<div class="exs">${allStyles.map(s => `<button class="${o.style === s.id ? 'on' : ''}" data-st="${s.id}"><div class="sp2" style="background:${s.bg}"><i style="background:${s.acc};width:70%;height:7px"></i><i style="background:${s.ink};opacity:.5;width:90%"></i><i style="background:${s.ink};opacity:.3;width:60%"></i><i style="background:${s.a2};width:30%"></i></div><span>${esc(s.name)}</span></button>`).join('')}</div></div>` : ''}
    <div class="grid2">
      ${o.fmt === 'pdf' || o.fmt === 'docx' ? `<label class="fld">Page size<select class="inp" id="xsz">${opt('a4', 'A4', o.size)}${opt('letter', 'US Letter', o.size)}</select></label>` : ''}
      ${o.scope === 'tasks' && styled ? `<label class="fld">Layout<select class="inp" id="xly">${opt('checklist', 'Checklist', o.layout)}${opt('table', 'Table', o.layout)}</select></label>` : ''}
      ${o.scope === 'schedule' && styled ? `<label class="fld">Layout<select class="inp" id="xly">${opt('agenda', 'Agenda', o.layout)}${opt('planner', 'Weekly planner', o.layout)}</select></label>` : ''}
      ${o.fmt === 'md' || o.fmt === 'zip' ? `<label class="fld">Markdown flavour<select class="inp" id="xfl">${opt('obsidian', 'Obsidian (wikilinks, front matter)', o.flavor)}${opt('github', 'GitHub / Notion import', o.flavor)}</select></label>` : ''}
      ${o.fmt === 'csv' ? `<label class="fld">Separator<select class="inp" id="xsep">${opt(',', 'Comma', o.sep)}${opt(';', 'Semicolon (Excel EU)', o.sep)}${opt('\t', 'Tab', o.sep)}</select></label>` : ''}
      ${o.scope === 'tasks' ? `<label class="fld">Completed tasks<select class="inp" id="xdn">${opt('0', 'Leave out', o.done ? '1' : '0')}${opt('1', 'Include', o.done ? '1' : '0')}</select></label>` : ''}
    </div>
    ${styled ? `<label class="fld">Title<input class="inp" id="xti" value="${esc(o.title || '')}" placeholder="Use the default title"></label>` : ''}
    <div class="row"><button class="btn pri" id="xgo" style="flex:1">${ic('download')} Export ${esc(FORMATS[o.fmt][0])}</button>${['md', 'csv', 'json', 'ics', 'html'].includes(o.fmt) ? `<button class="btn" id="xcp">${ic('copy')} Copy</button>` : ''}</div>
    <p class="small muted" id="xmsg" style="margin:0">${o.fmt === 'pdf' ? 'PDF pages are rendered as high-resolution images of the chosen style.' : o.fmt === 'ics' ? 'Import the .ics file into Google Calendar, Apple Calendar or Outlook.' : o.fmt === 'json' ? 'JSON keeps everything and can be imported back into Atrium.' : ''}</p>
    <div class="card2"><b style="font:700 15px var(--fd)">${ic('upload')} Import</b><div class="row"><button class="btn sm" data-imp="json">Atrium backup</button><button class="btn sm" data-imp="md">Markdown / text</button><button class="btn sm" data-imp="csv">Tasks CSV</button><button class="btn sm" data-imp="ics">Calendar .ics</button></div><span class="small muted">Markdown files become notes, CSV rows become tasks, and calendar files become events.</span></div>
    ${F.Backup ? F.Backup.card() : ''}
  </div><div class="expv" id="xpv"><p class="muted">Preparing preview…</p></div></div>`;
  const save = () => { const { scope, fmt, style, size, layout, flavor, sep, done } = o; F.ls.set('exopt', { fmt, style, size, layout, flavor, sep, done }); };
  const re = () => { save(); F.renderView(); };
  root.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { o.scope = b.dataset.sc; if (o.scope === 'folder' && !o.folder) o.folder = (S.all('folder')[0] || {}).id; o.layout = o.scope === 'schedule' ? 'agenda' : 'checklist'; re(); });
  root.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { o.fmt = b.dataset.fm; re(); });
  root.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { o.style = b.dataset.st; re(); });
  root.querySelectorAll('[data-rg]').forEach(b => b.onclick = () => { const td = D.today(); if (b.dataset.rg === 'week') { o.from = D.sow(td, S.settings.weekStart ?? 1); o.to = D.add(o.from, 6); } else if (b.dataset.rg === '2w') { o.from = td; o.to = D.add(td, 13); } else { const d = D.parse(td); o.from = D.key(new Date(d.getFullYear(), d.getMonth(), 1)); o.to = D.key(new Date(d.getFullYear(), d.getMonth() + 1, 0)); } re(); });
  const bind = (id, k, fn = v => v) => { const el = F.$(id, root); if (el) el.onchange = () => { o[k] = fn(el.value); re(); }; };
  bind('#xfo', 'folder', v => v || null); bind('#xfrom', 'from'); bind('#xto', 'to'); bind('#xsz', 'size'); bind('#xly', 'layout'); bind('#xfl', 'flavor'); bind('#xsep', 'sep'); bind('#xdn', 'done', v => v === '1'); bind('#xti', 'title');
  if (o.scope === 'schedule' && !['agenda', 'planner'].includes(o.layout)) o.layout = 'agenda';
  if (o.scope === 'tasks' && !['checklist', 'table'].includes(o.layout)) o.layout = 'checklist';
  F.$('#xgo', root).onclick = () => runExport(o);
  const cp = F.$('#xcp', root); if (cp) cp.onclick = async () => { const t = await textOut(o); navigator.clipboard.writeText(t).then(() => F.toast('Copied to clipboard', 'copy'), () => F.toast('Copy was blocked here')); };
  root.querySelectorAll('[data-imp]').forEach(b => b.onclick = () => F.importFiles(b.dataset.imp));
  F.Backup && F.Backup.bind(root);
  preview(o);
};
async function textOut(o) {
  if (o.fmt === 'md') return o.scope === 'tasks' ? tasksMd(taskList(o)) : o.scope === 'schedule' ? schedMd(o.from, o.to) : F.toMarkdown(noteList(o), o.flavor);
  if (o.fmt === 'csv') return F.toCSV(taskList(o), o.sep);
  if (o.fmt === 'ics') return F.toICS(o.scope === 'schedule' ? { from: o.from, to: o.to } : { events: false, done: o.done, folder: o.folder });
  if (o.fmt === 'json') return o.scope === 'backup' ? F.backup() : JSON.stringify(o.scope === 'tasks' ? taskList(o) : noteList(o), null, 2);
  if (o.fmt === 'html') return fullHtml(buildDoc(o), styleById(o.style));
  return '';
}
let pvToken = 0;
async function preview(o) {
  const pv = F.$('#xpv'); if (!pv) return; const tok = ++pvToken;
  if (['md', 'csv', 'json', 'ics'].includes(o.fmt) || o.fmt === 'zip') { const t = o.fmt === 'zip' ? noteList(o).map(n => `── ${fileSafe(n.title)}.md ──\n` + F.toMarkdown([n], o.flavor).slice(0, 600)).join('\n\n') : await textOut(o); pv.innerHTML = `<pre>${esc(t.length > 60000 ? t.slice(0, 60000) + '\n…' : t)}</pre>`; return; }
  const st = styleById(o.style);
  const { pages, holder, PW } = await paginate(buildDoc(o), st, o.size);
  if (tok !== pvToken) { holder.remove(); return; }
  const avail = Math.max(260, pv.clientWidth - 48), sc = Math.min(1, avail / PW);
  pv.innerHTML = '';
  pages.slice(0, 12).forEach(p => { const w = document.createElement('div'); w.style.cssText = `width:${PW * sc}px;height:${p.offsetHeight * sc}px;flex:none`; const c = p.cloneNode(true); c.style.transform = `scale(${sc})`; c.style.transformOrigin = 'top left'; c.classList.add('pg'); w.appendChild(c); pv.appendChild(w); });
  if (pages.length > 12) pv.insertAdjacentHTML('beforeend', `<p class="muted small">+${pages.length - 12} more pages</p>`);
  pv.insertAdjacentHTML('afterbegin', `<p class="muted small" style="margin:0">${pages.length} page${pages.length > 1 ? 's' : ''} · ${o.fmt === 'docx' ? 'Word keeps the fonts, colours and headings of this style' : o.fmt === 'html' ? 'The web page uses this style in one continuous page' : esc(st.name)}</p>`);
  holder.remove();
}
async function runExport(o) {
  const btn = F.$('#xgo'), msg = F.$('#xmsg'); const label = btn.innerHTML; btn.disabled = true;
  const name = fileSafe(o.title || (o.scope === 'note' ? (S.get(o.id) || {}).title : o.scope === 'folder' ? (S.get(o.folder) || {}).name : o.scope === 'schedule' ? `Schedule ${o.from} to ${o.to}` : o.scope === 'backup' ? `Atrium backup ${D.today()}` : o.scope === 'tasks' ? 'Tasks' : 'Notes'));
  try {
    let data, ext = o.fmt;
    if (o.fmt === 'pdf') { btn.textContent = 'Rendering…'; data = await toPdf(o, styleById(o.style), (i, n) => { btn.textContent = `Rendering page ${i} of ${n}…`; }); }
    else if (o.fmt === 'docx') { btn.textContent = 'Building…'; data = await toDocx(o, styleById(o.style)); }
    else if (o.fmt === 'zip') { const JSZip = await F.lib(JSZIP, 'JSZip'); const zip = new JSZip(); const used = {}; noteList(o).forEach(n => { let fn = fileSafe(n.title); used[fn] = (used[fn] || 0) + 1; if (used[fn] > 1) fn += ' ' + used[fn]; const path = S.get(n.folderId) ? S.folderPath(n.folderId).map(f => fileSafe(f.name)).join('/') + '/' : ''; zip.file(path + fn + '.md', F.toMarkdown([n], o.flavor)); }); data = await zip.generateAsync({ type: 'blob' }); }
    else data = await textOut(o);
    btn.textContent = 'Saving…';
    await F.saveFile(name + '.' + ext, data);
  } catch (e) { console.error(e); F.toast(e.message || 'Export failed'); if (msg) msg.textContent = e.message || 'Export failed'; }
  btn.disabled = false; btn.innerHTML = label;
}

/* ---------- import ---------- */
F.mdToBlocks = md => {
  const blocks = []; let code = null; const lines = md.replace(/\r/g, '').split('\n');
  let i = 0; if (lines[0] === '---') { i = lines.indexOf('---', 1) + 1 || 0; }
  for (; i < lines.length; i++) {
    const raw = lines[i];
    if (/^```/.test(raw)) { if (code) { blocks.push({ id: F.uid('b'), t: 'code', h: esc(code.join('\n')) }); code = null; } else code = []; continue; }
    if (code) { code.push(raw); continue; }
    const ind = Math.min(4, Math.floor((raw.match(/^\s*/)[0].replace(/\t/g, '  ').length) / 2)); const s = raw.trim(); let m;
    const fmt = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/==(.+?)==/g, '<mark>$1</mark>').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');
    if (!s) continue;
    if ((m = s.match(/^(#{1,4})\s+(.*)/))) blocks.push({ id: F.uid('b'), t: 'h' + Math.min(3, m[1].length), h: fmt(m[2]) });
    else if ((m = s.match(/^[-*+]\s+\[( |x)\]\s+(.*)/i))) blocks.push({ id: F.uid('b'), t: 'todo', ck: m[1].toLowerCase() === 'x', h: fmt(m[2]), ind });
    else if ((m = s.match(/^[-*+]\s+(.*)/))) blocks.push({ id: F.uid('b'), t: 'ul', h: fmt(m[1]), ind });
    else if ((m = s.match(/^\d+[.)]\s+(.*)/))) blocks.push({ id: F.uid('b'), t: 'ol', h: fmt(m[1]), ind });
    else if ((m = s.match(/^>\s?(.*)/))) blocks.push({ id: F.uid('b'), t: 'quote', h: fmt(m[1]) });
    else if (/^(-{3,}|\*{3,})$/.test(s)) blocks.push({ id: F.uid('b'), t: 'divider' });
    else if (/^\|.*\|$/.test(s)) { const rows = []; while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) { const r = lines[i].trim().slice(1, -1).split('|').map(c => fmt(c.trim())); if (!r.every(c => /^:?-+:?$/.test(c))) rows.push(r); i++; } i--; blocks.push({ id: F.uid('b'), t: 'table', rows }); }
    else blocks.push({ id: F.uid('b'), t: 'p', h: fmt(s) });
  }
  return blocks.length ? blocks : [{ id: F.uid('b'), t: 'p', h: '' }];
};
const parseCSV = (text) => { const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : text.includes('\t') && !text.includes(',') ? '\t' : ','; const rows = []; let row = [], cell = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows.filter(r => r.some(x => x.trim())); };
F.importFiles = kind => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = kind !== 'json';
  inp.accept = { json: '.json,application/json', md: '.md,.markdown,.txt,text/plain,text/markdown', csv: '.csv,text/csv', ics: '.ics,text/calendar' }[kind];
  inp.onchange = async () => {
    let n = 0;
    for (const f of inp.files) {
      const text = (await f.text()).replace(/^\ufeff/, '');
      try {
        if (kind === 'json') { const data = JSON.parse(text); const items = Array.isArray(data) ? data : data.items; if (!Array.isArray(items)) throw new Error('Not a Atrium backup'); for (const it of items) { if (!it || !it.id || !it.kind || it.kind === 'backup' || it.kind === 'bkpart') continue; if (it.id === 'settings') { S.set({ ...it, id: 'settings' }); continue; } S.items.set(it.id, it); F.Sync.mark(it.id); n++; } S.emit(); }
        else if (kind === 'md') { const blocks = F.mdToBlocks(text); let title = f.name.replace(/\.(md|markdown|txt)$/i, ''); if (blocks[0] && blocks[0].t === 'h1') { title = F.plain(blocks[0].h); blocks.shift(); } const fm = text.match(/^---\n([\s\S]*?)\n---/); const tags = fm && (fm[1].match(/tags:\s*\[(.*)\]/) || [])[1]; S.create('note', { title, blocks: blocks.length ? blocks : [{ id: F.uid('b'), t: 'p', h: '' }], tags: tags ? tags.split(',').map(s => s.trim()).filter(Boolean) : [] }); n++; }
        else if (kind === 'csv') { const rows = parseCSV(text); const head = rows.shift().map(h => h.toLowerCase().trim()); const col = (...names) => head.findIndex(h => names.some(x => h === x || h.startsWith(x))); const ci = { title: col('title', 'name', 'task', 'content', 'subject'), due: col('due', 'date', 'deadline'), pri: col('priority'), tags: col('tags', 'labels'), st: col('status'), desc: col('notes', 'description', 'desc'), fo: col('folder', 'project', 'list'), time: col('time') };
          for (const r of rows) { const title = (r[ci.title] || '').trim(); if (!title) continue; let folderId = null; const fn = ci.fo >= 0 ? (r[ci.fo] || '').trim() : ''; if (fn) { let fo = S.all('folder').find(x => x.name.toLowerCase() === fn.toLowerCase()); if (!fo) fo = S.create('folder', { name: fn }); folderId = fo.id; } let due = ci.due >= 0 ? (r[ci.due] || '').trim() : ''; if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) { const p = F.parseQuick('x ' + due); due = p.fields.due || (isNaN(Date.parse(due)) ? '' : D.key(new Date(due))); } const pr = ci.pri >= 0 ? (r[ci.pri] || '').toLowerCase() : ''; const st = ci.st >= 0 ? (r[ci.st] || '').toLowerCase() : ''; const stObj = S.settings.statuses.find(s => s.name.toLowerCase() === st || s.id === st);
            S.create('task', { title, due: due || null, time: ci.time >= 0 && /^\d{1,2}:\d{2}$/.test(r[ci.time] || '') ? r[ci.time].padStart(5, '0') : null, priority: /high|urgent|^1$|p1/.test(pr) ? 3 : /med|^2$|p2/.test(pr) ? 2 : /low|^3$|p3/.test(pr) ? 1 : 0, tags: ci.tags >= 0 ? (r[ci.tags] || '').split(/[;,]/).map(s => s.trim().replace(/^#/, '')).filter(Boolean) : [], status: stObj ? stObj.id : /done|complete/.test(st) ? S.doneId() : 'todo', completedAt: stObj && stObj.id === S.doneId() || /done|complete/.test(st) ? Date.now() : undefined, desc: ci.desc >= 0 ? r[ci.desc] || '' : '', folderId }); n++; } }
        else if (kind === 'ics') { const un = text.replace(/\r?\n[ \t]/g, ''); for (const blk of un.split('BEGIN:VEVENT').slice(1)) { const g = k => { const m = blk.match(new RegExp('^' + k + '(?:;[^:\\n]*)?:(.*)$', 'm')); return m ? m[1].trim().replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1') : ''; }; const ds = g('DTSTART'), de = g('DTEND'); if (!ds) continue; const dd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; const tt = s => s.length >= 13 ? `${s.slice(9, 11)}:${s.slice(11, 13)}` : null; let date = dd(ds), start = tt(ds), end = de ? tt(de) : null; if (/Z$/.test(ds)) { const z = new Date(Date.UTC(+ds.slice(0, 4), +ds.slice(4, 6) - 1, +ds.slice(6, 8), +ds.slice(9, 11), +ds.slice(11, 13))); date = D.key(z); start = D.hm(z.getHours() * 60 + z.getMinutes()); if (de) { const ze = new Date(Date.UTC(+de.slice(0, 4), +de.slice(4, 6) - 1, +de.slice(6, 8), +de.slice(9, 11), +de.slice(11, 13))); end = D.hm(ze.getHours() * 60 + ze.getMinutes()); } } const rr = g('RRULE'); const fq = (rr.match(/FREQ=(\w+)/) || [])[1]; S.create('event', { title: g('SUMMARY') || 'Event', date, start: start || '09:00', end: end || start || '10:00', allDay: !start, location: g('LOCATION'), notes: g('DESCRIPTION'), rec: fq ? { f: fq.toLowerCase(), n: +((rr.match(/INTERVAL=(\d+)/) || [])[1] || 1) } : null }); n++; } }
      } catch (e) { F.toast(`Couldn’t import ${f.name}: ${e.message}`); }
    }
    if (n) F.toast(`Imported ${n} item${n === 1 ? '' : 's'}`, 'upload');
  };
  inp.click();
};
}
