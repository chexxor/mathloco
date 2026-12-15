// nav-lockup.js — the measure script design/nav-lockup.mjs injects into the BUILT page.
//
// Question it answers (Operator ToDo 37, MS45, S155): the sphere now STANDS in the nav beside the club's
// name, at 20px. The nav row is `flex-nowrap` (D100), so a mark is not a decoration — it is millimetres taken
// out of a 276px content box at the 320px floor (D114), and `check:render` fails the build rather than letting
// the row wrap. The other half of the price is legibility: a 20px drawing is a different machine from a 276px
// one, and a 1.3-unit stroke at that size lands at 0.22 device px (D119).
//
// This script measures BOTH numbers on the row the visitor actually gets, per candidate size, by resizing the
// shipped mark rather than by drawing a specimen the page never renders. It never writes to disk: every
// mutation is a DOM change on the copy dist-measure.mjs already made, and the shipped attribute values are
// restored before the report posts.
//
// C0 is the shipped row. If C0 does not reproduce the artifact, the priced sizes measure nothing (D481 §c).
(() => {
  const SIZES = [16, 20, 24, 28, 32];
  const NAME = 'Matheapolis';

  const settle = () => (document.fonts && document.fonts.load
    ? Promise.all([...document.fonts].map((f) => document.fonts.load(`${f.family} ${f.weight}`).then(() => {}, () => {})))
        .then(() => document.fonts.ready).then(() => {}, () => {})
    : Promise.resolve());

  const send = (payload) => fetch(window.__MEASURE_ENDPOINT, {
    method: 'POST', mode: 'no-cors', body: JSON.stringify({ ...payload, done: true })
  });

  // Stroke weights as PAINTED pixels. `stroke-width` is in viewBox units; the device-px number is that times
  // the scale the svg is actually drawn at. This is the same arithmetic render-measure.js uses for every
  // drawn logo, so the two probes cannot disagree about what a line weighs.
  const strokeStats = (svg) => {
    const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    const r = svg.getBoundingClientRect();
    const scale = vb[2] ? r.width / vb[2] : 0;
    const lines = [...svg.querySelectorAll('circle,path,rect,line,polygon,polyline,ellipse')]
      .map((el) => getComputedStyle(el))
      .filter((cs) => cs.stroke !== 'none')
      .map((cs) => (parseFloat(cs.strokeWidth) || 0) * scale);
    if (!lines.length) return null;
    return {
      thinnest: +Math.min(...lines).toFixed(3),
      thickest: +Math.max(...lines).toFixed(3),
      scale: +scale.toFixed(4),
    };
  };

  const measure = () => {
    const navEl = document.querySelector('nav');
    if (!navEl) { send({ error: 'no <nav> on the page' }); return; }
    const flexDivs = [navEl, ...navEl.querySelectorAll('div')].filter((d) => getComputedStyle(d).display === 'flex');
    const row = flexDivs[0];
    const idLink = navEl.querySelector('a');
    if (!row || !idLink) { send({ error: 'the nav has no flex row or no identity link' }); return; }

    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const available = row.clientWidth;
    const labels = [...navEl.querySelectorAll('a')].filter((a) => a !== idLink);
    const labelSum = labels.reduce((s, a) => s + a.scrollWidth, 0);
    // The row's needed width from the identity anchor's own extent: the mark is INSIDE that anchor, so its
    // scrollWidth already carries the sphere and the space between it and the name.
    const rowNeeded = (identityWidth, sum = labelSum) => +(identityWidth + sum + gap * labels.length).toFixed(1);
    // Round 20 (work-order item 10): the identity anchor carries `nav-scale:me-12` — 48px of protected
    // space on its trailing edge from the nav-scale step up — and scrollWidth excludes margin, so every
    // variant that keeps the anchor pays it here. A probe that cannot see the row's own geometry prices a
    // row the visitor does not get (D481 §c's class). The refused no-name variants replace the anchor with
    // the bare image and carry no margin; links keep their bare scrollWidth because the first link's
    // `margin-inline-start: auto` (>=800) resolves to the row's own free space.
    const idMargins = (() => {
      const cs = getComputedStyle(idLink);
      return (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0);
    })();

    const markEl = idLink.querySelector('svg[data-logo="navMark"]');
    const variants = [];
    const push = (id, desc, needed, extra = {}) => {
      variants.push({
        id, desc, mark: extra.mark ?? null, thinnestPx: extra.thinnestPx ?? null, thickestPx: extra.thickestPx ?? null,
        needed, available,
        slack: +(available - needed).toFixed(1),
        verdict: available - needed >= 0 ? `fits by ${(available - needed).toFixed(1)}px` : `OVERFLOWS by ${(needed - available).toFixed(1)}px`,
      });
    };

    const shipped = markEl ? (() => {
      const r = markEl.getBoundingClientRect();
      const shapes = [...markEl.querySelectorAll('circle,path,rect,line')];
      return {
        present: true,
        w: +r.width.toFixed(1), h: +r.height.toFixed(1),
        count: shapes.length,
        slots: shapes.map((el) => el.getAttribute('data-slot') || '').join(','),
        floor: parseFloat(markEl.getAttribute('data-mark-floor')) || null,
        strokeStats: strokeStats(markEl),
      };
    })() : { present: false };

    push('C0', 'shipped: the sphere and the name in one anchor', rowNeeded(idLink.scrollWidth + idMargins),
      { mark: shipped.w, thinnestPx: shipped.strokeStats ? shipped.strokeStats.thinnest : null });

    // N0 prices the DATE CHIP at the rung being measured (D311): the same row with the `data-nav-date`
    // span hidden. At the 320 floor the span is `hidden xs:inline`, so the delta there is 0 and the
    // probe proves it instead of asserting it; each rung gets its own number rather than one number
    // carried across three tiers.
    const chipEl = navEl.querySelector('[data-nav-date]');
    if (chipEl) {
      const restore = chipEl.style.display;
      const visible = chipEl.getBoundingClientRect().width > 0;
      chipEl.style.display = 'none';
      const sumNoChip = labels.reduce((s, a) => s + a.scrollWidth, 0);
      chipEl.style.display = restore;
      push('N0', visible ? 'the shipped row with the date chip hidden' : 'the shipped row; the date chip is already hidden at this width', rowNeeded(idLink.scrollWidth + idMargins, sumNoChip), { mark: shipped.w });
    }

    if (markEl) {
      const before = { w: markEl.getAttribute('width'), h: markEl.getAttribute('height') };

      // The counterfactual: the row before the mark existed. Without it the row's delta is an assumption, and
      // a priced row that cannot reproduce what ships measures nothing (D481 §c).
      markEl.style.display = 'none';
      const nameOnly = idLink.scrollWidth + idMargins;
      markEl.style.display = '';
      push('C1', 'the same row with the sphere removed (the row before MS45)', rowNeeded(nameOnly), { mark: 0 });

      // The box has two possible homes: the attributes and, above --breakpoint-nav-wide, a Tailwind class
      // (MS72, S162, D557). Mutating only the attributes paints nothing once the class is in force, which makes
      // every candidate size measure the shipped row - a probe that reports five identical numbers is not
      // pricing five sizes. An inline style beats both, so every candidate is actually painted.
      for (const size of SIZES) {
        markEl.setAttribute('width', size);
        markEl.setAttribute('height', size);
        markEl.style.width = `${size}px`;
        markEl.style.height = `${size}px`;
        const stats = strokeStats(markEl);
        const painted = markEl.getBoundingClientRect().width;
        const identityWidth = idLink.scrollWidth + idMargins;
        markEl.setAttribute('width', before.w);
        markEl.setAttribute('height', before.h);
        markEl.style.width = '';
        markEl.style.height = '';
        push(`M${size}`, `sphere ${size}px beside the name`, rowNeeded(identityWidth), {
          painted: painted,
          mark: size,
          thinnestPx: stats ? stats.thinnest : null,
          thickestPx: stats ? stats.thickest : null,
        });
      }

      // The half of the operator's ask they refused while `check:naming` stands (D503 §c): the sphere INSTEAD
      // of the name. Priced anyway, because a refused option with no number next to it is an option nobody can
      // re-argue with evidence later. The label set is unchanged; only the identity anchor is replaced.
      for (const size of [20, 24, 32]) {
        const img = document.createElement('img');
        img.src = `data:image/svg+xml;base64,${btoa(markEl.outerHTML.replace(/width="\d+"/, `width="${size}"`).replace(/height="\d+"/, `height="${size}"`))}`;
        img.width = size; img.height = size; img.alt = NAME; img.className = 'flex-shrink-0';
        row.insertBefore(img, idLink);
        const needed = +(img.scrollWidth + gap + labelSum + gap * (labels.length - 1)).toFixed(1);
        row.removeChild(img);
        push(`X${size}`, `sphere ${size}px, NO name (refused while check:naming stands)`, needed, { mark: size });
      }
    }

    send({
      vw: innerWidth, available, gap, name: NAME, nameWidth: idLink.scrollWidth,
      mark: shipped,
      labels: labels.map((a) => ({ text: a.textContent.trim(), width: a.scrollWidth })),
      variants,
      fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`).filter((s) => /PT Serif/.test(s)),
    });
  };

  const run = () => { try { measure(); } catch (e) { send({ error: String(e && e.message ? e : e) }); } };
  Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))]).then(run);
})();
