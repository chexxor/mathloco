// design/grill/event-anatomy.js — what a printed date object is made of, on both surfaces.
//
// Injected by design/grill/dist-measure.mjs into a BUILT page at a stated viewport. It walks every element
// that draws a date - a schedule row ([data-surface="row"]) or the hero card's box ([data-event-card]
// .rounded-card) - and reports its construction: the keyline classes, the padding, the flex direction and
// gap, the rail (leaf or text line), the copy zone, every paragraph in it with the characters its longest
// wrapped line held, and the row's one way out.
//
// "The hero card looks different from the Dates rows" is a claim about construction, and construction is a
// class list and a box. Ruled 2026-11-07 (D231): a printed date is one object - leaf, copy, plate - drawn by
// one component (EventRow.astro, D227). The hero card is hand-written markup that grew beside it; this probe
// is what makes the drift a number instead of an impression. Characters per line are counted with Range rects
// over words, the same way design/grill/line-length-measure.js and card-size-measure.js do it.
(() => {
  const post = (p) => fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(p) });
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: +r.left.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
  };
  // Words are located in the TEXT NODES, not by `el.firstChild` + an index into `textContent`: a row's
  // date line is `<p><time><span>...</span></time></p>`, so `firstChild` is the <time> element and an offset
  // past its children throws RangeError - one probe run per paragraph shape is cheap to get wrong once and
  // expensive to notice (the probe simply posts nothing). @measured 2026-11-28 by
  // `node design/grill/page-measure.mjs dist/client/dates/index.html design/grill/event-anatomy.js 390 1400`.
  const charsPerLine = (el) => {
    const nodes = [];
    const walk = (n) => {
      if (n.nodeType === 3) nodes.push(n);
      else for (const c of n.childNodes) walk(c);
    };
    walk(el);
    const words = [];
    for (const n of nodes) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(n.data)) !== null) words.push([n, m.index, m[0].length]);
    }
    const lines = {};
    for (const [n, idx, len] of words) {
      const range = document.createRange();
      range.setStart(n, idx);
      range.setEnd(n, idx + len);
      const rs = range.getClientRects();
      if (rs.length !== 1) continue;   // CSS split the word mid-letter
      const top = Math.round(rs[0].top);
      lines[top] = (lines[top] || 0) + len + 1;
    }
    const perLine = Object.values(lines).map((n) => n - 1);
    return { lines: perLine.length, maxChars: perLine.length ? Math.max.apply(null, perLine) : 0, minChars: perLine.length ? Math.min.apply(null, perLine) : 0 };
  };
  const type = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { fontSize: cs.fontSize, lineHeight: cs.lineHeight, color: cs.color, weight: cs.fontWeight };
  };
  const para = (p) => Object.assign({ text: (p.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) }, rect(p), type(p), charsPerLine(p));
  const first = (root, sel) => (root ? root.querySelector(sel) : null);

  const cards = Array.prototype.slice.call(document.querySelectorAll('[data-surface="row"]'));
  const hero = document.querySelector('[data-event-card] .rounded-card');
  if (hero) cards.push(hero);

  const out = cards.map((card) => {
    const cs = getComputedStyle(card);
    const rail = first(card, '[data-event-rail]');
    const copy = first(card, '[data-event-copy]');
    const head = first(copy, '[data-head]');
    const prose = first(copy, '[data-copy-prose]');
    return {
      kind: card === hero ? 'hero-card' : 'row',
      classes: card.className,
      padding: cs.padding,
      gap: cs.columnGap,
      flexDir: cs.flexDirection,
      align: cs.alignItems,
      box: rect(card),
      rail: rail ? { classes: rail.className, box: rect(rail), type: type(rail), text: (rail.textContent || '').replace(/\s+/g, ' ').trim(), neededIfNoWrap: +rail.scrollWidth.toFixed(1) } : null,
      head: rect(head),
      headLine: type(first(head, 'p')),
      heading: head && head.querySelector('h1,h2,h3') ? Object.assign({ text: (head.querySelector('h1,h2,h3').textContent || '').replace(/\s+/g, ' ').trim() }, rect(head.querySelector('h1,h2,h3')), type(head.querySelector('h1,h2,h3'))) : null,
      prose: prose ? Object.assign({ classes: prose.className }, rect(prose), { paras: Array.prototype.slice.call(prose.querySelectorAll('p')).map(para) }) : null,
      copy: rect(copy),
      looseParas: copy ? Array.prototype.slice.call(copy.querySelectorAll('p')).filter((p) => !(prose && prose.contains(p))).map(para) : [],
      link: first(copy, '[data-cta]') ? Object.assign({ text: (first(copy, '[data-cta]').textContent || '').replace(/\s+/g, ' ').trim() }, rect(first(copy, '[data-cta]'))) : null,
      date: card.getAttribute('data-date'),
    };
  });

  post({ vw: innerWidth, vh: innerHeight, page: location.pathname, cards: out, docHeight: document.documentElement.scrollHeight, done: true });
})();
