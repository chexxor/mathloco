#!/usr/bin/env node
// check-surface-options.mjs — a content decision that offers only surfaces the site already has is
// incomplete, and this gate says so on the record that made the offer.
//
//   node scripts/check-surface-options.mjs                # audit every variation record under design/
//   node scripts/check-surface-options.mjs --selftest     # plant each defect the gate is meant to catch
//
// WHY (the operator's question of 2026-12-04, **S171**, **D566**): "Why was a new page never offered as
// one of the conduct options?" `design/ms45-variations.mjs` priced twelve plantings, every one of them
// bolted onto a page, a section, a band or a nav row that already existed. Nothing in the instrument asked
// "what surface could this idea have?", so a route the site does not have was not a candidate and could
// never be priced. D269's rule is the one that makes this a gate rather than a reminder: the verdict has to
// live in the record, not in someone's memory of the meeting.
//
// What a record must contain:
//   surfaceAudit: {
//     idea, instrument, inventory, partial,
//     candidates: [{id, family, surface, kind, route}],
//     newRoute: { priced: true, refusal: null }        // priced, or
//     newRoute: { priced: false, refusal: "D566" }    // refused, with the ruling that refused it
//   }
// Clone mode (add-a-gate's fifth part): `.notes/` is gitignored, so a CI checkout has no DECISIONS.md.
// The refusal id is checked against the tracked DECISIONS.index.md, and when that file is absent the gate
// still checks the id is shaped like one and says so.
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const INDEX = join(root, 'DECISIONS.index.md');

const definedDecisions = () => {
  if (!existsSync(INDEX)) return null;
  return new Set([...readFileSync(INDEX, 'utf8').matchAll(/^- \*\*D(\d+)\*\*/gm)].map((m) => Number(m[1])));
};

/**
 * Which records under design/ this gate audits.
 *
 * A *variation record* is the shape `design/ms45-variations.mjs` writes: one row per candidate, each naming
 * the decision family it belongs to and the route the candidate is planted on. That is the shape a content
 * decision leaves behind, and it is the shape that can offer only surfaces the site already has.
 *
 * A design-grill round writes rows too, but its `family` is a colour pair ({H:75,C:0.14}) and its rows carry
 * no route: it prices paint on a surface that already exists, not content onto a surface a decision is
 * choosing between. Auditing that record here would call a colour round a surface decision - the false
 * positive the first run of this gate produced on design/grill/round24/report.json @measured 2026-12-04 by
 * `node scripts/check-surface-options.mjs` (2 findings, 1 of them that record).
 */
const isVariationRecord = (rec) =>
  Array.isArray(rec.rows) && rec.rows.some((r) => typeof r.family === 'string' && r.family && typeof r.route === 'string');

const variationRecords = () => {
  const out = [];
  for (const dir of readdirSync(join(root, 'design'), { recursive: true })) {
    const f = String(dir);
    if (!f.endsWith('report.json')) continue;
    const p = join(root, 'design', f);
    let rec;
    try { rec = JSON.parse(readFileSync(p, 'utf8')); } catch { continue; }
    if (isVariationRecord(rec)) out.push({ path: `design/${f}`, rec });
  }
  return out;
};

