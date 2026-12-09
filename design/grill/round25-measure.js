// round25-measure.js — the measure script `design/round25.mjs` injects into a BUILT home page to answer the
// five MS44 questions in boxes rather than adjectives.
//
//   node design/grill/dist-measure.mjs <distCopy> / design/grill/round25-measure.js 1240 900 [shot.png]
//
// One measurement per harness (D158's lineage): `render-measure.js` reports type and contrast for every route,
// `nav-fit.js` predicts the nav row, and `date-fresh-measure.js` reports the hero's date block. None of them
// answers what this round asks — whether a section's LAST element is its control, which section a paragraph
// belongs to, and how much a control weighs in the page's own control vocabulary. So this file reports exactly
// those, and nothing else.
//
// The faces settle before the scan, exactly as the other probes do: a probe that measures fallback metrics is
// worse than one that fails, and the card's height at 320 IS the question.
//
// Ownership is answered with `closest('section')` and the section's OWN accessible name, because the rule this
// round prices (S119 / R4) is about which section a paragraph is in — a paragraph moved by a variant must show
// up under its new section, and a variant that failed to move it must show the old one. The name is read from
// aria-labelledby's target when there is one, so the report prints "What we take up" and not an id.

(() => {
  const T0 = Date.now();
  const out = /** @type {any} */ ({ done: false, vw: innerWidth, vh: innerHeight, errors: [], faces: [] });
  const send = () => fetch(window.__MEASURE_ENDPOINT, {
    method: 'POST', mode: 'no-cors', body: JSON.stringify(out),
  }).catch(() => {});

  const faceStatus = () => [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, style: f.style, status: f.status }));
  const wantFaces = ['"PT Serif"', '"Public Sans Variable"'];
  // STRicter than round 19's settle, and that strictness is the whole reason this record reproduces: four loads
  // of identical bytes at 390 gave topics-section heights of 1087, 1147, 1147, 1087 (@measured 2026-11-27 by
  // `node design/grill/dist-measure.mjs .design/tmp-round25/shipped-sections / design/grill/round25-measure.js
  // 390 900`, Linux native, Firefox 159) and the runs that differed reported a Public Sans face still "loading".
  // `some(... loaded)` is satisfied by ONE weight while another weight — the one the list items actually use —
  // is still fetching, so the wrap, the section height and every y in the record move by ~60px. A settle that
  // prices the wrong wrap is worse than a settle that fails.
  const settled = (rows) => rows.every((r) => !wantFaces.some((want) => String(r.family).replace(/"/g, '') === want.replace(/"/g, '')) || r.status === 'loaded');

  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
      display: cs.display, visibility: cs.visibility,
    };
  };
  const text = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : null);
  // Which part of the page owns a node. Two instruments, because the home page's hero is NOT a <section> and a
  // closest('section') walk answers "none" for a paragraph that is plainly under the club's name:
  //   region  — the nearest landmark element, if one exists (section / footer / header);
  //   under   — the nearest HEADING ABOVE the node in document order, which is the answer a reader gets from
  //             the page and the answer the R4 rule ("one subject per section") is about.
  const headings = () => [...document.querySelectorAll('h1, h2, h3')];
  const owner = (el) => {
    if (!el) return null;
    const sec = el.closest('section') || el.closest('footer') || el.closest('header');
    let region = { kind: 'none', label: null };
    if (sec) {
      if (sec.tagName === 'FOOTER') region = { kind: 'footer', label: 'the closing block' };
      else {
        const labelled = sec.getAttribute('aria-labelledby');
        const name = labelled ? (document.getElementById(labelled)?.textContent || '').trim() : null;
        region = {
          kind: 'section',
          label: name || sec.getAttribute('aria-label') || '(unlabelled section)',
          classes: (sec.className || '').split(/\s+/).filter((c) => /^bg-/.test(c)).join(' '),
        };
      }
    }
    const y = el.getBoundingClientRect().y;
    const above = headings().filter((h) => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const under = above.length ? above[above.length - 1] : null;
    return {
      region,
      under: under ? { heading: under.tagName, text: (under.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), y: Math.round(under.getBoundingClientRect().y) } : null,
      y: Math.round(y),
    };
  };

  const scan = () => {
    // --- A: the meeting block, and its two zones if the variant drew them.
    const meeting = document.querySelector('[data-surface="next-meeting"]');
    out.meeting = box(meeting);
    out.rail = box(meeting?.querySelector('[data-event-rail]'));
    out.copy = box(meeting?.querySelector('[data-event-copy]'));
    // The zones' ORDER is the rule, so it is reported as a fact about the markup, not inferred from x.
    out.zoneOrder = meeting ? [...meeting.querySelectorAll('[data-event-rail], [data-event-copy]')].map((el) => el.getAttribute('data-event-rail') !== null ? 'rail' : 'copy') : null;
    out.railLeftOfCopy = out.rail && out.copy ? out.rail.x < out.copy.x : null;

    // --- B: the stack affordance, whichever kind the row painted.
    const stack = document.querySelector('[data-event-stack]');
    out.stack = box(stack);
    out.stackText = text(stack);
    out.stackKind = stack ? stack.getAttribute('data-stack-kind') : null;

    // --- C: the topics control, and what its section's LAST element is.
    const sec = document.querySelector('section[aria-labelledby="what-we-take-up"]');
    out.topicsSection = box(sec);
    const ctl = document.querySelector('a[data-cta="chat-page"]');
    out.ctl = box(ctl);
    if (ctl) {
      const cs = getComputedStyle(ctl);
      out.ctlStyle = {
        fontSize: cs.fontSize, fontWeight: cs.fontWeight, padding: cs.padding,
        borderRadius: cs.borderRadius, background: cs.backgroundColor, boxShadow: cs.boxShadow,
        display: cs.display, textDecoration: cs.textDecorationLine,
      };
      // The tap target's real height: DESIGN.md's floor is a box, not a font size.
      out.ctlTarget = Math.round(ctl.getBoundingClientRect().height);
    }
    // The last VISIBLE element inside the section's measure column — that is what "last in its section" means
    // to a reader who stops scrolling, and it is what the gate will assert.
    if (sec) {
      // The section's flow items in reading order: whatever carries words. The section's FIRST max-w-measure div
      // is the heading column, so an instrument that reads that div's children reports the lede as the section's
      // last element — which is how the first version of this probe mis-stated the shipped page (@measured
      // 2026-11-27). Words in document order is what "last in its section" means to a reader.
      const kids = [...sec.querySelectorAll('h1, h2, h3, p, ul, ol, blockquote')].filter((k) => {
        const r = k.getBoundingClientRect();
        return r.height > 0 && (k.textContent || '').trim().length > 0;
      });
      const last = kids[kids.length - 1] ?? null;
      out.topicsLast = { tag: last?.tagName ?? null, text: text(last), hasControl: !!(last && last.querySelector?.('a[data-cta="chat-page"]') || last?.matches?.('a[data-cta="chat-page"]')) };
      out.topicsKidCount = kids.length;
      out.ctlIsLast = !!(ctl && last && (last === ctl || last.contains(ctl)));
      out.ctlPosition = ctl ? kids.findIndex((k) => k.contains(ctl) || k === ctl) : null;
    }

    // --- D: who owns the no-syllabus paragraph.
    const syl = [...document.querySelectorAll('p')].find((p) => /There is no syllabus/.test(p.textContent || ''));
    out.syl = box(syl);
    out.sylOwner = owner(syl);
    out.sylInHero = syl ? !!syl.closest('[data-slot="PS-0"], header') || !!syl.closest('section')?.matches('[data-astro-cid-j7bcmehv]') : null;

    // --- E: who owns the two club-fact lines.
    // The band's host sentence was reworded in MS76 (F11, S187, D582): "Ask for the host; they're usually
    // the one with the laptop open" became "Ask anyone at the table - the host is usually the one with the
    // laptop open". round25/report.json keeps the wording it measured on 2026-11-26; this needle follows the
    // sentence that ships, so re-running the round measures the page rather than a ghost of it.
    const factLines = ['Ask anyone at the table', 'first year was 2019'].map((needle) => {
      const p = [...document.querySelectorAll('p, span, li')].find((el) => new RegExp(needle).test(el.textContent || ''));
      return { needle, box: box(p), owner: owner(p) };
    });
    out.facts = factLines;

    // --- the page itself, for the fold claim
    out.doc = { height: Math.round(document.documentElement.getBoundingClientRect().height) };
    out.fold = { vh: innerHeight };
    out.sections = [...document.querySelectorAll('main > section, main section')].map((s, i) => ({
      i,
      label: (s.getAttribute('aria-labelledby') && document.getElementById(s.getAttribute('aria-labelledby'))?.textContent?.trim()) || s.getAttribute('aria-label') || '(unlabelled)',
      h: Math.round(s.getBoundingClientRect().height),
    }));
  };

  const report = () => {
    out.done = true;
    out.elapsedMs = Date.now() - T0;
    out.faces = faceStatus();
    send();
  };

  const kick = () => Promise.all(wantFaces.map((f) => document.fonts.load(`16px ${f}`).then(() => {}, () => {})));
  const deadline = Date.now() + 8000;
  (async () => {
    await kick();
    for (;;) {
      const rows = faceStatus();
      if (settled(rows) || Date.now() > deadline) { if (settled(rows)) scan(); else out.errors.push('faces never settled — the boxes would be fallback metrics'); return report(); }
      await new Promise((r) => setTimeout(r, 60));
    }
  })().then(() => {}, () => report());
})();
