const $ = id => document.getElementById(id), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const wasm = new Uint8Array(await (await fetch('drone.wasm?v=8e4ffb3502')).arrayBuffer()), PCT = v => Math.round(v / 10);
const env = { expf: Math.exp, exp2f: x => 2 ** x, tanf: Math.tan, powf: Math.pow };
const X = [17.5, 44.1, 70.7, 97.3, 123.9, 150.5, 177.1, 203.6, 230.1, 256.9], PRINTED = [19.25, 40.65, 62.15, 83.55, 104.75, 126.15];

// The panel as printed is 275 x 143. A touch screen stretches it to the room there is and gets bigger knobs.
const touch = matchMedia('(pointer: coarse)'), tablet = matchMedia('(min-height: 501px) and (orientation: landscape) and (pointer: coarse)');
let Y = PRINTED, tall = 143, boxTall = 135, R = 3, F = 3.3;

const COLOR = ['#ffb27d', '#8cc4ff', '#ff9db2', '#cfe08a', '#e3b4ff', '#7fe0cf', '#ffd76a', '#b9c4ff'], ABC = '12345678', NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// The arp's patterns, in colors no bank has
const ARP = ['Arp', ...'up down up/down skip inward pairs build wander scatter random euclid'.split(' ').map(n => 'Arp ' + n)], ARPCOLOR = ['#6a656e', '#20e040', '#ff8c3c', '#00b8ff', '#ff78dc', '#b4a0ff', '#dcdc00', '#ffffa0', '#b0ff00', '#00ffaa', '#70ffff', '#00ccb8'];
const SHAPE = ['Pitch', 'Spread', 'Shape', 'Filter', 'Motion', 'Level'], TAPE = ['Time', 'Repeats', 'Echo', 'Grit', 'Tone', 'Wobble'], ALL = ['Reverb', 'Length', 'Key', 'Filter', 'Drift', 'Volume'];
const VOICE = ['Kick', 'Tom', 'Tom', 'Snare', 'Cymbal', 'Hihat'];
const LXR = ['FM freq,FM amount,Decay,Modulation,Mod decay,Distortion', 'FM freq,FM amount,Decay,Modulation,Filter freq,Resonance', 'Coarse,FM amount,Decay,Modulation,Filter freq,Resonance',
  'Coarse,Osc/noise,Decay,Modulation,Filter freq,Resonance', 'Coarse,Attack,Decay,Slope,Filter freq,Resonance', 'Coarse,Close decay,Open decay,Slope,Filter freq,Resonance']
  .flatMap(r => (r + ',Decimation,Volume,LFO sync,LFO amount').split(','));
const CC = [84,83,51,75,71,103,109,89,51,122, 86,85,53,76,39,45,110,90,52,123, 13,87,55,77,40,46,111,91,53,124, 15,29,57,78,41,47,112,92,54,125, 17,58,59,67,42,48,113,93,55,126, 19,61,62,68,43,49,114,94,56,127];
const colOf = k => k % 10, rowOf = k => k / 10 | 0;
const nameOf = k => colOf(k) === 8 ? 'Tape ' + TAPE[rowOf(k)] : colOf(k) === 9 ? ALL[rowOf(k)] : ABC[colOf(k)] + ' ' + SHAPE[rowOf(k)];
const read = (k, d) => { try { return localStorage.getItem('knobs60.' + k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('knobs60.' + k, v); } catch {} };
const pack = u => btoa(String.fromCharCode(...u));
const now = () => performance.now() >>> 0;

const ui = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env }).exports;
const bytes = (p, n) => new Uint8Array(ui.memory.buffer, p, n);
ui.init();
const factory = bytes(ui.patch(), ui.patchSize()).slice();
const load = (buffer, size, text) => { try { const d = b64(text); if (d.length === size) { bytes(buffer, size).set(d); return true; } } catch {} return false; };
const SIZE = ui.patchSize();                       // sounds of the ten-voice design (sounds, sounds2) no longer fit
load(ui.store(), ui.storeSize(), read('sounds4', ''));
if (load(ui.patchBuffer(), SIZE, read('current4', ''))) ui.restore();
const pos = Array.from({ length: 60 }, (_, k) => ui.value(k));
pos.forEach((p, k) => ui.knob(k, p, now()));
let lxr = false, lxrKnob = 0, channel = 1, node = null, ctx = null, saveTimer = 0;
const turns = [0, 0, 0, 0];
let shown = '', playing = -1;             // playing: the banks whose turn it is in the arp, a bit each

/* the printed LXR faceplate; positions measured from the enclosure drawing. "/" starts a second line */
const PRINT = ['FM/FREQ,FM/AMOUNT,DECAY,MODULATION,MOD/DECAY,DISTORTION,DECIMATION,VOLUME', 'FM/FREQ,FM/AMOUNT,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,FM/AMOUNT,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,',
  'COARSE,OSC~NOISE,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,ATTACK,DECAY,SLOPE,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,CLOSE HH/DECAY,OPEN HH/DECAY,SLOPE,FILTER/FREQ,RESONANCE,DECIMATION,']
  .flatMap(row => (row + ',LFO/SYNC,LFO/AMOUNT').split(','));
