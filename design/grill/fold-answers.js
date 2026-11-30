// fold-answers.js — where on the built home page does each of the four questions get answered, in
// document coordinates, measured in Firefox at a stated viewport.
//
// Loads under design/grill/dist-measure.mjs (same-origin copy of dist) or page-measure.mjs. The
// harness passes the viewport through `innerHeight`, which is the fold: an element whose top sits
// past it is not on the first screen a visitor gets without scrolling.
//
// The four questions are the round-4 brief's acceptance test (§5 D-A): a stranger on a phone asking
// "when / where / how do I sign up / what is this club called". Each answer is located by a handle the
// page already declares — `data-surface="next-meeting"`, `data-control="primary"`, the h1 — not by a
// class this probe invents, so the probe measures the shipped page rather than a page this file draws.
(() => {
  const send = (obj) => {
    const ep = window.__MEASURE_ENDPOINT;
    if (!ep) { console.log(obj); return; }
    fetch(ep, { method: 'POST', body: JSON.stringify(obj), mode: ep.startsWith('/') ? 'same-origin' : 'no-cors' });
  };

  const FOLD = window.innerHeight;
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
  };

  const ASKS = [
    { id: 'what', ask: 'what is this club called', sel: 'h1' },
    { id: 'when', ask: 'when is the next meeting', sel: '[data-surface="next-meeting"] p' },
    { id: 'where', ask: 'where is it', sel: '[data-surface="next-meeting"] p:last-of-type' },
    { id: 'signup', ask: 'how do I sign up', sel: '[data-control="primary"]' },
    { id: 'dates', ask: 'how do I see the other dates', sel: 'a[data-control="secondary"]' },
    { id: 'navjoin', ask: 'is the join destination in the nav', sel: 'nav a[aria-label="Join"]' },
  ];

  const answers = ASKS.map((q) => {
    const el = document.querySelector(q.sel);
    if (!el) return { id: q.id, ask: q.ask, found: false };
    const b = box(el);
    return {
      ...q,
      found: true,
      ...b,
      topAboveFold: b.top < FOLD,
      fullyAboveFold: b.bottom <= FOLD,
      words: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    };
  });

  // The hero's block, piece by piece (Operator ToDo 44, 2026-11-30): "the Join control is below the fold"
  // is only actionable if a fix can be priced, so the probe reports what sits BETWEEN the last answer and the
  // primary control - the notify line, the map exit, each platform exit, the stack anchor - and the measured
  // gap between the block and the control. Every handle here is one the page already declares (D173); none
  // is a class this probe invents.
  const PARTS = [
    ['notify line', '[data-notify-line]'],
    ['map exit', '[data-venue-geo]'],
    ...[...document.querySelectorAll('[data-event-card] [data-rsvp-platform]')].map((el, i) => [`platform exit ${i + 1}`, el]),
    ['stack anchor', '[data-event-stack]'],
  ];
  const parts = PARTS.filter((p) => p[1]).map(([name, selOrEl]) => {
    const el = typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl;
    const b = box(el);
    return { name, ...b, pastFold: b.top >= FOLD };
  });
  const card = document.querySelector('[data-event-card]');
  const primary = document.querySelector('[data-control="primary"]');
  const hero = {
    cardBottom: card ? Math.round(card.getBoundingClientRect().bottom) : null,
    primary: primary ? { ...box(primary), pastFold: box(primary).top >= FOLD } : null,
    parts,
  };

  // `done: true` is the harness's report marker: design/grill/page-measure.mjs counts a POST as the report
  // only when the parsed body carries it (line 97, `if (obj && obj.done)`), and otherwise reports
  // "TIMEOUT: the page never posted" about a probe that posted perfectly.
  send({
    done: true,
    probe: 'fold-answers',
    viewport: { w: window.innerWidth, h: FOLD },
    docHeight: Math.round(document.documentElement.scrollHeight),
    answers,
    inFold: answers.filter((a) => a.fullyAboveFold).map((a) => a.id),
    pastFold: answers.filter((a) => !a.fullyAboveFold).map((a) => a.id),
    hero,
  });
})();
