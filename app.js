/* State, panel, keys. The design is plain JSON in D; everything shown is worked out from it. */
{
  const O = Organ, $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const KEY = 'pvc-organ-v1', BLOWERS = [['Small, 370 W', 1500, 750], ['Medium, 550 W', 1800, 800], ['Large, 750 W', 2200, 900], ['Commercial, 1100 W', 2550, 1200]];
  const T0 = 22, r1 = (v, n = 0) => v.toFixed(n);

  // ---------- designs ----------
  function pick(note, end) {                                        // the pipe size nearest a usual organ scale
    const want = 54.9 * 2 ** ((60 - note) / 16) * (end === 'open' ? 1 : 0.8);
    return ['P20', 'P25', 'P32', 'D40', 'D50', 'D65', 'D80', 'D100'].reduce((a, b) => { const e = s => Math.abs(Math.log((O.sizeOf(s).od - 2 * O.sizeOf(s).wall) / want)); return e(b) < e(a) ? b : a; });
  }
  const make = (note, end = 'open', s, T = T0, P = 620) => O.autoPipe({ s: s || pick(note, end), end, note, mouth: 90, H: 10, d: 0.8, L: 300, foot: 120, valve: 1, holes: [] }, T, P);
  function keyed(note, steps, s, T = T0) { const p = make(note, 'open', s); p.foot = 230; p.holes = O.placeHoles(p, steps.map(k => note + k), T, 12); return p; }
  function wind(i = 1) { const w = { pmax: BLOWERS[i][1], qmax: BLOWERS[i][2], mode: 'spill', set: 650, spill: 100 }; w.spill = O.spillFor(w, 20, 650); return w; }
  const fold = (note, folds, s) => { const p = make(note, 'capped', s); p.folds = folds; return Object.assign(p, O.autoPipe(p, T0, 620)); };
  const base = pipes => ({ v: 1, temp: T0, bore: 20, gap: 30, wind: wind(), pipes });
  const PRESETS = [
    ['Starter organ', '8 open pipes C4 to C5, 3 capped bass pipes and 1 pipe with key holes', () => base([make(48, 'capped'), make(53, 'capped', 'D65'), make(55, 'capped', 'D65'), ...[60, 62, 64, 65, 67, 69, 71, 72].map(n => make(n)), keyed(72, [2, 4, 5, 7], 'P32')])],
    ['Low and short', '10 capped pipes, an octave lower for about the same length of tube', () => base([48, 50, 52, 53, 55, 57, 59, 60, 62, 64].map(n => make(n, 'capped')))],
    ['Deep and folded', '5 folded bass pipes down to F1, with 6 open pipes on top', () => base([fold(29, 2, 'D100'), fold(33, 1, 'D100'), fold(36, 1, 'D100'), fold(41, 1, 'D100'), fold(43, 1, 'D80'), ...[60, 62, 64, 65, 67, 69].map(n => make(n))])],
    ['Every semitone', '13 open pipes, C4 to C5, plays in any key', () => base(Array.from({ length: 13 }, (_, i) => make(60 + i)))],
    ['Four keyed pipes', 'Few valves, many notes: each pipe has 4 key holes', () => base([keyed(60, [2, 4, 5, 7], 'D50'), keyed(67, [2, 4, 5, 7], 'D40'), keyed(72, [2, 4, 5, 7], 'P32'), make(48, 'capped')])],
    ['No wrong notes', 'Pentatonic, wide mellow pipes, good for kids to play', () => base([make(48, 'capped', 'D100'), make(55, 'capped', 'D80'), ...[60, 62, 64, 67, 69].map(n => make(n, 'open', 'D65')), ...[72, 74, 76].map(n => make(n, 'open', 'D50'))])]
  ];
  function clean(d) {                                               // accept only a sound design
    if (!d || !Array.isArray(d.pipes) || !d.pipes.length) throw 0; const n = (v, a, b, z) => Number.isFinite(+v) && v !== null ? O.clamp(+v, a, b) : z, w = d.wind || {};
    return { v: 1, temp: n(d.temp, 0, 45, T0), bore: n(d.bore, 8, 50, 20), gap: n(d.gap, 5, 150, 30),
      wind: { pmax: n(w.pmax, 200, 5000, 1800), qmax: n(w.qmax, 50, 3000, 800), mode: ['spill', 'flap', 'none'].includes(w.mode) ? w.mode : 'spill', set: n(w.set, 100, 4000, 650), spill: n(w.spill, 0, 300, 100) },
      pipes: d.pipes.slice(0, 30).map(p => { const s = O.sizeOf(p.s).id, z = { s, end: p.end === 'open' ? 'open' : 'capped', note: Math.round(n(p.note, 24, 108, 60)), mouth: n(p.mouth, 40, 140, 90), H: n(p.H, 2, 80, 10), d: n(p.d, 0.2, 4, 0.8), L: n(p.L, 40, 6500, 300), foot: n(p.foot, 40, 600, 120), valve: n(p.valve, 0.05, 1, 1), holes: (Array.isArray(p.holes) ? p.holes : []).slice(0, 8).map(h => ({ x: n(h.x, 5, 4000, 100), d: n(h.d, 2, 60, 10), open: !!h.open })) }; if (p.folds) z.folds = Math.round(n(p.folds, 0, 3, 0)); if (p.rb) z.rb = n(p.rb, 10, 400, 60); if (p.od) z.od = n(p.od, 12, 200, 50); if (p.wall) z.wall = O.clamp(n(p.wall, 0.5, 12, 2), 0.5, (z.od || O.sizeOf(s).od) / 2 - 4); return z; }) };
  }

  let D, sel = 0, tab = 'pipe', undo = [], mark = '', saved = [], latch = false, xray = false, stock = {};
  const act = new Map();                                            // pipe index -> {src, open, x, T}
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); D = clean(s.D); saved = (s.saved || []).map(q => ({ name: String(q.name), D: clean(q.D) })); stock = s.stock || {}; sel = Math.min(s.sel | 0, D.pipes.length - 1); } catch (e) { D = PRESETS[0][2](); sel = 3; } }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ D, saved, sel, stock })); } catch (e) {} };
  function snap(tag) { if (tag && tag === mark) return; mark = tag || ''; undo.push(JSON.stringify(D)); if (undo.length > 60) undo.shift(); $('undo').disabled = false; }
  const all = () => D.pipes.map(p => ({ p, open: p.valve }));
  // a pipe as it sounds alone, holes as set, at the chest pressure with only it playing
  const alone = p => { const W = O.wind(D.wind, D.bore, [{ p, open: p.valve }]); return O.sound(p, D.temp, D.bore, W.P, p.valve); };
  const sign = c => (Math.round(c) === 0 ? '0' : (c > 0 ? '+' : '−') + Math.abs(Math.round(c))), cents = c => sign(c) + ' cents';

  // ---------- playing ----------
  function blow() {
    const plays = [...act.keys()].map(i => ({ p: D.pipes[i], open: D.pipes[i].valve })), W = O.wind(D.wind, D.bore, plays);
    for (const [i, a] of act) { const p = D.pipes[i]; a.x = O.sound(p, D.temp, D.bore, W.P, p.valve); a.open = p.valve; a.T = D.temp; Sound.set(i, a.x, p.end !== 'open'); }
    const names = [...act.values()].map(a => a.x.v.k === 'silent' ? 'breath only' : O.nearest(a.x.hz).name);
    $('live').textContent = names.length ? `${names.join('  ')}   ${Math.round(W.P)} Pa in the box` : '';
    document.querySelectorAll('#keys button').forEach(b => { const a = act.get(+b.dataset.i); b.classList.toggle('on', !!a && (b.dataset.f === undefined || b.dataset.f === '' || +b.dataset.f === D.pipes[+b.dataset.i].holes.filter(h => h.open).length)); });
    window.Scene3D && Scene3D.touch();
  }
  function on(i, src) { Sound.start(); act.set(i, { src }); blow(); }
  function off(i) { if (!act.delete(i)) return; Sound.stop(i); blow(); }
  function quiet() { for (const i of [...act.keys()]) { act.delete(i); Sound.stop(i); } blow(); }
  function press(i, f) {
    const p = D.pipes[i]; if (f !== undefined && p.holes.length) { const same = p.holes.filter(h => h.open).length === f; p.holes.forEach((h, j) => h.open = j < f); if (latch && act.has(i) && same) { off(i); return refresh3D(); } on(i, f); refresh3D(); return; }
    if (latch && act.has(i)) off(i); else on(i);
  }
  const release = (i, force) => { if (!latch || force) off(i); };
  let tuneT = [];
  function tune() {
    if (tuneT.length) { tuneT.forEach(clearTimeout); tuneT = []; quiet(); $('tune').textContent = 'Play a tune'; return; }
    Sound.start(); const at = m => { let b = null; D.pipes.forEach((p, i) => { const n = O.nearest(alone({ ...p, holes: p.holes.map(h => ({ ...h, open: false })) }).hz); if (n.midi === m) b = b || { i }; }); if (!b) D.pipes.forEach((p, i) => { for (let f = 1; f <= p.holes.length && !b; f++) if (O.nearest(O.pitch(p, D.temp, p.holes.map((h, j) => j < f))).midi === m) b = { i, f }; }); return b; };
    // Ode to Joy, with a bass note under each half bar where the organ has one
    const mel = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, -62, 62, 0, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, -60, 60], bass = { 0: 48, 4: 55, 8: 48, 12: 55, 16: 48, 20: 55, 24: 48, 28: 55, 30: 48 }, beat = 420; let hit = 0, t = 0;
    const later = (f, ms) => tuneT.push(setTimeout(f, ms)), notes = D.pipes.length > 2;
    mel.forEach((m, k) => { const len = m < 0 ? 1.5 : k === 14 ? 0.5 : m === 0 ? 1 : k > 28 && k === 30 ? 2 : 1; const n = at(Math.abs(m)) || at(Math.abs(m) + 12) || at(Math.abs(m) - 12); if (m && n) { hit++; later(() => press2(n), t); later(() => off(n.i), t + len * beat - 45); } const b = bass[k] && at(bass[k]); if (b && notes) { later(() => on(b.i), t); later(() => off(b.i), t + 3.6 * beat); } t += len * beat; });
    const press2 = n => { if (n.f !== undefined) D.pipes[n.i].holes.forEach((h, j) => h.open = j < n.f); else D.pipes[n.i].holes.forEach(h => h.open = false); on(n.i); if (D.pipes[n.i].holes.length) refresh3D(); };
    if (!hit) { tuneT.forEach(clearTimeout); tuneT = []; $('live').textContent = 'This design has none of the notes for the tune.'; return; }
    $('tune').textContent = 'Stop'; later(() => { tuneT = []; $('tune').textContent = 'Play a tune'; quiet(); }, t + 200);
  }

  // ---------- keys ----------
  // Computer keys in playing order, by position on the board, so Q is always the top left letter.
  const BOARD = [...'QWERTYUIOP'].map(c => ['Key' + c, c]).concat([['BracketLeft', '['], ['BracketRight', ']']], [...'ASDFGHJKL'].map(c => ['Key' + c, c]), [['Semicolon', ';'], ['Quote', "'"]], [...'ZXCVBNM'].map(c => ['Key' + c, c]), [['Comma', ','], ['Period', '.'], ['Slash', '/']]);
  let board = {};                                                   // key code -> {i, f}, lowest note first, then as on screen
  function keys() {
    const caps = D.pipes.flatMap((p, i) => Array.from({ length: p.holes.length + 1 }, (_, f) => {
      const holed = p.holes.length > 0, x = alone(holed ? { ...p, holes: p.holes.map((h, j) => ({ ...h, open: j < f })) } : p), n = O.nearest(x.hz);
      return { i, f: holed ? f : undefined, midi: n.midi, name: n.name, tip: holed ? `, ${f} holes open` : '', sub: holed ? '○'.repeat(f) + '●'.repeat(p.holes.length - f) : x.v.k === 'silent' ? 'breath' : sign(n.cents) };
    }));
    board = {}; [...caps].sort((a, b) => a.midi - b.midi).slice(0, BOARD.length).forEach((c, k) => { const [code, letter] = BOARD[k]; board[code] = { i: c.i, f: c.f }; c.letter = letter; });
    $('keys').innerHTML = caps.map(c => `<button class="${c.i === sel ? 'sel' : ''}" data-i="${c.i}"${c.f === undefined ? '' : ` data-f="${c.f}"`} aria-label="Pipe ${c.i + 1}${c.tip}, ${c.name}"${c.letter ? ` aria-keyshortcuts="${esc(c.letter)}"` : ''}>${c.letter ? `<kbd>${esc(c.letter)}</kbd>` : ''}${c.name}<small>${c.sub}</small></button>`).join('');
  }
  const kd = new Map();
  $('keys').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); const i = +b.dataset.i; kd.set(e.pointerId, i); try { b.setPointerCapture(e.pointerId); } catch (x) {} choose(i, true); press(i, b.dataset.f === undefined ? undefined : +b.dataset.f); });
  for (const t of ['pointerup', 'pointercancel']) $('keys').addEventListener(t, e => { if (kd.has(e.pointerId)) { release(kd.get(e.pointerId)); kd.delete(e.pointerId); } });
  $('keys').addEventListener('keydown', e => { const b = e.target.closest('button'); if (b && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(+b.dataset.i, b.dataset.f === undefined ? undefined : +b.dataset.f); } });
  $('keys').addEventListener('keyup', e => { const b = e.target.closest('button'); if (b && (e.key === ' ' || e.key === 'Enter')) release(+b.dataset.i); });
  const held = new Map();                                           // key code -> note, in the order pressed
  const typing = t => /SELECT|TEXTAREA/.test(t.tagName) || (t.tagName === 'INPUT' && t.type !== 'range');
  addEventListener('keydown', e => {
    const n = board[e.code]; if (!n || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || $('picker').open) return;
    e.preventDefault(); if (e.repeat || held.has(e.code)) return; held.set(e.code, n); press(n.i, n.f);
  });
  addEventListener('keyup', e => {
    const n = held.get(e.code); if (!n) return; held.delete(e.code); if (latch) return;
    const still = [...held.values()].filter(q => q.i === n.i).pop(); if (!still) release(n.i); else if (still.f !== n.f) press(still.i, still.f);   // back to the note still held on that pipe
  });
  addEventListener('blur', () => { held.clear(); if (!latch && !tuneT.length) quiet(); });

  // ---------- panel ----------
  const slider = (id, label, v, a, b, st, unit, note = '') => `<label class="sl"><span>${label} <em>${note}</em></span><input type="range" id="${id}" data-k="${id}" min="${a}" max="${b}" step="${st}" value="${v}"><input type="number" data-k="${id}" min="${a}" max="${b}" step="${st}" value="${v}" aria-label="${label} in ${unit}"></label>`;
  const opts = (list, v) => list.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const NOTES = Array.from({ length: 73 }, (_, i) => [i + 24, O.noteName(i + 24)]);
  const foldText = p => { const q = O.plan(p); return `then ${q.legs.slice(1).map(l => r1(l) + ' mm').join(', ')}, with ${q.n * 2} elbows and ${q.n} joiner${q.n > 1 ? 's' : ''} of ${r1(q.j)} mm between elbows`; };
  const view = {
    pipe() {
      const p = D.pipes[sel], s = O.sizeOf(p.s), od = p.od || s.od, wall = p.wall || s.wall, maxL = Math.max(1300, p.L * 1.2 | 0);
      return `<div class="head"><div><h2 id="title"></h2><p id="note" class="soft"></p></div><div class="tools"><button id="addtop">Add</button><button id="prev" aria-label="Previous pipe">‹</button><button id="next" aria-label="Next pipe">›</button></div></div>
      <p id="verdict" class="verdict"></p>
      <div class="row"><label for="note-sel">Aim for<select id="note-sel">${opts(NOTES, p.note)}</select></label><label for="size">Pipe<select id="size">${opts(O.SIZES.map(z => [z.id, z.name]), p.s)}</select></label><label for="end">Far end<select id="end">${opts([['open', 'Open'], ['capped', 'Capped']], p.end)}</select></label></div>
      <div class="row"><button id="auto" class="main">Tune and voice it for me</button><button id="ideal">Choose size and bends too</button></div>
      <h3>Length</h3>${slider('L', 'Mouth to far end', p.L, 60, maxL, 1, 'mm', 'mm, longer is lower')}
      <h3>Bends</h3><p class="soft">Fold a long pipe back on itself with PVC elbows. The note stays about the same and the organ gets shorter.</p><div class="row"><label for="folds">Folds<select id="folds">${opts([[0, 'Straight'], [1, 'Fold once, 2 elbows'], [2, 'Fold twice, 4 elbows'], [3, 'Fold 3 times, 6 elbows']], p.folds || 0)}</select></label>${p.folds ? `<label>Elbow radius, mm<input type="number" id="rb" data-m="rb" value="${Math.round(O.plan(p).Rb)}"></label>` : ''}</div><p id="tall"></p>
      <h3>The mouth</h3><div id="mouthpic"></div><div class="row"><button id="closer">Look at it in 3D</button><button id="whole">Whole organ</button></div>
      ${slider('H', 'Cut-up', p.H, 3, 80, 0.5, 'mm', 'mm, slot to lip')}${slider('d', 'Air slot', p.d, 0.2, 2.5, 0.05, 'mm', 'mm')}${slider('mouth', 'Mouth width', p.mouth, 50, 130, 1, 'degrees', '° around the pipe')}
      <div class="gauge" id="gauge"></div><p class="soft" id="advice"></p>
      <h3>Hand valve</h3>${slider('valve', 'Open', Math.round(p.valve * 100), 5, 100, 1, 'per cent', '%')}
      <h3>Key holes</h3><p class="soft">${p.holes.length ? 'Open them in order from the top. Tap a red pad on the pipe to open or shut it.' : 'Holes let one pipe play several notes, one at a time.'}</p>
      <div id="holes">${p.holes.map((h, i) => `<div class="hole"><button data-open="${i}" aria-label="Hole ${i + 1}, ${h.open ? 'open' : 'shut'}">${h.open ? '○' : '●'}</button><label>From mouth, mm<input type="number" id="hx${i}" data-hx="${i}" value="${h.x}" min="5" max="${p.L}"></label><label>Hole, mm<input type="number" id="hd${i}" data-hd="${i}" value="${h.d}" step="0.5" min="2" max="60"></label><button data-del="${i}" aria-label="Remove hole ${i + 1}">×</button></div>`).join('')}</div><p id="fing"></p>
      <div class="row"><button id="addhole">Add a hole</button><button id="scale4">Place a 5-note scale</button>${p.holes.length ? '<button id="nohole">Remove all</button>' : ''}</div>
      <h3>Measured pipe</h3><p class="soft">Sizes vary by maker. Measure your offcut and enter it.</p><div class="row"><label>Outside, mm<input type="number" id="od" data-m="od" value="${od}" step="0.1"></label><label>Wall, mm<input type="number" id="wall" data-m="wall" value="${wall}" step="0.1"></label><label>Foot, mm<input type="number" id="foot" data-m="foot" value="${p.foot}"></label></div>
      <div class="row"><button id="addpipe">Add a pipe</button><button id="copypipe">Duplicate</button><button id="left">Move left</button><button id="right">Move right</button><button id="delpipe">Delete pipe</button></div>
      <h3>What to trust</h3><p>Pitch, airflow and box pressure come from standard pipe and fan formulas. Expect a real pipe within about half a semitone before trimming.</p><p>Whether a pipe speaks, its tone and its loudness are rules of thumb. They assume a sharp, straight lip and an even slot. Build one test pipe before you cut the rest.</p>`;
    },
    wind() {
      const w = D.wind; return `<h2 id="bellows"></h2><p id="why"></p><div class="stat" id="wstat"></div>
      <h3>Blower</h3><label for="blower">Type<select id="blower">${opts([['', 'My own figures'], ...BLOWERS.map((b, i) => [i, b[0]])], Math.max(-1, BLOWERS.findIndex(b => b[1] === w.pmax && b[2] === w.qmax)) < 0 ? '' : BLOWERS.findIndex(b => b[1] === w.pmax && b[2] === w.qmax))}</select></label>
      ${slider('pmax', 'Pressure when blocked', w.pmax, 300, 3500, 50, 'Pa', 'Pa')}${slider('qmax', 'Flow when wide open', w.qmax, 100, 1800, 10, 'cubic metres an hour', 'm³/h')}
      <p class="soft">Blower figures are one maker's catalogue values. The label on yours may say Pa and m³/h (or CFM: multiply by 1.7).</p>
      <h3>Letting out the extra air</h3><label for="mode">Method<select id="mode">${opts([['spill', 'Spill hole with a slide'], ['flap', 'Weighted flap'], ['none', 'Nothing, sealed box']], w.mode)}</select></label>
      ${w.mode === 'spill' ? slider('spill', 'Spill hole', w.spill, 0, 220, 1, 'mm', 'mm across') + '<button id="setspill" class="main">Set it for 650 Pa</button>' : w.mode === 'flap' ? slider('set', 'Flap lifts at', w.set, 200, 2500, 10, 'Pa', 'Pa') : '<p class="warn">The blower has nowhere to send its air, so it runs hot and overblows the pipes.</p>'}
      <h3>Valves and air</h3>${slider('bore', 'Valve bore', D.bore, 8, 50, 1, 'mm', 'mm')}${slider('temp', 'Room temperature', D.temp, 5, 40, 1, 'degrees Celsius', '°C, warmer is sharper')}${slider('gap', 'Space between pipes', D.gap, 5, 120, 1, 'mm', 'mm')}<button id="retune">Retune every pipe to these settings</button>`;
    },
    cuts() {
      const by = needs(D.pipes);
      return `<h2>Build it</h2><p class="soft">An A4 PDF with the shopping list, every cut, the wind box and a page for each pipe with full-size paper templates.</p><button id="pdf" class="main">Save the PDF cut sheet</button><p id="pdfmsg" role="status"></p>
      <h3>Mark from the bottom end</h3><p class="soft">All in mm. Cut every pipe 3% long, then trim the far end to the note.</p>
      <div class="scroll"><table><tr><th>Pipe</th><th>Slot at</th><th>Lip at</th><th>Mouth wide</th><th>Slot</th><th>Top at</th></tr>${D.pipes.map(p => { const g = O.geo(p); return `<tr><td>${O.noteName(p.note)}, ${esc(O.sizeOf(p.s).name)}${p.end === 'open' ? '' : ', capped'}</td><td>${r1(p.foot)}</td><td>${r1(p.foot + p.H, 1)}</td><td>${r1(g.od * Math.PI * p.mouth / 360)}</td><td>${r1(p.d, 2)}</td><td>${r1(p.foot + O.plan(p).legs[0])}</td></tr>`; }).join('')}</table></div>
      ${D.pipes.some(p => O.plan(p).n) ? '<h3>Folded pipes</h3><p class="soft">The table shows where the first length ends. These follow it. Each length runs to the stop inside the elbow, so check the elbow radius on your fittings.</p>' + D.pipes.filter(p => O.plan(p).n).map(p => `<p>${O.noteName(p.note)}: ${foldText(p)}</p>`).join('') : ''}
      ${D.pipes.some(p => p.holes.length) ? '<h3>Key holes</h3>' + D.pipes.filter(p => p.holes.length).map(p => `<p>${O.noteName(p.note)}: ${p.holes.map(h => `${r1(h.d, 1)} mm hole at ${r1(p.foot + h.x)}`).join(', ')}</p>`).join('') : ''}
      <h3>Pipe needed</h3><p class="soft">Enter what you have left over, in metres.</p><table><tr><th>Size</th><th>Need</th><th>Have</th><th></th></tr>${Object.keys(by).map(k => `<tr><td>${esc(O.sizeOf(k).name)}</td><td>${r1(by[k], 2)} m</td><td><input type="number" id="st${k}" data-stock="${k}" step="0.1" min="0" value="${esc(stock[k] ?? '')}" aria-label="Metres of ${esc(O.sizeOf(k).name)}"></td><td id="ok${k}"></td></tr>`).join('')}</table>
      <h3>Also</h3><p>${D.pipes.length} hand valves, ${D.pipes.length} bottom caps, ${D.pipes.filter(p => p.end !== 'open').length} top caps, ${D.pipes.length} slot plates${D.pipes.some(p => O.plan(p).n) ? `, ${D.pipes.reduce((s, p) => s + 2 * O.plan(p).n, 0)} elbows (90°), and a strap to hold up each folded pipe` : ''}.</p><button id="copycuts">Copy the cut list</button>`;
    },
    designs() {
      return `<h2>Start from a design</h2><p><a href="https://pipeorgan.creativeranges.org/guide.html">Pipe length chart and design guide</a></p><div class="list">${PRESETS.map((q, i) => `<button class="wide" data-preset="${i}">${q[0]}<span>${q[1]}</span></button>`).join('')}</div>
      <h3>Your versions</h3><div class="row"><label>Name<input id="name" value="Version ${saved.length + 1}"></label></div><button id="save" class="main">Save this version</button>
      <div class="list">${saved.map((q, i) => { const W = O.wind(q.D.wind, q.D.bore, q.D.pipes.map(p => ({ p, open: p.valve }))); return `<div class="saved"><button class="wide" data-load="${i}">${esc(q.name)}<span>${q.D.pipes.length} pipes, ${r1(q.D.pipes.reduce((s, p) => s + p.L + p.foot, 0) / 1000, 1)} m of pipe, ${r1(W.pipes, 1)} L/s</span></button><button data-drop="${i}" aria-label="Delete ${esc(q.name)}">×</button></div>`; }).join('') || '<p class="soft">None yet. Versions stay in this browser only.</p>'}</div>
      <h3>Move a design</h3><p class="soft">Copy this text to keep a design, or paste one in and load it.</p><textarea id="code" spellcheck="false" aria-label="Design as text">${esc(JSON.stringify(D))}</textarea><div class="row"><button id="copycode">Copy</button><button id="loadcode">Load this text</button></div><p id="msg" role="status"></p>`;
    }
  };
  function mouthPic(p) {
    const g = O.geo(p), w = 370, h = 236, sc = Math.min(5, 150 / (p.H + 14), 190 / g.od), xr = 206, y0 = 178, X = v => xr + v * sc, Y = v => y0 - v * sc, t = g.wall, bev = t * 2.6, H = p.H, back = Math.max(8, xr - g.id * sc), top = 14, bot = 232, slot = Math.max(2, p.d * sc), pv = 'light-dark(#c9ced6,#7e899d)', pl = '#b98548';
    const txt = (x, y, s, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
    return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Side section through the mouth: cut-up ${H} mm, air slot ${p.d} mm">
      <path d="M${X(t)} ${bot}V${y0}H${xr}V${bot}Z" style="fill:${pv}"/><path d="M${xr} ${Y(H)}L${X(t)} ${Math.max(top, Y(H + bev))}V${top}H${xr}Z" style="fill:${pv}"/>
      <path d="M${back - t * sc} ${top}h${t * sc}V${bot}h${-t * sc}Z" style="fill:${pv}"/><rect x="${back}" y="${y0}" width="${xr - slot - back}" height="${Math.min(40, 8 * sc)}" fill="${pl}"/>
      <path d="M${xr - slot / 2} ${bot}V${(y0 + Y(H)) / 2 + 4}" style="stroke:var(--blue);stroke-width:${Math.max(2, slot)};fill:none"/><path d="M${xr - slot / 2} ${y0 - 4}Q${xr - slot / 2} ${Y(H * 0.7)} ${xr - 12} ${Y(H) - 14}M${xr - slot / 2} ${y0 - 4}Q${xr + 2} ${Y(H * 0.7)} ${X(t) + 14} ${Y(H) - 4}" style="stroke:var(--blue);stroke-width:2;fill:none"/>
      <path d="M${X(t) + 22} ${y0}V${Y(H)}m-5 0h10m-10 ${H * sc}h10" style="stroke:var(--red);stroke-width:2;fill:none"/>
      ${txt(X(t) + 32, (y0 + Y(H)) / 2 + 5, `Cut-up ${H} mm`)}${txt(X(t) + 32, Math.max(28, Y(H) - 30), 'Lip, filed outside')}${txt(X(t) + 32, 222, `Slot ${p.d} mm`)}${txt((back + xr - slot) / 2, y0 + Math.min(40, 8 * sc) / 2 + 5, g.id * sc > 90 ? 'Slot plate' : '', 'middle')}</svg>`;
  }
  const css = { silent: 'bad', weak: 'warn', good: 'good', edgy: 'warn', over: 'bad' };
  function live() {                                                 // figures that follow the sliders
    if (tab === 'pipe') {
      const p = D.pipes[sel], x = alone(p), n = O.nearest(x.hz), g = x.g; $('title').textContent = `Pipe ${sel + 1}: ${n.name}`; $('note').textContent = `${r1(x.hz, 1)} Hz, ${cents(n.cents)}, using ${r1(x.Q, 1)} L/s`;
      $('verdict').textContent = x.v.t; $('verdict').className = 'verdict ' + css[x.v.k]; $('mouthpic').innerHTML = mouthPic(p);
      $('gauge').innerHTML = `<i style="left:${O.clamp(x.I / 5 * 100, 1, 99)}%"></i><b style="left:0">Breathy</b><b style="left:50%;transform:translateX(-50%)">Speaks</b><b style="right:0">Overblows</b>`;
      const tips = []; if (x.I < 1.8) tips.push('Lower the cut-up, or raise the pressure.'); if (x.I > 3.2) tips.push('Raise the cut-up, or close the valve a little.');
      if (x.ratio > 0.6) tips.push('The cut-up is tall for this mouth, so expect a dull tone.'); if (x.ratio < 0.18) tips.push('The cut-up is very low for this mouth, so the lip is hard to file true.');
      if (p.d < 0.4) tips.push('A slot under 0.4 mm is hard to keep even.'); if (x.slim > 22) tips.push('Long and thin: it will want to jump to a higher note.'); if (x.slim < 5) tips.push('Short and fat: weak, with a wandering pitch.');
      if (x.Pf < 0.8 * O.wind(D.wind, D.bore, []).P && p.valve > 0.9) tips.push('The valve bore is choking this pipe.');
      $('advice').textContent = `Speaking number ${r1(x.I, 1)}, aim for 2 to 3. The mouth is ${r1(g.W)} mm wide inside. ${tips.join(' ')}`;
      const q = O.plan(p), up = (q.top + 860) / 1000, st = (p.foot + p.L + 860) / 1000;
      $('tall').textContent = `Stands ${r1(up, 2)} m from the floor` + (q.n ? `, or ${r1(st, 2)} m if straight. It reaches ${r1(q.depth)} mm behind.` : '.') + (q.n < (p.folds || 0) ? ` Too short for ${p.folds} folds, so it shows ${q.n || 'none'}.` : '') + (up > 2.3 ? ` That may not fit under a ceiling. ${(p.folds || 0) < 3 ? 'Add a fold.' : 'Try capping it.'}` : '');
      $('fing').textContent = p.holes.length ? 'Gives ' + Array.from({ length: p.holes.length + 1 }, (_, f) => { const q = O.nearest(O.pitch(p, D.temp, p.holes.map((h, j) => j < f))); return `${q.name} (${cents(q.cents).replace(' cents', '')})`; }).join(', ') + ' as they open.' : '';
    }
    if (tab === 'wind') {
      const w0 = O.wind(D.wind, D.bore, []), w1 = O.wind(D.wind, D.bore, all()), k = w1.pipes / (D.wind.qmax / 3.6), drop = 1 - w1.P / w0.P, need = k > 0.5 || drop > 0.2, hot = w0.P > 1200;
      const bend = D.pipes.map(p => Math.abs(1200 * Math.log2(O.sound(p, D.temp, D.bore, w1.P, p.valve).hz / alone(p).hz))).filter(c => c < 300);
      $('bellows').textContent = hot ? 'Too much pressure' : need ? 'This design needs steadier wind' : 'No bellows needed';
      $('why').textContent = hot ? `The box sits at ${r1(w0.P)} Pa, and these mouths want about 500 to 900. Let more air out. Bellows would not help.` : need ? `With every pipe on, the box drops from ${r1(w0.P)} to ${r1(w1.P)} Pa. Use a weighted flap, or a smaller spill hole.` : `Every pipe at once takes ${r1(w1.pipes, 1)} L/s. The blower can move about ${r1(D.wind.qmax / 3.6)} L/s, so the job is letting air out, not storing it.`;
      $('wstat').innerHTML = [[`${r1(w0.P)} Pa`, `in the box, nothing playing (${r1(w0.P / 9.81)} mm of water)`], [`${r1(w1.P)} Pa`, 'with every pipe on'], [`${r1(k * 100, 1)}%`, 'of the blower used by all the pipes'], [`${r1(bend.length ? Math.max(...bend) : 0)} cents`, 'worst pitch sag, a rough estimate']].map(q => `<div><b>${q[0]}</b>${q[1]}</div>`).join('');
    }
    if (tab === 'cuts') document.querySelectorAll('[data-stock]').forEach(e => { const k = e.dataset.stock, need = parseFloat(e.closest('tr').cells[1].textContent), c = $('ok' + k); c.textContent = e.value === '' ? '' : +e.value >= need ? 'Enough' : 'Short'; c.className = +e.value >= need ? 'good' : 'bad'; });
  }
  function panel(keep) { const y = $('body').scrollTop; $('body').innerHTML = view[tab](); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); live(); $('body').scrollTop = keep ? y : 0; }
  function refresh3D() { if (window.THREE) Scene3D.build(D, sel); }
  let raf = 0; const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { refresh3D(); keys(); blow(); store(); }); };
  function changed(full = true) { if (sel >= D.pipes.length) sel = D.pipes.length - 1; if (full) panel(true); else live(); soon(); }
  function choose(i, quietly) { if (i === sel && (tab === 'pipe' || quietly)) return; sel = i; mark = ''; if (!quietly) tab = 'pipe'; if (tab === 'pipe') panel(true); refresh3D(); document.querySelectorAll('#keys button').forEach(b => b.classList.toggle('sel', +b.dataset.i === i)); store(); }
  // retune and voice a pipe after a change, and put its key holes back on the same steps above it
  function refit(p, change) {
    const was = p.holes.map((h, i) => O.nearest(O.pitch(p, D.temp, p.holes.map((_, j) => j <= i))).midi - p.note).filter(k => k > 0), dia = Math.max(...p.holes.map(h => h.d));
    if (change) change(p); Object.assign(p, O.autoPipe(p, D.temp, chestP())); if (p.holes.length) p.holes = O.placeHoles(p, was.map(k => p.note + k), D.temp, Math.min(dia, O.geo(p).id * 0.5)); return p;
  }
  const edit = (f, full = true, tag) => { snap(tag); f(D.pipes[sel]); changed(full); };
  const swap = (d) => { snap(); tuneT.forEach(clearTimeout); tuneT = []; $('tune').textContent = 'Play a tune'; quiet(); D = d; changed(); };
  const chestP = () => O.wind(D.wind, D.bore, []).P * 0.96;
  const copy = (t, b) => navigator.clipboard.writeText(t).then(() => { const o = b.textContent; b.textContent = 'Copied'; setTimeout(() => b.textContent = o, 1400); }).catch(() => { b.textContent = 'Could not copy'; });

  $('body').addEventListener('input', e => {
    const t = e.target, k = t.dataset.k, v = +t.value; if (t.value === '') return;
    if (t.dataset.stock) { stock[t.dataset.stock] = t.value; live(); return store(); }
    if (k) {
      if (!Number.isFinite(v) || (t.type === 'number' && (v < +t.min || v > +t.max * 2))) return; document.querySelectorAll(`[data-k="${k}"]`).forEach(q => { if (q !== t) q.value = v; });
      const f = { L: p => p.L = v, H: p => p.H = v, d: p => p.d = v, mouth: p => p.mouth = v, valve: p => p.valve = O.clamp(v / 100, 0.05, 1) }[k]; if (f) return edit(f, false, k + sel);
      snap(k); if (k in D.wind) D.wind[k] = v; else D[k] = v; return changed(false);
    }
  });
  $('body').addEventListener('change', e => {
    const t = e.target, v = t.value, n = +v; mark = ''; const d = t.dataset, id = t.id;
    if (d.k || d.stock) return;
    if (id === 'note-sel') return edit(p => refit(p, q => q.note = n));
    if (id === 'size') return edit(p => refit(p, q => { q.s = v; delete q.od; delete q.wall; }));
    if (id === 'folds') return edit(p => refit(p, q => q.folds = n));
    if (id === 'end') return edit(p => refit(p, q => q.end = v));
    if (d.hx !== undefined && n > 0) return edit(p => p.holes[d.hx].x = O.clamp(n, 5, O.plan(p).legs[0] - 5)); if (d.hd !== undefined && n > 0) return edit(p => p.holes[d.hd].d = O.clamp(n, 2, O.geo(p).id * 0.8));
    if (d.m && n > 0) return edit(p => { const s = O.sizeOf(p.s); if (d.m === 'od') p.od = O.clamp(n, 12, 200); if (d.m === 'rb') { p.rb = O.clamp(n, 10, 400); return refit(p); } if (d.m === 'foot') p.foot = O.clamp(n, 40, 600); if (d.m === 'wall') p.wall = n; const od = p.od || s.od; if (p.wall) p.wall = O.clamp(p.wall, 0.5, od / 2 - 4); });
    if (id === 'blower' && v !== '') { snap(); D.wind.pmax = BLOWERS[v][1]; D.wind.qmax = BLOWERS[v][2]; D.wind.spill = O.spillFor(D.wind, D.bore, 650); return changed(); }
    if (id === 'mode') { snap(); D.wind.mode = v; return changed(); }
  });
  const move = q => { const j = sel + q; if (j < 0 || j >= D.pipes.length) return; snap(); quiet(); [D.pipes[sel], D.pipes[j]] = [D.pipes[j], D.pipes[sel]]; sel = j; changed(); };
  const add = p => { if (D.pipes.length >= 30) return; snap(); quiet(); D.pipes.splice(sel + 1, 0, p); sel++; changed(); };
  // Adding a pipe: ask its size, then aim it at the note that size suits best and the organ lacks.
  const suits = id => { const want = 60 - 16 * Math.log2(id / 54.9), have = new Set(D.pipes.map(p => p.note)), ok = NOTES.map(n => n[0]).filter(m => [0, 2, 4, 5, 7, 9, 11].includes(m % 12)), by = l => l.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0], free = by(ok.filter(m => !have.has(m))); return Math.abs(free - want) <= 7 ? free : by(ok); };
  // What a design needs of each pipe size, in metres.
  const needs = d => { const by = {}; d.forEach(p => { by[p.s] = (by[p.s] || 0) + O.stockFor(p); }); return by; };
  /* The best pipe for a note: open if that stays short, else capped; the diameter nearest a usual organ
     scale (from the leftovers entered in the cut list, if any are close); the fewest folds that stand under 2 m. */
  function suggest(note, foot = 120, but = -1) {
    const T = D.temp, P = chestP(), build = (s, end, folds) => { const p = { s, end, note, folds, foot, mouth: 90, H: 10, d: 0.8, L: 300, valve: 1, holes: [] }; return O.autoPipe(p, T, P); };
    const idOf = s => O.sizeOf(s).od - 2 * O.sizeOf(s).wall, best = pick(note, 'open'), end = build(best, 'open', 0).L <= 700 ? 'open' : 'capped', ideal = pick(note, end), fewest = s => { let p; for (let f = 0; f <= 3; f++) { p = build(s, end, f); if (O.plan(p).top + 860 <= 2000) break; } if (!O.plan(p).n) p.folds = 0; return p; };
    let p = fewest(ideal), from = '';
    if (Object.values(stock).some(v => +v > 0)) {
      const used = needs(D.pipes.filter((_, i) => i !== but)), off = s => Math.abs(Math.log(idOf(s) / idOf(ideal)));
      const c = O.SIZES.filter(s => s.id !== 'X' && +stock[s.id] > 0 && off(s.id) < 0.36).sort((a, b) => off(a.id) - off(b.id)).map(s => fewest(s.id)).find(q => needs([q])[q.s] <= +stock[q.s] - (used[q.s] || 0));
      if (c) { p = c; from = ' It fits your leftovers.'; } else from = ' Your leftovers in the cut list are too short for it.';
    }
    const q = O.plan(p), slim = (p.L + O.geo(p).em) / O.geo(p).id, all = (p.foot + p.L) / 1000;
    const say = `${O.sizeOf(p.s).name.replace(' ', ' mm ')}, ${p.end}, ${Math.round(p.L)} mm from mouth to end, ${q.n ? `folded ${['', 'once', 'twice', '3 times'][q.n]} with ${q.n * 2} elbows` : 'no bends'}. Stands ${r1((q.top + 860) / 1000, 2)} m${q.n ? `, or ${r1(all + 0.86, 2)} m if straight` : ''}.`;
    const why = (p.end !== 'open' ? ' Capped, because an open one would be about twice as long.' : '') + (slim > 22 ? ' It is thin for a note this low, so it may be slow to speak.' : '') + from;
    return { p, say: say + why };
  }
  let offer = null;
  const showOffer = () => { offer = suggest(+$('want').value); $('plan').textContent = offer.say; };
  function ask() {
    const full = D.pipes.length >= 30; $('pickh').textContent = full ? 'The organ is full at 30 pipes' : 'Add a pipe'; $('own').hidden = $('bynote').hidden = $('bysize').hidden = full;
    if (!full) { const have = new Set(D.pipes.map(p => p.note)), low = Math.min(...have), next = [...NOTES.map(n => n[0])].reverse().find(m => m < low && [0, 2, 4, 5, 7, 9, 11].includes(m % 12)) || low; $('want').innerHTML = opts(NOTES, next); showOffer(); }
    $('sizes').innerHTML = full ? '' : O.SIZES.filter(s => s.id !== 'X').map(s => { const [mm, kind] = s.name.split(' '); return `<button data-s="${s.id}"><b>${mm}</b><span>${kind === 'DWV' ? kind : 'Pressure'}, ${O.noteName(suits(s.od - 2 * s.wall))}<br>${s.od} mm</span></button>`; }).join('');
    $('picker').showModal();
  }
  function addSize(s, od, wall) {
    const z = O.sizeOf(s), p = make(60, 'open', s); if (od) { p.od = od; p.wall = O.clamp(wall, 0.5, od / 2 - 4); }
    p.note = suits((p.od || z.od) - 2 * (p.wall || z.wall)); Object.assign(p, O.autoPipe(p, D.temp, chestP())); $('picker').close(); tab = 'pipe'; add(p); $('body').scrollTop = 0;
  }
  $('want').onchange = showOffer; $('wantgo').onclick = () => { $('picker').close(); tab = 'pipe'; add(offer.p); $('body').scrollTop = 0; };
  $('sizes').onclick = e => { const b = e.target.closest('button'); if (b) addSize(b.dataset.s); };
  $('own').onsubmit = e => { e.preventDefault(); addSize('X', +$('owns').value, +$('ownw').value); };
  $('pickx').onclick = () => $('picker').close(); $('picker').onclick = e => { if (e.target === $('picker')) $('picker').close(); };
  // jsPDF is large, so it loads the first time the cut list opens.
  let pdfLib = null; const downloads = window.claude && claude.use ? claude.use('downloads').catch(() => null) : null;
  const loadPDF = () => pdfLib = pdfLib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { pdfLib = null; s.remove(); no({ code: 'offline' }); }; document.head.append(s); });
  async function savePDF(b) {
    const say = t => { if ($('pdfmsg')) $('pdfmsg').textContent = t; }, filename = 'pipe-organ-cut-sheet.pdf'; b.disabled = true; say('Making the PDF…');
    try {
      const data = cutSheet(D, await loadPDF()).output('blob');
      if (downloads) { const d = await Promise.race([downloads, new Promise(ok => setTimeout(ok, 8000, null))]); if (!d) throw { code: 'unavailable' }; await d.save({ filename, data }); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      say('Saved. Print it at 100%, not "fit to page".');
    } catch (e) { say({ declined: 'Not saved.', offline: 'The PDF maker did not load. Check your connection and try again.', rate_limited: 'A save is already open. Finish it, then try again.' }[e && e.code] || (e && e.code ? 'This app cannot save files. Open the workshop in a web browser and try again.' : 'The PDF could not be made. Try again.')); }
    if (b.isConnected) b.disabled = false;
  }
  const CLICK = {
    pdf: b => savePDF(b),
    prev: () => choose((sel + D.pipes.length - 1) % D.pipes.length), next: () => choose((sel + 1) % D.pipes.length),
    closer: () => window.THREE && Scene3D.closer(sel), whole: () => window.THREE && Scene3D.fit(),
    auto: () => edit(p => refit(p)),
    ideal: () => edit(p => { const was = p.holes.map((h, i) => O.nearest(O.pitch(p, D.temp, p.holes.map((_, j) => j <= i))).midi), q = suggest(p.note, p.foot, sel).p, v = p.valve; for (const k in p) delete p[k]; Object.assign(p, q, { valve: v }); if (was.length) p.holes = O.placeHoles(p, was, D.temp, 12); }),
    addhole: () => edit(p => { if (p.holes.length < 8) p.holes.push({ x: Math.round((p.holes.length ? Math.min(...p.holes.map(h => h.x)) : O.plan(p).legs[0]) * 0.8), d: 10, open: false }); }),
    scale4: () => edit(p => { p.holes = O.placeHoles(p, [2, 4, 5, 7].map(k => p.note + k), D.temp, Math.min(16, Math.max(8, O.geo(p).id * 0.33))); if (p.foot < 200) p.foot = 230; }), nohole: () => edit(p => p.holes = []),
    addpipe: () => ask(), addtop: () => ask(), copypipe: () => add(JSON.parse(JSON.stringify(D.pipes[sel]))), delpipe: () => { if (D.pipes.length > 1) { snap(); quiet(); D.pipes.splice(sel, 1); changed(); } }, left: () => move(-1), right: () => move(1),
    setspill: () => { snap(); D.wind.spill = O.spillFor(D.wind, D.bore, 650); changed(); }, retune: () => { snap(); D.pipes.forEach(p => refit(p)); changed(); },
    save: () => { saved.push({ name: $('name').value.trim() || `Version ${saved.length + 1}`, D: JSON.parse(JSON.stringify(D)) }); store(); panel(true); },
    copycode: b => copy($('code').value, b), loadcode: () => { try { const d = clean(JSON.parse($('code').value)); swap(d); $('msg').textContent = 'Loaded.'; } catch (e) { $('msg').textContent = 'That text is not a design. Copy the whole of it and try again.'; } },
    copycuts: b => copy(D.pipes.map((p, i) => { const g = O.geo(p); return `${i + 1}. ${O.noteName(p.note)}, ${O.sizeOf(p.s).name}, ${p.end}: slot ${r1(p.foot)}, lip ${r1(p.foot + p.H, 1)}, mouth ${r1(g.od * Math.PI * p.mouth / 360)} wide, slot gap ${p.d}, top ${r1(p.foot + O.plan(p).legs[0])}${O.plan(p).n ? ', ' + foldText(p) : ''}${p.holes.map(h => `, ${h.d} hole at ${r1(p.foot + h.x)}`).join('')}`; }).join('\n') + '\nAll in mm from the bottom end. Cut every pipe 3% long and trim the far end to pitch.', b)
  };
  $('body').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; mark = ''; if (CLICK[b.id]) return CLICK[b.id](b);
    if (d.open !== undefined) return edit(p => p.holes[d.open].open = !p.holes[d.open].open); if (d.del !== undefined) return edit(p => p.holes.splice(d.del, 1));
    if (d.preset !== undefined) { swap(PRESETS[d.preset][2]()); sel = 0; changed(); } if (d.load !== undefined) swap(JSON.parse(JSON.stringify(saved[d.load].D))); if (d.drop !== undefined) { saved.splice(d.drop, 1); store(); panel(true); } });
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; panel(); if (tab === 'cuts') loadPDF().catch(() => {}); });
  $('undo').onclick = () => { if (!undo.length) return; quiet(); D = JSON.parse(undo.pop()); mark = ''; $('undo').disabled = !undo.length; changed(); };
  $('tune').onclick = tune; $('hold').onclick = () => { latch = !latch; $('hold').setAttribute('aria-pressed', latch); if (!latch) quiet(); };
  $('xray').onclick = () => { xray = !xray; $('xray').setAttribute('aria-pressed', xray); if (window.THREE) { Scene3D.xray(xray); refresh3D(); } };

  load(); $('undo').disabled = true; keys(); panel();
  try { Scene3D.init({ playing: i => act.get(i), press: i => { choose(i); press(i); }, release, hole: (i, j) => { sel = i; tab = 'pipe'; edit(p => p.holes[j].open = !p.holes[j].open); } }); refresh3D(); $('load').remove(); }
  catch (e) { $('load').textContent = 'The 3D view could not start on this device. The keys, sound and figures still work.'; }
  window.App = { get D() { return D; }, act, choose, press, release };
}
