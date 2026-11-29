// design/grill/card-size-measure.js — measure the hero "Next meeting" card as the browser lays it out.
//
// Injected by design/grill/dist-measure.mjs into a BUILT page at a stated viewport. It reports the card's
// boxes, the two zones inside it, and - for every paragraph in the copy zone - how many lines it wrapped to
// and how many characters its longest line actually held.
//
// Why the line count and the characters per line matter as much as the height (the operator's 2026-11-28
// walk: "the event card is way too big"): a card can sit inside every token in DESIGN.md and still read
// enormous, because its height is made of wrapped lines. The hero card is capped at `max-w-measure` (32em,
// 512px) and its date line is 58 characters of the chrome tier, so when the two zones are laid out side by
// side the prose gets whatever is left of 480px after the rail and the gap - measured 87px @measured
// 2026-11-28, which is 6-10 characters per line. A class scanner cannot see that; a rendered box can.
//
// Characters per line are counted the way design/grill/line-length-measure.js counts them: a Range over each
// WORD, one rect per line box, so the number is what painted rather than an estimate from `chars / (box/0.5em)`.
(() => {
  const send = (p) => fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ ...p, done: true }) });
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: +r.left.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
  };
  const linesOf = (el) => {
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 0;
    return { rects: el.getClientRects().length, byHeight: lh ? Math.round(el.getBoundingClientRect().height / lh) : null, lh };
  };
  // words -> lines, exactly as line-length-measure does it: a word's range rect top names its line.
  // The offsets are taken from the TEXT NODES, not from `el.firstChild` and an index into
  // `el.textContent`: the head line of a date card is `<p><time><span>…</span></time></p>`, so
  // `firstChild` is an element and an offset past its children is a child index, not a character
  // offset — Firefox throws, the probe posts nothing, and the harness reports a timeout
  // (the same defect `design/grill/event-anatomy.js` records @measured 2026-11-28).
  const cpl = (el) => {
    const nodes = [];
    const walk = (n) => { if (n.nodeType === 3) nodes.push(n); else for (const c of n.childNodes) walk(c); };
    walk(el);
    const words = [];
    for (const n of nodes) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(n.data)) !== null) words.push([n, m.index, m[0].length]);
    }
    const lines = new Map();
    let broken = false;
    for (const [n, idx, len] of words) {
      const r = document.createRange();
      r.setStart(n, idx);
      r.setEnd(n, idx + len);
      const rects = r.getClientRects();
      if (rects.length !== 1) { broken = true; continue; }   // CSS split the word mid-letter
      const top = Math.round(rects[0].top);
      lines.set(top, (lines.get(top) || 0) + len + 1);  // +1 for the space; trimmed below
    }
    const perLine = [...lines.values()].map((n) => n - 1);
    return {
      lines: perLine.length,
      maxChars: perLine.length ? Math.max(...perLine) : 0,
      minChars: perLine.length ? Math.min(...perLine) : 0,
      broken,
    };
  };
  const run = () => {
    const outer = document.querySelector('[data-surface="next-meeting"][data-event-card]');
    const card = outer ? outer.querySelector('.rounded-card') : null;
    const rail = card ? card.querySelector('[data-event-rail]') : null;
    const copy = card ? card.querySelector('[data-event-copy]') : null;
    const stack = outer ? outer.querySelector('[data-event-stack]') : null;
    if (!card) { send({ error: 'no hero event card on this page' }); return; }
    // The zones the fold rule measures, addressed by handles the OTHER gates already read: `data-leaf` /
    // `data-event-rail` (check:row-geometry, check:section-scope), `data-head` (check:section-scope R3),
    // `data-venue-name` / `data-venue-address` (check:card-parity, MS49 ask 7). The probe does not invent a
    // class, so the answer zone is the thing the page declares, not the thing this file guesses.
    const leaf = card.querySelector('[data-leaf]');
    const head = card.querySelector('[data-head]');
    const venueName = card.querySelector('[data-venue-name]');
    const venueAddress = card.querySelector('[data-venue-address]');
    const exits = card.querySelector('[data-rsvp-platform]')?.parentElement ?? null;

    const paras = copy ? [...copy.querySelectorAll('p')].map((p) => ({
      text: (p.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90),
      fs: getComputedStyle(p).fontSize,
      ...box(p), ...linesOf(p), ...cpl(p),
    })) : [];
    const railLine = rail ? (rail.textContent || '').replace(/\s+/g, ' ').trim() : '';

    send({
      vw: innerWidth, vh: innerHeight,
      card: { outer: box(outer), box: box(card) },
      rail: { ...box(rail), text: railLine, chars: railLine.length, neededIfNoWrap: +(rail ? rail.scrollWidth : 0).toFixed(1) },
      copy: { ...box(copy), flex: getComputedStyle(copy).flex, shrink: getComputedStyle(copy).flexShrink,
              cardFlexDir: getComputedStyle(card).flexDirection },
      paras,
      stack: box(stack),
      head: box(head),
      leaf: box(leaf),
      venueName: box(venueName),
      venueAddress: box(venueAddress),
      exits: box(exits),
      // The bottom of everything a visitor came to the page for: the visible date (the leaf), the hour and
      // the title (the head), the venue name and the venue address. This is the round-4 brief's acceptance
      // test (D-A: when / where / what is this club called) expressed as one number, so R3 can fail on the
      // answers rather than on the box that contains them.
      answerBottom: [leaf, head, venueName, venueAddress].filter(Boolean).length
        ? +Math.max(...[leaf, head, venueName, venueAddress].filter(Boolean).map((el) => el.getBoundingClientRect().bottom + scrollY)).toFixed(1)
        : null,
      detailBottom: card ? +(exits ? exits.getBoundingClientRect().bottom + scrollY : card.getBoundingClientRect().bottom).toFixed(1) : null,
      gap: parseFloat(getComputedStyle(card).columnGap) || 0,
      pad: getComputedStyle(card).padding,
      // The block a visitor sees: the card plus the stack line under it.
      blockBottom: stack ? +(stack.getBoundingClientRect().bottom + scrollY).toFixed(1)
                        : +(card.getBoundingClientRect().bottom + scrollY).toFixed(1),
      docHeight: document.documentElement.scrollHeight,
    });
  };
  run();
})();
