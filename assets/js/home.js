/* Homepage only. Loaded after sd.js. */
(() => {
/* ================= EDIT ME ================= */
// The NOW position on the knob: a live countdown to your next milestone.
// date is 'YYYY-MM-DD'. Leave it '' (or let it pass) and the screen shows `after` instead.
const NOW = {
  date: '2026-12-14',                          // RBVP exhibit
  caption: 'rbvp nationals · gym energy module v2',
  tickBelow: 3,                                // days left when the live hh:mm:ss countdown kicks in
  after: ['V2', 'on the bench · gym energy module v2']
};
/* =========================================== */

const $ = s => document.querySelector(s);
const { click, hum, buzz, sound, theme, reduce } = SD;
SD.cursor(); SD.keycaps();

/* ---------- display ---------- */
const dm = SD.DotMatrix($('#dm'), { pitch: W => W < 420 ? 5 : W < 600 ? 6 : 8 });
const cap = $('#cap'), hint = $('#hint');
const timeStr = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const DEVA = { font: '800 {s}px "Noto Sans Devanagari", sans-serif', scale: .78, dy: .16, color: '#ffd60a', th: 100 };
function nowScreen(){
  if (NOW.date) {
    const end = new Date(NOW.date + 'T00:00:00+05:30'), left = Math.floor((end - Date.now()) / 1000);
    if (left > 0) {
      const d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), m = Math.floor(left % 3600 / 60), sec = left % 60;
      const two = n => String(n).padStart(2, '0'), small = innerWidth < 600;
      // far away: just the days
      if (d >= NOW.tickBelow) return [`${d} DAYS`, { color: '#ffd60a' }, `to go · ${NOW.caption}`];
      // close: the live countdown (phones drop the seconds so it stays readable)
      if (d === 0) return [small ? `${two(h)}:${two(m)}` : `${two(h)}:${two(m)}:${two(sec)}`, { color: '#ffd60a' }, `final hours · ${NOW.caption}`];
      return small
        ? [`${d}D ${two(h)}:${two(m)}`, { color: '#ffd60a' }, `days · hrs · min until ${NOW.caption}`]
        : [`${d}D ${two(h)}:${two(m)}:${two(sec)}`, { color: '#ffd60a' }, `days · hrs · min · sec until ${NOW.caption}`];
    }
    if (left > -86400) return ['TODAY', { color: '#ffd60a' }, `today · ${NOW.caption}`];
  }
  return [NOW.after[0], { color: '#ffd60a' }, NOW.after[1]];
}
const MODES = [
  () => lang === 'hi' ? ['शौर्य', DEVA, 'शौर्य · shaurya, in devanagari'] : ['SHAURYA', {}, 'builder · bareilly, india'],
  () => [timeStr(), {}, 'local time in bareilly'],
  () => nowScreen(),
  () => ['HI :)', {}, 'thanks for turning the knob']
];
let mode = 0, lang = 'en', posts = [];
function render(){ const [s, o, c] = MODES[mode](); dm.show(s, o); cap.textContent = c; }

let devaT = null;
function cycleName(){ clearTimeout(devaT); }
setInterval(() => { if (mode === 1) render(); }, 15000);
setInterval(() => { if (mode === 2) render(); }, 1000);   // the countdown ticks every second

/* ---------- knob synth: a note per detent, a chime per mode ---------- */
const synth = (() => {
  let fx = null;
  function bus(){
    const a = SD.audio(); if (!a) return null;
    if (!fx) {
      const input = a.createGain(), out = a.createGain(); out.gain.value = .9;
      const d = a.createDelay(); d.delayTime.value = .19;
      const fb = a.createGain(); fb.gain.value = .3;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      input.connect(out); input.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(out); out.connect(a.destination);
      fx = { a, input };
    }
    return fx;
  }
  function note(f, t0 = 0, vol = .07, len = .45){
    const b = bus(); if (!b) return;
    const a = b.a, t = a.currentTime + t0;
    [['triangle', 1, vol], ['sine', 2, vol * .3]].forEach(([type, m, v]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(b.input); o.start(t); o.stop(t + len + .05);
    });
  }
  const PENT = [0, 2, 4, 7, 9];
  const freq = i => 392 * Math.pow(2, (Math.floor(i / 5) * 12 + PENT[((i % 5) + 5) % 5]) / 12);   // G major pentatonic from G4
  return {
    step: i => note(freq(i), 0, .055, .38),
    chime: m => { const r = freq(m * 3); note(r, 0, .07, .7); note(r * 1.5, .08, .05, .8); note(r * 2, .16, .035, .9); }
  };
})();
const tick = () => { click({ f: 5400, len: .01, vol: .32, thump: 260, tv: .12 }); buzz(5); };

/* ---------- knob with detents ---------- */
const knob = $('#knob'), rot = $('#rot'), modeBtns = [...document.querySelectorAll('#modes button')];
const STOP = [-120, -40, 40, 120];
let ang = STOP[0];
function paintKnob(){ rot.style.transform = `rotate(${ang}deg)`; }
function setMode(m, quiet){
  m = Math.max(0, Math.min(STOP.length - 1, m));
  const changed = m !== mode; mode = m;
  modeBtns.forEach((b, i) => { b.classList.toggle('on', i === mode); b.firstElementChild.classList.toggle('on', i === mode); });
  knob.setAttribute('aria-valuenow', mode + 1);
  render(); cycleName();
  if (!quiet && changed) { click({ f: 2600, len: .03, vol: .4, thump: 120, tv: .3 }); synth.chime(mode); buzz(14); hint.textContent = ['press the yellow one', 'flip a switch', 'poke the dots', 'scroll down ↓'][mode]; }
}
function snapTo(m){ rot.classList.add('snap'); ang = STOP[m]; paintKnob(); setMode(m); }
modeBtns.forEach(b => b.addEventListener('click', () => snapTo(+b.dataset.m)));

let drag = null;
const center = () => { const r = knob.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const angleAt = e => { const [cx, cy] = center(); return Math.atan2(e.clientX - cx, cy - e.clientY) * 180 / Math.PI; };
knob.addEventListener('pointerdown', e => {
  drag = { last: angleAt(e), moved: 0, tick: Math.floor(ang / 15), note: null };
  rot.classList.remove('snap'); knob.setPointerCapture(e.pointerId); e.preventDefault();
});
knob.addEventListener('pointermove', e => {
  if (!drag) return;
  let a = angleAt(e), d = a - drag.last; if (d > 180) d -= 360; if (d < -180) d += 360;
  drag.last = a; drag.moved += Math.abs(d);
  ang = Math.max(-150, Math.min(150, ang + d)); paintKnob();
  const tk = Math.floor(ang / 15);
  if (tk !== drag.tick) { drag.tick = tk; tick(); const ni = Math.floor((tk + 10) / 2); if (ni !== drag.note) { drag.note = ni; synth.step(ni); } }
  let best = 0; STOP.forEach((s, i) => { if (Math.abs(ang - s) < Math.abs(ang - STOP[best])) best = i; });
  if (best !== mode) setMode(best);
});
const release = () => { if (!drag) return; const tap = drag.moved < 4; drag = null; snapTo(tap ? (mode + 1) % STOP.length : mode); };
knob.addEventListener('pointerup', release); knob.addEventListener('pointercancel', release);
knob.addEventListener('wheel', e => { e.preventDefault(); snapTo(Math.max(0, Math.min(STOP.length - 1, mode + Math.sign(e.deltaY)))); }, { passive: false });
knob.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { snapTo(Math.min(STOP.length - 1, mode + 1)); e.preventDefault(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { snapTo(Math.max(0, mode - 1)); e.preventDefault(); }
});

/* ---------- toggle switches ---------- */
const tLight = $('#tLight'), tSound = $('#tSound');
function paintTog(btn, on){ btn.setAttribute('aria-pressed', on); btn.querySelector('.led').classList.toggle('on', on); }
function flip(){ click({ f: 3800, len: .018, vol: .4 }); setTimeout(() => click({ f: 2200, len: .03, thump: 180, tv: .25 }), 35); buzz(10); }
tLight.addEventListener('click', () => { theme.set(!theme.light); paintTog(tLight, theme.light); flip(); });
tSound.addEventListener('click', () => { const v = !sound.on; if (!v) flip(); sound.set(v); if (v) flip(); paintTog(tSound, v); });
paintTog(tLight, theme.light); paintTog(tSound, sound.on);

/* ---------- push: hold to charge, release to fire ---------- */
const push = $('#push'), flash = $('#flash');
let charge = null;
function startCharge(){
  if (charge) return;
  push.classList.add('down', 'charging'); click({ f: 1600, len: .03, thump: 110, tv: .35 }); buzz(15);
  charge = { t0: performance.now(), h: hum(), raf: 0 };
  (function grow(){
    if (!charge) return;
    const k = Math.min(1, (performance.now() - charge.t0) / 1400);
    dm.pull = k; charge.h.set(k); flash.style.opacity = k * .12;
    charge.raf = requestAnimationFrame(grow);
  })();
}
function fire(){
  if (!charge) return;
  const k = Math.min(1, (performance.now() - charge.t0) / 1400);
  cancelAnimationFrame(charge.raf); charge.h.stop(); charge = null;
  push.classList.remove('down', 'charging'); dm.pull = 0;
  dm.burst(.6 + k * 1.8);
  lang = lang === 'en' ? 'hi' : 'en';
  $('#lEn').classList.toggle('on', lang === 'en'); $('#lHi').classList.toggle('on', lang === 'hi');
  setTimeout(() => { if (mode !== 0) snapTo(0); else render(); }, 140);
  click({ f: 900, len: .12 + k * .2, vol: .5, thump: 70 - k * 25, tv: .5 + k * .3 }); buzz(20 + k * 60);
  flash.style.transition = 'none'; flash.style.opacity = .25 + k * .45;
  requestAnimationFrame(() => { flash.style.transition = 'opacity .5s'; flash.style.opacity = 0; });
}
push.addEventListener('pointerdown', e => { e.preventDefault(); push.setPointerCapture(e.pointerId); startCharge(); });
push.addEventListener('pointerup', fire); push.addEventListener('pointercancel', fire);
push.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startCharge(); } });
push.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') fire(); });

