/* Valentino · fondos vivos con objetos reales (recortados, versión dorada y contorno vectorial). Todo con JavaScript. */
(() => {
  const META = window.__OBJ_META, cv = document.getElementById('bgfx'), cx = cv.getContext('2d');
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = x => 1 - (1 - clamp(x, 0, 1)) ** 3, eio = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
  const POD = ['alicate', 'fresa', 'eucalipto', 'lima', 'cortaunas', 'menta', 'espatula', 'crema', 'separador', 'aloe'];
  const INY = ['jeringa', 'guante', 'crema', 'eucalipto', 'jeringa', 'menta'];
  const LEAVES = ['eucalipto', 'menta', 'hojas', 'aloe'];
  let SET = POD, W = 0, H = 0, DPR = 1, band = 0, soft = 1, narrow = false, IS = 80, mode = 1, t0 = performance.now(), last = t0, ready = false;
  const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];

  /* ---------- carga de imágenes y contornos ---------- */
  const IMG = {}; let pending = 0;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; document.body.appendChild(svg);
  Object.keys(META).forEach(n => { const m = META[n], o = IMG[n] = { w: m.w, h: m.h, path: new Path2D(m.d) };
    const pe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pe.setAttribute('d', m.d); svg.appendChild(pe); o.len = pe.getTotalLength() || 2000;
    for (const k of ['real', 'oro']) { pending++; const im = new Image(); im.onload = () => { if (--pending === 0) { ready = true; size(); } }; im.src = 's/obj/' + n + (k === 'oro' ? '-oro' : '') + '.webp'; o[k] = im; } });

  const cache = new Map();
  function prep(n, kind, px) { px = Math.max(8, Math.round(px)); const k = n + kind + px; if (cache.has(k)) return cache.get(k);
    const o = IMG[n], s = px / Math.max(o.w, o.h), w = o.w * s, h = o.h * s, pad = kind === 'real' ? 16 : 4, c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * DPR); c.height = Math.ceil((h + pad * 2) * DPR); const g = c.getContext('2d'); g.scale(DPR, DPR);
    if (kind === 'real') { g.shadowColor = 'rgba(4,40,34,.30)'; g.shadowBlur = 12; g.shadowOffsetY = 6; }
    g.drawImage(o[kind], pad, pad, w, h); const r = { c, w: w + pad * 2, h: h + pad * 2, s, pad }; cache.set(k, r); return r; }
  function draw(n, kind, x, y, px, rot = 0, sx = 1, a = 1) { if (a <= .005) return; const p = prep(n, kind, px); cx.save(); cx.globalAlpha = clamp(a, 0, 1) * soft; cx.translate(x, y); cx.rotate(rot); cx.scale(sx, 1); cx.drawImage(p.c, -p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); }
  const star = (x, y, r, a) => { cx.save(); cx.globalAlpha = a * soft; cx.translate(x, y); const g = cx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(.25, 'rgba(240,210,140,.7)'); g.addColorStop(1, 'rgba(240,210,140,0)'); cx.fillStyle = g;
    cx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .16 : r, an = i * Math.PI / 4; cx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } cx.closePath(); cx.fill(); cx.restore(); };
  function samples(n, px, N) { const p = prep(n, 'oro', px), g = p.c.getContext('2d'), d = g.getImageData(0, 0, p.c.width, p.c.height).data, cw = p.c.width, ch = p.c.height, pts = [];
    const st = Math.max(1, Math.floor(Math.sqrt(cw * ch / (N * 3.2))));
    for (let y = 0; y < ch; y += st) for (let x = 0; x < cw; x += st) { const i = (y * cw + x) * 4; if (d[i + 3] > 140) pts.push([x / DPR - p.w / 2, y / DPR - p.h / 2, `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`]); }
    for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; } return pts.slice(0, N); }

  /* ---------- medidas ---------- */
  function size() { const wch = W !== innerWidth; DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const ref = document.querySelector('.sec > .wrap') || document.querySelector('.wrap'), rb = ref.getBoundingClientRect(), pl = parseFloat(getComputedStyle(ref).paddingLeft) || 20; band = Math.max(24, Math.min(rb.left + pl, 400)); narrow = band < 84;
    soft = narrow ? .95 : 1; IS = narrow ? clamp(band * .8, 24, 46) : clamp(band * .5, 70, 170); if (wch || !inited) { cache.clear(); init(); } }
  let inited = false;
  const ptr = { x: -999, y: -999 }; addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  const push = (x, y, R = 150) => { const dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy); if (d > R || d < 1) return [0, 0]; const f = (1 - d / R) ** 2 * 50; return [dx / d * f, dy / d * f]; };
  const colX = side => side ? W - band * .5 : band * .5;
  const inCol = (x, side, sz) => { const m = narrow ? 2 : 6, lo = side ? W - band + sz * .5 + m : sz * .5 + m, hi = side ? W - sz * .5 - m : band - sz * .5 - m; return lo > hi ? colX(side) : clamp(x, lo, hi); };

  /* ===== 1 · Vitrina flotante: objetos reales en 3 profundidades ===== */
  let items = [];
  const M1 = { init() { items = []; let k = 0; for (const side of [0, 1]) { const n = Math.ceil(H / (IS * (narrow ? 2.3 : 1.25))) + 2; for (let i = 0; i < n; i++) { const z = [.55, .78, 1][i % 3];
        items.push({ side, z, y: i * (H + IS * 2) / n - IS, xo: rnd(-.28, .28), ph: rnd(0, TAU), nm: pick(SET, k++ + side * 4) }); } } items.sort((a, b) => a.z - b.z); },
    frame(t, dt) { const br = .6 + .4 * Math.sin(t * .9) ** 2, wave = (t % 7) / 7 * (H + 500) - 250, px0 = (ptr.x > -999 ? (ptr.x / W - .5) : Math.sin(t * .3) * .3);
      items.forEach(o => { o.y += (10 + 26 * o.z) * br * dt; if (o.y > H + IS) { o.y = -IS; o.nm = pick(SET, (Math.random() * 99) | 0); }
        const x = colX(o.side) + o.xo * band * (narrow ? .3 : .7) + px0 * 26 * o.z * (o.side ? -1 : 1), [ux, uy] = push(x, o.y), wv = Math.exp(-(((o.y - wave) / 110) ** 2));
        const sz = IS * (.55 + .5 * o.z) * (1 + .12 * wv), x2 = inCol(x, o.side, sz), rot = Math.sin(t * .55 + o.ph) * .32, sx = .62 + .38 * Math.abs(Math.cos(t * .7 + o.ph));
        draw(o.nm, 'real', x2 + ux, o.y + uy, sz, rot, sx, .45 + .55 * o.z);
        if (wv > .6) star(x + Math.sin(o.ph) * sz * .25, o.y - sz * .2, sz * .32 * wv, wv); }); } };

  /* ===== 2 · Materialización: polvo de oro → objeto dorado → objeto real ===== */
  let stages = [];
  function mkStages(extra) { stages = []; const per = narrow || H < 700 ? 1 : 2; for (const side of [0, 1]) for (let j = 0; j < per; j++) stages.push(Object.assign({ side, j, y: per === 1 ? H * (side ? .66 : .34) : H * (j ? .72 : .3), k: side * 3 + j * 5, start: -(side * 1.6 + j * 3.1) }, extra || {})); }
  const M2 = { CY: 6.4, init() { mkStages(); stages.forEach(s => this.next(s, (performance.now() - t0) / 1000)); },
    next(s, t) { s.nm = pick(SET, s.k++); s.px = narrow ? band * .9 : IS * 1.35; s.pts = samples(s.nm, s.px, narrow ? 340 : 950); s.t0 = t + Math.max(0, -s.start); s.start = 0;
      const R = band * .55; s.ps = s.pts.map(p => ({ x: colX(s.side) + rnd(-R, R), y: s.y + rnd(-H * .3, H * .3), vx: 0, vy: 0 })); },
    frame(t, dt) { stages.forEach(s => { const e = t - s.t0; if (e < 0) return; if (e > this.CY) { this.next(s, t); return; }
        const X = colX(s.side), Y = s.y + Math.sin(t * .8 + s.k) * 6, gat = ease((e - .1) / 1.6), showO = clamp((e - 1.5) / .7, 0, 1) * (1 - clamp((e - 2.4) / .7, 0, 1)), showR = clamp((e - 2.3) / .8, 0, 1) * (1 - clamp((e - 5) / .5, 0, 1));
        const burst = e > 5; const rot = Math.sin(t * .6 + s.k) * .12;
        cx.save(); cx.globalAlpha = soft; const pa = (1 - showO * .9 - showR) * (burst ? clamp(1 - (e - 5.4) / 1, 0, 1) : 1);
        if (pa > .02) s.pts.forEach((p, i) => { const q = s.ps[i];
          if (!burst) { const k = clamp(gat * 1.15 - (i / s.pts.length) * .15, 0, 1); q.x += (X + p[0] - q.x) * Math.min(1, k * 8 * dt + k * k * .2); q.y += (Y + p[1] - q.y) * Math.min(1, k * 8 * dt + k * k * .2); }
          else { if (!q.b) { q.b = 1; const a = Math.atan2(q.y - Y, q.x - X) + rnd(-.6, .6), v = rnd(60, 220); q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v - 40; } q.vy += 30 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .98; }
          cx.globalAlpha = soft * pa * (.6 + .4 * Math.sin(t * 6 + i)); cx.fillStyle = p[2]; cx.fillRect(q.x - .9, q.y - .9, narrow ? 1.6 : 2, narrow ? 1.6 : 2); });
        cx.restore();
        if (showO > 0) draw(s.nm, 'oro', X, Y, s.px, rot, 1, showO);
        if (showR > 0) { draw(s.nm, 'real', X, Y, s.px, rot, 1, showR); if (e > 2.4 && e < 3.6) star(X + s.px * .22, Y - s.px * .28, s.px * .3 * Math.sin((e - 2.4) / 1.2 * Math.PI), 1); } }); } };

  /* ===== 3 · Holograma dorado: el contorno se dibuja y un escáner revela el objeto ===== */
  const M3 = { CY: 6.8, init() { mkStages(); stages.forEach(s => this.next(s, (performance.now() - t0) / 1000)); },
    next(s, t) { s.nm = pick(SET, s.k++); s.px = narrow ? band * .9 : IS * 1.4; s.t0 = t + Math.max(0, -s.start); s.start = 0; },
    frame(t) { stages.forEach(s => { const e = t - s.t0; if (e < 0) return; if (e > this.CY) { this.next(s, t); return; }
        const o = IMG[s.nm], sc = s.px / Math.max(o.w, o.h), w = o.w * sc, h = o.h * sc, X = colX(s.side), Y = s.y + Math.sin(t * .7 + s.k) * 5, x0 = X - w / 2, y0 = Y - h / 2;
        const out = 1 - clamp((e - 5.6) / 1.1, 0, 1), draw1 = eio(e / 1.5), scan = eio((e - 1.3) / 1.5), up = clamp((e - 5.4) / 1.2, 0, 1);
        // contorno que se dibuja
        cx.save(); cx.globalAlpha = soft * out * (e < 2.8 ? 1 : .55 + .2 * Math.sin(t * 9)); cx.translate(x0, y0); cx.scale(sc, sc);
        cx.lineWidth = (narrow ? 1.4 : 1.8) / sc; cx.strokeStyle = '#D9B86A'; cx.shadowColor = 'rgba(240,205,120,.9)'; cx.shadowBlur = 10; cx.setLineDash([o.len, o.len]); cx.lineDashOffset = o.len * (1 - draw1); cx.stroke(o.path); cx.restore();
        // objeto revelado por el escáner (de arriba abajo), luego se va hacia arriba
        if (scan > 0) { const top = y0 + h * up, bot = y0 + h * scan; if (bot > top) { cx.save(); cx.beginPath(); cx.rect(x0 - 20, top, w + 40, bot - top); cx.clip(); draw(s.nm, 'real', X, Y, s.px, 0, 1, out); cx.restore(); }
          // líneas de holograma sobre lo revelado
          cx.save(); cx.globalAlpha = soft * .12 * out; cx.fillStyle = '#12A58C'; for (let yy = top; yy < bot; yy += 4) cx.fillRect(x0, yy, w, 1); cx.restore();
          if (scan < 1 || up > 0) { const ly = up > 0 ? top : bot; cx.save(); cx.globalAlpha = soft * out; const g = cx.createLinearGradient(x0 - 30, 0, x0 + w + 30, 0); g.addColorStop(0, 'rgba(18,165,140,0)'); g.addColorStop(.5, 'rgba(120,240,210,.95)'); g.addColorStop(1, 'rgba(18,165,140,0)');
            cx.fillStyle = g; cx.shadowColor = 'rgba(18,165,140,.9)'; cx.shadowBlur = 14; cx.fillRect(x0 - 30, ly - 1.5, w + 60, 3); cx.restore(); } }
        // base de luz
        cx.save(); cx.globalAlpha = soft * .5 * out * clamp(e / .8, 0, 1); const rg = cx.createRadialGradient(X, y0 + h + 10, 0, X, y0 + h + 10, w * .6); rg.addColorStop(0, 'rgba(18,165,140,.45)'); rg.addColorStop(1, 'rgba(18,165,140,0)'); cx.fillStyle = rg; cx.beginPath(); cx.ellipse(X, y0 + h + 10, w * .6, 10, 0, 0, TAU); cx.fill(); cx.restore(); }); } };

  /* ===== 4 · Jardín que respira: hojas reales que caen meciéndose y gotas que hacen ondas ===== */
  let leaves = [], drops = [], rings = [];
  const M4 = { init() { leaves = []; drops = []; rings = []; for (const side of [0, 1]) for (let i = 0; i < (narrow ? 3 : 5); i++) leaves.push(this.leaf(side, rnd(-IS, H))); },
    leaf(side, y) { return { side, y, x: colX(side) + rnd(-.35, .35) * band, nm: pick(LEAVES, (Math.random() * 9) | 0), ph: rnd(0, TAU), sz: narrow ? band * rnd(.7, .9) : IS * rnd(.75, 1.15), v: rnd(18, 34) }; },
    frame(t, dt) { if (drops.length < 4 && Math.random() < dt * 1.2) { const side = Math.random() < .5 ? 0 : 1; drops.push({ side, x: colX(side) + rnd(-.3, .3) * band, y: -20, v: 30, stop: rnd(H * .35, H * .92) }); }
      rings = rings.filter(r => t - r.b < 1.8); rings.forEach(r => { const a = t - r.b; for (const k of [0, .3, .6]) { const b = a - k; if (b < 0) continue; cx.save(); cx.globalAlpha = soft * (1 - b / 1.2) * .6; cx.strokeStyle = k === .3 ? '#12A58C' : '#C9A458'; cx.lineWidth = 1.2; cx.beginPath(); cx.ellipse(r.x, r.y, 6 + b * IS * .6, (6 + b * IS * .6) * .3, 0, 0, TAU); cx.stroke(); cx.restore(); } });
      drops = drops.filter(d => { d.v += 300 * dt; d.y += d.v * dt; cx.save(); cx.globalAlpha = soft * .9; const g = cx.createLinearGradient(d.x, d.y - 12, d.x, d.y + 8); g.addColorStop(0, 'rgba(120,220,195,.2)'); g.addColorStop(1, 'rgba(18,140,118,.9)'); cx.fillStyle = g;
        cx.beginPath(); cx.moveTo(d.x, d.y - 12); cx.bezierCurveTo(d.x + 6, d.y - 3, d.x + 6, d.y + 6, d.x, d.y + 6); cx.bezierCurveTo(d.x - 6, d.y + 6, d.x - 6, d.y - 3, d.x, d.y - 12); cx.fill(); cx.restore();
        if (d.y > d.stop) { rings.push({ x: d.x, y: d.y, b: t }); return false; } return true; });
      leaves.forEach((l, i) => { l.y += l.v * dt; if (l.y > H + IS) Object.assign(l, this.leaf(l.side, -IS));
        const fl = Math.sin(t * 1.3 + l.ph), x = l.x + fl * band * (narrow ? .08 : .14), [ux, uy] = push(x, l.y);
        draw(l.nm, 'real', inCol(x, l.side, l.sz * .9) + ux, l.y + uy, l.sz, fl * .6 + (l.side ? -.3 : .3), .35 + .65 * Math.abs(Math.cos(t * .9 + l.ph)), .95); }); } };

  /* ===== 5 · Hélice de lujo: objetos reales girando en espiral 3D con hilos de oro ===== */
  const M5 = { init() {}, frame(t) { const R = narrow ? band * .26 : clamp(band * .28, 26, 90), k = narrow ? .026 : .017, flow = t * 1.1;
      [0, 1].forEach(side => { const X = colX(side), dir = side ? -1 : 1, segs = [];
        for (let y = -40; y < H + 40; y += 6) for (const s of [0, Math.PI]) { const a = y * k - flow * dir + s; segs.push({ x: X + Math.sin(a) * R, y, z: Math.cos(a), s }); }
        segs.sort((a, b) => a.z - b.z); cx.save(); segs.forEach(p => { cx.globalAlpha = soft * (.2 + .6 * (p.z + 1) / 2); cx.fillStyle = p.s ? '#12A58C' : '#C9A458'; cx.beginPath(); cx.arc(p.x, p.y, (narrow ? 1.1 : 1.7) * (.7 + .3 * (p.z + 1) / 2), 0, TAU); cx.fill(); }); cx.restore();
        const gap = IS * (narrow ? 2.6 : 1.7), off = (t * 20) % gap, ch = [];
        for (let y = -gap + off, i = 0; y < H + gap; y += gap, i++) { const a = y * k - flow * dir + (i % 2 ? Math.PI : 0); ch.push({ x: X + Math.sin(a) * R * 1.1, y, z: Math.cos(a), a, nm: pick(SET, Math.floor((y - off) / gap) + 50 + side * 3) }); }
        ch.sort((a, b) => a.z - b.z).forEach(c => { const [ux, uy] = push(c.x, c.y), sc = .62 + .38 * (c.z + 1) / 2; draw(c.nm, 'real', inCol(c.x, side, IS * .95 * sc) + ux, c.y + uy, IS * .95 * sc, Math.sin(c.a) * .25, .7 + .3 * Math.abs(Math.cos(c.a)), .4 + .6 * (c.z + 1) / 2); }); }); } };

  /* ===== 6 · Lluvia de oro: los objetos convertidos en joyas doradas, con destellos ===== */
  let gold = [];
  const M6 = { init() { gold = []; let k = 0; for (const side of [0, 1]) { const n = Math.ceil(H / (IS * (narrow ? 2 : 1.05))) + 2; for (let i = 0; i < n; i++) gold.push({ side, y: i * (H + IS * 2) / n - IS, xo: (i % 2 ? .22 : -.22) * (side ? -1 : 1), ph: rnd(0, TAU), nm: pick(SET, k++ + side * 2), tw: rnd(0, 9) }); } },
    frame(t, dt) { const br = .55 + .45 * Math.sin(t * 1.2) ** 2;
      gold.forEach(o => { o.y += 46 * br * dt; if (o.y > H + IS) { o.y -= H + IS * 2; o.nm = pick(SET, (Math.random() * 99) | 0); }
        const x = colX(o.side) + o.xo * band * (narrow ? .4 : .8) + Math.sin(t + o.y / 120) * 6, [ux, uy] = push(x, o.y), sz = IS * .8, sx = Math.cos(t * 1.4 + o.ph);
        draw(o.nm, 'oro', inCol(x, o.side, sz) + ux, o.y + uy, sz, Math.sin(t * .8 + o.ph) * .4, Math.abs(sx) < .18 ? .18 * Math.sign(sx || 1) : sx, .95);
        const tw = (t + o.tw) % 3.2; if (tw < .5) star(x + ux + Math.cos(o.ph * 3) * sz * .22, o.y + uy + Math.sin(o.ph * 2) * sz * .25, sz * .32 * Math.sin(tw / .5 * Math.PI), 1); }); } };

  const MODES = { 1: M1, 2: M2, 3: M3, 4: M4, 5: M5, 6: M6 };
  function init() { if (!ready) return; inited = true; MODES[mode].init && MODES[mode].init(); }
  function loop(now) { requestAnimationFrame(loop); if (!ready || document.hidden) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    cx.clearRect(0, 0, W, H); if (!inited) init(); MODES[mode].frame(t, dt); }
  window.setFondo = m => { mode = +m; cx.clearRect(0, 0, W, H); init(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-seg],[data-w]'); if (!b) return; SET = (b.dataset.seg || b.dataset.w) === 'inj' ? INY : POD; init(); });
  addEventListener('resize', () => ready && size()); requestAnimationFrame(loop);
})();
