#!/usr/bin/env node
// copy-reading.mjs — the ONE reading of what a built page says in SENTENCES.
//
//   import { copyPages, rowSpans, labelSpans, prose, norm } from './copy-reading.mjs';
//   copyPages('dist/client')   // -> [{ route, file, headings, sections, chrome, prose: [{section, text, at}] }]
//
// Why this exists as a module and not as a helper in each probe. `scripts/check-copy-contract.mjs` already
// answers "which sentences does this page ship as prose": it drops nav chrome and the exit band, drops
// schedule-row furniture (D273), drops anchor labels and captions, and keeps only strings that read as a
// sentence. The intent index (MS57-MS59) has to answer the same question — "is this shipped sentence
// claimed by an intent?" — and a second implementation of that filter is a second memory of the page. The
// day one of them starts counting a caption and the other does not, two gates report two different sites
// (D264: one home per rule). `design/cta-rules.mjs` is the same move for call-to-action context.
//
// What counts as a sentence, stated once here:
//   - not in nav chrome or the exit band (D115, D307 — standing chrome on every page, owned by the band rule);
//   - not inside an <a> label or a <figcaption> (furniture, not prose a reader reads as a sentence);
//   - at least five words, and it ends with ., ! or ?;
//   - starts with a capital, a quote or a digit.
// A fragment ("2 more dates") is a label, not a sentence, and is reported as such so a probe can name it
// rather than silently drop it.
import { onePage, builtPageFiles, decode } from './dist-pages.mjs';

/** Spans of schedule-row furniture, matched by <li> nesting depth, not by a remembered count (D117's rule). */
export function rowSpans(html) {
  const spans = [];
  const open = /<li\b[^>]*data-surface="row"[^>]*>/gi;
  let m = open.exec(html);
  while (m) {
    let depth = 1;
    const tag = /<(\/?)li\b[^>]*>/gi;
    // A match object has no `lastIndex` - that property belongs to the REGEX. `m.lastIndex` is undefined,
    // which sends the walk back to the top of the document and makes the first row's span swallow every
    // heading after it: on /dates that made "Study session" and "How it works" read as row furniture and
    // exempted eight real prose sentences from the contract. The end of the open tag is `m.index + m[0].length`.
    tag.lastIndex = m.index + m[0].length;
    let t = tag.exec(html);
    while (t) {
      if (t[1] === '/') { depth--; if (depth === 0) break; }
      else depth++;
      t = tag.exec(html);
    }
    spans.push({ from: m.index, to: t ? t.index + t[0].length : html.length });
    open.lastIndex = spans[spans.length - 1].to;
    m = open.exec(html);
  }
  return spans;
}

