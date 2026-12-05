/* Atrium core: utilities, dates, themes, data store and cloud sync */
window.F = window.F || {};
{
const F = window.F;

/* ---------- utilities ---------- */
F.$ = (s, r = document) => r.querySelector(s);
F.$$ = (s, r = document) => [...r.querySelectorAll(s)];
F.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
F.uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
F.ic = (n, cls = '') => `<svg class="i ${cls}"><use href="#i-${n}"/></svg>`;
F.clone = o => JSON.parse(JSON.stringify(o));
F.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
F.ls = {
  get(k, d) { try { const v = localStorage.getItem('folio:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('folio:' + k, JSON.stringify(v)); } catch {} }
};
F.plain = html => { const d = document.createElement('div'); d.innerHTML = F.sanitize(html || ''); return d.textContent || ''; };
F.fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
F.COLORS = ['#e5484d', '#f76b15', '#f0a020', '#2fb27a', '#12a594', '#3e8bff', '#5b5bd6', '#a36bf0', '#e93d82', '#8d7f6a', '#64748b', '#0ea5a4'];
F.ICONS = ['folder', 'briefcase', 'book', 'heart', 'leaf', 'globe', 'code', 'music', 'camera', 'coffee', 'rocket', 'home', 'star', 'flag', 'bulb', 'pen', 'dumbbell', 'cart', 'plane', 'cap', 'target', 'user', 'note', 'flame', 'palette', 'archive'];

/* sanitize rich inline html: allow only a small set of inline tags */
F.sanitize = html => {
  const src = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html').body.firstChild;
  const out = document.createElement('div');
  const walk = (node, into) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) { into.appendChild(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toLowerCase();
      const map = { strong: 'b', em: 'i', strike: 's', del: 's' };
      const t = map[tag] || tag;
      if (['b', 'i', 'u', 's', 'code', 'mark', 'br'].includes(t)) {
        const el = document.createElement(t);
        if (t === 'mark' && /^(pink|blue|green|purple)$/.test(n.getAttribute('data-c') || '')) el.setAttribute('data-c', n.getAttribute('data-c'));
        into.appendChild(el); walk(n, el);
      } else if (t === 'a') {
        const el = document.createElement('a');
        if (n.classList.contains('wl')) {
          el.className = 'wl'; el.setAttribute('data-id', (n.getAttribute('data-id') || '').replace(/[^\w.:-]/g, ''));
          el.setAttribute('data-k', (n.getAttribute('data-k') || 'n').replace(/[^a-z]/g, ''));
        } else {
          const h = n.getAttribute('href') || '';
          if (/^https?:\/\//i.test(h) || /^mailto:/i.test(h)) { el.setAttribute('href', h); el.className = 'ext'; el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); }
        }
        into.appendChild(el); walk(n, el);
      } else if (tag === 'div' || tag === 'p') {
        if (into.childNodes.length) into.appendChild(document.createElement('br'));
        walk(n, into);
      } else walk(n, into);
    }
  };
  walk(src, out);
  return out.innerHTML;
};

/* ---------- dates (local, YYYY-MM-DD) ---------- */
const pad = n => String(n).padStart(2, '0');
const D = F.D = {
  key: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  today: () => D.key(new Date()),
  parse: s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); },
  add: (s, n) => { const d = D.parse(s); d.setDate(d.getDate() + n); return D.key(d); },
  addM: (s, n) => { const d = D.parse(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return D.key(d); },
  diff: (a, b) => Math.round((D.parse(b) - D.parse(a)) / 864e5),
  dow: s => D.parse(s).getDay(),
  sow: (s, ws = 1) => { const w = D.dow(s); return D.add(s, -((w - ws + 7) % 7)); },
  MON: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  MONL: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  DAY: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  DAYL: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  short: s => { const d = D.parse(s); return `${d.getDate()} ${D.MON[d.getMonth()]}`; },
  long: s => { const d = D.parse(s); return `${D.DAYL[d.getDay()]} ${d.getDate()} ${D.MONL[d.getMonth()]}`; },
  label: s => {
    if (!s) return '';
    const t = D.today(), n = D.diff(t, s);
    if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
    const d = D.parse(s);
    if (n > 1 && n < 7) return D.DAYL[d.getDay()];
    const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
    return `${D.DAY[d.getDay()]} ${d.getDate()} ${D.MON[d.getMonth()]}${y}`;
  },
  time: t => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    if (F.S && F.S.settings.clock24) return `${pad(h)}:${pad(m)}`;
    const ap = h >= 12 ? 'pm' : 'am', hh = h % 12 || 12;
    return m ? `${hh}:${pad(m)}${ap}` : `${hh}${ap}`;
  },
  mins: t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); },
  hm: m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`,
  nowMin: () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); },
  rel: ts => {
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    return D.short(D.key(new Date(ts)));
  }
};

/* recurrence: does rule occur on date s (given anchor date a)? */
F.occurs = (rec, a, s) => {
  if (!rec || !a || s < a) return s === a;
  if (rec.until && s > rec.until) return false;
  const n = D.diff(a, s), iv = rec.n || 1;
  switch (rec.f) {
    case 'daily': return n % iv === 0;
    case 'weekdays': { const w = D.dow(s); return w > 0 && w < 6; }
    case 'weekly': {
      const days = rec.days && rec.days.length ? rec.days : [D.dow(a)];
      if (!days.includes(D.dow(s))) return false;
      return Math.floor(D.diff(D.sow(a, 0), D.sow(s, 0)) / 7) % iv === 0;
    }
    case 'monthly': { const A = D.parse(a), S = D.parse(s); const m = (S.getFullYear() - A.getFullYear()) * 12 + S.getMonth() - A.getMonth(); return S.getDate() === A.getDate() && m % iv === 0; }
    case 'yearly': { const A = D.parse(a), S = D.parse(s); return S.getDate() === A.getDate() && S.getMonth() === A.getMonth(); }
  }
  return false;
};
F.nextOcc = (rec, a, after) => { let s = D.add(after, 1); for (let i = 0; i < 800; i++) { if (F.occurs(rec, a, s)) return s; s = D.add(s, 1); } return null; };
F.recLabel = r => !r ? '' : ({ daily: r.n > 1 ? `Every ${r.n} days` : 'Daily', weekdays: 'Weekdays', weekly: r.n > 1 ? `Every ${r.n} weeks` : (r.days && r.days.length > 1 ? 'Weekly on ' + r.days.map(d => D.DAY[d]).join(', ') : 'Weekly'), monthly: r.n > 1 ? `Every ${r.n} months` : 'Monthly', yearly: 'Yearly' })[r.f] || '';

/* ---------- fonts & themes ---------- */
F.FONTS = {
  'Inter': 'Inter:wght@400;500;600;700', 'Inter Tight': 'Inter+Tight:wght@500;600;700;800', 'Geist': 'Geist:wght@400;500;600;700;800',
  'Archivo': 'Archivo:wdth,wght@100..125,400..800', 'Manrope': 'Manrope:wght@400;500;600;700;800', 'DM Sans': 'DM+Sans:opsz,wght@9..40,400..800',
  'Nunito': 'Nunito:wght@400;500;600;700;800', 'Fredoka': 'Fredoka:wght@400;500;600;700', 'Quicksand': 'Quicksand:wght@400;500;600;700',
  'Fraunces': 'Fraunces:opsz,wght@9..144,400..800', 'Playfair Display': 'Playfair+Display:wght@500;600;700;800', 'DM Serif Display': 'DM+Serif+Display',
  'Instrument Serif': 'Instrument+Serif', 'Newsreader': 'Newsreader:opsz,wght@6..72,400..700', 'Space Grotesk': 'Space+Grotesk:wght@400;500;600;700',
  'JetBrains Mono': 'JetBrains+Mono:wght@400;500;700', 'Syne': 'Syne:wght@500;600;700;800', 'Outfit': 'Outfit:wght@400;500;600;700;800',
  'Lora': 'Lora:wght@400;500;600;700', 'IBM Plex Sans': 'IBM+Plex+Sans:wght@400;500;600;700', 'IBM Plex Mono': 'IBM+Plex+Mono:wght@400;500;600;700',
  'Caveat': 'Caveat:wght@500;700', 'Sora': 'Sora:wght@400;500;600;700;800', 'Literata': 'Literata:opsz,wght@7..72,400..700',
  'Bebas Neue': 'Bebas+Neue', 'Work Sans': 'Work+Sans:wght@400;500;600;700', 'Baloo 2': 'Baloo+2:wght@400;500;600;700;800', 'Courier Prime': 'Courier+Prime:wght@400;700'
};
F.fontStack = n => {
  const serif = ['Fraunces', 'Playfair Display', 'DM Serif Display', 'Instrument Serif', 'Newsreader', 'Lora', 'Literata'];
  const mono = ['JetBrains Mono', 'IBM Plex Mono', 'Courier Prime'];
  return `'${n}', ${serif.includes(n) ? 'Georgia, serif' : mono.includes(n) ? 'ui-monospace, monospace' : n === 'Caveat' ? 'cursive' : 'system-ui, sans-serif'}`;
};
const T = (id, name, fam, dark, bg, side, surf, ink, mute, line, acc, accInk, a2, hl, fd, fb, r, bw, tex, sh) => ({ id, name, fam, dark, bg, side, surf, raise: surf, ink, mute, line, acc, accInk, a2, hl, fd, fb, r, bw, tex, sh });
const SH = '0 1px 2px rgba(0,0,0,.05),0 4px 16px rgba(0,0,0,.06)', SHD = '0 1px 2px rgba(0,0,0,.4),0 6px 20px rgba(0,0,0,.35)', SHN = 'none', SHB = '4px 4px 0 var(--ink)';
F.THEMES = [
  T('porcelain', 'Porcelain', 'Clean minimal', 0, '#ffffff', '#f6f6f4', '#ffffff', '#16171b', '#6b6f78', '#e7e7e3', '#3a5cff', '#fff', '#ff8a3d', '#fff2a8', 'Inter Tight', 'Inter', 10, 1, 'none', SH),
  T('graphite', 'Graphite', 'Clean minimal', 0, '#f3f3f1', '#ebebe8', '#ffffff', '#111111', '#6a6a66', '#dcdcd7', '#111111', '#fff', '#ff5a1f', '#ffe98a', 'Geist', 'Geist', 8, 1, 'none', SH),
  T('swiss', 'Swiss', 'Clean minimal', 0, '#ffffff', '#ffffff', '#ffffff', '#0b0b0b', '#5f5f5f', '#0b0b0b', '#e4002b', '#fff', '#0b0b0b', '#ffe14d', 'Archivo', 'Archivo', 0, 1, 'none', SHN),
  T('linen', 'Linen', 'Clean minimal', 0, '#f7f4ee', '#efebe3', '#fffdf9', '#2a2622', '#78716a', '#e4ddd1', '#2f6f73', '#fff', '#d9822b', '#fbe7a1', 'Manrope', 'Manrope', 12, 1, 'none', SH),
  T('cloud', 'Cloud', 'Clean minimal', 0, '#fbfbfd', '#f2f3f7', '#ffffff', '#1c1d22', '#71737c', '#e5e6ec', '#5b5bd6', '#fff', '#12a594', '#ffefb0', 'DM Sans', 'DM Sans', 14, 1, 'dots', SH),
  T('sage', 'Sage Paper', 'Clean minimal', 0, '#f4f6f1', '#eaeee5', '#fdfefb', '#1f2a1f', '#667062', '#dbe2d4', '#3f7d4f', '#fff', '#c9772f', '#f4ecb0', 'Outfit', 'Outfit', 12, 1, 'grid', SH),
  T('peach', 'Peach Fuzz', 'Cozy pastel', 0, '#fff5ef', '#ffe9de', '#fffaf7', '#3b2621', '#8a6a62', '#f6d9cc', '#ff7b54', '#fff', '#8f7bff', '#ffe08a', 'Fredoka', 'Nunito', 18, 1, 'dots', '0 2px 0 rgba(160,80,50,.08),0 8px 24px rgba(160,80,50,.08)'),
  T('lavender', 'Lavender Haze', 'Cozy pastel', 0, '#f6f2ff', '#ede6ff', '#fdfbff', '#2c2440', '#7a7091', '#e2d9f7', '#8a63f2', '#fff', '#ff8fb1', '#ffe6a0', 'Quicksand', 'Nunito', 18, 1, 'dots', '0 8px 24px rgba(110,80,200,.1)'),
  T('matcha', 'Matcha Latte', 'Cozy pastel', 0, '#f3f6e9', '#e8eed8', '#fbfdf5', '#28311c', '#6f7a5c', '#dbe3c6', '#6c9a3c', '#fff', '#d98e5f', '#f3e59a', 'Baloo 2', 'Nunito', 16, 1, 'lines', '0 6px 20px rgba(80,110,40,.1)'),
  T('bubblegum', 'Bubblegum', 'Cozy pastel', 0, '#fff1f6', '#ffe3ee', '#fffafc', '#3d1f2c', '#946a7b', '#f8d3e2', '#ec4c8b', '#fff', '#3fb8c9', '#fff0a0', 'Fredoka', 'Quicksand', 20, 1, 'dots', '0 8px 24px rgba(230,80,140,.12)'),
  T('sky', 'Sky Cotton', 'Cozy pastel', 0, '#eef6ff', '#e1eefc', '#fbfdff', '#1c2b3d', '#64758a', '#d3e3f5', '#3d8be0', '#fff', '#ff9e6d', '#fff1a6', 'Nunito', 'Nunito', 16, 1, 'grid', '0 8px 24px rgba(50,110,190,.1)'),
  T('sorbet', 'Lemon Sorbet', 'Cozy pastel', 0, '#fffbea', '#fff4cc', '#fffdf6', '#3a3112', '#857a52', '#f2e6b2', '#e09a00', '#fff', '#6aa7e8', '#ffd2e3', 'Baloo 2', 'Quicksand', 16, 1, 'dots', '0 6px 20px rgba(190,150,20,.12)'),
  T('midnight', 'Midnight', 'Dark & moody', 1, '#0f1117', '#0b0d12', '#161922', '#e8eaf0', '#8b90a0', '#252a36', '#7c9cff', '#0b0d12', '#ff9e64', '#4a4320', 'Inter Tight', 'Inter', 10, 1, 'none', SHD),
  T('obsidian', 'Obsidian', 'Dark & moody', 1, '#0a0a0b', '#060607', '#131315', '#ededed', '#8a8a8f', '#222225', '#f2f2f2', '#0a0a0b', '#ff5a1f', '#3d3a1a', 'Geist', 'Geist', 8, 1, 'none', SHD),
  T('forest', 'Forest Night', 'Dark & moody', 1, '#0d1814', '#0a130f', '#13221c', '#e3efe8', '#86a094', '#1f3329', '#5fd39a', '#08130e', '#f2c14e', '#3b3a17', 'Manrope', 'Manrope', 12, 1, 'grain', SHD),
  T('ember', 'Ember', 'Dark & moody', 1, '#16110f', '#110d0b', '#1f1815', '#f2e8e2', '#a08e84', '#33281f', '#ff7a45', '#160d08', '#ffc857', '#4a3216', 'Syne', 'DM Sans', 12, 1, 'grain', SHD),
  T('deepsea', 'Deep Sea', 'Dark & moody', 1, '#071a24', '#05141c', '#0c2430', '#dff4f7', '#7fa3ad', '#173847', '#36d1c4', '#04141a', '#ff8fa3', '#1d4a4a', 'Sora', 'Sora', 14, 1, 'none', SHD),
  T('plum', 'Plum Noir', 'Dark & moody', 1, '#150f1a', '#100b14', '#1e1625', '#efe6f5', '#9d8fa8', '#2f2438', '#d58cff', '#150f1a', '#7ce0c3', '#47304f', 'Fraunces', 'Inter', 14, 1, 'grain', SHD),
  T('broadsheet', 'Broadsheet', 'Bold editorial', 0, '#faf9f6', '#f1efe9', '#ffffff', '#111111', '#5e5b55', '#1a1a1a', '#d4211b', '#fff', '#1a4fd6', '#ffe66b', 'Playfair Display', 'Newsreader', 2, 1, 'none', SHN),
  T('brutal', 'Brutalist', 'Bold editorial', 0, '#f0f0ec', '#ffe600', '#ffffff', '#000000', '#3d3d3d', '#000000', '#000000', '#ffe600', '#ff3d00', '#ffe600', 'Space Grotesk', 'Space Grotesk', 0, 2, 'none', SHB),
  T('cobalt', 'Magazine Cobalt', 'Bold editorial', 0, '#ffffff', '#eef0ff', '#ffffff', '#0d0f1a', '#5c6070', '#d8dbe6', '#1d3cff', '#fff', '#ff5c8a', '#d9ff4d', 'Instrument Serif', 'Inter', 6, 1, 'none', SH),
  T('riso', 'Riso Print', 'Bold editorial', 0, '#f5efe3', '#fde2f0', '#fbf7ef', '#1b1a3a', '#5e5a73', '#1b1a3a', '#0078bf', '#fff', '#ff48b0', '#ffe800', 'Syne', 'Work Sans', 4, 2, 'grain', '3px 3px 0 #ff48b0'),
  T('kraft', 'Kraft', 'Bold editorial', 0, '#e9dcc4', '#dfcfb2', '#f4ead8', '#2a1f14', '#6d5a45', '#c9b493', '#b3261e', '#fff', '#2d5d7b', '#f5d76e', 'Bebas Neue', 'Courier Prime', 4, 2, 'grain', '2px 2px 0 rgba(42,31,20,.25)'),
  T('terminal', 'Terminal', 'Bold editorial', 1, '#0b0f0a', '#070a06', '#101610', '#c8f7c0', '#6f9a69', '#1e2b1c', '#7dff6a', '#0b0f0a', '#ffb000', '#2b3d16', 'JetBrains Mono', 'IBM Plex Mono', 4, 1, 'lines', SHN)
];
F.TEXTURES = {
  none: 'none',
  dots: 'radial-gradient(color-mix(in srgb,var(--ink) 9%,transparent) 1px,transparent 1.4px)',
  grid: 'linear-gradient(color-mix(in srgb,var(--ink) 5%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--ink) 5%,transparent) 1px,transparent 1px)',
  lines: 'repeating-linear-gradient(to bottom,transparent 0 27px,color-mix(in srgb,var(--ink) 6%,transparent) 27px 28px)',
  grain: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
};
F.TEXSIZE = { dots: '18px 18px', grid: '24px 24px', lines: 'auto', grain: '160px 160px', none: 'auto' };
F.allThemes = () => [...F.THEMES, ...((F.S && F.S.settings.customThemes) || [])];
F.themeById = id => F.allThemes().find(t => t.id === id) || F.THEMES[0];
F.currentTheme = () => {
  const s = F.S.settings, mode = s.mode || 'auto';
  let dark = mode === 'dark';
  if (mode === 'auto') {
    const dt = document.documentElement.getAttribute('data-theme');
    dark = dt ? dt === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return F.themeById(dark ? s.darkTheme : s.lightTheme);
};
let loadedFonts = '';
F.loadFonts = names => {
  const qs = [...new Set(names)].filter(n => F.FONTS[n]).map(n => 'family=' + F.FONTS[n]).join('&');
  if (!qs || qs === loadedFonts) return;
  loadedFonts = qs;
  F.$('#fontlink').href = 'https://fonts.googleapis.com/css2?' + qs + '&display=swap';
};
F.applyTheme = () => {
  const s = F.S.settings, t = { ...F.currentTheme() }, o = s.over || {};
  const r = document.documentElement.style;
  const fd = o.fd || t.fd, fb = o.fb || t.fb, tex = o.tex || t.tex;
  const v = { bg: t.bg, side: t.side, surf: t.surf, raise: t.raise || t.surf, ink: t.ink, mute: t.mute, line: t.line, acc: o.acc || t.acc, 'acc-ink': o.acc ? '#fff' : t.accInk, a2: t.a2, hl: t.hl };
  for (const k in v) r.setProperty('--' + k, v[k]);
  r.setProperty('--fd', F.fontStack(fd)); r.setProperty('--fb', F.fontStack(fb));
  r.setProperty('--r', (o.r ?? t.r) + 'px'); r.setProperty('--bw', t.bw + 'px'); r.setProperty('--sh', t.sh);
  r.setProperty('--tex', F.TEXTURES[tex] || 'none');
  r.setProperty('--d', { compact: .8, cozy: 1, roomy: 1.2 }[s.density] || 1);
  r.setProperty('--fs', (s.fontSize || 15) + 'px');
  r.setProperty('--sw', (s.sideW || 264) + 'px');
  r.colorScheme = t.dark ? 'dark' : 'light';
  const app = F.$('#app'); if (app) app.style.backgroundSize = F.TEXSIZE[tex] || 'auto';
  document.body.dataset.th = t.id;
  window.AtriumPlatform && window.AtriumPlatform.setBars(t.bg, !!t.dark);
  F.loadFonts([fd, fb]);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t.bg;
};

/* ---------- store ---------- */
const DEFAULT_SETTINGS = {
  kind: 'settings', mode: 'auto', lightTheme: 'porcelain', darkTheme: 'midnight', over: {}, density: 'cozy', fontSize: 15, sideW: 264,
  weekStart: 1, clock24: false, dateOrder: 'dmy', name: '',
  statuses: [{ id: 'todo', name: 'To do', color: '#8a8f98' }, { id: 'doing', name: 'In progress', color: '#3e8bff' }, { id: 'review', name: 'Review', color: '#a36bf0' }, { id: 'done', name: 'Done', color: '#2fb27a' }],
  tags: [], fields: [], customThemes: [],
  widgets: ['ribbon', 'today', 'upcoming', 'projects', 'notes', 'habits', 'focus', 'stats', 'minical', 'overdue'],
  hidden: [], navHidden: [], views: {}, tableCols: null, defaultView: 'home', startDay: 7, endDay: 22, sounds: true, seeded: false, sampleCleared: false
};
const S = F.S = { items: new Map(), settings: F.clone(DEFAULT_SETTINGS), subs: new Set() };
S.on = fn => S.subs.add(fn);
let emitQ = false;
S.emit = () => { if (emitQ) return; emitQ = true; requestAnimationFrame(() => { emitQ = false; S.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }); };
S.get = id => S.items.get(id);
S.all = (kind, withDeleted) => { const out = []; for (const it of S.items.values()) if (it.kind === kind && (withDeleted || !it.deletedAt)) out.push(it); return out; };
S.trash = () => [...S.items.values()].filter(i => i.deletedAt && ['note', 'task', 'event', 'folder', 'habit'].includes(i.kind));
S.put = (it, quiet) => { it.updated = Date.now(); S.items.set(it.id, it); Sync.mark(it.id); if (!quiet) S.emit(); if (F.GCal && !F.GCal.applying && (it.kind === 'event' || (it.kind === 'task' && F.GCal.cfg().tasks))) F.GCal.soon(); return it; };
S.patch = (id, p) => { const it = S.get(id); if (!it) return; Object.assign(it, p); return S.put(it); };
S.create = (kind, data = {}) => {
  const id = data.id || F.uid(kind[0] + '_');
  const base = { note: { title: '', blocks: [], tags: [], folderId: null, icon: 'note' }, task: { title: '', status: 'todo', priority: 0, due: null, time: null, tags: [], subtasks: [], folderId: null, desc: '', order: Date.now() }, event: { title: '', date: D.today(), start: '09:00', end: '10:00', allDay: false, color: null }, folder: { name: 'New folder', parentId: null, color: F.COLORS[5], icon: 'folder', order: Date.now() }, habit: { name: '', color: F.COLORS[3], target: 7, log: {}, order: Date.now() } }[kind] || {};
  const it = { ...F.clone(base), ...data, id, kind, created: data.created || Date.now() };
  if (Array.isArray(it.tags) && it.tags.length) it.tags = [...new Set(it.tags.map(n => S.ensureTag(n) || n))];
  for (const k in it) if (it[k] === undefined) delete it[k];
  return S.put(it);
};
S.remove = id => { const it = S.get(id); if (!it) return; it.deletedAt = Date.now(); S.put(it); };
S.restore = id => { const it = S.get(id); if (!it) return; delete it.deletedAt; S.put(it); };
S.purge = id => { S.items.delete(id); Sync.mark(id); S.emit(); };
S.set = p => { Object.assign(S.settings, p); S.settings.id = 'settings'; S.put(S.settings, true); F.applyTheme(); S.emit(); };
S.tag = name => S.settings.tags.find(t => t.name.toLowerCase() === String(name).toLowerCase());
S.ensureTag = name => {
  name = String(name).trim().replace(/^#/, ''); if (!name) return null;
  let t = S.tag(name);
  if (!t) { t = { name, color: F.COLORS[S.settings.tags.length % F.COLORS.length] }; S.settings.tags.push(t); S.set({}); }
  return t.name;
};
S.folderPath = id => { const out = []; let f = S.get(id), g = 0; while (f && g++ < 20) { out.unshift(f); f = S.get(f.parentId); } return out; };
S.subFolders = id => { const ids = new Set([id]); let added = true; while (added) { added = false; for (const f of S.all('folder')) if (ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); added = true; } } return ids; };
S.status = id => S.settings.statuses.find(s => s.id === id) || S.settings.statuses[0];
S.isDone = t => t.status === 'done' || !!t.completedAt;
S.doneId = () => (S.settings.statuses.find(s => s.id === 'done') || S.settings.statuses[S.settings.statuses.length - 1]).id;

/* complete / uncomplete a task, handling recurrence */
S.toggleTask = id => {
  const t = S.get(id); if (!t) return;
  if (!S.isDone(t) && t.rec && t.due) {
    const next = F.nextOcc(t.rec, t.recAnchor || t.due, t.due);
    t.history = [...(t.history || []), t.due].slice(-60);
    if (next) {
      t.recAnchor = t.recAnchor || t.due; t.due = next;
      t.subtasks = (t.subtasks || []).map(s => ({ ...s, done: false }));
      S.put(t); F.toast(`Done. Next one is ${D.label(next)}.`, 'repeat');
      F.log('task', 1); return;
    }
  }
  if (S.isDone(t)) { t.status = t.prevStatus && t.prevStatus !== 'done' ? t.prevStatus : 'todo'; delete t.completedAt; }
  else { t.prevStatus = t.status; t.status = S.doneId(); t.completedAt = Date.now(); F.log('task', 1); F.chime && F.chime('done'); }
  S.put(t);
};
/* daily activity log, kept in one document per month */
F.log = (k, n) => {
  const day = D.today(), id = 'log_' + day.slice(0, 7);
  const l = S.get(id) || { id, kind: 'log', days: {} };
  l.days[day] = l.days[day] || {}; l.days[day][k] = (l.days[day][k] || 0) + n;
  S.put(l, true);
};

/* ---------- sync: local cache + per-person cloud store ---------- */
const Sync = F.Sync = { status: 'local', col: null, dirty: new Set(), inflight: new Set(), known: new Set(F.ls.get('known', [])), ready: false };
Sync.setStatus = st => { Sync.status = st; const el = F.$('#syncst'); if (el) F.renderSync && F.renderSync(); };
const saveLocal = F.debounce(() => {
  const arr = [...S.items.values()].filter(i => !(Sync.col && (i.kind === 'bkpart' || i.kind === 'blob')));
  F.ls.set('items', arr); F.ls.set('known', [...Sync.known]); F.ls.set('dirty', [...Sync.dirty]);
}, 300);
Sync.mark = id => { Sync.dirty.add(id); saveLocal(); if (Sync.col) { Sync.setStatus('saving'); flushSoon(); } };
const flushSoon = F.debounce(() => Sync.flush(), 650);
Sync.flush = async () => {
  if (!Sync.col || !Sync.ready) return;
  for (const id of [...Sync.dirty]) {
    if (Sync.inflight.has(id)) continue;
    Sync.dirty.delete(id); Sync.inflight.add(id);
    const it = S.items.get(id);
    try {
      if (!it) { await Sync.col.doc(id).delete(); Sync.known.delete(id); }
      else { await Sync.col.doc(id).set(JSON.parse(JSON.stringify(it))); Sync.known.add(id); }
    } catch (e) {
      const c = e && e.code;
      if (c === 'quota_exceeded') { F.toast('Cloud storage is full. Empty the trash or delete old items to keep syncing.'); }
      else if (c === 'invalid_argument') { if (JSON.stringify(it || {}).length > 250000) F.toast('This note is too large to sync. Split it into smaller notes.'); }
      else if (c === 'revoked') { Sync.col = null; Sync.setStatus('local'); }
      else Sync.dirty.add(id);
    } finally { Sync.inflight.delete(id); }
  }
  saveLocal();
  if (Sync.dirty.size) setTimeout(Sync.flush, 1500); else Sync.setStatus('synced');
};

S.loadLocal = () => {
  const arr = F.ls.get('items', []);
  for (const it of arr) if (it && it.id) S.items.set(it.id, it);
  for (const id of F.ls.get('dirty', [])) Sync.dirty.add(id);
  const st = S.items.get('settings');
  if (st) S.settings = Object.assign(F.clone(DEFAULT_SETTINGS), st);
  S.items.set('settings', S.settings); S.settings.id = 'settings';
};

Sync.start = async () => {
  const P = window.AtriumPlatform;
  if (Sync.unsub) { try { Sync.unsub(); } catch {} Sync.unsub = null; }
  Sync.col = null; Sync.ready = false;
  const user = P && P.configured ? await P.ready() : null;
  if (!user) { Sync.setStatus('local'); Sync.ready = true; F.afterLoad(true); if (P && P.configured && !F.ls.get('localOnly', false)) F.welcome && F.welcome(); return; }
  Sync.col = P.dbFor(user.uid).collection('data/users/' + user.uid);
  Sync.setStatus('saving');
  let first = true;
  const timer = setTimeout(() => { if (first) { Sync.setStatus('offline'); F.afterLoad(true, false, true); } }, 10000);
  Sync.unsub = Sync.col.onSnapshot(snap => {
    let changed = false;
    if (first && !snap.metadata.fromCache) {
      first = false; clearTimeout(timer);
      const remote = new Set(snap.docs.map(d => d.id));
      for (const id of [...S.items.keys()]) {
        if (remote.has(id)) continue;
        if (Sync.known.has(id) && !Sync.dirty.has(id)) { S.items.delete(id); Sync.known.delete(id); changed = true; }
        else Sync.dirty.add(id);
      }
      for (const d of snap.docs) applyRemote(d) && (changed = true);
      Sync.ready = true; Sync.setStatus('synced'); Sync.flush();
      if (changed) S.emit();
      F.afterLoad(false, snap.empty);
      return;
    }
    if (first) { for (const d of snap.docs) applyRemote(d) && (changed = true); if (changed) S.emit(); return; }
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { if (!Sync.dirty.has(ch.doc.id) && S.items.has(ch.doc.id)) { S.items.delete(ch.doc.id); Sync.known.delete(ch.doc.id); changed = true; } }
      else if (applyRemote(ch.doc)) changed = true;
    }
    if (changed) { saveLocal(); S.emit(); }
  }, err => { clearTimeout(timer); Sync.setStatus(err && err.code === 'revoked' ? 'local' : 'offline'); if (first) { first = false; Sync.ready = true; F.afterLoad(true); } });
};
function applyRemote(doc) {
  const data = doc.data(); if (!data) return false;
  const id = doc.id, local = S.items.get(id);
  Sync.known.add(id);
  if (Sync.dirty.has(id) || Sync.inflight.has(id)) { if (!local || (data.updated || 0) <= (local.updated || 0)) return false; }
  if (local && (local.updated || 0) > (data.updated || 0)) { Sync.dirty.add(id); return false; }
  if (local && local.updated === data.updated) return false;
  const it = F.clone(data);
  if (id === 'settings') { S.settings = Object.assign(F.clone(DEFAULT_SETTINGS), it); S.items.set('settings', S.settings); F.applyTheme(); }
  else S.items.set(id, it);
  return true;
}

/* ---------- attachments: images are shrunk and kept with your data; big files go to your Google Drive ---------- */
const readUrl = f => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(f); });
F.compressImage = async file => {
  let bmp; try { bmp = await createImageBitmap(file); } catch { const u = await readUrl(file); bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = u; }); }
  let max = 1800, q = .85, out = '';
  for (let i = 0; i < 8; i++) {
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', q); if (out.length < 650000) return out;
    q = Math.max(.5, q - .1); max = Math.round(max * .8);
  }
  return out;
};
F.upload = async file => {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const guess = { md: 'text/markdown', csv: 'text/csv', json: 'application/json', txt: 'text/plain', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[ext];
  const type = file.type || guess || 'application/octet-stream';
  const id = F.uid('b_');
  if (/^image\//.test(type) && !/svg/.test(type) && !(type === 'image/gif' && file.size < 500000)) {
    const data = await F.compressImage(file);
    S.put({ id, kind: 'blob', name: file.name, type: 'image/jpeg', data });
    return { bid: id, name: file.name, size: Math.round(data.length * .75), type: 'image/jpeg' };
  }
  if (file.size <= 500000) { const data = await readUrl(file); S.put({ id, kind: 'blob', name: file.name, type, data }); return { bid: id, name: file.name, size: file.size, type }; }
  const P = window.AtriumPlatform;
  if (!P || !P.user) throw new Error('Files over 500 KB are stored in your Google Drive. Sign in with Google to attach them.');
  if (file.size > 100 * 1048576) throw new Error('That file is over 100 MB.');
  try { const r = await F.driveUpload(file, file.name, type, 'Atrium attachments', true); return { drive: r.id, link: r.webViewLink || '', name: file.name, size: file.size, type }; }
  catch (e) { throw new Error(F.MCP ? F.MCP.msg(e, 'Google Drive') : 'Upload to Google Drive failed.'); }
};
F.attUrl = a => a.bid ? ((S.get(a.bid) || {}).data || '') : a.drive ? (/^https:\/\//.test(a.link || '') ? a.link : 'https://drive.google.com/file/d/' + encodeURIComponent(a.drive) + '/view') : '';
F.isImg = a => /^image\//.test(a.type || '');

/* ---------- UI helpers ---------- */
F.toast = (msg, icon, actions = []) => {
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = (icon ? F.ic(icon) : '') + `<span>${F.esc(msg)}</span>` + actions.map((a, i) => `<button data-i="${i}">${F.esc(a.label)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b) { actions[+b.dataset.i].fn(); el.remove(); } };
  F.$('#toasts').appendChild(el);
  setTimeout(() => el.remove(), actions.length ? 8000 : 3600);
};
F.closeLayer = () => { F.$('#layer').innerHTML = ''; document.removeEventListener('keydown', F._layerKey, true); F._onClose && F._onClose(); F._onClose = null; };
F.modal = (html, cls = '', onClose) => {
  F.closeLayer();
  const L = F.$('#layer');
  L.innerHTML = `<div class="modal-bg"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
  const bg = L.firstChild;
  bg.addEventListener('mousedown', e => { if (e.target === bg) F.closeLayer(); });
  F._layerKey = e => { if (e.key === 'Escape') { e.preventDefault(); F.closeLayer(); } };
  document.addEventListener('keydown', F._layerKey, true);
  F._onClose = onClose;
  const m = bg.firstChild; setTimeout(() => { const f = m.querySelector('[autofocus],input,textarea,select'); f && f.focus(); }, 30);
  return m;
};
/* popover menu anchored to an element or point. items: [{label, icon, sub, kbd, fn, on, danger, sep, head}] */
F.menu = (anchor, items, opts = {}) => {
  F.closePop();
  const p = document.createElement('div'); p.className = 'pop'; p.setAttribute('role', 'menu');
  p.innerHTML = items.map((it, i) => it.sep ? '<div class="sep"></div>' : it.head ? `<div class="ph2">${F.esc(it.head)}</div>` : it.html ? it.html :
    `<button class="mi ${it.on ? 'on' : ''} ${it.danger ? 'dan' : ''}" data-i="${i}" role="menuitem">${it.swatch ? `<span class="sw" style="width:12px;height:12px;border-radius:4px;background:${F.esc(it.swatch)}"></span>` : it.icon ? F.ic(it.icon) : ''}<span style="flex:1">${F.esc(it.label)}${it.sub ? `<small>${F.esc(it.sub)}</small>` : ''}</span>${it.on ? F.ic('check') : ''}${it.kbd ? `<kbd>${F.esc(it.kbd)}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(p);
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
  const pw = p.offsetWidth, ph = p.offsetHeight;
  let x = opts.right ? r.right - pw : r.left, y = r.bottom + 6;
  if (y + ph > innerHeight - 8) y = Math.max(8, r.top - ph - 6);
  x = Math.max(8, Math.min(x, innerWidth - pw - 8));
  p.style.left = x + 'px'; p.style.top = y + 'px';
  p.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; if (!it.keep) F.closePop(); it.fn && it.fn(); });
  setTimeout(() => { document.addEventListener('mousedown', F._popOut, true); document.addEventListener('keydown', F._popKey, true); });
  F._pop = p; return p;
};
F._popOut = e => { if (F._pop && !F._pop.contains(e.target)) F.closePop(); };
F._popKey = e => { if (e.key === 'Escape') { e.stopPropagation(); F.closePop(); } };
F.closePop = () => { if (F._pop) { F._pop.remove(); F._pop = null; } document.removeEventListener('mousedown', F._popOut, true); document.removeEventListener('keydown', F._popKey, true); };

/* short sound via Web Audio */
let actx;
F.chime = kind => {
  if (!S.settings.sounds) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'done' ? [880, 1320] : kind === 'bell' ? [660, 880, 990] : [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * .11;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + .55);
    });
  } catch {}
};
}
