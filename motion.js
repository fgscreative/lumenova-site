// LUMENOVA v1.2 spine motion: the camera, the pull-apart and the dissolve, per story anchor.
// The scene keeps its build / signal keys; these few values are laid on at run time by wrapping the engine's track
// lookup (gd.tracks.value), so the tuning widget changes the picture on the next frame, with no rebuild.
// Each anchor (story sheet) holds a view: what it looks at, how far (zoom), from which side (orbit, drifting while
// you read), how far the vertebrae are pulled apart and how much of the spine is dissolved into its grains.
// Between anchors the camera travels on a sphere around its target (a true orbit, never a straight cut through the
// spine). Units: scene units = object units x 100 (bloom.scale 100).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// look: a vertebra of Felipe's object (anchors), an organ target, or [x, y, z] in object units
// dist: camera distance (scene units), az0 -> az1: the orbit while the sheet is read (deg, 0 = from the front),
// el: height above the target (deg). zoom / orbit / pull / dissolve = the four tunable values (defaults here).
// Defaults = Felipe's tuned settings (10 Dec 2026, 15:34; earlier 7 Dec 19:59; 00 · Void = the hero, his screenshot); x / y / z move the spine itself (scene units).
export const ANCHORS = [
  { id: '00', name: 'Void', a: 0, b: 0.065, look: [0, 2.3, 0], dist: 1250, az0: 40, az1: 30, el: 32, zoom: 0.35, orbit: 0, pull: 0.07, dissolve: 1, x: 69, y: 14 },
  { id: '01', name: 'LUMENOVA', a: 0.08, b: 0.17, look: 'C3', dist: 520, az0: 26, az1: 6, el: 8, zoom: 0.83, orbit: 0, pull: 0, dissolve: 0.33 },
  { id: '02', name: 'Beneath the surface', a: 0.185, b: 0.27, look: 'C4', dist: 430, az0: -38, az1: -62, el: 14, zoom: 1, orbit: 0, pull: 2, dissolve: 0.29 },
  { id: '03', name: 'The swarm', a: 0.285, b: 0.37, look: 'T1', dist: 720, az0: 96, az1: 128, el: 4, zoom: 1, orbit: 0, pull: 0.9, dissolve: 0.2 },
  { id: '04', name: 'Four laws · heart', a: 0.385, b: 0.505, look: 'heart', dist: 380, az0: 34, az1: 12, el: 6, zoom: 0.69, orbit: -42, pull: 0, dissolve: 0, x: 65 },
  { id: '05', name: 'Lungs', a: 0.52, b: 0.6, look: [0, 2.15, 0.1], dist: 1080, az0: -46, az1: 22, el: 12, zoom: 1, orbit: 151, pull: 0.35, dissolve: 0.53, x: 87, y: -55, z: -105 },
  { id: '06', name: 'Hold to send · T10', a: 0.61, b: 0.695, look: 'T10', dist: 560, az0: 84, az1: 70, el: 2, zoom: 1, orbit: 180, pull: 0.44, dissolve: 0 },
  { id: '07', name: 'Gut · release', a: 0.715, b: 0.88, look: 'gut', dist: 720, az0: 14, az1: -58, el: 9, zoom: 1, orbit: -37, pull: 1.02, dissolve: 0.1 },
  { id: '08', name: 'Whole', a: 0.9, b: 1, look: [0, 1.0, 0], dist: 2050, az0: 200, az1: 220, el: 6, zoom: 0.49, orbit: -105, pull: 0, dissolve: 0.35, x: 153, y: -7, z: -195 },
].map((A) => ({ x: 0, y: 0, z: 0, ...A }));   // (x / y given above win over these zeros)
export const TUNE_KEYS = ['zoom', 'orbit', 'pull', 'dissolve', 'x', 'y', 'z'];
// breath: extra dissolve while the camera travels between anchors; drift: the orbit loop that never stops (deg)
// organs: how much of the copy organs shows (0 = blended out completely)
export const GLOBAL = { breath: 0.18, mobile: 1.45, drift: 16.5, organs: 1, bg: 1, runner: 1, runGlow: 0.36, runFlash: 1.1 };   // runner*: the pink clump running down the cord (runner.js)   // bg: 1 = the Unicorn scene (default since Felipe 9 Dec), 0 = the page's own background
// v1.7 pointer effects (engine keys interact.* / post.heat). on = picked in the widget; the value is its strength.
// Felipe's picks, 8 Dec 15:33 (push 1.1, fluid 0.9, heat 1.8, magnet 0.3, drag ±15°; parallax and spotlight off).
export const MOUSE = {
  push: { on: 1, v: 1.1 },        // interact.push: grains lean away from the cursor (0..2)
  fluid: { on: 1, v: 0.55 },       // interact.fluid: grains swirl and drift in the cursor's wake (0..2)
  heat: { on: 1, v: 1.8 },        // post.heat: the cursor fluid ripples the image like warm air (0..3)
  parallax: { on: 0, v: 0.6 },  // interact.parallax: the camera tilts a few degrees toward the cursor (0..2)
  magnet: { on: 1, v: 0.3 },    // interact.magnet: the whole scene leans toward the cursor (0..2)
  spot: { on: 0, v: 3 },      // interact.spot: the key light follows the cursor (mostly lights models) (0..3)
  drag: { on: 1, v: 36 },       // interact.drag + cfg.interact.drag.limit: drag to turn the spine, ± degrees
  // engine 0.38 (Felipe 10 Dec, igloo.inc as the reference): the cursor dissolves the grains it touches the way the
  // scroll's dissolve does, and they settle back once it has gone; grains it sets moving glow with its speed
  dissolve: { on: 1, v: 0.5 },  // interact.dissolve: how far the grains under the cursor let go (share of a full dissolve, 0..1)
  size: { on: 1, v: 1.35 },        // interact.dissolveSize: the size of that touch on screen (1 ≈ a fifth of the screen height)
  glow: { on: 1, v: 1.6 },        // interact.glow: speed glow of the grains the cursor sets moving (0..2)
};
const cloneMouse = (m) => Object.fromEntries(Object.entries(m).map(([k, x]) => [k, { ...x }]));

