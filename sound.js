// LUMENOVA v1 soundtrack toggle (Felipe 10 Dec). Since 17:35 the sound is on by default: autostart() (once the preloader
// has gone) starts it. Browsers only let a page play sound after the visitor's first click, tap or key (scrolling does
// not count), unless they have allowed it before: then the toggle already shows on and the track fades in at that first
// gesture. A visitor who switches it off keeps it off on their next visit (localStorage lumenova-sound).
// The track: audio/soundtrack.mp3 (SRC below; build.sh copies the audio/ folder). 10 Dec: Felipe's pick, a beatless delta
// binaural drone ("meditativetiger-delta-sleep-sounds-simplified-binaural-374628"), cut to a seamless 122 s loop
// (first 1 s fade dropped, last 6 s crossfaded into the start), 96 kbps stereo. Stereo matters: binaural = L and R differ.
// A small sound wave beside the toggle plays while the sound is on: five bars led by the track's own level
// (Web Audio analyser). Without a track the wave still moves (a gentle made-up pulse) and the tooltip says so. The wave ignores reduced motion on purpose: it is a tiny status
// sign, and Felipe's system reports reduce (see the headlines pitfall, 8 Dec).
import { at } from './base.js';
const SRC = at('audio/soundtrack.mp3');
const VOLUME = 0.6, FADE_IN = 1.6, FADE_OUT = 0.6;   // seconds

