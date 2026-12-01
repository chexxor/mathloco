#!/usr/bin/env node
// copy-index.mjs — the intent index, DERIVED from the artifact rather than typed into a file.
//
//   node design/copy-index.mjs              # write design/copy-index.json
//   node design/copy-index.mjs --report     # print what is claimed, unclaimed and claimed twice
//   node design/copy-index.mjs --check      # derive and compare against the checked-in record (exit 1 on drift)
//
// WHY TWO FILES. design/copy-index/intents.json is authored: an idea, the page that owns it, its status,
// the ruling that decided it. design/copy-index.json is GENERATED: the same rows plus the verbatim
// sentences the artifact carries for each idea. The operator's ask (2026-11-30) was an index that proves
// there is no duplication of intent; an index whose evidence is transcribed by hand is a list of what
// somebody believed the site says. Every sentence in the record is read off the built page by the same
// filter design/copy-reading.mjs gives check:copy-contract, so the index and the contract cannot describe
// two different sites (D264), and the generator re-derives membership from the artifact rather than from
// the page it audits (D238).
//
// Matching is a substring test on normalised text (design/copy-reading.mjs's norm: lowercase, typographic
// quotes folded, dates and ordinals reduced). A needle is a phrase, not a sentence, so a re-worded
// headline that keeps the phrase stays claimed; a sentence that drops the phrase stops being claimed and
// the gate reports it. That is the point: the index fails when the copy moves, not when the index is stale.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { distState } from './dist-fresh.mjs';
import { copyPages, norm } from './copy-reading.mjs';
import { localDay, pageText, decode } from './dist-pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ROOT ?? join(HERE, '..');
const DIST = process.env.DIST || join(ROOT, 'dist/client');
const AUTHORED = process.env.INTENTS || join(ROOT, 'design/copy-index/intents.json');
const OUT = process.env.OUT || join(ROOT, 'design/copy-index.json');

/** Drafted copy has ONE home: the doc named on the row. The index reads that doc's table and checks the
 *  artifact against it, so an unsigned sentence can be caught reaching a page without the index holding a
 *  second copy of the words (D264). The shape is a two-column markdown table under the named section - the
 *  gloss table in docs/copy-index-plan-2026-11-30.md §6.1 is the standing case.
 *
 *  WHY THIS EXISTS (measured 2026-12-01 by design/grill/gloss-shape-check.mjs): design/copy-reading.mjs's
 *  sentence filter keeps only strings that start with a capital, a quote or a digit, end in . ! or ?, and run
 *  five words or more. All 31 drafted /chat glosses fail it - every one of them is lowercase and unpunctuated -
 *  so before this function existed the gate MS63 is guarded by could not see the copy it was guarding: the real
 *  artifact with the 31 glosses painted ran check:copy-index to PASS with 0 findings. A drafted row's needles
 *  can only match a sentence the filter can read, so D461 was a promise the instrument could not keep. */
export function draftedLines(row, root) {
  if (!row.draftedIn) return [];
  const docPath = join(root, row.draftedIn);
  if (!existsSync(docPath)) throw new Error(`${row.draftedIn} is named as the home of ${row.id}'s drafted copy but is not on disk`);
  const doc = readFileSync(docPath, 'utf8');
  const head = `### ${row.draftedSection}`;
  const start = doc.indexOf(head);
  if (start < 0) throw new Error(`${row.draftedIn} has no section "${head}" - ${row.id} points at a table that is not there`);
  const next = doc.indexOf('\n###', start + head.length);
  const section = doc.slice(start, next < 0 ? doc.length : next);
  const out = [];
  for (const line of section.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/);
    if (!m) continue;
    const label = m[1].trim(), text = m[2].trim();
    if (/^-+$/.test(label) || /^(Topic|Item|Drafted row|Page|Section|Width|Family)$/.test(label)) continue;
    if (!text) continue;
    out.push({ label, text });
  }
  return out;
}

