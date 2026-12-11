// width-acceptance.js — round-14 §7 / round-13 §2's acceptance, measured in the DOM: the container is in
// use and the measure survived. Not a registry lookup — the round-13 acceptance (`jq` over tokens.json)
// was satisfied by adding a variable and changing nothing; these boxes cannot be satisfied that way.
//
//   mainWidth    the <main> box — the brief's bar is >= 1100 (the container token is 1164)
//   firstPWidth  the first body <p>'s box — the brief's bar is <= 600 (the 32em measure at 17.6px is 563)
//   pCount       how many <p> the page carries, and how many sit over the bar (the selector's scope is
//                the question round 13 left open: prose obeys, apparatus should not inherit the cap)
//   scrollWidth / innerWidth — the no-horizontal-scroll line
//
// Harness contract as the other grill measures: one POST to window.__MEASURE_ENDPOINT. Run through
// design/grill/dist-measure.mjs at 1440x900.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, elapsedMs: 0, facesLoaded: false, mainWidth: null, firstPWidth: null, pCount: 0, pOverBar: 0, widestP: null, scrollWidth: null, horizontalScroll: null };
  let sent = false;
  const send = () => {
    if (sent) return Promise.resolve();
    sent = true;
    return fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) });
  };
  window.addEventListener('error', (e) => { out.errors.push('onerror: ' + e.message); out.done = true; send(); });

  (async () => {
    try {
      await document.fonts.ready;
      out.facesLoaded = true;
      const main = document.querySelector('main');
      if (main) out.mainWidth = Math.round(main.getBoundingClientRect().width);
      const ps = [...document.querySelectorAll('main p')].filter((p) => p.getClientRects().length > 0 && p.textContent.trim().length > 0);
      out.pCount = ps.length;
      if (ps.length) {
        out.firstPWidth = Math.round(ps[0].getBoundingClientRect().width);
        let widest = 0;
        for (const p of ps) {
          const w = p.getBoundingClientRect().width;
          if (w > 600.5) out.pOverBar++;
          if (w > widest) widest = w;
        }
        out.widestP = Math.round(widest);
      }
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