const INK = '#1b1518', TYPE = 'font-family="Jost,Futura,sans-serif" letter-spacing=".22"';
const tag = (x, y, w, t) => `<rect x="${x - w / 2}" y="${y - 2.35}" width="${w}" height="4.7" fill="${INK}"/><text x="${x + .1}" y="${y + 1.15}" font-size="3.3" font-weight="600" text-anchor="middle" fill="#fff" ${TYPE}>${t}</text>`;
const print = (k, t, halo) => t.split('/').map((line, i) => `<text x="${X[k % 10] + .3}" y="${Y[k / 10 | 0] + R + 5.6 + i * 3.6}" font-size="${F}" font-weight="500" text-anchor="middle" fill="${INK}" ${TYPE}${halo ? ' stroke="#f4f1ec" stroke-width="2" stroke-linejoin="round" paint-order="stroke"' : ''}>${line.replace('~', '/')}</text>`).join('');
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// A framed field of speckles, drawn fresh rather than traced
function speckled(id, x, y, w, h, density = .23) {
  let d = '';
  for (let i = w * h * density | 0; i--;) {
    const px = x + rnd() * w, py = y + rnd() * h, a = rnd() * 6.3, n = .6 + rnd() * .9;
    d += `M${px.toFixed(1)} ${py.toFixed(1)}q${(n * Math.cos(a + .6)).toFixed(1)} ${(n * Math.sin(a + .6)).toFixed(1)} ${(2 * n * Math.cos(a)).toFixed(1)} ${(2 * n * Math.sin(a)).toFixed(1)}`;
  }
  const box = `x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"`;
  return `<clipPath id="${id}"><rect ${box}/></clipPath><path d="${d}" clip-path="url(#${id})" fill="none" stroke="${INK}" stroke-width=".5" stroke-linecap="round"/><rect ${box} fill="none" stroke="${INK}" stroke-width="1"/>`;
}
const title = (x, t, y = 8.5) => `<text x="${x}" y="${y}" font-size="4.2" font-weight="600" text-anchor="middle" fill="${INK}" ${TYPE}>${t}</text>`;
function lxrPlate() {
  return title(155.7, '60 KNOBS v1.5') + speckled('pill', 192.8, 8.5, 20.8, tall - 13.9) + VOICE.map((v, i) => tag(243.4, Y[i], 15.8, v.toUpperCase())).join('')
    + PRINT.map((t, k) => t && print(k, t, k === 7)).join('');
}
// Same print style, divided for the drone: a speckled frame for each bank's column, headed by a black tag,
// and two plain framed columns for the tape and the whole instrument
function dronePlate() {
  return title(137.5, '60 KNOBS DRONE', 5.4) + X.map((x, c) => {
    const box = `x="${x - 11.6}" y="10.6" width="23.2" height="${tall - 14.8}" rx="11.6"`;
    return (c < 8 ? speckled('v' + c, x - 11.6, 10.6, 23.2, tall - 14.8, .13) : `<rect ${box} fill="none" stroke="${INK}" stroke-width="1"/>`)
      + (c < 8 ? tag(x, 9.4, 6.4, ABC[c]) : tag(x, 9.4, c === 8 ? 13 : 10, c === 8 ? 'TAPE' : 'ALL'));
  }).join('') + pos.map((_, k) => { const x = X[colOf(k)], y = Y[rowOf(k)], c = colOf(k), t = (c === 8 ? TAPE : c === 9 ? ALL : SHAPE)[rowOf(k)].toUpperCase();
    return (c < 8 ? `<rect x="${x - Math.max(9.4, R + 2)}" y="${y - R - 1.6}" width="${Math.max(18.8, 2 * R + 4)}" height="${2 * R + (rowOf(k) < 5 ? 9.6 : 9)}" rx="4.6" fill="#f4f1ec"/>` : '') + print(k, t); }).join('');
}
const plates = {};                                 // drawn once each

