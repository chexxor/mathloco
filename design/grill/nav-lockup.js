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
    const rowNeeded = (identityWidth) => +(identityWidth + labelSum + gap * labels.length).toFixed(1);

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

    push('C0', 'shipped: the sphere and the name in one anchor', rowNeeded(idLink.scrollWidth),
      { mark: shipped.w, thinnestPx: shipped.strokeStats ? shipped.strokeStats.thinnest : null });

    if (markEl) {
      const before = { w: markEl.getAttribute('width'), h: markEl.getAttribute('height') };

      // The counterfactual: the row before the mark existed. Without it the row's delta is an assumption, and
      // a priced row that cannot reproduce what ships measures nothing (D481 §c).
      markEl.style.display = 'none';
      const nameOnly = idLink.scrollWidth;
      markEl.style.display = '';
      push('C1', 'the same row with the sphere removed (the row before MS45)', rowNeeded(nameOnly), { mark: 0 });

      for (const size of SIZES) {
        markEl.setAttribute('width', size);
        markEl.setAttribute('height', size);
        const stats = strokeStats(markEl);
        const identityWidth = idLink.scrollWidth;
        markEl.setAttribute('width', before.w);
        markEl.setAttribute('height', before.h);
        push(`M${size}`, `sphere ${size}px beside the name`, rowNeeded(identityWidth), {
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
        img.src = 'data:image/svg+xml;base64,' + btoa(markEl.outerHTML.replace(/width="\d+"/, `width="${size}"`).replace(/height="\d+"/, `height="${size}"`));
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
