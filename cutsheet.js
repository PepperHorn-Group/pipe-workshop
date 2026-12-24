/* The printable cut sheet: turns a design into an A4 PDF. Needs jsPDF and physics.js, no DOM.
   Page 1 is the overview, then the cutting list and wind box, then one page for each pipe with
   full-size paper templates. Every measurement comes from physics.js, so it matches the 3D view. */
(function (root) {
  const O = typeof module === 'object' ? require('./physics.js') : root.Organ;
  const PAGE = { w: 210, h: 297, m: 14 }, INK = [22, 24, 29], SOFT = [90, 96, 107], LINE = [190, 194, 202], RED = [200, 30, 28], FILL = [241, 243, 246];
  const BOX = { deep: 260, high: 130, ply: 17, end: 30 };           // the wind box as the 3D view draws it
  const mm = (v, n = 0) => v.toFixed(n), plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
  const plain = s => String(s).replace(/♯/g, '#').replace(/([A-G])♭/g, '$1b').replace(/−/g, '-');   // the PDF's built-in font has no music signs

  function describe(D) {                                            // one record per pipe, with its number
    return D.pipes.map((p, i) => ({ p, n: i + 1, g: O.geo(p), q: O.plan(p), size: O.sizeOf(p.s).name, note: plain(O.noteName(p.note)) }));
  }

  function cutSheet(D, JsPDF, when = new Date()) {
    const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true }), pipes = describe(D);
    let y = PAGE.m;
    const color = c => { doc.setTextColor(...c); doc.setDrawColor(...c); };
    const text = (s, x, at, { size = 10, bold = false, c = INK, align = 'left', angle = 0 } = {}) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); color(c); doc.text(plain(s), x, at, { align, angle }); };
    const stroke = (c = INK, w = 0.25, dash = []) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.setLineDashPattern(dash, 0); };
    const para = (s, x, width, opt = {}) => { const size = opt.size || 10; doc.setFont('helvetica', 'normal'); doc.setFontSize(size); const rows = doc.splitTextToSize(plain(s), width); rows.forEach((r, i) => text(r, x, y + i * size * 0.46, { ...opt, size })); y += rows.length * size * 0.46 + 1.6; };
    const newPage = () => { doc.addPage(); y = PAGE.m + 4; };
    const room = need => { if (y + need > PAGE.h - PAGE.m - 6) newPage(); };
    const heading = (s, need = 24) => { room(need); y += 5; text(s, PAGE.m, y, { size: 13, bold: true }); y += 6; };

    // cols: [title, width, align]. A box to tick starts each row when tick is set.
    function table(cols, rows, tick) {
      const x0 = PAGE.m + (tick ? 6 : 0), h = 6.2;
      const head = () => { let x = x0; cols.forEach(([t, w, a]) => { text(t, a === 'right' ? x + w - 2 : x, y, { size: 8.5, c: SOFT, align: a }); x += w; }); y += 1.8; stroke(INK, 0.3); doc.line(PAGE.m, y, x, y); y += 4.4; };
      room(h * 3); head();
      rows.forEach(r => {
        if (y + h > PAGE.h - PAGE.m - 6) { newPage(); head(); }
        let x = x0; if (tick) { stroke(SOFT, 0.25); doc.rect(PAGE.m, y - 3, 3.4, 3.4); }
        cols.forEach(([, w, a], i) => { text(r[i], a === 'right' ? x + w - 2 : x, y, { size: 9.5, align: a, bold: i === 0 }); x += w; });
        stroke(LINE, 0.15); doc.line(PAGE.m, y + 2, x, y + 2); y += h;
      });
    }

    // ---------- overview ----------
    y = 24; text('PVC pipe organ cut sheet', PAGE.m, y, { size: 22, bold: true }); y += 7;
    const folds = pipes.reduce((s, a) => s + a.q.n, 0), capped = pipes.filter(a => a.p.end !== 'open').length;
    text(`${plural(pipes.length, 'pipe')}, ${pipes.length - capped} open and ${capped} capped. Tuned for ${mm(D.temp)} °C. Made ${when.getDate()} ${when.toLocaleString('en-AU', { month: 'long' })} ${when.getFullYear()}.`, PAGE.m, y, { c: SOFT }); y += 6;
    elevation(PAGE.m, y, PAGE.w - 2 * PAGE.m, 92); y += 98;

    heading('Before you cut');
    ['Print at 100% or "actual size", not "fit to page". Check the ruler on each pipe page before you use its templates.',
      'Build one middle-sized pipe first and get it to speak. Pitch is calculated and should land within about half a semitone. Tone and loudness are rules of thumb.',
      'Measure your pipe. Makers vary, and the outside size and wall change the note.',
      'Every pipe is listed 3% long. Trim the far end a little at a time until it is in tune, with the organ at its working pressure.',
      'Cut PVC with a fine saw, and wear a mask and eye protection when you cut, drill or file it. Do not glue anything until the pipe speaks.'
    ].forEach((s, i) => { text(`${i + 1}.`, PAGE.m, y, { bold: true }); para(s, PAGE.m + 6, PAGE.w - 2 * PAGE.m - 6); });

    heading('Shopping and scrap pile', 40);
    const by = {}; pipes.forEach(a => { by[a.size] = (by[a.size] || 0) + O.stockFor(a.p); });
    const fittings = {}; pipes.forEach(a => { const f = fittings[a.size] = fittings[a.size] || { bottom: 0, top: 0, elbow: 0 }; f.bottom++; if (a.p.end !== 'open') f.top++; f.elbow += 2 * a.q.n; });
    table([['Pipe size', 42], ['Pipe to find', 34, 'right'], ['Bottom caps', 34, 'right'], ['End caps', 30, 'right'], ['90° elbows', 32, 'right']],
      Object.keys(by).map(k => [k, `${mm(by[k], 2)} m`, String(fittings[k].bottom), String(fittings[k].top), String(fittings[k].elbow)]), true);
    para(`Also ${plural(pipes.length, 'hand valve')} with about ${mm(D.bore)} mm bore, ${plural(pipes.length, 'slot plate')} cut from sheet at least 6 mm thick, ${folds ? 'a strap to hold up each folded pipe, ' : ''}and sealant for the joints. Pipe to find allows 5 mm for each saw cut.`, PAGE.m, PAGE.w - 2 * PAGE.m, { c: SOFT });

    // ---------- cutting list ----------
    newPage(); text('Cutting list', PAGE.m, y + 2, { size: 18, bold: true }); y += 9;
    para('Longest first within each size. "Cut at" includes the 3% to trim. "Finished" is the calculated length once in tune. Write the pipe number on each piece as you cut it.', PAGE.m, PAGE.w - 2 * PAGE.m, { c: SOFT }); y += 3;
    const pieces = pipes.flatMap(a => O.pieces(a.p).map(c => ({ ...c, a })));
    table([['Pipe size', 38], ['Pipe', 28], ['Piece', 50], ['Cut at, mm', 28, 'right'], ['Finished, mm', 30, 'right']],
      pieces.sort((a, b) => a.a.g.od - b.a.g.od || a.a.size.localeCompare(b.a.size) || b.cut - a.cut).map(c => [c.a.size, `${c.a.n}, ${c.a.note}`, c.name, mm(c.cut), mm(c.len)]), true);

    // ---------- wind ----------
    const W = O.wind(D.wind, D.bore, []), total = pipes.reduce((s, a) => s + a.g.od + D.gap, -D.gap), span = Math.max(400, total);
    heading('Wind box', 60);
    para(`Sheet box ${mm(span + 2 * BOX.end)} mm long, ${BOX.deep} mm deep and ${BOX.high} mm high outside, drawn in ${BOX.ply} mm plywood. Seal every joint. The box should sit at about ${mm(W.P)} Pa, which is ${mm(W.P / 9.81)} mm on a water gauge. ${{ spill: `Cut a ${mm(D.wind.spill)} mm spill hole with a slide over it, then close or open the slide to set the pressure.`, flap: `Fit a weighted flap that lifts at ${mm(D.wind.set)} Pa.`, none: 'This design has no way to let spare air out, so the blower may run hot and overblow the pipes. Add a spill hole.' }[D.wind.mode]}`, PAGE.m, PAGE.w - 2 * PAGE.m);
    para(`Designed around a blower that gives ${mm(D.wind.pmax)} Pa blocked and ${mm(D.wind.qmax)} m³/h wide open. Check the label on yours.`, PAGE.m, PAGE.w - 2 * PAGE.m); y += 3;
    let at = BOX.end; room(Math.min(16 + 6.2 * pipes.length, 230));
    text('Valve centres along the top of the box, measured from its left end', PAGE.m, y, { bold: true }); y += 6;
    table([['Pipe', 40], ['Centre at, mm', 34, 'right'], ['Pipe outside, mm', 40, 'right']], pipes.map(a => { const c = at + a.g.od / 2; at += a.g.od + D.gap; return [`${a.n}, ${a.note}`, mm(c), mm(a.g.od, 1)]; }), true);

    pipes.forEach(pipePage);
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) { doc.setPage(i); text(`Page ${i} of ${pages}`, PAGE.w - PAGE.m, PAGE.h - 9, { size: 8.5, c: SOFT, align: 'right' }); text('Pipe organ workshop. All measurements in mm.', PAGE.m, PAGE.h - 9, { size: 8.5, c: SOFT }); }
    return doc;

    // The whole organ from the front, to scale.
    function elevation(x, top, w, h) {
      const wide = pipes.reduce((s, a) => s + a.g.od + D.gap, -D.gap), tall = Math.max(...pipes.map(a => a.q.top)), k = Math.min(w / wide, (h - 10) / tall), base = top + h - 9;
      let at = x + (w - wide * k) / 2;
      pipes.forEach(({ p, g, q, n, note }) => {
        const od = g.od * k, c = at + od / 2, mw = Math.sin(Math.min(Math.PI / 2, p.mouth * Math.PI / 360)) * od;
        doc.setFillColor(...FILL); stroke(INK, 0.25); doc.rect(at, base - q.top * k, od, q.top * k, 'FD');
        if (q.n) doc.line(at, base - (q.top - g.od) * k, at + od, base - (q.top - g.od) * k);
        if (p.end !== 'open' && !q.n) { doc.setFillColor(...SOFT); doc.rect(at - 0.3, base - q.top * k, od + 0.6, Math.max(1, 26 * k), 'F'); }
        doc.setFillColor(...INK); doc.rect(c - mw / 2, base - (p.foot + p.H) * k, mw, Math.max(0.5, p.H * k), 'F');
        p.holes.forEach(o => doc.circle(c, base - (p.foot + o.x) * k, Math.max(0.35, o.d / 2 * k), 'F'));
        const small = pipes.length > 18; text(String(n), c, base + 4, { size: small ? 6.5 : 8.5, bold: true, align: 'center' }); text(note, c, base + 7.6, { size: small ? 6 : 8, c: SOFT, align: 'center' });
        at += od + D.gap * k;
      });
      stroke(INK, 0.4); doc.line(x, base, x + w, base);
    }

    // One pipe: marks to measure on the left, full-size templates on the right.
    function pipePage(a) {
      const { p, g, q, n, note, size } = a; newPage();
      const arc = g.od * Math.PI * p.mouth / 360, around = g.od * Math.PI;
      text(`Pipe ${n}: ${note}`, PAGE.m, y + 3, { size: 20, bold: true });
      text(`${size}, ${p.end}${q.n ? `, folded with ${q.n * 2} elbows` : ''}`, PAGE.w - PAGE.m, y + 3, { size: 12, align: 'right' }); y += 9;
      text(`Outside ${mm(g.od, 1)}, wall ${mm(g.wall, 1)}, inside ${mm(g.id, 1)}. Mouth to far end ${mm(p.L)} along the centre line. Target ${mm(O.noteHz(p.note), 1)} Hz.`, PAGE.m, y, { c: SOFT }); y += 6;
      const top = y, left = { x: PAGE.m, w: 74, h: q.n ? 120 : 190 };
      q.n ? sideView(a, left.x, top, left.w, left.h) : frontView(a, left.x, top, left.w, left.h);
      if (q.n) { y = top + left.h + 8; text('Pieces', PAGE.m, y, { bold: true, size: 11 }); y += 5; O.pieces(p).forEach(c => { text(c.name, PAGE.m, y, { size: 9.5 }); text(`cut ${mm(c.cut)}, finish ${mm(c.len)}`, PAGE.m + 72, y, { size: 9.5, align: 'right' }); y += 4.8; }); y += 1; para(`Elbow radius ${mm(q.Rb)} to the centre line, measured from the stop. Dry-fit your elbows first. If a joiner has to be longer, take the extra off the last length.`, PAGE.m, 72, { size: 8.5, c: SOFT }); }

      // full-size templates
      const x0 = 98, w = PAGE.w - PAGE.m - x0, mid = x0 + w / 2; y = top + 2;
      text(arc <= w - 4 ? 'Mouth, full size' : 'Mouth', x0, y, { size: 11, bold: true }); y += 5;
      if (arc <= w - 4) {
        text('Cut along the long dashed line and tape it to the slot mark.', x0, y, { size: 8.5, c: SOFT }); y += 6;
        const yl = y + 6, ys = yl + p.H, x = mid - arc / 2;
        stroke(SOFT, 0.2, [1.5, 1.2]); doc.line(mid, yl - 6, mid, ys + 8); doc.line(x0, ys, x0 + w, ys);
        stroke(RED, 0.35); doc.rect(x, yl, arc, p.H);
        if (p.H > 6) text('Cut out', mid + 1.5, yl + p.H / 2 + 1.2, { size: 8.5, c: RED });
        text('Lip: file to an edge from the outside', mid + 1.5, yl - 2, { size: 8.5 }); text(`Slot line, ${mm(p.foot)} from bottom end`, mid + 1.5, ys + 4, { size: 8.5 }); y = ys + 12;
        text(`${mm(arc, 1)} wide round the outside, ${mm(p.H, 1)} high`, x0, y, { size: 9.5 }); y += 9;
      } else { para(`Too wide for this page: mark ${mm(arc, 1)} round the outside and ${mm(p.H, 1)} high.`, x0, w); y += 4; }

      text(g.id <= 106 ? 'Slot plate, full size' : 'Slot plate', x0, y, { size: 11, bold: true }); y += 5;
      if (g.id <= 106) {                                            // wide discs may lean into the gap between the columns
        const mid = Math.min(x0 + w / 2, PAGE.w - PAGE.m - g.r), cy = y + g.r, half = p.mouth * Math.PI / 360, rIn = g.r - p.d, seg = (r, from, to) => { const N = 72; for (let i = 0; i < N; i++) { const t0 = from + (to - from) * i / N, t1 = from + (to - from) * (i + 1) / N; doc.line(mid + r * Math.sin(t0), cy + r * Math.cos(t0), mid + r * Math.sin(t1), cy + r * Math.cos(t1)); } };
        stroke(RED, 0.3); seg(g.r, half, 2 * Math.PI - half); seg(rIn, -half, half);
        for (const s of [-half, half]) doc.line(mid + g.r * Math.sin(s), cy + g.r * Math.cos(s), mid + rIn * Math.sin(s), cy + rIn * Math.cos(s));
        stroke(SOFT, 0.2, [1.5, 1.2]); for (const s of [-half, half]) doc.line(mid, cy, mid + (g.r - 1.5) * Math.sin(s), cy + (g.r - 1.5) * Math.cos(s));
        if (g.id > 45) text('Front edge', mid, cy + g.r * 0.72, { size: 8.5, align: 'center' });
        y = cy + g.r + 6;
      }
      para(`Disc ${mm(g.id, 1)} across to fit inside. File the front back ${mm(p.d, 2)} between the marks to leave the air slot. Its top face sits level with the slot line.`, x0, w, { size: 9.5 }); y += 3;

      if (p.holes.length) {
        text('Key holes', x0, y, { size: 11, bold: true }); y += 5;
        p.holes.forEach((h, i) => { text(`${i + 1}. Drill ${mm(h.d, 1)} at ${mm(p.foot + h.x)} from the bottom`, x0, y, { size: 9.5 }); y += 4.8; });
        para('In line above the middle of the mouth. Drill small and open them out as you tune, from the far end down.', x0, w, { size: 8.5, c: SOFT });
      }
      // the ruler that proves the print is full size
      const ry = PAGE.h - 24, rx = PAGE.w - PAGE.m - 100; stroke(INK, 0.35); doc.line(rx, ry, rx + 100, ry);
      for (let i = 0; i <= 10; i++) doc.line(rx + i * 10, ry, rx + i * 10, ry - (i % 5 ? 2 : 4)); text('This line must measure exactly 100 mm', rx + 50, ry + 4.5, { size: 8.5, align: 'center' });
      text(`Once round the pipe: ${mm(around, 1)}`, PAGE.m, ry + 4.5, { size: 8.5, c: SOFT });
    }

    // Labels beside a straight pipe, pushed apart where they would touch.
    function frontView({ p, g }, x, top, w, h) {
      const end = p.foot + p.L, k = h / end, od = Math.max(5, g.od * k), px = x + 4, base = top + h, Y = v => base - v * k, cx = px + od / 2, mw = od * Math.sin(Math.min(Math.PI / 2, p.mouth * Math.PI / 360));
      doc.setFillColor(...FILL); stroke(INK, 0.3); doc.rect(px, top, od, h, 'FD');
      doc.setFillColor(...SOFT); doc.rect(px - 0.8, base - 2, od + 1.6, 3, 'F'); if (p.end !== 'open') doc.rect(px - 0.8, top - 1, od + 1.6, 3, 'F');
      doc.setFillColor(...INK); doc.rect(cx - mw / 2, Y(p.foot + p.H), mw, Math.max(0.6, p.H * k), 'F');
      p.holes.forEach(o => doc.circle(cx, Y(p.foot + o.x), Math.max(0.6, o.d / 2 * k), 'F'));
      const marks = [[0, 'Bottom end, 0'], [p.foot, `Slot line ${mm(p.foot)}`], [p.foot + p.H, `Lip ${mm(p.foot + p.H, 1)}`], ...p.holes.map((o, i) => [p.foot + o.x, `Hole ${i + 1}, ${mm(p.foot + o.x)}`]), [end, `${p.end === 'open' ? 'Finished end' : 'Cap'} ${mm(end)}`], [end, `Cut at ${mm(O.pieces(p)[0].cut)}`]].sort((a, b) => a[0] - b[0]);
      let last = Infinity; const ys = marks.map(([v]) => (last = Math.min(Y(v), last - 5)));
      const over = top - 1 - ys[ys.length - 1]; if (over > 0) { let lim = top - 1; for (let i = ys.length - 1; i >= 0; i--) { if (ys[i] < lim) ys[i] = lim; lim = ys[i] + 5; } }
      marks.forEach(([v, s], i) => { stroke(SOFT, 0.2); doc.line(px + od + 1, Y(v), px + od + 5, ys[i]); text(s, px + od + 6, ys[i] + 1.1, { size: 9.5, bold: s.startsWith('Cut') }); });
    }

    // A folded pipe from the side, mouth facing left.
    function sideView({ p, g, q }, x, top, w, h) {
      const deep = q.depth + g.od, k = Math.min((w - 14) / deep, h / q.top), base = top + h, px = x + 10 + g.od / 2 * k, X = z => px - z * k, Y = v => base - v * k, ro = g.od / 2;
      q.segs.forEach(s => {
        const N = s.arc ? 14 : 1, pts = Array.from({ length: N + 1 }, (_, i) => { const c = q.at(s.x + s.len * i / N); return c; }).map((c, i) => { const f = s.arc ? s.f + s.arc * (s.len * i / N) / q.Rb : s.f; return { l: [X(c.z + ro * Math.cos(f)), Y(c.y + ro * Math.sin(f))], r: [X(c.z - ro * Math.cos(f)), Y(c.y - ro * Math.sin(f))] }; });
        if (s.leg === 0) { pts[0].l[1] = pts[0].r[1] = base; }
        const ring = [...pts.map(o => o.l), ...pts.map(o => o.r).reverse()]; doc.setFillColor(...(s.arc ? LINE : FILL)); stroke(INK, 0.25);
        doc.lines(ring.slice(1).map((c, i) => [c[0] - ring[i][0], c[1] - ring[i][1]]), ring[0][0], ring[0][1], [1, 1], 'FD', true);
        if (s.leg !== undefined) { const m = q.at(s.x + s.len / 2); text(s.leg ? `Length ${s.leg + 1}` : 'Body', X(m.z) + 1.2, Y(m.y) + 7, { size: 8, align: 'left', angle: 90 }); }
      });
      if (p.end !== 'open') { const e = q.end, up = Math.cos(e.f) > 0; doc.setFillColor(...SOFT); doc.rect(X(e.z) - ro * k - 0.6, Y(e.y) - (up ? 2 : 0), g.od * k + 1.2, 2, 'F'); }
      doc.setFillColor(...INK); doc.rect(X(ro) - 0.3, Y(p.foot + p.H), 1.4, Math.max(0.8, p.H * k), 'F'); text('Mouth', X(ro) - 1.5, Y(p.foot + p.H / 2) + 1, { size: 8, align: 'right' });
    }
  }
  if (typeof module === 'object') module.exports = cutSheet; else root.cutSheet = cutSheet;
})(typeof window === 'object' ? window : globalThis);
