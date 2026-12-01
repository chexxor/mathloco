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
import { onePage, builtPageFiles } from './dist-pages.mjs';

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
    .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/g, '<month>')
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