/** The pure verdict: given one record, name every way it fails to enumerate surfaces. */
const verdict = (record, ctx = {}) => {
  const fails = [];
  const audit = record.surfaceAudit;
  if (!audit) {
    fails.push({ rule: 'surface-audit-missing', detail: `${ctx.path}: a record that prices candidates carries no surfaceAudit block - run design/surface-fit.mjs and record which surfaces the decision considered` });
    return fails;
  }
  if (audit.partial) return fails; // a one-family run cannot be audited for completeness; it says so itself
  if (!Array.isArray(audit.candidates) || !audit.candidates.length) {
    fails.push({ rule: 'surface-audit-empty', detail: `${ctx.path}: surfaceAudit.candidates is empty - a decision with no candidates is not a decision` });
    return fails;
  }
  const kinds = new Set(audit.candidates.map((c) => c.kind));
  const newRoute = audit.newRoute ?? {};
  if (!newRoute.priced && !kinds.has('new-route')) {
    if (!audit.newRoute || !audit.newRoute.refusal) {
      fails.push({ rule: 'no-new-surface-candidate', detail: `${ctx.path}: ${audit.candidates.length} candidates, every one a surface the artifact already has. Either price a route the site does not have (design/surface-fit.mjs builds and measures one) or name the ruling that refused it in newRoute.refusal` });
    }
  }
  if (!newRoute.priced && newRoute.refusal) {
    const m = String(newRoute.refusal).match(/^([SD])(\d+)$/);
    if (!m) {
      fails.push({ rule: 'refusal-unnamed', detail: `${ctx.path}: newRoute.refusal says "${newRoute.refusal}" - a refusal of a new surface has to cite an S### or D### id, not a sentence (D269)` });
    } else if (m[1] === 'D' && ctx.defined && !ctx.defined.has(Number(m[2]))) {
      fails.push({ rule: 'refusal-unknown-id', detail: `${ctx.path}: newRoute.refusal cites D${m[2]}, which DECISIONS.index.md does not define` });
    }
  }
  if (newRoute.priced) {
    const inv = audit.inventory;
    if (!inv || !existsSync(join(root, inv))) {
      fails.push({ rule: 'inventory-missing', detail: `${ctx.path}: surfaceAudit names inventory "${inv}" and that file does not exist - run node design/surface-fit.mjs` });
    } else {
      let invRec = null;
      try { invRec = JSON.parse(readFileSync(join(root, inv), 'utf8')); } catch { invRec = null; }
      if (!invRec || !invRec.newRoute || !invRec.newRoute.chromeHeight) {
        fails.push({ rule: 'inventory-no-new-route-price', detail: `${ctx.path}: ${inv} enumerates surfaces but prices no route the site does not have - the new-route row is the point of the instrument (S171)` });
      }
    }
  }
  return fails;
};

