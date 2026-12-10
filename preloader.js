// LUMENOVA preloader (Felipe 10 Dec 17:35): plain HTML/CSS/JS, no WebGL or WebGPU, so it shows at once and costs nothing.
// A thin vertical spine fills from the top with a glowing head; the vertebra ticks light up as it passes.
// Honest progress: each loading stage (site.js calls __pre.stage(floor, ceiling)) sends the bar easing toward that
// stage's ceiling, so it always moves but never claims more than the next stage. The movement is a CSS transition on
// transform only, which the browser runs off the main thread: it keeps gliding while the engine is busy starting the GPU
// (a JS-driven counter froze there, the "stuck at 36"). __pre.finish(cb) runs it to the bottom, flares the head and fades out.
(function () {
  var pre = document.getElementById('pre');
  if (!pre) return;
  var cover = pre.querySelector('.pre-cover'), head = pre.querySelector('.pre-head'), spine = pre.querySelector('.pre-spine');
  var at = 0, ending = false, cbs = [], finished = false;
  // where the bar is right now (0..1), read from the running transition
  function now() {
    var m = getComputedStyle(head).transform, H = spine.clientHeight || 1;
    if (!m || m === 'none') return at;
    var v = m.match(/matrix\(([^)]+)\)/); return v ? Math.min(1, Math.max(0, parseFloat(v[1].split(',')[5]) / H)) : at;
  }
  function go(to, secs, ease) {
    var H = spine.clientHeight, from = now();
    [cover, head].forEach(function (el) { el.style.transition = 'none'; });
    head.style.transform = 'translateY(' + (from * H).toFixed(1) + 'px)'; cover.style.transform = 'translateY(' + (from * H).toFixed(1) + 'px)';
    void head.offsetWidth;   // commit the start point, then glide
    [cover, head].forEach(function (el) { el.style.transition = 'transform ' + secs + 's ' + ease; });
    head.style.transform = 'translateY(' + (to * H).toFixed(1) + 'px)'; cover.style.transform = 'translateY(' + (to * H).toFixed(1) + 'px)';
    at = to;
  }
  function done() {
    if (finished) return; finished = true;
    pre.classList.add('full');
    setTimeout(function () { pre.classList.add('done'); cbs.forEach(function (f) { try { f(); } catch (e) {} }); }, 420);
  }
  // a stage: jump softly to its floor if behind, then creep toward its ceiling, slower the further it has to go
  var CREEP = 'cubic-bezier(.15,.55,.25,1)';
  window.__pre = {
    stage: function (floor, ceil) {
      if (ending) return;
      var f = Math.max(now(), floor / 100), c = Math.max(f, ceil / 100);
      go(c, 2 + (c - f) * 40, CREEP);   // e.g. the engine stage: 34 → 70 % over ~16 s, mostly early, so a fast device never sees it slow down
    },
    finish: function (cb) {
      if (cb) { if (finished) setTimeout(cb, 0); else cbs.push(cb); }
      if (ending) return; ending = true;
      go(1, 0.5, 'cubic-bezier(.3,.7,.3,1)');
      setTimeout(done, 520);
    },
  };
  window.__pre.stage(0, 22);
})();
