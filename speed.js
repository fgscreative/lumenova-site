// LUMENOVA v1 speed layer. History: 9 Dec steps 2–4 of the review against engine docs/PERFORMANCE.md v2.1 (30 fps at
// rest, grain shadows off, a laptop profile); 10 Dec (Felipe): maximum quality by default, cut only where frames drop,
// so shadows and the laptop profile moved into the quality tiers (tiers.js). What stays here:
//   ambient 30 fps: while only the orbit loop runs (no scroll, pointer or keys for 0.7 s, scroll settled) the engine
//   draws at most 30 frames a second; any input brings the display's rate back at once.        ?ambient=0 = off
//   gpuKind(): a software (fallback) adapter starts the tiers at Minimal.
//   the panel (bottom left): Monitor (?gd-stats=1), 30 fps at rest, Quality (Auto or a forced tier, ?tier=…).
const Q = new URLSearchParams(location.search), KEY = 'lumenova-speed';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
const pick = (k, url, def) => (url !== null ? url : k in saved ? saved[k] : def);
export const SPEED = {
  ambient: pick('ambient', Q.has('ambient') ? Q.get('ambient') !== '0' : null, true),
  tier: pick('tier', Q.has('tier') ? Q.get('tier') : null, 'auto'),   // 'auto' or a tier name (tiers.js)
  monitor: pick('monitor', Q.has('gd-stats') ? true : null, false),
};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(SPEED)); } catch (e) { /* private mode */ } };

// the one way to change the quality choice ('auto' or a tier name): the header switcher (quality.js) and the panel both
// call it, it is remembered (localStorage lumenova-speed) and the other control hears about it (event lumenova-tier)
export function setTier(tier, value, rungOf) {
  SPEED.tier = rungOf(value) >= 0 ? String(value).toLowerCase() : 'auto'; store();
  if (tier) tier.force(rungOf(SPEED.tier));
  dispatchEvent(new CustomEvent('lumenova-tier', { detail: SPEED.tier }));
}

// what kind of GPU this is, from the adapter the browser offers (no extra permission, no names beyond the defaults)
export async function gpuKind() {
  try {
    if (!navigator.gpu) return { kind: 'none' };
    const a = await navigator.gpu.requestAdapter();
    if (!a) return { kind: 'none' };
    const i = a.info || (a.requestAdapterInfo ? await a.requestAdapterInfo() : {}) || {};
    const v = String(i.vendor || '').toLowerCase(), ar = String(i.architecture || '').toLowerCase(), d = String(i.description || '').toLowerCase();
    const info = { vendor: v, architecture: ar, description: d, fallback: !!(a.isFallbackAdapter || (i && i.isFallbackAdapter)) };
    if (info.fallback) return { kind: 'weak', ...info };
    // Intel: integrated unless the architecture or name says dedicated Arc (Alchemist / Battlemage cards: xe-hpg, xe2-hpg, "arc a"/"arc b")
    if (v.includes('intel') && !/hpg|arc\s?[ab]\d/.test(ar + ' ' + d)) return { kind: 'integrated', ...info };
    return { kind: 'other', ...info };
  } catch (e) { return { kind: 'unknown' }; }
}

// before mount: the grain shadows on (Max), and what kind of GPU this is (a software adapter starts at Minimal)
export async function tuneConfig(cfg) {
  if (cfg.bloom) cfg.bloom.shadows = 1;
  const gpu = await gpuKind();
  window.__speed = { ...SPEED, gpu, software: !!gpu.fallback };
  return window.__speed;
}

// after mount: the ambient frame rate. Call tick(p) every frame with the page's scroll progress.
export function ambient(gd) {
  const st = gd && gd.perf && gd.perf.settings;
  if (!st) return { tick() {} };
  const base = { fpsCap: st.fpsCap || 0, targetFps: st.targetFps || 60 };
  let lastInput = performance.now(), lp = -1, idle = false;
  const poke = () => { lastInput = performance.now(); if (idle) set(false); };
  ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'touchmove', 'keydown', 'scroll'].forEach((e) => addEventListener(e, poke, { passive: true }));
  function set(on) {
    idle = on;
    // targetFps goes with the cap, so the resolution controller reads a 33 ms frame as on time, not as slow
    st.fpsCap = on ? 30 : base.fpsCap; st.targetFps = on ? 30 : base.targetFps;
    if (window.__speed) window.__speed.idle = on;
  }
  return {
    tick(p) {
      const moved = Math.abs(p - lp) > 1e-5; lp = p;
      if (moved) lastInput = performance.now();
      const want = SPEED.ambient && performance.now() - lastInput > 700;
      if (want !== idle) set(want);
    },
  };
}

// the panel: Monitor (the engine's live fps / megapixels / triangles), 30 fps at rest, Quality (Auto or forced)
export function panel(gd, tier, RUNGS, rungOf) {
  const box = document.createElement('div');
  box.id = 'speed';
  box.innerHTML = `<b>Speed</b>
    <label><input type="checkbox" data-k="monitor"> Monitor</label>
    <label><input type="checkbox" data-k="ambient"> 30 fps at rest</label>
    <label>Quality <select data-k="tier"><option value="auto">Auto</option>${RUNGS.map((r) => `<option value="${r.name.toLowerCase()}">${r.name}</option>`).join('')}</select> <i></i></label>`;
  const st = document.createElement('style');
  st.textContent = '#speed{position:fixed;left:12px;bottom:12px;z-index:8;display:grid;gap:4px;padding:10px 12px;background:#151419ee;color:#e6e9ed;border:1px solid #ffffff29;font:400 11px/1.4 var(--mono,monospace);letter-spacing:.04em}#speed b{font-weight:400;color:#c8a093;text-transform:uppercase}#speed label{display:flex;gap:6px;align-items:center;cursor:pointer}#speed i{font-style:normal;color:#7d848b}#speed select{background:#151419;color:#e6e9ed;border:1px solid #ffffff29;font:inherit;padding:1px 2px}';
  document.head.append(st); document.body.append(box);
  const now = box.querySelector('i');
  box.querySelectorAll('input').forEach((x) => {
    const k = x.dataset.k; x.checked = !!SPEED[k];
    x.addEventListener('change', () => {
      SPEED[k] = x.checked; store();
      if (k === 'monitor' && gd.perf && gd.perf.showHud) gd.perf.showHud(x.checked);
    });
  });
  const sel = box.querySelector('select');
  sel.value = rungOf(SPEED.tier) >= 0 ? RUNGS[rungOf(SPEED.tier)].name.toLowerCase() : 'auto';
  sel.addEventListener('change', () => setTier(tier, sel.value, rungOf));
  addEventListener('lumenova-tier', (e) => { sel.value = e.detail; });
  if (SPEED.monitor && gd.perf && gd.perf.showHud) gd.perf.showHud(true);
  // the tier in use now, beside the picker
  setInterval(() => { if (tier) now.textContent = sel.value === 'auto' ? `now ${tier.name}` : ''; }, 500);
}
