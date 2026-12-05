/* Warnnice — 35s vertical explainer reel (1080×1920).
 * Every frame is a pure function of time: render(t). That keeps the scrubber,
 * frame stepping, real-time recording and offline frame export identical.
 */
(() => {
  'use strict';

  // ───────────────────────── constants ─────────────────────────
  const W = 1080, H = 1920, DUR = 35, FPS = 60;
  const FONT = "'Cairo','Tajawal','IBM Plex Sans Arabic',system-ui,sans-serif";
  const C = {
    navy: '#0B1F3A', navy2: '#13315C', navy3: '#1D4373',
    ice: '#5CC8FF', iceDeep: '#1F7AE0', iceSoft: '#CDEBFF', iceLight: '#EAF6FF',
    red: '#FF3B4E', amber: '#FFB020', green: '#1FC28B',
    text: '#0B1F3A', muted: '#6B7F99', white: '#FFFFFF',
    ground: '#E7F0F9', road: '#D2E0EE', park: '#D9F0EA',
    top: '#FFFFFF', left: '#DAE6F2', right: '#C2D5EA',
  };

  const SCENES = [
    { s: 0, e: 4, id: '0-4s', name: 'خريطة متحركة ونقطة حمرا تومض',
      cap: 'واش لو غرفة التبريد تقدر تنبّهك قبل ما تكبر الخسارة؟' },
    { s: 4, e: 10, id: '4-10s', name: 'Warnnice تبعث جهاز نحو شركة تبريد',
      cap: 'Warnnice تمدّ الأجهزة والبرنامج للشركات اللي تبيع وتكري غرف التبريد والثلاجات الكبيرة.' },
    { s: 10, e: 17, id: '10-17s', name: 'الخريطة تقرّب لغرفة تبريد، والحساس يضوي',
      cap: 'الحساس يراقب واش راه يتبدّل داخل الغرفة... والتطبيق يوريك الصورة كاملة.' },
    { s: 17, e: 24, id: '17-24s', name: 'الزبون يفتح التطبيق؛ تتبع لون اللحمة',
      cap: 'الشركة وزبونها يقدرو يتبعو الحالة. وحتى تغيّرات لون اللحمة تدخل في المراقبة.' },
    { s: 24, e: 30, id: '24-30s', name: 'تنبيه على الهاتف والفريق يتصرف',
      cap: 'كي يبان مؤشر يستحق التفقد، يوصل التنبيه... والفريق يقدر يتصرف بكري.' },
    { s: 30, e: 35, id: '30-35s', name: 'Warnnice ↔ الشركة ↔ الزبون',
      cap: 'اذا حاب اكثر details خلي ice فالكومننت' },
  ];

  // Map landmarks (grid cells; roads run on every 4th row/column)
  const LM = {
    warn: { gx: -6, gy: 6, h: 150, label: 'Warnnice' },
    company: { gx: 5, gy: 2, h: 100, label: 'شركة تبريد' },
    room: { gx: 6, gy: -2, h: 72, label: 'غرفة تبريد' },
    client: { gx: -3, gy: -3, h: 84, label: 'الزبون' },
  };
  const ROUTE1 = [[-5.5, 6.5], [-5.5, 4.5], [4.5, 4.5], [4.5, 2.5], [5.5, 2.5]]; // Warnnice → company
  const ROUTE2 = [[5.5, 2.5], [4.5, 2.5], [4.5, 0.5], [6.5, 0.5], [6.5, -1.5]]; // company → cold room

  // Camera keyframes: grid target (x,y), zoom z, screen-centre y (oy)
  const CAM = [
    { t: 0, x: 3, y: 1, z: 0.6, oy: 860 },
    { t: 3.7, x: 6.5, y: -1.5, z: 1.12, oy: 820 },
    { t: 5.2, x: 0, y: 4.5, z: 0.84, oy: 780 },
    { t: 9.4, x: 0.8, y: 4, z: 0.86, oy: 780 },
    { t: 12.3, x: 6.5, y: -1.5, z: 3.4, oy: 820 },
    { t: 29.6, x: 6.5, y: -1.5, z: 3.4, oy: 820 },
    { t: 31.4, x: -1.5, y: 3, z: 0.8, oy: 560 },
    { t: 35, x: -1.5, y: 3, z: 0.76, oy: 560 },
  ];

  // ───────────────────────── helpers ─────────────────────────
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const P = (t, a, b) => clamp((t - a) / (b - a));
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const eo = (x) => 1 - Math.pow(1 - x, 3);
  const eob = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const mod = (a, n) => ((a % n) + n) % n;
  const hash = (x, y, s = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
  const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
  const mixHex = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
  const rgba = (h, a) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };

  const canvas = document.getElementById('reel');
  const ctx = canvas.getContext('2d');

  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const poly = (pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };

  function text(str, x, y, o = {}) {
    ctx.save();
    ctx.font = `${o.weight || 700} ${o.size || 40}px ${o.font || FONT}`;
    ctx.fillStyle = o.color || C.text;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    ctx.direction = o.dir || (/[؀-ۿ]/.test(str) ? 'rtl' : 'ltr');
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = o.blur || 20; }
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function measure(str, size, weight = 700) {
    ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; const w = ctx.measureText(str).width; ctx.restore(); return w;
  }
  function wrap(str, maxW, size, weight) {
    const words = str.split(' '); const lines = []; let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (measure(test, size, weight) > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function glow(x, y, r, color, a = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, 0.55 * a)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function pill(str, x, y, o = {}) {
    const size = o.size || 30, padX = o.padX || 24, h = size * 1.75;
    const dot = o.dot ? size * 0.9 : 0;
    const w = measure(str, size, o.weight || 800) + padX * 2 + dot;
    const s = o.scale == null ? 1 : o.scale;
    ctx.save();
    ctx.globalAlpha *= o.alpha == null ? 1 : o.alpha;
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(11,31,58,0.25)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = o.bg || C.navy; ctx.fill();
    ctx.shadowColor = 'transparent';
    if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = 3; ctx.stroke(); }
    if (o.dot) { ctx.fillStyle = o.dot; ctx.beginPath(); ctx.arc(w / 2 - padX - size * 0.3, 0, size * 0.28, 0, Math.PI * 2); ctx.fill(); }
    text(str, -dot / 2, 2, { size, weight: o.weight || 800, color: o.fg || '#fff' });
    if (o.tail) { ctx.fillStyle = o.bg || C.navy; poly([[-12, h / 2 - 1], [12, h / 2 - 1], [0, h / 2 + 14]]); ctx.fill(); }
    ctx.restore();
    return w * s;
  }

  // polyline utilities
  function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  function pointAt(pts, f) {
    const total = polyLen(pts); let d = clamp(f) * total;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l) return [lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)];
      d -= l;
    }
    return pts[pts.length - 1];
  }
  function subPath(pts, f) {
    const total = polyLen(pts); let d = clamp(f) * total; const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d >= l) { out.push(b); d -= l; } else { out.push([lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]); break; }
    }
    return out;
  }

  // ───────────────────────── ice logo ─────────────────────────
  // Uses assets/ice-logo.png (extracted from video_2.mp4) when present; vector fallback otherwise.
  const logo = { img: null };
  const logoLoaded = new Promise((done) => {
    const img = new Image();
    img.onload = () => { logo.img = img; requestRender(); done(); };
    img.onerror = () => done();
    img.src = 'assets/ice-logo.png';
  });

  function drawIceLogo(cx, cy, size, o = {}) {
    ctx.save();
    ctx.translate(cx, cy);
    if (o.rot) ctx.rotate(o.rot);
    ctx.globalAlpha *= o.alpha == null ? 1 : o.alpha;
    if (logo.img) {
      // exact emblem from "ice cube logo 3d.mp4" (1.8s frame) as a rounded tile
      if (o.glow !== false) glow(0, 0, size * 0.95, C.ice, 0.55);
      ctx.save();
      ctx.shadowColor = 'rgba(11,31,58,0.35)'; ctx.shadowBlur = size * 0.12; ctx.shadowOffsetY = size * 0.04;
      rr(-size / 2, -size / 2, size, size, size * 0.22); ctx.fillStyle = '#26375F'; ctx.fill();
      ctx.restore();
      rr(-size / 2, -size / 2, size, size, size * 0.22); ctx.clip();
      ctx.drawImage(logo.img, -size / 2, -size / 2, size, size);
      ctx.restore();
      return;
    }
    const s = size / 2;
    const c30 = Math.cos(Math.PI / 6);
    const T = [0, -s], TR = [s * c30, -s / 2], BR = [s * c30, s / 2], B = [0, s], BL = [-s * c30, s / 2], TL = [-s * c30, -s / 2], O = [0, 0];
    const mid = (a, b, k = 0.5) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    // faceted crystal: each face split into 2 triangles with different shades
    const facets = [
      [[T, TR, O], '#E9F8FF'], [[T, O, TL], '#C8EDFF'],
      [[TL, O, BL], '#6FD0FF'], [[O, B, BL], '#3FB0F5'],
      [[O, TR, BR], '#1F7AE0'], [[O, BR, B], '#175FBD'],
    ];
    if (o.glow !== false) glow(0, 0, size * 0.9, C.ice, 0.7);
    ctx.shadowColor = 'rgba(31,122,224,0.45)'; ctx.shadowBlur = size * 0.12; ctx.shadowOffsetY = size * 0.05;
    poly([T, TR, BR, B, BL, TL]); ctx.fillStyle = '#1F7AE0'; ctx.fill();
    ctx.shadowColor = 'transparent';
    for (const [pts, col] of facets) { poly(pts); ctx.fillStyle = col; ctx.fill(); }
    // inner bevel cube (geometric emblem look)
    const k = 0.42;
    const iT = mid(O, T, k + 0.12), iTR = mid(O, TR, k), iBR = mid(O, BR, k), iB = mid(O, B, k), iBL = mid(O, BL, k), iTL = mid(O, TL, k);
    poly([iT, iTR, O, iTL]); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    poly([iTL, O, iB, iBL]); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    poly([O, iTR, iBR, iB]); ctx.fillStyle = 'rgba(11,31,58,0.12)'; ctx.fill();
    // edges
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, size * 0.018);
    poly([T, TR, BR, B, BL, TL]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...TL); ctx.lineTo(...O); ctx.lineTo(...TR); ctx.moveTo(...O); ctx.lineTo(...B); ctx.stroke();
    // shine sweep
    if (o.shine != null && o.shine > 0 && o.shine < 1) {
      ctx.save(); poly([T, TR, BR, B, BL, TL]); ctx.clip();
      const x = lerp(-size, size, o.shine);
      const g = ctx.createLinearGradient(x - size * 0.25, -size, x + size * 0.25, size);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.rotate(-0.5); ctx.fillRect(x - size * 0.2, -size * 1.5, size * 0.4, size * 3);
      ctx.restore();
    }
    // sparkle
    const sp = o.sparkle == null ? 0.8 : o.sparkle;
    if (sp > 0) {
      ctx.fillStyle = `rgba(255,255,255,${sp})`;
      const sx = TR[0] * 0.55, sy = -s * 0.62, r = size * 0.07;
      ctx.beginPath(); ctx.moveTo(sx, sy - r); ctx.quadraticCurveTo(sx, sy, sx + r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + r);
      ctx.quadraticCurveTo(sx, sy, sx - r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - r); ctx.fill();
    }
    ctx.restore();
  }

  // ───────────────────────── isometric map ─────────────────────────
  const HW = 60, HH = 30; // half tile width/height at zoom 1

  function camAt(t) {
    if (t <= CAM[0].t) return { ...CAM[0] };
    for (let i = 1; i < CAM.length; i++) {
      const a = CAM[i - 1], b = CAM[i];
      if (t <= b.t) {
        const k = eio(P(t, a.t, b.t));
        return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: a.z * Math.pow(b.z / a.z, k), oy: lerp(a.oy, b.oy, k) };
      }
    }
    return { ...CAM[CAM.length - 1] };
  }

  function makeProj(cam) {
    const cix = (cam.x - cam.y) * HW, ciy = (cam.x + cam.y) * HH;
    const z = cam.z;
    return (gx, gy, h = 0) => [W / 2 + ((gx - gy) * HW - cix) * z, cam.oy + ((gx + gy) * HH - h - ciy) * z];
  }

  function landmarkAt(gx, gy) {
    for (const k in LM) if (LM[k].gx === gx && LM[k].gy === gy) return k;
    return null;
  }

  function drawBox(pr, gx, gy, inset, h, col, z) {
    const a = gx + inset, b = gy + inset, c = gx + 1 - inset, d = gy + 1 - inset;
    const T0 = pr(a, b), R0 = pr(c, b), B0 = pr(c, d), L0 = pr(a, d);
    const T1 = pr(a, b, h), R1 = pr(c, b, h), B1 = pr(c, d, h), L1 = pr(a, d, h);
    // shadow
    ctx.fillStyle = 'rgba(11,31,58,0.06)';
    const sh = pr(c + 0.25, d + 0.05); poly([R0, [sh[0], sh[1]], B0]); ctx.fill();
    poly([L0, B0, B1, L1]); ctx.fillStyle = col.left; ctx.fill();
    poly([B0, R0, R1, B1]); ctx.fillStyle = col.right; ctx.fill();
    poly([T1, R1, B1, L1]); ctx.fillStyle = col.top; ctx.fill();
    ctx.strokeStyle = 'rgba(11,31,58,0.07)'; ctx.lineWidth = Math.max(1, z); ctx.stroke();
    return { T1, R1, B1, L1, T0, R0, B0, L0 };
  }

  function drawMap(t, cam, opts = {}) {
    const pr = makeProj(cam), z = cam.z;
    // backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F5F9FD'); bg.addColorStop(1, '#DDEAF7');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const R = 14;
    for (let sum = -2 * R; sum <= 2 * R; sum++) {
      for (let gx = -R; gx <= R; gx++) {
        const gy = sum - gx;
        if (gy < -R || gy > R) continue;
        const c = pr(gx + 0.5, gy + 0.5);
        if (c[0] < -200 * z - 80 || c[0] > W + 200 * z + 80 || c[1] < -260 * z - 120 || c[1] > H + 120 * z) continue;
        const edge = Math.max(Math.abs(gx), Math.abs(gy));
        const fade = clamp((R + 0.5 - edge) / 2.2);
        ctx.save(); ctx.globalAlpha *= fade;
        drawCell(t, pr, gx, gy, z);
        ctx.restore();
      }
    }
    if (opts.overlay) opts.overlay(pr, z);
  }

  function drawCell(t, pr, gx, gy, z) {
    const road = mod(gx, 4) === 0 || mod(gy, 4) === 0;
    const tile = [pr(gx, gy), pr(gx + 1, gy), pr(gx + 1, gy + 1), pr(gx, gy + 1)];
    poly(tile); ctx.fillStyle = road ? C.road : C.ground; ctx.fill();
    if (road) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, 2.2 * z); ctx.setLineDash([8 * z, 10 * z]);
      ctx.beginPath();
      if (mod(gx, 4) === 0 && mod(gy, 4) !== 0) { const a = pr(gx + 0.5, gy), b = pr(gx + 0.5, gy + 1); ctx.moveTo(...a); ctx.lineTo(...b); }
      if (mod(gy, 4) === 0 && mod(gx, 4) !== 0) { const a = pr(gx, gy + 0.5), b = pr(gx + 1, gy + 0.5); ctx.moveTo(...a); ctx.lineTo(...b); }
      ctx.stroke(); ctx.setLineDash([]);
      return;
    }
    const lm = landmarkAt(gx, gy);
    if (lm) return drawLandmark(t, pr, lm, z);

    const h0 = hash(gx, gy);
    if (h0 < 0.16) { // park
      poly([pr(gx + 0.08, gy + 0.08), pr(gx + 0.92, gy + 0.08), pr(gx + 0.92, gy + 0.92), pr(gx + 0.08, gy + 0.92)]);
      ctx.fillStyle = C.park; ctx.fill();
      for (let i = 0; i < 3; i++) {
        const p = pr(gx + 0.25 + hash(gx, gy, i) * 0.5, gy + 0.25 + hash(gy, gx, i) * 0.5, 14);
        ctx.fillStyle = i % 2 ? '#A8DCCB' : '#BFE6D8';
        ctx.beginPath(); ctx.ellipse(p[0], p[1], 13 * z, 11 * z, 0, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (h0 < 0.26) return; // plaza
    // keep space around landmarks readable
    let hmax = 999;
    for (const k in LM) { const L = LM[k]; const dx = gx - L.gx, dy = gy - L.gy; if (dx >= 0 && dy >= 0 && dx + dy <= 3 && dx + dy > 0) hmax = 26; }
    const h = Math.min(hmax, 20 + hash(gx, gy, 2) * 72);
    const tint = hash(gx, gy, 3) < 0.18;
    const col = tint ? { top: '#E6F5FF', left: '#D3E7F7', right: '#B9D4EC' } : { top: C.top, left: C.left, right: C.right };
    const f = drawBox(pr, gx, gy, 0.14, h, col, z);
    // window strips
    if (h > 50 && z > 0.5) {
      ctx.strokeStyle = 'rgba(31,122,224,0.12)'; ctx.lineWidth = Math.max(1, 3 * z);
      for (let k = 18; k < h - 8; k += 18) {
        const a = pr(gx + 1 - 0.14, gy + 0.3, k), b = pr(gx + 1 - 0.14, gy + 0.75, k);
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      }
    }
    void f;
  }

  function drawLandmark(t, pr, key, z) {
    const L = LM[key]; const { gx, gy, h } = L;
    if (key === 'warn') {
      const f = drawBox(pr, gx, gy, 0.08, h, { top: '#2D6FB8', left: C.navy2, right: C.navy }, z);
      // glowing roof panel
      poly([pr(gx + 0.25, gy + 0.25, h), pr(gx + 0.75, gy + 0.25, h), pr(gx + 0.75, gy + 0.75, h), pr(gx + 0.25, gy + 0.75, h)]);
      ctx.fillStyle = C.ice; ctx.fill();
      // windows
      ctx.fillStyle = 'rgba(92,200,255,0.55)';
      for (let k = 22; k < h - 10; k += 22) {
        for (let j = 0; j < 3; j++) {
          const u = 0.2 + j * 0.22;
          const a = pr(gx + 0.92, gy + u, k), b = pr(gx + 0.92, gy + u + 0.14, k), c = pr(gx + 0.92, gy + u + 0.14, k + 9), d = pr(gx + 0.92, gy + u, k + 9);
          poly([a, b, c, d]); ctx.fill();
        }
      }
      // antenna + signal
      const top = pr(gx + 0.5, gy + 0.5, h), tip = pr(gx + 0.5, gy + 0.5, h + 46);
      ctx.strokeStyle = C.navy; ctx.lineWidth = 4 * z; ctx.beginPath(); ctx.moveTo(...top); ctx.lineTo(...tip); ctx.stroke();
      ctx.fillStyle = C.ice; ctx.beginPath(); ctx.arc(tip[0], tip[1], 7 * z, 0, Math.PI * 2); ctx.fill();
      if (t > 4.2) for (let i = 0; i < 3; i++) {
        const ph = ((t * 0.9 + i / 3) % 1);
        ctx.strokeStyle = rgba(C.ice, 1 - ph); ctx.lineWidth = 4 * z;
        ctx.beginPath(); ctx.arc(tip[0], tip[1], (12 + ph * 60) * z, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
      }
      void f;
    } else if (key === 'company') {
      drawBox(pr, gx, gy, 0.05, h, { top: '#F4FAFF', left: '#DCEAF7', right: '#C5DAEE' }, z);
      // blue band
      ctx.fillStyle = C.iceDeep;
      poly([pr(gx + 0.05, gy + 0.95, h - 34), pr(gx + 0.95, gy + 0.95, h - 34), pr(gx + 0.95, gy + 0.95, h - 20), pr(gx + 0.05, gy + 0.95, h - 20)]); ctx.fill();
      ctx.fillStyle = '#1966C2';
      poly([pr(gx + 0.95, gy + 0.95, h - 34), pr(gx + 0.95, gy + 0.05, h - 34), pr(gx + 0.95, gy + 0.05, h - 20), pr(gx + 0.95, gy + 0.95, h - 20)]); ctx.fill();
      // roof units (fridges)
      for (let i = 0; i < 2; i++) drawBox(pr, gx + 0.15 + i * 0.38, gy + 0.2, 0.05, h + 22, { top: '#FFFFFF', left: '#E1EEF9', right: '#CFE2F4' }, z);
      // garage doors
      ctx.fillStyle = 'rgba(11,31,58,0.18)';
      for (let i = 0; i < 2; i++) {
        const u = 0.18 + i * 0.4;
        poly([pr(gx + u, gy + 0.95, 0), pr(gx + u + 0.28, gy + 0.95, 0), pr(gx + u + 0.28, gy + 0.95, 34), pr(gx + u, gy + 0.95, 34)]); ctx.fill();
      }
    } else if (key === 'room') {
      drawBox(pr, gx, gy, 0.06, h, { top: '#D6F0FF', left: '#F2F9FF', right: '#D2E6F6' }, z);
      // door
      ctx.fillStyle = C.navy2;
      poly([pr(gx + 0.38, gy + 0.94, 0), pr(gx + 0.62, gy + 0.94, 0), pr(gx + 0.62, gy + 0.94, 46), pr(gx + 0.38, gy + 0.94, 46)]); ctx.fill();
      // snowflake on roof
      const c = pr(gx + 0.5, gy + 0.5, h);
      ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, 0.5);
      ctx.strokeStyle = C.iceDeep; ctx.lineWidth = 5 * z; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-22 * z, 0); ctx.lineTo(22 * z, 0); ctx.stroke(); }
      ctx.restore();
      // sensor on roof edge lights up (scene 3 zoom)
      const on = P(t, 11.0, 11.6);
      if (on > 0) { const s = pr(gx + 0.94, gy + 0.3, h - 18); glow(s[0], s[1], 40 * z, C.ice, on); ctx.fillStyle = C.ice; ctx.beginPath(); ctx.arc(s[0], s[1], 5 * z, 0, Math.PI * 2); ctx.fill(); }
    } else if (key === 'client') {
      drawBox(pr, gx, gy, 0.1, h, { top: '#FFFFFF', left: '#E3EDF7', right: '#CCDCEC' }, z);
      // striped awning on front
      for (let i = 0; i < 6; i++) {
        const u = 0.1 + i * 0.133;
        ctx.fillStyle = i % 2 ? '#FFFFFF' : C.ice;
        poly([pr(gx + u, gy + 0.9, 44), pr(gx + u + 0.133, gy + 0.9, 44), pr(gx + u + 0.133, gy + 1.08, 30), pr(gx + u, gy + 1.08, 30)]); ctx.fill();
      }
      ctx.fillStyle = 'rgba(11,31,58,0.2)';
      poly([pr(gx + 0.3, gy + 0.9, 0), pr(gx + 0.7, gy + 0.9, 0), pr(gx + 0.7, gy + 0.9, 28), pr(gx + 0.3, gy + 0.9, 28)]); ctx.fill();
    }
  }

  function lmScreen(pr, key, extra = 26) {
    const L = LM[key]; return pr(L.gx + 0.5, L.gy + 0.5, L.h + extra);
  }

  function alertPin(x, y, t, scale, a) {
    ctx.save(); ctx.globalAlpha *= a;
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.8 + i / 3) % 1;
      ctx.strokeStyle = rgba(C.red, (1 - ph) * 0.8); ctx.lineWidth = 6 * scale;
      ctx.beginPath(); ctx.ellipse(x, y + 8 * scale, (20 + ph * 140) * scale, (10 + ph * 70) * scale, 0, 0, Math.PI * 2); ctx.stroke();
    }
    glow(x, y - 60 * scale, 140 * scale, C.red, 0.6 + 0.4 * Math.sin(t * 9));
    const bob = Math.sin(t * 5) * 6 * scale;
    ctx.translate(x, y - 10 * scale + bob); ctx.scale(scale, scale);
    ctx.shadowColor = 'rgba(255,59,78,0.6)'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -30, -42, -52, -42, -84); ctx.arc(0, -84, 42, Math.PI, 0); ctx.bezierCurveTo(42, -52, 18, -30, 0, 0);
    ctx.fillStyle = C.red; ctx.fill(); ctx.shadowColor = 'transparent';
    const blink = 0.55 + 0.45 * Math.abs(Math.sin(t * 6));
    ctx.fillStyle = `rgba(255,255,255,${blink})`; ctx.beginPath(); ctx.arc(0, -84, 17, 0, Math.PI * 2); ctx.fill();
    text('!', 0, -82, { size: 26, weight: 900, color: C.red, dir: 'ltr' });
    ctx.restore();
  }

  function device(x, y, s, t, a = 1) {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.scale(s, s);
    glow(0, 0, 70, C.ice, 0.9);
    ctx.shadowColor = 'rgba(11,31,58,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    rr(-34, -24, 68, 48, 14); ctx.fillStyle = C.navy; ctx.fill(); ctx.shadowColor = 'transparent';
    rr(-24, -14, 30, 28, 6); ctx.fillStyle = '#16365F'; ctx.fill();
    ctx.fillStyle = (Math.floor(t * 6) % 2) ? C.ice : '#9BE0FF'; ctx.beginPath(); ctx.arc(18, -6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(18, 10, 4, 0, Math.PI * 2); ctx.fill();
    text('°C', -9, 1, { size: 14, weight: 800, color: C.ice, dir: 'ltr' });
    ctx.restore();
  }

  function drawRoute(pr, pts, f, z, color = C.iceDeep) {
    if (f <= 0) return;
    const sp = subPath(pts, f).map((p) => pr(p[0], p[1], 4));
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(C.ice, 0.35); ctx.lineWidth = 22 * z;
    ctx.beginPath(); sp.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 6 * z; ctx.setLineDash([14 * z, 12 * z]);
    ctx.beginPath(); sp.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke();
    ctx.restore();
  }

  // ───────────────────────── scene: map (0-12s, 30-35s) ─────────────────────────
  function sceneMap(t) {
    const cam = camAt(t);
    drawMap(t, cam, {
      overlay: (pr, z) => {
        const sz = Math.sqrt(z);
        // S1: red alert pin over cold-storage zone
        const pinA = P(t, 0.3, 0.8) * (1 - P(t, 4.4, 5.0));
        if (pinA > 0) { const p = lmScreen(pr, 'room', 10); alertPin(p[0], p[1], t, sz * 1.05, pinA); }
        if (t < 3.6 && t > 0.9) {
          const p = lmScreen(pr, 'room', 10);
          pill('غرفة تبريد · خسارة محتملة', p[0], p[1] - 200 * sz, { size: 26, bg: C.red, alpha: P(t, 0.9, 1.4) * (1 - P(t, 3.2, 3.6)), scale: eob(P(t, 0.9, 1.4)), tail: true });
        }
        // S2: route Warnnice → company, device travels
        if (t >= 4.4 && t < 12) {
          const routeA = 1 - P(t, 10.6, 11.4);
          ctx.save(); ctx.globalAlpha *= routeA;
          drawRoute(pr, ROUTE1, eio(P(t, 5.0, 6.2)), z);
          ctx.restore();
          const mv = P(t, 5.9, 9.0);
          if (t >= 5.6 && t < 9.4) {
            const k = eio(mv);
            for (let i = 6; i >= 1; i--) { // trail
              const q = pointAt(ROUTE1, clamp(k - i * 0.012)); const s = pr(q[0], q[1], 26);
              ctx.fillStyle = rgba(C.ice, 0.5 * (1 - i / 7)); ctx.beginPath(); ctx.arc(s[0], s[1], (12 - i) * z, 0, Math.PI * 2); ctx.fill();
            }
            const q = pointAt(ROUTE1, k); const s = pr(q[0], q[1], 30);
            device(s[0], s[1], 0.85 * sz, t, P(t, 5.6, 5.9) * (1 - P(t, 9.1, 9.4)));
          }
          // arrival burst
          const ar = P(t, 9.0, 9.9);
          if (ar > 0 && ar < 1) {
            const c = lmScreen(pr, 'company', 0);
            ctx.strokeStyle = rgba(C.ice, 1 - ar); ctx.lineWidth = 8 * z;
            ctx.beginPath(); ctx.ellipse(c[0], c[1] + 60 * z, 40 + ar * 200 * z, 20 + ar * 100 * z, 0, 0, Math.PI * 2); ctx.stroke();
          }
          // hop to cold room
          if (t >= 9.8 && t < 11.8) {
            ctx.save(); ctx.globalAlpha *= 1 - P(t, 11.3, 11.8);
            drawRoute(pr, ROUTE2, eio(P(t, 9.8, 10.8)), z, C.ice);
            const q = pointAt(ROUTE2, eio(P(t, 10.0, 11.0))); const s = pr(q[0], q[1], 30);
            device(s[0], s[1], 0.7 * sz, t, P(t, 9.9, 10.1) * (1 - P(t, 11.0, 11.3)));
            ctx.restore();
          }
        }
        // labels
        const lab = (key, a, o = {}) => {
          if (a <= 0) return;
          const p = lmScreen(pr, key, o.extra || 40);
          pill(o.text || LM[key].label, p[0], p[1] - 40 * sz, { size: o.size || 30, bg: o.bg || C.navy, fg: o.fg, dot: o.dot, alpha: a, scale: eob(clamp(a)), tail: true });
        };
        const warnA = P(t, 4.4, 4.9) * (1 - P(t, 10.4, 11)) + P(t, 30.6, 31.1);
        lab('warn', clamp(warnA), { extra: 70, bg: C.iceDeep, dot: C.ice, text: 'Warnnice' });
        const compA = P(t, 5.2, 5.7) * (1 - P(t, 10.4, 11)) + P(t, 30.9, 31.4);
        lab('company', clamp(compA), { extra: 40, text: t > 20 ? 'شركة التبريد' : 'شركة تبريد · بيع وكراء' });
        lab('room', P(t, 10.4, 10.9) * (1 - P(t, 11.6, 12)), { extra: 30, bg: C.iceDeep, text: 'غرفة تبريد' });
        lab('client', P(t, 31.2, 31.7), { extra: 30, text: 'الزبون' });
        // device delivered check
        const chk = P(t, 9.1, 9.5) * (1 - P(t, 9.9, 10.3));
        if (chk > 0) { const p = lmScreen(pr, 'company', 40); pill('✓ الجهاز وصل', p[0] + 150 * sz, p[1] + 30 * sz, { size: 24, bg: C.green, alpha: chk, scale: eob(chk) }); }

        // S6 connections
        if (t >= 30.2) drawConnections(t, pr, z);
      },
    });
  }

  function drawConnections(t, pr, z) {
    const W1 = lmScreen(pr, 'warn', 40), C1 = lmScreen(pr, 'company', 40), K1 = lmScreen(pr, 'client', 40);
    const links = [
      [W1, C1, 30.5, 31.3, 'أجهزة + برنامج'],
      [C1, K1, 30.9, 31.7, 'غرف تبريد + مراقبة'],
      [K1, W1, 31.3, 32.1, 'تطبيق + تنبيهات'],
    ];
    for (const [A, B, s, e, label] of links) {
      const f = eio(P(t, s, e)); if (f <= 0) continue;
      const mx = (A[0] + B[0]) / 2, my = Math.min(A[1], B[1]) - 120 * z;
      const qp = (u) => [(1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * mx + u * u * B[0], (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * my + u * u * B[1]];
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(C.ice, 0.35); ctx.lineWidth = 18 * z;
      ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = (i / 40) * f; const p = qp(u); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.stroke();
      ctx.strokeStyle = C.iceDeep; ctx.lineWidth = 6 * z;
      ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = (i / 40) * f; const p = qp(u); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.stroke();
      // flowing packets
      if (f >= 1) for (let i = 0; i < 3; i++) {
        const u = ((t - e) * 0.45 + i / 3) % 1; const p = qp(u);
        glow(p[0], p[1], 26 * z, C.ice, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], 6 * z, 0, Math.PI * 2); ctx.fill();
      }
      const la = P(t, e - 0.2, e + 0.3);
      if (la > 0) { const m = qp(0.5); pill(label, m[0], m[1] - 6, { size: 22, bg: '#fff', fg: C.navy, alpha: la, scale: eob(la), stroke: C.iceSoft }); }
      ctx.restore();
    }
    // node pulses
    for (const p of [W1, C1, K1]) {
      const ph = (t * 0.8) % 1;
      ctx.strokeStyle = rgba(C.ice, 1 - ph); ctx.lineWidth = 5 * z;
      ctx.beginPath(); ctx.ellipse(p[0], p[1] + 20, (30 + ph * 90) * z, (15 + ph * 45) * z, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // ───────────────────────── close-up backdrop ─────────────────────────
  function backdrop(a, tint = 0) {
    ctx.save(); ctx.globalAlpha *= a;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mixHex('#F3F8FD', '#E9F2FB', tint)); g.addColorStop(1, mixHex('#D7E8F7', '#CFE1F3', tint));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // subtle iso grid
    ctx.strokeStyle = 'rgba(31,122,224,0.06)'; ctx.lineWidth = 2;
    for (let i = -20; i < 40; i++) {
      ctx.beginPath(); ctx.moveTo(i * 120 - 1000, 0); ctx.lineTo(i * 120 - 1000 + H * 2, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i * 120 + 1000, 0); ctx.lineTo(i * 120 + 1000 - H * 2, H); ctx.stroke();
    }
    ctx.restore();
  }

  // ───────────────────────── scene 3: cold room close-up ─────────────────────────
  const ROOM = { ox: 540, oy: 500, s: 270 };
  const ip = (x, y, z) => [ROOM.ox + (x - y) * ROOM.s * 0.866, ROOM.oy + (x + y) * ROOM.s * 0.5 - z * ROOM.s];

  function isoBox(x, y, z0, w, d, h, col) {
    const A = ip(x, y, z0), B = ip(x + w, y, z0), Cc = ip(x + w, y + d, z0), D = ip(x, y + d, z0);
    const A1 = ip(x, y, z0 + h), B1 = ip(x + w, y, z0 + h), C1 = ip(x + w, y + d, z0 + h), D1 = ip(x, y + d, z0 + h);
    poly([D, Cc, C1, D1]); ctx.fillStyle = col.left; ctx.fill();
    poly([Cc, B, B1, C1]); ctx.fillStyle = col.right; ctx.fill();
    poly([A1, B1, C1, D1]); ctx.fillStyle = col.top; ctx.fill();
    void A;
  }

  function sceneRoom(t, a) {
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha *= a;
    const intro = eo(P(t, 11.6, 12.8));
    ctx.translate(540, 700); ctx.scale(lerp(0.75, 1, intro), lerp(0.75, 1, intro)); ctx.translate(-540, -700);
    const L = 1.55, Hh = 1.05;
    // floor
    poly([ip(0, 0, 0), ip(L, 0, 0), ip(L, L, 0), ip(0, L, 0)]);
    const fg = ctx.createLinearGradient(0, ROOM.oy, 0, ROOM.oy + L * ROOM.s);
    fg.addColorStop(0, '#DCEBF8'); fg.addColorStop(1, '#C3D9EE'); ctx.fillStyle = fg; ctx.fill();
    // floor tiles
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const u = (i / 6) * L;
      ctx.beginPath(); ctx.moveTo(...ip(u, 0, 0)); ctx.lineTo(...ip(u, L, 0)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(...ip(0, u, 0)); ctx.lineTo(...ip(L, u, 0)); ctx.stroke();
    }
    // back walls (x=0 plane = left wall, y=0 plane = right wall)
    poly([ip(0, 0, 0), ip(0, L, 0), ip(0, L, Hh), ip(0, 0, Hh)]); ctx.fillStyle = '#F4F9FE'; ctx.fill();
    poly([ip(0, 0, 0), ip(L, 0, 0), ip(L, 0, Hh), ip(0, 0, Hh)]); ctx.fillStyle = '#E3EEF8'; ctx.fill();
    // wall panels seams
    ctx.strokeStyle = 'rgba(31,122,224,0.10)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const u = (i / 5) * L;
      ctx.beginPath(); ctx.moveTo(...ip(0, u, 0)); ctx.lineTo(...ip(0, u, Hh)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(...ip(u, 0, 0)); ctx.lineTo(...ip(u, 0, Hh)); ctx.stroke();
    }
    // wall top edges
    ctx.strokeStyle = C.navy2; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(...ip(0, L, Hh)); ctx.lineTo(...ip(0, 0, Hh)); ctx.lineTo(...ip(L, 0, Hh)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...ip(0, L, 0)); ctx.lineTo(...ip(0, L, Hh)); ctx.moveTo(...ip(L, 0, 0)); ctx.lineTo(...ip(L, 0, Hh)); ctx.stroke();

    // evaporator unit on right wall
    isoBox(0.45, 0.0, 0.78, 0.6, 0.12, 0.2, { top: '#FFFFFF', left: '#DCE9F5', right: '#C7DAEC' });
    for (let i = 0; i < 2; i++) {
      const c = ip(0.6 + i * 0.3, 0.12, 0.88);
      ctx.fillStyle = C.navy2; ctx.beginPath(); ctx.ellipse(c[0], c[1], 30, 34, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(t * 12); ctx.fillStyle = C.ice;
      for (let k = 0; k < 3; k++) { ctx.rotate((Math.PI * 2) / 3); ctx.beginPath(); ctx.ellipse(12, 0, 13, 5, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    // cold air waves
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.5 + i / 4) % 1;
      const c = ip(0.75, 0.2 + ph * 0.7, 0.75 - ph * 0.3);
      ctx.strokeStyle = rgba(C.ice, 0.45 * (1 - ph)); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(c[0], c[1], 70, 18, 0.5, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    }

    // shelves with crates & hanging meat
    const crate = { top: '#FFFFFF', left: '#D3E3F2', right: '#B9CFE6' };
    for (let r = 0; r < 2; r++) {
      isoBox(0.06, 0.45 + r * 0.42, 0, 0.32, 0.36, 0.5, { top: '#E8F1FA', left: '#C9DBEC', right: '#B3C9E0' });
      for (let k = 0; k < 2; k++) isoBox(0.08, 0.48 + r * 0.42, 0.5 + k * 0.001, 0.28, 0.3, 0.001, crate);
    }
    // meat racks (hanging) along right wall
    for (let i = 0; i < 3; i++) {
      const hook = ip(0.55 + i * 0.28, 0.42, 0.75), c = ip(0.55 + i * 0.28, 0.42, 0.45);
      ctx.strokeStyle = '#8AA2BD'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...hook); ctx.lineTo(c[0], c[1] - 40); ctx.stroke();
      ctx.fillStyle = '#C8323F'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 30, 58, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F3D7D4'; ctx.beginPath(); ctx.ellipse(c[0] - 10, c[1] - 12, 8, 26, 0.2, 0, Math.PI * 2); ctx.fill();
    }
    // floor pallets
    isoBox(0.9, 0.95, 0, 0.45, 0.42, 0.28, crate);
    isoBox(0.9, 0.95, 0.28, 0.45, 0.42, 0.22, { top: '#F4F9FF', left: '#DDE9F5', right: '#C8DAEB' });

    // frost particles
    for (let i = 0; i < 28; i++) {
      const px = 120 + hash(i, 1) * 840, ph = (t * (0.08 + hash(i, 2) * 0.1) + hash(i, 3)) % 1;
      const py = 260 + ph * 820;
      ctx.fillStyle = `rgba(255,255,255,${0.8 * Math.sin(ph * Math.PI)})`;
      ctx.beginPath(); ctx.arc(px + Math.sin(t + i) * 12, py, 3 + hash(i, 4) * 4, 0, Math.PI * 2); ctx.fill();
    }

    // SENSOR on left wall
    const S = ip(0, 0.3, 0.62);
    const on = P(t, 12.6, 13.0);
    ctx.save();
    ctx.translate(S[0], S[1]); ctx.transform(1, 0.577, 0, 1, 0, 0);
    if (on > 0) glow(0, 0, 160, C.ice, on);
    ctx.shadowColor = 'rgba(11,31,58,0.3)'; ctx.shadowBlur = 20;
    rr(-44, -36, 88, 72, 16); ctx.fillStyle = C.navy; ctx.fill(); ctx.shadowColor = 'transparent';
    rr(-34, -26, 46, 52, 8); ctx.fillStyle = mix('#16365F', '#1F7AE0', on); ctx.fill();
    text(on > 0.5 ? '-18°' : '--', -11, 0, { size: 20, weight: 800, color: '#fff', dir: 'ltr' });
    ctx.fillStyle = on > 0 ? C.ice : '#3A5A80'; ctx.beginPath(); ctx.arc(26, -14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = on > 0 ? C.green : '#3A5A80'; ctx.beginPath(); ctx.arc(26, 8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // telemetry rings
    if (t > 12.8) for (let i = 0; i < 3; i++) {
      const ph = ((t - 12.8) * 0.75 + i / 3) % 1;
      ctx.strokeStyle = rgba(C.ice, (1 - ph) * 0.9); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(S[0], S[1], 50 + ph * 260, 40 + ph * 200, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // telemetry chips (screen space, not scaled)
    const temp = (-18.4 + Math.sin(t * 2.1) * 0.15).toFixed(1);
    const chips = [
      { at: 13.3, x: 210, y: 430, k: 'الحرارة', v: `${temp}°C`, c: C.iceDeep },
      { at: 13.7, x: 870, y: 400, k: 'الرطوبة', v: `${Math.round(86 + Math.sin(t * 1.3) * 1)}%`, c: C.ice },
      { at: 14.1, x: 200, y: 990, k: 'الباب', v: 'مسدود', c: C.green },
      { at: 14.5, x: 880, y: 950, k: 'التبريد', v: 'يخدم', c: C.green },
    ];
    for (const ch of chips) chip(ch, t, a);

    // dashboard card
    dashboardCard(t, a);
  }

  function chip(ch, t, a) {
    const k = P(t, ch.at, ch.at + 0.45); if (k <= 0) return;
    ctx.save(); ctx.globalAlpha *= a * k;
    const s = eob(k); ctx.translate(ch.x, ch.y); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(11,31,58,0.18)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    rr(-150, -56, 300, 112, 28); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.fillStyle = ch.c; rr(98, -36, 34, 72, 12); ctx.fill();
    text(ch.k, 80, -20, { size: 26, weight: 700, color: C.muted, align: 'right' });
    text(ch.v, 80, 20, { size: 38, weight: 900, color: C.navy, align: 'right' });
    ctx.restore();
  }

  function dashboardCard(t, a) {
    const k = eo(P(t, 14.6, 15.4)); if (k <= 0) return;
    const x = 70, y = lerp(1500, 1090, k), w = 940, h = 400;
    ctx.save(); ctx.globalAlpha *= a * k;
    // data stream from sensor to card
    const S = [ROOM.ox - 0.3 * ROOM.s * 0.866 + 0, 0];
    void S;
    for (let i = 0; i < 6; i++) {
      const ph = ((t - 14.6) * 0.9 + i / 6) % 1;
      const px = lerp(320, 540, ph), py = lerp(760, y, ph);
      ctx.fillStyle = rgba(C.ice, Math.sin(ph * Math.PI)); ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowColor = 'rgba(11,31,58,0.25)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
    rr(x, y, w, h, 40); ctx.fillStyle = C.navy; ctx.fill(); ctx.shadowColor = 'transparent';
    text('Warnnice', x + w - 40, y + 52, { size: 34, weight: 900, color: C.ice, align: 'right', dir: 'ltr' });
    text('لوحة المراقبة · غرفة 2', x + w - 230, y + 54, { size: 28, weight: 700, color: '#B9D3F0', align: 'right' });
    pill('مباشر', x + 90, y + 52, { size: 22, bg: 'rgba(31,194,139,0.18)', fg: C.green, dot: C.green });
    const tiles = [
      ['الحرارة', `${(-18.4 + Math.sin(t * 2.1) * 0.15).toFixed(1)}°`, C.ice],
      ['الرطوبة', `${Math.round(86 + Math.sin(t * 1.3))}%`, C.ice],
      ['الباب', 'مسدود', C.green],
      ['التبريد', 'ON', C.green],
    ];
    tiles.forEach((tl, i) => {
      const tk = P(t, 15.0 + i * 0.15, 15.4 + i * 0.15);
      const tx = x + w - 40 - (i + 1) * 210 + 0, ty = y + 100;
      ctx.save(); ctx.globalAlpha *= tk;
      rr(tx, ty, 196, 120, 22); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
      text(tl[0], tx + 176, ty + 34, { size: 22, weight: 600, color: '#8FB0D6', align: 'right' });
      text(tl[1], tx + 176, ty + 80, { size: 40, weight: 900, color: tl[2], align: 'right' });
      ctx.restore();
    });
    // sparkline
    const sx = x + 40, sy = y + 250, sw = w - 80, sh = 110;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(sx, sy + (i * sh) / 2); ctx.lineTo(sx + sw, sy + (i * sh) / 2); ctx.stroke(); }
    const n = 60, f = P(t, 15.2, 16.8);
    ctx.strokeStyle = C.ice; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= n * f; i++) {
      const v = 0.5 + Math.sin(i * 0.35) * 0.12 + Math.sin(i * 1.7) * 0.05;
      const px = sx + (i / n) * sw, py = sy + v * sh;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ───────────────────────── phone (17-30s) ─────────────────────────
  const PH = { x: 240, y: 170, w: 600, h: 1220 };

  function phone(t, a) {
    if (a <= 0) return;
    const enter = eo(P(t, 16.8, 17.6));
    let shake = 0;
    if (t > 24.4 && t < 25.1) shake = Math.sin(t * 90) * 10 * (1 - P(t, 24.4, 25.1));
    ctx.save(); ctx.globalAlpha *= a;
    ctx.translate(shake, lerp(900, 0, enter));
    const { x, y, w, h } = PH;
    ctx.shadowColor = 'rgba(11,31,58,0.4)'; ctx.shadowBlur = 80; ctx.shadowOffsetY = 40;
    rr(x, y, w, h, 80); ctx.fillStyle = C.navy; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#2F5687'; ctx.lineWidth = 5; rr(x + 3, y + 3, w - 6, h - 6, 78); ctx.stroke();
    const sx = x + 20, sy = y + 20, sw = w - 40, sh = h - 40;
    ctx.save(); rr(sx, sy, sw, sh, 62); ctx.clip();
    phoneScreen(t, sx, sy, sw, sh);
    ctx.restore();
    rr(x + w / 2 - 80, y + 40, 160, 44, 22); ctx.fillStyle = '#000'; ctx.fill();
    ctx.restore();
  }

  function statusBar(sx, sy, sw, dark) {
    const col = dark ? '#fff' : C.navy;
    text('09:41', sx + 70, sy + 46, { size: 26, weight: 800, color: col, dir: 'ltr' });
    ctx.fillStyle = col; rr(sx + sw - 90, sy + 36, 44, 22, 6); ctx.fill();
    for (let i = 0; i < 4; i++) { rr(sx + sw - 150 + i * 10, sy + 54 - i * 5, 6, 6 + i * 5, 2); ctx.fill(); }
  }

  function phoneScreen(t, sx, sy, sw, sh) {
    // home screen
    const open = eo(P(t, 18.2, 18.75));
    if (open < 1) {
      const g = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
      g.addColorStop(0, C.navy2); g.addColorStop(1, C.iceDeep);
      ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
      statusBar(sx, sy, sw, true);
      text('الجمعة 4 ديسمبر', sx + sw / 2, sy + 160, { size: 28, weight: 600, color: '#CFE6FF' });
      text('09:41', sx + sw / 2, sy + 240, { size: 110, weight: 800, color: '#fff', dir: 'ltr' });
      const cols = 4, size = 100, gap = (sw - cols * size) / (cols + 1);
      const names = ['Warnnice', 'الهاتف', 'الرسائل', 'الكاميرا', 'الخريطة', 'الطقس', 'الصور', 'الإعدادات'];
      names.forEach((n, i) => {
        const r = Math.floor(i / cols), c = cols - 1 - (i % cols);
        const ix = sx + gap + c * (size + gap), iy = sy + 380 + r * 170;
        ctx.save();
        rr(ix, iy, size, size, 28);
        ctx.fillStyle = i === 0 ? '#fff' : ['', '#3FD08F', '#5CC8FF', '#8AA2BD', '#FFB020', '#7FB7FF', '#FF7A8A', '#A0B4CC'][i]; ctx.fill();
        if (i === 0) drawIceLogo(ix + size / 2, iy + size / 2, 66, { glow: false, sparkle: 0 });
        text(n, ix + size / 2, iy + size + 26, { size: 20, weight: 700, color: '#fff' });
        ctx.restore();
      });
      // tap ripple on Warnnice icon
      const tap = P(t, 17.8, 18.3);
      if (tap > 0 && tap < 1) {
        const c = [sx + gap + 3 * (size + gap) + size / 2, sy + 380 + size / 2];
        ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - tap)})`; ctx.beginPath(); ctx.arc(c[0], c[1], 30 + tap * 70, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (open > 0) {
      const icx = sx + sw - 60, icy = sy + 430;
      ctx.save();
      ctx.globalAlpha *= clamp(open * 1.6);
      ctx.translate(icx, icy); ctx.scale(lerp(0.17, 1, open), lerp(0.08, 1, open)); ctx.translate(-icx, -icy);
      if (t < 26.3) appScreen(t, sx, sy, sw, sh);
      else alertScreen(t, sx, sy, sw, sh);
      ctx.restore();
      // crossfade app → alert
      if (t >= 26.0 && t < 26.6) { ctx.save(); ctx.globalAlpha *= 1 - Math.abs(P(t, 26.0, 26.6) * 2 - 1); ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy, sw, sh); ctx.restore(); }
      notification(t, sx, sy, sw);
    }
  }

  function appHeader(t, sx, sy, sw, title, sub, color = C.navy) {
    ctx.fillStyle = color; ctx.fillRect(sx, sy, sw, 210);
    statusBar(sx, sy, sw, true);
    text(title, sx + sw - 40, sy + 120, { size: 40, weight: 900, color: '#fff', align: 'right', dir: 'ltr' });
    text(sub, sx + sw - 40, sy + 170, { size: 26, weight: 600, color: '#B9D3F0', align: 'right' });
  }

  function meatColorAt(t) { return mixHex('#C62F3F', '#93473A', eio(P(t, 19.8, 23.4))); }

  function appScreen(t, sx, sy, sw, sh) {
    ctx.fillStyle = '#F2F7FC'; ctx.fillRect(sx, sy, sw, sh);
    appHeader(t, sx, sy, sw, 'Warnnice', 'غرفة 2 · لحم بقري · Algiers');
    pill('مباشر', sx + 90, sy + 130, { size: 22, bg: 'rgba(31,194,139,0.2)', fg: '#7FF0C6', dot: C.green });

    // camera feed
    const cx = sx + 24, cy = sy + 236, cw = sw - 48, ch = 400;
    rr(cx, cy, cw, ch, 30); ctx.fillStyle = '#0E1A2B'; ctx.fill();
    ctx.save(); rr(cx, cy, cw, ch, 30); ctx.clip();
    // tray
    const mx = cx + cw / 2, my = cy + ch / 2 + 20;
    ctx.fillStyle = '#1C2E46'; rr(mx - 210, my - 120, 420, 250, 30); ctx.fill();
    // meat slab
    const mc = meatColorAt(t);
    ctx.save(); ctx.translate(mx, my);
    const g = ctx.createRadialGradient(-40, -30, 10, 0, 0, 190);
    g.addColorStop(0, mixHex(mc, '#FF8A8A', 0.25)); g.addColorStop(0.7, mc); g.addColorStop(1, mixHex(mc, '#3A1015', 0.35));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-170, -40); ctx.bezierCurveTo(-150, -110, 40, -120, 140, -80); ctx.bezierCurveTo(200, -50, 190, 60, 130, 90);
    ctx.bezierCurveTo(40, 120, -120, 110, -165, 60); ctx.bezierCurveTo(-190, 30, -185, -10, -170, -40); ctx.fill();
    // fat cap + marbling
    ctx.strokeStyle = '#F6E3DC'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-160, -50); ctx.bezierCurveTo(-130, -105, 40, -112, 136, -76); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,235,230,0.55)'; ctx.lineWidth = 4;
    [[-110, -20, -30, 10, 40, -10], [-60, 40, 20, 60, 90, 30], [-20, -50, 30, -20, 100, -40]].forEach((m) => {
      ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.quadraticCurveTo(m[2], m[3], m[4], m[5]); ctx.stroke();
    });
    ctx.restore();
    // scanning line
    const scan = (t * 0.7) % 1;
    const sg = ctx.createLinearGradient(0, cy + scan * ch - 40, 0, cy + scan * ch);
    sg.addColorStop(0, 'rgba(92,200,255,0)'); sg.addColorStop(1, 'rgba(92,200,255,0.35)');
    ctx.fillStyle = sg; ctx.fillRect(cx, cy + scan * ch - 40, cw, 40);
    ctx.fillStyle = C.ice; ctx.fillRect(cx, cy + scan * ch, cw, 2);
    // tracking brackets
    const tr = eo(P(t, 18.9, 19.6));
    const bx = mx - 40 + Math.sin(t * 1.4) * 20, by = my - 10 + Math.cos(t * 1.1) * 10, bs = lerp(260, 120, tr);
    const warn = t > 21.6;
    ctx.strokeStyle = warn ? C.amber : C.ice; ctx.lineWidth = 5;
    const corner = (x0, y0, dx, dy) => { ctx.beginPath(); ctx.moveTo(x0, y0 + dy * 26); ctx.lineTo(x0, y0); ctx.lineTo(x0 + dx * 26, y0); ctx.stroke(); };
    ctx.globalAlpha *= tr;
    corner(bx - bs / 2, by - bs / 2, 1, 1); corner(bx + bs / 2, by - bs / 2, -1, 1); corner(bx - bs / 2, by + bs / 2, 1, -1); corner(bx + bs / 2, by + bs / 2, -1, -1);
    ctx.fillStyle = mc; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    rr(bx + bs / 2 + 10, by - bs / 2, 54, 54, 12); ctx.fill(); ctx.stroke();
    text(mc.toUpperCase(), bx + bs / 2 + 37, by - bs / 2 + 76, { size: 18, weight: 700, color: '#fff', dir: 'ltr' });
    ctx.restore();
    // feed labels
    ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(cx + 34, cy + 34, 8 * (0.6 + 0.4 * Math.abs(Math.sin(t * 4))), 0, Math.PI * 2); ctx.fill();
    text('REC', cx + 74, cy + 35, { size: 20, weight: 800, color: '#fff', dir: 'ltr' });
    text('كاميرا · تتبع اللون', cx + cw - 24, cy + 36, { size: 22, weight: 700, color: '#CFE6FF', align: 'right' });

    // colour timeline
    const ty = cy + ch + 40;
    text('تغيّر لون اللحمة', sx + sw - 30, ty, { size: 28, weight: 800, color: C.navy, align: 'right' });
    text('آخر 48 ساعة', sx + 30, ty, { size: 22, weight: 600, color: C.muted, align: 'left' });
    const n = 8, sw2 = (sw - 60 - (n - 1) * 10) / n;
    for (let i = 0; i < n; i++) {
      const at = 18.9 + i * 0.5; const k = P(t, at, at + 0.3); if (k <= 0) continue;
      const col = meatColorAt(Math.min(t, 19.8 + (i / (n - 1)) * 3.6 * P(t, 19.8, 23.4) * 1.0 + 0.0));
      ctx.save(); ctx.globalAlpha *= k;
      rr(sx + sw - 30 - (i + 1) * sw2 - i * 10, ty + 36, sw2, 64 * eob(k), 14); ctx.fillStyle = col; ctx.fill();
      ctx.restore();
    }
    // status card
    const stY = ty + 140;
    const changed = t > 21.6;
    rr(sx + 24, stY, sw - 48, 150, 28); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = changed ? C.amber : C.green; rr(sx + sw - 60, stY + 30, 12, 90, 6); ctx.fill();
    text(changed ? 'تغيّر خفيف في اللون · نتبعو' : 'اللون طبيعي', sx + sw - 80, stY + 52, { size: 30, weight: 800, color: C.navy, align: 'right' });
    text(changed ? 'ΔE 6.1 · يستحق التفقد قريب' : 'ΔE 1.2 · كلش مليح', sx + sw - 80, stY + 100, { size: 24, weight: 600, color: C.muted, align: 'right' });
    // freshness meter
    const fm = lerp(0.92, 0.64, eio(P(t, 19.8, 23.4)));
    rr(sx + 50, stY + 66, 180, 18, 9); ctx.fillStyle = '#E4EDF6'; ctx.fill();
    rr(sx + 50, stY + 66, 180 * fm, 18, 9); ctx.fillStyle = changed ? C.amber : C.green; ctx.fill();
    // shared with
    const shY = stY + 190;
    text('تتبع مشترك', sx + sw - 30, shY + 30, { size: 24, weight: 700, color: C.muted, align: 'right' });
    [['الشركة', C.iceDeep], ['الزبون', C.navy2]].forEach((p, i) => {
      const bx2 = sx + sw - 200 - i * 190; const shY2 = shY + 56;
      rr(bx2, shY2 + 6, 170, 50, 25); ctx.fillStyle = rgba(p[1], 0.1); ctx.fill();
      ctx.fillStyle = p[1]; ctx.beginPath(); ctx.arc(bx2 + 145, shY2 + 31, 16, 0, Math.PI * 2); ctx.fill();
      text(p[0], bx2 + 115, shY2 + 33, { size: 22, weight: 800, color: p[1], align: 'right' });
    });
  }

  function notification(t, sx, sy, sw) {
    const k = eob(P(t, 24.3, 24.85)) * (1 - eo(P(t, 25.9, 26.3)));
    if (k <= 0.001) return;
    const y = lerp(sy - 220, sy + 70, k);
    ctx.save();
    if (t < 26.3) { ctx.fillStyle = `rgba(11,31,58,${0.35 * clamp(k)})`; ctx.fillRect(sx, sy, sw, 2000); }
    ctx.shadowColor = 'rgba(11,31,58,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    rr(sx + 18, y, sw - 36, 210, 36); ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill(); ctx.shadowColor = 'transparent';
    rr(sx + sw - 120, y + 26, 76, 76, 20); ctx.fillStyle = C.iceLight; ctx.fill();
    drawIceLogo(sx + sw - 82, y + 64, 54, { glow: false, sparkle: 0 });
    text('Warnnice · دروك', sx + sw - 140, y + 46, { size: 22, weight: 700, color: C.muted, align: 'right' });
    text('⚠ مؤشر يستحق التفقد', sx + sw - 140, y + 92, { size: 32, weight: 900, color: C.navy, align: 'right' });
    text('غرفة 2: الحرارة طلعت لـ ⁦-11°C⁩', sx + sw - 44, y + 146, { size: 25, weight: 600, color: C.navy2, align: 'right' });
    text('+ تغيّر خفيف في لون اللحمة', sx + sw - 44, y + 182, { size: 22, weight: 600, color: C.muted, align: 'right' });
    // tap
    const tap = P(t, 25.6, 26.0);
    if (tap > 0 && tap < 1) { ctx.fillStyle = `rgba(31,122,224,${0.35 * (1 - tap)})`; ctx.beginPath(); ctx.arc(sx + sw / 2, y + 110, 30 + tap * 90, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  const SERIES = Array.from({ length: 44 }, (_, i) => {
    const base = -18.2 + Math.sin(i * 0.9) * 0.25;
    let bump = 0;
    if (i >= 16 && i < 20) bump = ((i - 16) / 4) * 6.8;
    else if (i >= 20 && i < 29) bump = 6.8 + Math.sin(i * 1.3) * 0.3;
    else if (i >= 29 && i < 37) bump = 6.8 * (1 - (i - 29) / 8);
    return base + bump;
  });

  function alertScreen(t, sx, sy, sw, sh) {
    ctx.fillStyle = '#F2F7FC'; ctx.fillRect(sx, sy, sw, sh);
    const ok = P(t, 28.9, 29.3);
    appHeader(t, sx, sy, sw, 'تنبيه · غرفة 2', 'مؤشر يستحق التفقد', mix('#E08A00', '#14A876', ok));
    // chart
    const cx = sx + 30, cy = sy + 250, cw = sw - 60, ch = 330;
    rr(cx, cy, cw, ch, 28); ctx.fillStyle = '#fff'; ctx.fill();
    const n = Math.floor(lerp(21, SERIES.length - 1, P(t, 26.4, 29.4)));
    const cur = SERIES[n];
    text('الحرارة', cx + cw - 24, cy + 40, { size: 24, weight: 700, color: C.muted, align: 'right' });
    text(`${cur.toFixed(1)}°C`, cx + cw - 24, cy + 92, { size: 54, weight: 900, color: cur > -15 ? '#E08A00' : C.green, align: 'right', dir: 'ltr' });
    const gx0 = cx + 24, gy0 = cy + 140, gw = cw - 48, gh = 160;
    const yv = (v) => gy0 + (1 - (v + 20) / 10) * gh;
    ctx.fillStyle = 'rgba(255,176,32,0.12)'; ctx.fillRect(gx0, gy0, gw, yv(-15) - gy0);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(255,176,32,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx0, yv(-15)); ctx.lineTo(gx0 + gw, yv(-15)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.iceDeep; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const px = gx0 + (i / (SERIES.length - 1)) * gw, py = yv(SERIES[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    const lx = gx0 + (n / (SERIES.length - 1)) * gw, ly = yv(cur);
    glow(lx, ly, 30, cur > -15 ? C.amber : C.green, 1);
    ctx.fillStyle = cur > -15 ? C.amber : C.green; ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI * 2); ctx.fill();

    // response timeline
    const steps = [
      [26.8, 'التنبيه وصل للفريق', '00:00'],
      [27.5, 'تقني راه في الطريق', '00:45'],
      [28.2, 'التبريد رجع يخدم مليح', '03:10'],
    ];
    const ty = cy + ch + 40;
    text('الفريق يتصرف', sx + sw - 30, ty, { size: 30, weight: 900, color: C.navy, align: 'right' });
    steps.forEach((s, i) => {
      const k = P(t, s[0], s[0] + 0.4); const yy = ty + 60 + i * 110;
      ctx.save(); ctx.globalAlpha *= 0.25 + 0.75 * k;
      rr(sx + 24, yy, sw - 48, 90, 24); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.fillStyle = k > 0 ? C.green : '#C5D3E2'; ctx.beginPath(); ctx.arc(sx + sw - 70, yy + 45, 24 * (k > 0 ? eob(k) : 1), 0, Math.PI * 2); ctx.fill();
      if (k > 0.5) text('✓', sx + sw - 70, yy + 47, { size: 28, weight: 900, color: '#fff', dir: 'ltr' });
      text(s[1], sx + sw - 110, yy + 46, { size: 27, weight: 800, color: C.navy, align: 'right' });
      text(s[2], sx + 54, yy + 46, { size: 22, weight: 700, color: C.muted, align: 'left', dir: 'ltr' });
      ctx.restore();
    });
    // final ok banner
    if (ok > 0) {
      const yy = ty + 400;
      ctx.save(); ctx.globalAlpha *= ok;
      rr(sx + 24, yy, sw - 48, 100, 30); ctx.fillStyle = 'rgba(31,194,139,0.14)'; ctx.fill();
      text('✓ الوضع تحت السيطرة · بلا خسارة', sx + sw / 2, yy + 50, { size: 28, weight: 900, color: '#0E8F63' });
      ctx.restore();
    }
  }

  function sideBadges(t, a) {
    // company ↔ phone ↔ client (scene 4)
    const k = P(t, 19.4, 20.0) * (1 - P(t, 23.6, 24.2));
    if (k > 0) {
      ctx.save(); ctx.globalAlpha *= a * k;
      [[130, 760, 'الشركة', C.iceDeep, 'building'], [950, 760, 'الزبون', C.navy2, 'user']].forEach(([x, y, l, c, ic], i) => {
        const s = eob(clamp(k));
        ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 40; ctx.strokeStyle = rgba(C.iceDeep, 0.6); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(i ? PH.x + PH.w - 10 : PH.x + 10, y + 40); ctx.stroke(); ctx.setLineDash([]);
        ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
        ctx.shadowColor = 'rgba(11,31,58,0.3)'; ctx.shadowBlur = 30;
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.stroke();
        ctx.fillStyle = '#fff';
        if (ic === 'user') { ctx.beginPath(); ctx.arc(0, -16, 20, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 28, 34, 22, 0, Math.PI, 0); ctx.fill(); }
        else { rr(-30, -26, 60, 56, 6); ctx.fill(); ctx.fillStyle = c; for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { rr(-22 + q * 16, -16 + r * 20, 10, 12, 2); ctx.fill(); } }
        ctx.restore();
        pill(l, x, y + 120, { size: 26, bg: '#fff', fg: c, alpha: 1 });
      });
      ctx.restore();
    }
    // team acts early (scene 5)
    const tk = P(t, 27.2, 27.7) * (1 - P(t, 29.5, 30));
    if (tk > 0) {
      ctx.save(); ctx.globalAlpha *= a;
      pill('الفريق يتصرف بكري ⚡', 540, 1470, { size: 34, bg: C.green, alpha: tk, scale: eob(tk) });
      ctx.restore();
    }
    const nk = P(t, 24.5, 24.9) * (1 - P(t, 26.6, 27.0));
    if (nk > 0) {
      ctx.save(); ctx.globalAlpha *= a;
      pill('⚠ مؤشر يستحق التفقد', 540, 1470, { size: 34, bg: C.amber, fg: C.navy, alpha: nk, scale: eob(nk) });
      ctx.restore();
    }
  }

  // ───────────────────────── scene 6: CTA + ice logo ─────────────────────────
  const ICE_AT = 32.1; // "ice" typed in comment → logo reveal
  const LOGO_BOX = { x: 540, y: 965, size: 320 }; // the video export overlays the real 3D logo clip here

  function sceneCTA(t) {
    if (t < 30.3) return;
    const a = P(t, 30.3, 31.0);
    // navy gradient from bottom
    ctx.save(); ctx.globalAlpha *= a;
    const g = ctx.createLinearGradient(0, 700, 0, 1130);
    g.addColorStop(0, 'rgba(11,31,58,0)'); g.addColorStop(1, 'rgba(11,31,58,0.97)');
    ctx.fillStyle = g; ctx.fillRect(0, 700, W, 430);
    ctx.fillStyle = 'rgba(11,31,58,0.97)'; ctx.fillRect(0, 1130, W, H - 1130);
    ctx.restore();

    // ice logo reveal
    const r = P(t, ICE_AT, ICE_AT + 0.75);
    if (r > 0) {
      const s = eob(r);
      // shard burst
      const b = P(t, ICE_AT, ICE_AT + 1.1);
      if (b < 1) for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + hash(i, 7);
        const d = eo(b) * (180 + hash(i, 8) * 140);
        ctx.save(); ctx.globalAlpha *= 1 - b;
        ctx.translate(540 + Math.cos(ang) * d, 1000 + Math.sin(ang) * d); ctx.rotate(ang + b * 4);
        ctx.fillStyle = i % 2 ? C.ice : '#DFF4FF'; poly([[0, -12], [9, 6], [-9, 6]]); ctx.fill();
        ctx.restore();
      }
      const ring = P(t, ICE_AT, ICE_AT + 0.9);
      if (ring < 1) { ctx.strokeStyle = rgba(C.ice, 1 - ring); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(540, 1000, 100 + ring * 240, 0, Math.PI * 2); ctx.stroke(); }
      const shine = ((t - ICE_AT - 0.7) / 1.0) % 1.8;
      if (window.__reel && window.__reel.exportMode) glow(LOGO_BOX.x, LOGO_BOX.y, LOGO_BOX.size * 0.95 * s, C.ice, 0.55); // real 3D clip is overlaid by ffmpeg
      else drawIceLogo(LOGO_BOX.x, LOGO_BOX.y, LOGO_BOX.size * s, { rot: (1 - s) * -0.8, alpha: clamp(r * 2), shine: t > ICE_AT + 0.7 ? shine : -1 });
      text('Warnnice', 540, 1188, { size: 64, weight: 900, color: '#fff', dir: 'ltr', alpha: P(t, ICE_AT + 0.4, ICE_AT + 0.9), shadow: rgba(C.ice, 0.6) });
    }

    // CTA text
    const l1 = P(t, 30.8, 31.3), l2 = P(t, 31.1, 31.6);
    ctx.save(); ctx.globalAlpha *= l1; ctx.translate(0, (1 - eo(l1)) * 30);
    text('اذا حاب اكثر details', 540, 1285, { size: 62, weight: 900, color: '#fff' });
    ctx.restore();
    ctx.save(); ctx.globalAlpha *= l2; ctx.translate(0, (1 - eo(l2)) * 30);
    // visual LTR order: فالكومننت [ice] خلي
    const sz = 62, gap = 18;
    const wA = measure('فالكومننت', sz, 900), wB = measure('خلي', sz, 900), wIce = measure('ice', sz, 900) + 50;
    const total = wA + wIce + wB + gap * 2; let x = 540 - total / 2;
    text('فالكومننت', x + wA / 2, 1380, { size: sz, weight: 900, color: '#fff' }); x += wA + gap;
    const pulse = t > ICE_AT ? 1 + Math.sin((t - ICE_AT) * 6) * 0.04 : 1;
    ctx.save(); ctx.translate(x + wIce / 2, 1380); ctx.scale(pulse, pulse);
    ctx.shadowColor = rgba(C.ice, 0.8); ctx.shadowBlur = t > ICE_AT ? 40 : 10;
    rr(-wIce / 2, -46, wIce, 92, 26); const ig = ctx.createLinearGradient(-wIce / 2, 0, wIce / 2, 0); ig.addColorStop(0, C.ice); ig.addColorStop(1, C.iceDeep); ctx.fillStyle = ig; ctx.fill();
    ctx.restore();
    text('ice', x + wIce / 2, 1378, { size: sz, weight: 900, color: '#fff', dir: 'ltr' }); x += wIce + gap;
    text('خلي', x + wB / 2, 1380, { size: sz, weight: 900, color: '#fff' });
    ctx.restore();

    // comment box mock: types "ice"
    const ck = eo(P(t, 31.3, 31.8));
    if (ck > 0) {
      ctx.save(); ctx.globalAlpha *= ck; ctx.translate(0, (1 - ck) * 40);
      const bx = 90, by = 1450, bw = 900, bh = 110;
      rr(bx, by, bw, bh, 55); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      ctx.strokeStyle = t > ICE_AT ? C.ice : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = C.iceDeep; ctx.beginPath(); ctx.arc(bx + bw - 56, by + bh / 2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx + bw - 56, by + bh / 2 - 8, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + bw - 56, by + bh / 2 + 16, 18, 11, 0, Math.PI, 0); ctx.fill();
      const typed = 'ice'.slice(0, Math.floor(P(t, 31.6, 32.05) * 3.999));
      if (!typed) text('زيد تعليق...', bx + bw - 110, by + bh / 2 + 2, { size: 34, weight: 600, color: 'rgba(255,255,255,0.5)', align: 'right' });
      else text(typed, bx + bw - 110, by + bh / 2 + 2, { size: 40, weight: 800, color: '#fff', align: 'right', dir: 'ltr' });
      if (Math.floor(t * 2.5) % 2 === 0) { const cw = typed ? measure(typed, 40, 800) : 0; ctx.fillStyle = C.ice; ctx.fillRect(bx + bw - 116 - cw, by + 30, 4, 50); }
      // send button
      const sent = P(t, ICE_AT, ICE_AT + 0.3);
      ctx.fillStyle = mix('#36557C', '#5CC8FF', sent); ctx.beginPath(); ctx.arc(bx + 56, by + bh / 2, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; poly([[bx + 44, by + bh / 2 - 16], [bx + 72, by + bh / 2], [bx + 44, by + bh / 2 + 16], [bx + 50, by + bh / 2]]); ctx.fill();
      ctx.restore();
    }
  }

  // ───────────────────────── captions & chrome ─────────────────────────
  function sceneIndex(t) { for (let i = 0; i < SCENES.length; i++) if (t < SCENES[i].e) return i; return SCENES.length - 1; }

  function captions(t) {
    if (!state.subs) return;
    const i = sceneIndex(t); if (i === 5) return; // CTA is its own caption
    const sc = SCENES[i];
    const a = P(t, sc.s + 0.1, sc.s + 0.45) * (1 - P(t, sc.e - 0.3, sc.e - 0.02));
    if (a <= 0) return;
    const size = 50, lines = wrap(sc.cap, 880, size, 800);
    const lh = 76, bh = lines.length * lh + 56, bw = 970, by = 1690 - bh / 2;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, (1 - eo(a)) * 24);
    ctx.shadowColor = 'rgba(11,31,58,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    rr((W - bw) / 2, by, bw, bh, 34); ctx.fillStyle = 'rgba(11,31,58,0.93)'; ctx.fill(); ctx.shadowColor = 'transparent';
    rr((W + bw) / 2 - 14, by + 24, 6, bh - 48, 3); ctx.fillStyle = C.ice; ctx.fill();
    // word reveal per line
    const reveal = P(t, sc.s + 0.15, sc.s + Math.min(2.6, (sc.e - sc.s) * 0.55));
    const totalWords = sc.cap.split(' ').length; let seen = 0;
    lines.forEach((ln, li) => {
      const words = ln.split(' ').length;
      const la = clamp((reveal * totalWords - seen) / Math.max(1, words) * 1.4);
      seen += words;
      text(ln, W / 2, by + 28 + lh / 2 + li * lh + 2, { size, weight: 800, color: '#fff', alpha: 0.25 + 0.75 * la });
    });
    ctx.restore();
  }

  function chrome(t) {
    // reel progress segments
    const x0 = 40, x1 = 1040, gap = 10, y = 54;
    const total = x1 - x0 - gap * (SCENES.length - 1); let x = x0;
    SCENES.forEach((s) => {
      const w = ((s.e - s.s) / DUR) * total;
      const dark = t > 30.6;
      rr(x, y, w, 7, 4); ctx.fillStyle = dark ? 'rgba(11,31,58,0.15)' : 'rgba(11,31,58,0.12)'; ctx.fill();
      const f = P(t, s.s, s.e);
      if (f > 0) { rr(x, y, Math.max(7, w * f), 7, 4); ctx.fillStyle = C.iceDeep; ctx.fill(); }
      x += w + gap;
    });
    // brand chip
    const inPhone = t > 16.8 && t < 30;
    if (t < 32 && !inPhone) {
      ctx.save();
      rr(40, 92, 236, 64, 32); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
      drawIceLogo(78, 124, 38, { glow: false, sparkle: 0 });
      text('Warnnice', 186, 126, { size: 30, weight: 900, color: C.navy, dir: 'ltr' });
      ctx.restore();
    }
  }

  // ───────────────────────── master render ─────────────────────────
  function render(t) {
    t = clamp(t, 0, DUR);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    const close = P(t, 11.6, 12.5) * (1 - P(t, 29.6, 30.4));
    if (close < 1) sceneMap(t);
    if (close > 0) {
      backdrop(close, P(t, 16.8, 17.6));
      sceneRoom(t, close * (1 - P(t, 16.6, 17.3)));
      const pa = P(t, 16.8, 17.4) * (1 - P(t, 29.4, 30.1));
      sideBadges(t, pa);
      phone(t, pa);
    }
    sceneCTA(t);
    captions(t);
    chrome(t);
    ctx.restore();
  }

  // ───────────────────────── player ─────────────────────────
  const state = { t: 0, playing: false, subs: true, voice: false, loop: false, last: 0, recording: null, spoken: -1 };
  const $ = (id) => document.getElementById(id);
  const ui = {
    play: $('btnPlay'), replay: $('btnReplay'), prev: $('btnPrev'), next: $('btnNext'),
    scrub: $('scrubber'), now: $('tNow'), frame: $('tFrame'), scenes: $('scenes'), ticks: $('ticks'),
    subs: $('optSubs'), voice: $('optVoice'), safe: $('optSafe'), loop: $('optLoop'), rec: $('btnRecord'), status: $('status'), safeBox: $('safe'),
  };

  let pending = false;
  function requestRender() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; draw(); }); }
  function draw() {
    render(state.t);
    ui.scrub.value = state.t;
    ui.now.textContent = state.t.toFixed(2) + 's';
    ui.frame.textContent = Math.round(state.t * FPS);
    const si = sceneIndex(state.t);
    [...ui.scenes.children].forEach((b, i) => b.classList.toggle('active', i === si));
  }

  // scene buttons & tick marks
  SCENES.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'scene-btn';
    b.innerHTML = `<span class="tag">${s.id}</span><span>${s.name}</span>`;
    b.onclick = () => seek(s.s);
    ui.scenes.appendChild(b);
    const tk = document.createElement('span');
    tk.style.left = (s.s / DUR) * 100 + '%'; tk.textContent = s.s + 's';
    ui.ticks.appendChild(tk);
    void i;
  });
  const endTick = document.createElement('span'); endTick.style.left = '100%'; endTick.textContent = '35s'; ui.ticks.appendChild(endTick);

  function setPlaying(p) {
    state.playing = p;
    ui.play.textContent = p ? '❚❚ Pause' : '▶ Play';
    if (p) { if (state.t >= DUR) state.t = 0; state.last = performance.now(); state.spoken = -1; requestAnimationFrame(tick); }
    else stopVoice();
  }
  function seek(t) { state.t = clamp(t, 0, DUR); state.spoken = -1; stopVoice(); requestRender(); }

  function tick(now) {
    if (!state.playing) return;
    const dt = Math.min(0.1, (now - state.last) / 1000); state.last = now;
    state.t += dt;
    if (state.t >= DUR) {
      if (state.loop && !state.recording) { state.t = 0; state.spoken = -1; }
      else { state.t = DUR; draw(); setPlaying(false); if (state.recording) state.recording.stop(); return; }
    }
    speakIfNeeded();
    draw();
    requestAnimationFrame(tick);
  }

  // Web Speech VO (Arabic voice; Darija pronunciation depends on the installed voice)
  function pickVoice() {
    const vs = speechSynthesis.getVoices();
    return vs.find((v) => /ar[-_]DZ/i.test(v.lang)) || vs.find((v) => /ar[-_](MA|TN)/i.test(v.lang)) || vs.find((v) => /^ar/i.test(v.lang)) || null;
  }
  function speakIfNeeded() {
    if (!state.voice || !('speechSynthesis' in window)) return;
    const i = sceneIndex(state.t);
    if (i === state.spoken) return;
    if (state.t - SCENES[i].s > 0.8) { state.spoken = i; return; } // joined mid-scene
    state.spoken = i;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(SCENES[i].cap.replace(/\.\.\./g, '،'));
    const v = pickVoice(); if (v) u.voice = v;
    u.lang = v ? v.lang : 'ar-SA'; u.rate = 1.08;
    speechSynthesis.speak(u);
  }
  function stopVoice() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

  // recording
  function record() {
    if (state.recording) { state.recording.stop(); return; }
    if (location.protocol === 'file:' && logo.img) {
      ui.status.textContent = 'Serve the folder over http (see README) — a PNG logo loaded from file:// blocks canvas capture.';
    }
    const types = ['video/mp4;codecs=avc1.640028', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = types.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
    if (!mime) { ui.status.textContent = 'MediaRecorder not supported in this browser — use the frame exporter in README.'; return; }
    const stream = canvas.captureStream(FPS);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      state.recording = null; ui.rec.classList.remove('on'); ui.rec.textContent = '● Record 1080×1920 video';
      const blob = new Blob(chunks, { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `warnnice-reel-1080x1920.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      ui.status.textContent = `Saved ${(blob.size / 1e6).toFixed(1)} MB (${mime.split(';')[0]}).`;
      setPlaying(false);
    };
    state.recording = rec;
    ui.rec.classList.add('on'); ui.rec.textContent = '■ Recording… (click to stop)';
    ui.status.textContent = 'Recording in real time — keep this tab visible.';
    state.t = 0; render(0);
    rec.start(250);
    setPlaying(true);
  }

  // wiring
  ui.play.onclick = () => setPlaying(!state.playing);
  ui.replay.onclick = () => { seek(0); setPlaying(true); };
  ui.prev.onclick = () => { setPlaying(false); seek(Math.round(state.t * FPS - 1) / FPS); };
  ui.next.onclick = () => { setPlaying(false); seek(Math.round(state.t * FPS + 1) / FPS); };
  ui.scrub.oninput = () => { setPlaying(false); seek(parseFloat(ui.scrub.value)); };
  ui.subs.onchange = () => { state.subs = ui.subs.checked; requestRender(); };
  ui.voice.onchange = () => { state.voice = ui.voice.checked; if (!state.voice) stopVoice(); state.spoken = -1; };
  ui.loop.onchange = () => { state.loop = ui.loop.checked; };
  ui.safe.onchange = () => { ui.safeBox.hidden = !ui.safe.checked; };
  ui.rec.onclick = record;
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.playing); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); seek(e.shiftKey ? state.t + 1 : Math.round(state.t * FPS + 1) / FPS); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); seek(e.shiftKey ? state.t - 1 : Math.round(state.t * FPS - 1) / FPS); }
    else if (e.key === 'r' || e.key === 'R') { seek(0); setPlaying(true); }
    else if (/^[1-6]$/.test(e.key)) { setPlaying(false); seek(SCENES[+e.key - 1].s); }
  });

  // URL params: ?t=12.5 to open at a time, ?autoplay=1
  const qs = new URLSearchParams(location.search);
  if (qs.has('t')) state.t = clamp(parseFloat(qs.get('t')) || 0, 0, DUR);
  if (qs.get('subs') === '0') { state.subs = false; ui.subs.checked = false; }

  // hooks for headless frame export (tools/export-frames.mjs)
  window.__reel = {
    W, H, DUR, FPS, SCENES,
    renderAt: (t) => { render(t); },
    ready: Promise.all([document.fonts ? document.fonts.ready : null, logoLoaded]).then(() => new Promise((r) => setTimeout(r, 200))),
    ICE_AT, LOGO_BOX,
  };

  draw();
  if (document.fonts) document.fonts.ready.then(requestRender);
  if (qs.get('autoplay') === '1') setPlaying(true);
})();
