/* SD-007 — shared engine. Every page loads this first.
   Gives you window.SD = { click, hum, buzz, audio, sound, theme, cursor, keycaps, DotMatrix, store, reduce } */
(() => {
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
};

/* ---------------- sound: synthesized mechanical clicks ---------------- */
let ac = null, noiseBuf = null, soundOn = store.get('sd-sound') !== '0';
function audio(){
  if (!soundOn) return null;
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
addEventListener('pointerdown', () => audio(), { capture: true });
function noise(){
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .25, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
// f: click brightness, len: seconds, thump: low body frequency (0 = none)
function click({ f = 3200, q = 5, len = .022, vol = .35, thump = 0, tv = .35 } = {}){
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const s = a.createBufferSource(); s.buffer = noise();
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.92 + Math.random() * .16); bp.Q.value = q;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  s.connect(bp).connect(g).connect(a.destination); s.start(t); s.stop(t + len + .02);
  if (thump) {
    const o = a.createOscillator(), g2 = a.createGain();
    o.frequency.setValueAtTime(thump, t); o.frequency.exponentialRampToValueAtTime(thump * .45, t + .12);
    g2.gain.setValueAtTime(tv, t); g2.gain.exponentialRampToValueAtTime(.0008, t + .15);
    o.connect(g2).connect(a.destination); o.start(t); o.stop(t + .17);
  }
}
// a rising tone you can hold (for charging); returns stop(level)
function hum(){
  const a = audio(); if (!a) return { set(){}, stop(){} };
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = 'sawtooth'; o.frequency.value = 60;
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .05);
  o.connect(lp).connect(g).connect(a.destination); o.start();
  return {
    set(k){ o.frequency.setTargetAtTime(60 + k * 240, a.currentTime, .03); lp.frequency.setTargetAtTime(600 + k * 2400, a.currentTime, .03); },
    stop(){ g.gain.setTargetAtTime(0, a.currentTime, .02); o.stop(a.currentTime + .1); }
  };
}
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const sound = {
  get on(){ return soundOn; },
  set(v){ soundOn = v; store.set('sd-sound', v ? '1' : '0'); if (v) audio(); }
};

/* ---------------- theme ---------------- */
const theme = {
  get light(){ return document.body.classList.contains('light'); },
  set(v){ document.body.classList.toggle('light', v); store.set('sd-light', v ? '1' : '0'); }
};
if (store.get('sd-light') === '1') document.body.classList.add('light');

/* ---------------- cursor ---------------- */
function cursor(){
  if (!matchMedia('(pointer: fine)').matches) return;
  const c = document.createElement('div'); c.id = 'cur'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  addEventListener('pointermove', e => {
    c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    c.classList.toggle('hot', !!(e.target.closest && e.target.closest('a,button,[data-hot]')));
  });
  addEventListener('pointerdown', () => c.classList.add('down'));
  addEventListener('pointerup', () => c.classList.remove('down'));
  document.addEventListener('mouseleave', () => c.style.opacity = 0);
  document.addEventListener('mouseenter', () => c.style.opacity = 1);
}

/* ---------------- keycaps & generic press feel ---------------- */
function keycaps(sel = '.key'){
  document.querySelectorAll(sel).forEach(k => {
    const down = () => { k.classList.add('down'); click({ f: 2400 + Math.random() * 900, len: .03, thump: 150, tv: .25 }); buzz(8); };
    const up = () => { if (!k.classList.contains('down')) return; k.classList.remove('down'); click({ f: 4200, len: .012, vol: .18 }); };
    k.addEventListener('pointerdown', down); k.addEventListener('pointerup', up); k.addEventListener('pointerleave', up);
  });
}

/* ---------------- dot-matrix display ---------------- */
function DotMatrix(cv, opts = {}){
  const ctx = cv.getContext('2d'), bg = document.createElement('canvas');
  let W = 0, H = 0, dpr, pitch, cols, rows, ox, oy, rad, parts = [], mx = -1e4, my = -1e4;
  let current = null, pull = 0, vis = true, color = '#f4f4f4';
  function layout(){
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pitch = opts.pitch ? opts.pitch(W) : (W < 600 ? 6 : 8); rad = pitch * .3;
    cols = Math.floor(W / pitch); rows = Math.floor(H / pitch);
    ox = (W - cols * pitch) / 2 + pitch / 2; oy = (H - rows * pitch) / 2 + pitch / 2;
    bg.width = W * dpr; bg.height = H * dpr;
    const b = bg.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0); b.fillStyle = '#171717';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { b.beginPath(); b.arc(ox + x * pitch, oy + y * pitch, rad, 0, 7); b.fill(); }
    if (current) show(current.str, current.o, true);
  }
  function cells(str, o){
    const c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const g = c.getContext('2d');
    const fam = o.font || '800 {s}px "Inter Tight", sans-serif';
    let fs = Math.floor(rows * (o.scale || .72));
    g.font = fam.replace('{s}', fs);
    const w = g.measureText(str).width, max = cols - 6;
    if (w > max) { fs = Math.floor(fs * max / w); g.font = fam.replace('{s}', fs); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(str, cols / 2, rows / 2 + fs * (o.dy || .04));
    const d = g.getImageData(0, 0, cols, rows).data, out = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (d[(y * cols + x) * 4 + 3] > (o.th || 115)) out.push([ox + x * pitch, oy + y * pitch]);
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  function show(str, o = {}, instant){
    current = { str, o };
    if (!W) return;
    color = o.color || '#f4f4f4';
    // Dots already sitting on a cell that stays lit keep it; only the changed cells get new dots.
    const key = (x, y) => Math.round(x) + ',' + Math.round(y);
    const want = new Map(cells(str, o).map(c => [key(c[0], c[1]), c]));
    const free = [];
    parts.forEach(p => {
      const k = p.on ? key(p.tx, p.ty) : null;
      if (k && want.has(k)) want.delete(k); else free.push(p);
    });
    const rest = [...want.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    free.sort((a, b) => a.x - b.x);
    while (free.length < rest.length) {
      const src = parts.length ? parts[(Math.random() * parts.length) | 0] : { x: W / 2, y: H / 2 };
      const np = { x: src.x, y: src.y, vx: 0, vy: 0, tx: 0, ty: 0, a: 0, on: false };
      parts.push(np); free.push(np);
    }
    free.forEach((p, i) => {
      if (i < rest.length) { p.tx = rest[i][0]; p.ty = rest[i][1]; p.on = true; } else p.on = false;
    });
    if (instant || reduce) parts.forEach(p => { p.x = p.tx; p.y = p.ty; p.a = p.on ? 1 : 0; });
  }
  function burst(k = 1){
    parts.forEach(p => { if (!p.on) return; const a = Math.random() * Math.PI * 2, s = (6 + Math.random() * 14) * k; p.vx += Math.cos(a) * s; p.vy += Math.sin(a) * s; });
  }
  function shock(x, y, k = 1){
    const R = pitch * 22;
    parts.forEach(p => {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < R) { const f = (1 - d / R) * 22 * k; p.vx += dx / d * f; p.vy += dy / d * f; }
    });
  }
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  cv.addEventListener('pointerleave', () => { mx = my = -1e4; });
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(); shock(e.clientX - r.left, e.clientY - r.top);
    click({ f: 1800, len: .05, thump: 90, tv: .3 }); buzz(10);
  });
  new IntersectionObserver(es => vis = es[0].isIntersecting).observe(cv);
  (function frame(){
    if (vis && W) {
      ctx.clearRect(0, 0, W, H); ctx.drawImage(bg, 0, 0, W, H);
      const R = pitch * 6, R2 = R * R, cx = W / 2, cy = H / 2;
      ctx.fillStyle = color;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vx += (p.tx - p.x) * .09; p.vy += (p.ty - p.y) * .09;
        if (pull && p.on) { p.vx += (cx - p.x) * .02 * pull + (Math.random() - .5) * pull * 2; p.vy += (cy - p.y) * .02 * pull + (Math.random() - .5) * pull * 2; }
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < R2 && p.on) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 3.2; p.vx += dx / d * f; p.vy += dy / d * f; }
        p.vx *= .78; p.vy *= .78; p.x += p.vx; p.y += p.vy;
        p.a += ((p.on ? 1 : 0) - p.a) * .15;
        if (p.a < .02 && !p.on) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, rad * 1.08, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  })();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  return { layout, show, burst, shock, set pull(v){ pull = v; }, get text(){ return current && current.str; } };
}

window.SD = { reduce, store, audio, click, hum, buzz, sound, theme, cursor, keycaps, DotMatrix };
})();