/** Spans of anchor labels and figure captions: both are furniture, not prose a reader reads as a sentence. */
export function labelSpans(text) {
  const out = [...text.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map((m) => ({ from: m.index, to: m.index + m[0].length }));
  for (const m of text.matchAll(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/gi)) out.push({ from: m.index, to: m.index + m[0].length });
  return out;
}

/** The shape test: a string is a sentence when it looks like one to a reader. */
export function isSentenceShape(s) {
  return /^["'“0-9A-Z(]/.test(s.text) && /[.!?]$/.test(s.text.trim());
}

/** A page's prose: body sentences that are sentences, minus the ones sitting inside a label span.
 *  Returns { text, at, until, section, heading } — `until` is the offset of the next unit, which a caller
 *  uses to ask "is there an anchor beside this sentence" (check:copy-contract's path test). */
export function prose(sentences, spans) {
  const inLabel = (at) => spans.some((s) => at >= s.from && at < s.to);
  const ats = [...new Set(sentences.map((s) => s.at))].sort((a, b) => a - b);
  const nextAt = (at) => {
    for (const a of ats) if (a > at) return a;
    return Number.MAX_SAFE_INTEGER;
  };
  return sentences
    .filter((s) => s.zone === 'body' && !s.heading && s.text.split(/\s+/).length >= 5 && !inLabel(s.at) && isSentenceShape(s))
    .map((s) => ({ text: s.text, at: s.at, until: nextAt(s.at), section: s.section, heading: s.heading }));
}

/** Everything the page says that is NOT body prose, with the reason it is not: chrome, furniture, fragments. */
export function notProse(page, spans) {
  const inLabel = (at) => spans.some((s) => at >= s.from && at < s.to);
  const out = [];
  for (const s of page.sentences) {
    if (s.zone !== 'body' || s.heading) {
      out.push({ text: s.text, at: s.at, why: s.heading ? 'heading' : s.zone, section: s.section });
      continue;
    }
    if (inLabel(s.at)) { out.push({ text: s.text, at: s.at, why: 'label-or-caption', section: s.section }); continue; }
    if (!isSentenceShape(s)) { out.push({ text: s.text, at: s.at, why: s.text.split(/\s+/).length < 5 ? 'fragment-under-5-words' : 'not-a-sentence-shape', section: s.section }); }
  }
  return out;
}

/** Normalise a sentence so a ruled signature survives a harvest's date stamp (D250's rule, same shape). */
export function norm(s) {
  return s.toLowerCase()
    // The artifact writes typographic quotes (src/lib/sanitize or Astro's own escaping) while src/content.json
    // holds straight ones (@measured 2026-11-30: `pastLine` = "The club's first year was 2019." matched nothing
    // in the built band, which rendered it as "club’s", so a slot that does ship read as one that does not).
    // Folding them here means a needle written either way matches, and every probe sees the same string.
    .replace(/[\u2019\u2018]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    // The abbreviation is what the artifact prints (`formatDate` writes "Dec 5", the leaf writes "Dec"); the
    // long form is what a prose sentence writes. Folding both to one sentinel is what lets a declaration
    // survive a harvest that moves the date (MS65, D541). Same reasoning for the weekday: a card that prints
    // "Saturday" today prints "Wednesday" after the next harvest, and a needle typed on the word would go
    // stale the way the bare venue-name needle did (D540).
    .replace(/\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|october|oct|november|nov|december|dec)\b/g, '<month>')
    // The card prints the abbreviation (EventCard.astro writes "Dec 5 Sat"), prose prints the long form, and
    // a harvest that moves the meeting changes WHICH weekday appears. Folding both to one sentinel is the only
    // way a date declaration survives a harvest (MS65, D541); the longer forms come first in the alternation so
    // "thurs" is not read as "thur" @measured 2026-12-02 by `node scripts/check-copy-index.mjs` on the shipped
    // artifact: 18 label lines, 0 unclaimed.
    .replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/g, '<weekday>')
    .replace(/\b\d+(st|nd|rd|th)?\b/g, '<n>')
    .replace(/\b(yesterday|today|tomorrow)\b/g, '<age>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** One built route read as copy: its sections, its prose, and what it says that is not prose. */
export function readCopyPage(file, route) {
  const page = onePage(file, route);
  const rows = rowSpans(page.raw);
  const spans = labelSpans(page.text);
  const sections = [];
  for (const h of page.headings) {
    sections.push({ heading: h.text, at: h.at, row: rows.some((s) => h.at >= s.from && h.at < s.to), sentences: page.sentences.filter((s) => s.section === h.text), anchors: page.anchors.filter((a) => a.section === h.text && a.zone === 'body') });
  }
  return {
    route,
    file,
    bytes: page.raw.length,
    headings: page.headings.map((h) => h.text),
    sections,
    prose: prose(page.sentences, spans),
    notProse: notProse(page, spans),
    chrome: page.sentences.filter((s) => s.zone !== 'body').map((s) => ({ text: s.text, zone: s.zone, section: s.section })),
    anchors: page.anchors,
  };
}

/** Every route the build emitted, read as copy. Never a remembered list (D266). */
export function copyPages(distRoot = 'dist/client') {
  return builtPageFiles(distRoot).map((p) => readCopyPage(p.file, p.route));
}

/** The three surfaces that paint a meeting: the hero card, a dates row, a past row. These are the handles the
 *  components write (D173), and MS65's label floor (S149, D541) is scoped to them so the detector never
 *  mistakes a nav label or a bucket count for a date. */
export const MEETING_SURFACES = ['next-meeting', 'row', 'past-row'];

/** Spans of every element declaring one of those surfaces, walked by the element's own nesting depth rather
 *  than a remembered count (D117's rule, the same walk `rowSpans` does for the one surface the prose filter
 *  has always excluded, D273). */
export function surfaceSpans(html, surfaces = MEETING_SURFACES) {
  const spans = [];
  for (const surface of surfaces) {
    // `\\b` inside a template literal, not `\b`: a string's `\b` is the BACKSPACE character, so a RegExp built
    // from the string matches a backspace, finds nothing, and every surface reads as absent - a silent
    // detector, the defect class this repo has been burned by twice (D265, D537) @measured 2026-12-02 by
    // `node design/copy-index.mjs --report` printing 0 label lines on an artifact that paints 11.
    const open = new RegExp(`<([a-z]+)\\b[^>]*data-surface="${surface}"[^>]*>`, 'gi');
    let m = open.exec(html);
    while (m) {
      const tag = m[1];
      const closer = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
      closer.lastIndex = m.index + m[0].length;
      let depth = 1, t = closer.exec(html);
      while (t) {
        if (t[1] === '/') { depth--; if (depth === 0) break; }
        else depth++;
        t = closer.exec(html);
      }
      spans.push({ surface, from: m.index, to: t ? t.index + t[0].length : html.length });
      open.lastIndex = spans[spans.length - 1].to;
      m = open.exec(html);
    }
  }
  return spans;
}

/** The two label families the index's floor is required to cover (MS65, option (c), S147): the WHEN line and
 *  the WHERE line a meeting surface paints. Found by the handles the card writes, not by a keyword guess - a
 *  keyword read would call "the club's own photograph, taken at Angel Food Bakery" a venue line and call the
 *  bucket label "2 more dates" a date line (design/copy-label-coverage.mjs counts those separately, and says
 *  so).
 *
 *  Each line carries `proof`: how a reader could trace it back to the club's own record. A date line is
 *  proved by the surface's `data-date` handle and the `<time datetime>` beside it; a venue line is proved by
 *  the surface's `data-venue-key`. A line whose proof is missing is a fact somebody typed.
 */
export function labelLines(raw, route) {
  const text = (s) => decode(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const out = [];
  for (const s of surfaceSpans(raw)) {
    const span = raw.slice(s.from, s.to);
    const date = (span.match(/data-date="([^"]*)"/i) || [])[1] ?? null;
    const venueKey = (span.match(/data-venue-key="([^"]*)"/i) || [])[1] ?? null;
    const leaf = span.match(/<(div|figure|span)\b[^>]*data-leaf\b[^>]*>([\s\S]*?)<\/\1>/i);
    const time = span.match(/<time\b[^>]*>([\s\S]*?)<\/time>/i);
    const timeIso = time ? (raw.slice(s.from, s.to).match(/<time\b[^>]*datetime="([^"]*)"/i) || [])[1] ?? null : null;
    const name = span.match(/<p\b[^>]*data-venue-name\b[^>]*>([\s\S]*?)<\/p>/i);
    const address = span.match(/<p\b[^>]*data-venue-address\b[^>]*>([\s\S]*?)<\/p>/i);
    if (leaf) out.push({ route, surface: s.surface, family: 'date', kind: 'leaf', text: text(leaf[2]), date, venueKey });
    if (time) out.push({ route, surface: s.surface, family: 'date', kind: 'time', text: text(time[1]), date, venueKey, timeIso });
    if (name) out.push({ route, surface: s.surface, family: 'venue', kind: 'name', text: text(name[1]), date, venueKey });
    if (address) out.push({ route, surface: s.surface, family: 'venue', kind: 'address', text: text(address[1]), date, venueKey });
  }
  return out;
}
