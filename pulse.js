// LUMENOVA v1 · the sidebar values that start with a dash ("— entered") fire in with the scroll (Felipe 9 Dec, v1.14).
// Same clock as the Gather headline: the page passes each sheet's gather k (0 = out, 1 = set) and the letters follow
// it with a short lag, so scrolling back plays it in reverse. Per value, the dash draws out from the left like a
// signal running down a nerve, then the letters ignite one after another: each comes up out of a soft blur with a
// brief skin-warm spark that cools to the normal ink. Rows lower in the sidebar fire a little later.
// Only the letters of on-screen sheets are touched, and only when their value changes.
const EASE = 3.2;   // 1/s, as GATHER_EASE in headlines.js
const WIN = 0.26;   // share of k one letter takes to ignite

export function pulses(root = document) {
  const bySheet = new Map();   // sheet -> { vals: [{ dash, ch: [{ el, d }] }], cur, k, t }
  const esc = (c) => (c === ' ' ? '&nbsp;' : c.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x]));
  root.querySelectorAll('.ch .m b').forEach((b) => {
    const t = b.textContent, m = /^\s*([—–-])\s*(.+)$/.exec(t);
    if (!m || b.id || b.dataset.pulse) return;   // ids = live values the page rewrites
    const sheet = b.closest('.ch'); if (!sheet) return;
    b.dataset.pulse = '1';
    b.setAttribute('aria-label', t.trim());
    b.innerHTML = `<i class="pd" aria-hidden="true">${m[1]}</i> <span class="pw" aria-hidden="true">${[...m[2]].map((c) => `<span>${esc(c)}</span>`).join('')}</span>`;
    b.classList.add('pulse');
    if (!bySheet.has(sheet)) bySheet.set(sheet, { vals: [], cur: 0, k: -1, t: 0 });
    bySheet.get(sheet).vals.push({ dash: b.querySelector('.pd'), ch: [...b.querySelectorAll('.pw span')] });
  });
  // timing: value r of R starts at 0.12…0.5 of k, its dash first, then each letter 0.022 apart (capped so it ends by 1)
  bySheet.forEach((s) => {
    const R = s.vals.length;
    s.vals.forEach((v, r) => {
      const d0 = 0.12 + (R > 1 ? 0.38 * r / (R - 1) : 0), span = Math.min(0.022 * v.ch.length, 1 - WIN - d0 - 0.06);
      v.d = d0;
      v.ch = v.ch.map((el, i) => ({ el, d: d0 + 0.06 + span * (v.ch.length > 1 ? i / (v.ch.length - 1) : 0) }));
    });
  });
  const sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  // spark: warm peak early in a letter's ignition, cooled by the time it is set
  const spark = (t) => (t <= 0 || t >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 2));
  const warm = (w) => (w < 0.01 ? '' : `color-mix(in srgb, var(--skin-300) ${(w * 100).toFixed(0)}%, var(--fg))`);
  const glow = (w) => (w < 0.01 ? '' : `0 0 ${(w * 9).toFixed(1)}px rgba(200,160,147,${(w * 0.75).toFixed(2)})`);
  return {
    scrub(sheet, k, ease = EASE) {
      const s = bySheet.get(sheet); if (!s) return;
      const now = performance.now(), dt = s.t ? Math.min(0.1, (now - s.t) / 1000) : 0; s.t = now;
      s.cur += (k - s.cur) * (1 - Math.exp(-dt * ease));
      if (Math.abs(k - s.cur) < 0.002) s.cur = k;
      if (Math.abs(s.cur - s.k) < 0.0005) return; s.k = s.cur;
      const kk = s.cur;
      for (const v of s.vals) {
        const td = sm((kk - v.d) / (WIN * 0.8)), wd = spark(td);
        v.dash.style.transform = td >= 1 ? '' : `scaleX(${td.toFixed(3)})`;
        v.dash.style.opacity = td.toFixed(3);
        v.dash.style.color = warm(wd);
        for (const q of v.ch) {
          const t = sm((kk - q.d) / WIN), w = spark(t), u = 1 - t, st = q.el.style;
          st.opacity = t.toFixed(3);
          st.filter = u > 0.02 ? `blur(${(u * 5).toFixed(1)}px)` : '';
          st.transform = u > 0.002 ? `translate3d(0,${(u * 0.28).toFixed(3)}em,0)` : '';
          st.color = warm(w);
          st.textShadow = glow(w);
        }
      }
    },
  };
}
