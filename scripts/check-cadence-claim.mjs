#!/usr/bin/env node
/**
 * check:cadence-claim — W8 (round-11 critique §4): the rhythm claim's weekdays, held to the rows it names.
 *
 *   npm run check:cadence-claim              # the verdict on the shipped artifact
 *   npm run check:cadence-claim:selftest    # plant each defect, require each to FAIL (D282)
 *
 * The critique's rule, verbatim: "The rhythm sentence names weekdays; the rendered `/dates` rows must
 * contain at least one of each named weekday within the next 28 days, OR the page must contain a stated
 * pause. Today: red (Wednesdays: the claim names one, the list has none)."
 *
 * The claim is `src/content.json`'s ratified `rhythmClaim` string (S222/D622), painted on `/dates` as the
 * masthead lede while `rhythmSentence`'s trigger holds. The rows are the `data-surface="row"` rows the page
 * prints. The stated pause is the `data-surface="cadence-pause"` span `Schedule.astro` composes from
 * `rhythm.mjs`'s `pauseSentence` when a named weekday is missing and the window holds rows; in the zero
 * state the headline ("Nothing is scheduled...") IS the stated pause - it names the state, the cadence and
 * where the next date lands, and a pause beside it would be the fact twice on one page.
 *
 * **Round 21 §1 (letter 2026-12-17)** re-derived the backing rule. The deck deleted the lede's pause claim
 * ("the claim that study sessions 'are between dates right now' is false while the feed has one date") and
 * added the publication horizon: "Dates are set a few weeks ahead." (the `datesAhead` slot). §1's reading of
 * a schedule sentence is that it DESCRIBES THE PATTERN, it does not assert the next occurrence - so a named
 * weekday is backed by (1) a row within 28 days, (2) a stated pause, or (3) the lede's horizon: the horizon
 * is what tells a reader a missing row is not a denial, because it states how far ahead the calendar is set.
 * The horizon is credited by its slot: the gate reads `datesAhead.value` as the needle and requires the
 * rendered lede to carry it (the page, read through the ratified wording - a slot that renders nothing backs
 * nothing, and a cleared slot leaves the rule on rows and pause). This is a REVERSIBLE delegate decision on
 * the operator's deck; flagged for ratification in the round-21 session report.
 *
 * Findings, each naming the fix:
 *   FAIL  cadence-unbacked        the claim names a weekday the rendered rows do not carry within the next
 *                                 28 days, and the page states no pause and no horizon. The fix is a harvest
 *                                 that carries the weekday back, a stated pause, or the lede's horizon - not
 *                                 a quiet edit to the claim, whose words are the operator's (S222/D622).
 *   FAIL  cadence-pause-stale    the pause is painted while every named weekday IS backed by the rows - the
 *                                 pause is conditional by construction, and a pause that outlives its state
 *                                 is the stale-sentence class the copy gates exist to refuse.
 *
 * Deliberately NOT enforced here: whether the claim's WORDS are right (`check:content`'s cadence rule, the
 * slot's own source), whether the rows are in the window (`check:schedule-window`), the pause's grammar
 * (the copy index, I67). One home per rule; this gate's question is only the claim-against-rows reach.
 *
 * Cost: one `render-snapshot` run at one route against the artifact `verify` already built (@measured
 * 2026-12-02 shape: each render ~0.15s). No browser.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { addDays, todayInZone } from '../src/lib/event-window.mjs';

const ROOT_CONTENT = resolve(process.cwd(), 'src', 'content.json');

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const OUT = resolve(argOne('--out', '.design/cadence-claim'));

const readSnapshot = (trackedPath) => {
  let snap = JSON.parse(readFileSync(resolve(trackedPath), 'utf8'));
  if (existsSync(resolve('src/content.local'))) {
    for (const f of readdirSync(resolve('src/content.local')).filter((n) => /^events-.*\.json$/.test(n)).sort()) {
      snap = { ...snap, ...JSON.parse(readFileSync(resolve('src/content.local', f), 'utf8')) };
    }
  }
  return snap;
};

const longOf = (iso) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))).toLowerCase();
};

/** What the page paints, read off the bytes: the masthead lede (the claim), the heading, the rows and the
 *  pause span. A rule that read the slot instead of the page would pass a page that stopped painting. */
