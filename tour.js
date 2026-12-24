/* The guided tour: rings one part of the page at a time and says what it is for. The page stays live
   underneath, so people can try each thing as they read. It changes nothing in the design. */
{
  const KEY = 'pvc-organ-tour';
  // at: what to ring (several selectors ring them together). tab: the panel to open first.
  const STEPS = [
    { at: ['#view'], title: 'This is your organ', text: 'Drag to turn it. Pinch or scroll to zoom. Tap a pipe to hear it and choose it.' },
    { at: ['#keys'], title: 'Play it', text: 'Each key is a pipe. The small number shows how far it is from perfect pitch, in hundredths of a semitone. Dots are key holes. On a computer, press the letter on a key, starting with Q for the lowest note.' },
    { at: ['#tune', '#hold', '#xray'], title: 'Listen and look inside', text: 'Play a tune on your design, hold several notes at once, or see the air moving in the pipes.' },
    { tab: 'designs', at: ['.list'], title: 'Start from a design', text: 'Load one of these, then change it. Undo brings back what you had. Save your own versions further down.' },
    { tab: 'pipe', at: ['#title', '#verdict', '#auto'], title: 'Change a pipe', text: 'Choose a note or pipe size, then let "Tune and voice it for me" work out the rest. The green line tells you if it should speak.' },
    { tab: 'pipe', at: ['#addtop'], title: 'Add a pipe', text: 'Pick a note and get a pipe worked out for you, with bends if it is long. Or pick a PVC size you already have.' },
    { tab: 'pipe', at: ['#mouthpic'], title: 'Shape the mouth', text: 'This is the cut that makes the sound. Move the sliders below it and watch whether the pipe turns breathy or overblows.' },
    { tab: 'wind', at: ['#bellows', '#why', '#wstat'], title: 'Set up the blower', text: 'Put in the figures from your blower\'s label, just below this. The page works out the pressure and how much air to let out.' },
    { tab: 'cuts', at: ['#pdf'], title: 'Build it', text: 'When you like the sound, save a PDF with a shopping list, every cut and full-size paper templates.' }
  ];
  const $ = id => document.getElementById(id), ring = $('ring'), card = $('tour');
  let step = -1, last = '';
  const targets = () => STEPS[step].at.map(s => document.querySelector(s)).filter(e => e && e.getClientRects().length);

  function show(i) {
    step = i; const s = STEPS[i]; if (s.tab) document.querySelector(`[data-tab=${s.tab}]`).click();
    $('tourh').textContent = s.title; $('tourp').textContent = s.text; $('tourn').textContent = `${i + 1} of ${STEPS.length}${s.tab ? `, ${document.querySelector(`[data-tab=${s.tab}]`).textContent} tab` : ''}`;
    $('tourback').hidden = !i; $('tournext').textContent = i === STEPS.length - 1 ? 'Start building' : 'Next';
    ring.hidden = card.hidden = false; last = '';
    const body = $('body'), t = targets()[0]; if (t && body.contains(t)) body.scrollTop += t.getBoundingClientRect().top - body.getBoundingClientRect().top - 20;
    place(); $('tournext').focus({ preventScroll: true });
  }
  function end() { step = -1; ring.hidden = card.hidden = true; $('tourgo').focus({ preventScroll: true }); }

  // Put the ring round the targets and the card where it covers them least. Runs each frame, so it follows scrolling.
  function place() {
    if (step < 0) return; requestAnimationFrame(place);
    const box = targets().map(e => e.getBoundingClientRect()), W = innerWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, now = [step, W, H, cw, ch, ...box.flatMap(b => [b.left, b.top, b.right, b.bottom])].map(Math.round).join();
    if (now === last) return; last = now; ring.style.visibility = box.length ? '' : 'hidden';
    const pad = 6, edge = 10, r = box.length ? { l: Math.max(3, Math.min(...box.map(b => b.left)) - pad), t: Math.max(3, Math.min(...box.map(b => b.top)) - pad), r: Math.min(W - 3, Math.max(...box.map(b => b.right)) + pad), b: Math.min(H - 3, Math.max(...box.map(b => b.bottom)) + pad) } : { l: W / 2, r: W / 2, t: H / 2, b: H / 2 };
    Object.assign(ring.style, { left: r.l + 'px', top: r.t + 'px', width: r.r - r.l + 'px', height: Math.max(0, r.b - r.t) + 'px' });
    const cx = (r.l + r.r) / 2 - cw / 2, cy = (r.t + r.b) / 2 - ch / 2, fitX = x => Math.max(edge, Math.min(W - cw - edge, x)), fitY = y => Math.max(edge, Math.min(H - ch - edge, y));
    const spots = [[cx, r.b + 12], [cx, r.t - ch - 12], [r.l - cw - 12, cy], [r.r + 12, cy], [cx, r.b - ch - 16]].map(([x, y]) => [fitX(x), fitY(y)]);
    const cover = ([x, y]) => Math.max(0, Math.min(x + cw, r.r) - Math.max(x, r.l)) * Math.max(0, Math.min(y + ch, r.b) - Math.max(y, r.t));
    const [x, y] = spots.reduce((a, b) => cover(b) < cover(a) ? b : a); card.style.left = x + 'px'; card.style.top = y + 'px';
  }

  $('tourgo').onclick = () => show(0); $('tourskip').onclick = end; $('tourback').onclick = () => show(step - 1);
  $('tournext').onclick = () => { if (step < STEPS.length - 1) return show(step + 1); document.querySelector('[data-tab=pipe]').click(); end(); };
  addEventListener('keydown', e => { if (step >= 0 && e.key === 'Escape' && !$('picker').open) end(); });
  // Once for each new visitor. If the browser keeps nothing, leave it to the button.
  try { if (!localStorage.getItem(KEY)) { localStorage.setItem(KEY, '1'); show(0); } } catch (e) {}
}
