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
const run = () => {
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
  // Resolve FIRST, then filter. `PARTS.filter((p) => p[1])` is not a null check for a selector: a
  // selector string is truthy whether or not it matches anything, so a handle the shipped page stopped
  // declaring (MS78 deleted the notify line, S194/D589) reached `box(null)` and threw. A probe that
  // throws posts nothing, and the harness reports that as "the page never posted" - the fold ask was
  // unreadable for a week for that reason, and the parked row's numbers were stale underneath it.
  // A missing handle is now reported in `hero.missing` rather than silently dropped: the absence of a
  // line IS the measurement the fold question needs.
  const resolved = PARTS.map(([name, selOrEl]) => [name, typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl]);
  const parts = resolved.filter(([, el]) => el).map(([name, el]) => {
    const b = box(el);
    return { name, ...b, pastFold: b.top >= FOLD };
  });
  const missing = resolved.filter(([, el]) => !el).map(([name]) => name);
  const card = document.querySelector('[data-event-card]');
  const primary = document.querySelector('[data-control="primary"]');
  const hero = {
    cardBottom: card ? Math.round(card.getBoundingClientRect().bottom) : null,
    primary: primary ? { ...box(primary), pastFold: box(primary).top >= FOLD } : null,
    parts,
    missing,
  };

  // `done: true` is the harness's report marker: design/grill/page-measure.mjs counts a POST as the report
  // only when the parsed body carries it (line 97, `if (obj && obj.done)`), and otherwise reports
  // "TIMEOUT: the page never posted" about a probe that posted perfectly.
  send({
    done: true,
    probe: 'fold-answers',
    viewport: { w: window.innerWidth, h: FOLD },
    docHeight: Math.round(document.documentElement.scrollHeight),
    fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`),
    answers,
    inFold: answers.filter((a) => a.fullyAboveFold).map((a) => a.id),
    pastFold: answers.filter((a) => !a.fullyAboveFold).map((a) => a.id),
    hero,
  });
}

// FACES BEFORE NUMBERS (design/README.md rule 1). Until this line the probe posted at script-eval, which
// is before PT Serif has applied: @measured 2026-12-07 the same page measured 4,984px tall at script-eval
// against 4,763px once the faces settled (Linux native, Node 24.22.1, Firefox headless, 320x844) - a
// fold probe whose page height is 221px of fallback metric cannot be compared with `check:card-size`'s
// settled numbers, and the parked rows quoting it would inherit the difference. Same settle as
// design/grill/nav-fit.js:47-49, capped at 8s so a page with no webfonts still reports.
const settle = () => (document.fonts && document.fonts.load
  ? Promise.all([...document.fonts].map((f) => document.fonts.load(`${f.family} ${f.weight}`).then(() => {}, () => {})))
      .then(() => document.fonts.ready).then(() => {}, () => {})
  : Promise.resolve());
Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))]).then(run);
