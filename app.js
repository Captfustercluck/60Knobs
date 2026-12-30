const $ = id => document.getElementById(id), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const wasm = new Uint8Array(await (await fetch('drone.wasm?v=9d82aa4bad')).arrayBuffer()), PCT = v => Math.round(v / 10);
const env = { expf: Math.exp, exp2f: x => 2 ** x, tanf: Math.tan, powf: Math.pow };
const X = [17.5, 44.1, 70.7, 97.3, 123.9, 150.5, 177.1, 203.6, 230.1, 256.9], Y = [19.25, 40.65, 62.15, 83.55, 104.75, 126.15];

const COLOR = ['#ffb27d', '#8cc4ff', '#ff9db2', '#cfe08a', '#e3b4ff', '#7fe0cf', '#ffd76a', '#b9c4ff'], ABC = 'ABCDEFGH', NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], OSC = ['sine', 'square', 'saw'];
const SHAPE = ['Pitch', 'Spread', 'Shape', 'Filter', 'Motion', 'Level'], TAPE = ['Time', 'Repeats', 'Grit', 'Wobble', 'Tone', 'Echo'], ALL = ['Reverb', 'Length', 'Tune', 'Filter', 'Drift', 'Volume'];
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
load(ui.store(), ui.storeSize(), read('sounds3', ''));
if (load(ui.patchBuffer(), SIZE, read('current3', ''))) ui.restore();
const pos = Array.from({ length: 60 }, (_, k) => ui.value(k));
pos.forEach((p, k) => ui.knob(k, p, now()));
let lxr = false, lxrKnob = 0, channel = 1, node = null, ctx = null, saveTimer = 0;
const turns = [0, 0, 0, 0];
let shown = '';

/* the printed LXR faceplate; positions measured from the enclosure drawing. "/" starts a second line */
const PRINT = ['FM/FREQ,FM/AMOUNT,DECAY,MODULATION,MOD/DECAY,DISTORTION,DECIMATION,VOLUME', 'FM/FREQ,FM/AMOUNT,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,FM/AMOUNT,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,',
  'COARSE,OSC~NOISE,DECAY,MODULATION,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,ATTACK,DECAY,SLOPE,FILTER/FREQ,RESONANCE,DECIMATION,', 'COARSE,CLOSE HH/DECAY,OPEN HH/DECAY,SLOPE,FILTER/FREQ,RESONANCE,DECIMATION,']
  .flatMap(row => (row + ',LFO/SYNC,LFO/AMOUNT').split(','));
const INK = '#1b1518', TYPE = 'font-family="Jost,Futura,sans-serif" letter-spacing=".22"';
const tag = (x, y, w, t) => `<rect x="${x - w / 2}" y="${y - 2.35}" width="${w}" height="4.7" fill="${INK}"/><text x="${x + .1}" y="${y + 1.15}" font-size="3.3" font-weight="600" text-anchor="middle" fill="#fff" ${TYPE}>${t}</text>`;
const print = (k, t, halo) => t.split('/').map((line, i) => `<text x="${X[k % 10] + .3}" y="${Y[k / 10 | 0] + 8.6 + i * 3.6}" font-size="3.3" font-weight="500" text-anchor="middle" fill="${INK}" ${TYPE}${halo ? ' stroke="#f4f1ec" stroke-width="2" stroke-linejoin="round" paint-order="stroke"' : ''}>${line.replace('~', '/')}</text>`).join('');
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
  return title(155.7, '60 KNOBS v1.5') + speckled('pill', 192.8, 8.5, 20.8, 129.1) + VOICE.map((v, i) => tag(243.4, Y[i], 15.8, v.toUpperCase())).join('')
    + PRINT.map((t, k) => t && print(k, t, k === 7)).join('');
}
// Same print style, divided for the drone: a speckled frame for each bank's column, headed by a black tag,
// and two plain framed columns for the tape and the whole instrument
function dronePlate() {
  return title(137.5, '60 KNOBS DRONE', 5.4) + X.map((x, c) => {
    const box = `x="${x - 11.6}" y="10.6" width="23.2" height="128.2" rx="11.6"`;
    return (c < 8 ? speckled('v' + c, x - 11.6, 10.6, 23.2, 128.2, .13) : `<rect ${box} fill="none" stroke="${INK}" stroke-width="1"/>`)
      + (c < 8 ? tag(x, 9.4, 6.4, ABC[c]) : tag(x, 9.4, c === 8 ? 13 : 10, c === 8 ? 'TAPE' : 'ALL'));
  }).join('') + pos.map((_, k) => { const x = X[colOf(k)], y = Y[rowOf(k)], c = colOf(k), t = (c === 8 ? TAPE : c === 9 ? ALL : SHAPE)[rowOf(k)].toUpperCase();
    return (c < 8 ? `<rect x="${x - 9.4}" y="${y - 4.6}" width="18.8" height="${rowOf(k) < 5 ? 15.6 : 15}" rx="4.6" fill="#f4f1ec"/>` : '') + print(k, t); }).join('');
}
const plates = {};                                 // drawn once each

