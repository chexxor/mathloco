#!/usr/bin/env node
// check:privacy - the privacy rulings of 2026-12-20 (operator answers 2a,
// D700) hold in source: usernames never reach the chat summariser, and the
// /privacy statement is reachable from the closing band through a
// registry destination.
//
// Why (D700): the research round found members' usernames and message
// text sent to Anthropic under no notice at all, and no privacy surface
// anywhere on the site. The operator ruled (2a-Q1 A) a /privacy page,
// (2a-Q2 2) usernames redacted before summarisation, (2a-Q3 a) the
// localStorage disclosure on /privacy only, and (2a-Q4 2) the one-day
// summary TTL stated as the deletion mechanism. This gate holds the two
// halves a future edit can silently undo - a re-added `${username}:`
// prefix, or a dropped band link - the way check:cta-context holds a
// dropped registry row. The page's own sentences are held by
// check:copy-contract, check:copy-index and check:section-scope.
//
//   node scripts/check-privacy.mjs            the gate
//   node scripts/check-privacy.mjs --selftest plant each defect, require each to fail

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// A pure verdict over the three sources the rulings touch, so the
// selftest plants defects in memory, not on disk.
function verdict({ discord, footer, links, pageExists }) {
  const fail = [];
  if (typeof discord !== 'string') {
    fail.push('src/lib/discord.ts is missing - the chat summariser is the file 2a-Q2 redacts; restore it or name its successor in this gate');
  } else if (/\.author\.username/.test(discord)) {
    fail.push('src/lib/discord.ts still reads .author.username - 2a-Q2 (D700) requires usernames dropped before the summariser receives the messages; map to msg.content only');
  }
  if (typeof footer !== 'string') {
    fail.push('src/components/Footer.astro is missing - the closing band is the only route to /privacy (2a-Q1 A)');
  } else if (!/href='\/privacy'/.test(footer) || !/data-cta="privacy-page"/.test(footer)) {
    fail.push('the closing band has no /privacy link with data-cta="privacy-page" - 2a-Q1 A made the band the statement\'s only route (the /conduct precedent, S173/D568)');
  }
  if (typeof links !== 'string') {
    fail.push('src/lib/links.mjs is missing - the CTA registry is the one home for the privacy-page destination');
  } else if (!/'privacy-page':\s*\{/.test(links) || !/href:\s*'\/privacy'/.test(links)) {
    fail.push('src/lib/links.mjs carries no privacy-page destination with href \'/privacy\' - check:cta-context cannot govern a band link the registry does not declare');
  }
  if (!pageExists) {
    fail.push('src/pages/privacy.astro is missing - 2a-Q1 A ruled a new /privacy route; restore it or retire the ruling with a new D###');
  }
  return fail;
}

function readSources() {
  const read = (p) => (existsSync(root + p) ? readFileSync(root + p, 'utf8') : undefined);
  return {
    discord: read('src/lib/discord.ts'),
    footer: read('src/components/Footer.astro'),
    links: read('src/lib/links.mjs'),
    pageExists: existsSync(root + 'src/pages/privacy.astro'),
  };
}

function runGate() {
  const fail = verdict(readSources());
  if (fail.length) {
    console.error(`check:privacy: ${fail.length} problem(s)`);
    for (const f of fail) console.error('  - ' + f);
    return 1;
  }
  console.log('check:privacy: ok - no username reaches the summariser, and /privacy is reachable from the band through a registry destination (D700)');
  return 0;
}

const PLANTINGS = [
  ['username prefix restored in the summariser input', (d) => ({ ...d, discord: d.discord.replace('channelMessages.map((msg) => msg.content)', "channelMessages.map((msg) => `${msg.author.username}: ${msg.content}`)") })],
  ['/privacy link dropped from the closing band', (d) => ({ ...d, footer: d.footer.replace("href='/privacy'", "href='/nowhere'") })],
  ['privacy-page destination dropped from the registry', (d) => ({ ...d, links: d.links.replace(/'privacy-page': \{[\s\S]*?\},\n/, '') })],
  ['/privacy page deleted', (d) => ({ ...d, pageExists: false })],
];

function runSelftest() {
  const base = readSources();
  if (verdict(base).length) {
    console.error('check:privacy:selftest: the real sources already fail the gate - fix them before trusting the selftest');
    return 1;
  }
  let caught = 0;
  for (const [label, mutate] of PLANTINGS) {
    const fail = verdict(mutate(base));
    if (fail.length) {
      caught++;
      console.log(`  caught: ${label} -> ${fail[0]}`);
    } else {
      console.error(`  NOT caught: ${label}`);
    }
  }
  if (caught !== PLANTINGS.length) {
    console.error(`check:privacy:selftest: ${caught}/${PLANTINGS.length} plantings caught - the gate is blind to ${PLANTINGS.length - caught} defect classes.`);
    return 1;
  }
  console.log(`check:privacy:selftest: ok - ${caught} plantings caught, control clean`);
  return 0;
}

if (process.argv.includes('--selftest')) process.exit(runSelftest());
process.exit(runGate());
