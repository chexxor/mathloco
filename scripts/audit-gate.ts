// Dependency audit gate.
//
// `npm audit` exits non-zero for ANY advisory, which makes it useless as a CI gate once an
// unavoidable advisory exists. This runs `npm audit --json`, then fails only on advisories
// that are not covered by the allowlist below. An allowlist entry names the *root cause*
// package; npm also reports each of its ancestors as vulnerable, and those are tolerated
// automatically as long as they carry no advisory of their own.
//
// Usage: npm run audit:gate  [-- --include-dev]

import { spawnSync } from 'node:child_process';

type Advisory = { title?: string; github_advisory_id?: string };
type Vuln = {
  name: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  range: string;
  /** Strings are other vulnerable packages this one inherits from; objects are its own advisories. */
  via: Array<string | Advisory>;
};

type AllowlistEntry = {
  /** Package name as it appears in `npm audit --json` output. */
  name: string;
  /** Highest severity tolerated for this package. */
  severity: 'low' | 'moderate' | 'high' | 'critical';
  /** Why it is tolerated, and what would make it fixable. */
  reason: string;
};

const ALLOWLIST: AllowlistEntry[] = [
  {
    name: 'deepmerge',
    severity: 'low',
    reason:
      'Prototype-pollution advisory reached through @sveltejs/vite-plugin-svelte -> ' +
      '@astrojs/svelte (npm reports all three; deepmerge is the only one with an advisory of its ' +
      'own). No patched release exists upstream, and npm\'s only remediation downgrades ' +
      '@astrojs/svelte to 0.1.2. Build-time tooling, not shipped code. Re-check when ' +
      '@sveltejs/vite-plugin-svelte drops deepmerge or ships a fixed release.',
  },
  {
    name: 'picomatch',
    severity: 'high',
    reason:
      'GHSA-fc5q-39xc-vjpf - ReDoS in picomatch\'s glob matcher (the advisory covers <=4.0.7, and '
      + 'npm\'s only remediation for the cone is a semver-major upgrade of astro, @measured 2026-11-17 '
      + 'by `npm audit --json --omit=dev`: `fixAvailable` is `{astro 5.3.0, isSemVerMajor: true}`). '
      + 'This is the ONLY own advisory in the cone: @measured 2026-11-17 from the same JSON that 13 '
      + 'packages report `via` strings only - astro 5.3.0 -> vite/tinyglobby/fdir and @parcel/watcher '
      + '-> anymatch inherit it, and every one of those names is build-time tooling. Shipped bytes '
      + 'were measured with `grep -rl <name> dist | wc -l` = **0** for picomatch, tinyglobby, fdir, '
      + 'anymatch, parcel, watcher and unstorage against the built artifact, so none of this code '
      + 'reaches a page or the Worker. Re-check when astro ships a release whose picomatch is >4.0.7, '
      + 'and re-check the cone (not this entry) if a NEW advisory lands on a shipped runtime package.',
  },
  {
    name: 'css-what',
    severity: 'moderate',
    reason:
      'Three own advisories (GHSA-4x64-245j-54h4 scope-escape, GHSA-2xp8-p559-r942 and GHSA-9j36-46c5-8qff '
      + 'parser/serializer stack overflow), range <8.1.0. npm\'s only remediation is a semver-major downgrade '
      + 'of the whole cone (astro 5.15.9, @measured 2026-12-10 by `npm audit --json --omit=dev`); no patched '
      + 'release exists. css-what is reached only through css-select -> svgo -> astro, i.e. the build-time '
      + 'compiler and image pipeline: @measured 2026-12-10 `grep -rl css-what dist | wc -l` = 0, so none of '
      + 'this code reaches a page or the Worker. Re-check when css-what ships 8.1.0 and the cone follows, or '
      + 'when a css-what byte appears in dist.',
  },
  {
    name: 'css-select',
    severity: 'high',
    reason:
      'Inherits the css-what and domutils advisories (via: ["css-what", "domutils"] @measured 2026-12-23 by '
      + '`npm audit --json --omit=dev`: range <=6.0.0, severity high via domutils); no own advisory, no patched '
      + 'release short of the semver-major cone downgrade to astro 5.15.9. Build-time only: '
      + '`grep -rl css-select dist | wc -l` = 0 @measured 2026-12-23. Re-check with the css-what and domutils entries.',
  },
  {
    name: 'domutils',
    severity: 'high',
    reason:
      'Own advisories (GHSA sources 1254456: deeply nested / wide documents cause quadratic CPU or stack '
      + 'overflow in find(), removeSubsets() and text extraction), range <=4.0.2, installed 3.2.2. Reached only '
      + 'through css-select -> svgo -> astro, the build-time compiler and image pipeline: '
      + '`grep -rl domutils dist | wc -l` = 0 @measured 2026-12-23, so none of this code reaches a page or the '
      + 'Worker. npm\'s only remediation is the semver-major downgrade to astro 5.15.9. Re-check when astro '
      + 'ships a release whose cone carries domutils >4.0.2.',
  },
  {
    name: 'postcss-selector-parser',
    severity: 'moderate',
    reason:
      'Own advisory (GHSA source 1254467: quadratic complexity in selector parsing allows CPU exhaustion), '
      + 'range 4.0.0-rc.0 - 6.1.5, installed 6.1.5. Reached only through @tailwindcss/typography -> the '
      + 'Tailwind v4 build-time CSS compiler (@plugin in src/styles/global.css): '
      + '`grep -rl postcss-selector-parser dist | wc -l` = 0 @measured 2026-12-23, so none of this code ships. '
      + 'npm\'s only remediation is the semver-major downgrade to @tailwindcss/typography 0.5.4. Re-check '
      + 'when typography ships a release whose cone carries postcss-selector-parser >6.1.5.',
  },
  {
    name: '@tailwindcss/typography',
    severity: 'moderate',
    reason:
      'Inherits the postcss-selector-parser advisory (via: ["postcss-selector-parser"] @measured 2026-12-23); '
      + 'no own advisory, no patched release short of the semver-major downgrade to 0.5.4. Build-time CSS '
      + 'compiler only (@plugin in src/styles/global.css): `grep -rl @tailwindcss/typography dist | wc -l` = 0 '
      + '@measured 2026-12-23. Re-check with the postcss-selector-parser entry.',
  },
  {
    name: 'svgo',
    severity: 'moderate',
    reason:
      'Inherits css-select -> css-what (via chain); svgo is Astro\'s build-time SVG optimizer. @measured '
      + '2026-12-10 `grep -rl svgo dist | wc -l` = 0. Re-check with the css-what entry.',
  },
  {
    name: 'astro',
    severity: 'moderate',
    reason:
      'Inherits svgo (via: ["svgo"]); the cone root is css-what, build-time. npm\'s only remediation is the '
      + 'semver-major downgrade to 5.15.9 from 7.4.12 (@measured 2026-12-10). Re-check when astro ships a '
      + 'release whose cone carries no css-what advisory.',
  },
  {
    name: '@astrojs/cloudflare',
    severity: 'moderate',
    reason:
      'Inherits astro (via: ["astro"]); no own advisory, no patched release short of the semver-major cone '
      + 'downgrade. The adapter ships the Worker entry, which is build output, not this package\'s code: the '
      + 'advisory cone (css-what) measures 0 bytes in dist. Re-check with the astro entry.',
  },
  {
    name: '@astrojs/svelte',
    severity: 'moderate',
    reason:
      'Inherits astro (via: ["astro"]); no own advisory, no patched release short of the semver-major cone '
      + 'downgrade. Re-check with the astro entry.',
  },
];

