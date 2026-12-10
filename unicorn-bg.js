// LUMENOVA v1 · optional Unicorn Studio backdrop (Felipe 8 Dec 2026). The page's own background stays the default;
// the widget's Background switch puts Felipe's Unicorn scene "Lumenova" behind the spine instead.
// For speed: nothing of it loads until it is switched on (player + scene + image are this site's own files, ~470 KB),
// it runs at 30 fps and dpi 1 (the export asked 60 / 1.5), its player stops in a hidden tab, and switching it off
// destroys the scene (WebGL context and timers gone, not just hidden). It fades out as the page turns to paper.
import { at } from './base.js';
export function unicornBg(host, { json = at('bg/lumenova-unicorn.json'), sdk = './lib/unicorn/unicornStudio.js', fps = 30, dpi = 1 } = {}) {
  let scene = null, want = false, loading = false;
  async function start() {
    if (scene || loading) return;
    loading = true;
    try {
      const S = await import(sdk);
      if (want) {
        const s = await S.addScene({ element: host, filePath: json, fps, dpi, scale: 1, lazyLoad: false, production: false, controls: false });
        if (want) { scene = s; host.classList.add('on'); } else try { s.destroy(); } catch (e) { /* gone already */ }
      }
    } catch (e) { console.warn('[lumenova] Unicorn background could not start', e); }
    loading = false;
    if (want && !scene) return;          // failed: stay on the page's own background
    if (!want && scene) stop();
  }
  function stop() {
    host.classList.remove('on');
    const s = scene; scene = null;
    if (s) setTimeout(() => { try { s.destroy(); } catch (e) { /* fine */ } if (!scene) host.replaceChildren(); }, 450);
  }
  return {
    set(on) { want = !!on; if (want) start(); else stop(); },
    // fully faded (the paper turn): pause the player instead of drawing an invisible scene; resume when it shows again
    fade(o) {
      const v = o.toFixed(3); if (host.style.getPropertyValue('--u') !== v) host.style.setProperty('--u', v);
      const hide = o < 0.01; if (scene && scene.paused !== hide) try { scene.paused = hide; } catch (e) { /* older player */ }
    },
    get on() { return !!scene; },
  };
}