/* drawing: 1 unit = 1 mm */
const label = (x, y, t, size = 3.1, more = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#1b1518" ${more}>${t}</text>`;
const cap = (r, id) => `<circle r="${r}" cy=".6" fill="#0003"/><circle class="cap" r="${r}" fill="#211d21" stroke="#3d363b" stroke-width=".35"/><circle r="${r * .74}" fill="#2f292e"/><g id="${id}"><rect x="${-r * .1 - .1}" y="${-r * .95}" width="${r * .2 + .2}" height="${r * .8}" rx=".3" fill="#fff"/></g>`;
const button = (id, x, y, r, t, name, at = r + 4.6) => `<g class="btn" id="${id}" role="button" tabindex="0" aria-label="${name}" transform="translate(${x} ${y})"><rect x="${-r - 2.2}" y="${-r - 1.5}" width="${2 * r + 4.4}" height="${2 * r + 7}" fill="#f4f1ec" opacity="0"/><circle r="${r + .9}" fill="#0002"/><circle class="cap" r="${r}" fill="#e9e4dd" stroke="#b9b1a8" stroke-width=".4"/></g><text x="${x}" y="${y + at}" font-size="3.4" text-anchor="middle" fill="#1b1518" font-weight="600" letter-spacing=".22">${t.toUpperCase()}</text>`;
// The display with its controls below it
function buildBox() {
  const s = $('box');
  s.setAttribute('viewBox', '0 0 100 135');
  let h = '<rect width="100" height="44.8" rx="4" fill="#000"/><image id="oled" x="2" y=".9" width="96" height="43"/>';
  h += `<path d="M7.5 70.3H92.5" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>` + tag(50, 70.3, 31, 'BANK SELECT');
  for (let i = 0; i < 4; i++) {
    const x = 13.5 + i * 24.3;
    h += `<g class="enc" id="enc${i}" role="slider" tabindex="0" aria-label="Encoder ${i + 1}" aria-valuenow="0" transform="translate(${x} 55.5)"><circle r="10" fill="transparent"/>${cap(8, 'pe' + i)}</g>`;
    for (const j of [i, i + 4]) h += button('bank' + j, x, j < 4 ? 82.5 : 102, 6, ABC[j], 'Bank ' + ABC[j]);
  }
  [['voicesB', 'Voices', 'Voices: tune them with the top four rows'], ['presetsB', 'Presets', 'Presets: load and save'], ['modeB', 'Mode', 'Mode: drone or LXR']]
    .forEach(([id, t, name], i) => h += button(id, 18 + i * 32, 123.5, 6, t, name));
  s.innerHTML = h; shown = '';
}
function build() {
  const s = $('unit');
  s.setAttribute('viewBox', '0 0 275 143');
  let h = `<rect x=".5" y=".5" width="274" height="142" rx="2" fill="#f4f1ec" stroke="${INK}"/>`;
  const plate = lxr ? 'lxr' : 'drone';
  h += plates[plate] ??= lxr ? lxrPlate() : dronePlate();
  for (let k = 0; k < 60; k++) {
    const x = X[k % 10], y = Y[k / 10 | 0], name = lxr ? LXR[k] : nameOf(k);
    h += `<g data-k="${k}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-label="${name}" transform="translate(${x} ${y})"><circle r="9.4" fill="transparent"/><circle r="4" fill="#d8d3cc"/>${cap(3, 'p' + k)}<g id="d${k}"><circle cy="-5.7" r=".95" fill="#e8451f"/></g></g>`;
  }
  buildBox();
  s.innerHTML = h; shown = '';
  draw();
}

/* display: the same drawing the box will do from the data the Teensy sends */
const str = (what, i = 0) => { const m = new Uint8Array(ui.memory.buffer); let p = ui.text(what, i), s = ''; while (m[p]) s += String.fromCharCode(m[p++]); return s; };
function oled() {
  ui.look();
  const N = ui.number, mode = N(0, 0), bank = N(1, 0), E = [0, 1, 2, 3], touched = str(2), message = lxr ? '' : str(4);
  let enc = E.map(i => [str(0, i), str(1, i), N(2, i)]);
  if (lxr) enc = [['Channel', '' + channel, -1], ['', '', -1], ['', '', -1], ['Volume', '' + PCT(ui.value(59)), ui.value(59)]];
  const key = JSON.stringify([lxr, lxrKnob, lxr && pos[lxrKnob], mode, bank, touched, str(3), N(3, 0), N(4, 0), N(5, 0), message, enc, N(6, 0), pack(patch()), [...ABC].map((_, b) => N(9, b)), fontReady]);
  if (key === shown) return;
  shown = key;
  const c = $('zoom'), g = c.getContext('2d');
  const T = (t, x, y, size, color = '#fff', align = 'left', weight = 500) => { g.font = `${weight} ${size}px Jost, Futura, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y); };
  const bar = (x, y, w, h, v, color) => { g.fillStyle = '#2c2a2e'; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, w * v / 1000, h); };
  g.fillStyle = '#000'; g.fillRect(0, 0, 536, 240);
  let said;
  if (lxr) {
    const v = Math.min(127, pos[lxrKnob] * 1023 / 1000 >> 3), n = lxrKnob % 10 === 8, val = n ? v * 11 / 127 | 0 : v;
    said = `${VOICE[lxrKnob / 10 | 0]} ${LXR[lxrKnob]} ${val}`;
    T('LXR', 14, 34, 26, '#fff', 'left', 600); T(`${n ? 'NRPN' : 'CC'} ${CC[lxrKnob]}`, 522, 34, 24, '#bbb', 'right');
    T(VOICE[lxrKnob / 10 | 0] + ' ' + LXR[lxrKnob], 14, 88, 34); T(val, 522, 100, 60, '#fff', 'right', 600); bar(14, 122, 508, 14, n ? v : v * 1000 / 127, '#fff');
  } else if (touched) {
    const b = N(12, 0), wait = N(5, 0), tint = b < 0 ? '#fff' : COLOR[b];
    said = `${touched} ${str(3)}`;
    T(touched, 14, 44, 38, tint, 'left', 600); T(str(3), 522, 66, 60, '#fff', 'right', 600);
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
    [...ABC].forEach((name, b) => { const x = 14 + b * 64.5, off = N(9, b), lit = bank < 0 || bank === b, note = Math.round(N(13, b) / 100);
      g.globalAlpha = lit ? 1 : .45;
      if (bank === b) { g.fillStyle = '#2c2a2e'; g.fillRect(x - 5, 0, 62, 166); }
      T(name, x, 28, 25, COLOR[b], 'left', 600); const n = off ? 'mute' : NOTES[note % 12] + (note / 12 - 1 | 0); T(n, x + 53, 28, n.length > 2 ? 16 : 19, off ? '#fff' : '#bbb', 'right');
      for (let v = 0; v < 4; v++) { const h = Math.max(2, 116 * N(10, b * 4 + v) / 1000 * N(8, b) / 1000); g.fillStyle = off ? '#77727a' : COLOR[b]; g.fillRect(x + v * 13.5, 160 - h, 11, h); }
      g.globalAlpha = 1; });
    if (tuning) { g.fillStyle = '#fff'; g.fillRect(14, 36, 508, 25); T('Top four rows tune the voices', 268, 55, 19, '#000', 'center', 600); }
  }
  if (message) { g.fillStyle = '#fff'; g.fillRect(0, 126, 536, 40); T(message, 268, 154, 25, '#000', 'center', 600); said = message; }
  g.fillStyle = '#3a373d'; g.fillRect(0, 172, 536, 2);
  // Home and bank screens share one row of legends, always in the same places: lit when the knob has that job
  const legends = !lxr && mode < 2 ? [['Scale', 'Osc'], ['Echo'], ['Width'], ['Mute']] : null;
  enc.forEach(([name, value, amount], i) => { const x = 14 + i * 129;
    if (legends) legends[i].forEach((t, n) => T(t, x + n * 62, 194, 19, t === name ? '#fff' : '#6a656e')); else T(name, x, 194, 19, '#bbb'); T(value, x, 224, 27, '#fff', 'left', 600); if (amount >= 0) bar(x, 231, 116, 5, amount, '#fff'); });
  c.setAttribute('aria-label', 'Display: ' + said + '. ' + enc.filter(e => e[0]).map(e => e[0] + ' ' + e[1]).join(', '));
  $('oled').setAttribute('href', c.toDataURL());
}
let fontReady = false;
document.fonts?.load('600 20px Jost').then(() => { fontReady = true; oled(); }, () => {});
const angle = p => p * .3 - 150;
function draw() {
  for (let k = 0; k < 60; k++) {
    const g = $('p' + k), v = ui.value(k), dot = !lxr && !ui.caught(k);
    g.setAttribute('transform', `rotate(${angle(pos[k])})`);
    $('d' + k).setAttribute('transform', `rotate(${angle(v)})`); $('d' + k).style.display = dot ? '' : 'none';
    g.parentNode.setAttribute('aria-valuenow', Math.round(pos[k] / 10));
  }

  turns.forEach((t, i) => $('pe' + i).setAttribute('transform', `rotate(${t * 18})`));
  ui.look();
  const chosen = lxr ? -1 : ui.number(1, 0);
  for (let b = 0; b < 8; b++) document.querySelector(`#bank${b} .cap`).setAttribute('fill', b === chosen ? COLOR[b] : '#e9e4dd');
  document.querySelector('#presetsB .cap').setAttribute('fill', !lxr && ui.number(0, 0) === 3 ? INK : '#e9e4dd');
  document.querySelector('#voicesB .cap').setAttribute('fill', !lxr && ui.number(0, 0) === 2 ? INK : '#e9e4dd');
  document.querySelector('#modeB .cap').setAttribute('fill', lxr ? INK : '#e9e4dd');
  oled();
}

/* sound: a second copy of the engine, fed with the current settings */
const processor = `const env={expf:Math.exp,exp2f:x=>2**x,tanf:Math.tan,powf:Math.pow};
registerProcessor('drone',class extends AudioWorkletProcessor{constructor(o){super();const x=this.x=new WebAssembly.Instance(new WebAssembly.Module(o.processorOptions.wasm),{env}).exports;x.init();
const put=d=>{new Uint8Array(x.memory.buffer,x.patchBuffer(),d.length).set(d);x.apply()};put(o.processorOptions.patch);this.port.onmessage=e=>put(e.data)}
process(i,[o]){const f=new Float32Array(this.x.memory.buffer,this.x.render(),256);o[0].set(f.subarray(0,128));o[1]&&o[1].set(f.subarray(128));return true}})`;
const patch = () => bytes(ui.patch(), ui.patchSize()).slice();
let send = () => {};
async function start() {
  // Music, not a sound effect: an iPhone then plays it in silent mode too (Safari 16.4 and later)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 });
  try {
    const url = URL.createObjectURL(new Blob([processor], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    node = new AudioWorkletNode(ctx, 'drone', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm, patch: patch() } });
    send = p => node.port.postMessage(p);
  } catch (e) {                                   // browsers that refuse the worklet: render on the page itself
    const x = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env }).exports; x.init();
    send = d => { new Uint8Array(x.memory.buffer, x.patchBuffer(), d.length).set(d); x.apply(); };
    send(patch());
    node = ctx.createScriptProcessor(2048, 0, 2);
    node.onaudioprocess = e => { const l = e.outputBuffer.getChannelData(0), r = e.outputBuffer.getChannelData(1);
      for (let i = 0; i < 2048; i += 128) { const f = new Float32Array(x.memory.buffer, x.render(), 256); l.set(f.subarray(0, 128), i); r.set(f.subarray(128), i); } };
  }
  fader = ctx.createGain(); fader.gain.value = 0;
  node.connect(fader).connect(ctx.destination);
}
let fader = null, switching = false;
function fade(to, seconds) { const g = fader.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + seconds); }
async function toggleSound() {
  const b = $('sound');
  if (switching) return ctx?.state === 'running';
  switching = true;
  try {
    if (ctx?.state === 'running') {
      // Down to silence first: a phone can go on repeating the last moment it played
      fade(0, .15); await new Promise(done => setTimeout(done, 300)); await ctx.suspend();
    } else { if (!ctx) await start(); await ctx.resume(); fade(1, .2); }
  } catch (e) { ctx = null; }
  switching = false;
  const on = ctx?.state === 'running';
  b.textContent = on ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', on);
  return on;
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
$('erase').onclick = () => {
  if (Date.now() - sure > 4000) { sure = Date.now(); $('erase').textContent = 'Press again to erase all 16'; setTimeout(() => $('erase').textContent = 'Erase my presets', 4000); return; }
  sure = 0; bytes(ui.store(), ui.storeSize()).fill(0); changed(); $('erase').textContent = 'Erased';
};

function changed() {
  draw(); send(patch());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { write('current3', pack(patch())); write('sounds3', pack(bytes(ui.store(), ui.storeSize()))); }, 300);
}
function setKnob(k, p) {
  p = Math.max(0, Math.min(1000, Math.round(p)));
  if (p === pos[k]) return;
  pos[k] = p;
  if (lxr) { lxrKnob = k; draw(); } else { ui.knob(k, p, now()); changed(); }
}
function setMode(on) {
  if (!on) { pos.forEach((p, k) => syncPosition(k, p)); }
  lxr = on; build();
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
  if (id === 'presetsB') ui.presetsButton(now()); else if (id === 'voicesB') ui.voicesButton(now()); else ui.bankButton(+id[4], now());
  changed();
}

