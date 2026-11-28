// page-anatomy.mjs — one structural probe, pointed at EITHER this repo's built pages or a saved copy of
// a foreign site, so a comparison is two measurements taken with one instrument rather than one
// measurement and a recollection.

// The selector list is deliberately loose (nav a, footer a, h1..h3) so it answers the same questions
// of a WordPress page and of an Astro page. It reports structure, not judgement.
const out = {};
const rect = (el) => {
  const r = el.getBoundingClientRect();
  return { x: +(r.x + scrollX).toFixed(1), y: +(r.y + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), visible: r.height > 0 && r.width > 0 };
};
const txt = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();

out.viewport = { w: innerWidth, h: innerHeight, docHeight: document.documentElement.scrollHeight };
out.title = document.title;

// 1. the nav: what a first-time visitor is offered, and what it costs in words
const nav = [...document.querySelectorAll('nav a, .menu-item a, .ct-nav a')]
  .map((a) => ({ text: txt(a), href: a.getAttribute('href'), box: rect(a) }))
  .filter((n) => n.text);
out.nav = nav;
out.navCount = nav.length;
out.navWords = nav.reduce((n, a) => n + a.text.split(/\s+/).length, 0);
out.navOverflow = nav.some((n) => n.visible && n.x + n.w > innerWidth + 1);

// 2. the section spine: headings in document order with where they land
out.headings = [...document.querySelectorAll('h1,h2,h3')].slice(0, 40).map((h) => ({
  level: h.tagName, text: txt(h).slice(0, 90), y: rect(h).y,
}));

// 3. the event listing itself, wherever this site puts its dates
const dateBlock = document.querySelector('[data-role="event-list"], [data-role="dates"], table');
out.dateBlock = dateBlock ? {
  role: dateBlock.getAttribute('data-role') || dateBlock.tagName,
  box: rect(dateBlock),
  rows: [...dateBlock.querySelectorAll('tr, li, [data-rsvp-platform], article')].slice(0, 12)
    .map((li) => ({ text: txt(li).slice(0, 200), box: rect(li), links: li.querySelectorAll('a').length })),
} : null;

// 4. every anchor on the page: internal vs external, and how many say "join"
const anchors = [...document.querySelectorAll('a[href]')];
out.anchorTotal = anchors.length;
out.external = anchors
  .filter((a) => /^https?:\/\/(?!www\.matheapolis\.com)/.test(a.href))
  .map((a) => ({ host: a.host, text: txt(a).slice(0, 60) }));
out.joinAnchors = anchors
  .filter((a) => /join|member|participate|donate|friend|meetup|discord|facebook/i.test(a.href + txt(a)))
  .map((a) => ({ href: a.getAttribute('href'), text: txt(a).slice(0, 80), box: rect(a) }));

// 5. footer
const footer = document.querySelector('footer, .site-footer');
out.footer = footer ? {
  text: txt(footer).slice(0, 400),
  links: [...footer.querySelectorAll('a')].map((a) => txt(a)),
  box: rect(footer),
} : null;

// 6. what sits above the fold at this viewport
out.aboveFold = [...document.querySelectorAll('h1,h2,h3,p,li')]
  .filter((el) => { const r = rect(el); return r.visible && r.y < 844; }).length;
out.firstTextBlock = txt(document.querySelector('main') || document.body).slice(0, 600);

// 7. the provenance stamp: how long the freshness sentence is where it appears
out.stamps = [...document.querySelectorAll('[data-provenance], time, [data-role="provenance"]')]
  .map((el) => ({ text: txt(el).slice(0, 120), chars: txt(el).length, y: rect(el).y }))
  .filter((s) => s.chars);

out.done = true;
fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