const painted = (html) => {
  const masthead = /<div[^>]*data-surface="masthead"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? '';
  const lede = /<p class="[^"]*text-lede[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(masthead)?.[1] ?? '';
  // The claim is the lede MINUS the pause span: the pause rides the same paragraph, and a claim that
  // swallowed the pause's own sentence would name weekdays the pause text happens to contain.
  const claimHtml = lede.replace(/<span data-surface="cadence-pause">[\s\S]*?<\/span>/g, '');
  const claim = claimHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const heading = (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const rows = [...html.matchAll(/data-surface="row"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
  const pause = Boolean(/data-surface="cadence-pause"/.exec(html));
  return { claim, heading, rows, pause };
};

/** Normalise for the needle match: fold curly quotes, collapse whitespace, lowercase (the same shape
 *  design/copy-reading.mjs's norm uses, so a needle written either way matches). */
const fold = (s) => String(s ?? '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201C\u201D]/g, '"')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

/** The third backer (round 21 §1): does the rendered lede carry the publication horizon the ratified
 *  `datesAhead` slot names? The slot is the one home of the horizon's words (D381), so the gate reads the
 *  page through it: a cleared slot (empty value) backs nothing, and a lede that stopped painting the horizon
 *  backs nothing either. Pure - the selftest plants both states by passing a different ctx.horizon. */
function horizonPainted(html, horizon) {
  const needle = fold(horizon);
  if (!needle) return false;
  const masthead = /<div[^>]*data-surface="masthead"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? '';
  const lede = /<p class="[^"]*text-lede[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(masthead)?.[1] ?? '';
  return fold(lede.replace(/<[^>]+>/g, ' ')).includes(needle);
}

/**
 * The verdict for one rendered `/dates`. Pure, so the selftest can plant each defect in a string.
 * @param {string} html the page as the render painted it
 * @param {object} ctx  { today, horizon } - the clock the page answers at, and the ratified `datesAhead`
 *                       slot's value (the horizon's one home; '' backs nothing)
 */
export function verdict(html, ctx) {
  const fails = [];
  const { claim, heading, rows, pause } = painted(html);
  const named = [...new Set((claim.toLowerCase().match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/g) ?? []))];
  // A cleared slot paints no lede (record 0010): nothing is claimed, nothing is held to.
  if (!named.length) return fails;
  const reach = addDays(ctx.today, 28);
  const backed = new Set(rows.filter((d) => d <= reach).map(longOf).filter(Boolean));
  const missing = named.filter((d) => !backed.has(d));
  // Round 21 §2 (letter 2026-12-17) re-spoke the zero headline as "No date is set yet."; the old
  // "Nothing is scheduled." form stays recognised so a frozen pre-§2 fixture still reads as zero state.
  const zeroHeadline = /^(Nothing is scheduled\.|No date is set yet\.)/.test(heading);
  if (!missing.length) {
    if (pause) {
      fails.push('cadence-pause-stale: /dates paints the stated pause while every weekday the claim names is backed by the rows within 28 days - the pause is conditional by construction (Schedule.astro composes it only for missing weekdays); a pause that outlives its state is a stale sentence');
    }
    return fails;
  }
  const horizon = horizonPainted(html, ctx.horizon);
  if (!pause && !zeroHeadline && !horizon) {
    fails.push(`cadence-unbacked: /dates claims ${named.join(' and ')} but the rendered rows carry no ${missing.join(' and ')} within 28 days of ${ctx.today}, and the page states no pause and no publication horizon (round-21 §1: a named weekday needs a row within 28 days, a stated pause, or the lede's horizon - "Dates are set a few weeks ahead." - which tells a reader a missing row is not a denial; the fix is a harvest that carries the weekday back, or the horizon slot, not a quiet edit to the claim, whose words are the operator's, S222/D622)`);
  }
  return fails;
}

/* ----------------------------------------------------------- the run (live mode) ------------------------ */
if (!selftest) {
  const snap = readSnapshot(argOne('--data', 'data/events.json'));
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const today = todayInZone(tz);
  const r = spawnSync('node', ['scripts/render-snapshot.mjs', '--routes', '/dates', '--out', OUT, '--quiet'],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (r.status !== 0) { console.error(`check:cadence-claim: render failed: ${r.stderr || r.stdout}`); process.exit(1); }
  const f = join(OUT, 'dates.html');
  if (!existsSync(f)) { console.error('check:cadence-claim: no dates.html in the snapshot'); process.exit(1); }
  const html = readFileSync(f, 'utf8');
  const p = painted(html);
  const horizon = String(JSON.parse(readFileSync(resolve(ROOT_CONTENT), 'utf8'))?.datesAhead?.value ?? '');
  const fails = verdict(html, { today, horizon });
  const named = [...new Set((p.claim.toLowerCase().match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/g) ?? []))];
  const clip = (s) => (s.length > 90 ? `${s.slice(0, 90)}…` : s);
  console.log(`clock ${today}  claim: ${p.claim ? `"${clip(p.claim)}"` : '(none painted)'}`);
  console.log(`   named weekdays: ${named.join(', ') || '-'}   rows within 28d: ${p.rows.filter((d) => d <= addDays(today, 28)).join(' ') || 'none'}   pause: ${p.pause ? 'painted' : 'none'}   horizon: ${horizonPainted(html, horizon) ? 'painted' : 'none'}   heading: ${/^(Nothing is scheduled|No date is set yet)/.test(p.heading) ? 'zero state' : 'dated'}`);
  for (const x of fails) console.log(`FAIL  ${x}`);
  console.log(`check:cadence-claim: ${fails.length} finding(s) - ${fails.length ? 'FAIL' : 'the claim\u2019s weekdays are backed by the rows, or the page states the pause or the horizon'}`);
  process.exit(fails.length ? 1 : 0);
}

/* ----------------------------------------------------------- the selftest ------------------------------- */
if (selftest) {
  const snap = readSnapshot('data/events.json');
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const today = todayInZone(tz);
  const r = spawnSync('node', ['scripts/render-snapshot.mjs', '--routes', '/dates', '--out', `${OUT}-selftest`, '--quiet'],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (r.status !== 0) { console.error(`check:cadence-claim:selftest: render failed: ${r.stderr || r.stdout}`); process.exit(1); }
  const base = readFileSync(join(`${OUT}-selftest`, 'dates.html'), 'utf8');
  const p = painted(base);
  // Round 21 §1 re-derived the fixture: the pause mechanism is gone (the deck deleted the lede's pause
  // claim), so the fixture is no longer "a page that paints a pause" - it is "a page whose lede carries the
  // horizon while a named weekday has no row". A fixture check that trusts a literal here would plant
  // nothing (D265): require the state the plantings below mutate.
  if (!p.claim) {
    console.error('check:cadence-claim:selftest: the shipped page paints no lede - the fixture this selftest was written for is gone; re-derive the plantings from the markup rather than trusting a literal (D265).');
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(ROOT_CONTENT, 'utf8'));
  const horizon = String(content?.datesAhead?.value ?? '');
  const claimSlot = String(content?.rhythmClaim?.value ?? '');
  // The shipped artifact is zero-state from 2026-12-20 (last held date 2026-12-19): its lede carries no
  // horizon. Plant against a frozen dated render (the day before the Dec 19 meeting) instead - the
  // horizon/claim plantings need the dated lede, exactly as check:card-parity's selftest does (D265).
  const frozen = spawnSync('node', ['scripts/render-snapshot.mjs', '--routes', '/dates', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', `${OUT}-frozen`, '--quiet'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (frozen.status !== 0) { console.error(`check:cadence-claim:selftest: frozen render failed: ${frozen.stderr || frozen.stdout}`); process.exit(1); }
  const datedBase = readFileSync(join(`${OUT}-frozen`, 'dates.html'), 'utf8');
  if (!horizonPainted(datedBase, horizon)) {
    console.error(`check:cadence-claim:selftest: the frozen dated lede does not carry the datesAhead horizon ${JSON.stringify(horizon)} - the fixture is gone; re-derive the plantings from the markup (D265).`);
    process.exit(1);
  }
  if (!claimSlot || !datedBase.includes(claimSlot)) {
    console.error('check:cadence-claim:selftest: the frozen dated lede does not carry the rhythmClaim slot - the fixture is gone; re-derive the plantings from the markup (D265).');
    process.exit(1);
  }
  // The clean control below runs on `base` (dated); the shipped zero-state page is checked separately
  // against the live clock so the zero headline is proved, not assumed.
  const shipped = readFileSync(join(`${OUT}-selftest`, 'dates.html'), 'utf8');
  const shippedFails = verdict(shipped, { today, horizon });
  if (shippedFails.length) { console.error(`check:cadence-claim:selftest: the shipped page carries ${shippedFails.length} finding(s): ${shippedFails[0]}`); process.exit(1); }
  console.log('ok    shipped zero-state control: the "No date is set yet." headline backs the claim');
  // The plantings mutate the lede through the TWO slots' values, not through p.claim: with the pause
  // mechanism gone, painted()'s claim extraction (lede minus pause spans) is the whole lede - claim AND
  // horizon - and a replace() typed on it swallows both strings at once. The slots are the one home of the
  // words (D381), so the fixture replaces the slot's own value.
  const horizonInLede = horizon;
  const claimInLede = claimSlot;
  const cases = [
    { name: 'the horizon deleted from the lede that needs it', mutate: (h) => h.replace(horizonInLede, ''), expect: 'cadence-unbacked' },
    { name: 'the claim names a weekday the rows do not back and the horizon is gone with it', mutate: (h) => h.replace(claimInLede, `${claimInLede} Every other Tuesday at 6 pm, too.`).replace(horizonInLede, ''), expect: 'cadence-unbacked' },
    { name: 'the pause painted while every named weekday is backed (the claim narrowed to Saturdays, the horizon standing in for the pause slot)', mutate: (h) => h.replace(claimInLede, 'Every other Saturday at noon for a social.').replace(horizonInLede, '<span data-surface="cadence-pause">Study sessions are between dates right now.</span>'), expect: 'cadence-pause-stale' },
    { name: 'the claim cleared - a slot that paints nothing is held to nothing', mutate: (h) => h.replace(claimInLede, ''), expect: null },
    { name: 'the zero headline carrying the state where the horizon would be', mutate: (h) => h.replace(/(<h1[^>]*>)[^<]*(<\/h1>)/, '$1Nothing is scheduled. The club meets every other Saturday; the next date is posted here, and on Meetup.$2'), expect: null },
  ];
  let bad = 0;
  const clean = verdict(datedBase, { today: '2026-12-18', horizon });
  if (clean.length) { bad++; console.log(`FAIL  clean control: the frozen dated page carries ${clean.length} finding(s): ${clean[0]}`); }
  else console.log('ok    clean control - the frozen dated page: the claim\u2019s weekdays are backed, or the horizon states the reach');
  for (const c of cases) {
    const fails = verdict(c.mutate(datedBase), { today: '2026-12-18', horizon });
    if (c.expect === null) {
      if (fails.length) { bad++; console.log(`FAIL  control "${c.name}" produced ${fails.length} finding(s) - the rule fires on data that is fine`); }
      else console.log(`ok    control "${c.name}" -> clean`);
      continue;
    }
    if (fails.length === 0) { bad++; console.log(`FAIL  planting "${c.name}" produced NO failure - the gate cannot go red there`); }
    else if (fails.some((f) => f.startsWith(c.expect))) { console.log(`ok    planting "${c.name}" -> ${fails.find((f) => f.startsWith(c.expect)).slice(0, 90)}`); }
    else { bad++; console.log(`FAIL  planting "${c.name}" failed for the wrong reason: ${fails[0]} (wanted ${c.expect})`); }
  }
  console.log(`check:cadence-claim selftest - ${cases.length} cases + clean control, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}