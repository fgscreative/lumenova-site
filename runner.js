// The runner (Felipe 10 Dec 17:10): the pink bodies that lay the cord in station 02 run through the whole page.
// One pass down the cord per station, starting over from the top as each station begins (the clump enters above
// the top and leaves past the bottom, so the restart is never seen), slowly and smoothly with the scroll. In
// station 02 it rides on the swarm that lays the cord (same front). When a station's headline has gathered,
// the clump flares once (bloom.runGlow), then settles back.
// Engine 0.39 keys, set through motion.js: bloom.run (0 above the top … 1 past the bottom), bloom.runGlow, bloom.runShow.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (p, a, b) => clamp((p - a) / (b - a));
const FOLLOW = 5;          // 1/s: how quickly the clump catches up with the scroll (lower = softer)
const ATTACK = 0.35, DECAY = 1.9;   // s: the flare when a headline has gathered
const CORD = [0.205, 0.24];         // station 02's build of the cord (scene keys bloom.build1 0 → 1)

export function runner(mo, sheets, def = {}) {
  const st = mo.state, R = (st.run = st.run || { pos: 0, glow: 0.3, show: 1 });
  const band = def.band ?? 0.07, len = def.length ?? 0.16;
  // where each station starts (and the last one ends): one pass per station
  const starts = sheets.map((s) => s.a).concat(1);
  const k = sheets.map(() => ({ armed: true, t: -1e9 }));
  // the clump's head at ruler x (0 top … 1 bottom) as a pass value (engine: head = −0.3 len + run (1 + 1.35 len))
  const passFor = (x) => clamp((x + 0.3 * len) / (1 + 1.35 * len));
  function target(p) {
    let i = 0; while (i < starts.length - 2 && p >= starts[i + 1]) i++;
    const a = starts[i], b = starts[i + 1];
    let r = ramp(p, a, b);
    if (p >= a && b > CORD[0] && a < CORD[1]) {
      // station 02: on the cord's own swarm while it is laid, then on to the bottom
      const b1 = mo.track ? +mo.track('bloom.build1', p) : ramp(p, CORD[0], CORD[1]);
      const atFront = passFor(b1 * (1 + 2 * band) - band);
      r = p < CORD[0] ? 0 : p <= CORD[1] ? atFront : atFront + (1 - atFront) * ramp(p, CORD[1], b);
    }
    return i + clamp(r, 0, 0.9999);
  }
  let U = null, last = performance.now();
  return {
    tick(p) {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      const want = target(p);
      // follow in unwrapped units (station + pass), so a station change never runs it backwards
      if (U == null || Math.abs(want - U) > 1.5) U = want; else U += (want - U) * (1 - Math.exp(-dt * FOLLOW));
      R.pos = U - Math.floor(U);
      // the flare: once per headline as its gather completes (re-armed when the visitor scrolls back above it)
      let flare = 0;
      sheets.forEach((s, j) => {
        if (s.a <= 0) return;   // the hero gathers on page load, before the runner is out
        const len2 = Math.min(1, s.b) - s.a, g = ramp(p, s.a, s.a + 0.45 * len2);
        if (k[j].armed && g >= 0.85) { k[j].armed = false; k[j].t = now; }
        if (!k[j].armed && g < 0.4) k[j].armed = true;
        const t = (now - k[j].t) / 1000;
        if (t >= 0 && t < ATTACK + DECAY * 3) flare = Math.max(flare, t < ATTACK ? Math.sin((t / ATTACK) * Math.PI / 2) : Math.exp(-(t - ATTACK) / DECAY));
      });
      const G = st.global;
      R.glow = (G.runGlow ?? 0.36) + (G.runFlash ?? 1.1) * flare;
      R.show = clamp(G.runner ?? 1);
      R.flare = flare;
    },
  };
}