/* drawing: 1 unit = 1 mm */
const label = (x, y, t, size = 3.1, more = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#1b1518" ${more}>${t}</text>`;
const cap = (r, id) => `<circle r="${r}" cy=".6" fill="#0003"/><circle class="cap" r="${r}" fill="#211d21" stroke="#3d363b" stroke-width=".35"/><circle r="${r * .74}" fill="#2f292e"/><g id="${id}"><rect x="${-r * .1 - .1}" y="${-r * .95}" width="${r * .2 + .2}" height="${r * .8}" rx=".3" fill="#fff"/></g>`;
const button = (id, x, y, r, t, name, at = r + 4.6) => `<g class="btn" id="${id}" role="button" tabindex="0" aria-label="${name}" transform="translate(${x} ${y})"><rect x="${-r - 2.2}" y="${-r - 1.5}" width="${2 * r + 4.4}" height="${2 * r + 7}" fill="#f4f1ec" opacity="0"/><circle r="${r + .9}" fill="#0002"/><circle class="cap" r="${r}" fill="#e9e4dd" stroke="#b9b1a8" stroke-width=".4"/></g><text x="${x}" y="${y + at}" font-size="3.4" text-anchor="middle" fill="#1b1518" font-weight="600" letter-spacing=".22">${t.toUpperCase()}</text>`;
// The display with its controls below it, or beside it on a tablet
function buildBox() {
  const s = $('box'), bankName = j => 'Bank ' + ABC[j];
  const enc = (i, x, y, r) => `<g class="enc" id="enc${i}" role="slider" tabindex="0" aria-label="Encoder ${i + 1}" aria-valuenow="0" transform="translate(${x} ${y})"><circle r="${r + 2}" fill="transparent"/>${cap(r, 'pe' + i)}</g>`;
  const row = [['voicesB', 'Voices', 'Voices: tune them with the top four rows'], ['presetsB', 'Presets', 'Presets: load and save'], lxr ? ['modeB', 'Drone', 'Back to the drone'] : ['arpB', 'Arp', 'Arp: play the banks in turn']];
  let h;
  if (tablet.matches) {
    s.setAttribute('viewBox', '0 0 273 48');
    h = '<rect width="107" height="48" rx="4" fill="#000"/><rect id="oled" x="2.1" y="1" width="102.7" height="46"/>'
      + `<path d="M116 23.6H270" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>` + tag(193, 23.6, 31, 'BANK SELECT');
    for (let i = 0; i < 4; i++) h += enc(i, 124 + i * 21, 10, 9);
    row.forEach(([id, t, name], i) => h += button(id, 214 + i * 23, 7.4, 5.8, t, name));
    for (let j = 0; j < 8; j++) h += button('bank' + j, 121 + j * 20.6, 34.4, 6, ABC[j], bankName(j));
  } else {
    const more = boxTall - 135, big = Math.min(2.6, more * .07);
    s.setAttribute('viewBox', '0 0 100 ' + boxTall);
    h = '<rect width="100" height="44.8" rx="4" fill="#000"/><rect id="oled" x="2" y=".9" width="96" height="43"/>'
      + `<path d="M7.5 ${70.3 + more * .36}H92.5" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>` + tag(50, 70.3 + more * .36, 31, 'BANK SELECT');
    for (let i = 0; i < 4; i++) {
      const x = 13.5 + i * 24.3;
      h += enc(i, x, 55.5 + more * .16, 8 + big);
      for (const j of [i, i + 4]) h += button('bank' + j, x, j < 4 ? 82.5 + more * .5 : 102 + more * .72, 6 + big, ABC[j], bankName(j));
    }
    row.forEach(([id, t, name], i) => h += button(id, 18 + i * 32, 123.5 + more * .92, 6 + big, t, name));
  }
  s.innerHTML = h; shown = '';
}
// How tall the drawings may be here, in their own units
function room() {
  const fit = (id, wide, least, most) => { const b = $(id).getBoundingClientRect(); return b.width && touch.matches && $('size').value !== 'real' ? Math.round(Math.max(least, Math.min(most, wide * b.height / b.width))) : least; };
  return [fit('wrap', 275, 143, 200), fit('band', 100, 135, 200)];
}
function measure() {
  [tall, boxTall] = room();
  const big = touch.matches && $('size').value !== 'real';
  R = big ? Math.max(3, Math.min(lxr ? 5 : 8.4, (tall - (lxr ? 98 : 79.6)) / 12)) : 3;
  F = big && !lxr ? 3.9 : 3.3;
  Y = big ? PRINTED.map((_, i) => 16.25 + R + i * (tall - 2 * R - 30.1) / 5) : PRINTED;
}
function build() {
  measure();
  const s = $('unit');
  s.setAttribute('viewBox', '0 0 275 ' + tall);
  let h = `<rect x=".5" y=".5" width="274" height="${tall - 1}" rx="2" fill="#f4f1ec" stroke="${INK}"/>`;
  const plate = (lxr ? 'lxr' : 'drone') + tall + touch.matches + $('size').value;
  h += plates[plate] ??= lxr ? lxrPlate() : dronePlate();
  for (let k = 0; k < 60; k++) {
    const x = X[k % 10], y = Y[k / 10 | 0], name = lxr ? LXR[k] : nameOf(k);
    h += `<g data-k="${k}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-label="${name}" transform="translate(${x} ${y})"><circle r="${Math.max(9.4, R + 3)}" fill="transparent"/><circle r="${R + 1}" fill="#d8d3cc"/>${cap(R, 'p' + k)}<g id="d${k}"><circle cy="${-Math.min(R + 2.7, 10.6)}" r=".95" fill="#e8451f"/></g></g>`;
  }
  buildBox();
  s.innerHTML = h; shown = '';
  paint();
}

/* display: the same drawing the box will do from the data the Teensy sends */
const str = (what, i = 0) => { const m = new Uint8Array(ui.memory.buffer); let p = ui.text(what, i), s = ''; while (m[p]) s += String.fromCharCode(m[p++]); return s; };
function oled() {
  ui.look();
  const N = ui.number, mode = N(0, 0), bank = N(1, 0), E = [0, 1, 2, 3], touched = str(2), message = lxr ? '' : str(4);
  let enc = E.map(i => [str(0, i), str(1, i), N(2, i)]);
  if (lxr) enc = [['Channel', '' + channel, -1], ['', '', -1], ['', '', -1], ['Volume', '' + PCT(ui.value(59)), ui.value(59)]];
  const key = JSON.stringify([ui.solo(), N(14, 0), N(15, 0), lxr, lxrKnob, lxr && pos[lxrKnob], mode, bank, touched, str(3), N(3, 0), N(4, 0), N(5, 0), message, enc, N(6, 0), pack(patch()), fontReady, playing]);
  if (key === shown) return;
  shown = key; lastOled = performance.now();
  const c = $('zoom'), g = c.getContext('2d');
  const T = (t, x, y, size, color = '#fff', align = 'left', weight = 500) => { g.font = `${weight} ${size}px Jost, Futura, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y); };
  const bar = (x, y, w, h, v, color) => { g.fillStyle = '#2c2a2e'; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, w * v / 1000, h); };
  g.fillStyle = '#000'; g.fillRect(0, 0, 536, 240);
  let said;
  const arp = N(14, 0);
  if (!lxr && N(15, 0) && mode !== 2) T('Voices on', ui.solo() < 0 ? 14 : 90, 19, 19, '#fff');
  if (!lxr && ui.solo() >= 0) T('Solo ' + ABC[ui.solo()], 14, 20, 21, COLOR[ui.solo()], 'left', 700);
  if (!lxr) T(ARP[arp], 526, 21, 23, ARPCOLOR[arp], 'right', arp ? 700 : 500);
  if (lxr) {
    const v = Math.min(127, pos[lxrKnob] * 1023 / 1000 >> 3), n = lxrKnob % 10 === 8, val = n ? v * 11 / 127 | 0 : v;
    said = `${VOICE[lxrKnob / 10 | 0]} ${LXR[lxrKnob]} ${val}`;
    T('LXR', 14, 34, 26, '#fff', 'left', 600); T(`${n ? 'NRPN' : 'CC'} ${CC[lxrKnob]}`, 522, 34, 24, '#bbb', 'right');
    T(VOICE[lxrKnob / 10 | 0] + ' ' + LXR[lxrKnob], 14, 88, 34); T(val, 522, 100, 60, '#fff', 'right', 600); bar(14, 122, 508, 14, n ? v : v * 1000 / 127, '#fff');
  } else if (touched) {
    const b = N(12, 0), wait = N(5, 0), tint = b < 0 ? '#fff' : COLOR[b];
    said = `${touched} ${str(3)}`;
    T(touched, 14, 56, 38, tint, 'left', 600); T(str(3), 522, 76, 60, '#fff', 'right', 600);
    bar(14, 96, 508, 18, N(4, 0), wait ? '#77727a' : tint);
    if (wait) { g.fillStyle = '#fff'; g.fillRect(12 + 508 * N(3, 0) / 1000, 88, 5, 34); T(`Turn ${N(3, 0) < N(4, 0) ? 'right' : 'left'} to take over`, 14, 148, 24, '#fff'); }
  } else if (mode === 3) {
    said = 'Presets';
    T('Presets', 14, 34, 26, '#fff', 'left', 600);
    for (let i = 0; i < 16; i++) { const x = 14 + i % 8 * 64, y = 48 + (i >> 3) * 50, on = i === N(6, 0), full = N(7, i);
      g.fillStyle = on ? '#fff' : full ? '#4a464d' : '#1d1b1f'; g.fillRect(x, y, 58, 43); T(i + 1, x + 29, y + 31, 25, on ? '#000' : full ? '#fff' : '#8b858e', 'center', 600); }
  } else {
    // Eight banks, four bars each: the voices as they sound now, with the bank's note above
    const tuning = mode === 2;
    said = tuning ? 'Voices, bank ' + ABC[bank] : bank < 0 ? 'Home' : 'Bank ' + ABC[bank];
    [...ABC].forEach((name, b) => { const x = 14 + b * 64.5, lit = ui.solo() >= 0 ? b === ui.solo() : arp && playing >= 0 && bank < 0 ? playing >> b & 1 : bank < 0 || bank === b, note = Math.round(N(13, b) / 100);
      g.globalAlpha = lit ? 1 : .45;
      if (bank === b) { g.fillStyle = '#2c2a2e'; g.fillRect(x - 5, 24, 62, 142); }
      T(name, x, 48, 25, COLOR[b], 'left', 600); const n = NOTES[note % 12] + (note / 12 - 1 | 0); T(n, x + 53, 48, n.length > 3 ? 14 : n.length > 2 ? 16 : 19, '#bbb', 'right');
      for (let v = 0; v < 4; v++) { const h = Math.max(2, 98 * N(10, b * 4 + v) / 1000 * N(8, b) / 1000); g.fillStyle = COLOR[b]; g.fillRect(x + v * 13.5, 160 - h, 11, h); }
      g.globalAlpha = 1; });
    if (tuning) { g.fillStyle = '#fff'; g.fillRect(14, 56, 508, 25); T('Top four rows tune the voices', 268, 75, 19, '#000', 'center', 600); }
  }
  if (message) { g.fillStyle = '#fff'; g.fillRect(0, 126, 536, 40); T(message, 268, 154, 25, '#000', 'center', 600); said = message; }
  g.fillStyle = '#3a373d'; g.fillRect(0, 172, 536, 2);
  // Home and bank screens share one row of legends, always in the same places: lit when the knob has that job
  const legends = !lxr && mode < 2 ? [['Scale', 'Osc'], ['Speed', 'Echo'], ['Fade', 'Width'], mode === 1 && enc[3][0] ? ['Hits', 'Steps'] : ['Tempo', 'Swing']] : null;
  enc.forEach(([name, value, amount], i) => { const x = 14 + i * 129;
    if (legends) legends[i].forEach((t, n) => T(t, x + n * 62, 194, 19, t === name ? '#fff' : '#6a656e')); else T(name, x, 194, 19, '#bbb'); g.font = '600 27px Jost, Futura, sans-serif'; T(value, x, 224, Math.min(27, 27 * 114 / Math.max(1, g.measureText(value).width)), '#fff', 'left', 600); if (amount >= 0) bar(x, 231, 116, 5, amount, '#fff'); });
  c.setAttribute('aria-label', 'Display: ' + said + (arp && !lxr ? ', ' + ARP[arp] : '') + '. ' + enc.filter(e => e[0]).map(e => e[0] + ' ' + e[1]).join(', '));
}
let fontReady = false;
document.fonts?.load('600 20px Jost').then(() => { fontReady = true; oled(); }, () => {});
const angle = p => p * .3 - 150;
// Drawing is held to once per screen refresh, and touches only what changed, to leave slow devices time for the sound
let due = 0, lastOled = 0;
function draw() { due ||= requestAnimationFrame(paint); }
const put = (el, name, v) => { v = String(v); if (el.getAttribute(name) !== v) el.setAttribute(name, v); };
// A bank's button, the ring around its column and the tag on it take its color while it is open or has its turn in the arp
function light() {
  ui.look();
  const solo = lxr ? -1 : ui.solo(), chosen = lxr ? -1 : solo >= 0 ? solo : ui.number(1, 0), turn = lxr || !ui.number(14, 0) ? -1 : playing;
  for (let b = 0; b < 8; b++) {
    const on = b === chosen || (turn >= 0 && !!(turn >> b & 1));
    const cap = document.querySelector(`#bank${b} .cap`);
    put(cap, 'fill', on ? COLOR[b] : '#e9e4dd');
    $('glows').children[b]?.classList.toggle('on', on);
  }
}
function paint() {
  cancelAnimationFrame(due); due = 0;
  for (let k = 0; k < 60; k++) {
    const g = $('p' + k), v = ui.value(k), dot = !lxr && !ui.caught(k);
    put(g, 'transform', `rotate(${angle(pos[k])})`);
    put($('d' + k), 'transform', `rotate(${angle(v)})`); $('d' + k).style.display = dot ? '' : 'none';
    put(g.parentNode, 'aria-valuenow', Math.round(pos[k] / 10));
  }

  turns.forEach((t, i) => $('pe' + i).setAttribute('transform', `rotate(${t * 18})`));
  ui.look();
  light();
  put(document.querySelector('#voicesB .cap'), 'fill', !lxr && ui.number(15, 0) ? INK : '#e9e4dd');
  put(document.querySelector(lxr ? '#modeB .cap' : '#arpB .cap'), 'fill', lxr ? INK : ui.number(14, 0) ? ARPCOLOR[ui.number(14, 0)] : '#e9e4dd');
  if (!touch.matches || performance.now() - lastOled > 90) oled();     // the timer below catches up
}

/* sound: a second copy of the engine, fed with the current settings. A worker makes it a little ahead of time, so a
   busy moment does not leave a gap; if a gap still happens, it works further ahead. Then either
   - tablets: finished pieces are scheduled with the browser, and no code of ours runs while they play. Safari fetches
     sound 128 samples at a time, and on an older iPad an audio worklet misses that whenever the screen is touched; or
   - phones and computers: an audio worklet plays them, which answers faster. Without a worker it makes the sound itself. */
const engineCode = `const env={expf:Math.exp,exp2f:x=>2**x,tanf:Math.tan,powf:Math.pow};
function engine(wasm,patch){const x=new WebAssembly.Instance(new WebAssembly.Module(wasm),{env}).exports;x.init();
const put=d=>{new Uint8Array(x.memory.buffer,x.patchBuffer(),d.length).set(d);x.apply()};put(patch);
return{put,step:x.step,render(l,r,at){const f=new Float32Array(x.memory.buffer,x.render(),256);l.set(f.subarray(0,128),at);r.set(f.subarray(128),at)}}}`;
const PIECE = 512;
const workerCode = engineCode + `
let e,far,P,last=0;const turns=[],used=[];
onmessage=({data:d})=>{if(!d.wasm){turns.push([performance.now(),d]);if(turns.length>500)turns.shift();return}
e=engine(d.wasm,d.patch);P=d.piece;far=d.far;far.onmessage=({data:{need,back}})=>{used.push(...back);const now=performance.now();
for(let i=1;i<=need;i++){let p;while(turns.length&&turns[0][0]<=last+(now-last)*i/need)p=turns.shift()[1];if(p)e.put(p);
const a=used.pop()||new Float32Array(2*P+1),l=a.subarray(0,P),r=a.subarray(P);for(let k=0;k<P;k+=128)e.render(l,r,k);a[2*P]=e.step();far.postMessage(a,[a.buffer])}last=now}}`;
const processor = engineCode + `
registerProcessor('drone',class extends AudioWorkletProcessor{constructor(o){super();const p=o.processorOptions;
Object.assign(this,{wasm:p.wasm,patch:p.patch,ahead:p.ahead,ready:[],asked:0,at:0,on:false,begun:false,waited:0,gain:0,l:0,r:0,step:-1,far:null,near:null,used:[],window:0,low:1e15,before:null,called:0});
this.port.onmessage=({data:d})=>{if(d.far){this.far=d.far;d.far.onmessage=m=>{this.asked--;this.ready.push(m.data)}}else if(d.alone)this.alone();else{this.patch=d;if(this.near)this.near.put(d)}}}
turn(n){if(n!==this.step)this.port.postMessage({step:this.step=n})}
alone(){if(!this.near&&!this.begun){this.near=engine(this.wasm,this.patch);this.port.postMessage(0)}}
// If the device could not play in time, its clock falls behind the wall clock for good
watch(){const w=Date.now(),lag=w-currentTime*1000;if(w-this.called>500){this.before=null;this.low=1e15;this.window=w}this.called=w;
if(lag<this.low)this.low=lag;if(w-this.window>1000){if(this.before!==null&&this.low-this.before>8)this.port.postMessage({late:1});this.before=this.low;this.low=1e15;this.window=w}}
process(i,[o]){this.watch();const L=o[0],R=o[1]||o[0];if(this.near){this.near.render(L,R,0);this.turn(this.near.step());return true}
const need=this.ahead-this.ready.length-this.asked;if(this.far&&need>0){this.asked+=need;this.far.postMessage({need,back:this.used},this.used.map(a=>a.buffer));this.used=[]}
if(!this.on){if(this.ready.length>=this.ahead)this.on=this.begun=true;else if(!this.begun&&++this.waited>1000)this.alone()}
if(this.on&&!this.ready.length){this.on=false;this.gain=0;this.ahead=Math.min(40,Math.ceil(this.ahead*1.6));this.port.postMessage(this.ahead)}
if(this.on){const a=this.ready[0],n=this.at;if(!n)this.turn(a[${2 * PIECE}]);for(let k=0;k<128;k++){if(this.gain<1)this.gain=Math.min(1,this.gain+.004);L[k]=a[n+k]*this.gain;R[k]=a[n+k+${PIECE}]*this.gain}
this.l=L[127];this.r=R[127];this.at+=128;if(this.at>=${PIECE}){this.at=0;this.used.push(this.ready.shift())}}
else for(let k=0;k<128;k++){L[k]=this.l*=.98;R[k]=this.r*=.98}
return true}})`;
let gaps = 0, ahead = 0, late = 0;
function report() { $('gaps').textContent = ctx && lead ? `Scheduled ${Math.round(lead * 1000)} ms ahead. Gaps: ${gaps}.` : !ctx ? 'Turn the sound on to see this.' : ahead ? `Prepared ${Math.round(ahead * PIECE / 44.1)} ms ahead. Gaps: ${gaps}. Interruptions: ${late}.` : `Made on the spot: this browser cannot prepare it ahead. Interruptions: ${late}.`; }
const patch = () => bytes(ui.patch(), ui.patchSize()).slice(), live = () => bytes(ui.live(), ui.liveSize()).slice();   // live: with the arp
let send = () => {}, lead = 0;                     // lead: seconds scheduled ahead, 0 when the worklet plays
const file = code => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
function schedulePieces() {
  const SIZE = 2048, RATE = 44100, link = new MessageChannel(), far = link.port1;
  if (ctx.sampleRate !== RATE) throw 'rate';
  const worker = new Worker(file(workerCode)), out = ctx.createGain();
  let next = 0, asked = 0, back = [], begun = false;
  const ahead = () => next - ctx.currentTime * RATE;
  const feed = () => {
    const need = Math.ceil((lead * RATE - Math.max(0, ahead())) / SIZE) - asked;
    if (need > 0) { asked += need; far.postMessage({ need, back }, back.map(a => a.buffer)); back = []; }
  };
  return new Promise((done, fail) => {
    const giveUp = () => { if (!begun) { clearInterval(timer); worker.terminate(); lead = 0; fail('no worker'); } };
    const timer = setInterval(feed, 40), late = setTimeout(giveUp, 2500);
    worker.onerror = giveUp;
    far.onmessage = ({ data }) => {
      asked--;
      if (ahead() < 400) {                           // the first piece, or it ran dry: leave room and start again
        if (begun) { gaps++; lead = Math.min(1, lead * 1.5); }
        next = Math.ceil(ctx.currentTime * RATE) + 4096;
      }
      const piece = ctx.createBuffer(2, SIZE, RATE), play = ctx.createBufferSource(), at = next / RATE, step = data[2 * SIZE];
      piece.copyToChannel(data.subarray(0, SIZE), 0); piece.copyToChannel(data.subarray(SIZE, 2 * SIZE), 1);
      play.buffer = piece; play.connect(out); play.onended = () => play.disconnect(); play.start(at);
      next += SIZE; back.push(data);
      if (step !== playing) setTimeout(() => { if (step !== playing) { playing = step; light(); oled(); } }, Math.max(0, (at - ctx.currentTime) * 1000));
      if (!begun) { begun = true; clearTimeout(late); send = p => worker.postMessage(p); send(live()); done(out); }
    };
    lead = .28;
    worker.postMessage({ wasm, patch: live(), piece: SIZE, far: link.port2 }, [link.port2]);
    feed();
  });
}
async function start() {
  // Music, not a sound effect: an iPhone then plays it in silent mode too (Safari 16.4 and later)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100, latencyHint: touch.matches ? 'playback' : 'interactive' });
  fader = ctx.createGain(); fader.gain.value = 0; fader.connect(ctx.destination);
  if (tablet.matches) try { await ctx.resume(); node = await schedulePieces(); node.connect(fader); return; } catch {}
  try {
    await ctx.audioWorklet.addModule(file(processor));
    ahead = touch.matches ? 12 : 6;
    let worker = null;
    node = new AudioWorkletNode(ctx, 'drone', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm, patch: live(), ahead } });
    node.port.onmessage = ({ data }) => { if (data.step !== undefined) { playing = data.step; light(); oled(); } else if (data.late) late++; else if ((ahead = data)) gaps++; else { worker = null; node.port.postMessage(live()); } };
    const alone = () => { worker = null; ahead = 0; node.port.postMessage({ alone: true }); };
    send = p => (worker || node.port).postMessage(p);      // the thread that plays is left alone
    try {
      worker = new Worker(file(workerCode)); worker.onerror = alone;
      const link = new MessageChannel();
      worker.postMessage({ wasm, patch: live(), piece: PIECE, far: link.port1 }, [link.port1]);
      node.port.postMessage({ far: link.port2 }, [link.port2]);
    } catch { alone(); }
  } catch (e) {                                   // browsers that refuse the worklet: render on the page itself
    const x = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env }).exports; x.init();
    send = d => { new Uint8Array(x.memory.buffer, x.patchBuffer(), d.length).set(d); x.apply(); };
    send(live());
    node = ctx.createScriptProcessor(4096, 0, 2);
    node.onaudioprocess = e => { const l = e.outputBuffer.getChannelData(0), r = e.outputBuffer.getChannelData(1);
      for (let i = 0; i < 4096; i += 128) { const f = new Float32Array(x.memory.buffer, x.render(), 256); l.set(f.subarray(0, 128), i); r.set(f.subarray(128), i); } };
  }
  node.connect(fader);
}
let fader = null, switching = false, sounding = false, stopTimer = 0;
function fade(to, slow = .05) { const g = fader.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, slow); }
async function toggleSound() {
  const b = $('sound');
  if (switching) return sounding;
  switching = true;
  clearTimeout(stopTimer);
  try {
    if (sounding) {
      // Fade first and stop well after: a device plays what it has queued, and can go on repeating the last moment
      sounding = false; fade(0); stopTimer = setTimeout(() => ctx.suspend(), 1500);
    } else { if (!ctx) await start(); await ctx.resume(); fade(1, .6); sounding = ctx.state === 'running'; }
  } catch (e) { ctx = null; sounding = false; }
  switching = false;
  b.textContent = sounding ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', sounding);
  return sounding;
}
$('sound').onclick = toggleSound;

