// composition-measure.js — the VERTICAL COMPOSITION of one built page, in document coordinates.
//
//   node design/grill/dist-measure.mjs <distCopy> / design/grill/composition-measure.js 1440 900 [shot.png]
//
// What question this answers that no shipped probe answers: a reviewer looking at `/` wants to know the
// page's ORDER — which block sits where, how tall each one is, which of them a visitor sees before
// scrolling, and where the page's own handles (its one date, its primary control, its freshness line)
// fall inside that order. `design/grill/fold-answers.js` locates the four stranger's answers;
// `design/grill/round25-measure.js` prices sections for a grill round; `design/grill/render-measure.js`
// reports type and contrast per element. None of them reports the block stack of the page as a whole,
// which is what a composition read needs, and none pairs the stack with a photograph of the same load.
//
// Every handle here is one the shipped page already declares — `data-surface`, `data-control`, `data-cta`,
// `data-date`, `data-generated-on` (D173) — because a probe that locates a block by a class it invented is
// measuring its own drawing. A block with no accessible name is reported as "(unlabelled)" rather than
// skipped, since an unnamed block is itself a composition finding.
const run = () => {
  const T0 = Date.now();
  const out = { done: false, probe: 'composition', errors: [], faces: [] };
  const send = () => {
    const ep = window.__MEASURE_ENDPOINT;
    out.done = true;
    out.elapsedMs = Date.now() - T0;
    out.faces = [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`);
    if (!ep) { console.log(JSON.stringify(out)); return; }
    fetch(ep, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };

  // The fold is the viewport the harness was asked for, not whatever window firefox happened to open. When the
  // probe is loaded twice (once at the fold, once at the page's full height so the shot is the whole document)
  // the runner pins `window.__FOLD` with a `--prelude`, so both loads classify against the SAME screen and the
  // two reports are comparable. Without a prelude, `innerHeight` is the honest fallback.
  const FOLD = Number(window.__FOLD) || innerHeight;
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const words = (el, n = 140) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, n) : null);
  const ground = (el) => (String(el.className || '').match(/\bbg-[a-z0-9-]+/g) || []).join(' ') || null;
  const name = (el) => {
    const by = el.getAttribute && el.getAttribute('aria-labelledby');
    if (by) {
      const t = document.getElementById(by);
      if (t) return (t.textContent || '').replace(/\s+/g, ' ').trim();
    }
    if (el.getAttribute && el.getAttribute('aria-label')) return el.getAttribute('aria-label');
    const h = el.querySelector && el.querySelector('h1, h2, h3');
    if (h) return words(h, 60);
    return '(unlabelled)';
  };
  const where = (top, h) => (top >= FOLD ? 'below-fold' : top + h <= FOLD ? 'above-fold' : 'straddles-fold');

  // --- the block stack, in document order: the landmarks the page actually has.
  // NOT "the direct children of <main>", which is what this file first assumed: on the shipped home page the
  // three <section>s and the <footer> are SIBLINGS of <main> under <body>, and <main> holds one grid wrapper,
  // so a main-first walk reported 3 blocks for a page that has 6 and put the whole middle of the page out of
  // the read (@caught 2026-12-08, first run of this probe). The rule that survives that: walk <body>'s own
  // children, keep the landmarks, and expand <main> one level so the hero column reads as a block rather than
  // as an anonymous wrapper. A section nested deeper than that still shows up as its parent's box.
  const docHeight = Math.round(document.documentElement.scrollHeight);
  // The DOCUMENT's height, not the scroll area's. `scrollHeight` is max(viewport, content), so a load whose
  // window is already as tall as the page reports its own window back and a convergence loop never converges
  // (@caught 2026-12-08: the tall load at `/ @390` reported scrollHeight 4,333 against a document that ends at
  // 4,298). The bottom of the last thing in <body> is the height a screenshot needs.
  // The bottom of the last thing in <body> that actually paints. Only children with a box count: Astro leaves
  // `<script>` siblings in the body, and a zero-height element parked below the content would otherwise set the
  // shot height 36px past the footer (@caught 2026-12-08 at `/ @390`: max-over-all-children said 4,334, the
  // footer's own bottom is 4,298).
  const painting = [...document.body.children].filter((el) => el.getBoundingClientRect().height > 0);
  const tallest = painting.reduce((best, el) => Math.max(best, el.getBoundingClientRect().bottom), 0);
  const contentHeight = Math.ceil(tallest);
  const contentBottomFrom = painting.length
    ? painting.reduce((a, b) => (a.getBoundingClientRect().bottom >= b.getBoundingClientRect().bottom ? a : b)).tagName.toLowerCase()
    : null;
  const stack = [];
  const push = (kind, el) => {
    const b = box(el);
    if (!b || b.h === 0) return;
    stack.push({
      i: stack.length, kind, tag: el.tagName.toLowerCase(), label: name(el), ground: ground(el),
      ...b, fold: where(b.top, b.h), shareOfPage: Number((b.h / Math.max(1, docHeight)).toFixed(3)),
    });
  };
  const LANDMARK = new Set(['HEADER', 'MAIN', 'SECTION', 'FOOTER', 'ASIDE', 'NAV']);
  const rendered = (el) => LANDMARK.has(el.tagName) || (el.tagName === 'DIV' && box(el)?.h > 0);
  for (const el of document.body.children) {
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'LINK') continue;
    if (el.tagName === 'MAIN') {
      // <main> is expanded so the read shows the columns a visitor sees; the wrapper itself is reported only
      // when main has exactly one child, which is the shipped home page's shape at every width.
      [...el.children].forEach((c) => push('main', c));
      continue;
    }
    if (rendered(el)) push(el.tagName.toLowerCase(), el);
  }
  out.docHeight = docHeight;
  out.contentHeight = contentHeight;
  out.contentBottomFrom = contentBottomFrom;
  out.fold = FOLD;
  out.stack = stack;
  out.firstBlockBelowFold = (stack.find((s) => s.fold === 'below-fold') || null)?.label ?? null;

  // --- the page's own answers, located by its own handles (D173), with the fold stated beside each.
  const ASKS = [
    ['name', 'the club\'s name', 'h1'],
    ['lede', 'what the club is', 'main p'],
    ['date', 'the next date the page paints', '[data-surface="next-meeting"]'],
    ['primary', 'the primary control', '[data-control="primary"]'],
    ['dates', 'the dates destination', 'a[data-control="secondary"]'],
    ['band', 'the closing block\'s freshness line', '[data-generated-on]'],
  ];
  out.answers = ASKS.map(([id, ask, sel]) => {
    const el = document.querySelector(sel);
    if (!el) return { id, ask, sel, found: false };
    const b = box(el);
    return { id, ask, sel, found: true, ...b, fold: where(b.top, b.h), words: words(el, 90) };
  });

  // --- every exit the page offers, with the height of the tap target the layout actually produced.
  out.controls = [...document.querySelectorAll('[data-control], [data-cta]')].map((el) => {
    const b = box(el);
    return {
      cta: el.getAttribute('data-cta') || null,
      control: el.getAttribute('data-control') || null,
      tag: el.tagName.toLowerCase(),
      href: el.getAttribute('href') || null,
      ...b,
      fold: where(b.top, b.h),
      words: words(el, 60),
    };
  });

  // --- the dates the page paints, and the freshness sentence that claims them (MS81 / S212 / D607).
  // The census here is the composition half of what `check:freshness` R9/R10 assert in text: a page that
  // prints no date must not print the clause, and one that prints dates must print it.
  const handles = [...document.querySelectorAll('[data-date], [data-nav-date], [data-row-label], [data-rsvp-date], [data-generated-on]')]
    .map((el) => ({
      attr: [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-')).join(' '),
      date: el.getAttribute('data-date') || el.getAttribute('data-nav-date') || el.getAttribute('data-rsvp-date')
        || el.getAttribute('data-generated-on') || null,
      label: el.getAttribute('data-row-label') || null,
      ...box(el),
    }));
  out.handles = handles;
  const band = document.querySelector('[data-generated-on]');
  const bandP = band ? band.closest('p') || band.parentElement : null;
  out.band = {
    painted: !!band,
    value: band ? band.getAttribute('data-generated-on') : null,
    sentence: words(bandP, 240),
    box: box(bandP),
    datesPaintedOnPage: handles.filter((h) => h.date && h.attr !== 'data-generated-on').length,
  };

  // --- the plates: what actually decoded, and the box it occupies. A `naturalWidth` of 0 means the file never
  // loaded, so the box is the one the width/height attributes reserved and the picture is alt text. On file://
  // that is the default state for a built page (the `/_image?href=` endpoint has no handler), which is why the
  // runner re-points the copies at the source asset and why this field exists: a composition photograph with an
  // empty plate is only honest if the report says so.
  out.plates = [...document.images].map((im) => ({
    src: (im.currentSrc || im.src || '').split('/').pop().split('?')[0].slice(0, 40),
    loading: im.loading || 'eager',
    complete: im.complete,
    natural: im.naturalWidth ? `${im.naturalWidth}x${im.naturalHeight}` : null,
    alt: (im.alt || '').slice(0, 60),
    ...box(im),
  }));
  const undecoded = out.plates.filter((p) => !p.natural);
  if (undecoded.length) out.errors.push(`${undecoded.length} plate(s) painted no pixels (naturalWidth 0): ${undecoded.map((p) => p.src).join(', ')}`);

  send();
};

// FACES AND PLATES BEFORE NUMBERS (design/README.md rule 1): the same page measures 4,984px at script-eval
// against 4,763px once PT Serif and Public Sans have applied (@measured 2026-12-07 by
// design/grill/fold-answers.js, Linux native, Firefox headless, 320x844). A stack whose heights are fallback
// metrics is a worse instrument than one that fails, so this settles first - the faces AND every image's
// load/error event - capped at 8s so a page with neither still reports.
const imagesSettled = () => Promise.all([...document.images].map((im) => (im.complete
  ? Promise.resolve()
  : new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); }))));
const settle = () => (document.fonts && document.fonts.load
  ? Promise.all([...document.fonts].map((f) => document.fonts.load(`${f.family} ${f.weight}`).then(() => {}, () => {})))
      .then(() => document.fonts.ready).then(imagesSettled, imagesSettled)
  : imagesSettled());
Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))]).then(run);
