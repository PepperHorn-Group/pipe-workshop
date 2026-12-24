/* Sound: a steady additive tone per pipe plus breath noise, shaped by the physics. */
{
  let ctx, out, noise; const voices = new Map();
  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.55; out.connect(comp);
    const n = ctx.sampleRate * 1.6 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    const rev = ctx.createConvolver(), wet = ctx.createGain(); rev.buffer = ir; wet.gain.value = 0.22; out.connect(rev); rev.connect(wet); wet.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.resume().catch(() => {});
  }
  function wave(x, stopped) {
    const N = 20, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    const tilt = Organ.clamp(3.3 - (x.slim - 6) * 0.11 - (x.I - 2) * 0.55 + (x.ratio - 0.25) * 1.5, 1, 4);
    for (let i = 1; i <= N; i++) im[i] = i ** -tilt * (stopped && i % 2 === 0 ? 0.04 : 1);
    return ctx.createPeriodicWave(re, im);
  }
  function set(id, x, stopped) {                                    // start or update a voice
    if (!ctx) return; const t = ctx.currentTime, key = [stopped, x.slim.toFixed(1), x.I.toFixed(1), x.ratio.toFixed(2)].join();
    let v = voices.get(id);
    if (!v) {
      v = { o: ctx.createOscillator(), g: ctx.createGain(), n: ctx.createBufferSource(), f: ctx.createBiquadFilter(), ng: ctx.createGain() };
      v.n.buffer = noise; v.n.loop = true; v.f.type = 'bandpass'; v.g.gain.value = 0; v.ng.gain.value = 0;
      v.o.connect(v.g).connect(out); v.n.connect(v.f).connect(v.ng).connect(out); v.o.frequency.value = x.hz;
      v.o.start(); v.n.start(0, Math.random()); voices.set(id, v); v.fresh = true;
    }
    if (v.key !== key) { v.o.setPeriodicWave(wave(x, stopped)); v.key = key; }
    const loud = Organ.clamp(Math.sqrt(x.Q * x.Pf / 500), 0, 2) * Organ.clamp((x.hz / 260) ** -0.25, 0.6, 1.3);
    const tone = { silent: 0, weak: 0.3, good: 1, edgy: 1, over: 0.9 }[x.v.k] * loud * 0.2;
    const rise = (x.v.k === 'weak' ? 60 : 14) / x.hz;               // about 15 to 60 cycles to speak
    v.o.frequency.setTargetAtTime(x.hz, t, 0.03);
    v.g.gain.setTargetAtTime(tone, t, v.fresh ? rise : 0.05);
    v.f.frequency.value = Math.min(9000, x.hz * (x.v.k === 'silent' ? 5 : 3)); v.f.Q.value = 0.8;
    const br = loud * (x.v.k === 'silent' ? 0.05 : x.v.k === 'weak' ? 0.03 : 0.008);
    if (v.fresh) { v.ng.gain.setValueAtTime(loud * 0.05, t); v.fresh = false; }
    v.ng.gain.setTargetAtTime(br, t + 0.02, 0.05);
  }
  function stop(id) {
    const v = voices.get(id); if (!v) return; voices.delete(id); const t = ctx.currentTime;
    for (const g of [v.g, v.ng]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04); }
    v.o.stop(t + 0.4); v.n.stop(t + 0.4);
  }
  window.Sound = { start, set, stop, get state() { return ctx ? ctx.state : 'off'; }, voices };
}
