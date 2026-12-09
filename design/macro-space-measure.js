// macro-space-measure.js — the measure script `scripts/check-macro-space.mjs` (G2) injects into a BUILT
// page via design/grill/dist-measure.mjs. Round 9 (composition brief 2026-12-09, §2/§7 G2): "per route:
// between-section gap >= 3 x max within-section gap; section gap in {96,128,160}. Today: red on all four
// (ceiling 64)."
//
// WHAT THIS SCRIPT REPORTS:
//   - `between`: the vertical gaps (px) between consecutive VISIBLE SECTIONS of the page — `next.top -
//     prev.bottom`. A section is a `<section>` element with no `<section>` ancestor. The four routes do
//     not agree on where sections live (`/` carries its hero's `<main>` around the masthead and paints
//     its sections after it; `/join` paints five sections inside `main`; `/dates` paints one that holds
//     the whole page), so the denominator is the page's own semantic sections, not one container:
//       - two or more top-level sections: the breaks between them are the page's rhythm;
//       - exactly one top-level section and `main` carries other visible blocks beside it (the masthead
//         on `/chat`): the masthead block and the section are the two breaks' endpoints;
//       - one section and nothing beside it (`/dates`): the route has no section break to read, and
//         says so (`between: []`) rather than inventing a denominator.
//   - `within`: the largest vertical gap between adjacent visible siblings anywhere INSIDE those sections
//     (recursive, one document walk) — the section's own internal rhythm. The verdict divides the two:
//     §2's rule is "between-section gap >= 3 x within-section gap".
//
// Hidden, zero-box and sr-only elements are skipped: a label the grid hides below 800px paints no gap,
// and a gap is a distance between painted boxes, not between DOM nodes.
(() => {
  const out = { done: false, errors: [], between: [], within: 0 };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.height >= 1 && r.width >= 1;
  };
  const measure = () => {
  try {
    const main = document.querySelector('main');
    if (!main) throw new Error('no <main> on the page — the §3 grid is the denominator this rule reads');
    const sections = [...document.querySelectorAll('section')].filter((s) => !s.parentElement.closest('section') && visible(s));
    let blocks = sections;
    if (sections.length === 1) {
      // One section: if `main` paints other visible blocks beside it, the masthead beside that section
      // is the second endpoint of the page's one break (the `/chat` shape).
      const beside = [...main.children].filter((el) => el.tagName !== 'SECTION' && visible(el));
      if (beside.length) {
        const first = beside[0].getBoundingClientRect();
        const last = beside[beside.length - 1].getBoundingClientRect();
        const masthead = { __masthead: true, top: first.top, bottom: last.bottom };
        // Order the two endpoints by document position, not by paint order: the section either follows
        // the masthead (/chat) or precedes it.
        // FOLLOWING set on sections[0].compareDocumentPosition(beside[0]) means the masthead comes
        // AFTER the section in the document; otherwise the masthead leads (/chat's shape).
        blocks = sections[0].compareDocumentPosition(beside[0]) & Node.DOCUMENT_POSITION_FOLLOWING
          ? [sections[0], masthead]
          : [masthead, sections[0]];
      }
    }
    const boxOf = (b) => (b.__masthead ? b : b.getBoundingClientRect());
    for (let i = 1; i < blocks.length; i++) {
      out.between.push(Math.round(boxOf(blocks[i]).top - boxOf(blocks[i - 1]).bottom));
    }
    let maxWithin = 0;
    const walk = (el) => {
      const kids = [...el.children].filter(visible);
      for (let i = 1; i < kids.length; i++) {
        const gap = Math.round(kids[i].getBoundingClientRect().top - kids[i - 1].getBoundingClientRect().bottom);
        if (gap > maxWithin) maxWithin = gap;
      }
      for (const k of kids) walk(k);
    };
    for (const b of blocks) if (!b.__masthead && b.querySelectorAll) walk(b);
    out.within = maxWithin;
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
    send();
  };
  if (document.readyState === 'complete') measure();
  else window.addEventListener('load', measure, { once: true });
})();