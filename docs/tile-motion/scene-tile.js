/* Number tile · dimensional drawing motion film.
   Geometry ported from docs/tile-dimensional-drawing.html (sheet 1700 × 1060).
   Pure function of time: render(t) sets everything from t alone. */
const { seg, lerp, eo, eio, clamp01 } = kit;
const DW_NS = 'http://www.w3.org/2000/svg';
const DW_CAM = [
  { t: 0, cx: 900, cy: 224, z: 4.4 }, { t: 2.3, cx: 906, cy: 228, z: 4.2 },
  { t: 4.2, cx: 975, cy: 318, z: 2.05 }, { t: 5.3, cx: 977, cy: 320, z: 2.02 },
  { t: 7.2, cx: 300, cy: 806, z: 2.15 }, { t: 7.8, cx: 302, cy: 808, z: 2.12 },
  { t: 9.2, cx: 850, cy: 530, z: 0.998 }, { t: 14.2, cx: 850, cy: 530, z: 0.986 }];
kit.scene('drawing', {
  init(kit) {
    kit.css('.dw-svg .dt{font-size:11px;fill:var(--main);paint-order:stroke;stroke:var(--ground);stroke-width:4px;stroke-linejoin:round}' +
      '.dw-svg .dts{font-size:9.5px;fill:color-mix(in srgb,var(--second) 75%,var(--ground));letter-spacing:.06em;paint-order:stroke;stroke:var(--ground);stroke-width:3px}' +
      '.dw-svg .sl{font-size:9px;fill:color-mix(in srgb,var(--second) 75%,var(--ground));letter-spacing:.08em}' +
      '.dw-svg .nt{font-size:11.5px;fill:var(--main);letter-spacing:.06em}.dw-svg .nth{font-size:13px;font-weight:700;fill:var(--main);letter-spacing:.06em}' +
      '.dw-svg .vt{font-size:12px;fill:var(--main);letter-spacing:.1em}.dw-svg .nbt{font-size:9.5px;fill:var(--main)}' +
      '.dw-svg .th{font-size:10.5px;fill:var(--main);letter-spacing:.05em}.dw-svg .tc{font-size:10.5px;fill:var(--main);text-transform:none}' +
      '.dw-svg .mark{fill:var(--ground);stroke:var(--main);stroke-width:.8}');
    const root = kit.h('<div class="ground"><div class="dw-cam"></div></div>');
    kit.stage.append(root);
    const camEl = root.querySelector('.dw-cam');
    this.cam = camEl.style;
    const svg = document.createElementNS(DW_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1900 1060'); svg.setAttribute('width', '1900'); svg.setAttribute('height', '1060'); svg.setAttribute('class', 'dw-svg');
    camEl.appendChild(svg);
    const REG = this.reg = []; let sv = svg, CUR = { a: 0, s: 0, d: .6, i: 0 }, noreg = 0;
    const at = (a, s, d) => { CUR = { a: a, s: s || 0, d: d || .6, i: 0 }; };
    const kind = (e, t) => { if (t === 'text') return 'f'; const c = ' ' + (e.getAttribute('class') || '') + ' ';
      if (/ (slot|ph|cl|env|hs) /.test(c) || (e.getAttribute('fill') || '').indexOf('url') === 0) return 'f'; return 'd'; };
    function mk(t, a, p) { const e = document.createElementNS(DW_NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); (p || sv).appendChild(e);
      if (!noreg && t !== 'g') { const s = CUR.a + CUR.i * CUR.s; CUR.i++; const k = kind(e, t); if (k === 'd') e.setAttribute('pathLength', '1'); e.style.opacity = 0; REG.push({ e: e, a: s, b: s + CUR.d, k: k, last: -1 }); }
      return e; }
    function tx(x, y, s, c, a, p) { const t = mk('text', Object.assign({ x: x, y: y, class: c || 'dt' }, a || {}), p); t.textContent = s; return t; }
    noreg = 1; const d = mk('defs', {}); const m = mk('marker', { id: 'dwar', viewBox: '0 0 10 10', refX: 10, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, d);
    mk('path', { d: 'M0,1.7 L10,5 L0,8.3 z', class: 'arrow' }, m);
    const pt = mk('pattern', { id: 'dwhat', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d); mk('line', { x1: 0, y1: 0, x2: 0, y2: 5, class: 'hl' }, pt); noreg = 0;
    const A = 'url(#dwar)', HAT = 'url(#dwhat)';
    function dimH(x1, x2, y, e1, e2, l, o) { o = o || {}; [[x1, e1], [x2, e2]].forEach(([x, e]) => { if (e == null) return; const s = Math.sign(y - e) || 1; mk('line', { x1: x, y1: e + s * 3, x2: x, y2: y + s * 5, class: 'ext' }); });
      if (x2 - x1 >= 28) mk('line', { x1: x1, y1: y, x2: x2, y2: y, class: 'dl', 'marker-start': A, 'marker-end': A }); else { mk('line', { x1: x1 - 13, y1: y, x2: x1, y2: y, class: 'dl', 'marker-end': A }); mk('line', { x1: x2 + 13, y1: y, x2: x2, y2: y, class: 'dl', 'marker-end': A }); mk('line', { x1: x1, y1: y, x2: x2, y2: y, class: 'dl' }); }
      tx((x1 + x2) / 2 + (o.dx || 0), (o.below ? y + 13 : y - 4) + (o.dy || 0), l, o.c || 'dt', { 'text-anchor': 'middle' }); }
    function dimV(y1, y2, x, e1, e2, l, o) { o = o || {}; [[y1, e1], [y2, e2]].forEach(([y, e]) => { if (e == null) return; const s = Math.sign(x - e) || 1; mk('line', { x1: e + s * 3, y1: y, x2: x + s * 5, y2: y, class: 'ext' }); });
      if (y2 - y1 >= 28) mk('line', { x1: x, y1: y1, x2: x, y2: y2, class: 'dl', 'marker-start': A, 'marker-end': A }); else { mk('line', { x1: x, y1: y1 - 13, x2: x, y2: y1, class: 'dl', 'marker-end': A }); mk('line', { x1: x, y1: y2 + 13, x2: x, y2: y2, class: 'dl', 'marker-end': A }); mk('line', { x1: x, y1: y1, x2: x, y2: y2, class: 'dl' }); }
      const c = (y1 + y2) / 2 + (o.dy || 0); if (o.side) { const r = o.side === 'r'; tx(r ? x + 6 : x - 6, c + 4, l, o.c || 'dt', { 'text-anchor': r ? 'start' : 'end' }); } else tx(x - 5, c, l, o.c || 'dt', { 'text-anchor': 'middle', transform: 'rotate(-90 ' + (x - 5) + ' ' + c + ')' }); }
    function callout(px, py, ex, ey, l, dir, c) { const s = dir || (ex >= px ? 1 : -1); mk('circle', { cx: px, cy: py, r: 1.8, class: 'dot' }); mk('polyline', { points: px + ',' + py + ' ' + ex + ',' + ey + ' ' + (ex + s * 10) + ',' + ey, class: 'lead' }); tx(ex + s * 14, ey + 4, l, c || 'dt', { 'text-anchor': s > 0 ? 'start' : 'end' }); }
    function rad(cx, cy, r, c, l, L) { const sx = c.indexOf('l') > -1 ? -1 : 1, sy = c.indexOf('t') > -1 ? -1 : 1; const ox = cx - sx * r, oy = cy - sy * r; const px = ox + sx * r * Math.SQRT1_2, py = oy + sy * r * Math.SQRT1_2; callout(px, py, px + sx * L, py + sy * L, l, sx); }
    function nb(x, y, n) { mk('rect', { x: x - 6, y: y - 6, width: 12, height: 12, class: 'nb' }); tx(x, y + 3.5, String(n), 'nbt', { 'text-anchor': 'middle' }); }
    function rr(x, y, w, h, r, c, p) { return mk('rect', { x: x, y: y, width: w, height: h, rx: r, class: c }, p); }
    function slotLabel(x, y, w, h, l, al) { tx(al === 'l' ? x + 6 : x + w / 2, y + h / 2 + 3.2, l, 'sl', { 'text-anchor': al === 'l' ? 'start' : 'middle' }); }
    function title(x, y, t, s) { tx(x, y, t, 'vt', { 'text-anchor': 'middle' }); if (s) tx(x, y + 14, s, 'dts', { 'text-anchor': 'middle' }); }
    function xbox(x, y, w, h, p) { mk('rect', { x: x, y: y, width: w, height: h, class: 'thin' }, p); mk('path', { d: 'M' + x + ',' + y + ' l' + w + ',' + h + ' M' + (x + w) + ',' + y + ' l' + (-w) + ',' + h, class: 'thin' }, p); }
    function detailRef(cx, cy, r, lbl, lx, ly) { mk('circle', { cx: cx, cy: cy, r: r, class: 'ph' }); const a = Math.atan2(ly - cy, lx - cx); mk('line', { x1: cx + r * Math.cos(a), y1: cy + r * Math.sin(a), x2: lx, y2: ly, class: 'lead' }); tx(lx + (lx < cx ? -4 : 4), ly + 4, lbl, 'dts', { 'text-anchor': lx < cx ? 'end' : 'start' }); }
    function table(x, y, ttl, rows) { const ws = [40, 96, 128], rh = 17; tx(x, y - 8, ttl, 'vt'); const all = [['Code', 'Variable', 'Value']].concat(rows);
      all.forEach((r, i) => { let c2 = x; r.forEach((c, j) => { mk('rect', { x: c2, y: y + i * rh, width: ws[j], height: rh, class: 'thin' }); tx(c2 + (j ? ws[j] / 2 : 6), y + i * rh + 12, c, i ? 'tc' : 'th', { 'text-anchor': j ? 'middle' : 'start' }); c2 += ws[j]; }); }); return y + all.length * rh + 34; }
    function notes(list) { const NX = 50, NY = 58; tx(NX, NY, 'Notes:', 'nth'); tx(NX + 62, NY, '(unless otherwise specified)', 'nt');
      list.forEach(([n, t], i) => { const y = NY + 30 + i * 24; if (n) { nb(NX + 6, y - 4, n); tx(NX + 22, y, t, 'nt'); } else tx(NX, y, t, 'nt'); }); }

    /* ---- the tile, in its own units (measured at VW 390) ---- */
    const W = 173, H = 146.6;

    /* ---------- plan view 2:1 (the camera opens on its label row) ---------- */
    const k = 2, PX = 830, PY = 170, X = v => PX + v * k, Y = v => PY + v * k;
    at(-0.95, 0, 2.4); { const x0 = X(0), y0 = Y(0), w = W * k, h = H * k, q = 20 * k;
      mk('path', { d: 'M' + x0 + ',' + (y0 + h * .55) + ' V' + (y0 + q) + ' A' + q + ',' + q + ' 0 0 1 ' + (x0 + q) + ',' + y0 + ' H' + (x0 + w - q) + ' A' + q + ',' + q + ' 0 0 1 ' + (x0 + w) + ',' + (y0 + q) + ' V' + (y0 + h - q) + ' A' + q + ',' + q + ' 0 0 1 ' + (x0 + w - q) + ',' + (y0 + h) + ' H' + (x0 + q) + ' A' + q + ',' + q + ' 0 0 1 ' + x0 + ',' + (y0 + h - q) + ' Z', class: 'obj' }); }
    at(-0.3, 0, 1.0); rr(X(17), Y(23), 28 * k, 28 * k, 9 * k, 'hug');
    at(0.2, .12, .55); xbox(X(22), Y(28), 18 * k, 18 * k);
    at(0.75, .1, .5); rr(X(53), Y(28.5), 103 * k, 17 * k, 2, 'slot'); slotLabel(X(53), Y(28.5), 103 * k, 17 * k, 'Label slot · flex', 'l');
    at(1.1, 0, .5); mk('line', { x1: X(1), y1: Y(51), x2: X(172), y2: Y(51), class: 'ph' });
    const ty = Y(-14);
    at(1.3, .07, .45); dimH(X(1), X(17), ty, Y(0), Y(23), 'S1'); dimH(X(17), X(45), ty, null, Y(23), 'Z1'); dimH(X(45), X(53), ty, null, Y(28.5), 'S5', { dy: -12 });
    const lx = X(-24);
    at(1.75, .1, .5); dimV(Y(17), Y(51), lx, X(0), X(0), 'H1', { side: 'l' });
    const rx = X(188);
    at(2.15, .08, .45); dimV(Y(17), Y(23), rx, X(173), X(45), 'H1 − Z1 = 6', { side: 'r' }); dimV(Y(23), Y(51), rx, null, X(45), 'Z1', { side: 'r' });
    at(2.45, .12, .5); rr(X(17), Y(63), 139 * k, 23 * k, 2, 'slot'); slotLabel(X(17), Y(63), 139 * k, 23 * k, 'Value slot · fill · 1 line', 'l');
    rr(X(17), Y(96), 139 * k, 33.6 * k, 2, 'slot'); slotLabel(X(17), Y(96), 139 * k, 33.6 * k, 'Note slot · fill · wraps', 'l');
    at(2.8, .05, .45); [[1, 17, 'S1'], [51, 63, 'S2'], [63, 86, 'H2'], [86, 96, 'S3'], [96, 129.6, 'HUG'], [129.6, 145.6, 'S1']].forEach(([a, b, l]) => dimV(Y(a), Y(b), lx, X(0), X(0), l, { side: 'l', c: l === 'HUG' ? 'dts' : 'dt' }));
    at(3.1, .05, .45); dimH(X(53), X(156), ty, null, Y(28.5), 'FLEX', { c: 'dts' }); dimH(X(156), X(172), ty, null, Y(0), 'S1');
    dimH(X(0), X(173), Y(-34), Y(-16), Y(-16), 'W'); tx(X(86.5), Y(-50), 'W = (VW − 2·S6 − S4) ÷ 2 · REF 173 @ VW 390', 'dts', { 'text-anchor': 'middle' });
    const by = Y(H + 14);
    at(3.35, .05, .45); dimH(X(1), X(17), by, Y(H), Y(129.6), 'S1', { below: true }); dimH(X(17), X(156), by, null, Y(129.6), 'FILL', { below: true, c: 'dts' }); dimH(X(156), X(172), by, null, Y(H), 'S1', { below: true });
    at(3.55, .05, .45); dimV(Y(0), Y(H), X(-56), X(-28), X(-28), 'HT (REF 146.6)');
    at(3.7, .1, .6); mk('line', { x1: X(-8), y1: Y(63), x2: X(196), y2: Y(63), class: 'cl' }); tx(X(199), Y(63) + 4, 'DATUM A = B+S1+H1+S2 = 63', 'dts'); nb(X(205), Y(72), 5);
    at(3.9, .06, .45); rad(X(0), Y(H), 20 * k, 'bl', 'R1', 20); rad(X(173), Y(0), 20 * k, 'tr', 'R1', 16);
    at(4.05, .05, .4); nb(X(150), Y(23), 1); nb(X(150), Y(74.5), 2); nb(X(150), Y(122), 3); nb(X(31), Y(14), 4);
    at(4.2, .06, .45); detailRef(X(33), Y(36), 46, 'DETAIL C', X(-8), Y(-30)); detailRef(X(4), Y(H - 4), 20, 'DETAIL D', X(-14), Y(H + 30));
    at(4.45, .1, .5); title(X(86.5), Y(H + 50), 'Plan view', 'Scale 2:1 · reference tile at VW 390');

    /* ---------- exploded view: two static bottom layers + three that lift off the plan ---------- */
    const sc = .9, TX = 360, TY = 900, gap = 54, ia = .94 * sc, ib = .17 * sc, ic = -.34 * sc, id = .47 * sc;
    const P = (x, y, z) => [TX + ia * x + ic * y, TY + ib * x + id * y - z];
    const uIso = 1 / Math.sqrt(ia * id - ib * ic);
    const G = z => { const g = mk('g', { transform: 'matrix(' + ia + ',' + ib + ',' + ic + ',' + id + ',' + TX + ',' + (TY - z) + ')' }); g.style.setProperty('--u', uIso); return g; };
    at(5.75, .14, .8); let g = G(0); rr(-16, -16, W + 32, H + 32, 0, 'thin', g);
    g = G(gap); const sh = rr(0, 1, W, H, 20, 'hs', g); sh.setAttribute('fill', HAT);
    noreg = 1; const MG = this.morph = [];
    const mg = (z, a0) => { const g2 = mk('g', {}); g2.style.opacity = 0; MG.push({ g: g2, z: z, a: a0 }); return g2; };
    let q = mg(gap * 2, 5.4); rr(0, 0, W, H, 20, 'obj', q); mk('line', { x1: 1, y1: 51, x2: 172, y2: 51, class: 'ph' }, q);
    q = mg(gap * 3, 5.5); rr(17, 23, 28, 28, 9, 'hug', q);
    q = mg(gap * 4, 5.6); xbox(22, 28, 18, 18, q); rr(53, 28.5, 103, 17, 2, 'slot', q); rr(17, 63, 139, 23, 2, 'slot', q); rr(17, 96, 139, 33.6, 2, 'slot', q);
    noreg = 0; this.iso = [ia, ib, ic, id, TX, TY]; this.flat = [k, 0, 0, k, PX, PY];
    at(6.9, .04, .45); [[0, 0], [W, 0], [W, H], [0, H]].forEach(([x, y]) => { const p1 = P(x, y, gap), p2 = P(x, y, gap * 4); mk('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: 'ph' }); });
    at(7.05, .07, .45); const LX = 190;
    [[0, [-16, H + 16], 'L0 · Canvas', 'Page background'], [gap, [0, H + 1], 'L1 · Shadow', 'Footprint · Y · BL · SP'], [gap * 2, [0, H], 'L2 · Container', 'R1 · B · label row / body'], [gap * 3, [17, 51], 'L3 · Icon box', 'Z1 · R2 · hug fill'], [gap * 4, [17, 63], 'L4 · Slots', 'Glyph I1 · label · value · note']].forEach(([z, [x, y], t, st]) => {
      const p1 = P(x, y, z); mk('circle', { cx: p1[0], cy: p1[1], r: 1.8, class: 'dot' }); mk('polyline', { points: p1[0] + ',' + p1[1] + ' ' + (LX + 10) + ',' + p1[1] + ' ' + LX + ',' + p1[1], class: 'lead' });
      tx(LX - 4, p1[1] - 2, t, 'vt', { 'text-anchor': 'end' }); tx(LX - 4, p1[1] + 11, st, 'dts', { 'text-anchor': 'end' }); });
    at(7.5, .1, .5); title(390, TY + 104, 'Exploded view', 'Axonometric · z gaps not to scale');

    /* ---------- the rest of the sheet, drawn after the pull-back ---------- */
    at(7.7, 0, 1.6); rr(20, 20, 1660, 1020, 16, 'border');
    at(8.45, .045, .4); notes([
      [1, 'Label row H1 is fixed. Label slot wraps to 2 lines max [TBD: 3+].'],
      [2, 'Value slot is one line (nowrap). F1 scales with VW. Overflow [TBD].'],
      [3, 'Note slot hugs its text and wraps. The only region that grows.'],
      [4, 'Icon box Z1 sits on the bottom of the row. Glyph (Z1 − I1) ÷ 2.'],
      [5, 'Datum A is equal on every tile, so figures align across a row.'],
      [6, 'Tiles in a row stretch to the tallest. Spare falls below the note.'],
      [7, 'In a carousel the bottom pad is S7 (dots). See carousel variant.'],
      [0, 'Visible gap label → value ≈ value → note ≈ 16 (measured ink).']]);
    at(8.7, .005, .25); { let y = 86;
      y = table(1404, y, 'Spacing', [['S1', 'tile-pad', '16'], ['S2', 'label-gap', '12'], ['S3', 'note-gap', '10'], ['S4', 'tile-gap', '12'], ['S5', 'icon-gap', '8'], ['S6', 'page-pad', '16'], ['S7', 'dots-room', '34'], ['S8', 'dots-inset', '4'], ['S9', 'slide-gap', '12']]);
      y = table(1404, y, 'Size', [['B', 'border', '1'], ['Z1', 'icon-box', '28'], ['I1', 'icon', '18'], ['H1', 'label-row', '34'], ['F2', 'label-size', '13 · lh 1.3'], ['F1', 'value-size', '16–24 · REF 20.04'], ['H2', 'value-h', '1.15·F1 = 23.0'], ['F3', 'note-size', '12'], ['LN', 'note-line', '1.4·F3 = 16.8'], ['W', 'tile-w', '(VW−2·S6−S4)÷2 = 173'], ['HT', 'tile-h (n = 2)', 'REF 146.6'], ['H4', 'nav-h', '24'], ['Z2', 'dot-hit', '18'], ['Z3', 'dot', '6']]);
      y = table(1404, y, 'Radius', [['R1', 'r-tile', '20'], ['R2', 'r-icon-box', '9'], ['R3', 'r-dot', 'Z3 ÷ 2 = 3']]);
      table(1404, y, 'Shadow', [['Y', 'shadow-y', '1'], ['BL', 'shadow-blur', '2'], ['SP', 'shadow-spread', '0'], ['E1', 'env-top', 'BL+SP−Y = 1'], ['E2', 'env-side', 'BL+SP = 2'], ['E3', 'env-bottom', 'BL+SP+Y = 3']]); }

    /* row layout · two up */
    { const k2 = 1.15, ox = 90, oy = 410, VW = 390, X2 = v => ox + v * k2, Y2 = v => oy + v * k2; at(8.9, .03, .45);
      mk('rect', { x: X2(0), y: Y2(-10), width: VW * k2, height: (H + 20) * k2, class: 'ph' });
      const draw = (x0, ll, nl) => { mk('rect', { x: X2(x0), y: Y2(0), width: W * k2, height: H * k2, rx: 20 * k2, class: 'obj' });
        mk('rect', { x: X2(x0 + 17), y: Y2(23), width: 28 * k2, height: 28 * k2, rx: 9 * k2, class: 'hug' });
        mk('rect', { x: X2(x0 + 53), y: Y2(ll === 1 ? 28.5 : 17), width: 103 * k2, height: (ll === 1 ? 17 : 34) * k2, rx: 1, class: 'slot' });
        mk('rect', { x: X2(x0 + 17), y: Y2(63), width: 139 * k2, height: 23 * k2, rx: 1, class: 'slot' });
        mk('rect', { x: X2(x0 + 17), y: Y2(96), width: 139 * k2, height: 16.8 * nl * k2, rx: 1, class: 'slot' });
        if (nl === 1) mk('rect', { x: X2(x0 + 17), y: Y2(96 + 16.8), width: 139 * k2, height: (H - 16 - 1 - 96 - 16.8) * k2, fill: HAT, class: 'hs' }); };
      draw(16, 1, 1); draw(16 + W + 12, 2, 2);
      at(9.15, .03, .4); mk('line', { x1: X2(-6), y1: Y2(63), x2: X2(VW + 6), y2: Y2(63), class: 'cl' }); tx(X2(VW + 10), Y2(63) + 4, 'A', 'dt');
      const t2 = Y2(-24); dimH(X2(0), X2(16), t2, Y2(-10), Y2(0), 'S6', { dy: -12 }); dimH(X2(16), X2(16 + W), t2, null, Y2(0), 'W'); dimH(X2(16 + W), X2(28 + W), t2, null, Y2(0), 'S4', { dy: -12 }); dimH(X2(28 + W), X2(28 + 2 * W), t2, null, Y2(0), 'W'); dimH(X2(28 + 2 * W), X2(VW), t2, null, Y2(-10), 'S6', { dy: -12 });
      dimH(X2(0), X2(VW), Y2(-52), Y2(-12), Y2(-12), 'VW (REF 390)');
      callout(X2(116), Y2(122), X2(76), Y2(H + 36), 'SPARE · BELOW NOTE', -1); nb(X2(166), Y2(H + 36), 6);
      title(X2(VW / 2), Y2(H + 10) + 58, 'Row layout · two up', 'Scale 1.15:1 · label 1 vs 2 lines · figures on datum A'); }

    /* Detail C · label row 3:1 */
    { const k3 = 3, ox = 590, oy = 640, X3 = v => ox + (v - 9) * k3, Y3 = v => oy + (v - 13) * k3; at(9.3, .04, .45);
      mk('line', { x1: X3(9), y1: Y3(17), x2: X3(96), y2: Y3(17), class: 'ph' }); mk('line', { x1: X3(9), y1: Y3(51), x2: X3(96), y2: Y3(51), class: 'ph' });
      mk('line', { x1: X3(17), y1: Y3(13), x2: X3(17), y2: Y3(57), class: 'ph' });
      rr(X3(17), Y3(23), 28 * k3, 28 * k3, 9 * k3, 'hug'); xbox(X3(22), Y3(28), 18 * k3, 18 * k3);
      rr(X3(53), Y3(28.55), 43 * k3, 16.9 * k3, 2, 'slot'); slotLabel(X3(53), Y3(28.55), 43 * k3, 16.9 * k3, 'Label · flex →', 'l');
      const cy = Y3(37); mk('line', { x1: X3(12), y1: cy, x2: X3(98), y2: cy, class: 'cl' }); tx(X3(98) + 4, cy + 4, 'CL', 'dts');
      dimH(X3(17), X3(45), Y3(9), Y3(23), Y3(23), 'Z1'); dimH(X3(45), X3(53), Y3(9), null, Y3(28.55), 'S5', { dy: -12 });
      dimH(X3(17), X3(22), Y3(58), Y3(51), Y3(46), '(Z1−I1)÷2 = 5', { below: true, dx: -8 }); dimH(X3(22), X3(40), Y3(58), null, Y3(46), 'I1', { below: true });
      dimV(Y3(17), Y3(23), X3(4), X3(17), X3(17), 'H1 − Z1', { side: 'l' }); dimV(Y3(23), Y3(51), X3(4), null, X3(17), 'Z1', { side: 'l' });
      dimV(Y3(17), Y3(51), X3(104), X3(96), X3(96), 'H1', { side: 'r' }); rad(X3(45), Y3(23), 9 * k3, 'tr', 'R2', 14);
      tx(X3(9), Y3(57) + 30, '1 LINE: CENTERED ON Z1 · 2 LINES: FILL H1', 'dts');
      title(X3(52), Y3(57) + 52, 'Detail C · label row', 'Scale 3:1 · icon on the row bottom'); }

    /* carousel variant 1.1:1 */
    { const k4 = 1.1, h = H + 18, ox = 985, oy = 650, X4 = v => ox + v * k4, Y4 = v => oy + v * k4; at(9.55, .03, .45);
      mk('rect', { x: X4(0), y: Y4(0), width: W * k4, height: h * k4, rx: 20 * k4, class: 'obj' });
      mk('line', { x1: X4(1), y1: Y4(51), x2: X4(172), y2: Y4(51), class: 'ph' });
      rr(X4(17), Y4(23), 28 * k4, 28 * k4, 9 * k4, 'hug'); xbox(X4(22), Y4(28), 18 * k4, 18 * k4);
      rr(X4(53), Y4(28.5), 103 * k4, 17 * k4, 2, 'slot'); rr(X4(17), Y4(63), 139 * k4, 23 * k4, 2, 'slot'); rr(X4(17), Y4(96), 139 * k4, 33.6 * k4, 2, 'slot');
      mk('rect', { x: X4(W + 12), y: Y4(0), width: 28 * k4, height: h * k4, class: 'ph' });
      dimH(X4(W), X4(W + 12), Y4(-14), Y4(0), Y4(0), 'S9', { dy: -12 });
      const n = 3, hitW = 18, top = h - 4 - 24, cx0 = W / 2 - (n * hitW) / 2;
      mk('rect', { x: X4(cx0), y: Y4(top), width: n * hitW * k4, height: 24 * k4, class: 'slot' });
      for (let i = 0; i < n; i++) { const cx = cx0 + hitW * i + hitW / 2; mk('circle', { cx: X4(cx), cy: Y4(top + 12), r: (i === 0 ? 3.75 : 3) * k4, class: i === 0 ? 'dot' : 'mark' }); if (i) mk('line', { x1: X4(cx0 + hitW * i), y1: Y4(top), x2: X4(cx0 + hitW * i), y2: Y4(top + 24), class: 'slot' }); }
      const ly = X4(-20); dimV(Y4(129.6), Y4(h - 1), ly, X4(0), X4(0), 'S7', { side: 'l' }); dimV(Y4(h - 4), Y4(h), X4(-44), X4(0), X4(0), 'S8', { side: 'l' });
      dimV(Y4(top), Y4(top + 24), X4(W + 50), X4(cx0 + n * hitW), X4(cx0 + n * hitW), 'H4', { side: 'r' });
      dimH(X4(cx0), X4(cx0 + hitW), Y4(h + 14), Y4(top + 24), Y4(top + 24), 'Z2', { below: true });
      callout(X4(cx0 + hitW * 1.5), Y4(top + 12), X4(W + 40), Y4(top - 26), 'Z3 · ACTIVE ×1.25', 1);
      tx(X4(W / 2), Y4(-22), '← SWIPE · SNAP X →', 'dts', { 'text-anchor': 'middle' }); nb(X4(-6), Y4(h - 26), 7);
      title(X4(W / 2), Y4(h) + 46, 'Carousel variant', 'Scale 1.1:1 · tile inside a group'); }

    /* Detail D · corner 4:1 */
    { const K = 4, CX = 600, CY = 990, CP = (u, v) => [CX + u * K, CY - v * K]; at(9.8, .06, .5);
      const arc = (o, r) => { const a1 = CP(o, 30), a2 = CP(o, o + r), a3 = CP(o + r, o), a4 = CP(30, o); return 'M' + a1 + ' L' + a2 + ' A' + r * K + ' ' + r * K + ' 0 0 0 ' + a3 + ' L' + a4; };
      mk('path', { d: arc(0, 20), class: 'obj', fill: 'none' }); mk('path', { d: arc(1, 19), class: 'thin' });
      mk('path', { d: 'M' + CP(17, 30) + ' L' + CP(17, 17) + ' L' + CP(30, 17), class: 'slot' });
      const cc = CP(20, 20); mk('path', { d: 'M' + (cc[0] - 6) + ',' + cc[1] + ' h12 M' + cc[0] + ',' + (cc[1] - 6) + ' v12', class: 'thin' });
      const an = 225 * Math.PI / 180; mk('line', { x1: cc[0], y1: cc[1], x2: cc[0] + 20 * K * Math.cos(an), y2: cc[1] - 20 * K * Math.sin(an), class: 'dl', 'marker-end': A }); tx(cc[0] - 30, cc[1] + 26, 'R1', 'dt');
      dimH(CP(0, 0)[0], CP(1, 0)[0], CP(0, 33)[1], CP(0, 30)[1], CP(1, 30)[1], 'B', { dx: -12 }); dimH(CP(1, 0)[0], CP(17, 0)[0], CP(0, 33)[1], null, CP(17, 30)[1], 'S1');
      tx(CP(18.5, 14)[0], CP(18.5, 14)[1], 'CONTENT BOX · SQUARE', 'dts');
      title(CX + 70, CY + 24, 'Detail D · corner', 'Scale 4:1 · slots never reach R1'); }

    /* radius details 2.4:1 */
    { const q2 = 2.4, y0 = 978; at(10.05, .06, .5);
      [['R1', 'Tile', 20], ['R2', 'Icon box', 9], ['R3', 'Dot', 3]].forEach(([c, n, r], i) => { const x0 = 975 + i * 84, L = 28, RP = (u, v) => [x0 + u * q2, y0 - v * q2];
        mk('path', { d: 'M' + RP(0, L) + ' L' + RP(0, r) + ' A' + r * q2 + ' ' + r * q2 + ' 0 0 0 ' + RP(r, 0) + ' L' + RP(L, 0), class: 'obj', fill: 'none' });
        const cc = RP(r, r); mk('path', { d: 'M' + (cc[0] - 5) + ',' + cc[1] + ' h10 M' + cc[0] + ',' + (cc[1] - 5) + ' v10', class: 'thin' });
        const a = 225 * Math.PI / 180; if (r > 4) mk('line', { x1: cc[0], y1: cc[1], x2: cc[0] + r * q2 * Math.cos(a), y2: cc[1] - r * q2 * Math.sin(a), class: 'dl', 'marker-end': A });
        tx(x0 + L * q2 / 2 + 6, y0 - L * q2 + 16, c, 'dt'); tx(x0, y0 + 16, n, 'dts'); });
      title(1085, y0 + 34, 'Radius details', 'Scale 2.4:1'); }

    /* shadow envelope 0.75:1 · offsets drawn 4× */
    { const s = .75, EX = 1240, EY = 846, ex = v => EX + v * s, ey = v => EY + v * s, g4 = 4; at(10.3, .06, .5);
      mk('rect', { x: ex(-2 * g4), y: ey(-1 * g4), width: (W + 4 * g4) * s, height: (H + 4 * g4) * s, class: 'env' });
      mk('rect', { x: ex(0), y: ey(g4), width: W * s, height: H * s, rx: 20 * s, fill: HAT, class: 'hs' });
      mk('rect', { x: ex(0), y: ey(0), width: W * s, height: H * s, rx: 20 * s, class: 'obj' });
      dimV(ey(-g4), ey(0), ex(-24), ex(-2 * g4), ex(0), 'E1', { side: 'l' });
      dimH(ex(-2 * g4), ex(0), ey(H + 3 * g4 + 14), ey(H + 3 * g4), ey(H), 'E2', { below: true }); dimH(ex(W), ex(W + 2 * g4), ey(H + 3 * g4 + 14), ey(H), ey(H + 3 * g4), 'E2', { below: true });
      dimV(ey(H), ey(H + 3 * g4), ex(W / 2), null, null, 'E3', { side: 'r' });
      title(ex(W / 2), ey(H + 3 * g4) + 44, 'Shadow envelope', 'Scale 0.75:1 · offsets 4×'); }
  },
  render(t) {
    t = t / 0.85;
    let i = 0; while (i < DW_CAM.length - 2 && t > DW_CAM[i + 1].t) i++;
    const c0 = DW_CAM[i], c1 = DW_CAM[i + 1], p = eio(seg(t, c0.t, c1.t));
    const z = Math.exp(lerp(Math.log(c0.z), Math.log(c1.z), p)), cx = lerp(c0.cx, c1.cx, p), cy = lerp(c0.cy, c1.cy, p);
    this.cam.transform = 'translate(' + (960 - cx * z) + 'px,' + (540 - cy * z) + 'px) scale(' + z + ')';
    for (const it of this.reg) {
      let v = clamp01((t - it.a) / (it.b - it.a)); v = Math.round(v * 400) / 400;
      if (v === it.last) continue; it.last = v; const s = it.e.style;
      if (it.k === 'f') { s.opacity = eo(v); continue; }
      const e = eio(v); s.opacity = Math.min(1, v * 6);
      if (v >= 1) { s.strokeDasharray = ''; s.strokeDashoffset = ''; } else { s.strokeDasharray = '1 2'; s.strokeDashoffset = 1 - e; }
      s.fillOpacity = eo(seg(v, .55, 1));
    }
    const F = this.flat, I = this.iso;
    this.morph.forEach(m => {
      const v = eio(seg(t, m.a, m.a + 1.5)), M = F.map((f, n) => lerp(f, I[n], v));
      M[5] -= m.z * v;
      m.g.style.opacity = eo(seg(t, m.a + 0.05, m.a + 0.5));
      const fo = eo(seg(t, m.a + 0.55, m.a + 1.25)); if (fo !== m.fo) { m.fo = fo; m.fills = m.fills || m.g.querySelectorAll('.obj,.well,.hug'); m.fills.forEach(e => { e.style.fillOpacity = fo; }); }
      m.g.setAttribute('transform', 'matrix(' + M.join(',') + ')');
      m.g.style.setProperty('--u', 1 / Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])));
    });
  },
});
