// LUMENOVA v1 quality tiers (Felipe 10 Dec: maximum quality by default, cut only where the frames drop).
// Spec: /mnt/project-files/lumenova/tiers-and-hover-2026-12-10.md + perf-research-v2.3-2026-12-10.md (engine
// docs/PERFORMANCE.md v2.2 / v2.3: Geode, Igloo, Kerago, Organimo).
//
// The ladder, each step the cheapest loss of look first:
//   0 Max      everything, grain shadows every frame (the look Felipe approved)
//   1 High     lighter shadows: refreshed every 2nd frame from half the grains (engine 0.38 shadowShare)
//   2 Medium   grain shadows off
//   3 Low      fewer pixels: at most 1.5× and 1.6 MP (Geode's pixel budget)
//   4 Lean     1.25×, 1.2 MP, 65 % of the grains
//   5 Minimal  1×, 0.8 MP, 40 % of the grains: a software adapter starts here, and any tier lands here below ~8 fps
// Phones and tablets start at 2 Medium (11 Dec): grain shadows off. Their pixels are already capped by the engine's Light preset.
//
// How a device finds its tier: real frames only, and only while someone scrolls or moves the pointer (at rest the page
// runs at 30 fps on purpose, speed.js). Windows of ~1.5 s; a window with a long frame (shader compile, tab switch) is
// thrown away. Two slow windows (median under 80 % of the display's rate, 60 at most) → one step down; five quick ones
// (97 %) → one step up, never back to a step that was already too slow; after 4 changes of direction it stops.
// A change waits until the scroll has rested 0.4 s (a resolution change rebuilds the render targets: never mid-scroll).
// The hero (station 00) keeps Medium's pixels at least, so the first impression stays sharp. The tier is remembered
// for 14 days (localStorage lumenova-tier) and can be forced: ?tier=max|high|medium|low|lean|minimal, or the panel.
export const RUNGS = [
  { name: 'Max', shadows: 1, shadowEvery: 1, shadowShare: 1 },
  { name: 'High', shadows: 1, shadowEvery: 2, shadowShare: 0.5 },
  { name: 'Medium', shadows: 0 },
  { name: 'Low', shadows: 0, ratio: 1.5, mp: 1.6 },
  { name: 'Lean', shadows: 0, ratio: 1.25, mp: 1.2, density: 0.65 },
  { name: 'Minimal', shadows: 0, ratio: 1, mp: 0.8, density: 0.4 },
];
const KEY = 'lumenova-tier', DAYS = 14, HERO = 0.075, PHONE = 2;
export const rungOf = (s) => { const i = RUNGS.findIndex((r) => r.name.toLowerCase() === String(s || '').toLowerCase()); return i >= 0 ? i : /^\d$/.test(s) ? Math.min(5, +s) : -1; };

export function tiers(gd, { forced = -1, software = false } = {}) {
  const st = gd && gd.perf && gd.perf.settings;
  if (!st) return { tick() {}, get rung() { return 0; } };
  const base = { maxRatio: st.maxRatio, maxMP: st.maxMP, density: st.density ?? 1, shadowEvery: st.shadowEvery || 1, shadowShare: st.shadowShare ?? 1 };
  st.adaptive = 0;   // the engine's own pixel controller would change resolution mid-scroll; this one decides instead
  const saved = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Date.now() - s.at < DAYS * 864e5 ? s.rung : -1; } catch (e) { return -1; } })();
  // phones and tablets (touch, no hover) start at Medium (Felipe 11 Dec: the live page worked his phone hard); they still
  // climb if their frames are quick, and a remembered tier wins
  const phone = matchMedia('(pointer: coarse) and (hover: none)').matches;
  let rung = forced >= 0 ? forced : software ? 5 : saved >= 0 ? saved : phone ? PHONE : 0;
  let pending = -1, applied = null, lastDir = 0, turns = 0, frozen = forced >= 0;
  const tooSlow = new Set();
  let win = [], slow = 0, quick = 0, best = 1 / 60, lastP = -1, lastMove = 0, t0 = performance.now(), lastT = 0;

  // what the live engine settings should be for a rung at this point of the page
  function want(r, p) {
    const R = RUNGS[r], hero = p < HERO;
    const px = hero && !phone ? RUNGS[Math.min(r, 2)] : R;   // the hero keeps its pixels (not on phones: 1.5× is sharp there)
    return {
      shadows: R.shadows, shadowEvery: R.shadowEvery || base.shadowEvery, shadowShare: R.shadowShare ?? base.shadowShare,
      maxRatio: Math.min(base.maxRatio, px.ratio || 9), maxMP: Math.min(base.maxMP, px.mp || 99), density: Math.min(base.density, R.density || 1),
    };
  }
  function apply(w) {
    st.shadowEvery = w.shadowEvery; st.shadowShare = w.shadowShare; st.density = w.density;
    st.maxRatio = w.maxRatio; st.maxMP = w.maxMP;
    if (gd.cfg && gd.cfg.bloom) gd.cfg.bloom.shadows = w.shadows;
    applied = w; gd.requestRender && gd.requestRender();
    if (window.__speed) window.__speed.tier = RUNGS[rung].name;
  }
  const same = (a, b) => a && b && Object.keys(a).every((k) => a[k] === b[k]);
  function step(to) {
    const dir = Math.sign(to - rung);
    if (dir > 0) tooSlow.add(rung);   // never come back up to a step that was too slow
    if (lastDir && dir !== lastDir) turns++;
    lastDir = dir; pending = to; win = []; slow = 0; quick = 0;
    if (turns >= 4) frozen = true;   // Igloo's guard: it keeps changing its mind, so it stops
  }
  apply(want(rung, 0));

  return {
    get rung() { return rung; },
    get name() { return RUNGS[rung].name; },
    force(r) { frozen = r >= 0; if (r >= 0) { rung = r; pending = -1; } win = []; apply(want(rung, Math.max(0, lastP))); },
    tick(p, idle) {
      const now = performance.now(), dt = (now - (lastT || now)) / 1000; lastT = now;
      if (Math.abs(p - lastP) > 1e-5) lastMove = now; lastP = p;
      // a waiting change (or the hero's pixel floor) goes in once the scroll has rested
      const rest = now - lastMove > 400;
      if (pending >= 0 && rest) { rung = pending; pending = -1; try { localStorage.setItem(KEY, JSON.stringify({ rung, at: Date.now() })); } catch (e) { /* private mode */ } }
      const w = want(rung, p);
      if (!same(w, applied) && (rest || (w.maxRatio === applied.maxRatio && w.maxMP === applied.maxMP))) apply(w);
      // measuring: only frames drawn while something moves, after a warm-up, in a visible tab
      if (frozen || pending >= 0 || idle || document.hidden || now - t0 < 3000 || !dt) { win = []; return; }
      if (dt > 0.25) { win = []; return; }   // a compile spike or a gap: this window says nothing
      win.push(dt); if (dt < best) best = Math.max(dt, 1 / 240);
      if (win.length < 90) return;
      const med = [...win].sort((a, b) => a - b)[45], fps = 1 / med, target = Math.min(60, 1 / best);
      win = [];
      if (fps < 8 && rung < 5) return step(5);   // hopeless here: straight to Minimal
      if (fps < target * 0.8) { slow++; quick = 0; } else if (fps >= target * 0.97) { quick++; slow = 0; } else { slow = 0; quick = 0; }
      if (slow >= 2 && rung < 5) step(rung + 1);
      else if (quick >= 5 && rung > 0 && !tooSlow.has(rung - 1)) step(rung - 1);
    },
  };
}
