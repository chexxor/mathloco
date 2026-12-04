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
import { copyPages, norm, labelLines } from './copy-reading.mjs';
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
    // A markdown escape is not part of the copy. The §6.1 table writes `F\*` so the asterisk cannot open an
    // italic run; the page prints `F*`. Without this, one of the 31 drafted lines reads as unshipped and the
    // painted count is 30 @measured 2026-12-01 by this module's own output.
    out.push({ label: label.replace(/\\([*_|])/g, '$1'), text: text.replace(/\\([*_|])/g, '$1') });
  }
  return out;
}

/** Does a label-floor claim cover this line? Exported so the gate and the generator share ONE matcher (D264).
 *  `<venue-key>` is a sentinel, not a string in the page: a venue line is claimed by provenance - the surface
 *  it sits in declares its own data-venue-key - because a venue NAME typed into a needle goes stale with the
 *  next harvest, and MS64 measured that exact failure (D540, D509).
 */
export function lineClaimedBy(claim, line) {
  return (claim.needles ?? []).some((needle) => {
    const n = norm(needle);
    if (n === '<venue-key>') return Boolean(line.venueKey);
    return n && norm(line.text).includes(n);
  });
}

/** Is this line exempted by a ruled exemption? The same matcher in the gate and the generator. */
export function lineExempted(exemption, line) {
  const n = norm(exemption.needle);
  return Boolean(n) && norm(line.text).includes(n);
}

/** Read the authored rows and the artifact, and derive which sentence carries which intent. */
/**
 * R8's material: the metadata-only claim (MS45 §B row 2, A1: **S169**, **D564**; wired 2026-12-04 by **S174**,
 * **D569**). "In the slots and painted nowhere" is TWO facts the artifact has to answer together, so both are read
 * from the same bytes: the phrase in each declared slot of every emitted page, and the phrase anywhere in the page
 * a reader sees (`pageText` blanks `<head>`, so metadata is never counted as painting). A slot the generator cannot
 * read and a route the build never emits are carried in the record as `unknownSlots` and `missingRoutes` so R8 can
 * name them, rather than a claim reading as satisfied because nothing was ever checked.
 */