// Pixels of drag for one step: far for a list of choices, short for a level
function stepOf(i) { ui.look(); const mode = ui.number(0, 0); return lxr ? (i ? 12 : 30) : (mode === 0 || mode === 3 || (mode === 1 && i % 3 === 0)) ? 34 : 12; }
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
$('reset').onclick = () => {
  if (lxr) setMode(false);
  const home = () => { ui.look(); const m = ui.number(0, 0); if (m === 2) ui.voicesButton(now()); if (m === 3) ui.presetsButton(now()); if (m === 1) ui.bankButton(ui.number(1, 0), now()); };
  home();
  for (let b = 0; b < 8; b++) if (ui.number(9, b)) { ui.bankButton(b, now()); ui.push(3, now()); home(); }
  const set = () => { bytes(ui.patchBuffer(), factory.length).set(factory); ui.restore(); };
  set();
  for (let k = 0; k < 60; k++) { pos[k] = ui.value(k); ui.knob(k, pos[k], now()); }
  set(); changed();
  $('menu').close();
};
function scale() {
  const r = $('size').value === 'real'; $('stage').classList.toggle('real', r);
  const box = unit.getBoundingClientRect(), w = Math.min(box.width, box.height * 275 / 143);
  $('scale').textContent = `The panel is 275 mm wide. Shown at about ${Math.round(w / (275 * 96 / 25.4) * 100)}% of real size.`;
}
addEventListener('resize', scale);
$('size').onchange = scale;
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
const sizer = new ResizeObserver(scale); sizer.observe($('wrap'));
setInterval(() => { ui.tick(now()); oled(); }, 200);
