#!/usr/bin/env node
// check:provenance — every "how current is this" line on the site uses the ONE provenance format.
//
//   npm run check:provenance            # over src/ and the built dist/client
//   npm run check:provenance:selftest   # plant each defect, require each to FAIL, with clean controls
//
// Why this gate exists (2026-11-14, the second design read §7 item D6, S042 / D322). The read's finding was
// exact: the homepage printed "last read 11 days ago" and `/schedule` printed "Copied from the club's own
// calendar on Nov 13, 2026" — two registers for one fact, on one site, and a reader cannot compare them.
// The ruling is one function (`provenanceStamp()` in `src/lib/content.ts`): **relative inside 30 days,
// absolute beyond**. A function is not a rule until something checks that the pages use it, and that
// something has to be able to fail (S038): `check:content` looks at claims, `check:dated-surfaces` at which
// pages may carry a date, and neither can see a hand-written age or an absolute date inside 30 days.
//
// What it enforces:
//   FAIL  second-register     — a component computing a provenance age with `ageSince()`/`formatSince()`
//                               instead of `provenanceStamp()`, i.e. a second implementation of the rule
//   FAIL  age-past-honest     — a printed "N days ago" past `AGE_HONEST` days; the rule says the date form
//                               by then (**D431** moved the switch from D322's 30 days to 1 day)
//
// **D431 (2026-11-18) deletes this gate's `date-inside-window` rule.** That rule asserted D322's second half —
// inside 30 days a date-bearing surface must print an age — and the round-7 review of `/dates` found the half of
// it that was never true here: the only stamp this site prints is `data/events.json`'s `source.fetchedAt`, set by
// whoever writes that file — then a step a human ran (`npm run events:harvest`, deleted with the fetchers under
// MS42; since 2026-11-23 a handoff commit from `social-event-publisher`, and the 2026-11-13 stamp was still in
// the file the day the review was written), so an age is never corrected against a newer read and grows into a
// self-pitying number rather than a stale one. The date form is therefore legal at any age, which is the form every date-bearing surface
// prints; the age form is legal for a stamp taken today or yesterday, and on a surface ruled date-free
// (`allowDate: false`, D306), where an age is the only freshness there is to carry. The rule was not left firing
// at 30 days under its old name: a gate that still green-lights the defect a review just paid for is a gate that
// does not know it happened.
//   INFO  the lines           — every provenance sentence the artifact prints, with its register, so a
//                               reviewer sees the census rather than only the verdict
//
// Deliberately NOT enforced: that every page carries provenance at all. Some pages state no dated fact
// (`/404`), and a gate that demands provenance would push a page into inventing a source (D92).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emittedRoutes } from '../design/emitted-routes.mjs';
import { daysSince, AGE_HONEST } from '../src/lib/provenance.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const DIST = (() => {
  const i = args.indexOf('--dist');
  return i < 0 ? resolve('dist/client') : args[i + 1];
})();

// `WINDOW` comes from src/lib/provenance.mjs — the gate reads the same constant the site renders with,
// so the threshold cannot be changed in one place and quietly missed by the other (D238).
const AGE = /\b(today|yesterday|\d+ days? ago|\d+ months? ago|\d+ years? ago)\b/i;
// "Nov 13, 2026" (what formatSince prints), "on Nov 13, 2026", "13 Nov 2026", and an ISO date — the shapes a
// provenance line can carry. MS47 (S125, D508): the preposition is optional. The register prints the bare date
// and each sentence supplies its own "on", so a gate that required the preposition would read the shortened
// stamp as "no register at all" and go green on a line it never saw — a detector that stops seeing the thing
// it was built for is worse than no detector (D118).
const DATE = /\b(?:on\s)?((?:[A-Za-z]{3} \d{1,2}, \d{4}|\d{1,2} [A-Za-z]{3} \d{4}|\d{4}-\d{2}-\d{2}))\b/;
// The phrases a provenance line uses on this site. "counted" and "as of" are here because a tally that
// used to print a date (D276) is exactly the kind of line that would come back.
// Exported because `scripts/check-freshness.mjs` asks the same question - which sentences are provenance
// sentences - from a different angle (where the stamp sits, not how it is worded). Two gates reading two
// hand-written lists of the same phrases is two lists that drift (one home per rule, D238).
export const PHRASES = [
  /last read/gi,
  /last checked/gi,   // MS47 ask 2: the stamp's own words, on / and /dates alike
  /was built/gi,
  /copied from[^<.]{0,60}/gi,
  /counted/gi,
  /as of/gi,
  // MS49 (S128, D511): the footer key says "This page was rebuilt on <date>". A page's own build is a
  // provenance line like any other, so the register's phrase list has to include it or the gate never sees
  // the sentence the operator asked for.
  /was (?:built|rebuilt|generated|regenerated)/gi,
];

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** "Nov 13, 2026" (what formatSince prints), "13 Nov 2026", or "2026-11-13" -> an ISO calendar date. */
const parseDate = (s) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = s.match(/([A-Za-z]{3}) (\d{1,2}), (\d{4})/);
  if (dm) {
    const mm = MONTHS[dm[1].slice(0, 3).toLowerCase()];
    return mm ? `${dm[3]}-${String(mm).padStart(2, '0')}-${String(dm[2]).padStart(2, '0')}` : null;
  }
  const md = s.match(/(\d{1,2}) ([A-Za-z]{3}) (\d{4})/);
  if (!md) return null;
  const mm = MONTHS[md[2].slice(0, 3).toLowerCase()];
  return mm ? `${md[3]}-${String(mm).padStart(2, '0')}-${String(md[1]).padStart(2, '0')}` : null;
};

