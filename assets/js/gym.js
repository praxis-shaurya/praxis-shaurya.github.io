/* Gym page only. Loaded after sd.js. */
(() => {
/* ================= EDIT ME ================= */
// Live demo: paste a YouTube link here, or put a video next to gym.html and set DEMO_MP4 further down.
const DEMO_YOUTUBE = '';   // e.g. 'https://www.youtube.com/watch?v=XXXXXXXXXXX'
/* =========================================== */

const $ = s => document.querySelector(s);
const { click, buzz, reduce } = SD;
const KIOSK = new URLSearchParams(location.search).has('kiosk');
if (KIOSK) document.body.classList.add('kiosk');
SD.cursor();

const dm = SD.DotMatrix($('#dm'), { pitch: W => W < 600 ? 6 : 7 });
const bars = $('#bars'); const NB = 22;
for (let i = 0; i < NB; i++) bars.appendChild(document.createElement('i'));
const barEls = [...bars.children];
const cells = [...document.querySelectorAll('.cell')];
const rectCell = $('#sim').closest('.cell');
$('#online').textContent = `0 / ${cells.length} online`;
cells.forEach(c => c.querySelector('.need').textContent = (+c.dataset.need) % 1 ? (+c.dataset.need).toFixed(1) : c.dataset.need);

/* ---------- energy from the cursor (small) ---------- */
let total = 0, recent = 0, power = 0, lastX = null, lastY = null, lastScroll = scrollY, bypass = false, lastInput = performance.now();
const add = j => { total += j; recent += j; };
addEventListener('pointermove', e => {
  if (lastX !== null && !wheel.dragging) add(Math.hypot(e.clientX - lastX, e.clientY - lastY) * .00015);
  lastX = e.clientX; lastY = e.clientY; lastInput = performance.now();
}, { passive: true });
addEventListener('scroll', () => { add(Math.abs(scrollY - lastScroll) * .0002); lastScroll = scrollY; lastInput = performance.now(); }, { passive: true });

/* ================= the freewheel ================= */
const TEETH = 24;
const wheel = { a: 0, w: 0, peak: 0, dragging: false, toothAcc: 0, hum: null, lastBuzz: 0 };
function sizeCanvas(cv){ const d = Math.min(devicePixelRatio || 1, 2); cv.width = cv.offsetWidth * d; cv.height = cv.offsetHeight * d; return d; }
const W1 = $('#wheel'), W2 = $('#wheel2');
let d1 = sizeCanvas(W1), d2 = sizeCanvas(W2);
addEventListener('resize', () => { d1 = sizeCanvas(W1); d2 = sizeCanvas(W2); });

function drawWheel(cv, dpr){
  const g = cv.getContext('2d'), S = cv.width / dpr, R = S / 2 - 4, c = S / 2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
  const light = document.body.classList.contains('light');
  const ink = light ? '#1a1a1a' : '#e8e8e8', acc = '#ffd60a';
  const speed = Math.min(1, Math.abs(wheel.w) / 40);
  // fixed: tyre and rim
  g.lineWidth = R * .13; g.strokeStyle = light ? '#2a2a2a' : '#0c0c0c';
  g.beginPath(); g.arc(c, c, R - R * .065, 0, 7); g.stroke();
  g.lineWidth = 2; g.strokeStyle = ink; g.globalAlpha = .9;
  g.beginPath(); g.arc(c, c, R * .84, 0, 7); g.stroke();
  // rotating: spokes, valve, ratchet teeth (with motion smear when fast)
  const ghosts = speed > .15 ? 4 : 1;
  for (let k = 0; k < ghosts; k++) {
    const a = wheel.a - k * wheel.w * .006;
    g.save(); g.translate(c, c); g.rotate(a);
    g.globalAlpha = k ? .18 * (1 - speed * .5) : (1 - speed * .55);
    g.strokeStyle = ink; g.lineWidth = 1;
    for (let i = 0; i < 24; i++) {        // tangent-laced spokes
      const ha = i / 24 * Math.PI * 2, off = (i % 2 ? 1 : -1) * .35;
      g.beginPath(); g.moveTo(Math.cos(ha + off) * R * .16, Math.sin(ha + off) * R * .16);
      g.lineTo(Math.cos(ha) * R * .84, Math.sin(ha) * R * .84); g.stroke();
    }
    g.fillStyle = acc; g.fillRect(-4, -R * .84 - 2, 8, 10);           // valve / reflector
    g.beginPath(); g.arc(0, -R * .55, R * .06, 0, 7); g.fill();       // reflector dot
    g.strokeStyle = acc; g.lineWidth = 1.5; g.beginPath();            // ratchet ring
    for (let i = 0; i <= TEETH; i++) {
      const t = i / TEETH * Math.PI * 2, t2 = (i + .65) / TEETH * Math.PI * 2;
      g.lineTo(Math.cos(t) * R * .2, Math.sin(t) * R * .2); g.lineTo(Math.cos(t2) * R * .25, Math.sin(t2) * R * .25);
    }
    g.stroke(); g.restore();
  }
  g.globalAlpha = 1;
  // fixed hub + pawl
  g.fillStyle = light ? '#e9e9e5' : '#1b1b1b'; g.strokeStyle = ink; g.lineWidth = 1.5;
  g.beginPath(); g.arc(c, c, R * .12, 0, 7); g.fill(); g.stroke();
  g.fillStyle = acc; g.beginPath(); g.moveTo(c - 3, c - R * .29); g.lineTo(c + 7, c - R * .29); g.lineTo(c + 1, c - R * .22); g.closePath(); g.fill();
}

// drag clockwise to drive it; backwards just clicks over the pawl
function attachSpin(cv){
  let last = null, lt = 0;
  const ang = e => { const r = cv.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    wheel.dragging = true; last = ang(e); lt = performance.now(); lastInput = lt;
    buzz(6);
  });
  cv.addEventListener('pointermove', e => {
    if (!wheel.dragging || last === null) return;
    const a = ang(e), now = performance.now(), dt = Math.max(4, now - lt) / 1000;
    let d = a - last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    if (d > 0) {                           // forward: the hand drives the wheel
      const handW = d / dt;
      if (handW > wheel.w) { wheel.w += (handW - wheel.w) * .6; }
      wheel.a += Math.max(d, wheel.w * dt) - wheel.w * dt;   // keep the wheel under the hand
    }
    last = a; lt = now; lastInput = now;
  });
  const up = () => { wheel.dragging = false; last = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
attachSpin(W1); attachSpin(W2);

/* ---------- bypass ---------- */
const bp = $('#bypass');
bp.addEventListener('click', () => {
  bypass = !bypass; bp.setAttribute('aria-pressed', bypass); bp.querySelector('.led').classList.toggle('on', bypass);
  click({ f: 3800, len: .018, vol: .4 }); setTimeout(() => click({ f: 2200, len: .03, thump: 180, tv: .25 }), 35); buzz(10);
  if (bypass) total = Math.max(total, 25.01);
});

/* ---------- mini wheel appears once the rig scrolls away ---------- */
const mini = $('#mini');
new IntersectionObserver(es => mini.classList.toggle('show', !es[0].isIntersecting), { threshold: .15 }).observe($('.device'));

/* ---------- demo video ---------- */
const video = $('#video'), vid = $('#demo');
function ytId(u){ const m = u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/); return m && m[1]; }
const DEMO_MP4 = '';          // e.g. 'demo.mp4' once the clip is next to this page
let soonDm = null;
if (DEMO_YOUTUBE && ytId(DEMO_YOUTUBE)) {
  video.classList.add('ready');
  video.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${ytId(DEMO_YOUTUBE)}?rel=0&mute=1" title="Live demo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
} else if (DEMO_MP4) {
  vid.src = DEMO_MP4; video.classList.add('ready');
} else {
  soonDm = SD.DotMatrix($('#soonDots'), { pitch: W => W < 500 ? 5 : 7 });
}
function playDemo(){
  const f = video.querySelector('iframe');
  if (f) { if (!f.src.includes('autoplay=1')) f.src += '&autoplay=1'; }
  else if (video.classList.contains('ready')) { vid.muted = true; vid.play().catch(() => {}); }
  else if (soonDm) { soonDm.layout(); soonDm.show('SOON', { color: '#ffd60a' }); setTimeout(() => soonDm.burst(.5), 900); }
}

/* ---------- kiosk: reset for the next visitor ---------- */
let online = 0;
function resetAll(){
  total = 0; recent = 0; power = 0; wheel.w = 0; wheel.peak = 0; online = 0;
  cells.forEach(c => { c.classList.remove('live', 'boot'); c.querySelector('h2 .led').classList.remove('on'); });
  $('#online').textContent = `0 / ${cells.length} online`; $('#cap').textContent = 'spin the wheel · or just move';
  if (video.classList.contains('ready') && !video.querySelector('iframe')) { vid.pause(); vid.currentTime = 0; }
  scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- motor sound: hand-cranked synchronous motor ---------- */
const motor = (() => {
  let n = null;
  function build(){
    const a = SD.audio(); if (!a) return null;
    const out = a.createGain(); out.gain.value = 0;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .7;
    const am = a.createGain(); am.gain.value = .7;                 // cogging: the bumpy feel of magnets passing
    const cog = a.createOscillator(); cog.type = 'sine'; cog.frequency.value = 0;
    const cogDepth = a.createGain(); cogDepth.gain.value = .3; cog.connect(cogDepth).connect(am.gain);
    const f1 = a.createOscillator(); f1.type = 'sine';             // fundamental whine
    const f2 = a.createOscillator(); f2.type = 'triangle';         // 2nd harmonic
    const f3 = a.createOscillator(); f3.type = 'sawtooth';         // faint electrical buzz
    const g2 = a.createGain(); g2.gain.value = .35; const g3 = a.createGain(); g3.gain.value = .06;
    f1.connect(am); f2.connect(g2).connect(am); f3.connect(g3).connect(am);
    am.connect(lp).connect(out).connect(a.destination);
    [cog, f1, f2, f3].forEach(o => o.start());
    return { a, out, lp, cog, f1, f2, f3 };
  }
  return {
    set(rpm){
      if (!SD.sound.on) { if (n) n.out.gain.setTargetAtTime(0, n.a.currentTime, .05); return; }
      if (!n) { if (rpm < 1) return; n = build(); if (!n) return; }
      const t = n.a.currentTime, f = 48 + rpm * .62;
      n.f1.frequency.setTargetAtTime(f, t, .04); n.f2.frequency.setTargetAtTime(f * 2, t, .04); n.f3.frequency.setTargetAtTime(f * 3, t, .04);
      n.cog.frequency.setTargetAtTime(Math.min(45, rpm / 60 * 12), t, .05);
      n.lp.frequency.setTargetAtTime(500 + rpm * 3, t, .05);
      n.out.gain.setTargetAtTime(Math.min(.13, rpm / 300 * .13), t, .06);
    }
  };
})();

/* ================= live model: the mechanical full-wave rectifier ================= */
const rect = (() => {
  const svg = $('#simSvg'); if (!svg) return { tick(){} };
  const NS = 'http://www.w3.org/2000/svg';
  // a simple involute-ish gear outline: z teeth, outer radius r
  function gearPath(z, r){
    const d = Math.max(3, r * .16), rf = r - d, st = Math.PI * 2 / z;
    const P = (R, a) => `${(R * Math.cos(a)).toFixed(2)} ${(R * Math.sin(a)).toFixed(2)}`;
    let s = `M${P(rf, -st * .5)}`;
    for (let i = 0; i < z; i++) {
      const c = i * st;
      s += ` A${rf} ${rf} 0 0 1 ${P(rf, c - st * .25)} L${P(r, c - st * .12)} A${r} ${r} 0 0 1 ${P(r, c + st * .12)} L${P(rf, c + st * .25)} A${rf} ${rf} 0 0 1 ${P(rf, c + st * .5)}`;
    }
    return s + 'Z';
  }
  const g = (x, y, z, r, cls, id, hub = .3) =>
    `<g transform="translate(${x} ${y})"><g id="${id}"><path class="gear ${cls}" d="${gearPath(z, r)}"/><circle r="${r * hub}" fill="#050505" stroke="#555"/><line x1="0" y1="0" x2="0" y2="${-r * .7}" stroke="#ffd60a" stroke-width="2"/></g></g>`;
  $('#simLanes').innerHTML = `
    <line class="cable" id="cable" x1="34" y1="8" x2="34" y2="262"/>
    <path class="lane" id="laneA" d="M100 112 C120 70 130 66 150 66 M250 66 L300 66 M330 66 C380 66 395 100 412 116"/>
    <path class="lane" id="laneB" d="M100 158 C120 200 130 204 150 204 M250 204 L296 204"/>
    <path class="lane" id="laneB2" d="M364 204 C390 204 400 170 414 154"/>
    <path class="lane" id="laneF" d="M478 135 L500 135"/>
    <g transform="translate(78 135)"><g id="roller"><circle r="30" fill="#141414" stroke="#d9d9d9" stroke-width="1.2"/><circle r="22" fill="none" stroke="#3a3a3a" stroke-dasharray="3 4"/><circle r="6" fill="#050505" stroke="#555"/><line x1="0" y1="0" x2="0" y2="-24" stroke="#ffd60a" stroke-width="2"/></g></g>
    <text x="52" y="186">roller</text>
    <rect class="box" id="boxA" x="150" y="46" width="100" height="40" rx="8"/><circle class="lamp" id="lampA" cx="166" cy="66" r="5"/><text x="178" y="70" id="txtA">clutch A</text>
    <rect class="box" id="boxB" x="150" y="184" width="100" height="40" rx="8"/><circle class="lamp" id="lampB" cx="166" cy="204" r="5"/><text x="178" y="208" id="txtB">clutch B</text>
    ${g(316, 66, 14, 16, '', 'gA')}<text x="292" y="40">33:33</text>
    <g id="idlerWrap">${g(330, 204, 16, 22, '', 'gI')}<text x="306" y="246" id="txtI">idler 20t</text></g>
    ${g(446, 135, 24, 34, 'y', 'gO')}<text x="414" y="192">output</text>
    ${g(556, 135, 30, 56, '', 'gF', .18)}<text x="520" y="214">flywheel ×3</text>
    <rect class="handle" id="handle" x="22" y="121" width="24" height="28" rx="6"/>
    <text x="52" y="22">pull ↓</text>`;
  const el = id => svg.getElementById ? svg.getElementById(id) : svg.querySelector('#' + id);
  const R = { roller: el('roller'), gA: el('gA'), gI: el('gI'), gO: el('gO'), gF: el('gF'), handle: el('handle'), cable: el('cable'),
    laneA: el('laneA'), laneB: el('laneB'), laneB2: el('laneB2'), laneF: el('laneF'), boxA: el('boxA'), boxB: el('boxB'),
    lampA: el('lampA'), lampB: el('lampB'), idlerWrap: el('idlerWrap'), txtA: el('txtA'), txtB: el('txtB') };

  // state
  const st = { p: 0, v: 0, t: 0, auto: !reduce, idler: true, drag: false, lastP: 0, aR: 0, aO: 0, aF: 0, fw: 0, lockA: false, lockB: false, visible: true };
  const tAuto = $('#tAuto'), tIdler = $('#tIdler'), mode = $('#simMode');
  const paint = (b, on) => { b.setAttribute('aria-pressed', on); b.querySelector('.led').classList.toggle('on', on); };
  paint(tAuto, st.auto); paint(tIdler, st.idler);
  const flipSnd = () => { click({ f: 3800, len: .018, vol: .4 }); setTimeout(() => click({ f: 2200, len: .03, thump: 180, tv: .25 }), 35); buzz(10); };
  tAuto.addEventListener('click', () => { st.auto = !st.auto; paint(tAuto, st.auto); flipSnd(); });
  tIdler.addEventListener('click', () => { st.idler = !st.idler; paint(tIdler, st.idler); mode.textContent = st.idler ? 'full-wave' : 'half-wave'; flipSnd(); });

  // drag the cable handle
  const toSvgY = e => { const r = svg.getBoundingClientRect(); return (e.clientY - r.top) * 270 / r.height; };
  const toSvgX = e => { const r = svg.getBoundingClientRect(); return (e.clientX - r.left) * 640 / r.width; };
  svg.addEventListener('pointerdown', e => {
    if (toSvgX(e) > 130) return;
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    st.drag = true; if (st.auto) { st.auto = false; paint(tAuto, false); }
  });
  svg.addEventListener('pointermove', e => { if (st.drag) st.p = Math.max(-1, Math.min(1, (toSvgY(e) - 135) / 95)); });
  const up = () => { st.drag = false; };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  new IntersectionObserver(es => st.visible = es[0].isIntersecting).observe(svg);

  // trace
  const cv = $('#simWave'), N = 600, buf = { v: new Float32Array(N), d: new Float32Array(N), f: new Float32Array(N), i: 0 };
  let cw = 0, ch = 0, cdpr = 1;
  function sizeWave(){ cdpr = Math.min(devicePixelRatio || 1, 2); cw = cv.offsetWidth; ch = cv.offsetHeight; cv.width = cw * cdpr; cv.height = ch * cdpr; }
  sizeWave(); addEventListener('resize', sizeWave);
  function drawWave(){
    const c = cv.getContext('2d'); c.setTransform(cdpr, 0, 0, cdpr, 0, 0); c.clearRect(0, 0, cw, ch);
    const mid = ch * .55, amp = ch * .38;
    c.strokeStyle = '#1c1c1c'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, mid); c.lineTo(cw, mid); c.stroke();
    const line = (arr, col, w) => {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      for (let k = 0; k < N; k++) {
        const x = k / (N - 1) * cw, y = mid - Math.max(-1.2, Math.min(1.2, arr[(buf.i + k) % N])) * amp;
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    };
    line(buf.v, '#6a6a6a', 1.5); line(buf.d, '#ffd60a', 2); line(buf.f, '#f2f2f2', 1.5);
    c.fillStyle = '#6a6a6a'; c.font = '10px "Space Mono", monospace';
    c.fillText('+', 6, mid - amp + 4); c.fillText('−', 6, mid + amp);
  }

  const VMAX = 2.4;
  return {
    tick(dt, live){
      if (!st.visible || !live) return;
      st.t += dt;
      if (st.auto) st.p = Math.sin(st.t * 2.4);
      const raw = (st.p - st.lastP) / Math.max(dt, .001); st.lastP = st.p;
      st.v += (raw - st.v) * Math.min(1, dt * 18);
      const v = st.v / VMAX;                                   // -1..1, + = pull
      const lockA = v > .03, lockB = st.idler && v < -.03;
      const drive = lockA ? v : lockB ? -v : 0;               // always >= 0: one-way output
      if (drive >= st.fw) st.fw = drive; else st.fw = Math.max(0, st.fw - (.18 + .25 * st.fw) * dt);
      st.aR += v * dt * 260; st.aO += drive * dt * 260; st.aF += st.fw * dt * 780;
      if (st.drag) add(.12 * st.fw * st.fw * dt);              // only your pulls feed the page
      if (st.drag && (lockA !== st.lockA || lockB !== st.lockB) && (lockA || lockB)) click({ f: 4600, len: .006, vol: .12 });
      st.lockA = lockA; st.lockB = lockB;

      // draw the model
      const hy = 135 + st.p * 95;
      R.handle.setAttribute('y', hy - 14);
      R.cable.style.strokeDashoffset = (-st.p * 95).toFixed(1);
      R.roller.setAttribute('transform', `rotate(${st.aR.toFixed(1)})`);
      R.gA.setAttribute('transform', `rotate(${(-st.aO * 1.1).toFixed(1)})`);
      R.gO.setAttribute('transform', `rotate(${st.aO.toFixed(1)})`);
      R.gF.setAttribute('transform', `rotate(${(-st.aF * .6).toFixed(1)})`);
      R.gI.setAttribute('transform', st.idler ? `rotate(${(-st.aO * 1.5).toFixed(1)})` : '');
      R.idlerWrap.setAttribute('transform', st.idler ? '' : 'translate(0 -16)');
      R.idlerWrap.style.opacity = st.idler ? 1 : .45;
      [R.laneA, R.boxA, R.lampA, R.txtA].forEach(n => n.classList.toggle(n === R.txtA ? 'lbl-on' : 'on', lockA));
      [R.laneB, R.laneB2, R.boxB, R.lampB, R.txtB].forEach(n => n.classList.toggle(n === R.txtB ? 'lbl-on' : 'on', lockB));
      R.laneF.classList.toggle('on', st.fw > .05);

      buf.v[buf.i] = v; buf.d[buf.i] = drive; buf.f[buf.i] = st.fw; buf.i = (buf.i + 1) % N;
      drawWave();
    }
  };
})();

/* ================= main loop ================= */
let shown = '', lastT = performance.now(), lastDisp = 0;
const fmt = j => j < 10 ? j.toFixed(2) : j < 100 ? j.toFixed(1) : Math.round(j) + '';
function tick(t){
  const dt = Math.min(.05, Math.max(.001, (t - lastT) / 1000)); lastT = t;

  // wheel physics: bearing friction + generator load (P = k·ω²)
  const k = .0035;
  if (!wheel.dragging) wheel.w -= (1.4 + .07 * wheel.w) * dt;
  if (Math.abs(wheel.w) < .05 && !wheel.dragging) wheel.w = 0;
  wheel.w = Math.max(0, Math.min(60, wheel.w));
  wheel.a += wheel.w * dt;
  add(k * wheel.w * wheel.w * dt);
  const rpm = wheel.w * 60 / (Math.PI * 2); wheel.peak = Math.max(wheel.peak, rpm);

  wheel.toothAcc += wheel.w * dt * TEETH / (Math.PI * 2);
  // sound: the whine of a motor being turned by hand
  motor.set(rpm);
  if (wheel.toothAcc >= 1) { wheel.toothAcc = 0; }

  drawWheel(W1, d1); if (mini.classList.contains('show')) drawWheel(W2, d2);
  rect.tick(dt, rectCell.classList.contains('live'));

  // meters
  power += ((recent / dt) - power) * Math.min(1, dt * 5); recent = 0;
  if (bypass) power = Math.max(power, 2);
  const lit = Math.round(Math.min(1, power / 6) * NB);
  barEls.forEach((b, i) => { b.classList.toggle('on', i < lit && i < NB - 4); b.classList.toggle('hot', i < lit && i >= NB - 4); });
  $('#watts').textContent = power < 10 ? power.toFixed(2) : power.toFixed(1);
  $('#joules').textContent = fmt(total); $('#miniJ').textContent = fmt(total) + ' J';
  $('#rpm').textContent = Math.round(rpm) + ' rpm'; $('#peak').textContent = 'peak ' + Math.round(wheel.peak);
  $('#pwrLed').classList.toggle('on', power > .02);
  $('#state').textContent = power > 4 ? 'Full load' : power > .05 ? 'Generating' : total > 0 ? 'Idle · keep going' : 'Unpowered';

  if (t - lastDisp > 200) {
    lastDisp = t;
    const s = fmt(total) + ' J';
    if (s !== shown) { shown = s; dm.show(s, { color: power > .05 ? '#ffd60a' : '#f4f4f4' }); }
  }

  // sections boot in order
  cells.forEach((c, i) => {
    if (c.classList.contains('live')) return;
    const need = +c.dataset.need, prev = i ? +cells[i - 1].dataset.need : 0;
    c.querySelector('.fill').style.width = Math.min(100, Math.max(0, (total - prev) / (need - prev) * 100)) + '%';
    if (total >= need) {
      c.classList.add('live', 'boot'); c.querySelector('h2 .led').classList.add('on');
      online++; $('#online').textContent = `${online} / ${cells.length} online`;
      click({ f: 1400, len: .05, thump: 95, tv: .35 }); setTimeout(() => click({ f: 5000, len: .01, vol: .2 }), 90); buzz(18);
      const fl = $('#flash'); fl.style.transition = 'none'; fl.style.opacity = .35;
      requestAnimationFrame(() => { fl.style.transition = 'opacity .6s'; fl.style.opacity = 0; });
      if (c.id === 'demoCell') { playDemo(); if (KIOSK) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      if (online === cells.length) { $('#cap').textContent = 'all systems online · thanks for the workout'; dm.burst(1.2); }
    }
  });

  const secs = total;   // a 1 W LED uses 1 J per second
  $('#ledTime').textContent = secs < 60 ? `${secs.toFixed(1)} s` : `${Math.floor(secs / 60)} min ${Math.round(secs % 60)} s`;
  $('#resultLine').textContent = `You generated ${fmt(total)} J on this page, enough to run a 1 W LED for that long.`;

  if (KIOSK && total > 0 && t - lastInput > 45000 && wheel.w === 0) { resetAll(); lastInput = t; }
  requestAnimationFrame(tick);
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  dm.layout(); dm.show('0.00 J'); shown = '0.00 J'; d1 = sizeCanvas(W1); d2 = sizeCanvas(W2); requestAnimationFrame(tick);
});
})();
