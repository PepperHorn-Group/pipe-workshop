/* Organ-pipe physics, no DOM. All public sizes in mm, pressures in Pa, flows in L/s.
   SOLID (textbook): resonance from length, end corrections and side holes; jet speed; airflow.
   ROUGH (rule of thumb): whether and how a pipe speaks (Ising number), tone colour, loudness. */
(function (root) {
  const SIZES = [
    { id: 'P20', name: '20 pressure', od: 26.7, wall: 1.6 },
    { id: 'P25', name: '25 pressure', od: 33.5, wall: 1.9 },
    { id: 'P32', name: '32 pressure', od: 42.2, wall: 2.4 },
    { id: 'D40', name: '40 DWV', od: 43, wall: 2.0 },
    { id: 'P40', name: '40 pressure', od: 48.2, wall: 2.7 },
    { id: 'D50', name: '50 DWV', od: 55.9, wall: 2.2 },
    { id: 'P50', name: '50 pressure', od: 60.3, wall: 3.3 },
    { id: 'D65', name: '65 DWV', od: 68.9, wall: 2.7 },
    { id: 'D80', name: '80 DWV', od: 82.5, wall: 2.9 },
    { id: 'P80', name: '80 pressure', od: 88.8, wall: 4.8 },
    { id: 'D100', name: '100 DWV', od: 110.2, wall: 3.2 },
    { id: 'X', name: 'Custom', od: 120, wall: 3.5 }
  ];
  const sizeOf = id => SIZES.find(s => s.id === id) || SIZES[5];
  const RHO = 1.2, NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const speed = T => 331.3 * Math.sqrt(1 + T / 273.15);            // m/s
  const noteHz = m => 440 * 2 ** ((m - 69) / 12);
  const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const nearest = f => { const x = 69 + 12 * Math.log2(f / 440), m = Math.round(x); return { midi: m, name: noteName(m), cents: (x - m) * 100 }; };

  // Everything the geometry gives. p: {s, od?, wall?, end, L, mouth (deg), H, d, holes:[{x,d,open}]}
  function geo(p) {
    const s = sizeOf(p.s), od = p.od || s.od, wall = p.wall || s.wall, id = od - 2 * wall, r = id / 2;
    const W = r * p.mouth * Math.PI / 180;                          // arc width of the mouth
    // Mouth end correction, 2.3 r^2 / sqrt(W H). With a quarter-circumference mouth cut up 1/4
    // it gives 1.46 D, close to Cavaille-Coll's workshop rule (1.36 D).
    const em = 2.3 * r * r / Math.sqrt(W * p.H), et = p.end === 'open' ? 0.61 * r : 0;
    return { od, wall, id, r, W, em, et, loss: p.folds ? plan(p).loss : 0 };
  }
  /* A folded pipe. p.folds turns back on itself, each made of two 90 degree elbows and a short joiner,
     running backwards. p.L is measured along the centre line. Uses fewer folds if the pipe is too short. */
  function plan(p) {
    const s = sizeOf(p.s), od = p.od || s.od, r = od / 2 - (p.wall || s.wall), Rb = Math.max(p.rb || 0.75 * od, od * 0.55);
    const j = Math.max(20, 104 + od / 2 - 2 * Rb), U = Math.PI * Rb + j, k = p.foot - Rb - od / 2 - 10, min = Math.max(1.5 * od, p.H + od);
    let n = p.folds || 0, legs = [p.L];
    for (; n > 0; n--) {
      const S = p.L - n * U, a = n === 1 ? S / 2 : n === 2 ? (S - 2 * k - Rb) / 3 : (S - 2 * k) / 4;
      legs = n === 1 ? [a, a] : n === 2 ? [a, a + k, a + k + Rb] : [a, a + k, a + k, a]; if (Math.min(...legs) >= min) break;
    }
    if (!n) legs = [p.L];
    const segs = []; legs.forEach((len, i) => { if (i) { const t = i % 2 ? 1 : -1; segs.push({ arc: t, len: Math.PI / 2 * Rb }, { len: j, join: true }, { arc: t, len: Math.PI / 2 * Rb }); } segs.push({ len, leg: i }); });
    let y = p.foot, z = 0, f = 0, x = 0, top = p.foot;               // f: heading, 0 is up, 90 degrees is backwards
    for (const g of segs) {
      Object.assign(g, { x, y, z, f }); const q = step(g, g.len, Rb); y = q.y; z = q.z; f = q.f; x += g.len; top = Math.max(top, y, g.arc ? step(g, g.len / 2, Rb).y : y);
    }
    const at = d => { const g = segs.find(g => d <= g.x + g.len + 1e-6) || segs[segs.length - 1]; return step(g, d - g.x, Rb); };
    // Air cuts the corner in a tight bend, so an elbow acts a little shorter than its centre line.
    const B = Math.min(0.98, r / Rb), loss = n * Math.PI * Rb * (1 - Math.sqrt((1 + Math.sqrt(1 - B * B)) / 2));
    return { n, Rb, j, legs, segs, at, loss, top: n ? top + od / 2 + 4 : p.foot + p.L, depth: n * (2 * Rb + j), end: { y, z, f } };
  }
  // The lengths to saw. The last length gets 3% of the speaking length extra, to trim to pitch.
  function pieces(p) {
    const q = plan(p), out = q.legs.map((l, i) => ({ name: i ? `Length ${i + 1}` : q.n ? 'Body' : 'Whole pipe', len: l + (i ? 0 : p.foot) }));
    out.forEach((c, i) => { c.cut = Math.ceil(c.len + (i === q.legs.length - 1 ? p.L * 0.03 : 0)); });
    for (let i = 0; i < q.n; i++) out.push({ name: `Joiner ${i + 1}`, len: q.j, cut: Math.ceil(q.j) });
    return out;
  }
  const stockFor = p => pieces(p).reduce((s, c) => s + c.cut + 5, 0) / 1000;   // metres, with 5 mm lost to each saw cut
  function step(g, d, Rb) {
    if (!g.arc) return { y: g.y + d * Math.cos(g.f), z: g.z - d * Math.sin(g.f), f: g.f };
    const f = g.f + g.arc * d / Rb, t = g.arc * Rb; return { y: g.y + t * (Math.sin(f) - Math.sin(g.f)), z: g.z + t * (Math.cos(f) - Math.cos(g.f)), f };
  }
  // March pressure p and flow u from the far end to the mouth; a root of p is a resonance.
  function residual(p, g, f, c, open) {
    const k = 2 * Math.PI * f / (c * 1000);
    let a = p.end === 'open' ? Math.sin(k * g.et) : 1, u = p.end === 'open' ? Math.cos(k * g.et) : 0, x = p.L - g.loss;
    const go = d => { const C = Math.cos(k * d), S = Math.sin(k * d); [a, u] = [a * C + u * S, u * C - a * S]; };
    const hs = p.holes.filter((h, i) => (open ? open[i] : h.open) && h.d > 0 && h.x < p.L - g.loss).sort((m, n) => n.x - m.x);
    for (const h of hs) {
      go(x - h.x); x = h.x;
      const b = h.d / 2, D = b / g.r, te = g.wall + b * (0.7 + 0.82 - 1.4 * D + 0.75 * D ** 2.7);   // outside and inside end corrections of a side hole
      u += a * (b * b) / (g.r * g.r) / Math.tan(k * te);
    }
    go(x + g.em); return a;
  }
  function modes(p, T, n, open) {
    const g = geo(p), c = speed(T), out = [], f0 = c * 1000 / (4 * (p.L + g.em + g.et)), df = f0 / 14;
    let f = f0 * 0.35, r0 = residual(p, g, f, c, open);
    for (let i = 0; i < 2000 && out.length < n; i++) {
      const f1 = f + df, r1 = residual(p, g, f1, c, open);
      if (r0 * r1 < 0) {
        let lo = f, hi = f1, rl = r0;
        for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2, rm = residual(p, g, m, c, open); if (rl * rm <= 0) hi = m; else { lo = m; rl = rm; } }
        out.push((lo + hi) / 2);
      }
      f = f1; r0 = r1;
    }
    return out;
  }
  const pitch = (p, T, open) => modes(p, T, 1, open)[0];
  const allShut = p => p.holes.map(() => false);
  function lengthFor(p, hz, T) {                                    // body length for a pitch, holes shut
    let lo = 20, hi = 6000; const q = { ...p };
    for (let i = 0; i < 50; i++) { q.L = (lo + hi) / 2; if (pitch(q, T, allShut(p)) > hz) lo = q.L; else hi = q.L; }
    return (lo + hi) / 2;
  }
  // Place holes so that opening them one by one, from the far end down, gives each note.
  // Holes that would run into each other keep a 7 mm bridge and get smaller instead.
  function placeHoles(p, notes, T, dia) {
    const q = { ...p, holes: [] }, leg = plan(p).legs[0]; let prev = null;
    for (const m of notes) {
      const h = { x: 0, d: dia, open: true }, hz = noteHz(m); q.holes = [...q.holes, h];
      const top = () => prev ? prev.x - prev.d / 2 - h.d / 2 - 7 : leg - h.d; let lo = 10, hi = top();
      if (hi < 25) { q.holes.pop(); break; }
      h.x = hi;
      if (pitch(q, T) > hz) { lo = 2; hi = dia; for (let i = 0; i < 30; i++) { h.d = (lo + hi) / 2; h.x = top(); if (pitch(q, T) > hz) hi = h.d; else lo = h.d; } h.d = Math.round(h.d * 2) / 2; h.x = top(); }
      else for (let i = 0; i < 40; i++) { h.x = (lo + hi) / 2; if (pitch(q, T) > hz) lo = h.x; else hi = h.x; }
      h.x = Math.round(h.x); prev = h;
    }
    return q.holes.map(h => ({ x: h.x, d: h.d, open: false }));
  }
  const jet = P => Math.sqrt(2 * Math.max(P, 0) / RHO);             // m/s
  const flueCdA = p => 0.7 * geo(p).W * p.d;                        // mm^2
  const footShare = (p, bore, open) => {                            // share of chest pressure left after the valve
    const Av = 0.7 * Math.PI * bore * bore / 4 * open; return Av <= 0 ? 0 : 1 / (1 + (flueCdA(p) / Av) ** 2);
  };
  const flow = (p, Pf) => flueCdA(p) * jet(Pf) / 1000;              // L/s
  const ising = (p, Pf, f) => Math.sqrt(2 * Math.max(Pf, 0) * p.d / 1000 / (RHO * (p.H / 1000) ** 3)) / f;
  function verdict(I, stopped) {
    if (I < 1.2) return { k: 'silent', t: 'Only breath', ok: 0 };
    if (I < 1.8) return { k: 'weak', t: 'Slow and weak', ok: 1 };
    if (I <= 3.2) return { k: 'good', t: 'Should speak well', ok: 2 };
    if (I <= (stopped ? 4.4 : 3.9)) return { k: 'edgy', t: 'Edgy, near overblowing', ok: 1 };
    return { k: 'over', t: stopped ? 'Overblows to the twelfth' : 'Overblows to the octave', ok: 0 };
  }
  // Mouth width stays; pick the slot and cut-up that put the Ising number at 2.5.
  function voice(p, f, Pf) {
    const W = geo(p).W, d = clamp(Math.round(W / 45 * 20) / 20, 0.4, 1.3);
    const H = Math.cbrt(2 * Pf * d / 1000 / (RHO * 6.25 * f * f)) * 1000;
    return { d, H: Math.round(clamp(H, W * 0.18, W * 0.7) * 2) / 2 };
  }
  // Tune length and voicing together (each shifts the other a little).
  function autoPipe(p, T, Pf) {
    let q = { ...p }; const hz = noteHz(p.note);
    for (let i = 0; i < 4; i++) { Object.assign(q, voice(q, hz, Pf)); q.L = lengthFor(q, hz, T); }
    q.L = Math.round(q.L); return q;
  }
  /* Wind. Blower curve P = pmax (1 - (Q/qmax)^2); qmax in m3/h. plays: [{p, open 0..1}] */
  function wind(w, bore, plays) {
    const Qm = w.qmax / 3.6, blow = Q => w.pmax * (1 - (Q / Qm) ** 2);
    const pipesQ = P => plays.reduce((s, a) => s + flow(a.p, P * footShare(a.p, bore, a.open)), 0);
    const leakA = 60, spillA = w.mode === 'spill' ? 0.62 * Math.PI * w.spill ** 2 / 4 : 0;
    const need = P => pipesQ(P) + (leakA * 0.62 + spillA) * jet(P) / 1000;
    let lo = 0, hi = w.pmax;
    for (let i = 0; i < 50; i++) { const P = (lo + hi) / 2; if (blow(need(P)) > P) lo = P; else hi = P; }
    let P = (lo + hi) / 2, Q = need(P);
    if (w.mode === 'flap' && P > w.set) { P = w.set; Q = Qm * Math.sqrt(1 - P / w.pmax); }
    return { P, pipes: pipesQ(P), blower: Q, spill: Math.max(0, Q - pipesQ(P)), used: pipesQ(P) / Qm };
  }
  function spillFor(w, bore, P) { let lo = 0, hi = 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (wind({ ...w, mode: 'spill', spill: m }, bore, []).P > P) lo = m; else hi = m; } return Math.round((lo + hi) / 2); }
  // One sounding pipe at chest pressure P with its valve open by `open`.
  function sound(p, T, bore, P, open) {
    const g = geo(p), Pf = P * footShare(p, bore, open), m = modes(p, T, 2), f0 = m[0], I = ising(p, Pf, f0), v = verdict(I, p.end !== 'open');
    let hz = v.k === 'over' ? m[1] : f0;
    hz *= 2 ** (clamp((I - 2.5) * 40, -60, 60) / 1200);             // rough: harder blowing sharpens
    return { hz, f0, I, v, Pf, Q: flow(p, Pf), g, ratio: p.H / g.W, slim: (p.L + g.em) / g.id };
  }
  const api = { SIZES, sizeOf, plan, pieces, stockFor, speed, noteHz, noteName, nearest, geo, modes, pitch, allShut, lengthFor, placeHoles, footShare, flow, ising, verdict, voice, autoPipe, wind, spillFor, sound, clamp };
  if (typeof module === 'object') module.exports = api; else root.Organ = api;
})(typeof window === 'object' ? window : globalThis);