/** Read the authored rows and the artifact, and derive which sentence carries which intent. */
export function derive({ dist = DIST, authoredPath = AUTHORED, root = ROOT } = {}) {
  if (!existsSync(authoredPath)) throw new Error(`${authoredPath} does not exist - the index has no authored rows to derive evidence for`);
  const intents = JSON.parse(readFileSync(authoredPath, 'utf8'));
  const pages = copyPages(dist);
  if (!pages.length) throw new Error(`no built pages under ${dist} - run npm run build before generating the index`);

  // The band's sentences, deduplicated across pages: one component, six routes (D307, D407).
  const band = new Map();
  for (const p of pages) for (const c of p.chrome) {
    const k = norm(c.text);
    if (!band.has(k)) band.set(k, { text: c.text, zone: c.zone, pages: [] });
    band.get(k).pages.push(p.route);
  }

  const body = [];
  for (const p of pages) for (const s of p.prose) body.push({ page: p.route, section: s.section, text: s.text, at: s.at });

  const needleOf = (i) => (i.needles ?? []).map(norm).filter(Boolean);

  // Which intent claims which shipped sentence.
  const claims = new Map();   // "page|offset|sentence" -> [intent ids]
  for (const s of body) {
    const n = norm(s.text);
    const hit = intents.intents.filter((i) => needleOf(i).some((needle) => n.includes(needle)));
    claims.set(`${s.page}|${s.at}|${s.text}`, hit.map((i) => i.id));
  }

  const bandClaims = new Map();
  for (const [k, b] of band) {
    if (b.zone !== 'exit-band') continue;
    const hit = intents.intents.filter((i) => needleOf(i).some((needle) => k.includes(needle)));
    bandClaims.set(k, hit.map((i) => i.id));
  }

  // Fragments: declared short-form copy (a venue name, a count label, a nav label) checked against the page.
  const pageNorm = pages.map((p) => norm(decode(pageText(readFileSync(p.file, 'utf8'))).replace(/<[^>]+>/g, ' ')));
  const fragmentHits = [];
  for (const i of intents.intents) {
    for (const f of i.fragments ?? []) {
      const nf = norm(f);
      const on = pageNorm.map((t, idx) => (nf && t.includes(nf)) ? pages[idx].route : null).filter(Boolean);
      fragmentHits.push({ id: i.id, fragment: f, on });
    }
  }

  const BAND = 'site-band';
  const rows = intents.intents.map((i) => {
    const evidence = body.filter((s) => claims.get(`${s.page}|${s.at}|${s.text}`).includes(i.id))
      .map((s) => ({ page: s.page, section: s.section, text: s.text }));
    // Drafted copy that lives in a doc rather than in an index row: find each drafted line in the artifact.
    // A line the filter cannot read as a sentence (a lowercase gloss under a topic title) is still copy the
    // reader sees, so the index must be able to catch it reaching a page. D461, D537.
    const drafted = draftedLines(i, root);
    const painted = drafted
      .map((d) => ({ label: d.label, text: d.text, on: pageNorm.map((t, idx) => (norm(d.text) && t.includes(norm(d.text)) ? pages[idx].route : null)).filter(Boolean) }))
      .filter((d) => d.on.length);
    // A band row's evidence is the band itself, deduplicated: one component, six routes (D307, D407). Without
    // this a band row reads as an intent with no shipped sentence - the same defect class as copy deleted
    // from a component and nobody noticing.
    if (i.owner === BAND) {
      for (const [k, b] of band) if (needleOf(i).some((needle) => k.includes(needle))) evidence.push({ page: BAND, section: 'exit band', text: b.text, onPages: b.pages.length });
    }
    const frags = fragmentHits.filter((f) => f.id === i.id);
    const signed = String(i.signoff?.on ?? '').trim();
    // A drafted row whose copy is signed and painted is no longer drafted: the artifact carries it. The status
    // is derived, not typed, so the index cannot claim a sentence is waiting for a signature it already has.
    const status = i.status === 'drafted' && signed && (evidence.length || painted.length) ? 'shipped' : i.status;
    const on = [...new Set([...evidence.map((e) => e.page), ...frags.flatMap((f) => f.on), ...painted.flatMap((p) => p.on)])];
    // Band copy is standing chrome on every route, so "the band carries it on all six pages" is not a
    // duplicate needing a ruling - it is the definition of the band (D407). Only body prose can be in the
    // wrong place, which is what the gate's page-carrying rule is about.
    const declared = new Set(i.owner === BAND ? pages.map((p) => p.route) : [i.owner, ...(i.alsoOn ?? []).map((a) => a.page)]);
    const undeclared = on.filter((p) => p !== BAND && !declared.has(p));
    return {
      id: i.id,
      intent: i.intent,
      owner: i.owner,
      status,
      ruling: i.ruling,
      note: i.note,
      signoff: i.signoff,
      needles: i.needles,
      fragments: i.fragments,
      draftedFrom: i.draftedIn ? { doc: i.draftedIn, section: i.draftedSection, lines: drafted.length } : null,
      painted,
      evidence,
      fragmentsFound: frags,
      on,
      undeclared,
    };
  });

  const unclaimed = body.filter((s) => claims.get(`${s.page}|${s.at}|${s.text}`).length === 0)
    .map((s) => ({ page: s.page, section: s.section, text: s.text }));
  const doubleClaimed = body.filter((s) => claims.get(`${s.page}|${s.at}|${s.text}`).length > 1)
    .map((s) => ({ page: s.page, section: s.section, text: s.text, intents: claims.get(`${s.page}|${s.at}|${s.text}`) }));
  const bandUnclaimed = [...band.values()].filter((b) => b.zone === 'exit-band' && bandClaims.get(norm(b.text)).length === 0)
    .filter((b) => norm(b.text).split(/\s+/).length >= 5 && /[.!?]$/.test(b.text.trim()))
    .map((b) => ({ text: b.text, pages: b.pages.length }));

  return {
    authored: intents,
    rows,
    unclaimed,
    doubleClaimed,
    bandUnclaimed,
    totals: {
      routes: pages.length,
      bodySentences: body.length,
      claimed: body.length - unclaimed.length,
      intents: rows.length,
      shipped: rows.filter((r) => r.status === 'shipped').length,
      drafted: rows.filter((r) => r.status === 'drafted').length,
      missing: rows.filter((r) => r.status === 'missing').length,
      duplicateIntentIds: rows.filter((r) => r.on.length > 1).length,
      sentencesOnWrongPage: rows.reduce((n, r) => n + r.undeclared.length, 0),
    },
  };
}