const METADATA_SLOTS = {
  title: (html) => norm(decode((html.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? '')),
  'og:description': (html) => norm(decode((html.match(/property="og:description" content="([^"]*)"/) ?? [])[1] ?? '')),
  description: (html) => norm(decode((html.match(/name="description" content="([^"]*)"/) ?? [])[1] ?? '')),
};

function claimFacts(c, pages, pageNorm, exemptions) {
  const n = norm(c.phrase ?? '');
  const slots = c.slots ?? ['title', 'og:description', 'description'];
  const routes = c.routes ?? pages.map((p) => p.route);
  const emitted = pages.filter((p) => routes.includes(p.route));
  const carriers = emitted.map((p) => {
    const html = readFileSync(p.file, 'utf8');
    const row = { route: p.route };
    for (const slot of slots) row[slot] = Boolean(n && (METADATA_SLOTS[slot] ?? (() => ''))(html).includes(n));
    return row;
  });
  const painted = pages.map((p, i) => (n && pageNorm[i].includes(n) ? p.route : null)).filter(Boolean);
  const missingRoutes = routes.filter((r) => !emitted.some((p) => p.route === r));
  const exempt = (route, slot) => exemptions.some((e) => e.route === route && e.slot === slot);
  const missingSlots = carriers.filter((k) => slots.some((s) => !k[s] && !exempt(k.route, s))).length;
  return { ...c, slots, carriers, painted, missingRoutes, unknownSlots: slots.filter((s) => !METADATA_SLOTS[s]), missingSlots };
}

export function metadataFacts(pages, pageNorm, mdBlock) {
  const exemptions = (mdBlock?.exemptions ?? []).filter((e) => e.route && e.slot);
  return (mdBlock?.claims ?? []).map((c) => claimFacts(c, pages, pageNorm, exemptions));
}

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

  // R6's material: the WHEN and WHERE lines a meeting surface paints. Scoped by the handles the components
  // write (D173), never by a keyword read - see the labelFloor block in design/copy-index/intents.json and
  // design/copy-reading.mjs's labelLines (MS65, S149, D541).
  const floor = intents.labelFloor ?? null;
  const floorLines = floor
    ? pages.flatMap((p) => labelLines(readFileSync(p.file, 'utf8'), p.route))
      .filter((l) => floor.routes.includes(l.route))
    : [];
  const claimMatch = (claim, line) => (claim.needles ?? []).some((needle) => {
    const n = norm(needle);
    // `<venue-key>` is a sentinel, not a string in the page: a venue line is claimed by provenance - the
    // surface it sits in declares its own data-venue-key - because a venue NAME typed into a needle goes
    // stale with the next harvest, and MS64 measured that exact failure (D540, D509).
    if (n === '<venue-key>') return Boolean(line.venueKey);
    return n && norm(line.text).includes(n);
  });
  const labelClaims = (floor?.claims ?? []).map((c) => {
    const lines = floorLines.filter((l) => l.family === c.family && c.routes.includes(l.route));
    return {
      ...c,
      lineCount: lines.length,
      lines: lines.map((l) => ({ surface: l.surface, kind: l.kind, text: l.text, claimed: claimMatch(c, l) })),
    };
  });
  const exemptionMatch = (e, line) => {
    const n = norm(e.needle);
    return n && norm(line.text).includes(n);
  };
  const unclaimedLines = floorLines.filter((l) => !labelClaims.some((c) => c.family === l.family && c.routes.includes(l.route) && claimMatch(c, l)) && !(floor?.exemptions ?? []).some((e) => exemptionMatch(e, l)));

  // Fragments: declared short-form copy (a venue name, a count label, a nav label) checked against the page.
  const pageNorm = pages.map((p) => norm(decode(pageText(readFileSync(p.file, 'utf8'))).replace(/<[^>]+>/g, ' ')));
  const metadataClaims = metadataFacts(pages, pageNorm, intents.metadataOnly ?? null);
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
    const labelLinesOf = labelClaims.filter((c) => c.intent === i.id).flatMap((c) => c.lines.filter((l) => l.claimed).map((l) => ({ family: c.family, surface: l.surface, kind: l.kind, text: l.text })));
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
      soleSurface: i.soleSurface === true,
      labelLines: labelLinesOf,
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
    labelFloor: { routes: floor?.routes ?? [], claims: labelClaims, lines: floorLines, unclaimed: unclaimedLines, exemptions: floor?.exemptions ?? [] },
    metadataOnly: { routes: intents.metadataOnly?.routes ?? [], claims: metadataClaims, exemptions: intents.metadataOnly?.exemptions ?? [] },
    totals: {
      routes: pages.length,
      metadataClaims: metadataClaims.length,
      metadataSlotsMissing: metadataClaims.reduce((a, c) => a + (c.missingSlots ?? 0), 0),
      metadataRoutesUnknown: metadataClaims.reduce((a, c) => a + (c.missingRoutes ?? []).length, 0),
      metadataPainted: metadataClaims.reduce((a, c) => a + (c.painted ?? []).length, 0),
      bodySentences: body.length,
      claimed: body.length - unclaimed.length,
      intents: rows.length,
      shipped: rows.filter((r) => r.status === 'shipped').length,
      drafted: rows.filter((r) => r.status === 'drafted').length,
      missing: rows.filter((r) => r.status === 'missing').length,
      duplicateIntentIds: rows.filter((r) => r.on.length > 1).length,
      sentencesOnWrongPage: rows.reduce((n, r) => n + r.undeclared.length, 0),
      labelLines: floorLines.length,
      labelLinesUnclaimed: unclaimedLines.length,
      labelClaims: (floor?.claims ?? []).length,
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
    labelFloor: d.labelFloor,
    metadataOnly: d.metadataOnly,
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
    if (d.labelFloor.lines.length) {
      console.log(`\nlabel floor (MS65): ${d.labelFloor.lines.length} WHEN/WHERE lines painted on ${d.labelFloor.routes.join(', ')}, ${d.labelFloor.unclaimed.length} claimed by nothing.`);
      for (const c of d.labelFloor.claims) {
        console.log(`  claim ${c.family} on ${c.routes.join(', ')} -> ${c.intent} (${c.lineCount} line(s), ${c.lines.filter((l) => l.claimed).length} claimed) [${c.ruling}]`);
        for (const l of c.lines) console.log(`    ${l.claimed ? '  ' : '  !'} ${l.surface}/${l.kind}: ${JSON.stringify(l.text)}`);
      }
      for (const l of d.labelFloor.unclaimed) console.log(`  UNCLAIMED ${l.route} ${l.surface}/${l.kind}: ${JSON.stringify(l.text)}`);
    }
  }
  console.log(`index written to ${OUT.startsWith(ROOT + '/') ? OUT.slice(ROOT.length + 1) : OUT} - ${d.totals.intents} intents, ${d.totals.claimed} of ${d.totals.bodySentences} sentences claimed`);
  process.exit(0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
