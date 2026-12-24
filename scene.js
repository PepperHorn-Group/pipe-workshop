/* The 3D organ. 1 unit = 100 mm. Pipes stand along x, mouths face +z. */
{
  const U = 0.01, MM = v => v * U, canvas = document.getElementById('view');
  let R, S, cam, organ, pickables = [], nodes = [], xray = false, dirty = true, playing = () => null, on = {}, size = [0, 0], fitted = '';
  const orbit = { az: 0.42, el: 0.16, r: 26, x: 0, y: 8 };
  const M = {};
  function init(cb) {
    on = cb; playing = cb.playing;
    R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
    S.add(new THREE.HemisphereLight(0xffffff, 0xb9a878, 0.72));
    const sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(-9, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 20, bottom: -4, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; S.add(sun);
    const mat = (c, r = 0.55, m = 0) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: r, metalness: m, side: THREE.DoubleSide });
    M.pvc = mat('#f4f3ee', 0.38); M.sel = mat('#ffffff', 0.35); M.sel.emissive = new THREE.Color('#2b62ff'); M.sel.emissiveIntensity = 0.16;
    M.dark = mat('#17191e', 0.9); M.cap = mat('#aeb4ba', 0.5); M.ply = mat('#d9ab6e', 0.75); M.edge = mat('#b98548', 0.8); M.red = mat('#d3221f', 0.4); M.brass = mat('#c9ccd1', 0.3, 0.6);
    M.blue = mat('#1546c8', 0.45); M.hose = mat('#e4572e', 0.6); M.pad = mat('#d3221f', 0.6);
    M.ghost = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    M.air = new THREE.MeshBasicMaterial({ color: new THREE.Color('#1546c8'), transparent: true, opacity: 0.8 });
    M.jet = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.2 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl);
    organ = new THREE.Group(); S.add(organ); input(); requestAnimationFrame(loop);
  }
  const add = (g, geom, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.castShadow = mat !== M.ghost && mat !== M.air && mat !== M.jet; m.receiveShadow = m.castShadow; g.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(MM(w), MM(h), MM(d));
  const cyl = (d, h, d2 = d) => new THREE.CylinderGeometry(MM(d2 / 2), MM(d / 2), MM(h), 28);
  const lathe = (pts, a0 = 0, a = Math.PI * 2) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(MM(p[0]), MM(p[1]))), 40, a0, a);
  const wallRing = (ro, ri, y0, y1) => [[ri, y0], [ro, y0], [ro, y1], [ri, y1], [ri, y0]];
  const BASE = 860, CHEST = 130;                                    // height of the pipe feet; box height
  function build(D, sel) {
    for (const c of [...organ.children]) { organ.remove(c); c.traverse(o => o.geometry && o.geometry.dispose()); }
    pickables = []; nodes = []; let x = 0; const xs = [];
    D.pipes.forEach(p => { const g = Organ.geo(p); xs.push(x + g.od / 2); x += g.od + D.gap; });
    const W = Math.max(400, x - D.gap), half = W / 2, topMax = Math.max(...D.pipes.map(p => Organ.plan(p).top)) + BASE;
    D.pipes.forEach((p, i) => pipe(p, i, xs[i] - half, i === sel, D));
    const f = new THREE.Group(); organ.add(f); const cw = W + 60, cy = 690;
    const side = (cw + 34) / 2;
    add(f, box(cw, CHEST, 260), M.ply, 0, MM(cy), 0); add(f, box(cw + 4, 17, 280), M.edge, 0, MM(cy + CHEST / 2), 0);
    for (const s of [-1, 1]) { add(f, box(17, 1080, 60), M.ply, MM(s * side), MM(540), MM(-110)); add(f, box(17, 690, 60), M.ply, MM(s * side), MM(345), MM(110)); add(f, box(17, 60, 420), M.edge, MM(s * side), MM(30), 0); add(f, box(17, 60, 280), M.ply, MM(s * side), MM(cy + 20), 0); }
    add(f, box(cw + 34, 60, 17), M.ply, 0, MM(200), MM(-110));
    const rack = add(f, box(cw + 34, 50, 17), M.ply, 0, MM(1050), MM(-90)); rack.name = 'rack';
    const w = D.wind;                                               // blower, hose, spill
    const b = new THREE.Group(); b.position.set(MM(-half * 0.35), 0, MM(-390)); organ.add(b);
    const drum = add(b, cyl(330, 210), M.blue, 0, MM(200), 0); drum.rotation.z = Math.PI / 2; add(b, box(260, 40, 330), M.dark, 0, MM(20), 0);
    const eye = add(b, cyl(170, 214), M.dark, 0, MM(200), 0); eye.rotation.z = Math.PI / 2;
    const path = new THREE.CatmullRomCurve3([[0, 330, 20], [0, 460, 40], [30, 620, 120], [60, cy, 262]].map(q => new THREE.Vector3(...q.map(MM))));
    add(b, new THREE.TubeGeometry(path, 30, MM(52), 16), M.hose);
    if (w.mode === 'spill') { const h = add(f, cyl(w.spill, 3), M.dark, MM(side + 9), MM(cy), 0); h.rotation.z = Math.PI / 2; h.scale.setScalar(Math.min(1, 116 / w.spill)); }
    if (w.mode === 'flap') { add(f, box(150, 14, 120), M.red, MM(half - 40), MM(cy + 84), MM(-60)); add(f, cyl(60, 40), M.brass, MM(half - 40), MM(cy + 108), MM(-60)); }
    const key = [W, topMax].map(v => Math.round(v / 60)).join(); orbit.want = { W: W + 160, H: topMax + 80 }; if (key !== fitted) { fitted = key; fit(); }
    dirty = true;
  }
  function pipe(p, i, x, sel, D) {
    const g = Organ.geo(p), G = new THREE.Group(); G.position.set(MM(x), MM(BASE), 0); organ.add(G);
    const skin = xray ? M.ghost : sel ? M.sel : M.pvc, ro = g.od / 2, ri = g.r, pl = Organ.plan(p), T = p.foot + pl.legs[0], a = p.mouth * Math.PI / 180, y0 = p.foot, y1 = p.foot + p.H;
    const parts = [add(G, lathe(wallRing(ro, ri, 0, y0)), skin), add(G, lathe(wallRing(ro, ri, y1, T)), skin), add(G, lathe(wallRing(ro, ri, y0, y1), a / 2, Math.PI * 2 - a), skin)];
    // the filed bevel above the mouth, the plate (languid) with its slot, the valve
    add(G, lathe([[ri + 0.5, y1 - 0.2], [ro + 0.4, y1 + g.wall * 2.6], [ro + 0.4, y1 + g.wall * 2.6 + 1]], -a / 2, a), xray ? M.ghost : M.cap);
    if (!xray) add(G, lathe([[ri * 0.93, y0], [ri * 0.93, y1 + 1]], -a / 2, a), M.dark);
    add(G, cyl(2 * ri - p.d * 2, 8), M.edge, 0, MM(y0 - 4), 0);
    parts.push(add(G, cyl(g.od + 7, 26), M.cap, 0, MM(8), 0));
    // elbows, joiners and the legs behind, for a folded pipe
    const tilt = (m, f) => { m.rotation.x = -f; return m; }, fit = xray ? M.ghost : M.cap;
    pl.segs.slice(1).forEach(q => {
      if (q.arc) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(MM(pl.Rb), MM(ro + 3.5), 18, 14, Math.PI / 2), fit), e = q.f, t = q.arc, cy = q.y - t * pl.Rb * Math.sin(e), cz = q.z - t * pl.Rb * Math.cos(e);
        // torus lies in x-y; map its x to world z and its y to world y, then turn it to where this elbow starts
        const b = Math.cos(e) * t, h = Math.sin(e) * t, ax = new THREE.Vector3(0, h, b), ay = new THREE.Vector3(0, Math.cos(e), -Math.sin(e)); m.matrixAutoUpdate = false;
        m.matrix.makeBasis(ax, ay, new THREE.Vector3().crossVectors(ax, ay)).setPosition(0, MM(cy), MM(cz)); m.castShadow = m.receiveShadow = !xray; G.add(m); parts.push(m);
      } else { const c = Organ.plan(p).at(q.x + q.len / 2), m = add(G, lathe(wallRing(ro, ri, -q.len / 2, q.len / 2)), skin, 0, MM(c.y), MM(c.z)); tilt(m, c.f); parts.push(m); }
    });
    if (p.end !== 'open') for (const [d, h, o, mt] of [[g.od + 7, 30, -7, M.cap], [20, 26, 20, M.red]]) { const e = pl.end, m = tilt(add(G, cyl(d, h), mt, 0, MM(e.y + o * Math.cos(e.f)), MM(e.z - o * Math.sin(e.f))), e.f); parts.push(m); }
    add(G, cyl(27, 105), M.pvc, 0, MM(-52), 0); add(G, cyl(44, 46), M.brass, 0, MM(-52), 0);
    const lever = new THREE.Group(); lever.position.set(0, MM(-52), MM(26)); G.add(lever); add(lever, cyl(12, 16), M.brass).rotation.x = Math.PI / 2;
    const arm = add(lever, box(76, 16, 7), M.red, MM(28), 0, MM(8)); lever.rotation.z = -0; parts.push(arm);
    const pads = p.holes.map((h, j) => {
      const m = add(G, cyl(h.d, 3), M.dark, 0, MM(p.foot + h.x), MM(ro)); m.rotation.x = Math.PI / 2; m.userData = { pipe: i, hole: j };
      const pad = add(G, cyl(h.d + 6, 5), M.pad, 0, MM(p.foot + h.x), MM(ro + 3)); pad.rotation.x = Math.PI / 2; pad.userData = m.userData; pad.visible = !h.open; pickables.push(m, pad); return pad;
    });
    const jet = add(G, lathe([[ri - p.d, y0], [ri + p.H * 0.06, y0 + p.H * 0.6], [ro + p.H * 0.3, y1 + p.H * 0.7]], -a / 2 * 0.92, a * 0.92), M.jet); jet.visible = false;
    const N = pl.n ? 140 : 60, air = add(G, new THREE.CylinderGeometry(1, 1, 1, 14, N, true), M.air); air.frustumCulled = false; air.visible = false;
    parts.forEach(m => { m.userData = { pipe: i }; pickables.push(m); });
    nodes[i] = { spots: Array.from({ length: N + 1 }, (_, q) => pl.at(p.L * q / N)), x, mid: BASE + p.foot + p.H / 2, lever, jet, air, N, p, g, pads, open: 0 };
  }
  // pressure pattern along the pipe for the sounding note
  function amps(n, hz, T) {
    const k = 2 * Math.PI * hz / (Organ.speed(T) * 1000), out = []; const p = n.p, g = n.g; let a = p.end === 'open' ? Math.sin(k * g.et) : 1, u = p.end === 'open' ? Math.cos(k * g.et) : 0, x = p.L;
    const go = d => { const C = Math.cos(k * d), Z = Math.sin(k * d); [a, u] = [a * C + u * Z, u * C - a * Z]; }, hs = p.holes.filter(h => h.open).sort((m, q) => q.x - m.x); let hi = 0;
    for (let i = n.N; i >= 0; i--) { const y = p.L * i / n.N; while (hs[hi] && hs[hi].x >= y) { const h = hs[hi++], b = h.d / 2; go(x - h.x); x = h.x; u += a * b * b / g.r ** 2 / Math.tan(k * (g.wall + b * (1.52 - 1.4 * b / g.r))); } go(x - y); x = y; out[i] = a; }
    const m = Math.max(...out.map(Math.abs)); return out.map(v => v / m);
  }
  function fit() {                                                  // whole organ, clear of the title and the keys
    const w = orbit.want; if (!w || !cam || !size[1]) return; const phone = innerWidth <= 860, t = Math.tan(cam.fov * Math.PI / 360), top = phone ? 84 : 76, bot = phone ? 72 : 104, free = Math.max(0.35, 1 - (top + bot) / size[1]);
    orbit.r = Math.max(MM(w.H) / 2 / t / free * 1.02, MM(w.W) / 2 / t / cam.aspect) + 1.5; orbit.x = 0; orbit.z = 0;
    orbit.y = MM(w.H) / 2 + (top - bot) / 2 / size[1] * 2 * t * orbit.r; dirty = true;
  }
  function closer(i) { const n = nodes[i]; orbit.x = MM(n.x); orbit.y = MM(n.mid) - 0.1; orbit.r = 7; orbit.az = 0.5; orbit.el = 0.22; dirty = true; }
  function loop(ms) {
    requestAnimationFrame(loop); draw(ms);
  }
  function draw(ms) {
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    if (r.width !== size[0] || r.height !== size[1]) { size = [r.width, r.height]; R.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); fit(); }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let live = false;
    nodes.forEach((n, i) => {
      const s = playing(i), want = s ? s.open : 0; if (Math.abs(n.open - want) > 0.01) { n.open += (want - n.open) * 0.35; live = true; } else n.open = want;
      n.lever.rotation.z = n.open * Math.PI / 2; const speaks = s && s.x.v.k !== 'silent'; if (n.jet.visible !== !!s) { n.jet.visible = !!s; live = true; }
      const show = !!(xray && speaks); if (show) {
        if (n.hz !== s.x.hz) { n.hz = s.x.hz; n.amp = amps(n, s.x.hz, s.T); } const osc = still ? 1 : Math.cos(ms / 190), pos = n.air.geometry.attributes.position, r0 = MM(n.g.r) * 0.92, row = 15;
        for (let j = 0; j <= n.N; j++) { const q = r0 * (0.12 + 0.88 * Math.abs(n.amp[n.N - j] * osc)); for (let k = 0; k < row; k++) { const t = k / 14 * Math.PI * 2, c = n.spots[n.N - j]; pos.setXYZ(j * row + k, Math.sin(t) * q, MM(c.y) + Math.cos(t) * q * Math.sin(c.f), MM(c.z) + Math.cos(t) * q * Math.cos(c.f)); } } pos.needsUpdate = true; live = live || !still;
      } if (n.air.visible !== show) { n.air.visible = show; live = true; } if (n.jet.visible && !still) { n.jet.scale.z = 1 + 0.05 * Math.sin(ms / 40 + i); live = true; }
    });
    if (!dirty && !live) return; dirty = false;
    cam.position.set(orbit.x + orbit.r * Math.sin(orbit.az) * Math.cos(orbit.el), orbit.y + orbit.r * Math.sin(orbit.el), orbit.r * Math.cos(orbit.az) * Math.cos(orbit.el)); cam.lookAt(orbit.x, orbit.y, 0); R.render(S, cam);
  }
  function hit(e) { const r = canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), c = new THREE.Raycaster(); c.setFromCamera(v, cam); const h = c.intersectObjects(pickables, false).find(h => h.object.visible || h.object.userData.hole != null); return h && h.object.userData; }
  function input() {
    const P = new Map(); let down = null, span = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { const h = hit(e); down = { x: e.clientX, y: e.clientY, h, moved: false }; if (h && h.hole == null) on.press(h.pipe); } else if (down && down.h && !down.moved) { down.moved = true; if (down.h.hole == null) on.release(down.h.pipe, true); } span = 0; });
    canvas.addEventListener('pointermove', e => {
      const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (span) zoom(span / s); span = s; orbit.y += dy * orbit.r * 0.0006; orbit.x -= dx * orbit.r * 0.0006 * Math.cos(orbit.az); dirty = true; return; }
      if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) { down.moved = true; if (down.h && down.h.hole == null) on.release(down.h.pipe, true); }
      if (down && down.moved) { orbit.az -= dx * 0.007; orbit.el = Math.min(1.35, Math.max(-0.05, orbit.el + dy * 0.006)); dirty = true; }
    });
    const up = e => { if (!P.delete(e.pointerId)) return; if (down && !down.moved && down.h) { if (down.h.hole != null) on.hole(down.h.pipe, down.h.hole); else on.release(down.h.pipe); } if (!P.size) down = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  function zoom(f) { orbit.r = Math.min(90, Math.max(3, orbit.r * f)); dirty = true; }
  window.Scene3D = { init, build, closer, fit, draw, orbit, touch() { dirty = true; }, xray(v) { xray = v; } };
}
