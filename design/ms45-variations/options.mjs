// options.mjs — MS45 §B, the four practices the operator said to draft as variations, written as
// PLANTABLE MARKUP against the artifact this tree builds.
//
//   node design/ms45-variations.mjs            measures every row below and writes report.json
//   node design/ms45-variations/build.mjs      turns report.json into specimen.html for the operator
//
// Why markup and not prose (the operator's ruling of 2026-12-03, **S165**, **D560**): "Draft variations
// for all four and ship nothing until you choose." A variation that is only described in a doc has no
// price. Each row here is a candidate that can be planted into a copy of `dist/client`, measured in
// Firefox at the two widths the render gate uses, and run through the gates that would audit it if it
// shipped — so the number the operator reads is the number the page would carry, and the gate verdict is
// the verdict the real gate gives on that specimen, not a prediction.
//
// Nothing here ships: `src/` is never touched by this probe, and no candidate is written into an intent
// row or a copy-contract row (S141: index → page → sentence; an unchosen sentence has no intent, so it
// must not reach an artifact that gets audited). Every plant lives in a throwaway copy under `.design/`.
//
// Each row: `id`, `family`, `docRow` (the row number in docs/nycresistor-practices-2026-12-03.md §2),
// `name`, `route` (the page the plant lands on), `whatItSays` (the sentences a reader would read),
// `plant(html)` (the mutation, or null for the control), `gate` (which shipped gate would hold it),
// `decider` (who rules), and `note`.
import { readFileSync } from 'node:fs';

const content = JSON.parse(readFileSync(new URL('../../src/content.json', import.meta.url), 'utf8'));
const venue = content.venues?.value ?? '';
const cadence = content.cadence?.value ?? '';
const leader = content.leadership?.value ?? '';
const intros = [content.schedule?.empty?.platformIntros?.meetup?.value, content.schedule?.empty?.platformIntros?.facebook?.value].filter(Boolean);

// A candidate's text, kept beside the plant so the duplication reading can name which sentence it is.
// The sentences the closing-block family would repeat, read from the artifact's own data so the specimen
// prices the words the site actually holds rather than a paraphrase of them.
const BAND_RECORD = (parts) => `<div data-ms45-variant="band-record" class="mb-6 max-w-measure"><p class="text-label font-medium text-band-text">Where the club keeps its dates</p>${parts.map((p) => `<p class="mt-2 text-body leading-prose text-band-text">${p}</p>`).join('')}</div>`;

