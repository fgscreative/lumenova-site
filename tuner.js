// LUMENOVA v1.2 tuning widget: four movement values per story anchor (zoom, orbit, pull apart, dissolve), one for
// the travel between anchors, the mouse effects (v1.7: tick one to use it, slide to tune) and the headline animation. Saved in this browser (localStorage); "Copy settings"
// gives the JSON to bake in as the new defaults (motion.js ANCHORS / GLOBAL).
import { KINDS } from './headlines.js';

const KEY = 'lumenova-v1-tune';
const FIELDS = [
  { k: 'zoom', name: 'Zoom', min: 0.35, max: 2.5, step: 0.01, fmt: (v) => '×' + v.toFixed(2), hint: 'below 1 = closer' },
  { k: 'orbit', name: 'Orbit', min: -360, max: 360, step: 1, fmt: (v) => Math.round(v) + '°', hint: 'the side the station is seen from; the camera keeps turning one way to get there' },
  { k: 'pull', name: 'Pull apart', min: 0, max: 2, step: 0.01, fmt: (v) => v.toFixed(2), hint: 'vertebrae drawn apart' },
  { k: 'dissolve', name: 'Dissolve', min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2), hint: 'spine into its grains' },
  { k: 'x', name: 'X', min: -250, max: 250, step: 1, fmt: (v) => Math.round(v), hint: 'moves the spine left / right', group: 'Position' },
  { k: 'y', name: 'Y', min: -250, max: 250, step: 1, fmt: (v) => Math.round(v), hint: 'moves the spine up / down' },
  { k: 'z', name: 'Z', min: -250, max: 250, step: 1, fmt: (v) => Math.round(v), hint: 'moves the spine towards you / away' },
];
const GLOBALS = [
  { k: 'breath', name: 'Breath', min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2), hint: 'extra dissolve while the camera travels between anchors' },
  { k: 'organs', name: 'Organs', min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2), hint: 'the organ drawings in the network: 0 blends them out completely' },
  { k: 'runner', name: 'Runner', min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2), hint: 'the pink clump that runs down the cord with the scroll, one pass per station (0 = off)' },
  { k: 'runGlow', name: 'Runner glow', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'how brightly the runner glows while it travels' },
  { k: 'runFlash', name: 'Headline flare', min: 0, max: 3, step: 0.05, fmt: (v) => v.toFixed(1), hint: 'the extra glow of the runner as each station\'s headline gathers' },
  { k: 'drift', name: 'Orbit loop', min: 0, max: 20, step: 0.5, fmt: (v) => v.toFixed(1) + '°', hint: 'slow sway around the spine that never stops' },
];

const MOUSE_UI = [
  { k: 'push', name: 'Push', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'grains lean away from the cursor' },
  { k: 'fluid', name: 'Fluid', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'grains swirl and drift in the cursor\'s wake' },
  { k: 'heat', name: 'Heat', min: 0, max: 3, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'the cursor fluid ripples the picture like warm air (needs Fluid)' },
  { k: 'parallax', name: 'Parallax', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'the camera tilts a few degrees toward the cursor' },
  { k: 'magnet', name: 'Magnet', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'the whole scene leans toward the cursor' },
  { k: 'spot', name: 'Spotlight', min: 0, max: 3, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'the key light follows the cursor (mostly lights models, faint on grains)' },
  { k: 'dissolve', name: 'Dissolve', min: 0, max: 1, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'grains under the cursor let go like the scroll\'s dissolve and settle back after it' },
  { k: 'size', name: 'Its size', min: 0.25, max: 3, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'the size of the cursor\'s dissolve on screen' },
  { k: 'glow', name: 'Speed glow', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), hint: 'grains the cursor sets moving glow, more the faster it moves' },
  { k: 'drag', name: 'Drag', min: 0, max: 60, step: 1, fmt: (v) => '±' + Math.round(v) + '°', hint: 'drag to turn the spine; it springs back when you scroll on' },
];

