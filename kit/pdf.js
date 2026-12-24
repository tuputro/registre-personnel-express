/* pdf.js — moteur de documents maison : un même document s'affiche à l'écran (SVG) et s'exporte en PDF vectoriel.
   Unités : points (A4 = 595 x 842), origine en haut à gauche. Aucune dépendance, tout se passe dans le navigateur. */
(function (root) {
  'use strict';
  const M = {"r":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,500,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"b":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,556,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"hi":{"338":140,"339":156,"352":138,"353":154,"376":159,"381":142,"382":158,"402":131,"710":136,"732":152,"8211":150,"8212":151,"8216":145,"8217":146,"8218":130,"8220":147,"8221":148,"8222":132,"8224":134,"8225":135,"8226":149,"8230":133,"8240":137,"8249":139,"8250":155,"8364":128,"8482":153}};
  const A4 = [595.28, 841.89];
  const ALIAS = { '\u202f': '\u00a0', '\u2009': ' ', '\u2212': '-', '\u2192': '>', '\u2265': '>=', '\u2264': '<=', '\u2713': 'x', '\u2714': 'x', '\u2011': '-', '\u200b': '', '\ufeff': '', '\t': '  ', '\r': '' };
  function clean(s) {
    s = String(s == null ? '' : s).normalize('NFC');
    let o = '';
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (ALIAS[ch] !== undefined) o += ALIAS[ch];
      else if (c === 10 || (c >= 32 && c < 127) || (c >= 160 && c < 256) || M.hi[c]) o += ch;
      else { const b = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); o += /^[\x20-\x7e]+$/.test(b) ? b : ''; }
    }
    return o;
  }
  const code = c => (c < 256 ? c : M.hi[c] || 63);
  function width(s, size, bold) {
    const t = bold ? M.b : M.r; let w = 0;
    for (let i = 0; i < s.length; i++) w += t[code(s.charCodeAt(i)) - 32] || 0;
    return w * size / 1000;
  }
  function wrap(s, size, bold, max) {
    const out = [];
    for (const para of clean(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split('\n')) {
      let line = '';
      for (let word of para.split(' ')) {
        while (width(word, size, bold) > max && word.length > 1) {
          let n = word.length; while (n > 1 && width(word.slice(0, n), size, bold) > max) n--;
          if (line) { out.push(line); line = ''; }
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        const t = line ? line + ' ' + word : word;
        if (width(t, size, bold) > max && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }
  const hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); return [0, 2, 4].map(i => +(parseInt(c.substr(i, 2), 16) / 255).toFixed(3)); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r2 = n => Math.round(n * 100) / 100;

  class Doc {
    /* opts : title, author, subject, margin{t,r,b,l}, landscape, theme{ink,muted,accent,soft,line,onAccent}, header(doc,page,n,total), footer(doc,page,n,total), watermark */
    constructor(o = {}) {
      this.o = o; this.pages = []; this.images = []; this.outline = [];
      this.m = Object.assign({ t: 64, r: 50, b: 60, l: 50 }, o.margin);
      this.theme = Object.assign({ ink: '#1a1d21', muted: '#5c6670', accent: '#1f4fd6', soft: '#eef2fb', line: '#d5dae0', onAccent: '#ffffff' }, o.theme);
      this.addPage();
    }
    /* ---------- pages ---------- */
    addPage(p = {}) {
      const land = p.landscape === undefined ? !!this.o.landscape : p.landscape;
      const [a, b] = p.size || A4;
      this.p = { w: land ? b : a, h: land ? a : b, ops: [], land, bare: !!p.bare };
      this.pages.push(this.p); this.y = this.m.t; return this;
    }
    get W() { return this.p.w - this.m.l - this.m.r; }
    get bottom() { return this.p.h - this.m.b; }
    space(h) { return this.y + h <= this.bottom; }
    ensure(h) { if (!this.space(h) && this.y > this.m.t + 1) this.addPage({ landscape: this.p.land }); return this; }
    gap(h = 10) { this.y += h; return this; }
    /* ---------- primitives (coordonnées absolues) ---------- */
    op(a) { this.p.ops.push(a); return this; }
    str(s, x, y, o = {}) { // une ligne ; y = ligne de base
      s = clean(s).replace(/\n/g, ' '); const size = o.size || 10, w = width(s, size, o.bold);
      if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
      return this.op(['t', x, y, s, o.bold ? 1 : o.italic ? 2 : 0, size, o.color || this.theme.ink, o.rotate || 0]);
    }
    rect(x, y, w, h, o = {}) { return this.op(['r', x, y, w, h, o.fill, o.stroke, o.lw || 0.75, Math.min(o.radius || 0, w / 2, h / 2)]); }
    line(x1, y1, x2, y2, o = {}) { return this.op(['l', x1, y1, x2, y2, o.color || this.theme.line, o.lw || 0.75, o.dash || 0]); }
    circle(cx, cy, r, o = {}) { return this.op(['c', cx, cy, r, o.fill, o.stroke, o.lw || 0.75]); }
    path(cmds, o = {}) { return this.op(['p', cmds, o.fill, o.stroke, o.lw || 1]); } // [['M',x,y],['L',x,y],['C',x1,y1,x2,y2,x,y],['Z']]
    link(x, y, w, h, url) { return this.op(['u', x, y, w, h, url]); }
    /* JPEG uniquement (dataURL) ; doc.imageFrom(img|canvas) convertit n'importe quelle image */
    image(jpegDataUrl, x, y, w, h) {
      let i = this.images.findIndex(m => m.src === jpegDataUrl);
      if (i < 0) { const bin = atob(jpegDataUrl.split(',')[1]); const d = jpegSize(bin); this.images.push({ src: jpegDataUrl, bin, w: d.w, h: d.h, n: d.n }); i = this.images.length - 1; }
      return this.op(['i', x, y, w, h, i]);
    }
    check(x, y, s = 10, o = {}) { // case cochée (o.on) ou vide, coin haut-gauche
      this.rect(x, y, s, s, { stroke: o.color || this.theme.ink, fill: o.on ? (o.color || this.theme.accent) : undefined, radius: s * .18, lw: .9 });
      if (o.on) this.path([['M', x + s * .22, y + s * .52], ['L', x + s * .43, y + s * .73], ['L', x + s * .79, y + s * .28]], { stroke: o.tick || '#ffffff', lw: s * .13 });
      return this;
    }
    qr(text, x, y, size, o = {}) { // nécessite kit/qr.js
      const q = root.qrcode(0, o.ec || 'M'); if (root.qrcode.stringToBytesFuncs && root.qrcode.stringToBytesFuncs['UTF-8']) root.qrcode.stringToBytes = root.qrcode.stringToBytesFuncs['UTF-8'];
      q.addData(text); q.make();
      const n = q.getModuleCount(), c = size / n;
      if (o.bg !== null) this.rect(x - c * 2, y - c * 2, size + c * 4, size + c * 4, { fill: o.bg || '#ffffff' });
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) { let e = k; while (e + 1 < n && q.isDark(r, e + 1)) e++; this.rect(x + k * c, y + r * c, (e - k + 1) * c + .15, c + .15, { fill: o.color || '#000000' }); k = e; }
      return this;
    }
    /* bloc de texte libre ; y = haut du bloc ; renvoie la hauteur dessinée */
    block(s, x, y, w, o = {}) {
      const size = o.size || 10, lh = (o.lh || 1.4) * size, lines = wrap(s, size, o.bold, w);
      lines.forEach((l, i) => this.str(l, o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w : x, y + i * lh + size * .8 + (lh - size) / 2, o));
      return lines.length * lh;
    }
    measure(s, w, o = {}) { const size = o.size || 10; return wrap(s, size, o.bold, w).length * (o.lh || 1.4) * size; }
    textWidth(s, size, bold) { return width(clean(s), size, bold); }
    fit(s, w, max, bold, min = 6) { let z = max; while (z > min && width(clean(s), z, bold) > w) z -= .5; return z; } // plus grande taille qui tient sur une ligne
    /* ---------- flux ---------- */
    text(s, o = {}) {
      const size = o.size || 10, lh = (o.lh || 1.45) * size, ind = o.indent || 0, w = (o.width || this.W) - ind;
      for (const l of wrap(s, size, o.bold, w)) {
        this.ensure(lh);
        const x = this.m.l + ind;
        this.str(l, o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w : x, this.y + size * .8 + (lh - size) / 2, o); this.y += lh;
      }
      this.y += o.after === undefined ? 5 : o.after; return this;
    }
    h1(s, o = {}) { this.ensure(90); if (this.y > this.m.t + 4) this.y += 12; this.mark(s, 1); const t = this.o.h1; if (t) { t(this, s); return this; } this.text(s, Object.assign({ size: 18, bold: true, lh: 1.2, after: 4 }, o)); this.rect(this.m.l, this.y, 34, 2.5, { fill: this.theme.accent }); this.y += 14; return this; }
    h2(s, o = {}) { this.ensure(56); if (this.y > this.m.t + 4) this.y += 8; this.mark(s, 2); return this.text(s, Object.assign({ size: 12.5, bold: true, lh: 1.25, after: 5, color: this.theme.accent }, o)); }
    h3(s, o = {}) { this.ensure(40); return this.text(s, Object.assign({ size: 10.5, bold: true, after: 3 }, o)); }
    mark(s, lvl = 1) { this.outline.push({ s: clean(s), lvl, page: this.pages.length - 1, y: this.y }); return this; }
    list(items, o = {}) {
      const size = o.size || 10;
      items.filter(Boolean).forEach((it, i) => {
        const lh = (o.lh || 1.4) * size, lines = wrap(it, size, false, this.W - 16 - (o.indent || 0)), x = this.m.l + (o.indent || 0);
        lines.forEach((l, k) => { this.ensure(lh); const b = this.y + size * .8 + (lh - size) / 2;
          if (!k) { if (o.ordered) this.str((i + 1) + '.', x, b, { size, bold: true, color: this.theme.accent }); else if (o.check) this.check(x, b - size * .8, size * .9, { on: o.check === 'on' }); else this.circle(x + 3.5, b - size * .33, 1.7, { fill: this.theme.accent }); }
          this.str(l, x + 16, b, { size, color: o.color }); this.y += lh; });
        this.y += 2.5;
      });
      this.y += o.after === undefined ? 4 : o.after; return this;
    }
    callout(title, body, o = {}) {
      const pad = 11, w = this.W, h = (title ? this.measure(title, w - pad * 2 - 6, { size: 10.5, bold: true }) + 2 : 0) + (body ? this.measure(body, w - pad * 2 - 6, { size: 9.5 }) : 0) + pad * 2;
      this.ensure(h + 6);
      this.rect(this.m.l, this.y, w, h, { fill: o.fill || this.theme.soft, radius: 5 });
      let y = this.y + pad;
      if (title) y += this.block(title, this.m.l + pad + 3, y, w - pad * 2 - 6, { size: 10.5, bold: true, color: o.color || this.theme.accent }) + 2;
      if (body) this.block(body, this.m.l + pad + 3, y, w - pad * 2 - 6, { size: 9.5, color: o.ink });
      this.y += h + 10; return this;
    }
    kv(rows, o = {}) { return this.table({ cols: [{ w: o.w || .34, bold: true }, { w: 1 - (o.w || .34) }], rows: rows.filter(r => r && r[1] !== undefined && r[1] !== '' && r[1] !== null), size: o.size || 9.5, plain: true }); }
    /* cols:[{w:fraction,label,align,bold}], rows:[[cellule|{text,bold,color,fill,align,span}]] ; lignes hautes coupées, en-tête répété */
    table(t) {
      const size = t.size || 9, px = t.px || 6, py = t.py || 5, lh = 1.32 * size, W = t.width || this.W, X = this.m.l + (t.x || 0), th = this.theme;
      const sum = t.cols.reduce((a, c) => a + c.w, 0), cw = t.cols.map(c => c.w / sum * W);
      const head = t.cols.some(c => c.label) && !t.plain;
      const prep = (row, hd) => { let k = 0; const cells = []; for (const c0 of row) { const c = c0 && typeof c0 === 'object' ? c0 : { text: c0 }; const span = c.span || 1, w = cw.slice(k, k + span).reduce((a, b) => a + b, 0), col = t.cols[k] || {}; const bold = hd || c.bold !== undefined ? (hd || c.bold) : col.bold; cells.push({ c, w, bold, align: c.align || col.align, x: cw.slice(0, k).reduce((a, b) => a + b, 0), lines: wrap(c.text == null ? '' : c.text, size, bold, w - px * 2) }); k += span; } return cells; };
      const draw = (cells, from, n, hd, zi) => {
        const h = n * lh + py * 2, y = this.y;
        if (hd) this.rect(X, y, W, h, { fill: t.headFill || th.accent }); else if (t.zebra && zi % 2) this.rect(X, y, W, h, { fill: th.soft });
        for (const e of cells) {
          if (e.c.fill) this.rect(X + e.x, y, e.w, h, { fill: e.c.fill });
          e.lines.slice(from, from + n).forEach((l, i) => { const xx = X + e.x + (e.align === 'center' ? e.w / 2 : e.align === 'right' ? e.w - px : px); this.str(l, xx, y + py + i * lh + size * .82 + (lh - size) / 2, { size, bold: e.bold, align: e.align, color: hd ? (t.headColor || th.onAccent) : e.c.color }); });
          if (t.grid && !hd) this.rect(X + e.x, y, e.w, h, { stroke: th.line, lw: .6 });
        }
        if (!t.grid) this.line(X, y + h, X + W, y + h, { lw: .6 });
        this.y += h;
      };
      const H = head ? prep(t.cols.map(c => c.label || ''), true) : null;
      const hl = H ? Math.max(...H.map(e => e.lines.length)) : 0;
      const top = () => { if (H) draw(H, 0, hl, true); };
      const first = t.rows.length ? Math.max(...prep(t.rows[0]).map(e => e.lines.length)) : 1;
      this.ensure((H ? hl * lh + py * 2 : 0) + Math.min(first, 12) * lh + py * 2); top();
      t.rows.forEach((row, zi) => {
        const cells = prep(row), minH = (row.minH || t.minH || 0); let left = Math.max(1, ...cells.map(e => e.lines.length)), from = 0;
        if (minH) left = Math.max(left, Math.ceil((minH - py * 2) / lh));
        const full = this.bottom - this.m.t - (H ? hl * lh + py * 2 : 0);
        if (!this.space(left * lh + py * 2) && left * lh + py * 2 <= full) { this.addPage({ landscape: this.p.land }); top(); }
        while (left > 0) { let n = Math.min(left, Math.floor((this.bottom - this.y - py * 2) / lh)); if (n < 1) { this.addPage({ landscape: this.p.land }); top(); continue; } draw(cells, from, n, false, zi); from += n; left -= n; if (left > 0) { this.addPage({ landscape: this.p.land }); top(); } }
      });
      this.y += t.after === undefined ? 12 : t.after; return this;
    }
    signatures(boxes, h = 74) {
      this.ensure(h + 10); const g = 14, w = (this.W - g * (boxes.length - 1)) / boxes.length;
      boxes.forEach((b, i) => { const x = this.m.l + i * (w + g); this.rect(x, this.y, w, h, { stroke: this.theme.line, radius: 4 }); this.block(b.title, x + 9, this.y + 7, w - 18, { size: 9, bold: true }); if (b.sub) this.block(b.sub, x + 9, this.y + 21, w - 18, { size: 8, color: this.theme.muted }); });
      this.y += h + 12; return this;
    }
    /* sommaire : à appeler à l'endroit voulu, rempli automatiquement à la fin */
    toc(title = 'Sommaire') { this.text(title, { size: 18, bold: true, after: 10 }); this._toc = { page: this.p, y: this.y, l: this.m.l }; return this; }
    finish() {
      if (this.done) return this; this.done = true; const total = this.pages.length, keep = this.p, ky = this.y;
      if (this._toc) { this.p = this._toc.page; let y = this._toc.y; for (const e of this.outline.filter(e => e.lvl === 1)) { if (y > this.bottom - 14) break; const n = String(e.page + 1), x2 = this.p.w - this.m.r; this.str(e.s, this.m.l, y + 10, { size: 10.5 }); this.str(n, x2, y + 10, { size: 10.5, bold: true, align: 'right' }); this.line(this.m.l + width(e.s, 10.5) + 6, y + 9, x2 - width(n, 10.5, true) - 6, y + 9, { dash: 1.5, lw: .6 }); y += 21; } }
      this.pages.forEach((p, i) => { this.p = p; if (p.bare) return; if (this.o.header) this.o.header(this, p, i + 1, total); if (this.o.footer) this.o.footer(this, p, i + 1, total); else this.str(`Page ${i + 1} / ${total}`, p.w - this.m.r, p.h - 28, { size: 8, align: 'right', color: this.theme.muted }); });
      if (this.o.watermark) this.pages.forEach(p => { this.p = p; const s = clean(this.o.watermark), a = Math.atan2(p.h, p.w), z = Math.min(76, .8 * Math.hypot(p.w, p.h) / width(s, 1, true)), w = width(s, z, true); this.op(['t', p.w / 2 - w / 2 * Math.cos(a) + z * .35 * Math.sin(a), p.h / 2 + w / 2 * Math.sin(a) + z * .35 * Math.cos(a), s, 1, z, '#8a8f98', a, .2]); });
      this.p = keep; this.y = ky; return this;
    }
    /* ---------- rendu écran ---------- */
    svg(i) {
      this.finish(); const p = this.pages[i]; let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(p.w)} ${r2(p.h)}" role="img" aria-label="Page ${i + 1} sur ${this.pages.length}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif"><rect width="100%" height="100%" fill="#fff"/>`;
      for (const o of p.ops) {
        if (o[0] === 't') { const w = width(o[3], o[5], o[4] === 1); s += `<text x="${r2(o[1])}" y="${r2(o[2])}" font-size="${o[5]}" fill="${o[6]}"${o[4] === 1 ? ' font-weight="700"' : o[4] === 2 ? ' font-style="italic"' : ''}${o[3].length > 1 ? ` textLength="${r2(w)}"` : ''}${o[7] ? ` transform="rotate(${r2(-o[7] * 180 / Math.PI)} ${r2(o[1])} ${r2(o[2])})"` : ''}${o[8] ? ` opacity="${o[8]}"` : ''} xml:space="preserve">${esc(o[3])}</text>`; }
        else if (o[0] === 'r') s += `<rect x="${r2(o[1])}" y="${r2(o[2])}" width="${r2(Math.max(0, o[3]))}" height="${r2(Math.max(0, o[4]))}" rx="${r2(o[8])}" fill="${o[5] || 'none'}"${o[6] ? ` stroke="${o[6]}" stroke-width="${o[7]}"` : ''}/>`;
        else if (o[0] === 'l') s += `<line x1="${r2(o[1])}" y1="${r2(o[2])}" x2="${r2(o[3])}" y2="${r2(o[4])}" stroke="${o[5]}" stroke-width="${o[6]}"${o[7] ? ` stroke-dasharray="${o[7]}"` : ''}/>`;
        else if (o[0] === 'c') s += `<circle cx="${r2(o[1])}" cy="${r2(o[2])}" r="${r2(o[3])}" fill="${o[4] || 'none'}"${o[5] ? ` stroke="${o[5]}" stroke-width="${o[6]}"` : ''}/>`;
        else if (o[0] === 'p') s += `<path d="${o[1].map(c => c[0] + c.slice(1).map(r2).join(' ')).join('')}" fill="${o[2] || 'none'}"${o[3] ? ` stroke="${o[3]}" stroke-width="${o[4]}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
        else if (o[0] === 'i') s += `<image x="${r2(o[1])}" y="${r2(o[2])}" width="${r2(o[3])}" height="${r2(o[4])}" preserveAspectRatio="none" href="${this.images[o[5]].src}"/>`;
      }
      return s + '</svg>';
    }
    /* ---------- export PDF ---------- */
    async bytes() {
      this.finish();
      const objs = [], add = b => { objs.push(b); return objs.length; }; // chaque objet : chaîne latin1
      const lit = s => '(' + Array.from(s, ch => { const c = code(ch.charCodeAt(0)); return c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : String.fromCharCode(c); }).join('') + ')';
      const u16 = s => { let h = 'FEFF'; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0'); return '<' + h + '>'; };
      const cat = add(''), tree = add('');
      const F = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique'].map(n => add(`<</Type/Font/Subtype/Type1/BaseFont/${n}/Encoding/WinAnsiEncoding>>`));
      const gs = add('<</Type/ExtGState/ca .2>>');
      const I = this.images.map(m => add(`<</Type/XObject/Subtype/Image/Width ${m.w}/Height ${m.h}/ColorSpace/${m.n === 1 ? 'DeviceGray' : 'DeviceRGB'}/BitsPerComponent 8/Filter/DCTDecode/Length ${m.bin.length}>>stream\n${m.bin}\nendstream`));
      const res = `<</Font<<${F.map((f, i) => `/F${i} ${f} 0 R`).join('')}>>/ExtGState<</G1 ${gs} 0 R>>${I.length ? `/XObject<<${I.map((n, i) => `/I${i} ${n} 0 R`).join('')}>>` : ''}>>`;
      const kids = [];
      for (const p of this.pages) {
        const Y = y => r2(p.h - y), rg = c => hex(c).join(' ') + ' rg', RG = c => hex(c).join(' ') + ' RG'; let s = ''; const annots = [];
        const paint = (f, k) => (f && k ? 'B' : f ? 'f' : k ? 'S' : 'n'), st = (f, k, lw) => (f ? rg(f) + ' ' : '') + (k ? RG(k) + ' ' + lw + ' w ' : '');
        for (const o of p.ops) {
          if (o[0] === 't') { const c = r2(Math.cos(o[7])), n = +Math.sin(o[7]).toFixed(4), cc = +Math.cos(o[7]).toFixed(4); s += `${o[8] ? 'q /G1 gs ' : ''}BT ${rg(o[6])} /F${o[4]} ${o[5]} Tf ${o[7] ? `${cc} ${n} ${-n} ${cc}` : '1 0 0 1'} ${r2(o[1])} ${Y(o[2])} Tm ${lit(o[3])} Tj ET${o[8] ? ' Q' : ''}\n`; }
          else if (o[0] === 'r') { const [, x, y, w, h, f, k, lw, r] = o; if (!f && !k) continue; s += st(f, k, lw); if (!r) s += `${r2(x)} ${Y(y + h)} ${r2(w)} ${r2(h)} re `; else { const q = r * .5523, a = (px, py) => `${r2(px)} ${Y(py)}`; s += `${a(x + r, y)} m ${a(x + w - r, y)} l ${a(x + w - r + q, y)} ${a(x + w, y + r - q)} ${a(x + w, y + r)} c ${a(x + w, y + h - r)} l ${a(x + w, y + h - r + q)} ${a(x + w - r + q, y + h)} ${a(x + w - r, y + h)} c ${a(x + r, y + h)} l ${a(x + r - q, y + h)} ${a(x, y + h - r + q)} ${a(x, y + h - r)} c ${a(x, y + r)} l ${a(x, y + r - q)} ${a(x + r - q, y)} ${a(x + r, y)} c h `; } s += paint(f, k) + '\n'; }
          else if (o[0] === 'l') s += `${RG(o[5])} ${o[6]} w ${o[7] ? `[${o[7]}] 0 d ` : ''}${r2(o[1])} ${Y(o[2])} m ${r2(o[3])} ${Y(o[4])} l S${o[7] ? ' [] 0 d' : ''}\n`;
          else if (o[0] === 'c') { const [, x, y, r, f, k, lw] = o, q = r * .5523, a = (px, py) => `${r2(px)} ${Y(py)}`; s += st(f, k, lw) + `${a(x + r, y)} m ${a(x + r, y + q)} ${a(x + q, y + r)} ${a(x, y + r)} c ${a(x - q, y + r)} ${a(x - r, y + q)} ${a(x - r, y)} c ${a(x - r, y - q)} ${a(x - q, y - r)} ${a(x, y - r)} c ${a(x + q, y - r)} ${a(x + r, y - q)} ${a(x + r, y)} c h ${paint(f, k)}\n`; }
          else if (o[0] === 'p') { s += st(o[2], o[3], o[4]) + '1 J 1 j '; for (const c of o[1]) { const v = []; for (let i = 1; i < c.length; i += 2) v.push(r2(c[i]), Y(c[i + 1])); s += c[0] === 'Z' ? 'h ' : v.join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[c[0]] + ' '; } s += paint(o[2], o[3]) + ' 0 J 0 j\n'; }
          else if (o[0] === 'i') s += `q ${r2(o[3])} 0 0 ${r2(o[4])} ${r2(o[1])} ${Y(o[2] + o[4])} cm /I${o[5]} Do Q\n`;
          else if (o[0] === 'u') annots.push(`<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${r2(o[1])} ${Y(o[2] + o[4])} ${r2(o[1] + o[3])} ${Y(o[2])}]/A<</S/URI/URI ${lit(encodeURI(decodeURI(o[5])))}>>>>`);
        }
        const z = await deflate(s), cs = add(`<<${z ? '/Filter/FlateDecode' : ''}/Length ${(z || s).length}>>stream\n${z || s}\nendstream`);
        kids.push(add(`<</Type/Page/Parent ${tree} 0 R/MediaBox[0 0 ${r2(p.w)} ${r2(p.h)}]/Resources ${res}/Contents ${cs} 0 R${annots.length ? `/Annots[${annots.join('')}]` : ''}>>`));
      }
      objs[tree - 1] = `<</Type/Pages/Kids[${kids.map(k => k + ' 0 R').join(' ')}]/Count ${kids.length}>>`;
      let ol = ''; const top = this.outline.filter(e => e.lvl === 1);
      if (top.length) { const rootN = add(''), first = objs.length + 1; top.forEach((e, i) => add(`<</Title ${u16(e.s)}/Parent ${rootN} 0 R/Dest[${kids[e.page]} 0 R/XYZ 0 ${r2(this.pages[e.page].h - e.y + 8)} 0]${i ? `/Prev ${first + i - 1} 0 R` : ''}${i < top.length - 1 ? `/Next ${first + i + 1} 0 R` : ''}>>`)); objs[rootN - 1] = `<</Type/Outlines/First ${first} 0 R/Last ${first + top.length - 1} 0 R/Count ${top.length}>>`; ol = `/Outlines ${rootN} 0 R/PageMode/UseOutlines`; }
      objs[cat - 1] = `<</Type/Catalog/Pages ${tree} 0 R/Lang(fr-FR)/ViewerPreferences<</DisplayDocTitle true>>${ol}>>`;
      const d = new Date(), pad = n => String(n).padStart(2, '0');
      const info = add(`<</Title ${u16(this.o.title || 'Document')}/Author ${u16(this.o.author || '')}/Subject ${u16(this.o.subject || '')}/Producer(kit documents)/CreationDate(D:${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}00)>>`);
      let out = '%PDF-1.5\n%\xe2\xe3\xcf\xd3\n'; const off = [];
      objs.forEach((b, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
      const xr = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${objs.length + 1}/Root ${cat} 0 R/Info ${info} 0 R>>\nstartxref\n${xr}\n%%EOF`;
      const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i); return u;
    }
    async blob() { return new Blob([await this.bytes()], { type: 'application/pdf' }); }
  }
  async function deflate(s) {
    if (typeof CompressionStream === 'undefined') return null;
    try { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return o; } catch (e) { return null; }
  }
  function jpegSize(b) { let i = 2; while (i < b.length) { if (b.charCodeAt(i) !== 255) { i++; continue; } const k = b.charCodeAt(i + 1); if (k >= 0xc0 && k <= 0xcf && k !== 0xc4 && k !== 0xc8 && k !== 0xcc) return { h: b.charCodeAt(i + 5) * 256 + b.charCodeAt(i + 6), w: b.charCodeAt(i + 7) * 256 + b.charCodeAt(i + 8), n: b.charCodeAt(i + 9) }; i += 2 + b.charCodeAt(i + 2) * 256 + b.charCodeAt(i + 3); } return { w: 1, h: 1, n: 3 }; }
  /* convertit un <img>, un canvas ou un File image en JPEG (fond blanc) : {src,w,h} */
  Doc.jpeg = async (src, max = 1200, q = .86) => { let im = src; if (src instanceof Blob) im = await createImageBitmap(src); const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return { src: c.toDataURL('image/jpeg', q), w: c.width, h: c.height }; };
  Doc.A4 = A4; Doc.A3 = [841.89, 1190.55]; Doc.clean = clean; root.Doc = Doc;
  if (typeof module !== 'undefined') module.exports = Doc;
})(typeof window !== 'undefined' ? window : globalThis);
