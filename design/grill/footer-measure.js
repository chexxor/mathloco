// footer-measure.js — round-14 §7's last unstamped line, measured in the DOM: "footer exists on 4/4 routes".
// The carried item asked for nav/footer presence as a curl+grep count; this probe measures the box instead,
// because the round-13 lesson is that acceptance is a DOM measurement, never a registry or text lookup.
//
//   footerCount    how many <footer> elements the page carries (the bar is >= 1; W5's element ceiling is
//                  the design gate's question, not this line's)
//   footerWidth    the first footer's box width — on a ruled page it should track <main>
//   footerVisible  whether the first footer has a painted box at all (zero-area = present in the DOM but
//                  never painted, which a grep would have called a pass)
//   scrollWidth / innerWidth — carried along so the four routes' readings sit in one file each
//
// Harness contract as the other grill measures: faces before numbers, one POST to
// window.__MEASURE_ENDPOINT. Run through design/grill/dist-measure.mjs at 1440x900.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, elapsedMs: 0, facesLoaded: false, footerCount: 0, footerWidth: null, footerVisible: null, mainWidth: null, scrollWidth: null, horizontalScroll: null };
  // The fetch must say `method: 'POST'` AND `mode: 'no-cors'` (the round9-measure.js lesson, hit for real
  // here): `{ method: 'no-cors', body }` leaves mode at 'cors', firefox issues a preflight, the harness
  // receives a bodiless OPTIONS and prints `RAW (not JSON):` + TIMEOUT — a probe that looks broken but is.
  let sent = false;
  const send = () => {
    if (sent) return Promise.resolve();
    sent = true;
    return fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  window.addEventListener('error', (e) => { out.errors.push('onerror: ' + e.message); out.done = true; send(); });

  (async () => {
    try {
      await document.fonts.ready;
      out.facesLoaded = true;
      const footers = [...document.querySelectorAll('footer')];
      out.footerCount = footers.length;
      if (footers.length) {
        const box = footers[0].getBoundingClientRect();
        out.footerWidth = Math.round(box.width);
        out.footerVisible = box.width > 0 && box.height > 0 && footers[0].getClientRects().length > 0;
      }
      const main = document.querySelector('main');
      if (main) out.mainWidth = Math.round(main.getBoundingClientRect().width);
      out.scrollWidth = document.documentElement.scrollWidth;
      out.horizontalScroll = document.documentElement.scrollWidth > innerWidth;
    } catch (e) {
      out.errors.push('measure threw ' + e.message);
    }
    out.elapsedMs = Date.now() - T0;
    out.done = true;
    return send();
  })();
})();