export function tuner({ mo, heads, go, progress, prefs }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } })();
  if (saved) { mo.load(saved); if (saved.headline && heads) heads.setKind(saved.headline); if (prefs && saved.force) prefs.force = true; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...mo.export(), headline: heads ? heads.kind : 'gather', open: !box.classList.contains('min'), force: !!(prefs && prefs.force) })); } catch (e) {} };

  const box = document.createElement('aside');
  box.id = 'tune'; box.setAttribute('aria-label', 'Tune the spine motion');
  const open = saved ? saved.open !== false : !matchMedia('(max-width:900px)').matches;
  if (!open) box.classList.add('min');
  box.innerHTML = `
    <button class="t-bar" type="button" aria-expanded="${open}"><span>Tune · spine motion</span><i aria-hidden="true"></i></button>
    <div class="t-body">
      <div class="t-anchor"><button type="button" data-step="-1" aria-label="Previous anchor">‹</button><b id="t-name"></b><button type="button" data-step="1" aria-label="Next anchor">›</button></div>
      <label class="t-follow"><input type="checkbox" id="t-follow" checked> Follow the scroll</label>
      ${FIELDS.map((f) => `${f.group ? `<p class="t-sub">${f.group} · this anchor</p>` : ''}<label class="t-row" title="${f.hint}"><span>${f.name}</span><input type="range" data-k="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}"><output data-o="${f.k}"></output></label>`).join('')}
      <p class="t-sub">All anchors</p>
      ${GLOBALS.map((f) => `<label class="t-row" title="${f.hint}"><span>${f.name}</span><input type="range" data-g="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}"><output data-og="${f.k}"></output></label>`).join('')}
      <p class="t-sub">Mouse · tick, then tune</p>
      ${MOUSE_UI.map((f) => `<label class="t-row t-mouse" title="${f.hint}"><span><input type="checkbox" data-mo="${f.k}"> ${f.name}</span><input type="range" data-mv="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}"><output data-om="${f.k}"></output></label>`).join('')}
      <p class="t-sub">Background</p>
      <div class="t-kinds t-bg"><button type="button" data-bg="0" title="The page's own background">Current</button><button type="button" data-bg="1" title="Felipe's Unicorn Studio scene 'Lumenova' (default; 30 fps, paused once the page turns to paper)">Unicorn</button></div>
      <p class="t-sub">Headline animation</p>
      <div class="t-kinds">${KINDS.map((x) => `<button type="button" data-kind="${x.id}" title="${x.note}">${x.name}</button>`).join('')}</div>
      <button type="button" class="t-replay" id="t-replay">Replay this headline</button>
      <label class="t-follow t-rm" hidden><input type="checkbox" id="t-rm"> Your system asks for reduced motion: play the motion anyway</label>
      <div class="t-act"><button type="button" id="t-copy">Copy settings</button><button type="button" id="t-reset">Reset</button></div>
    </div>`;
  document.body.appendChild(box);
  const $ = (s) => box.querySelector(s);
  let cur = 0, follow = true;
  const A = () => mo.state.anchors[cur];
  function show() {
    const a = A();
    $('#t-name').textContent = a.id + ' · ' + a.name;
    FIELDS.forEach((f) => { const i = box.querySelector(`[data-k="${f.k}"]`); i.value = a[f.k]; box.querySelector(`[data-o="${f.k}"]`).textContent = f.fmt(a[f.k]); });
    GLOBALS.forEach((f) => { box.querySelector(`[data-g="${f.k}"]`).value = mo.state.global[f.k]; box.querySelector(`[data-og="${f.k}"]`).textContent = f.fmt(+mo.state.global[f.k]); });
    MOUSE_UI.forEach((f) => { const m = mo.state.mouse[f.k]; box.querySelector(`[data-mo="${f.k}"]`).checked = !!m.on; const r = box.querySelector(`[data-mv="${f.k}"]`); r.value = m.v; r.disabled = !m.on; box.querySelector(`[data-om="${f.k}"]`).textContent = m.on ? f.fmt(+m.v) : 'off'; });
    box.querySelectorAll('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', heads && heads.kind === x.dataset.kind));
    box.querySelectorAll('[data-bg]').forEach((x) => x.setAttribute('aria-pressed', String(+(mo.state.global.bg || 0) === +x.dataset.bg)));
  }
  $('.t-bar').addEventListener('click', () => { const m = box.classList.toggle('min'); $('.t-bar').setAttribute('aria-expanded', !m); save(); });
  box.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    cur = (cur + +b.dataset.step + mo.state.anchors.length) % mo.state.anchors.length;
    follow = false; $('#t-follow').checked = false;
    const a = A(); go(a.a + (Math.min(1, a.b) - a.a) * 0.5); show();
  }));
  $('#t-follow').addEventListener('change', (e) => { follow = e.target.checked; });
  box.querySelectorAll('[data-k]').forEach((i) => i.addEventListener('input', () => { mo.set(cur, i.dataset.k, +i.value); show(); save(); }));
  box.querySelectorAll('[data-g]').forEach((i) => i.addEventListener('input', () => { mo.setGlobal(i.dataset.g, +i.value); show(); save(); }));
  box.querySelectorAll('[data-mo]').forEach((i) => i.addEventListener('change', () => { mo.setMouse(i.dataset.mo, 'on', i.checked ? 1 : 0); show(); save(); }));
  box.querySelectorAll('[data-mv]').forEach((i) => i.addEventListener('input', () => { mo.setMouse(i.dataset.mv, 'v', +i.value); show(); save(); }));
  const sheetAt = () => document.querySelectorAll('.ch[data-from]')[cur];
  $('#t-replay').addEventListener('click', () => { if (heads && sheetAt()) heads.replay(sheetAt(), true); });
  if (prefs && prefs.reduce) {
    const rm = $('.t-rm'); rm.hidden = false; $('#t-rm').checked = !!prefs.force;
    $('#t-rm').addEventListener('change', (e) => { prefs.force = e.target.checked; save(); });
  }
  box.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', () => { mo.setGlobal('bg', +b.dataset.bg); show(); save(); }));
  box.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
    if (!heads) return; heads.setKind(b.dataset.kind); show(); save();
    if (sheetAt()) heads.replay(sheetAt(), true);
  }));
  $('#t-copy').addEventListener('click', async () => {
    const txt = JSON.stringify({ ...mo.export(), headline: heads ? heads.kind : 'gather' }, null, 2);
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
      const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) {} t.remove();
    }
    $('#t-copy').textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { $('#t-copy').textContent = 'Copy settings'; }, 1600);
  });
  $('#t-reset').addEventListener('click', () => { mo.reset(); if (heads) heads.setKind('gather'); show(); save(); });
  show();
  return {
    // the page calls this every frame: the widget follows the anchor you are reading
    tick(p) { if (!follow) return; const c = mo.chapterAt(p); if (c !== cur) { cur = c; show(); } },
  };
}