/* start screen and sheets */
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const from = b.closest('.sheet'); from?.close(); $(b.dataset.open).showModal(); $(b.dataset.open).scrollTop = 0; });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('.sheet').forEach(d => d.onclick = e => { if (e.target === d && (e.clientX < d.getBoundingClientRect().left || e.clientX > d.getBoundingClientRect().right)) d.close(); });
$('cover').addEventListener('cancel', e => e.preventDefault());
let failed = false;
$('on').onclick = async () => {
  if (!failed && !await toggleSound()) { failed = true; $('note').textContent = 'Sound could not start in this browser. The controls still work.'; $('on').textContent = 'Go on without sound'; return; }
  $('cover').close();
};
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () => { $('menu').close(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape'))).catch(() => {}); };
let sure = 0;
$('copy').onclick = async () => {
  const text = '60K:' + pack(live()), done = t => { $('copy').textContent = t; setTimeout(() => $('copy').textContent = 'Copy my settings', 4000); };
  try { await navigator.clipboard.writeText(text); done('Copied: now paste it'); }
  catch { const c = $('code'); c.hidden = false; c.value = text; c.focus(); c.select(); done('Copy the text below'); }
};
$('erase').onclick = () => {
  if (Date.now() - sure > 4000) { sure = Date.now(); $('erase').textContent = 'Press again to erase all 16'; setTimeout(() => $('erase').textContent = 'Erase my presets', 4000); return; }
  sure = 0; bytes(ui.store(), ui.storeSize()).fill(0); changed(); $('erase').textContent = 'Erased';
};

function changed() {
  draw(); send(live());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { write('current4', pack(patch())); write('sounds4', pack(bytes(ui.store(), ui.storeSize()))); }, 300);
}
function setKnob(k, p) {
  p = Math.max(0, Math.min(1000, Math.round(p)));
  if (p === pos[k]) return;
  pos[k] = p;
  if (lxr) { lxrKnob = k; draw(); } else { ui.knob(k, p, now()); changed(); }
}
function setMode(on) {
  if (!on) { pos.forEach((p, k) => syncPosition(k, p)); }
  lxr = on; build(); placeGlows(); $('plate').textContent = on ? 'Back to the drone' : 'Show the LXR panel';
}
// Record where the knobs ended up in LXR mode without letting them change the drone
function syncPosition(k, p) { const keep = patch(); ui.knob(k, p, now()); bytes(ui.patchBuffer(), keep.length).set(keep); ui.restore(); }
function turn(i, n) {
  turns[i] += n;
  if (lxr && i < 3) { if (!i) channel = Math.max(1, Math.min(16, channel + n)); draw(); return; }
  if (lxr) ui.volume(n); else ui.turn(i, n, now()); changed();
}
function push(i) { if (!lxr) { ui.push(i, now()); changed(); } }
function press(id) {
  if (id === 'modeB') return setMode(!lxr);
  if (lxr) return;
  if (id === 'arpB') { ui.arpButton(now()); return changed(); }
  if (id === 'presetsB') ui.presetsButton(now()); else if (id === 'voicesB') ui.voicesButton(now()); else ui.bankButton(+id[4], now());
  changed();
}

// Keys 1-8 are the bank buttons. Held, the bank plays alone until the key is let go, and the mouse is free for the knobs.
// A tap acts when the key comes up, so a hold does not open and close the page on the way
const HOLD_MS = 700, keyed = {};
function solo(b) { if (!lxr && ui.solo() !== b) { ui.setSolo(b, now()); changed(); } }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const b = '12345678'.indexOf(e.key);
  if (b < 0 || e.repeat || keyed[b]) return;
  keyed[b] = setTimeout(() => { keyed[b] = -1; solo(b); }, HOLD_MS);
});
addEventListener('keyup', e => {
  const b = '12345678'.indexOf(e.key), t = keyed[b];
  if (b < 0 || !t) return;
  delete keyed[b];
  if (t !== -1) { clearTimeout(t); press('bank' + b); } else if (ui.solo() === b) solo(-1);
});
addEventListener('blur', () => { for (const b in keyed) { clearTimeout(keyed[b]); delete keyed[b]; } solo(-1); });

