#!/usr/bin/env node
/**
 * check:prose-repeat — a paragraph does not get a second home by accident.
 *
 *   npm run check:prose-repeat                # the artifact as it ships
 *   npm run check:prose-repeat:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-prose-repeat.mjs --dist dist/client
 *
 * Why this gate exists (MS76, round 6, F7, ruling S182, decision D578). The round-6 read of the artifact found
 * the whole "How it works" card printed verbatim on both `/` and `/dates` - eight sentences, same order, two
 * routes - @measured 2026-12-05 by `node .design/tmp-repeat2.mjs`, which counted 7 exact sentences shipping on
 * 2 or more routes. MS47 (S125, D508) had put that card on both surfaces because the operator asked where the
 * club's walk-in policy lives and answered "probably the dates page"; MS76 takes it back off, because the page
 * whose purpose is picking a date owes its reader the dates. Nothing in the rig could see the copy sitting
 * twice: `check:content` compares sentences on ONE page (D273), `check:copy-contract` asks who a section is
 * written for, and `check:copy-index` asks which idea a sentence carries and which page owns it - none of them
 * asks whether a RUN of consecutive sentences is standing on two routes.
 *
 * One home per rule (D264), stated in the gate's own header so a future session does not write a third copy:
 *   - sentence OWNERSHIP is `check:copy-index`'s: `sentence-unindexed`, `page-carries-unowned-intent`,
 *     `carry-unruled`. This gate does not re-decide who owns a sentence; it borrows the claim map
 *     (`design/copy-index/intents.json` needles, matched through `design/copy-reading.mjs`) and only asks
 *     about RUNS.
 *   - the reading of a page as SENTENCES is `design/copy-reading.mjs`, not a regex in this file.
 *
 * What it fails on, each named with the fix:
 *   FAIL run-on-two-routes          a run of >=2 consecutive body sentences ships verbatim on 2+ routes and no
 *                                   intent row declares every one of those routes
 *   FAIL run-declaration-unruled    the run is declared, but one of the declarations carries no ruling
 *   FAIL declared-route-paints-nothing an alsoOn names a route the artifact does not paint the copy on, and the
 *                                   entry carries no `state` saying when that copy appears
 *
 * The exemption is deliberate copy, not an accident: every sentence in the run is claimed by a row whose owner
 * or alsoOn list names EVERY route the run appears on, each non-owner declaration carrying a ruling. That is
 * why the shipped `/` + `/join` policy pair (I09, I10, ruling D524) stays green: it is the same policy written
 * for the two readers who need it, on the two pages whose purpose is that question.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { copyPages, readCopyPage, norm } from '../design/copy-reading.mjs';
import { pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const INTENTS = resolve('design/copy-index/intents.json');
const SCRATCH = resolve('.design/tmp-prose-repeat-selftest');

/** ---------- the verdict: pure over data, so the selftest can plant (D282) ---------- */

/** Which authored rows claim a shipped sentence, by needle, exactly as design/copy-index.mjs does. */
const claimingRows = (sentence, rows) => {
  const n = norm(sentence);
  return rows.filter((r) => (r.needles ?? []).some((needle) => norm(needle) && n.includes(norm(needle))));
};

/** Every route a row declares. A band row is standing chrome on every route (D407), so it declares them all. */
const declaredRoutes = (row, routes) =>
  row.owner === 'site-band' ? new Set(routes) : new Set([row.owner, ...(row.alsoOn ?? []).map((a) => a.page)]);

/** Consecutive sentences, in document order, within one section of the page. */
const sequences = (pages) =>
  pages.map((p) => ({ route: p.route, seq: p.prose.map((s) => ({ n: norm(s.text), text: s.text, section: s.section })) }));

