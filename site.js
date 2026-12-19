// LUMENOVA v1 page: one clock (the engine's smoothed scroll progress) drives the spine, the story sheets,
// the smoke and the dark -> light turn. The organs are part of the spine's network now (engine 0.36).
import { mount } from './gd/gpu-destroyer.js';
import { smoke } from './smoke.js';
import { motion } from './motion.js';
import { headlines } from './headlines.js';
import { tuner } from './tuner.js';
import { unicornBg } from './unicorn-bg.js';
import { pulses } from './pulse.js';
import { sound } from './sound.js';
import { tuneConfig, ambient, panel, SPEED } from './speed.js';   // 30 fps at rest + the speed panel, see speed.js
import { qualitySwitch } from './quality.js';   // the visitor's Quality dropdown in the header (desktop), see quality.js
import { tiers, RUNGS, rungOf } from './tiers.js';
import { runner } from './runner.js';
import { at, PUBLIC } from './base.js';   // file addresses relative to this folder (the Webflow page loads it from the file host)   // the pink clump running down the cord, one pass per station (engine 0.39)   // quality tiers: Max by default, cut only where frames drop

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the visitor's reduced-motion wish is kept; the tuning widget can override it for a preview
const prefs = { reduce, force: false };
const moving = () => !prefs.reduce || prefs.force;
const coarse = matchMedia('(pointer: coarse)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const css = getComputedStyle(document.documentElement);
const S = (k) => hex(css.getPropertyValue('--shade-' + k).trim());
const SK = (k) => hex(css.getPropertyValue('--skin-' + k).trim());
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

const pre = $('#pre');
// the preloader (preloader.js, plain HTML/CSS/JS): each stage sets a floor and the most the bar may show while it waits
const loading = (floor, ceil) => window.__pre && window.__pre.stage(floor, ceil);
loading(22, 34);

// ── engine ──
const stage = $('#stage');
let gd = null;
setTimeout(() => { if (window.__pre) window.__pre.finish(); else pre.classList.add('done'); }, 15000);   // never leave the visitor on the preloader
try {
  const cfg = await fetch(at('scene.json')).then((r) => r.json());
  loading(34, 70);   // the engine: its code, the GPU and the shaders
  const targets = await fetch(at('targets.json')).then((r) => r.json());
  window.__targets = targets;
  if (new URLSearchParams(location.search).get('capture') === '1') cfg.__capture = true;
  if (cfg.__capture) (await import('./capture.js')).capture();
  // v1.6 (Felipe 8 Dec): the particles are there at once, at full count. The engine reads this flag as 'instant':
  // one full scatter (no 26k preview pass) and no 3.2 s grow-in. The preloader stays until that scatter is done.
  cfg.__capture = true;
  await tuneConfig(cfg);
  gd = await mount(stage, cfg, { license: window.GD_LICENSE });
  window.gd = gd;
  loading(72, 95);   // the particles scatter
} catch (e) { console.warn('[lumenova] engine did not start', e); }
const engineOk = !!(gd && gd.renderer);
// the camera, pull-apart and dissolve per story anchor (tunable live)
const mo = engineOk ? tryLayerEarly('motion', () => motion(gd, window.__targets, { motion: moving })) : null;
function tryLayerEarly(name, f) { try { return f(); } catch (e) { console.warn(`[lumenova] ${name} off:`, e); return null; } }
window.__mo = mo;
const heads = tryLayerEarly('headlines', () => headlines({ prefs }));
if (!engineOk) { $('#fallback').style.display = 'grid'; }

// ── smoke ──
// each layer is optional: if one cannot start on this device the rest of the page still runs
const tryLayer = (name, f) => { try { return f(); } catch (e) { console.warn(`[lumenova] ${name} off:`, e); return null; } };
const fog = tryLayer('smoke', () => smoke($('#smoke'), { reduce }));
// optional Unicorn Studio backdrop (widget: Background); loads only when picked, see unicorn-bg.js
const ubg = tryLayer('unicorn', () => unicornBg($('#ubg')));
const pulse = tryLayer('pulse', () => pulses());
const amb = engineOk ? tryLayer('ambient', () => ambient(gd)) : null;   // speed copy: 30 fps while only the orbit loop runs
const tier = engineOk ? tryLayer('tiers', () => tiers(gd, { forced: rungOf(SPEED.tier), software: !!(window.__speed && window.__speed.software) })) : null;
if (engineOk && !PUBLIC) tryLayer('speed panel', () => panel(gd, tier, RUNGS, rungOf));   // the switches, bottom left
if (engineOk && tier) tryLayer('quality switch', () => qualitySwitch(tier, SPEED, RUNGS, rungOf));   // Auto + each tier, header (desktop)
const pin = stage.querySelector('.gd-pin') || stage;

// ── scroll helpers ──
const stageY = (p) => stage.offsetTop + p * (stage.offsetHeight - innerHeight);
const progress = () => (gd ? gd.progress : clamp((scrollY - stage.offsetTop) / Math.max(1, stage.offsetHeight - innerHeight)));
const go = (p, smoothScroll = true) => scrollTo({ top: stageY(p), behavior: smoothScroll && !reduce ? 'smooth' : 'auto' });

// ── story sheets ──
const sheets = [...document.querySelectorAll('.ch[data-from]')].map((el) => ({ el, a: +el.dataset.from, b: +el.dataset.to, vert: el.dataset.vert }));
const vert = $('#vert');
function sheetsAt(p) {
  let v = 'C1';
  for (const s of sheets) {
    const f = 0.018, inn = smooth(ramp(p, s.a, s.a + f)), out = smooth(ramp(p, s.b - f, s.b));
    // no fade-in on the sheet (Felipe 7 Dec): the headline gathers with the scroll; the small copy fades in (--in)
    const inside = s.a <= 0 ? 1 : p >= s.a ? 1 : 0, o = inside * (1 - out);
    // gather in, hold, gather out the same way (Felipe 8 Dec): in over the first 45% of the sheet (the hero: on page
    // load), out over its last 30%, so the letters scatter back into their cloud as the sheet leaves
    const len = Math.min(1, s.b) - s.a, gOut = s.b > 1 ? 0 : ramp(p, s.b - (s.a <= 0 ? 0.5 : 0.3) * len, s.b);
    const gIn = s.a <= 0 ? (pre.classList.contains('done') ? 1 : 0) : ramp(p, s.a, s.a + 0.45 * len);
    const gk = Math.min(gIn, 1 - gOut);
    s.el.style.setProperty('--k', ramp(p, s.a, Math.min(1, s.b)).toFixed(4));
    s.el.style.setProperty('--in', (s.a <= 0 ? 1 : inn).toFixed(3));
    if (o > 0.001) {
      s.el.classList.add('on'); s.el.style.opacity = o.toFixed(3); s.el.style.transform = reduce ? '' : `translate3d(0,${(-out * 18).toFixed(1)}px,0)`;
      if (heads) { heads.scrub(s.el, gk, s.a <= 0 && gOut === 0 ? 1.7 : undefined); if (gk > 0.3) heads.enter(s.el); }
      if (pulse) pulse.scrub(s.el, gk, s.a <= 0 && gOut === 0 ? 1.7 : undefined);
    }
    else if (s.el.classList.contains('on')) { s.el.classList.remove('on'); s.el.style.opacity = 0; if (heads) heads.leave(s.el); }
    if (p >= s.a - 0.01) v = s.vert;
  }
  if (vert.textContent !== v) vert.textContent = v;
}

// ── dark -> light: the page turns to paper once the signal has crossed ──
const DARK = { bg: S(950), fg: S(100), mut: S(500), rule: [1, 1, 1] }, LIGHT = { bg: S(50), fg: S(900), mut: S(500), rule: [0, 0, 0] };
let lastL = -1;
function themeAt(L) {
  if (Math.abs(L - lastL) < 0.002) return; lastL = L;
  const r = document.documentElement.style;
  r.setProperty('--bg', rgb(mix(DARK.bg, LIGHT.bg, L))); r.setProperty('--fg', rgb(mix(DARK.fg, LIGHT.fg, L)));
  r.setProperty('--rule', L < 0.5 ? '#ffffff1f' : '#0000001c');
  document.documentElement.style.colorScheme = L < 0.5 ? 'dark' : 'light';
  // the network is drawn light-on-dark; on paper the same picture is shown inverted, with the hue turned back so the
  // skin tones stay skin (one GPU colour matrix on the composited canvas, only while it is needed)
  pin.style.filter = L > 0.001 ? `invert(${L.toFixed(3)}) hue-rotate(${(180 * L).toFixed(1)}deg)` : '';
}

const lightAt = (p) => smooth(ramp(p, 0.668, 0.705));
// smoke: a little mist in the dark, a bank of fog when the light comes, a haze for the release
function smokeAt(p) {
  const L = lightAt(p);
  const amt = 0.22 * (1 - ramp(p, 0.06, 0.16)) + 0.06
    + 0.38 * Math.sin(ramp(p, 0.64, 0.74) * Math.PI)
    + 0.16 * ramp(p, 0.7, 0.74) + 0.14 * Math.sin(ramp(p, 0.78, 0.9) * Math.PI);
  return { amt: amt * (L > 0.5 ? 1 : 0.55), low: p > 0.69 && p < 0.78 ? 1 : 0.55, col: mix(S(400), S(0), L) };
}

// ── hold to send (06): holding carries the scroll across the gap; let go early and it falls back ──
const hold = $('#hold'), holdT = $('#hold-t'), holdS = $('#hold-s'), ring = $('#ring');
const IDLE = coarse ? 'Press and hold' : 'Hold to send', HOLDING = 'Sending — C7 · T2 · T6 · T10';
const A0 = 0.612, A1 = 0.668;   // the signal crosses T10 at 0.66 (scene station)
const H = { on: false, k: 0, done: false };
holdT.firstChild.nodeValue = IDLE;
const setRing = (k) => { ring.style.strokeDashoffset = (189 * (1 - k)).toFixed(1); };
const startHold = (e) => { e.preventDefault(); if (H.done) return; H.on = true; H.k = clamp((progress() - A0) / (A1 - A0)); holdT.firstChild.nodeValue = HOLDING; holdS.textContent = ''; };
const endHold = () => {
  if (!H.on) return; H.on = false;
  if (H.k >= 0.999) return;
  holdT.firstChild.nodeValue = IDLE; holdS.textContent = 'The signal fades. We’ll wait.';
  go(A0);
};
hold.addEventListener('pointerdown', startHold);
addEventListener('pointerup', endHold); addEventListener('pointercancel', endHold);
hold.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold(e); });
hold.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') endHold(); });
function holdAt(p, dt) {
  if (H.on) {
    H.k = clamp(H.k + dt / 2.4);
    scrollTo({ top: stageY(A0 + (A1 - A0) * H.k), behavior: 'auto' });
    if (H.k >= 0.999) { H.on = false; H.done = true; holdT.firstChild.nodeValue = 'There. Did you feel it?'; holdS.textContent = ''; }
  }
  const k = H.on ? H.k : clamp((p - A0) / (A1 - A0));
  setRing(k);
  $('#m-bridge').textContent = k > 0.2 ? '— formed' : '—';
  $('#m-signal').textContent = k > 0.5 ? '— crossing' : '—';
  $('#m-conn').textContent = k >= 0.98 ? '— restored' : '—';
  if (!H.on && !H.done && k >= 0.98) { H.done = true; holdT.firstChild.nodeValue = 'There. Did you feel it?'; holdS.textContent = ''; }
  if (H.done && p < A0 - 0.01) { H.done = false; holdT.firstChild.nodeValue = IDLE; }
}

