// design/grill/card-size-measure.js — measure EVERY event card a page paints, as the browser lays it out.
//
// Injected by design/grill/dist-measure.mjs into a BUILT page at a stated viewport. It reports, for each
// `[data-event-card]` on the page: the card's boxes, the two zones inside it, and - for every paragraph in
// the copy zone - how many lines it wrapped to and how many characters its longest line actually held. The
// page-level `block` is the hero card plus the stack under it, which is the thing the fold rules measure.
//
// MS56 (S134, D518) widened the probe from the hero alone to every `[data-event-card]`. The reason is a
// coverage hole, not a curiosity: @measured 2026-11-30 `/` paints one such element and `/dates` paints zero,
// because a row's handle was `data-surface="row"` while the card div itself carried none - so three of the
// six date boxes a visitor actually sees were never measured by a rect, and `check:card-size`'s rules (the
// copy column may not be a column of single words; a wide card may not be taller than it is wide) applied to
// one card on the site while the other three could grow into a column with every gate green (**D507**'s
// open half). The probe reports what it finds rather than what one page used to have, so a card that stops
// declaring its copy zone shows up as `copy: null` and the gate names it.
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
    // `bottom` is in the same document coordinates as `y` (top + scrollY), so a verdict can subtract one
    // box's bottom from another's without reaching for the DOM again. Before MS56 the gate's R3 detail
    // quoted `r.exits?.bottom ?? card.bottom`, which was undefined on a box that only carried x/y/w/h -
    // the detail text printed "NaNpx" @measured 2026-11-30.
    return { x: +r.left.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) };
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
  // MS56 found this by measuring a page it had never measured: @measured 2026-11-30 the first run over
  // `/dates` rows reported the head paragraph of every row wrapping to 2 lines at 19 characters, because the
  // `sr-only` wide date inside `<time>` contributes word rects even though Tailwind's sr-only clips it to a
  // 1px box (`clip-path:inset(50%)`, @measured 2026-11-30 by grepping dist/client/_astro/*.css). A line-count
  // rule that counts text no visitor can see fails on prose that is fine and passes prose that is not, so the
  // walk skips text whose nearest element is not painted.
  const painted = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (cs.clipPath && cs.clipPath !== 'none') return false;
    return true;
  };
  const cpl = (el) => {
    const nodes = [];
    const walk = (n) => {
      if (n.nodeType === 3) { if (painted(n.parentElement)) nodes.push(n); return; }
      if (!painted(n)) return;
      for (const c of n.childNodes) walk(c);
    };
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
  // One `[data-event-card]` measured as the browser laid it out. The handles are the ones the OTHER gates
  // already treat as the contract (D173): `data-leaf` / `data-event-rail` (check:row-geometry,
  // check:section-scope), `data-head` (check:section-scope R3), `data-venue-name` / `data-venue-address`
  // (check:card-parity, MS49 ask 7). The probe does not invent a class, so an answer zone is the thing the
  // page declares, not the thing this file guesses - and a card that stops declaring one reports null, which
  // is a finding rather than a silent zero.
  const oneCard = (outer, i) => {
    const card = outer.querySelector('.rounded-card');
    const rail = card ? card.querySelector('[data-event-rail]') : null;
    const copy = card ? card.querySelector('[data-event-copy]') : null;
    const leaf = card ? card.querySelector('[data-leaf]') : null;
    const head = card ? card.querySelector('[data-head]') : null;
    const venueName = card ? card.querySelector('[data-venue-name]') : null;
    const venueAddress = card ? card.querySelector('[data-venue-address]') : null;
    const exits = card ? (card.querySelector('[data-rsvp-platform]')?.parentElement ?? null) : null;
    const paras = copy ? [...copy.querySelectorAll('p')].map((p) => ({
      text: (p.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90),
      fs: getComputedStyle(p).fontSize,
      ...box(p), ...linesOf(p), ...cpl(p),
    })) : [];
    const railLine = rail ? (rail.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return {
      i,
      surface: outer.getAttribute('data-surface') ?? 'card',
      date: outer.getAttribute('data-date') ?? null,
      outer: box(outer),
      box: box(card),
      rail: { ...box(rail), text: railLine, chars: railLine.length, neededIfNoWrap: +(rail ? rail.scrollWidth : 0).toFixed(1) },
      copy: copy ? { ...box(copy), flex: getComputedStyle(copy).flex, shrink: getComputedStyle(copy).flexShrink,
                     cardFlexDir: getComputedStyle(card).flexDirection } : null,
      paras,
      leaf: box(leaf), head: box(head), venueName: box(venueName), venueAddress: box(venueAddress), exits: box(exits),
      gap: card ? (parseFloat(getComputedStyle(card).columnGap) || 0) : 0,
      pad: card ? getComputedStyle(card).padding : null,
    };
  };

  const run = () => {
    const all = [...document.querySelectorAll('[data-event-card]')];
    if (!all.length) { send({ error: 'no [data-event-card] on this page' }); return; }
    const cards = all.map(oneCard);
    // The fold block is the hero card plus the stack line under it. A `/dates` row is a card, but it is not
    // the page's first answer block: R3 and R4 are about what a visitor sees before scrolling, and the third
    // row of a list is legitimately below the fold, so the fold rules stay on the hero and every card still
    // gets R1 and R2.
    // MS66 (S149, D542): R5 bounds the page's ONE primary control against the fold. The handle is the one
    // `check:cta-context` and `check:cta-duplicates` already treat as the contract, so the probe invents
    // nothing (D173); a page that stops declaring it reports null and the gate names it.
    const primaryEl = document.querySelector('[data-control="primary"]');
    const primary = box(primaryEl);
    if (primary && primaryEl) {
      primary.text = (primaryEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      // box() names the top coordinate `y`; R5 reads it as `top` because the fold-answers probe and every pin
      // in check-card-size.mjs use that name, and a rule that reads a property the probe never sets is a rule
      // that silently never fires (D265) @measured 2026-12-02 by `node scripts/check-card-size.mjs --selftest`
      // - the first run of R5's planting reported `primary-control-missing` on a page that declares the control.
      primary.top = primary.y;
    }
    const heroOuter = document.querySelector('[data-surface="next-meeting"][data-event-card]')
      ?? (cards.length === 1 ? all[0] : null);
    const hero = heroOuter ? oneCard(heroOuter, 0) : null;
    const stack = heroOuter ? heroOuter.querySelector('[data-event-stack]') : null;
    // The bottom of everything a visitor came to the page for: the visible date (the leaf), the hour and
    // the title (the head), the venue name and the venue address - the round-4 brief's acceptance test
    // (D-A: when / where / what is this club called) reduced to one number, so R3 can fail on the answers
    // rather than on the box that contains them. They are already measured boxes here, so the max is taken
    // over `bottom`, not over live elements.
    const answerBoxes = hero ? [hero.leaf, hero.head, hero.venueName, hero.venueAddress].filter(Boolean) : [];
    const answerBottom = answerBoxes.length ? Math.max(...answerBoxes.map((b) => b.bottom)) : null;
    const realCard = heroOuter ? heroOuter.querySelector('.rounded-card') : null;
    // The block a visitor sees: the card plus the stack line under it.
    const block = hero ? {
      stack: box(stack),
      answerBottom,
      detailBottom: realCard ? +(hero.exits ? hero.exits.bottom : realCard.getBoundingClientRect().bottom + scrollY).toFixed(1) : null,
      blockBottom: stack ? +(stack.getBoundingClientRect().bottom + scrollY).toFixed(1)
                        : (realCard ? +(realCard.getBoundingClientRect().bottom + scrollY).toFixed(1) : null),
      card: hero.box,
      leaf: hero.leaf, head: hero.head, venueAddress: hero.venueAddress, exits: hero.exits,
      primary,
    } : null;

    send({
      vw: innerWidth, vh: innerHeight,
      cards,
      // Page-level block the fold rules measure (MS51, MS52: the card plus the stack under it).
      block,
      // Legacy single-card fields, mirrored from the hero so a reader of an old report, and every pin in
      // scripts/check-card-size.mjs written before MS56, still find the same names.
      card: hero ? { outer: hero.outer, box: hero.box } : null,
      rail: hero?.rail ?? null,
      copy: hero?.copy ?? null,
      paras: hero?.paras ?? [],
      stack: box(stack),
      head: hero?.head ?? null,
      leaf: hero?.leaf ?? null,
      venueName: hero?.venueName ?? null,
      venueAddress: hero?.venueAddress ?? null,
      exits: hero?.exits ?? null,
      gap: hero?.gap ?? 0,
      pad: hero?.pad ?? null,
      answerBottom,
      detailBottom: hero ? (hero.exits ? hero.exits.bottom : hero.box.bottom) : null,
      blockBottom: block ? block.blockBottom : null,
      primaryControl: primary,
      docHeight: document.documentElement.scrollHeight,
    });
  };
  run();
})();
