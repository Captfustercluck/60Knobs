const $ = id => document.getElementById(id), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const wasm = new Uint8Array(await (await fetch('drone.wasm?v=c32591ee88')).arrayBuffer()), PCT = v => Math.round(v / 10);
const env = { expf: Math.exp, exp2f: x => 2 ** x, tanf: Math.tan, powf: Math.pow };
const X = [17.5, 44.1, 70.7, 97.3, 123.9, 150.5, 177.1, 203.6, 230.1, 256.9], Y = [19.25, 40.65, 62.15, 83.55, 104.75, 126.15];

const COLOR = ['#ffb27d', '#8cc4ff', '#ff9db2', '#cfe08a'], OSC = ['sine', 'square', 'saw'];
const SHAPE = ['Pitch', 'Spread', 'Shape', 'Filter', 'Motion'];
const rowBank = [0, -1, 1, 2, -1, 3], PAGES = ['level', 'fine', 'pan', 'osc'];
const VOICE = ['Kick', 'Tom', 'Tom', 'Snare', 'Cymbal', 'Hihat'];
const LXR = ['FM freq,FM amount,Decay,Modulation,Mod decay,Distortion', 'FM freq,FM amount,Decay,Modulation,Filter freq,Resonance', 'Coarse,FM amount,Decay,Modulation,Filter freq,Resonance',
  'Coarse,Osc/noise,Decay,Modulation,Filter freq,Resonance', 'Coarse,Attack,Decay,Slope,Filter freq,Resonance', 'Coarse,Close decay,Open decay,Slope,Filter freq,Resonance']
  .flatMap(r => (r + ',Decimation,Volume,LFO sync,LFO amount').split(','));
const CC = [84,83,51,75,71,103,109,89,51,122, 86,85,53,76,39,45,110,90,52,123, 13,87,55,77,40,46,111,91,53,124, 15,29,57,78,41,47,112,92,54,125, 17,58,59,67,42,48,113,93,55,126, 19,61,62,68,43,49,114,94,56,127];
const bankOf = k => { const r = k / 10 | 0, b = rowBank[r]; return b >= 0 ? b : (r === 1 ? 0 : 2) + (k % 10 / 5 | 0); };
const isVoice = k => rowBank[k / 10 | 0] >= 0;
const read = (k, d) => { try { return localStorage.getItem('knobs60.' + k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('knobs60.' + k, v); } catch {} };
const pack = u => btoa(String.fromCharCode(...u));
const now = () => performance.now() >>> 0;

const ui = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env }).exports;
const bytes = (p, n) => new Uint8Array(ui.memory.buffer, p, n);
ui.init();
const factory = bytes(ui.patch(), ui.patchSize()).slice();
const load = (buffer, size, text) => { try { const d = b64(text); if (d.length === size) { bytes(buffer, size).set(d); return true; } } catch {} return false; };
// Sounds saved by the first web version were 8 bytes shorter each
const OLD = ui.patchSize() - 8, SIZE = ui.patchSize();
if (!load(ui.store(), ui.storeSize(), read('sounds2', ''))) try {
  const d = b64(read('sounds', '')), to = bytes(ui.store(), ui.storeSize());
  if (d.length === 16 + 16 * OLD) for (let i = 0; i < 16; i++) { to[i] = d[i]; to.set(d.subarray(16 + i * OLD, 16 + (i + 1) * OLD), 16 + i * SIZE); }
} catch {}
if (load(ui.patchBuffer(), SIZE, read('current', '')) || load(ui.patchBuffer(), OLD, read('current', ''))) ui.restore();
const pos = Array.from({ length: 60 }, (_, k) => ui.value(k));
pos.forEach((p, k) => ui.knob(k, p, now()));
let lxr = false, lxrKnob = 0, channel = 1, below = false, node = null, ctx = null, saveTimer = 0;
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
const title = (x, t) => `<text x="${x}" y="8.5" font-size="4.2" font-weight="600" text-anchor="middle" fill="${INK}" ${TYPE}>${t}</text>`;
function lxrPlate() {
  return title(155.7, '60 KNOBS v1.5') + speckled('pill', 192.8, 8.5, 20.8, 129.1) + VOICE.map((v, i) => tag(243.4, Y[i], 15.8, v.toUpperCase())).join('')
    + PRINT.map((t, k) => t && print(k, t, k === 7)).join('');
}
// Same print style, divided for the drone: speckled frames hold the ten voices of a bank, and
// its five shaping knobs sit beside them, marked with the same black tag
function dronePlate() {
  return title(137.5, '60 KNOBS DRONE') + [0, 2, 3, 5].map((row, b) => speckled('v' + b, 11, Y[row] - 6.4, 253, 17, .15) + tag(5.4, Y[row], 6.4, 'ABCD'[b])).join('')
    + [[1, 0], [4, 2]].map(([row, b]) => tag(5.4, Y[row], 6.4, 'ABCD'[b]) + tag(137.2, Y[row], 6.4, 'ABCD'[b + 1])).join('')
    + pos.map((_, k) => isVoice(k) ? `<rect x="${X[k % 10] - 5.4}" y="${Y[k / 10 | 0] - 6}" width="10.8" height="16.2" rx="5.4" fill="#f4f1ec"/>` + print(k, '' + (k % 10 + 1)) : print(k, SHAPE[k % 5].toUpperCase())).join('');
}
const plates = {};                                 // drawn once each

