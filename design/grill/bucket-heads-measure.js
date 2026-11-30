// bucket-heads-measure.js — what MS54's bucket headings cost in pixels, on the built page, before and after.
//
//   node design/grill/dist-measure.mjs dist/client /chat design/grill/bucket-heads-measure.js 390 844
//
// S138 named this the measurement that could change the operator's ranking of the bucket options: hierarchy is
// not free, and the pixels are spent on the narrowest phone the design was grilled at. The probe does not
// assume the grouping exists - it reports the same four numbers for the flat list and the grouped one, so the
// delta between two runs of the same probe on two builds is the cost of the headings, nothing else.
//
//   pageHeight      the whole document, as the browser lays it out
//   sectionHeight   #threads, heading to figure
//   listHeight      the sum of every <ul> inside #threads - the topic rows and nothing else
//   headingCost     sectionHeight - listHeight - (the h2, the lede and the figure, measured separately)
//                   = the group heading rows plus the margins between groups. Zero for a flat list.
(() => {
  const h = (el) => (el ? Math.round(el.getBoundingClientRect().height * 10) / 10 : 0);
  const section = document.querySelector('#threads');
  const lists = section ? [...section.querySelectorAll('ul')] : [];
  const other = section ? [...section.children].filter((c) => c.tagName === 'UL' || c.tagName === 'FIGURE' || c.tagName === 'H2' || c.tagName === 'P') : [];
  const groupRows = [...document.querySelectorAll('[data-thread-group]')].map((g) => {
    const innerLists = [...g.querySelectorAll('ul')].reduce((n, u) => n + h(u), 0);
    return { slug: g.getAttribute('data-thread-group'), block: h(g), rows: innerLists, chrome: Math.round((h(g) - innerLists) * 10) / 10 };
  });
  const heads = [...document.querySelectorAll('[data-thread-heading]')].map((e) => ({
    label: e.getAttribute('data-thread-heading'),
    height: h(e),
    size: getComputedStyle(e).fontSize,
    lineHeight: getComputedStyle(e).lineHeight,
  }));
  const payload = {
    vw: innerWidth,
    pageHeight: document.body.scrollHeight,
    sectionHeight: h(section),
    listHeight: Math.round(lists.reduce((n, u) => n + h(u), 0) * 10) / 10,
    groups: groupRows,
    headingCost: Math.round((h(section) - lists.reduce((n, u) => n + h(u), 0) - other.filter((c) => c.tagName !== 'UL').reduce((n, c) => n + h(c), 0)) * 10) / 10,
    heads,
  };
  // `done: true` is the handshake page-measure.mjs waits for (line 97): a report without it is counted as
  // one of the "other posts" and the run times out even though the numbers arrived.
  fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ ...payload, done: true }) }).catch(() => {});
})();