/**
 * Pure verdict over `[{route, text}]` so the selftest plants with no build and no disk (D118).
 * `age` is matched in the 60 characters after the phrase, which is the whole of every line this
 * site writes; a phrase with neither register after it is reported as INFO, not failed, because a
 * sentence like "copied from the club's own calendar, which it keeps itself" is a legitimate sentence.
 */
export const provenanceFindings = (pages, now = new Date()) => {
  const fails = [];
  const lines = [];
  for (const p of pages) {
    const text = p.text.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
    for (const phrase of PHRASES) {
      for (const m of text.matchAll(phrase)) {
        const tail = text.slice(m.index, m.index + 120);
        const age = tail.match(AGE);
        const date = tail.match(DATE);
        // MS49 (S128, D511): a line about the page's own build is the one provenance line that can never be
        // corrected, because nothing re-reads it. Every route is prerendered (D73), so "rebuilt today" baked
        // into static HTML is true for one day and false for the life of the artifact - the exact decay D431
        // refuses, in a form D431 never named because no such line existed then. A build date is therefore
        // ruled to print as a calendar date, always.
        if (/was (?:built|rebuilt|generated|regenerated)/i.test(m[0]) && age) {
          fails.push({ rule: 'build-line-uses-age', detail: `${p.route}: "${tail.slice(0, 80)}" prints the page's own build day as an age. The artifact is static (D73), so an age written at build decays into a lie while the file still ships; buildStamp() in src/lib/provenance.mjs prints the calendar date for exactly this reason (D431, MS49 ask 3).` });
          continue;
        }
        if (age && date) {
          fails.push({ rule: 'mixed-register', detail: `${p.route}: "${tail.slice(0, 80)}" prints both an age and a calendar date for one stamp — one line, one register (D322)` });
          continue;
        }
        if (age) {
          const n = Number(age[0].split(' ')[0]);
          const days = /\b(today|yesterday)\b/i.test(age[0]) ? (/\btoday\b/i.test(age[0]) ? 0 : 1) : n;
          if (days > AGE_HONEST) {
            fails.push({ rule: 'age-past-honest', detail: `${p.route}: "${tail.slice(0, 80)}" prints an age of ${days} days; past ${AGE_HONEST} the age is a claim about a stamp no run has corrected, and the ruled format is the calendar date (D431, superseding D322's 30-day switch)` });
          }
          lines.push(`${p.route}: age — ${tail.slice(0, 70)}`);
        } else if (date) {
          // D431 retired `date-inside-window`: a date form is legal at any age, and it is the form every
          // date-bearing surface prints. The age is still computed and reported as INFO, because the question
          // the rule moved on is a question a reviewer still asks of a printed stamp - how old is the read it
          // reports? - and printing the register without its age hides the answer this gate exists to show.
          const iso = parseDate(date[1]);
          const days = iso ? daysSince(iso, now) : null;
          lines.push(`${p.route}: date — ${tail.slice(0, 70)} (${days === null ? 'stamp not parseable as a calendar date' : `${days} day(s) old`})`);
        }
      }
    }
  }
  return { fails, lines };
}

/** Source-side rule: the register lives in one function. */
export const registerFindings = (files) => {
  const fails = [];
  for (const f of files) {
    if (f.file === 'lib/content.ts' || f.file === 'lib/provenance.mjs') continue; // the rule's own home
    // Comments are stripped first: a note explaining that ageSince() was replaced is not a call to it.
    for (const m of stripComments(f.text).matchAll(/\b(ageSince|formatSince|builtOn)\s*\(/g)) {
      fails.push({ rule: 'second-register', detail: `src/${f.file}: calls ${m[1]}() directly — every "how current is this" line goes through provenanceStamp() so the 30-day rule lives in one place (D322)` });
    }
  }
  return fails;
}

const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(^|\n)\s*\*[^\n]*/g, '\n')
    .replace(/\/\/[^\n]*/g, '');

const sourceFiles = (base) => {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
      const p = resolve(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(astro|svelte|ts|js|mjs)$/.test(name)) out.push({ file: relative(resolve(base, 'src'), p), text: readFileSync(p, 'utf8') });
    }
  };
  walk(resolve(base, 'src'));
  return out;
};

