// LUMENOVA v1 · the visitor's Quality switcher (Felipe 19 Dec: "a dropdown with auto + other quality profiles", desktop
// only, the visitor's pick wins even if it lags). Sits in the header before Sound, on the public page too.
//   Auto      tiers.js decides from real frames (the default; shows the tier it is on now)
//   a tier    forced exactly as picked (tiers.js force), remembered on this device (speed.js setTier)
// Hidden on phones and tablets and below 901 px (CSS .q in index.html): there Auto stays in charge.
// A listbox button (WAI-ARIA "select-only combobox" pattern, simplified): click or Enter / Space / ↓ opens, ↑ ↓ Home End
// move, Enter / Space picks, Esc or a click outside closes and gives focus back to the button.
import * as speed from './speed.js';
// a namespace import, so a browser still holding yesterday's speed.js (Pages caches 10 min) never fails the page's imports
const setTier = speed.setTier || ((tier, v, rungOf) => {
  const S = speed.SPEED; S.tier = rungOf(v) >= 0 ? String(v).toLowerCase() : 'auto';
  try { localStorage.setItem('lumenova-speed', JSON.stringify(S)); } catch (e) { /* private mode */ }
  tier.force(rungOf(S.tier)); dispatchEvent(new CustomEvent('lumenova-tier', { detail: S.tier }));
});

const HINTS = {
  auto: 'Adapts to your device',
  max: 'Full detail, grain shadows',
  high: 'Lighter shadows',
  medium: 'No grain shadows',
  low: 'Fewer pixels',
  lean: 'Fewer pixels and grains',
  minimal: 'Lightest, for older machines',
};

export function qualitySwitch(tier, SPEED, RUNGS, rungOf) {
  const tools = document.querySelector('header .tools');
  if (!tools || !tier) return null;
  const opts = [{ v: 'auto', name: 'Auto' }, ...RUNGS.map((r) => ({ v: r.name.toLowerCase(), name: r.name }))];
  const box = document.createElement('div');
  box.className = 'q';
  box.innerHTML = `<button type="button" class="q-btn" id="q-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="q-list" aria-label="Quality: Auto"><span class="q-k">Quality</span><span class="q-v"></span><i class="q-now"></i><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.8 5 6.6 8 3.8" fill="none" stroke="currentColor" stroke-width="1.1"/></svg></button>
    <div class="q-pop"><ul class="q-list" id="q-list" role="listbox" aria-label="Quality" tabindex="-1">${opts.map((o) =>
      `<li role="option" id="q-${o.v}" data-v="${o.v}" aria-selected="false"><b>${o.name}</b><span>${HINTS[o.v] || ''}</span></li>`).join('')}</ul>
    <p class="q-note">Higher settings may stutter on slower machines.</p></div>`;
  tools.prepend(box);
  const btn = box.querySelector('.q-btn'), list = box.querySelector('.q-list'), items = [...list.children];
  const val = box.querySelector('.q-v'), now = box.querySelector('.q-now');
  let cur = rungOf(SPEED.tier) >= 0 ? RUNGS[rungOf(SPEED.tier)].name.toLowerCase() : 'auto', active = 0;

  function show() {
    const o = opts.find((x) => x.v === cur);
    val.textContent = o.name;
    now.textContent = cur === 'auto' ? tier.name : '';   // the tier Auto is on now, muted beside it
    btn.setAttribute('aria-label', `Quality: ${o.name}${cur === 'auto' ? `, now ${tier.name}` : ''}`);
    items.forEach((li) => li.setAttribute('aria-selected', li.dataset.v === cur));
  }
  function mark(i) {
    active = (i + items.length) % items.length;
    items.forEach((li, k) => li.classList.toggle('act', k === active));
    list.setAttribute('aria-activedescendant', items[active].id);
    items[active].scrollIntoView({ block: 'nearest' });
  }
  function open(on, focusBtn = true) {
    box.classList.toggle('open', on); btn.setAttribute('aria-expanded', on);
    if (on) { mark(items.findIndex((li) => li.dataset.v === cur)); list.focus({ preventScroll: true }); }
    else if (focusBtn) btn.focus({ preventScroll: true });
  }
  function pick(v) { open(false); if (v !== cur) setTier(tier, v, rungOf); }

  btn.addEventListener('click', () => open(!box.classList.contains('open')));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true); } });
  items.forEach((li, k) => {
    li.addEventListener('click', () => pick(li.dataset.v));
    li.addEventListener('pointermove', () => active !== k && mark(k));
  });
  list.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowDown') mark(active + 1); else if (k === 'ArrowUp') mark(active - 1);
    else if (k === 'Home') mark(0); else if (k === 'End') mark(items.length - 1);
    else if (k === 'Enter' || k === ' ') pick(items[active].dataset.v);
    else if (k === 'Escape') open(false);
    else if (k === 'Tab') { open(false, false); return; }
    else return;
    e.preventDefault(); e.stopPropagation();   // the page's own keys (space scrolls the story) stay out of it
  });
  addEventListener('pointerdown', (e) => { if (box.classList.contains('open') && !box.contains(e.target)) open(false, false); }, true);
  addEventListener('lumenova-tier', (e) => { cur = e.detail; show(); });
  show();
  setInterval(() => cur === 'auto' && now.textContent !== tier.name && show(), 500);   // Auto's tier can change at scroll rest
  return { get value() { return cur; } };
}
