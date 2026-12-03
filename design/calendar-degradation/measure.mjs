// calendar-degradation/measure.mjs — the measure script the degradation demo injects into a BUILT page.
//
//   node design/grill/dist-measure.mjs dist/client / design/calendar-degradation/measure.mjs 1240 1400 shot.png
//
// It answers one question in one load: **when the calendar has nothing to show, does the surface answer, and
// is that answer in the part of the page a visitor actually sees?** Facts only, no verdict - the verdict lives
// in scripts/check-calendar-degradation.mjs (the gate) and scripts/calendar-state-demo.mjs (the demo), and a
// probe that judges while measuring is a probe whose number nobody can re-check (D158's lineage).
//
// Reported, per load:
//   surfaces  every [data-surface] element that carries a date or a notice, with its box and its text
//   notice    every role="status" box: status word, title, body lines, and whether it sits above the fold
//   dates     every data-date painted on the page, with the surface that carries it
//   blocks    every [data-answer-block] the empty state paints (MS69): its box, whether it ends above the
//             fold, and its word count - the ring alone is a notice, the blocks are the answer (S156, D550)
//   fold      the viewport height, the bottom of the last calendar object, and the bottom of the last block
//             of the state: two different numbers once a surface answers with content
//   doc       the settled document height
//
// The faces settle before the scan (the same rule line-length-measure.js follows): a notice's WRAP at 390 is
// part of what "does this state read as a designed state" means, and a fallback face measures the wrong box.
(() => {
  const T0 = Date.now();
  const out = { done: false, vw: innerWidth, vh: innerHeight, errors: [], faces: [] };
  const send = () => fetch(window.__MEASURE_ENDPOINT, {
    method: 'POST', mode: 'no-cors', body: JSON.stringify(out),
  }).catch(() => {});

  const wantFaces = ['"PT Serif"', '"Public Sans Variable"'];
  const faceStatus = () => [...document.fonts].map((f) => ({ family: f.family, status: f.status }));
  const settled = (rows) => wantFaces.every((want) => rows.some((r) => String(r.family).replace(/"/g, '') === want.replace(/"/g, '') && r.status === 'loaded'));

  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) };
  };
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  const scan = () => {
    out.surfaces = [...document.querySelectorAll('[data-surface]')].map((el) => ({
      surface: el.getAttribute('data-surface'),
      date: el.getAttribute('data-date'),
      text: clean(el.textContent),
      box: box(el),
    }));
    out.notices = [...document.querySelectorAll('[role="status"]')].map((el) => {
      const b = box(el);
      return {
        status: clean((el.querySelector('.text-label') ?? {}).textContent),
        title: clean((el.querySelector('h2,h3') ?? {}).textContent),
        body: [...el.querySelectorAll('.text-body')].map((p) => clean(p.textContent)),
        box: b,
        aboveFold: b.bottom <= innerHeight,
      };
    });
    out.dates = [...document.querySelectorAll('[data-date]')].map((el) => ({
      date: el.getAttribute('data-date'),
      surface: el.getAttribute('data-surface'),
      box: box(el),
    }));
    out.answerBlocks = [...document.querySelectorAll('[data-answer-block]')].map((el) => {
      const b = box(el);
      return { block: el.getAttribute('data-answer-block'), box: b, aboveFold: b.bottom <= innerHeight, words: clean(el.textContent).split(/\s+/).filter(Boolean).length };
    });
    out.leaves = [...document.querySelectorAll('[data-leaf],[data-event-rail]')].length;
    out.navChip = (() => { const c = document.querySelector('[data-nav-date]'); return c ? { date: c.getAttribute('data-nav-date'), text: clean(c.textContent), box: box(c) } : null; })();
    out.doc = { height: Math.round(document.documentElement.getBoundingClientRect().height) };
    const stateBottoms = [...out.notices, ...(out.answerBlocks ?? [])].map((n) => n.box.bottom);
    out.fold = {
      vh: innerHeight,
      lastCalendarBottom: out.surfaces.length ? Math.max(...out.surfaces.map((s) => s.box.bottom)) : null,
      lastStateBottom: stateBottoms.length ? Math.max(...stateBottoms) : null,
      blocksAboveFold: (out.answerBlocks ?? []).filter((b) => b.aboveFold).length,
    };
  };

  const report = () => { out.done = true; out.elapsedMs = Date.now() - T0; out.faces = faceStatus(); send(); };
  (async () => {
    await Promise.all(wantFaces.map((f) => document.fonts.load(`16px ${f}`).then(() => {}, () => {})));
    for (;;) {
      const rows = faceStatus();
      if (settled(rows) || Date.now() > T0 + 8000) { if (settled(rows)) scan(); else out.errors.push('faces never settled - boxes are fallback metrics'); return report(); }
      await new Promise((r) => setTimeout(r, 60));
    }
  })().catch(() => report());
})();