/** The maximal runs of >=2 identical consecutive sentences shared by 2+ routes. */
const findRuns = (pages) => {
  const seqs = sequences(pages);
  const bySignature = new Map();
  for (let a = 0; a < seqs.length; a++) {
    for (let b = a + 1; b < seqs.length; b++) {
      for (let i = 0; i < seqs[a].seq.length; i++) {
        for (let j = 0; j < seqs[b].seq.length; j++) {
          if (seqs[a].seq[i].n !== seqs[b].seq[j].n) continue;
          if (i > 0 && j > 0 && seqs[a].seq[i - 1].n === seqs[b].seq[j - 1].n) continue; // not the start of the run
          let k = 1;
          while (
            i + k < seqs[a].seq.length && j + k < seqs[b].seq.length &&
            seqs[a].seq[i + k].n === seqs[b].seq[j + k].n &&
            seqs[a].seq[i + k].section === seqs[a].seq[i].section &&
            seqs[b].seq[j + k].section === seqs[b].seq[j].section
          ) k++;
          if (k < 2) continue;
          const sentences = seqs[a].seq.slice(i, i + k);
          const key = sentences.map((s) => s.n).join('\u0001');
          if (!bySignature.has(key)) bySignature.set(key, { sentences, routes: new Set() });
          bySignature.get(key).routes.add(seqs[a].route);
          bySignature.get(key).routes.add(seqs[b].route);
        }
      }
    }
  }
  return [...bySignature.values()];
}

/** Routes on which the row's own needles actually paint a shipped sentence. */
const paintedRoutes = (row, pages) =>
  new Set(pages.filter((p) => (row.needles ?? []).some((needle) => norm(needle) && p.prose.some((s) => norm(s.text).includes(norm(needle))))).map((p) => p.route));

function verdict(pages, authored) {
  const fails = [];
  const rows = authored.intents ?? [];
  const routes = pages.map((p) => p.route);

  // R1 + R2: a run of consecutive sentences cannot sit on two routes unless the copy index says it is meant to.
  for (const run of findRuns(pages)) {
    const runRoutes = [...run.routes];
    const undeclared = run.sentences.filter((s) => !claimingRows(s.text, rows).some((r) => [...declaredRoutes(r, routes)].includes(runRoutes[0]) && runRoutes.every((rt) => declaredRoutes(r, routes).has(rt))));
    if (undeclared.length) {
      fails.push({
        rule: 'run-on-two-routes',
        detail: `${runRoutes.join(' and ')} paint the same ${run.sentences.length}-sentence run in the same order: ${run.sentences.map((s) => `"${s.text}"`).join(' / ')}. A paragraph is one page's answer to one question; put it on a second route either by ruling (add an intent row declaring every route) or not at all (S182, D578).`,
      });
      continue;
    }
    for (const s of run.sentences) {
      const keeper = claimingRows(s.text, rows).find((r) => runRoutes.every((rt) => declaredRoutes(r, routes).has(rt)));
      for (const rt of runRoutes) {
        if (rt === keeper.owner) continue;
        const entry = (keeper.alsoOn ?? []).find((a) => a.page === rt);
        if (!entry || !String(entry.ruling ?? '').trim()) {
          fails.push({
            rule: 'run-declaration-unruled',
            detail: `${keeper.id} ("${keeper.intent}") puts this run on ${rt} with no ruling: an alsoOn entry without a ruling is a sentence that wandered onto a page and nobody signed it (D461). Add the ruling, or take the sentence off ${rt}.`,
          });
        }
      }
    }
  }

  // R3: a declaration the artifact contradicts. copy-index owns who owns a sentence; this rule only asks
  // whether a page named in a row is still carrying the copy, because a stale alsoOn is an exemption that
  // reads as a decision and behaves as a hole (D413).
  for (const row of rows) {
    if (row.owner === 'site-band' || row.status === 'missing') continue;
    const painted = paintedRoutes(row, pages);
    if (!painted.size) continue; // the row's copy ships nowhere: that is copy-index's status question, not this gate's
    for (const a of row.alsoOn ?? []) {
      if (painted.has(a.page)) continue;
      if (a.state) continue;     // state-conditioned copy: the declaration is honest about WHEN it appears
      fails.push({
        rule: 'declared-route-paints-nothing',
        detail: `${row.id} ("${row.intent}") declares ${a.page} in alsoOn, but ${a.page} prints none of its needles (${(row.needles ?? []).map((n) => `"${n}"`).join(', ')}) while ${[...painted].join(', ')} does. Either the copy went back off ${a.page} and the row was not updated, or the entry is a ruling with no sentences behind it - put a "state" on the entry if the copy only appears under a condition (S182, D578).`,
      });
    }
  }
  return fails;
}

/* ------------------------------ the plain run ------------------------------ */

if (!existsSync(DIST)) { console.error(`check:prose-repeat: no artifact at ${DIST} - run npm run build and npm run render:snapshot first`); process.exit(2); }
if (!existsSync(INTENTS)) { console.error(`check:prose-repeat: ${INTENTS} is missing - the intent index is the exemption register`); process.exit(2); }

