/* Starter script for a new page. Copy this file, rename it, and load it after sd.js. */
(() => {
/* ================= EDIT ME ================= */
const SCREEN = 'HELLO';                 // what the dot display spells
const SCREEN_COLOR = '#f4f4f4';         // '#ffd60a' for yellow
/* =========================================== */

const $ = s => document.querySelector(s);
SD.cursor();          // the yellow cursor
SD.keycaps();         // makes .key links press down and click

const dm = SD.DotMatrix($('#dm'), { pitch: W => W < 600 ? 6 : 7 });
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  dm.layout();
  dm.show(SCREEN, { color: SCREEN_COLOR });
});

// Other things you can use:
//   dm.burst(1)                     scatter the dots, they spring back
//   SD.click({ f: 3000, len: .03 }) a mechanical click (silent if Sound is off)
//   SD.buzz(10)                     a short vibration on phones
})();