// Pixels of drag for one step: far for a list of choices, short for a level
function stepOf(i) { ui.look(); const mode = ui.number(0, 0); return lxr ? (i ? 12 : 30) : mode === 0 && i === 3 ? (str(0, 3) === 'Swing' ? 12 : 5) : ((mode === 0 && i < 2) || mode === 3 || (mode === 1 && i % 3 === 0)) ? 34 : 12; }
let drag = null;
const unit = $('unit'), listen = (type, f, o) => { for (const s of [unit, $('box')]) s.addEventListener(type, f, o); };
listen('pointerdown', e => {
  const k = e.target.closest('[data-k]'), enc = e.target.closest('.enc'), btn = e.target.closest('.btn');
  if (!k && !enc && !btn) return;
  e.preventDefault(); (k || enc || btn).focus({ preventScroll: true });
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = { k: k ? +k.dataset.k : -1, enc: enc ? +enc.id[3] : -1, btn: btn?.id, y: e.clientY, x: e.clientX, at: k ? pos[+k.dataset.k] : 0, moved: false };
});
const follow = e => {
  if (!drag) return;
  const d = (drag.y - e.clientY) + (e.clientX - drag.x);
  if (Math.abs(d) > 3) drag.moved = true;
  if (drag.k >= 0) { drag.at = Math.max(0, Math.min(1000, drag.at + d * (e.shiftKey ? 1 : 5))); setKnob(drag.k, drag.at); drag.y = e.clientY; drag.x = e.clientX; }
  else if (drag.enc >= 0) { const n = Math.trunc(d / stepOf(drag.enc)); if (n) { drag.stepped = true; turn(drag.enc, n); drag.y = e.clientY; drag.x = e.clientX; } }
};
listen('pointermove', follow);
const end = e => {
  if (!drag) return;
  if (e.type === 'pointerup') follow(e);             // a quick swipe can end between two moves
  const d = drag; drag = null;
  if (e.type === 'pointercancel') return;
  if (d.enc >= 0 && !d.stepped && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) push(d.enc);     // fingers wobble
  if (d.btn) press(d.btn);
};
listen('pointerup', end); listen('pointercancel', end);
let wheel = 0;
listen('wheel', e => {
  const k = e.target.closest('[data-k]'), enc = e.target.closest('.enc');
  if (!k && !enc) return;
  e.preventDefault();
  if (k) setKnob(+k.dataset.k, pos[+k.dataset.k] - e.deltaY * (e.shiftKey ? .1 : .6));
  else { const size = stepOf(+enc.id[3]) > 20 ? 90 : 40; wheel -= e.deltaY; const n = Math.trunc(wheel / size); if (n) { wheel -= n * size; turn(+enc.id[3], Math.sign(n)); } }
}, { passive: false });
listen('keydown', e => {
  const k = e.target.closest('[data-k]'), step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key], go = e.key === 'Enter' || e.key === ' ';
  const id = e.target.id;
  if (k && step) setKnob(+k.dataset.k, pos[+k.dataset.k] + step * 10);
  else if (k && e.key === 'Home') setKnob(+k.dataset.k, 0);
  else if (k && e.key === 'End') setKnob(+k.dataset.k, 1000);
  else if (/^enc/.test(id) && step) turn(+id[3], Math.sign(step));
  else if (/^enc/.test(id) && go) push(+id[3]);
  else if (e.target.classList.contains('btn') && go) { press(id); $(id).focus(); }
  else return;
  e.preventDefault();
});
$('plate').onclick = () => { setMode(!lxr); $('menu').close(); };
$('reset').onclick = () => {
  if (lxr) setMode(false);
  const home = () => { ui.look(); const m = ui.number(0, 0); if (m === 2) ui.voicesButton(now()); if (m === 3) ui.presetsButton(now()); if (m === 1) ui.bankButton(ui.number(1, 0), now()); };
  home();
  while (ui.look(), ui.number(14, 0)) ui.arpButton(now());
  const set = () => { bytes(ui.patchBuffer(), factory.length).set(factory); ui.restore(); };
  set();
  for (let k = 0; k < 60; k++) { pos[k] = ui.value(k); ui.knob(k, pos[k], now()); }
  set(); changed();
  $('menu').close();
};
// Lay the display's canvas over its place in the drawing
function placeDisplay() {
  const at = $('oled').getBoundingClientRect(), from = $('band').getBoundingClientRect();
  Object.assign($('zoom').style, { left: at.left - from.left + 'px', top: at.top - from.top + 'px', width: at.width + 'px', height: at.height + 'px' });
}
function placeGlows() {
  const box = unit.getBoundingClientRect(), from = $('wrap').getBoundingClientRect(), k = Math.min(box.width / 275, box.height / tall);
  const left = box.left - from.left + (box.width - 275 * k) / 2, top = box.top - from.top + (box.height - tall * k) / 2;
  $('glows').innerHTML = lxr ? '' : COLOR.map((color, b) => { const x = X[b] - 13, y = 6, w = 26, h = tall - 8;
    return `<svg viewBox="${x} ${y} ${w} ${h}" style="left:${left + x * k}px;top:${top + y * k}px;width:${w * k}px;height:${h * k}px"><rect x="${x + 1.4}" y="10.6" width="23.2" height="${tall - 14.8}" rx="11.6" fill="none" stroke="${color}" stroke-width="2"/>${tag(X[b], 9.4, 6.4, ABC[b]).replace(INK, color).replace('#fff', INK)}</svg>`; }).join('');
  light();
}
function scale() {
  placeDisplay(); placeGlows();
  const r = $('size').value === 'real'; $('stage').classList.toggle('real', r);
  const box = unit.getBoundingClientRect(), w = Math.min(box.width, box.height * 275 / tall);
  $('scale').textContent = `The panel is 275 mm wide. Shown at about ${Math.round(w / (275 * 96 / 25.4) * 100)}% of real size.`;
}
addEventListener('resize', scale);
$('size').onchange = () => { build(); scale(); };
build(); scale();
// The same flecks as a repeating tile for the page
{
  let d = '';
  for (let i = 0; i < 240; i++) {
    const a = rnd() * 6.3, n = 2.2 + rnd() * 3, x = rnd() * 240, y = rnd() * 240;
    for (const ox of [0, -240]) for (const oy of [0, -240]) if ((!ox || x > 226) && (!oy || y > 226))
      d += `M${(x + ox).toFixed(1)} ${(y + oy).toFixed(1)}q${(n * Math.cos(a + .6)).toFixed(1)} ${(n * Math.sin(a + .6)).toFixed(1)} ${(2 * n * Math.cos(a)).toFixed(1)} ${(2 * n * Math.sin(a)).toFixed(1)}`;
  }
  document.documentElement.style.setProperty('--flecks', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><path d="${d}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></svg>`)}")`);
}
$('cover').showModal();
// Redraw when the room changes: turned, full screen, or the browser's bars coming and going
let wasTablet = tablet.matches;
const sizer = new ResizeObserver(() => { const [a, b] = room(); if (!drag && (a !== tall || b !== boxTall || wasTablet !== tablet.matches)) { wasTablet = tablet.matches; build(); } scale(); });
sizer.observe($('wrap')); sizer.observe($('band'));
setInterval(() => { if (drag && !lxr) ui.hold(now()); const bent = ui.bending(); ui.tick(now()); if (bent && !ui.bending()) changed(); draw(); oled(); if ($('menu').open) report(); }, 200);