const runSelftest = () => {
  const today = new Date('2026-11-14T00:00:00Z');
  const cases = [
    { name: 'the round-7 defect: an age past the day it was read', text: '<p>the club\u2019s list, last read 11 days ago</p>', want: ['age-past-honest'] },
    { name: 'clean control: a stale stamp prints the date', text: '<p>Copied from the club\u2019s own calendar on Sep 3, 2026</p>', want: [] },
    { name: 'MS49: a page printing its own build day as an age (the decay D431 refuses, in the form D431 never named)', text: '<p>This page was built today, and the club\u2019s calendar was last read yesterday.</p>', want: ['build-line-uses-age'] },
    { name: 'MS49: the footer key with a calendar date is clean', text: '<p>This page was rebuilt on Nov 29, 2026. The * beside a date means the club\u2019s own schedule is where it came from.</p>', want: [] },
    { name: 'MS49: the build line is not a feed stamp, so an age in it fails even when it is today', text: '<p>This page was rebuilt today.</p>', want: ['build-line-uses-age'] },
    { name: 'MS49 mutation guard: the same age on a feed stamp is still judged by the age rule', text: '<p>Last checked today</p>', want: [] },
    { name: 'clean control: a date form at any age (D431 retires date-inside-window)', text: '<p>Copied from the club\u2019s own calendar on Nov 13, 2026</p>', want: [] },
    { name: 'an age that outlived even the coarse forms', text: '<p>last read 45 days ago</p>', want: ['age-past-honest'] },

    { name: 'both registers on one line', text: '<p>last read 12 days ago, on Nov 2, 2026</p>', want: ['mixed-register'] },

    { name: 'MS47: the stamp with no preposition is still read (a bare date, no "on")', text: '<p>Last checked Sep 3, 2026</p>', want: [] },
    { name: 'MS47: an age in the new stamp wording still goes red', text: '<p>Last checked 13 days ago</p>', want: ['age-past-honest'] },
    { name: 'MS47: the new wording with both registers on one line', text: '<p>Last checked 12 days ago, Nov 2, 2026</p>', want: ['mixed-register'] },
    { name: 'a year in a URL is not a provenance line', text: '<a href="https://www.meetup.com/club/2026/">the calendar</a>', want: [] },
    { name: 'a future stamp is reported as an age, not a date', text: '<p>last read recently</p>', want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const { fails } = provenanceFindings([{ route: '/fixture', text: c.text }], today);
    const got = fails.map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(52)} ${got.join(',') || 'nothing'}${miss.length ? ` \u2014 missing: ${miss.join(',')}` : ''}${extra.length ? ` \u2014 unexpected: ${extra.join(',')}` : ''}`);
    for (const f of fails) console.log(`        ${f.rule}: ${f.detail}`);
  }
  // The source-side rule, planted in a fixture file so it can fire before anyone builds (D118).
  const srcCases = [
    { name: 'clean control: a component that uses provenanceStamp', file: 'components/Good.astro', text: '<p>last read {provenanceStamp(content.membership.asOf)}</p>', want: 0 },
    { name: 'a component computing its own age', file: 'components/Bad.astro', text: '<p>last read {ageSince(content.membership.asOf)}</p>', want: 1 },
    { name: 'a component printing the calendar date itself', file: 'components/Bad2.astro', text: '<p>built {formatSince(new Date().toISOString().slice(0,10))}</p>', want: 1 },
    { name: 'the rule\u2019s own module is exempt', file: 'lib/provenance.mjs', text: 'export const stamp = (iso) => ageSince(iso);', want: 0 },
    { name: 'prose in a comment is not a call', file: 'components/Notes.astro', text: '// ageSince() used to be here; provenanceStamp replaced it (D322)', want: 0 },
  ];
  for (const c of srcCases) {
    const got = registerFindings([{ file: c.file, text: c.text }]).length;
    const ok = got === c.want;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(52)} ${got} finding(s), wanted ${c.want}`);
  }
  console.log(`\ncheck:provenance selftest \u2014 ${cases.length + srcCases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const files = sourceFiles(process.cwd());
  const srcFails = registerFindings(files);
  const pages = [];
  if (existsSync(DIST)) {
    const pageFile = (route) => {
      if (route === '/') return resolve(DIST, 'index.html');
      const bare = route.replace(/^\//, '');
      const asDir = resolve(DIST, `${bare}/index.html`);
      return existsSync(asDir) ? asDir : resolve(DIST, `${bare}.html`);
    };
    for (const route of emittedRoutes(DIST)) {
      const f = pageFile(route);
      if (existsSync(f)) pages.push({ route, text: readFileSync(f, 'utf8') });
    }
  }
  const { fails, lines } = provenanceFindings(pages);
  console.log(`check:provenance \u2014 ${files.length} source file(s), ${pages.length} built page(s), threshold ${AGE_HONEST} day(s) @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  for (const l of lines) console.log(`  ${l}`);
  for (const f of [...srcFails, ...fails]) console.log(`  FAIL ${f.rule}  ${f.detail}`);
  const total = srcFails.length + fails.length;
  console.log(total ? `\n${total} provenance finding(s).` : '\nOne register, one threshold: every provenance line goes through provenanceStamp() and prints the form the rule chooses.');
  process.exit(total ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (selftest ? runSelftest : runReal)();