/* ---------- easter egg: eight yellow words ---------- */
const PHRASE = 'whaticannotcreateidonotunderstand';
const eggs = [...document.querySelectorAll('.egg')].sort((a, b) => a.dataset.i - b.dataset.i);
let solved = false, buf = '', nextEgg = 0;
function solve(){
  if (solved) return; solved = true;
  eggs.forEach(e => e.classList.add('got'));
  $('#solvedTape').classList.add('show');
  clearTimeout(devaT);
  dm.show('FEYNMAN', { color: '#ffd60a' }); dm.burst(1.4);
  cap.textContent = 'what i cannot create, i do not understand · r. feynman';
  [0, 120, 240].forEach((d, i) => setTimeout(() => click({ f: 1800 + i * 900, len: .05, thump: 140 + i * 60, tv: .3 }), d)); buzz(40);
  flash.style.transition = 'none'; flash.style.opacity = .5;
  requestAnimationFrame(() => { flash.style.transition = 'opacity .8s'; flash.style.opacity = 0; });
  setTimeout(() => { if (mode === 0) { render(); cycleName(); } }, 7000);
  console.log('%c solved %c Feynman left that line on his blackboard. Everything on this page was built, not bought. ', 'background:#ffd60a;color:#111;font-weight:bold', 'color:#999');
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !/[a-z]/i.test(e.key)) return;
  buf = (buf + e.key.toLowerCase()).slice(-PHRASE.length);
  if (buf === PHRASE) solve();
});
eggs.forEach(e => e.addEventListener('click', ev => {
  ev.preventDefault(); ev.stopPropagation();
  if (solved) return;
  const i = +e.dataset.i;
  if (i === nextEgg) {
    nextEgg++; e.classList.add('got'); click({ f: 2400 + i * 260, len: .03, vol: .25 }); buzz(8);
    if (nextEgg === eggs.length) solve();
  } else {
    eggs.forEach(x => x.classList.remove('got')); nextEgg = i === 0 ? 1 : 0;
    if (i === 0) e.classList.add('got');
    click({ f: 500, len: .06, vol: .25 });
  }
}));

