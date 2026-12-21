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
//       - exactly one top-level section and `main` carries other visible blocks beside it: blocks
//         BEFORE the section collapse into ONE masthead endpoint (the kicker..CTA assembly on `/chat` —
//         its internal gaps are not section breaks), blocks AFTER it each stand alone as an endpoint
//         (the round-14 widget fix gave the island wrapper a box, so the terminal island is a block
//         like any other);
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
      // One section: the visible blocks `main` paints beside it are the page's other endpoints.
      // Round-14 closeout (2026-12-11): this shape was written when `/chat`'s island was a boxless
      // `display:contents` wrapper, so "beside" meant the masthead alone and its first/last spanned
      // kicker..CTA. The widget fix (745a6b0) gave the island wrapper a real box, so the trailing
      // island joined "beside" as its LAST element and the masthead's bottom stretched to the page
      // bottom — the one break then read section.top - island.bottom, a negative number (-888px on
      // the first browser-set run of the fixed tree). Endpoints are now read per side: blocks before
      // the section collapse into ONE masthead endpoint, blocks after it each stand alone, and only
      // real sections contribute to `within` (the trailing island's own rhythm is not the page's).
      const sec = sections[0];
      const beside = [...main.children].filter((el) => el.tagName !== 'SECTION' && visible(el));
      const follows = (el) => (sec.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      const before = beside.filter((el) => !follows(el));
      const trailing = beside.filter(follows);
      if (before.length || trailing.length) {
        blocks = [];
        if (getComputedStyle(main).display === 'grid') {
          // Operator 2026-12-21: /chat's main is a two-column grid. A
          // stacked-page masthead endpoint (section.top - intro.bottom)
          // reads negative by construction when the section sits BESIDE
          // the intro, and wrong when it stacks BELOW it in the same
          // column: the row's height is set by the tallest sibling, so a
          // kid's break against its DOM predecessor reads the row's
          // excess height, not the break. Breaks run row to row instead.
          const kids = [...main.children].filter(visible);
          // A row's start is a kid's top minus its own margin-top: kids sharing
          // a row share that start even when the taller sibling sets the track
          // height, so a kid's break against its DOM predecessor reads the
          // row's excess height, not the break. Breaks run row to row:
          // next row's start minus the previous row's lowest painted bottom.
          const rowOf = (kid) => {
            const cs = getComputedStyle(kid);
            return kid.getBoundingClientRect().top - parseFloat(cs.marginTop || 0);
          };
          const rows = new Map();
          for (const kid of kids) {
            const start = Math.round(rowOf(kid));
            if (!rows.has(start)) rows.set(start, []);
            rows.get(start).push(kid);
          }
          const starts = [...rows.keys()].sort((a, b) => a - b);
          for (let i = 1; i < starts.length; i++) {
            // A grid item's margin-top offsets it inside its own track, so
            // the painted break is the next row's highest painted top
            // against the previous row's lowest painted bottom - not the
            // track starts, which meet at the track boundary.
            const prevBottom = Math.max(...rows.get(starts[i - 1]).map((k) => k.getBoundingClientRect().bottom));
            const nextTop = Math.min(...rows.get(starts[i]).map((k) => k.getBoundingClientRect().top));
            out.between.push(Math.round(nextTop - prevBottom));
          }
          blocks = [sec]; // `within` still walks the one section only.
          blocks.__gridHandled = true;
        } else if (before.length) {
          const first = before[0].getBoundingClientRect();
          const last = before[before.length - 1].getBoundingClientRect();
          blocks.push({ __masthead: true, top: first.top, bottom: last.bottom });
          blocks.push(sec);
          blocks.push(...trailing);
        } else {
          blocks.push(sec);
          blocks.push(...trailing);
        }
      }
    }
    if (!blocks.__gridHandled) {
      const boxOf = (b) => (b.__masthead ? b : b.getBoundingClientRect());
      for (let i = 1; i < blocks.length; i++) {
        out.between.push(Math.round(boxOf(blocks[i]).top - boxOf(blocks[i - 1]).bottom));
      }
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
    for (const b of blocks) if (b.tagName === 'SECTION' && b.querySelectorAll) walk(b);
    out.within = maxWithin;
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
    send();
  };
  if (document.readyState === 'complete') measure();
  else window.addEventListener('load', measure, { once: true });
})();