// chat-summary-measure.js — round-14 §4a's acceptance, measured: the collapsed page paints four rows per
// group, the count link's `:target` expands its group, and the page is a summary now, not a directory.
//
// Reports, in one run:
//   liTotal        every <li> in the artifact (the signed 31 still ship — D461, check:thread-topics)
//   liVisible      the li a visitor actually sees at rest (the brief's `li:visible <= 14` line)
//   docHeight      the document's height at the measured viewport (84 lines -> ~40 was the price)
//   expanded       after setting the hash to the first group's list (what `13 threads →` does):
//                  that group's visible li count — it must equal the group's data-thread-count
//
// Harness contract as the other grill measures: one POST to window.__MEASURE_ENDPOINT. Run through
// design/grill/dist-measure.mjs at 1440x900.
(() => {
  const T0 = Date.now();
  const out = { done: false, errors: [], vw: innerWidth, vh: innerHeight, elapsedMs: 0, facesLoaded: false, liTotal: 0, liVisible: 0, docHeight: 0, groups: [], expanded: null };
  let sent = false;
  const send = () => {
    if (sent) return Promise.resolve();
    sent = true;
    return fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) });
  };
  window.addEventListener('error', (e) => { out.errors.push('onerror: ' + e.message); out.done = true; send(); });

  const visibleLis = () => [...document.querySelectorAll('[data-thread-groups] li')].filter((li) => li.getClientRects().length > 0).length;
  const groupReport = () => [...document.querySelectorAll('[data-thread-group]')].map((g) => ({
    slug: g.getAttribute('data-thread-group'),
    count: Number(g.getAttribute('data-thread-count')),
    visible: [...g.querySelectorAll('li')].filter((li) => li.getClientRects().length > 0).length,
  }));

  (async () => {
    try {
      await document.fonts.ready;
      out.facesLoaded = true;
      out.liTotal = document.querySelectorAll('[data-thread-groups] li').length;
      out.liVisible = visibleLis();
      out.docHeight = document.documentElement.scrollHeight;
      out.groups = groupReport();
      // What the count link does: navigate to the group's list anchor, let :target settle, re-measure.
      const first = document.querySelector('[data-thread-count-link]');
      if (first) {
        location.hash = first.getAttribute('href');
        await new Promise((r) => setTimeout(r, 120));
        const slug = first.getAttribute('data-thread-count-link');
        const g = document.querySelector(`[data-thread-group="${slug}"]`);
        out.expanded = {
          slug,
          groupVisible: g ? [...g.querySelectorAll('li')].filter((li) => li.getClientRects().length > 0).length : null,
          groupCount: g ? Number(g.getAttribute('data-thread-count')) : null,
          liVisibleTotal: visibleLis(),
        };
      }
    } catch (e) {
      out.errors.push('measure threw ' + e.message);
    }
    out.elapsedMs = Date.now() - T0;
    out.done = true;
    return send();
  })();
})();