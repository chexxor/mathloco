// fill-measure.js — the measure script `scripts/check-fill.mjs` (N2) and
// `scripts/check-measure-scope.mjs` (N1) inject into a BUILT page via
// design/grill/dist-measure.mjs. Round 13 (brief 2026-12-11, docs/brief-round-13-2026-12-11.md §5).
//
// It reports TWO things, both measured after the faces and the images settle (the ms45 lesson:
// unsettled, the same nav row priced 273px of the 276px box instead of 266 — design/README.md):
//
//   bands — the document sliced into 600px bands (the brief's N2 slice). For each band: the union
//           of the ink boxes that touch it — text line rects (a Range over every text node, one
//           rect per line box, the way line-length-measure counts) plus image boxes — clipped to
//           `main`'s content box, as a fraction of that box's width. Two unions: `cov` is the
//           brief's literal rule (text + images); `painted` adds element boxes whose visible fill
//           differs from the page ground, because the tonal band and the footer's ink fill ARE ink
//           the visitor sees even where their text is narrow — a gate that reddened a full-width
//           dark band would be a false positive, and the number that hides it would be a lie.
//           Also per band: the largest one-side gap (`sidePct`, and which side), which is the
//           "empty on the same side for 3 consecutive bands" rule's raw material.
//
//   scope — the facts N1 judges. Every visible block-level box that is a composition unit:
//           `main`'s direct children, every figure/dl/table, every ul/ol with 4+ items, every
//           element carrying a definite computed max-inline-size, and every NON-reading block
//           whose rendered width lands within 0.85-1.15x the prose measure. Each entry carries
//           its rendered width, its computed cap (null = none), whether it matches the brief §2's
//           reading selector, whether its subtree is TEXT-ONLY (every descendant a reading element —
//           the measure on such a wrapper is the reading band working, not leaking; D639's refined
//           N1 exempts it), whether it is a direct child of main, and its data- handles.
//           Round 13 refinement (D639): the gate judges the CAPS (a reading-measure cap on a
//           non-text apparatus element is the leak the brief names); the width-band population
//           (0.85-1.15x, reported here for the survey) is context, not a verdict — the 563px lane
//           itself renders inside that band on every route, and reddening the ruled lane
//           composition (D614) would be reddening the page.
//
// This script only REPORTS; both verdicts live in the gates, so their selftests plant against the
// report shape without a browser (the check-axis pattern). Coordinates are document-relative
// (rect + scrollY) and the union is clipped to main's box: ink outside the box (the footer is a
// 1280px box around a 1164px page) counts fully inside it, and nothing counts twice.
(() => {
  const out = { done: false, errors: [], vw: innerWidth, docH: 0, container: null, measurePx: null, bands: [], scope: [], truncated: false };
  const send = () => { out.done = true; fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {}); };
  const R = (n) => Math.round(n * 10) / 10;
  const READING = 'p, h1, h2, h3, h4, blockquote, .measure';
  const BAND = 600;

  const decodeImages = () => {
    for (const im of document.images) { try { if (im.loading === 'lazy') im.loading = 'eager'; } catch {} }
    return Promise.all([...document.images].map((im) =>
      (im.decode ? im.decode() : Promise.resolve()).then(() => {}, () => {})));
  };
  const settle = () => (document.fonts && document.fonts.ready
    ? document.fonts.ready.then(() => {}, () => {})
    : Promise.resolve()).then(decodeImages, decodeImages);

  const measure = () => {
    try {
      const main = document.querySelector('main');
      if (!main) { out.errors.push('no <main> landmark on the page'); return; }
      out.overflow = { scrollW: document.documentElement.scrollWidth, vw: innerWidth };
      out.docH = Math.ceil(document.documentElement.scrollHeight);
      const mr = main.getBoundingClientRect();
      const cx = mr.left + scrollX;
      const cw = mr.width;
      out.container = { x: R(cx), w: R(cw) };
      // The prose measure in px: `--container-measure` is 32em and resolves per using element; the
      // reference N1 prices against is 32em at `--text-body` (17.6px = 563.2px), the size the prose
      // actually ships at. Per-element caps come through as computed px below.
      const bodyPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-body')) || 16;
      out.measurePx = R(32 * bodyPx);

      const all = [...document.querySelectorAll('body *')];
      const visible = (el) => {
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
      };

      // ---- ink: text line rects
      const textRects = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        if (!n.textContent || !n.textContent.trim()) continue;
        const el = n.parentElement;
        if (!el || !visible(el)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if (r.width < 2 || r.height < 2) continue; // sr-only clips to a 1x1 box (Layout.astro's note)
          textRects.push([r.left + scrollX, r.top + scrollY, r.width, r.height]);
        }
      }
      // ---- ink: images
      const imgRects = [];
      for (const im of document.images) {
        if (!visible(im)) continue;
        const r = im.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        imgRects.push([r.left + scrollX, r.top + scrollY, r.width, r.height]);
      }
      // ---- ink: painted fills that differ from the page ground
      const ground = getComputedStyle(document.body).backgroundColor;
      const paintRects = [...textRects, ...imgRects];
      for (const el of all) {
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        const painted = (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== ground)
          || (cs.backgroundImage && cs.backgroundImage !== 'none');
        if (!painted) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        paintRects.push([r.left + scrollX, r.top + scrollY, r.width, r.height]);
      }

      // ---- bands
      const x0 = cx, x1 = cx + cw;
      const unionOf = (rects, y0, y1) => {
        const iv = [];
        for (const [rx, ry, rw, rh] of rects) {
          if (ry >= y1 || ry + rh <= y0) continue;
          const a = Math.max(rx, x0), b = Math.min(rx + rw, x1);
          if (b > a) iv.push([a, b]);
        }
        iv.sort((p, q) => p[0] - q[0]);
        const merged = [];
        for (const [a, b] of iv) {
          const last = merged[merged.length - 1];
          if (last && a <= last[1] + 0.5) last[1] = Math.max(last[1], b);
          else merged.push([a, b]);
        }
        return merged;
      };
      const len = (m) => m.reduce((s, [a, b]) => s + (b - a), 0);
      const sideGap = (m) => {
        if (!m.length) return { left: cw, right: cw };
        return { left: m[0][0] - x0, right: x1 - m[m.length - 1][1] };
      };
      // Ruled-surface identity for N2's band exemptions (S235): the handle of the section landmark each
      // band sits mostly in, by document-relative vertical overlap. A section's handle is its `id`, or the
      // id its `aria-labelledby` names (D331 names a section by its heading reference), so the exemption
      // keys to a stable handle rather than to a y position that a content shift would move.
      const sectionHandles = [...document.querySelectorAll('section[id], section[aria-labelledby]')]
        .filter((el) => visible(el))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const handle = el.id || el.getAttribute('aria-labelledby');
          return { handle, top: r.top + scrollY, bottom: r.bottom + scrollY };
        });
      const dominantSection = (y0, y1) => {
        let best = null, bestOv = 0;
        for (const s of sectionHandles) {
          const ov = Math.min(y1, s.bottom) - Math.max(y0, s.top);
          if (ov > bestOv) { bestOv = ov; best = s.handle; }
        }
        return best;
      };
      const nb = Math.max(1, Math.ceil(out.docH / BAND));
      for (let i = 0; i < nb; i++) {
        const y0 = i * BAND, y1 = Math.min(y0 + BAND, out.docH);
        const t = unionOf(textRects, y0, y1);
        const p = unionOf(paintRects, y0, y1);
        const tg = sideGap(t), pg = sideGap(p);
        out.bands.push({
          y: y0, h: y1 - y0,
          cov: R(len(t) / cw), painted: R(len(p) / cw),
          side: tg.left >= tg.right ? 'left' : 'right',
          sidePct: R(Math.max(tg.left, tg.right) / cw),
          pSide: pg.left >= pg.right ? 'left' : 'right',
          pSidePct: R(Math.max(pg.left, pg.right) / cw),
          section: dominantSection(y0, y1),
        });
      }

      // ---- scope facts (N1's population)
      // Round 13 (D639, refined): the handle prefixes grew with the gates' exemption table — cta (the
      // CTA blocks), answer (the empty-calendar answer zone), eventCard (the hero card) and lineArt
      // (the thread figure) name ruled surfaces N1 must not re-decide.
      const handles = (el) => Object.keys(el.dataset).filter((k) =>
        /^(surface|row|thread|copy|fill|measure|head|ask|exits|venue|leaf|control|cta|answer|eventCard|lineArt)/.test(k));
      // A text-only subtree: every element descendant is a reading element (or itself a text-only
      // subtree), and no raw text sits outside one. The measure on such a wrapper is the reading band
      // applied to a text block — the idiom working, not leaking — so N1's cap rule exempts it. An
      // empty subtree is NOT text-only (it carries nothing to read).
      const textOnly = (el, depth = 0) => {
        if (depth > 6) return false;
        if (el.matches(READING)) return true;
        for (const n of el.childNodes) {
          if (n.nodeType === 3 && n.textContent.trim()) return false; // raw text outside a reading element
        }
        if (!el.children.length) return false;
        for (const c of el.children) if (!textOnly(c, depth + 1)) return false;
        return true;
      };
      const BLOCKY = /^(block|grid|inline-grid|flex|inline-flex|list-item|table|flow-root)$/;
      const push = (el, why) => {
        if (out.scope.length >= 400) { out.truncated = true; return; }
        if (!visible(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 4) return;
        const cs = getComputedStyle(el);
        const maxW = cs.maxWidth;
        out.scope.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') || '').split(/\s+/).slice(0, 4).join(' '),
          w: R(r.width),
          // A percentage cap is relative, not a reading cap: Tailwind's preflight sets `max-width: 100%`
          // on every img/video, and parseFloat("100%") once read that as a 100px cap on every image
          // (caught 2026-12-11, the round-13 N1 run's two `img` findings). Percentages are null here:
          // N1 judges px caps, and a relative cap cannot leak a measure.
          maxW: maxW === 'none' || maxW.endsWith('%') ? null : (parseFloat(maxW) || maxW),
          reading: el.matches(READING),
          textOnly: textOnly(el),
          childOfMain: el.parentElement === main,
          why,
          handles: handles(el),
        });
      };
      for (const el of main.children) push(el, 'main-child');
      for (const el of document.querySelectorAll('figure, dl, table')) push(el, 'apparatus');
      for (const el of document.querySelectorAll('ul, ol')) {
        if (el.querySelectorAll('li').length >= 4) push(el, 'long-list');
      }
      for (const el of all) {
        const cs = getComputedStyle(el);
        if (cs.maxWidth && cs.maxWidth !== 'none') push(el, 'capped');
      }
      // The near-measure population: non-reading BLOCK boxes rendering within 0.85-1.15x the prose
      // measure. Inline leaves are excluded — N1 judges composition, not text runs.
      const lo = 0.85 * out.measurePx, hi = 1.15 * out.measurePx;
      for (const el of all) {
        const cs = getComputedStyle(el);
        if (!BLOCKY.test(cs.display)) continue;
        if (cs.position === 'fixed' || cs.position === 'absolute' || cs.position === 'sticky') continue;
        const r = el.getBoundingClientRect();
        if (r.width < lo || r.width > hi || r.height < 8) continue;
        if (el.matches(READING)) continue;
        push(el, 'near-measure');
      }
    } catch (e) {
      out.errors.push(String(e && e.message ? e.message : e));
    }
  };

  settle().then(measure, measure).then(send, (e) => { out.errors.push(String(e)); send(); });
})();