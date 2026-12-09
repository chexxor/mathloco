// registers-measure.js — the measure script `scripts/check-registers.mjs` (G1) injects into a BUILT
// page via design/grill/dist-measure.mjs. Round 9 (composition brief 2026-12-09, §1/§7 G1): "per route:
// <= 4 distinct --text-* steps in rendered headings+body; H1 >= 1.5x body; H1 text is not a single nav
// label word. Today: 4 reds (every H1 is a label)."
//
// WHAT THIS SCRIPT REPORTS:
//   - `sizes`: the distinct computed font sizes (px, 1 decimal) of every rendered heading (h1-h6) and
//     every rendered body element (p, li) that paints words of its own. The critique counts STEPS, and a
//     step is a rendered size: two elements at 17.6px are one step however they got there.
//   - `body`: the modal (most common) body size — the denominator the H1 rule divides by.
//   - `h1`: the first h1's size and its text (whitespace-collapsed), or null.
//   - `navLabels`: the visible text of every anchor inside the page's <nav> — the map's words, which the
//     verdict compares the H1 against. Read off the page, never typed here (the nav labels are the nav's,
//     and round 9 §1 rules them unchanged, so a re-typed list would be a second source of truth).
//
// The chrome registers (R4: `text-label`, `text-micro`) are NOT counted in `sizes`, and are excluded
// from the body denominator too: §1's role rule puts them in a different register from the headings+body
// the gate counts, and a page whose captions are chrome is not a page with five type steps. Exclusion is
// by CLASS, not by an uppercase/size heuristic — the class list is the register the element declares.
// The nav's wordmark anchor is excluded from `navLabels` as well: §1's own list of nav labels is
// "Dates", "Chat", "Join" — the identity mark is not a map label, and the landing page's h1 is the
// club's name (S040: "the name first").
(() => {
  const out = { done: false, errors: [], sizes: [], body: 0, h1: null, navLabels: [] };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  const measure = () => {
  try {
    const words = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();
    // The chrome steps, read off the page's own :root — a kicker painted by the `.kicker` class and a
    // caption painted by `text-micro` are the same register, and matching the token values catches both
    // however the element got its size (@measured 2026-12-09: the class-based exclusion missed the
    // kicker, which declares no text-* utility).
    const rootSpec = getComputedStyle(document.documentElement);
    const chromeSizes = ['--text-micro', '--text-label'].map((n) => parseFloat(rootSpec.getPropertyValue(n))).filter((v) => v > 0);
    const isChromeSize = (s) => chromeSizes.some((c) => Math.abs(s - c) <= 0.05);
    // The body register's ceiling: `lede`. §1's rule counts "headings+body", and §1 also retains the
    // display steps and subhead for "the date numeral and card titles" — a display-step NUMERAL (a
    // group's count at display-2, a date's day at display-2) is neither a heading element nor body
    // prose, and §6 asks for exactly those, so they do not spend a heading+body step. Headings (h1-h6)
    // always count; p/li count while they sit at or under the lede step.
    const ledeSize = parseFloat(rootSpec.getPropertyValue('--text-lede')) || 0;
    const all = document.querySelectorAll('body *');
    const sizeCount = new Map();
    const bodyCount = new Map();
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const text = words(el);
      if (!text) continue;
      // Count an element when it carries the words itself: no BLOCK children (a wrapper around a heading
      // would double-count the heading's size), inline children (span/a/time/sr-only) do not disqualify —
      // the card's hour sentence is a <p> around a <time> around spans, and dropping it would drop the
      // body register's own evidence.
      const INLINE = new Set(['SPAN', 'A', 'TIME', 'STRONG', 'EM', 'B', 'I', 'CODE', 'SMALL', 'ABBR', 'BR', 'WBR', 'MARK', 'SUB', 'SUP']);
      const paints = [...el.children].every((c) => INLINE.has(c.tagName));
      if (!paints) continue;
      const tag = el.tagName.toLowerCase();
      if (!/^h[1-6]$/.test(tag) && tag !== 'p' && tag !== 'li') continue;
      // A wrapper paints nothing of its own: if a descendant carries exactly these words, the child is
      // the painter and the wrapper is not a step (@measured 2026-12-09: a kinds <li> around its anchor
      // read as a 16px step on /join because the li inherited the page's default size).
      if ([...el.querySelectorAll('*')].some((c) => words(c) === text)) continue;
      // Chrome registers are label/micro; §1 counts the heading and body registers only. A heading
      // wearing a chrome class would be a defect of a different gate's class, and is still counted.
      const size = Math.round(parseFloat(cs.fontSize) * 10) / 10;
      const isHeading = /^h[1-6]$/.test(tag);
      if (isChromeSize(size)) continue;
      if (!isHeading && ledeSize > 0 && size > ledeSize + 0.05) continue;
      sizeCount.set(size, (sizeCount.get(size) || 0) + 1);
      if (tag === 'p') bodyCount.set(size, (bodyCount.get(size) || 0) + 1);
    }
    out.sizes = [...sizeCount.keys()].sort((a, b) => a - b);
    let modal = 0, modalN = -1;
    for (const [s, n] of bodyCount) if (n > modalN) { modal = s; modalN = n; }
    out.body = modal;
    const h1 = document.querySelector('h1');
    if (h1) out.h1 = { size: Math.round(parseFloat(getComputedStyle(h1).fontSize) * 10) / 10, text: words(h1).slice(0, 120) };
    for (const nav of document.querySelectorAll('nav')) {
      for (const a of nav.querySelectorAll('a')) {
        // The wordmark is the identity anchor, not a map label (§1's nav labels are Dates/Chat/Join).
        if (/nav-wordmark/.test(a.getAttribute('class') || '')) continue;
        const t = words(a);
        if (t) out.navLabels.push(t);
      }
    }
    out.navLabels = [...new Set(out.navLabels)];
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
    send();
  };
  if (document.readyState === 'complete') measure();
  else window.addEventListener('load', measure, { once: true });
})();