/* drawing: 1 unit = 1 mm */
const label = (x, y, t, size = 3.1, more = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#1b1518" ${more}>${t}</text>`;
const cap = (r, id) => `<circle r="${r}" cy=".6" fill="#0003"/><circle class="cap" r="${r}" fill="#211d21" stroke="#3d363b" stroke-width=".35"/><circle r="${r * .74}" fill="#2f292e"/><g id="${id}"><rect x="${-r * .1 - .1}" y="${-r * .95}" width="${r * .2 + .2}" height="${r * .8}" rx=".3" fill="#fff"/></g>`;
const button = (id, x, y, r, t, name, at = r + 5.4) => `<g class="btn" id="${id}" role="button" tabindex="0" aria-label="${name}" transform="translate(${x} ${y})"><circle r="${r + .9}" fill="#0002"/><circle class="cap" r="${r}" fill="#e9e4dd" stroke="#b9b1a8" stroke-width=".4"/></g><text x="${x}" y="${y + at}" font-size="3.4" text-anchor="middle" fill="#1b1518" font-weight="600" letter-spacing=".22">${t.toUpperCase()}</text>`;
// Put the box beside or under the panel, whichever lets the whole unit be larger
function fitsBelow() {
  const w = $('wrap').clientWidth, h = $('wrap').clientHeight;
  return $('size').value !== 'real' && Math.min(w / 275, h / 256) > Math.min(w / 400, h / 143);
}
function build() {
  below = fitsBelow();
  const [bx, by, W, H] = below ? [86.7, 157, 275, 256] : [298, 23, 400, 143];
  const s = $('unit');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.style.setProperty('--mm', W + 'mm');
  let h = `<rect x=".5" y=".5" width="274" height="142" rx="2" fill="#f4f1ec" stroke="${INK}"/>`;
  const plate = lxr ? 'lxr' : 'drone';
  h += plates[plate] ??= lxr ? lxrPlate() : dronePlate();
  h += [[8.6, 7.6], [266, 7.6], [8.6, 134.5], [266, 134.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#b9b3ae"/><rect x="${x - 1.2}" y="${y - .3}" width="2.4" height=".6" fill="#6d6662"/>`).join('');
  for (let k = 0; k < 60; k++) {
    const x = X[k % 10], y = Y[k / 10 | 0], b = bankOf(k);
    const name = lxr ? LXR[k] : isVoice(k) ? 'ABCD'[b] + ' voice ' + (k % 10 + 1) : 'ABCD'[b] + ' ' + SHAPE[k % 5];
    h += `<g data-k="${k}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-label="${name}" transform="translate(${x} ${y})"><circle r="9.4" fill="transparent"/><circle r="4" fill="#d8d3cc"/>${cap(3, 'p' + k)}<g id="d${k}"><circle cy="-5.7" r=".95" fill="#e8451f"/></g></g>`;
  }
  const wire = below ? 'M40 143C40 160 60 170 88 170' : 'M274 30C290 30 284 62 299 62';
  h += `<path d="${wire}" fill="none" stroke="#0a0709" stroke-width="3.6"/><g transform="translate(${bx} ${by})"><rect x=".5" y=".5" width="100.6" height="95.5" rx="2" fill="#f4f1ec" stroke="${INK}"/><rect x="26.7" y="8.1" width="48.2" height="23.8" rx="1" fill="#000"/>`;
  h += '<image id="oled" x="28.7" y="10.1" width="44.2" height="19.8"/>';
  [0, 1, 2, 3].forEach(i => { const x = 17.8 + i * 22;
    h += `<g class="enc" id="enc${i}" role="slider" tabindex="0" aria-label="Encoder ${i + 1}" aria-valuenow="0" transform="translate(${x} 48)">${cap(7, 'pe' + i)}</g>`;
    h += button('bank' + i, x, 73, 4.6, 'ABCD'[i], 'Bank ' + 'ABCD'[i]); });
  h += button('soundsB', 14, 17, 3.8, 'Sounds', 'Sounds') + button('modeB', 87.6, 17, 3.8, 'Mode', 'Mode: drone or LXR') + '</g>';
  s.innerHTML = h; shown = '';
  draw();
}

/* display: the same drawing the box will do from the data the Teensy sends */
const str = (what, i = 0) => { const m = new Uint8Array(ui.memory.buffer); let p = ui.text(what, i), s = ''; while (m[p]) s += String.fromCharCode(m[p++]); return s; };
function oled() {
  ui.look();
  const N = ui.number, mode = N(0, 0), bank = N(1, 0), E = [0, 1, 2, 3], touched = str(2), message = lxr ? '' : str(4);
  let enc = E.map(i => [str(0, i), str(1, i), N(2, i)]);
  if (lxr) enc = [['Channel', '' + channel, -1], ['', '', -1], ['', '', -1], enc[3]];
  const key = JSON.stringify([lxr, lxrKnob, lxr && pos[lxrKnob], mode, bank, touched, str(3), N(3, 0), N(4, 0), N(5, 0), message, enc, N(6, 0), E.map(b => [N(8, b), N(9, b), ui.page(b)]), pack(patch()), fontReady]);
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
    const b = 'ABCD'.indexOf(touched[0]), wait = N(5, 0);
    said = `${touched} ${str(3)}`;
    T(touched, 14, 44, 38, COLOR[b], 'left', 600); T(str(3), 522, 66, 60, '#fff', 'right', 600);
    bar(14, 96, 508, 18, N(4, 0), wait ? '#77727a' : COLOR[b]);
    if (wait) { g.fillStyle = '#fff'; g.fillRect(12 + 508 * N(3, 0) / 1000, 88, 5, 34); T(`Turn ${N(3, 0) < N(4, 0) ? 'right' : 'left'} to take over`, 14, 148, 24, '#fff'); }
  } else if (mode === 2) {
    said = 'Sounds';
    T('Sounds', 14, 34, 26, '#fff', 'left', 600);
    for (let i = 0; i < 16; i++) { const x = 14 + i % 8 * 64, y = 48 + (i >> 3) * 50, on = i === N(6, 0), full = N(7, i);
      g.fillStyle = on ? '#fff' : full ? '#4a464d' : '#1d1b1f'; g.fillRect(x, y, 58, 43); T(i + 1, x + 29, y + 31, 25, on ? '#000' : full ? '#fff' : '#8b858e', 'center', 600); }
  } else {
    said = bank < 0 ? 'Home' : 'Bank ' + 'ABCD'[bank];
    const list = bank < 0 ? E : [bank], w = bank < 0 ? 122 : 508;
    if (bank >= 0) { T('Bank ' + 'ABCD'[bank], 14, 34, 28, COLOR[bank], 'left', 600); if (N(9, bank)) T('Muted', 522, 34, 24, '#fff', 'right'); }
    list.forEach((b, i) => { const x = 14 + i * 129, top = bank < 0 ? 40 : 48, tall = bank < 0 ? 78 : 88, step = w / 10;
      if (bank < 0) { T('ABCD'[b], x, 30, 26, COLOR[b], 'left', 600); T(N(9, b) ? 'muted' : PAGES[ui.page(b)], x + w - 8, 30, 20, N(9, b) ? '#fff' : ui.page(b) ? '#fff' : '#8b858e', 'right'); }
      for (let v = 0; v < 10; v++) { const h = Math.max(2, tall * N(10, b * 10 + v) / 1000 * (N(9, b) ? 0 : N(8, b) / 1000)); g.fillStyle = COLOR[b]; g.globalAlpha = N(9, b) ? .35 : 1; g.fillRect(x + v * step, top + tall - h, step - (bank < 0 ? 3 : 8), h); g.globalAlpha = 1;
        if (bank >= 0) T(OSC[N(11, b * 10 + v)], x + v * step + (step - 8) / 2, 156, 15, '#bbb', 'center'); } });
  }
  if (message) { g.fillStyle = '#fff'; g.fillRect(0, 126, 536, 40); T(message, 268, 154, 25, '#000', 'center', 600); said = message; }
  g.fillStyle = '#3a373d'; g.fillRect(0, 172, 536, 2);
  enc.forEach(([name, value, amount], i) => { const x = 14 + i * 129; T(name, x, 194, 19, '#bbb'); T(value, x, 224, 27, '#fff', 'left', 600); if (amount >= 0) bar(x, 231, 116, 5, amount, '#fff'); });
  c.setAttribute('aria-label', 'Display: ' + said + '. ' + enc.filter(e => e[0]).map(e => e[0] + ' ' + e[1]).join(', '));
  $('oled').setAttribute('href', c.toDataURL());
}
let fontReady = false;
document.fonts?.load('600 20px Jost').then(() => { fontReady = true; oled(); }, () => {});
const angle = p => p * .3 - 150;
function draw() {
  for (let k = 0; k < 60; k++) {
    const g = $('p' + k), v = ui.value(k), dot = !lxr && !ui.caught(k) && !(isVoice(k) && ui.page(bankOf(k)) === 3);
    g.setAttribute('transform', `rotate(${angle(pos[k])})`);
    $('d' + k).setAttribute('transform', `rotate(${angle(v)})`); $('d' + k).style.display = dot ? '' : 'none';
    g.parentNode.setAttribute('aria-valuenow', Math.round(pos[k] / 10));
  }

  turns.forEach((t, i) => $('pe' + i).setAttribute('transform', `rotate(${t * 18})`));
  ui.look();
  const chosen = lxr ? -1 : ui.number(1, 0);
  for (let b = 0; b < 4; b++) document.querySelector(`#bank${b} .cap`).setAttribute('fill', b === chosen ? COLOR[b] : '#e9e4dd');
  document.querySelector('#soundsB .cap').setAttribute('fill', !lxr && ui.number(0, 0) === 2 ? INK : '#e9e4dd');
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
  node.connect(ctx.destination);
}
async function toggleSound() {
  const b = $('sound');
  try {
    if (!ctx) { await start(); await ctx.resume(); } else if (ctx.state === 'running') await ctx.suspend(); else await ctx.resume();
  } catch (e) { ctx = null; }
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
$('full').onclick = () => { $('menu').close(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); };
let sure = 0;
$('erase').onclick = () => {
  if (Date.now() - sure > 4000) { sure = Date.now(); $('erase').textContent = 'Press again to erase all 16'; setTimeout(() => $('erase').textContent = 'Erase my saved sounds', 4000); return; }
  sure = 0; bytes(ui.store(), ui.storeSize()).fill(0); changed(); $('erase').textContent = 'Erased';
};

function changed() {
  draw(); send(patch());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { write('current', pack(patch())); write('sounds2', pack(bytes(ui.store(), ui.storeSize()))); }, 300);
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
  ui.turn(i, n, now()); changed();
}
function push(i) { if (!lxr) { ui.push(i, now()); changed(); } }
function press(id) {
  if (id === 'modeB') return setMode(!lxr);
  if (lxr) return;
  if (id === 'soundsB') ui.soundsButton(now()); else ui.bankButton(+id[4], now());
  changed();
}

let drag = null;
const unit = $('unit');
unit.addEventListener('pointerdown', e => {
  const k = e.target.closest('[data-k]'), enc = e.target.closest('.enc'), btn = e.target.closest('.btn');
  if (!k && !enc && !btn) return;
  e.preventDefault(); (k || enc || btn).focus({ preventScroll: true });
  unit.setPointerCapture(e.pointerId);
  drag = { k: k ? +k.dataset.k : -1, enc: enc ? +enc.id[3] : -1, btn: btn?.id, y: e.clientY, x: e.clientX, at: k ? pos[+k.dataset.k] : 0, moved: false };
});
unit.addEventListener('pointermove', e => {
  if (!drag) return;
  const d = (drag.y - e.clientY) + (e.clientX - drag.x);
  if (Math.abs(d) > 3) drag.moved = true;
  if (drag.k >= 0) { drag.at = Math.max(0, Math.min(1000, drag.at + d * (e.shiftKey ? 1 : 5))); setKnob(drag.k, drag.at); drag.y = e.clientY; drag.x = e.clientX; }
  else if (drag.enc >= 0) { const n = Math.trunc(d / 12); if (n) { turn(drag.enc, n); drag.y = e.clientY; drag.x = e.clientX; } }
});
const end = e => {
  if (!drag) return;
  const d = drag; drag = null;
  if (e.type === 'pointercancel') return;
  if (d.enc >= 0 && !d.moved) push(d.enc);
  if (d.btn) press(d.btn);
};
unit.addEventListener('pointerup', end); unit.addEventListener('pointercancel', end);
let wheel = 0;
unit.addEventListener('wheel', e => {
  const k = e.target.closest('[data-k]'), enc = e.target.closest('.enc');
  if (!k && !enc) return;
  e.preventDefault();
  if (k) setKnob(+k.dataset.k, pos[+k.dataset.k] - e.deltaY * (e.shiftKey ? .1 : .6));
  else { wheel -= e.deltaY; const n = Math.trunc(wheel / 40); if (n) { wheel -= n * 40; turn(+enc.id[3], Math.sign(n)); } }
}, { passive: false });
unit.addEventListener('keydown', e => {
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
  for (let b = 0; b < 4; b++) { if (ui.number(9, b)) { if (ui.number(1, 0) !== b) ui.bankButton(b, now()); ui.push(2, now()); ui.look(); } if (ui.page(b)) { if (ui.number(1, 0) !== b) ui.bankButton(b, now()); ui.push(0, now()); ui.look(); } }
  ui.look(); if (ui.number(1, 0) >= 0) ui.bankButton(ui.number(1, 0), now()); else if (ui.number(0, 0) === 2) ui.soundsButton(now());
  const set = () => { bytes(ui.patchBuffer(), factory.length).set(factory); ui.restore(); };
  set();
  for (let k = 0; k < 60; k++) { pos[k] = ui.value(k); ui.knob(k, pos[k], now()); }
  set(); changed();
  $('menu').close();
};
function scale() {
  const r = $('size').value === 'real'; unit.classList.toggle('real', r); $('wrap').classList.toggle('real', r);
  if (below !== fitsBelow()) build();
  const box = unit.getBoundingClientRect(), W = below ? 275 : 400, w = Math.min(box.width, box.height * W / (below ? 256 : 143));
  $('scale').textContent = `Panel 275 mm wide, box 102 mm wide, seen square on. Shown at about ${Math.round(w / (W * 96 / 25.4) * 100)}% of real size.`;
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