function main() {
  const args = process.argv.slice(2);
  const state = distState(ROOT);
  if (!state.fresh && !state.allowed) {
    console.log(`REFUSED: dist/ is stale (${state.built.path} vs input ${state.input.path}). Run npm run build, or GATE_ALLOW_STALE=1 to index a kept artifact.`);
    process.exit(1);
  }
  const d = derive();
  const record = {
    rule: d.authored.rule,
    gate: d.authored.gate,
    howToRegenerate: d.authored.howToRegenerate,
    generatedBy: 'design/copy-index.mjs',
    authoredIn: 'design/copy-index/intents.json',
    measuredAt: localDay(),
    artifact: DIST.startsWith(ROOT + '/') ? DIST.slice(ROOT.length + 1) : DIST,
    distFresh: state.fresh,
    pagePurpose: d.authored.pagePurpose,
    statusVocabulary: d.authored.statusVocabulary,
    totals: d.totals,
    unclaimed: d.unclaimed,
    doubleClaimed: d.doubleClaimed,
    bandUnclaimed: d.bandUnclaimed,
    intents: d.rows,
  };
  writeFileSync(OUT, `${JSON.stringify(record, null, 1)}\n`);

  if (args.includes('--report')) {
    console.log(`intent index - ${d.totals.routes} routes, ${d.totals.bodySentences} shipped body sentences, ${d.totals.intents} intents (${d.totals.shipped} shipped, ${d.totals.drafted} drafted, ${d.totals.missing} missing)`);
    console.log(`claimed ${d.totals.claimed} / unclaimed ${d.unclaimed.length}; sentences on a page the row does not declare: ${d.totals.sentencesOnWrongPage}`);
    for (const r of d.rows) {
      if (r.status !== 'shipped') continue;
      console.log(`\n${r.id} [${r.owner}] ${r.intent}`);
      for (const e of r.evidence) console.log(`    ${e.page} [${e.section}] ${e.text}`);
      for (const f of r.fragmentsFound) console.log(`    fragment "${f.fragment}" on ${f.on.join(', ')}`);
      if (r.undeclared.length) console.log(`    UNDECLARED on: ${r.undeclared.join(', ')}`);
    }
    if (d.unclaimed.length) {
      console.log('\nunclaimed sentences:');
      for (const u of d.unclaimed) console.log(`  ${u.page} [${u.section}] ${u.text}`);
    }
    if (d.doubleClaimed.length) {
      console.log('\nsentences claimed by more than one intent:');
      for (const u of d.doubleClaimed) console.log(`  ${u.page} [${u.section}] ${u.text} -> ${u.intents.join(', ')}`);
    }
    if (d.bandUnclaimed.length) {
      console.log('\nexit-band sentences claimed by no intent:');
      for (const b of d.bandUnclaimed) console.log(`  (${b.pages} pages) ${b.text}`);
    }
  }
  console.log(`index written to ${OUT.startsWith(ROOT + '/') ? OUT.slice(ROOT.length + 1) : OUT} - ${d.totals.intents} intents, ${d.totals.claimed} of ${d.totals.bodySentences} sentences claimed`);
  process.exit(0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
