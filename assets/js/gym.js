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
