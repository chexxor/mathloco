// nav-lockup.js — the measure script design/nav-lockup.mjs injects into the BUILT page.
//
// Question it answers (Operator ToDo 37a, MS45): the operator approved the logo standing in the nav
// BESIDE the group name. The nav row is `flex-nowrap` (D100), so a mark is not a decoration — it is
// millimetres taken out of a 276px content box at the 320px floor (D114), and `check:render` fails the
// build rather than letting the row wrap. This prices that cost on the row the visitor actually gets,
// per mark size, at every width the gates measure.
//
// It never writes to disk and never changes a shipped file: the variants are typed into the DOM of a
// copy dist-measure.mjs already made, and the shipped anchors are restored before the report posts.
//
// The mark is the logo the page already draws (src/lib/logo.mjs through design/logo-tab.mjs), cropped to
// its ink box, passed in by the runner as `window.__NAV_MARK_SVG` so the specimen and the measurement
// paint the same bytes.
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

  const measure = () => {
    const navEl = document.querySelector('nav');
    if (!navEl) { send({ error: 'no <nav> on the page' }); return; }
    const flexDivs = [navEl, ...navEl.querySelectorAll('div')].filter((d) => getComputedStyle(d).display === 'flex');
    const row = flexDivs[0];
    const markLink = navEl.querySelector('a');
    if (!row || !markLink) { send({ error: 'the nav has no flex row or no identity link' }); return; }

    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const available = row.clientWidth;
    const shipped = [...navEl.querySelectorAll('a')].filter((a) => a !== markLink);
    const shippedNeeded = markLink.scrollWidth + shipped.reduce((s, a) => s + a.scrollWidth, 0) + gap * (1 + shipped.length - 1);

    // Each variant is built, measured, then removed. A variant is a DOM mutation, never a file.
    const variants = [];
    const push = (id, desc, needed, mark) => {
      variants.push({
        id, desc, mark: mark ?? null,
        needed: +needed.toFixed(1),
        available,
        slack: +(available - needed).toFixed(1),
        verdict: available - needed >= 0 ? `fits by ${(available - needed).toFixed(1)}px` : `OVERFLOWS by ${(needed - available).toFixed(1)}px`,
      });
    };

    push('C0', 'shipped: the name alone', shippedNeeded, null);

    const svg = window.__NAV_MARK_SVG;
    if (svg) {
      for (const size of SIZES) {
        const img = document.createElement('img');
        img.src = 'data:image/svg+xml;base64,' + btoa(svg);
        img.width = size;
        img.height = size;
        img.alt = '';
        img.className = 'flex-shrink-0';
        row.insertBefore(img, markLink);
        // The gap the mark introduces is one more 16px column in the same nowrap row.
        const needed = img.scrollWidth + gap + markLink.scrollWidth + shipped.reduce((s, a) => s + a.scrollWidth, 0) + gap * shipped.length;
        row.removeChild(img);
        push(`M${size}`, `sphere ${size}px beside the name`, needed, size);
      }
      // The mark INSTEAD of the name — the half of the operator's ask they refused while check:naming
      // stands (D503 c). It is priced anyway, because a refused option with no number next to it is an
      // option nobody can re-argue with evidence later.
      for (const size of [24, 32]) {
        const img = document.createElement('img');
        img.src = 'data:image/svg+xml;base64,' + btoa(svg);
        img.width = size;
        img.height = size;
        img.alt = NAME;
        img.className = 'flex-shrink-0';
        row.insertBefore(img, markLink);
        const needed = img.scrollWidth + gap + shipped.reduce((s, a) => s + a.scrollWidth, 0) + gap * (shipped.length - 1);
        row.removeChild(img);
        push(`X${size}`, `sphere ${size}px, NO name (refused while check:naming stands)`, needed, size);
      }
    }

    send({
      vw: innerWidth, available, gap, name: NAME, nameWidth: markLink.scrollWidth,
      labels: shipped.map((a) => ({ text: a.textContent.trim(), width: a.scrollWidth })),
      variants,
      fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`).filter((s) => /PT Serif/.test(s)),
    });
  };

  const run = () => { try { measure(); } catch (e) { send({ error: String(e && e.message ? e.message : e) }); } };
  Promise.race([settle(), new Promise((r) => setTimeout(r, 8000))]).then(run);
})();
