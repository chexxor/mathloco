// round25-prelude.js — injected by `--prelude` into a round-25 probe copy so a BELOW-fold section appears in
// firefox's screenshot at all: `--screenshot` photographs the top of the window, and the topics section starts
// roughly a page down. It runs at parse time (a classic script just before the closing body tag), so the hide
// is in effect before the shot is taken.
//
// What it does: hides every EARLIER SIBLING at every level of the path from the topics section up to the root.
// That is the whole effect. It does not move the section, does not restyle it, and does not touch anything at
// or after it — so the boxes round25-measure.js reports for that section are the section's own, and the record
// says which frame a shot came from. A probe that reshapes what it measures is worse than one that fails.
//
// The skip list is measured, not defensive guesswork. The first version hid every previous sibling it found,
// which at the root level means the document head: with the head set to display:none the page never posts a
// report at all — three firefox spawns, three timeouts, and no finding anywhere naming the head as the cause
// (@measured 2026-11-27 by this file against .design/tmp-round25/dbgsections.html; the same page with the
// guard posts first try). Scripts, styles and templates are skipped for the same reason in miniature: hiding a
// node that carries the island runtime is hiding the thing being measured, one level down.
(() => {
  const target = document.querySelector('section[aria-labelledby="what-we-take-up"]');
  if (!target) return;
  const skip = new Set(['HEAD', 'SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META', 'TITLE']);
  for (let el = target; el && el !== document.documentElement; el = el.parentElement) {
    for (let s = el.previousElementSibling; s; s = s.previousElementSibling) {
      if (!skip.has(s.tagName)) s.style.display = 'none';
    }
  }
})();