export const FAMILIES = [
  {
    family: 'Tagline',
    docRow: 2,
    question: 'NYC Resistor puts one sentence in the title, the og:description and nine places on the home page. Where would ours sit, and what does each position cost?',
    decider: 'the club writes it (D247), the operator signs it (D461)',
    gate: 'check:copy-index (a shipped sentence with no intent row fails) + check:copy-contract (the section needs a reader row)',
    rows: [
      { id: 'A0', name: 'control: no tagline anywhere', route: '/', plant: null,
        whatItSays: 'the shipped artifact: title "Matheapolis - a Minneapolis math club", no slogan string painted anywhere.' },
      { id: 'A1', name: 'title only (painted nowhere)', route: '/', tagline: 'Learn, share, make — around a table in the Twin Cities.',
        whatItSays: 'the phrase lives only in <title> and og:description: a search result and a share card, zero painted pixels on the page.',
        plant: (html, r) => html.replace(/<title>[^<]*<\/title>/, `<title>Matheapolis - ${r.tagline}</title>`)
          .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${r.tagline}$2`) },
      { id: 'A2', name: 'hero subline, under the lede', route: '/', tagline: 'Learn, share, make — around a table in the Twin Cities.',
        whatItSays: 'the phrase painted as its own paragraph in the hero column, between the lede and the next-meeting card.',
        plant: (html, r) => html.replace(/(<p class="mt-3 text-lede leading-prose text-ink-2 sm:mt-6 font-body">.*?<\/p>)/,
          `$1<p data-ms45-variant="tagline" class="mt-2 text-body leading-prose text-ink-2 font-body">${r.tagline}</p>`) },
      { id: 'A3', name: 'a line in the closing band', route: '/', tagline: 'Learn, share, make — around a table in the Twin Cities.',
        whatItSays: 'the phrase in the footer band every page ends with, above the four exit paths.',
        plant: (html, r) => html.replace(/(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/,
          `<p data-ms45-variant="tagline-band" class="mb-4 text-body leading-prose text-band-text">${r.tagline}</p>$1`) },
    ],
  },
  {
    family: 'Closing-block facts',
    docRow: 4,
    question: 'Their sidebar repeats the same five facts on every page. Which of our facts could sit in the band, and how much of it does the page already say?',
    decider: 'delegate, reversibly, only if it duplicates nothing already painted on the page (D273)',
    gate: 'check:content (near-duplicate-surface), check:section-scope, check:cta-context, check:copy-index R7 (the cadence is declared sole-surface under S164)',
    rows: [
      { id: 'B0', name: 'control: the band as shipped', route: '/', plant: null,
        whatItSays: 'four exit paths, the feed sentence, the rebuild stamp, the identity line, the host line, the year, the town, the former name, the copyright, the platform-names note.' },
      { id: 'B1', name: 'band + the venue record only', route: '/',
        whatItSays: `band gains one sentence: "${venue}"`,
        plant: (html) => html.replace(/(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/,
          `${BAND_RECORD([venue])}$1`) },
      { id: 'B2', name: 'band + venue + cadence', route: '/',
        whatItSays: `band gains two: "${venue}" and the cadence sentence ("${cadence}")`,
        plant: (html) => html.replace(/(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/,
          `${BAND_RECORD([venue, cadence])}$1`) },
      { id: 'B3', name: 'band + the whole record (venue, cadence, platforms, the person)', route: '/',
        whatItSays: `band gains four sentences: the venue, the cadence, the two platform introductions, and "${leader} sets the club's dates and reads its chat".`,
        plant: (html) => html.replace(/(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/,
          `${BAND_RECORD([venue, cadence, ...intros])}$1`) },
    ],
  },
  {
    family: 'Code of conduct',
    docRow: 5,
    question: 'They have a conduct page and four ways to reach it. We have none. What is the cheapest shape that could hold the policy before the club writes it?',
    decider: 'the club (D247): a conduct policy is an answer the club has to give, not a component the delegate can invent',
    gate: 'check:copy-contract, check:section-scope, check:naming, check:docs-routes (if the policy lives in docs/), check:render nav-fit',
    rows: [
      { id: 'C0', name: 'control: the word "conduct" appears nowhere', route: '/', plant: null,
        whatItSays: 'the shipped artifact has no conduct page, no conduct link and no conduct sentence.' },
      { id: 'C1', name: 'a two-sentence block in the closing band, pointing at the chat', route: '/',
        whatItSays: '"How the club behaves" plus two sentences, with the report route named in words and no route of its own.',
        plant: (html) => html.replace(/(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/,
          `<div data-ms45-variant="conduct-band" class="mb-6 max-w-measure"><p class="text-label font-medium text-band-text">How the club behaves</p><p class="mt-2 text-body leading-prose text-band-text">Anyone can come to a meeting, and the meeting is the policy: bring something you are curious about, let other people have the table, and ask before you photograph anyone.</p><p class="mt-2 text-body leading-prose text-band-text">Something went wrong at a meeting: say so in the club's chat, where the people who set the dates read it.</p></div>$1`) },
      { id: 'C2', name: 'a conduct section on /chat, four headings', route: '/chat',
        whatItSays: 'a section on the chat page headed "How the club behaves" with four headings, each carrying one sentence, and the report route pointed at the chat itself.',
        plant: (html) => html.replace(/(<section class="mt-16 max-w-measure" id="threads")/,
          `<section class="mt-16 max-w-measure" id="conduct" aria-labelledby="conduct-heading"><h2 id="conduct-heading" class="text-heading font-bold text-ink mb-4">How the club behaves</h2><div data-ms45-variant="conduct-skeleton"><h3 class="text-lede font-bold text-ink">Anyone can come.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">A meeting is open to a person who has never been to one, and no one has to belong to anything to sit down.</p><h3 class="text-lede font-bold text-ink">The table is shared.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">Someone else is working on the problem in front of you; the room is not yours to fill.</p><h3 class="text-lede font-bold text-ink">Ask before you photograph.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">Notebook pages and whiteboards belong to the people writing on them.</p><h3 class="text-lede font-bold text-ink">Say something when it goes wrong.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">The chat is where the club's leadership reads, so that is where a complaint reaches the people who can act on it.</p></div></section>$1`) },
      { id: 'C3', name: '"Conduct" as a fifth nav label', route: '/',
        whatItSays: 'the word painted in the nav row beside Dates, Chat and Join.',
        plant: (html) => html.replace(/(<a href="\/join"[^>]*aria-label="Join">Join<\/a>)/,
          `$1<a href="/chat" data-ms45-variant="nav-conduct" class="whitespace-nowrap py-2 text-label nav-scale:text-nav-label nav-wide:text-nav-label-wide text-ink font-medium hover:text-accent" aria-label="Conduct">Conduct</a>`) },
    ],
  },
  {
    family: 'Location & directions',
    docRow: 6,
    question: 'Their location block gives four map providers and the coordinates. We give one vendor-neutral geo: exit per row. What does each extra provider cost?',
    decider: 'the operator picks the provider set; the delegate builds it once picked (item 1 of the 2026-11-28 list, still open)',
    gate: 'check:venue-map (a printed row carries exactly one map exit, in geo: form, no provider URL anywhere in the row), check:ext-links, check:rsvp:links (dated liveness stamps), check:cta-context',
    rows: [
      { id: 'geo0', name: 'control: the shipped geo: exit per row', route: '/dates', plant: null,
        whatItSays: 'one "View location on a map" anchor per date row, href geo:<coords>?q=<coords>, no provider named.' },
      { id: 'geo1', name: 'geo: + Google Maps', route: '/dates',
        whatItSays: 'the same row gains a second anchor, "Open in Google Maps", and the coordinates stay printed in the href only.',
        plant: (html) => googlePlus(html, ['google']) },
      { id: 'geo2', name: 'geo: + Google + OpenStreetMap', route: '/dates',
        whatItSays: 'the row gains two anchors: "Open in Google Maps" and "Open in OpenStreetMap".',
        plant: (html) => googlePlus(html, ['google', 'openstreetmap']) },
      { id: 'geo3', name: 'four providers + printed coordinates, the way they do it', route: '/dates',
        whatItSays: 'the row gains four anchors (Apple, CityMapper, Google, OpenStreetMap) and the coordinates printed as text in the block.',
        plant: (html) => googlePlus(html, ['apple', 'citymapper', 'google', 'openstreetmap'], { coords: true }) },
    ],
  },
  {
    family: 'A surface the site does not have',
    docRow: 5,
    question: 'Row 5 asks for a conduct page. Every row above bolts onto a surface the artifact already carries - the band, a section, the nav. This family prices the surface that does not exist: a route of its own, in the chrome every page already pays for.',
    decider: 'the operator (the shape); the club writes the policy (D247)',
    gate: 'check:outline, check:naming, check:page-exit, check:section-scope (a new page needs a register row), check:cta-context (a new data-cta id must be declared in src/lib/links.mjs), check:render nav-fit for the nav label',
    note: 'Added because the operator asked why a page was never an option (2026-12-04, S171, D566). design/surface-fit.mjs is the instrument that enumerates surfaces before a decision is written; this family is what that enumeration produces.',
    rows: [
      { id: 'P0', name: 'control: the shipped artifact, no conduct page anywhere', route: '/', plant: null,
        whatItSays: 'the word conduct appears nowhere in the built site; there is no conduct route and no conduct sentence.' },
      { id: 'P1', name: 'a /conduct page in the shipped chrome, reached from the closing band', route: '/conduct',
        newPage: (html, r) => conductPage(html, r.route), bandLink: true,
        whatItSays: 'a page of its own: an h1, a lede, four headings one sentence each, reached by one band link. Its control is the same chrome with the main emptied, so the number printed is the content, not the page.',
        note: 'The gate verdicts on this row are the requirements a new route has to meet, not defects of the plant: check:section-scope refuses an unregistered region and check:cta-context refuses an undeclared data-cta id.' },
      { id: 'P2', name: 'the same page, plus "Conduct" as a fifth nav label', route: '/conduct',
        newPage: (html, r) => conductPage(html, r.route), bandLink: true,
        navPlant: (html) => html.replace(/(<a href="\/join"[^>]*aria-label="Join">Join<\/a>)/,
          `$1<a href="/conduct" data-ms45-variant="nav-conduct" class="whitespace-nowrap py-2 text-label nav-scale:text-nav-label nav-wide:text-nav-label-wide text-ink font-medium hover:text-accent" aria-label="Conduct">Conduct</a>`),
        whatItSays: 'P1 plus the word painted in the nav row beside Dates, Chat and Join.',
        note: 'The nav is priced on the home page the label lands on; the page itself is measured on its own route.' },
    ],
  },
];

// A new route is built from a shipped page's own bytes with its <main> emptied: the chrome (nav, band,
// footer) is what every page already pays for, so subtracting it leaves the cost of the content alone.
const conductChrome = (html, route) => html
  .replace(/<main[\s\S]*?<\/main>/, '<main id="main" data-surface="page-body"></main>')
  .replace(/<title>[^<]*<\/title>/, '<title>Matheapolis - conduct</title>')
  .replace(/href="https:\/\/matheapolis\.com\/join"/, `href="https://matheapolis.com${route}"`);

function conductPage(html, route) {
  const body = `<h1 class="text-display font-bold text-ink mb-4">How the club behaves</h1>` +
    `<p class="mt-2 text-lede leading-prose text-ink-2 font-body">Four things the club asks of a meeting, and one place to say something went wrong.</p>` +
    `<section class="mt-8 max-w-measure" id="conduct" aria-labelledby="conduct-heading"><h2 id="conduct-heading" class="text-heading font-bold text-ink mb-4">What a meeting asks</h2>` +
    `<div data-ms45-variant="conduct-page"><h3 class="text-lede font-bold text-ink">Anyone can come.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">A meeting is open to a person who has never been to one, and no one has to belong to anything to sit down.</p>` +
    `<h3 class="text-lede font-bold text-ink">The table is shared.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">Someone else is working on the problem in front of you; the room is not yours to fill.</p>` +
    `<h3 class="text-lede font-bold text-ink">Ask before you photograph.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">Notebook pages and whiteboards belong to the people writing on them.</p>` +
    `<h3 class="text-lede font-bold text-ink">Say something when it goes wrong.</h3><p class="mt-2 text-body leading-prose text-ink-2 font-body">The chat is where the club's leadership reads, so that is where a complaint reaches the people who can act on it.</p></div></section>`;
  return conductChrome(html, route).replace(/(<main id="main" data-surface="page-body">)(<\/main>)/, `$1${body}$2`);
}

// The provider anchors, written in the shipped row's own grammar (check:ext-links requires rel="noopener
// noreferrer", target=_blank and the sr-only "opens in a new tab" qualifier on every outbound anchor - a
// plant that omits them measures the cost of the wrong markup, not the cost of the practice).
const PROVIDERS = {
  google: (coords) => ({ label: 'Open in Google Maps', href: `https://www.google.com/maps/search/?api=1&query=${coords}` }),
  openstreetmap: (coords) => ({ label: 'Open in OpenStreetMap', href: `https://www.openstreetmap.org/search?query=${coords}` }),
  apple: (coords) => ({ label: 'Open in Apple Maps', href: `https://maps.apple.com/?q=${coords}` }),
  citymapper: (coords) => ({ label: 'Open in CityMapper', href: `https://citymapper.com/search?q=${coords}` }),
};

function googlePlus(html, providers, opts = {}) {
  let n = 0;
  const out = html.replace(/<a href="(geo:[^"]+)" data-cta="venue-map"[^>]*>View location on a map<span class="sr-only"> — [^<]*<\/span><\/a>/g, (match, geoHref) => {
    n++;
    // The shipped href is `geo:<coords>?q=<coords>`; a provider URL needs the bare point. Handing the
    // provider the whole href (the first run of this probe did @measured 2026-12-03) produces
    // `https://www.google.com/maps/search/?api=1&query=geo:44.94...`, which is a link to nothing - the
    // specimen would then price a broken link as if it were a practice.
    const coords = geoHref.slice(4).split('?')[0];
    const extra = providers.map((p) => {
      const { label, href } = PROVIDERS[p](coords);
      return `<a href="${href}" target="_blank" rel="noopener noreferrer" data-cta="venue-map-provider" data-ms45-provider="${p}" class="min-h-8 inline-flex items-center text-label font-medium text-ink underline decoration-rule underline-offset-2 hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">${label}<span class="sr-only">, opens in a new tab</span></a>`;
    }).join('');
    const coordLine = opts.coords ? `<p class="mt-1 text-label text-ink-3 tabular-nums" data-ms45-coords>${coords}</p>` : '';
    return `${coordLine}${match}${extra}`;
  });
  if (!n) throw new Error('the /dates venue anchor (data-cta="venue-map") was not found - the specimen row shape changed');
  return out;
}

export { conductChrome, conductPage };