// ── menu, links ──
const menu = $('#menu'), mb = $('#menu-btn');
const toggle = (open) => { menu.classList.toggle('open', open); mb.setAttribute('aria-expanded', open); mb.firstChild.nodeValue = open ? 'Close ' : 'Menu '; };
mb.addEventListener('click', () => toggle(!menu.classList.contains('open')));
addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
menu.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  toggle(false); const g = b.dataset.go;
  if (g === 'about' || g === 'contact') $('#' + g).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); else go(+g, false);
}));
$('#home').addEventListener('click', (e) => { e.preventDefault(); go(0, false); });
$('#again').addEventListener('click', () => go(0, false));
const snd = tryLayer('sound', () => sound($('#sound')));   // soundtrack toggle + wave (sound.js); the track goes in audio/
const run = mo ? tryLayer('runner', () => runner(mo, sheets, { band: 0.07, length: 0.16 })) : null;
window.__run = run;

// ── tuning widget (zoom / orbit / pull apart / dissolve per anchor, headline animation) ──
const tune = mo && !PUBLIC ? tryLayer('tuner', () => tuner({ mo, heads, go, progress, prefs })) : null;

// ── one loop ──
let last = performance.now(), frames = 0, acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  acc += dt; frames++; if (acc > 1) { window.__fps = Math.round(frames / acc); acc = 0; frames = 0; }
  const t = now / 1000, p = progress();
  sheetsAt(p);
  if (run) run.tick(p);
  if (amb) amb.tick(p);
  if (tier) tier.tick(p, !!(window.__speed && window.__speed.idle));
  if (tune) tune.tick(p);
  themeAt(lightAt(p));
  // the Unicorn backdrop is a second WebGL scene: off on Lean and Minimal (PERFORMANCE.md v2.12: backdrops follow the profile)
  if (ubg && mo) { const want = (mo.state.global.bg || 0) > 0.5 && !(tier && tier.rung >= 4); if (want !== frame.ubg) { frame.ubg = want; ubg.set(want); document.documentElement.classList.toggle('ubg', want); } ubg.fade(1 - lightAt(p)); }
  holdAt(p, dt);
  if (!document.hidden) {
    // the camera's orbit loop never stops: ask the engine for a frame even when nothing scrolls
    if (mo && moving() && gd.requestRender) gd.requestRender();
    try {
      if (fog) fog.render(t, smokeAt(p));
    } catch (e) { if (!frame.warned) { frame.warned = true; console.warn('[lumenova] layer error', e); } }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// once the page shows: the soundtrack starts (Felipe 10 Dec 17:35), or waits for the first click / tap / key where the browser asks for one
const started = () => { if (snd) snd.autostart(); };
let readied = false;
const ready = () => { if (readied) return; readied = true; if (window.__pre) window.__pre.finish(started); else { pre.classList.add('done'); started(); } };
// the preloader goes once the spine's particles are all in (bloom not busy), so the hero shows complete
const bloomIn = () => { const b = gd.renderer.blooms && gd.renderer.blooms.get('bloom'); return gd.renderer.loaded !== false && (!b || (b.gpu && !b.gpu.busy)); };
if (engineOk && !bloomIn()) { const w = setInterval(() => { if (bloomIn()) { clearInterval(w); requestAnimationFrame(() => requestAnimationFrame(ready)); } }, 60); setTimeout(ready, 12000); } else ready();
window.__mounted = true;