export function sound(btn) {
  const label = btn.querySelector('.sound-label'), wave = btn.querySelector('.wave'), bars = wave ? [...wave.children] : [];
  let ctx = null, gain = null, an = null, buf = null, src = null, has = null, on = false, raf = 0, stopT = 0, loading = null;
  let unlocked = false;   // set when a gesture has just woken a waiting context, so that same click is not read as "off"
  const KEY = 'lumenova-sound';
  const bins = new Uint8Array(256), lo = [255, 255, 255, 255, 255], hi = [0, 0, 0, 0, 0];

  // the audio graph is made inside the click itself (Safari only lets a page start sound from a gesture)
  function graph() {
    if (ctx) return;
    // iPhone: Web Audio is muted by the ring/silent switch unless the page asks for the "playback" session (Safari 17+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    gain = ctx.createGain(); gain.gain.value = 0;
    an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.82;
    gain.connect(ctx.destination);
  }
  // the track is decoded once and played as a looping buffer: an <audio loop> leaves a small gap at the loop point,
  // a buffer loops without one. The mp3's own silent padding (encoder delay) is cut off at both ends.
  function load() {
    if (loading) return loading;
    loading = (async () => {
      try {
        const res = await fetch(SRC);
        if (!res.ok) throw new Error(res.status);
        buf = await ctx.decodeAudioData(await res.arrayBuffer());
        const d = buf.getChannelData(0), n = d.length;
        let a = 0, b = n - 1;
        while (a < n && Math.abs(d[a]) < 1e-4) a++;
        while (b > a && Math.abs(d[b]) < 1e-4) b--;
        src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        src.loopStart = a / buf.sampleRate; src.loopEnd = (b + 1) / buf.sampleRate;
        src.connect(gain); src.connect(an); src.start(0, src.loopStart);   // the wave reads the track itself, not the fade
        has = true;
      } catch (e) { has = false; btn.title = 'No soundtrack yet: the wave shows how it will look'; }
      return has;
    })();
    return loading;
  }
  function draw(t) {
    let lv = null;
    if (an) { an.getByteFrequencyData(bins); lv = bars.map((_, i) => {
      const v = bins[i + 1];
      lo[i] = Math.min(v, lo[i] * 0.997 + v * 0.003); hi[i] = Math.max(v, hi[i] * 0.997 + v * 0.003);
      const real = Math.min(1, (v - lo[i]) / Math.max(6, hi[i] - lo[i]));
      return 0.15 + 0.6 * real + 0.25 * (0.5 + 0.5 * Math.sin(t / 1000 * (0.8 + i * 0.37) + i * 1.3));   // + a slow breath: a drone barely moves
    }); }
    // one 86 Hz band per bar from 86 to 430 Hz (a drone lives low), each read within its own recent range so all five move
    bars.forEach((b, i) => {
      const v = lv ? 0.15 + 0.85 * lv[i] : 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t / 1000 * (2.1 + i * 0.7) + i * 1.9)) * (0.6 + 0.4 * Math.sin(t / 1000 * 0.9 + i));
      b.style.transform = `scaleY(${v.toFixed(3)})`;
    });
    raf = requestAnimationFrame(draw);
  }

  async function set(next) {
    on = next;
    btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', on ? 'Sound: on' : 'Sound: off');
    btn.classList.toggle('on', on); if (label) label.textContent = on ? 'Sound on' : 'Sound off';
    clearTimeout(stopT);
    if (on) { graph(); ctx.resume(); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    if (!on) { cancelAnimationFrame(raf); bars.forEach((b) => (b.style.transform = '')); }   // the bars settle to a flat line
    if (!ctx) return;
    const ok = await load();
    if (!ok || on !== next) return;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now);
    // (no await: where the browser is still waiting for a gesture the context's clock stands still, so the fade plays once it runs)
    if (on) { ctx.resume(); gain.gain.linearRampToValueAtTime(VOLUME, now + FADE_IN); }
    else { gain.gain.linearRampToValueAtTime(0, now + FADE_OUT); stopT = setTimeout(() => { if (!on) { ctx.suspend(); hold(false); } }, FADE_OUT * 1000 + 80); }   // asleep while off
  }

  // Older iPhones (before Safari 17) only lift the silent switch for a playing media element: a silent looping <audio>
  // started inside a gesture moves the whole page to the playback session, Web Audio included. Paused while off.
  let keep = null;
  function hold(play) {
    if (navigator.audioSession || !/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
    if (!keep) {
      const n = 4410, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 44100, true); v.setUint32(28, 44100, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);   // 8-bit silence (0.1 s)
      keep = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); keep.loop = true; keep.setAttribute('playsinline', '');
    }
    if (play) keep.play().catch(() => {}); else keep.pause();
  }
  btn.addEventListener('click', () => {
    if (unlocked) { unlocked = false; return; }   // this click only woke the sound the toggle already showed as on
    const next = !on; try { if (next) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (e) {}
    hold(next);
    set(next);
  });
  // the first gesture anywhere wakes a context the browser held back. Phones count a tap's end (touchend / pointerup),
  // not its start, and never a swipe: a visitor who only scrolls starts the sound with their first tap.
  const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  function wake(e) {
    if (!ctx || ctx.state === 'running') return quit();
    if (!on) return;
    if (e && e.type === 'pointerdown' && e.pointerType !== 'mouse') return;   // a touch start is no gesture yet: wait for its end
    unlocked = true; setTimeout(() => (unlocked = false), 600);
    hold(true); ctx.resume();
  }
  function quit() { GESTURES.forEach((g) => window.removeEventListener(g, wake, true)); }
  function autostart() {
    let off = false; try { off = localStorage.getItem(KEY) === 'off'; } catch (e) {}
    if (off || on) return;
    set(true);
    if (ctx && ctx.state !== 'running') {
      GESTURES.forEach((g) => window.addEventListener(g, wake, true));
      ctx.addEventListener('statechange', () => { if (ctx.state === 'running') { quit(); btn.classList.remove('wait'); btn.title = ''; } });
      btn.classList.add('wait'); btn.title = 'Sound starts with your first click, tap or key';
    }
  }
  // a hidden tab fades the track out and back in, so it never plays unseen
  document.addEventListener('visibilitychange', () => {
    if (!gain || !on) return;
    const now = ctx.currentTime; gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(document.hidden ? 0 : VOLUME, now + (document.hidden ? FADE_OUT : FADE_IN));
  });
  return { set, autostart, get on() { return on; } };
}