// ------------------------------------------------------------------ selftest
const selftest = () => {
  const defined = definedDecisions() ?? new Set([100]);
  // A record is the report file: rows the instrument measured, plus the surfaceAudit block beside them.
  const rec = (audit) => ({ rows: [{ id: 'C1', family: 'Code of conduct', route: '/' }], surfaceAudit: audit });
  const good = {
    idea: 'conduct', instrument: 'design/surface-fit.mjs', inventory: 'design/surface-fit/report.json',
    partial: false,
    candidates: [
      { id: 'C1', family: 'Code of conduct', surface: 'band', kind: 'closing-band' },
      { id: 'C2', family: 'Code of conduct', surface: 'a section on /chat', kind: 'existing-section' },
      { id: 'P1', family: 'A surface the site does not have', surface: '/conduct', kind: 'new-route' },
    ],
    newRoute: { priced: true, refusal: null },
  };
  const noNew = (a) => ({ ...a, candidates: a.candidates.filter((c) => c.kind !== 'new-route'), newRoute: { priced: false, refusal: null } });
  const cases = [
    { name: 'clean control: a priced new-route candidate', record: rec(good), want: [] },
    { name: 'no new-surface candidate and no refusal', record: rec(noNew(good)), want: ['no-new-surface-candidate'] },
    { name: 'refused new route, refusal is prose', record: rec({ ...noNew(good), newRoute: { priced: false, refusal: 'we thought about it' } }), want: ['refusal-unnamed'] },
    { name: 'refused new route, refusal cites an id nobody defined', record: rec({ ...noNew(good), newRoute: { priced: false, refusal: 'D99999' } }), want: ['refusal-unknown-id'] },
    { name: 'refused new route, refusal cites a defined decision', record: rec({ ...noNew(good), newRoute: { priced: false, refusal: 'D269' } }), want: [], skipIf: !defined.has(269) },
    { name: 'no surfaceAudit at all', record: { rows: [{ family: 'Code of conduct', route: '/' }] }, want: ['surface-audit-missing'] },
    { name: 'empty candidate list', record: rec({ ...good, candidates: [] }), want: ['surface-audit-empty'] },
    { name: 'priced new route, inventory file named but absent', record: rec({ ...good, inventory: '.design/surface-fit-selftest/absent-report.json' }), want: ['inventory-missing'] },
    { name: 'inventory present but no new-route price', record: rec({ ...good, inventory: 'design/surface-fit/report.json' }), want: ['inventory-no-new-route-price'], probe: 'inventory-without-price' },
    { name: 'a one-family run is not audited for completeness', record: rec({ ...good, partial: true, newRoute: { priced: false, refusal: null } }), want: [] },
  ];
  // Which records the gate looks at at all. A colour grill's rows carry `family` as a hue/chroma pair and no
  // route, so they are a different instrument; a content variation's rows carry both.
  const shapeCases = [
    { name: 'colour-round row ({H,C} family, no route) is not a surface decision', record: { rows: [{ id: 'R2', family: { H: 75, C: 0.14 } }] }, want: false },
    { name: 'variation row (family string + route) is a surface decision', record: { rows: [{ id: 'C1', family: 'Code of conduct', route: '/' }] }, want: true },
  ];
  // The ninth case plants the inventory itself in a temp copy rather than trusting the shipped one.
  const invPath = join(root, 'design/surface-fit/report.json');
  let bad = 0;
  for (const c of cases) {
    if (c.skipIf) { console.log(`  skip  ${c.name} (the id it cites is not in DECISIONS.index.md at this tip)`); continue; }
    let ctxDefined = defined;
    if (c.probe === 'inventory-without-price') {
      // Write the planted inventory under .design/ and point the record at it: the gate must read the
      // inventory the record names, not the shipped one sitting beside it.
      const scratch = join(root, '.design/surface-fit-selftest/report.json');
      const inv = JSON.parse(readFileSync(invPath, 'utf8'));
      inv.newRoute = null;
      mkdirSync(join(root, '.design/surface-fit-selftest'), { recursive: true });
      writeFileSync(scratch, JSON.stringify(inv));
      c.record = rec({ ...good, inventory: '.design/surface-fit-selftest/report.json' });
    }
    const found = verdict(c.record, { path: c.name, defined: ctxDefined }).map((f) => f.rule);
    const ok = found.length === c.want.length && c.want.every((w) => found.includes(w));
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(56)} ${found.join(',') || 'nothing'}`);
    if (!ok) bad++;
  }
  for (const c of shapeCases) {
    const got = isVariationRecord(c.record);
    const ok = got === c.want;
    console.log(`${ok ? 'ok   scoped' : 'FAIL misread'}  ${c.name.padEnd(56)} ${got ? 'audited' : 'not audited'}`);
    if (!ok) bad++;
  }
  console.log(`\ncheck:surface-options selftest - ${cases.length + shapeCases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

if (args.includes('--selftest')) { selftest(); }

const records = variationRecords();
const defined = definedDecisions();
let total = 0;
for (const { path, rec } of records) {
  const fails = verdict(rec, { path, defined });
  const kinds = (rec.surfaceAudit?.candidates ?? []).map((c) => c.kind);
  console.log(`${path}: ${rec.rows.length} candidates${rec.surfaceAudit ? ` (kinds: ${[...new Set(kinds)].join(', ') || 'none'}; new route ${rec.surfaceAudit.newRoute?.priced ? 'priced' : `refused by ${rec.surfaceAudit.newRoute?.refusal ?? 'nothing'}`})` : ' (no surfaceAudit)'} @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.detail}`);
  total += fails.length;
}
if (!records.length) console.log('check:surface-options: no variation records under design/ to audit.');
console.log(total ? `\n${total} surface-enumeration finding(s).` : `\n${records.length} variation record(s) audited: every decision either priced a surface the site does not have or named the ruling that refused one.`);
process.exit(total ? 1 : 0);