export function motion(gd, targets, opts = {}) {
  const st = { anchors: ANCHORS.map((a) => ({ ...a })), global: { ...GLOBAL }, mouse: cloneMouse(MOUSE), on: true, motion: opts.motion || (() => true) };
  const lookOf = (L) => {
    const v = Array.isArray(L) ? L : targets.vert && targets.vert[L] ? targets.vert[L] : targets[L] ? targets[L].centre : [0, 1.8, 0];
    return v.map((x) => x * 100);
  };
  // two keys per anchor: the view while the sheet is read (orbit drifts across the station while it is read)
  // v1.19 (Felipe 10 Dec 15:27, "no sudden jerks and reversals"): the camera's turn around the spine is one smooth
  // curve that keeps going the same way. Each station's orbit picks the side it is seen from (its centre angle);
  // between stations the camera keeps turning the way it already turns, unless that is more than TURN_MAX degrees
  // away (then the short way round, gently easing to a stop and back). Within a station the reading drift follows
  // the same direction. The angle is a monotone cubic through the keys (no overshoot, no stop-start at the keys).
  const TURN_MAX = 250;
  let K = [];
  function build() {
    K = [];
    const n = st.anchors.length, mid = [], span = [];
    let dir = 0;
    st.anchors.forEach((A, i) => {
      let m = (A.az0 + A.az1) / 2 + A.orbit;
      if (i > 0) {
        const prev = mid[i - 1];
        let d = ((((m - prev) % 360) + 540) % 360) - 180;          // the short way
        if (dir && d * dir < 0 && Math.abs(d + 360 * dir) <= TURN_MAX) d += 360 * dir;   // keep the same way round
        if (dir && d * dir < 0 && Math.abs(d) < 20) d = 0;          // a few degrees back: hold instead of reversing
        m = prev + d;
        if (d) dir = Math.sign(d);
      }
      mid.push(m); span.push(Math.abs(A.az1 - A.az0));
    });
    if (!dir) dir = 1;
    // the reading drift turns the same way as the travel into the station (the first one: as the travel out)
    const way = mid.map((m, i) => Math.sign((i > 0 ? m - mid[i - 1] : 0) || (i < n - 1 ? mid[i + 1] - m : 0) || dir));
    st.anchors.forEach((A, i) => {
      const len = A.b - A.a, first = i === 0, lastA = i === n - 1;
      const base = { look: lookOf(A.look), dist: A.dist * A.zoom, el: A.el, pull: A.pull, dissolve: A.dissolve, pos: [A.x, A.y, A.z], chapter: i };
      const gapIn = i > 0 ? Math.abs(mid[i] - mid[i - 1]) : Infinity, gapOut = lastA ? Infinity : Math.abs(mid[i + 1] - mid[i]);
      // half of the drift on each side of the centre, never past halfway to the next station (no back and forth)
      const hIn = Math.min(span[i] / 2, gapIn / 2), hOut = Math.min(span[i] / 2, gapOut / 2);
      K.push({ ...base, p: first ? 0 : A.a + len * 0.18, az: mid[i] - way[i] * hIn });
      K.push({ ...base, p: lastA ? 1 : A.b - len * 0.18, az: mid[i] + way[i] * hOut });
    });
    // monotone cubic (Fritsch-Carlson) slopes for the angle: smooth through the keys, never overshooting them
    const dk = K.slice(1).map((b, j) => (b.az - K[j].az) / Math.max(1e-6, b.p - K[j].p));
    K.forEach((k, j) => {
      if (j === 0) k.m = dk[0]; else if (j === K.length - 1) k.m = dk[j - 1];
      else k.m = dk[j - 1] * dk[j] <= 0 ? 0 : (2 * dk[j - 1] * dk[j]) / (dk[j - 1] + dk[j]);
    });
    K.forEach((k, j) => { if (j < K.length - 1 && dk[j] === 0) { k.m = 0; K[j + 1].m = 0; } });
    if (K.length > 1) K[0].m = 0;   // the page opens at rest
  }
  const azAt = (a, b, raw) => {
    const h = b.p - a.p, t = raw, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a.az + (t3 - 2 * t2 + t) * h * a.m + (-2 * t3 + 3 * t2) * b.az + (t3 - t2) * h * b.m;
  };
  build();
  const out = { cam: [0, 0, 0], look: [0, 0, 0], pos: [0, 0, 0], pull: 0, dissolve: 0, chapter: 0, travel: 0 };
  const t0 = performance.now();
  function at(p, bp, time = (performance.now() - t0) / 1000) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i], b = K[i + 1];
    const raw = clamp((p - a.p) / Math.max(1e-6, b.p - a.p));
    const inside = a.chapter === b.chapter, t = inside ? raw : smoother(raw);
    const L = (x, y) => x + (y - x) * t;
    const look = a.look.map((v, k) => L(v, b.look[k]));
    const mob = bp === 'mobile' ? st.global.mobile : 1;
    // the orbit loop: a slow sway around the target that never stops, so a reader who stays still still sees it live
    const dr = st.motion() ? st.global.drift : 0;
    const swayA = dr * Math.sin((time * Math.PI * 2) / 26), swayE = dr * 0.35 * Math.sin((time * Math.PI * 2) / 34 + 1.3);
    const dist = L(a.dist, b.dist) * mob * (1 + 0.012 * dr * Math.sin((time * Math.PI * 2) / 41));
    const az = ((azAt(a, b, raw) + swayA) * Math.PI) / 180, el = ((L(a.el, b.el) + swayE) * Math.PI) / 180;
    out.pos = a.pos.map((v, k) => L(v, b.pos[k]));
    out.look = look;
    out.cam = [look[0] + Math.sin(az) * Math.cos(el) * dist, look[1] + Math.sin(el) * dist, look[2] + Math.cos(az) * Math.cos(el) * dist];
    out.travel = inside ? 0 : Math.sin(Math.PI * raw);
    out.pull = L(a.pull, b.pull);
    out.dissolve = clamp(L(a.dissolve, b.dissolve) + st.global.breath * out.travel * (p > 0.08 ? 1 : 0));
    out.chapter = raw < 0.5 || inside ? a.chapter : b.chapter;
    // the break at T10 opens as the signal is called for and closes while it is held across (06)
    out.open = 0.6 * smooth(ramp(p, 0.565, 0.612)) * (1 - smooth(ramp(p, 0.628, 0.668)));
    // the spine's own states: quiet (dark) -> gather while the swarm bridges the gap -> whole once the signal is through
    out.state = smooth(ramp(p, 0.6, 0.645)) + smooth(ramp(p, 0.66, 0.71));
    return out;
  }
  // wrap the engine's track lookup: our paths come from at(), the rest from the scene's keys
  const tracks = gd.tracks, orig = tracks.value.bind(tracks);
  let memo = { p: -1, bp: '', f: -1 };
  const V = (p, bp) => { const f = Math.floor(performance.now() / 8); if (memo.p !== p || memo.bp !== bp || memo.f !== f) { at(p, bp); memo = { p, bp, f }; } return out; };
  const M = (k) => (st.mouse[k] && st.mouse[k].on ? st.mouse[k].v : 0);
  const OWN = {
    'camera.x': (o) => o.cam[0], 'camera.y': (o) => o.cam[1], 'camera.z': (o) => o.cam[2],
    'camera.lookX': (o) => o.look[0], 'camera.lookY': (o) => o.look[1], 'camera.lookZ': (o) => o.look[2], 'camera.fov': () => 30,
    'bloom.x': (o) => o.pos[0], 'bloom.y': (o) => o.pos[1], 'bloom.z': (o) => o.pos[2],
    'interact.push': () => M('push'), 'interact.fluid': () => M('fluid'), 'post.heat': () => M('heat'),
    'interact.parallax': () => M('parallax'), 'interact.magnet': () => M('magnet'), 'interact.spot': () => M('spot'),
    'interact.drag': () => (st.mouse.drag.on ? 1 : 0),
    'interact.dissolve': () => M('dissolve'), 'interact.dissolveSize': () => (st.mouse.size ? st.mouse.size.v : 1), 'interact.glow': () => M('glow'),
    // the widget's Organs fader: the organ drawings in the network (engine 0.36 key bloom.organs; 0 = gone)
    'bloom.organs': () => Math.min(1, Math.max(0, st.global.organs ?? 1)),
    // the runner (runner.js fills st.run each frame; engine 0.39)
    'bloom.run': () => (st.run ? st.run.pos : 0), 'bloom.runGlow': () => (st.run ? st.run.glow : 0.5), 'bloom.runShow': () => (st.run ? st.run.show : 1),
    'bloom.spread': (o) => o.pull, 'bloom.dissolve': (o) => o.dissolve, 'bloom.open': (o) => o.open, 'bloom.state': (o) => o.state,
  };
  tracks.value = (path, p, bp, toNumber) => (st.on && OWN[path] ? OWN[path](V(p, bp)) : orig(path, p, bp, toNumber));
  const dragLimit = () => { try { if (gd.cfg && gd.cfg.interact && gd.cfg.interact.drag) gd.cfg.interact.drag.limit = st.mouse.drag.v; } catch (e) {} };
  const changed = () => { build(); dragLimit(); memo.p = -1; gd.requestRender && gd.requestRender(); };
  return {
    state: st, at, K: () => K, track: (path, p, bp = 'desktop') => orig(path, p, bp, (raw) => +raw),
    set(i, key, val) { st.anchors[i][key] = val; changed(); },
    setGlobal(key, val) { st.global[key] = val; changed(); },
    setMouse(key, field, val) { if (st.mouse[key]) { st.mouse[key][field] = val; changed(); } },
    load(saved) {
      if (!saved) return;
      (saved.anchors || []).forEach((s) => { const A = st.anchors.find((x) => x.id === s.id); if (A) for (const k of TUNE_KEYS) if (typeof s[k] === 'number') A[k] = s[k]; });
      if (saved.global) for (const k in GLOBAL) if (typeof saved.global[k] === 'number') st.global[k] = saved.global[k];
      if (saved.mouse) for (const k in MOUSE) { const m = saved.mouse[k]; if (m && typeof m.v === 'number') st.mouse[k] = { on: m.on ? 1 : 0, v: m.v }; }
      changed();
    },
    // Reset puts the tuning back to the baked defaults but keeps the Background pick (Felipe 9 Dec: Reset was
    // switching the Unicorn scene off, so it looked gone)
    reset() { const bg = st.global.bg; st.anchors = ANCHORS.map((a) => ({ ...a })); st.global = { ...GLOBAL, bg }; st.mouse = cloneMouse(MOUSE); changed(); },
    export() { return { anchors: st.anchors.map((A) => ({ id: A.id, name: A.name, ...Object.fromEntries(TUNE_KEYS.map((k) => [k, A[k]])) })), global: { ...st.global }, mouse: cloneMouse(st.mouse) }; },
    chapterAt(p) { let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++; const a = K[i], b = K[i + 1]; return a.chapter === b.chapter || (p - a.p) / Math.max(1e-6, b.p - a.p) < 0.5 ? a.chapter : b.chapter; },
  };
}
