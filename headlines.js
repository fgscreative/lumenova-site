// LUMENOVA v1.2 headline animations (GSAP 3.15 + SplitText + ScrambleText, lib/gsap). Three to choose from, each
// tied to a moment of the story; the tuning widget switches between them. A headline plays when its sheet comes in
// and is reset once the sheet has gone, so it plays again on the way back.
//   surface  lines rise out of a mask, like something coming up from beneath the skin (calm, editorial)
//   decode   the line arrives as a signal: mono glyphs settle into the words (the HUD, the hold-to-send moment)
//   gather   letters drift in from a loose cloud and settle, like the swarm forming (the organs, the bridge).
//            Felipe's pick (7 Dec): driven by the scroll itself, not played on entry, and with no fade-in on top.
export const KINDS = [
  { id: 'surface', name: 'Surface', note: 'Lines rise out of a mask' },
  { id: 'decode', name: 'Decode', note: 'Glyphs settle into words' },
  { id: 'gather', name: 'Gather', note: 'Letters drift in and settle' },
];

const GATHER_EASE = 3.2;   // 1/s: how quickly the letters catch up with the scroll (lower = softer, longer)

export function headlines({ prefs = { reduce: false } } = {}) {
  // v1.8 (Felipe 8 Dec): the headlines play even when the system asks for reduced motion. They are small, scroll-led
  // eases of the copy itself; gating them made Gather never move and Surface / Decode play only on Replay.
  const allowed = () => true;
  const g = window.gsap, Split = window.SplitText, Scramble = window.ScrambleTextPlugin;
  if (!g || !Split) return null;
  g.registerPlugin(Split); if (Scramble) g.registerPlugin(Scramble);
  let kind = 'gather';
  const heads = new Map();   // sheet -> { el, text, split, tl }
  const sheetOf = (el) => el.closest('.ch');
  document.querySelectorAll('.ch[data-from] h1, .ch[data-from] h2').forEach((el) => heads.set(sheetOf(el), { el, text: el.textContent }));

  function clear(h) {
    h.cloud = null;
    if (h.tl) { h.tl.kill(); h.tl = null; }
    if (h.split) { h.split.revert(); h.split = null; }
    h.el.textContent = h.text; h.el.style.opacity = '';
  }
  function build(h) {
    clear(h);
    const el = h.el;
    if (kind === 'surface') {
      h.split = new Split(el, { type: 'lines', mask: 'lines', linesClass: 'hl-line' });
      g.set(h.split.lines, { yPercent: 108 });
      h.tl = g.timeline({ paused: true }).to(h.split.lines, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.11 });
    } else if (kind === 'decode' && Scramble) {
      // per line, so the wrap never jumps while the glyphs settle
      h.split = new Split(el, { type: 'lines', linesClass: 'hl-line' });
      h.tl = g.timeline({ paused: true });
      h.split.lines.forEach((ln, i) => {
        const txt = ln.textContent;
        h.tl.fromTo(ln, { opacity: 0.25 }, { opacity: 1, duration: 0.3, ease: 'none' }, i * 0.14)
          .to(ln, { duration: 1.25, ease: 'none', scrambleText: { text: txt, chars: '01·—/+:<>', revealDelay: 0.35, speed: 0.6 } }, i * 0.14);
      });
    } else {
      // gather: no timeline; scrub() places every letter from the scroll. Each letter keeps its own offset, turn
      // and delay (a left-to-right lean plus chance), so the line settles out of a loose cloud as the visitor scrolls.
      // v1.6: offsets in em (they scale with the type), and the letters ease after the scroll instead of jumping with
      // each wheel step, so a quick scroll still shows the gather.
      h.split = new Split(el, { type: 'words,chars', charsClass: 'hl-ch' });
      const rnd = g.utils.random, n = Math.max(1, h.split.chars.length - 1);
      h.cloud = h.split.chars.map((c, i) => ({ c, x: rnd(-0.6, 0.6), y: rnd(-0.42, 0.42), r: rnd(-22, 22), d: 0.6 * rnd(0, 1) + 0.4 * (i / n) }));
      h.em = parseFloat(getComputedStyle(el).fontSize) || 80;
      h.k = -1; h.cur = 0; h.t = 0;
    }
  }
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  let live = false;
  ready.then(() => { live = true; });
  return {
    get kind() { return kind; },
    setKind(k) { if (!KINDS.some((x) => x.id === k)) return; kind = k; heads.forEach((h) => { h.k = -1; if (h.played) { build(h); h.tl && h.tl.progress(0).play(); } else clear(h); }); },
    // the page calls these when a sheet comes in / has gone
    // the page calls enter() once the sheet is mostly in view (so the move is seen), leave() once it has gone
    enter(sheet, force = false) {
      const h = heads.get(sheet); if (!h || (!allowed() && !force) || !live || h.played) return;
      h.played = true; build(h); h.tl && h.tl.play(0);
    },
    // gather only: k = how far the visitor has scrolled into this sheet's gather (0 = cloud, 1 = set)
    // ease: catch-up rate (1/s); the hero passes a slower one so its gather on page load is a calm ~2 s
    scrub(sheet, k, ease = GATHER_EASE) {
      if (kind !== 'gather') return;
      const h = heads.get(sheet); if (!h || !live) return;
      if (!h.cloud) { h.played = true; build(h); }
      const now = performance.now(), dt = h.t ? Math.min(0.1, (now - h.t) / 1000) : 0; h.t = now;
      if (!allowed()) h.cur = 1;
      else h.cur += (k - h.cur) * (1 - Math.exp(-dt * ease));   // follow the scroll with a short lag
      if (Math.abs(k - h.cur) < 0.002) h.cur = k;
      if (Math.abs(h.cur - h.k) < 0.0005) return; h.k = h.cur;
      const sm = (t) => t * t * (3 - 2 * t), em = h.em, kk = h.cur;
      for (const q of h.cloud) {
        const t = sm(Math.min(1, Math.max(0, (kk - q.d * 0.5) / 0.5))), u = 1 - t;
        q.c.style.transform = u < 0.001 ? '' : `translate3d(${(q.x * em * u).toFixed(1)}px,${(q.y * em * u).toFixed(1)}px,0) rotate(${(q.r * u).toFixed(1)}deg)`;
        q.c.style.opacity = t.toFixed(3);
        q.c.style.filter = u > 0.02 ? `blur(${(u * 0.07 * em).toFixed(1)}px)` : '';
      }
    },
    leave(sheet) { const h = heads.get(sheet); if (!h || !h.played) return; h.played = false; clear(h); h.cloud = null; },
    replay(sheet, force = false) { const h = heads.get(sheet); if (!h) return; h.played = false; this.enter(sheet, force); },
  };
}