/* ---------- latest posts from posts.json (kept fresh by a GitHub Action) ---------- */
fetch('posts.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : []).then(list => {
  if (!Array.isArray(list) || !list.length) return;
  posts = list;
  const ul = $('#logList'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  ul.innerHTML = posts.slice(0, 3).map((p, i) => `<li><a class="row" href="${esc(p.url)}" target="_blank" rel="noopener"><span class="no">${String(i + 1).padStart(2, '0')}</span><span class="n">${esc(p.title)}</span><span class="tag">${esc(p.short || '')}</span><i class="led"></i><span class="d">${esc(p.blurb || '')}</span></a></li>`).join('')
    + `<li><a class="row" href="https://shauryadoesstuff.substack.com" target="_blank" rel="noopener"><span class="no">→</span><span class="n">All posts</span><span class="tag">Substack</span><i class="led"></i></a></li>`;
  ul.querySelectorAll('.row').forEach(r => r.addEventListener('mouseenter', () => click({ f: 6000, len: .006, vol: .08 })));
}).catch(() => {});


/* ---------- small extras ---------- */
document.querySelectorAll('.row').forEach(r => r.addEventListener('mouseenter', () => click({ f: 6000, len: .006, vol: .08 })));
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (/^[1-4]$/.test(e.key)) snapTo(+e.key - 1);
  if (e.code === 'Space' && document.activeElement === document.body) { e.preventDefault(); startCharge(); }
});
addEventListener('keyup', e => { if (e.code === 'Space' && charge) fire(); });

/* ---------- boot ---------- */
Promise.all([
  document.fonts ? document.fonts.ready : 0,
  document.fonts ? document.fonts.load('800 20px "Noto Sans Devanagari"', 'शौर्य') : 0
]).then(() => { dm.layout(); paintKnob(); setMode(0, true); });
console.log('%c SHAURYA शौर्य %c you opened the console. respect. source: github.com/praxis-shaurya ', 'background:#ffd60a;color:#111;font-weight:bold', 'color:#999');
})();