const RANK: Record<string, number> = { low: 1, moderate: 2, high: 3, critical: 4 };

const includeDev = process.argv.includes('--include-dev');
const result = spawnSync('npm', ['audit', '--json', ...(includeDev ? [] : ['--omit=dev'])], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
});

let vulns: Record<string, Vuln> = {};
try {
  const parsed = JSON.parse(result.stdout) as { vulnerabilities?: Record<string, Vuln> };
  vulns = parsed.vulnerabilities ?? {};
} catch {
  console.error('Could not parse `npm audit --json` output:\n', result.stdout || result.stderr);
  process.exit(2);
}

const ownAdvisories = (v: Vuln) => v.via.filter((x): x is Advisory => typeof x !== 'string');
const inheritedFrom = (v: Vuln) => v.via.filter((x): x is string => typeof x === 'string');

/** True when every advisory in this package's dependency cone is allowlisted. */
function tolerated(name: string, seen: Set<string>): boolean {
  const v = vulns[name];
  if (!v) return true; // not itself reported as vulnerable
  if (seen.has(name)) return true; // cycle guard

  seen.add(name);

  if (ownAdvisories(v).length > 0) {
    const entry = ALLOWLIST.find((a) => a.name === name);
    if (!entry || RANK[v.severity] > RANK[entry.severity]) return false;
  }

  return inheritedFrom(v).every((dep) => tolerated(dep, seen));
}

const names = Object.keys(vulns);
const unexpected = names.filter((name) => !tolerated(name, new Set()));

console.log(`audit scope: ${includeDev ? 'prod + dev' : 'prod (--omit=dev)'}`);
console.log(`${names.length} package(s) reported vulnerable`);

for (const entry of ALLOWLIST) {
  const present = Boolean(vulns[entry.name]);
  console.log(
    `  ${present ? 'tolerated' : 'no longer present'}: ${entry.name} (<= ${entry.severity}) - ${entry.reason}`,
  );
}

for (const name of names) {
  if (tolerated(name, new Set()) && ownAdvisories(vulns[name]).length === 0) {
    console.log(`  tolerated via dependency chain: ${name} (${vulns[name].severity})`);
  }
}

if (unexpected.length > 0) {
  console.error(`\n${unexpected.length} vulnerable package(s) not covered by the allowlist:`);
  for (const name of unexpected) {
    const advisories = ownAdvisories(vulns[name]);
    console.error(`  ${name}: ${vulns[name].severity} (${vulns[name].range})`);
    for (const advisory of advisories) {
      console.error(`    ${advisory.github_advisory_id ?? 'advisory'}: ${advisory.title ?? ''}`);
    }
  }
  console.error('\nFix by upgrading, or add a justified entry to ALLOWLIST in scripts/audit-gate.ts.');
  process.exit(1);
}

console.log('\naudit gate passed.');
