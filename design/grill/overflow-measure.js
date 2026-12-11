// overflow-measure.js — the round-14 §3 assertion, measured instead of argued: does anything paint past
// the container it is supposed to sit in, and does the page scroll sideways at all?
//
// The brief's arithmetic: the venue image is REQUESTED at w=1192 while --container-content is 1164, so
// either it bleeds or it overflows by 28px. "Either" is not a measurement. This probe reports, per page:
//
//   maxImgRight     the rightmost painted edge of any <img>
//   mainRight       the right edge of <main>
//   overflowPx      maxImgRight - mainRight (negative = inside the container)
//   scrollWidth     document.documentElement.scrollWidth
//   innerWidth      the viewport
//   horizontalScroll scrollWidth > innerWidth  (the one the brief cares about)
//   venue           the PS-2 plate's painted box and its requested width attribute, so "requested wider
//                   than the container" and "painted wider than the container" stay two different facts
//
// Harness contract as the other grill measures: faces before numbers, one POST to
// window.__MEASURE_ENDPOINT. Run through design/grill/dist-measure.mjs at 1440x900.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, elapsedMs: 0, facesLoaded: false, main: null, maxImgRight: null, mainRight: null, overflowPx: null, scrollWidth: null, horizontalScroll: null, venue: null, imgCount: 0 };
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
      if (main) {
        const r = main.getBoundingClientRect();
        out.main = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
        out.mainRight = Math.round(r.right);
      }
      const imgs = [...document.querySelectorAll('img')];
      out.imgCount = imgs.length;
      let maxRight = -Infinity;
      for (const img of imgs) {
        const r = img.getBoundingClientRect();
        if (r.width > 0 && r.right > maxRight) maxRight = r.right;
      }
      if (imgs.length) {
        out.maxImgRight = Math.round(maxRight);
        if (out.mainRight !== null) out.overflowPx = Math.round(maxRight - out.mainRight);
      }
      out.scrollWidth = document.documentElement.scrollWidth;
      out.horizontalScroll = document.documentElement.scrollWidth > innerWidth;
      const venueImg = document.querySelector('[data-slot="PS-2"] img');
      if (venueImg) {
        const r = venueImg.getBoundingClientRect();
        out.venue = { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), attrWidth: venueImg.getAttribute('width'), src: (venueImg.getAttribute('src') || '').slice(0, 80) };
      }
    } catch (e) {
      out.errors.push('measure threw ' + e.message);
    }
    out.elapsedMs = Date.now() - T0;
    out.done = true;
    return send();
  })();
})();