const authored = JSON.parse(readFileSync(INTENTS, 'utf8'));
const pages = copyPages(DIST);

if (!SELFTEST) {
  if (!pages.length) { console.error('check:prose-repeat: no built pages under ' + DIST); process.exit(1); }
  const runs = findRuns(pages);
  const fails = verdict(pages, authored);
  console.log(`check:prose-repeat - ${pages.length} page(s), ${runs.length} shared run(s) of consecutive sentences @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  for (const r of runs) console.log(`  run of ${r.sentences.length}: ${r.sentences[0].text} (${[...r.routes].join(', ')})`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every paragraph the artifact repeats is declared by a row naming every route it sits on');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

/** Plant into a real page: edit its bytes, re-read it as sentences, replace that page in the set. */
function plantPages(name, target, fn) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const out = [];
  for (const p of pages) {
    const file = pageFile(p.route, DIST);
    if (!file) throw new Error(`no page file for ${p.route} (D265)`);
    const raw = readFileSync(file, 'utf8');
    const next = p.route === target ? fn(raw) : raw;
    // Only the targeted page can be silently un-planted; the others are copied through on purpose.
    if (p.route === target && next === raw) throw new Error(`planting ${name} changed nothing on ${target} - the markup it edits is not in the built page (D265: a silent planting)`);
    const tmp = join(dir, `${p.route === '/' ? 'index' : p.route.replace(/^\//, '')}.html`);
    writeFileSync(tmp, next);
    out.push(readCopyPage(tmp, p.route));
  }
  return out;
}

/** The how-it-works paragraph, taken from the page that ships it, and put back on the page that lost it.
 *  Round 9 §6 (composition brief 2026-12-09) re-drew the card as a particulars list, so the container is a
 *  `<dl>` with hanging-label grids inside it — the card is read whole, to its own `</dl>`, because a
 *  non-greedy read to the first `</div>` would stop inside the first label row. Round 18 §4b (S227/4a)
 *  ended the padded card and the dl stands on the section's own ground, so the class the regex anchors on
 *  is the one the page ships NOW — re-derived 2026-12-18 (Ruling 9, operator letter 2026-12-18): the
 *  reading-band cap left the class list for the shell's [data-role="how-it-works"] dl rule, and the page
 *  ships `mt-4 space-y-3` now; a fixture of the old card's class would keep the selftest honest about a
 *  page that no longer ships (D265). */
const howItWorksCard = (() => {
  const home = pageFile('/', DIST);
  if (!home) throw new Error('the built home page is not on disk (D265)');
  const m = /<dl class="mt-4 space-y-3[^"]*"[^>]*>([\s\S]*?)<\/dl>/.exec(readFileSync(home, 'utf8'));
  if (!m) throw new Error('the how-it-works paragraph is not in the built / (D265)');
  return m[0];
})();

const CASES = [
  // The shipped artifact is the clean control (D265).
  ['control-shipped-artifact', null, null, null],

  // 1. MS76's actual defect: the whole policy card painted on /dates as well as /.
  // Round 20 item 12 removed PS-2 (the venue strip) from /dates, so the planting anchors on the lede's own
  // close - the one deterministic point between the rows and the page's closing furniture - instead of the
  // `</p><div data-slot="PS-2">` seam the card used to be injected into. The class anchor re-derived
  // 2026-12-18 (Ruling 9): the lede's cap class left the markup for the shell's rule; D265 says the
  // anchor is the class the page ships NOW (the string reads 1 on the built /dates @2026-12-18).
  ['the-how-it-works-card-back-on-dates', '/dates', (raw) => {
    const lede = /<p class="mt-4 text-lede text-ink-2 font-body">[\s\S]*?<\/p>/.exec(raw); // re-derived 2026-12-20: the zero-state lede (round 21 §2) carries mt-4 text-lede, not the dated lede's mt-6 text-body
    if (!lede) throw new Error('the /dates lede slot is not in the built page (D265)');
    const at = lede.index + lede[0].length;
    const injected = '<h2 class="text-subhead font-semibold text-ink">How it works</h2>' + howItWorksCard;
    return raw.slice(0, at) + injected + raw.slice(at);
  }, 'run-on-two-routes'],

  // 2. the run is there but the rows that license it are gone.
  ['the-policy-pair-undeclared', null, (a) => {
    for (const id of ['I09', 'I10']) {
      const row = a.intents.find((i) => i.id === id);
      row.alsoOn = (row.alsoOn ?? []).filter((x) => x.page !== '/join');
    }
  }, 'run-on-two-routes'],

  // 3. the run is declared, and the declaration has no ruling behind it.
  ['the-policy-pair-declared-without-a-ruling', null, (a) => {
    a.intents.find((i) => i.id === 'I09').alsoOn.find((x) => x.page === '/join').ruling = '';
  }, 'run-declaration-unruled'],

  // 4. a declared route stops painting the copy: the entry is now a claim with no sentences.
  ['join-stops-painting-the-policy', '/join', (raw) => {
    const out = raw.replace("It&#39;s nice to buy a drink or a snack for yourself at the venue. ", '');
    if (out === raw) throw new Error('the policy sentence is not in the built /join (D265)');
    return out;
  }, 'declared-route-paints-nothing'],

  // 5. the exemption is the `state` field: strip it and the same declaration goes red.
  ['the-state-field-stripped', null, (a) => {
    delete a.intents.find((i) => i.id === 'I09').alsoOn.find((x) => x.page === '/past').state;
  }, 'declared-route-paints-nothing'],

];

let wrong = 0;
console.log(`check:prose-repeat selftest - ${CASES.length} cases planted against ${DIST}`);
for (const [name, target, plant, rule] of CASES) {
  let got;
  try {
    const plantedPages = target ? plantPages(name, target, plant) : pages;
    const plantedAuthored = !target && plant ? (() => { const copy = structuredClone(authored); plant(copy); return copy; })() : authored;
    got = verdict(plantedPages, plantedAuthored).map((f) => f.rule);
  } catch (e) {
    console.log(`  ERROR  ${name}: ${e.message}`);
    wrong++;
    continue;
  }
  if (!rule) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${name}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(rule);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${name}: expected ${rule}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}

/* ---------- the guard assertions: the detector itself, not the artifact ---------- */

// (a) A detector that finds nothing is not a detector (D265, D537): two synthetic pages carrying an identical
//     two-sentence paragraph must read as a run, and one shared sentence must not.
const synthetic = [
  { route: '/a', prose: [{ text: 'Alpha one here, plainly.', section: 'S', at: 1 }, { text: 'Beta two follows it.', section: 'S', at: 2 }, { text: 'A page of its own copy.', section: 'T', at: 3 }] },
  { route: '/b', prose: [{ text: 'Lead in before them.', section: 'S', at: 1 }, { text: 'Alpha one here, plainly.', section: 'S', at: 2 }, { text: 'Beta two follows it.', section: 'S', at: 3 }] },
  { route: '/c', prose: [{ text: 'Alpha one here, plainly.', section: 'S', at: 1 }] },
];
const runs = findRuns(synthetic);
const runGuard = runs.length === 1 && runs[0].sentences.length === 2;
console.log(`  ${runGuard ? 'ok   ' : 'WRONG'} run-finder-finds-a-run: synthetic /a and /b share a 2-sentence run (/c shares one sentence, which is not a run); found ${runs.length} run(s) of ${runs.map((r) => r.sentences.length).join(', ') || 'none'}`);
if (!runGuard) wrong++;

// (b) The copy-index contract this gate borrows: every exact sentence shipping on 2+ routes is claimed by a
//     row that declares every route it appears on. If that stops being true, the run exemption is being
//     granted to copy nobody signed (check:copy-index owns the rule; this assertion only proves THIS gate
//     reads the same claim map it claims to, D264).
const offIndex = [];
for (const p of pages) {
  for (const s of p.prose) {
    const on = pages.filter((q) => q.prose.some((t) => norm(t.text) === norm(s.text))).map((q) => q.route);
    if (on.length < 2) continue;
    const keepers = claimingRows(s.text, authored.intents ?? []).filter((r) => on.every((rt) => declaredRoutes(r, pages.map((x) => x.route)).has(rt)));
    if (!keepers.length) offIndex.push(`${p.route}: "${s.text}"`);
  }
}
console.log(`  ${offIndex.length === 0 ? 'ok   ' : 'WRONG'} every-shared-sentence-is-declared: ${offIndex.length} exact sentence(s) on 2+ routes with no row declaring every route (${offIndex.slice(0, 3).join(' | ') || 'none'})`);
if (offIndex.length) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length + 2} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);
