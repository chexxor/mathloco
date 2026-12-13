#!/usr/bin/env node
// component-inventory.mjs — the component census, GENERATED instead of hand-compiled.
//
//   node design/component-inventory.mjs            # regenerate design/component-inventory.json
//   node design/component-inventory.mjs --show     # the record to stdout, write nothing
//
// WHY THIS EXISTS (the component-composition report of 2026-12-13, §8 recommendation 1). The report's §5
// census — 22 components, one props count each — was hand-compiled, and the report says so in its own
// words: "a future session will re-do it by hand unless a script owns it". Hand-compiled means it was
// already wrong once: CallToAction.astro destructures ten props from Astro.props (id, role, href, label,
// srOnly, gloss, block, wrap, arrow, class) and is called with props from three sites, yet the report's
// table reads "0 props — no Props in file", because the census read interfaces and this file declares no
// `type Props`. The generated record is what the source says right now; scripts/check-component-inventory.mjs
// is the gate that fails when the two disagree, in the copy-index pattern (design/copy-index.mjs generates,
// the gate re-derives and compares).
//
// WHAT A ROW HOLDS:
//   name       — the file name without extension; the tag callers write.
//   file       — its path under src/.
//   kind       — 'astro' or 'svelte'.
//   props      — the props surface, in source order: the names destructured from `Astro.props` (astro) or
//                `$props()` (svelte), plus any `Astro.props.X` property access, de-duplicated. A renamed
//                binding (`class: className`) is recorded under its EXTERNAL name — what a caller writes.
//                Comments never reach the surface: the frontmatter/script region is comment-stripped
//                (string-aware) before any parse.
//   restSpread — true when the destructuring carries `...rest` (CallToAction does: the surface is the
//                named props PLUS whatever the element spreads, so the list is a floor, not a ceiling).
//   callSites  — every other src/ .astro/.svelte file that opens a `<Name` tag, as `file:line`, sorted.
//                HTML comments (`<!-- -->`, `{/* */}`) are stripped first: a comment quoting a call site is
//                not a call site (Schedule.astro's frontmatter note names `<SignUpLinks …>` in prose).
//
// The record is DETERMINISTIC — no timestamps, no machine paths — so a regeneration that changes nothing
// in src/ writes nothing that git can see, and the drift gate compares bytes, not excuses.
//
// The props count is also the number the research's 7–8 threshold (report [S3]) reads: an inventory row
// over the bar is how the next F-1-class finding surfaces at generation time instead of at review.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const COMPONENTS_DIR = join(ROOT, 'src', 'components');
const SRC_DIR = join(ROOT, 'src');
const OUT = join(HERE, 'component-inventory.json');

/** The comment forms that can quote a call site or a prop declaration in prose. Newlines are KEPT: a
 *  comment spanning N lines becomes N blank lines, so every `file:line` below stays the line it names. */
export const stripMarkupComments = (text) =>
  text
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/\{\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));

/** String-aware removal of `/* *​/` blocks and `//` lines — for the frontmatter/script region only,
 *  where there are no HTML attributes for a URL's `//` to hide in. Template literals included. */
export const stripJsComments = (source) => {
  let out = '';
  let i = 0;
  let state = 'code'; // code | line | block | sq | dq | tpl
  while (i < source.length) {
    const two = source.slice(i, i + 2);
    const three = source.slice(i, i + 3);
    if (state === 'code') {
      if (two === '/*') { state = 'block'; i += 2; continue; }
      if (two === '//') { state = 'line'; i += 2; continue; }
      if (source[i] === "'") { state = 'sq'; out += source[i++]; continue; }
      if (source[i] === '"') { state = 'dq'; out += source[i++]; continue; }
      if (source[i] === '`') { state = 'tpl'; out += source[i++]; continue; }
      out += source[i++];
      continue;
    }
    if (state === 'line') {
      if (source[i] === '\n') { state = 'code'; out += '\n'; }
      i++;
      continue;
    }
    if (state === 'block') {
      if (two === '*/') { state = 'code'; i += 2; continue; }
      if (source[i] === '\n') out += '\n'; // keep the line count honest
      i++;
      continue;
    }
    // inside a string: honor escapes, end at the matching quote
    const q = state === 'sq' ? "'" : state === 'dq' ? '"' : '`';
    if (source[i] === '\\') { out += source.slice(i, i + 2); i += 2; continue; }
    if (source[i] === q) { state = 'code'; }
    out += source[i++];
  }
  return out;
};

/** The region props can be declared in: astro frontmatter, or a svelte <script> block. */
const propsRegion = (source, kind) => {
  if (kind === 'svelte') {
    const m = /<script[^>]*>([\s\S]*?)<\/script>/.exec(source);
    return m ? m[1] : '';
  }
  const lines = source.split('\n');
  if (lines[0]?.trim() !== '---') return '';
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') return lines.slice(1, i).join('\n');
  }
  return '';
};

/** Split a destructuring body on top-level commas (depth- and string-aware). */
const splitEntries = (body) => {
  const parts = [];
  let depth = 0, cur = '', quote = null;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) {
      cur += c;
      if (c === '\\') { cur += body[++i] ?? ''; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; cur += c; continue; }
    if ('{(['.includes(c)) { depth++; cur += c; continue; }
    if ('})]'.includes(c)) { depth--; cur += c; continue; }
    if (c === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
};

/** One destructuring entry -> its EXTERNAL prop name, or null for `...rest`. Throws on anything else,
 *  because a shape this parser cannot read is a defect the record must not paper over. */
const entryName = (entry) => {
  if (entry.startsWith('...')) return null; // rest spread — counted in restSpread, not in the list
  // strip the default first: a top-level `=` ends the name part; defaults can contain `:` (ternaries,
  // object literals) and commas are already handled by the caller.
  let depth = 0, quote = null, nameEnd = entry.length;
  for (let i = 0; i < entry.length; i++) {
    const c = entry[i];
    if (quote) { if (c === '\\') { i++; continue; } if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if ('{(['.includes(c)) { depth++; continue; }
    if ('})]'.includes(c)) { depth--; continue; }
    if (depth === 0 && (c === '=' || c === ':')) { nameEnd = i; break; }
  }
  const name = entry.slice(0, nameEnd).trim();
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw new Error(`unparsed prop entry: ${JSON.stringify(entry)}`);
  return name;
};

/** The props surface of one component file. Pure over the source text, so the selftest can plant. */
export const parseProps = (source, kind) => {
  const region = stripJsComments(propsRegion(source, kind));
  // Property reads can sit in the MARKUP too (PhotoSlot reads `Astro.props.provenance` in a figcaption),
  // so for astro the access scan runs over the whole file: markup comments stripped first, then JS
  // comments (string-aware, so a URL's `//` inside an attribute is never a comment).
  const accessRegion = kind === 'svelte' ? region : stripJsComments(stripMarkupComments(source));
  const names = [];
  let restSpread = false;
  const add = (name) => { if (name && !names.includes(name)) names.push(name); };

  // 1. destructuring: `const { … } = Astro.props;` and `let { … } = $props();`
  const declRe = kind === 'svelte' ? /=\s*\$props\(\)/g : /=\s*Astro\.props\b/g;
  let m;
  while ((m = declRe.exec(region)) !== null) {
    // Walk backwards from the `=` to the `{` that opens the destructuring. Going backwards the FIRST
    // `}` met is the destructuring's own closing brace (nothing sits between it and the `=`), so the
    // opening brace is the first `{` met once exactly one unmatched `}` has been passed: deeper
    // (an inner object default) decrements, shallower cannot happen in valid code.
    let depth = 0, open = -1;
    for (let i = m.index - 1; i >= 0; i--) {
      const c = region[i];
      if (c === '}') depth++;
      else if (c === '{') { if (depth === 1) { open = i; break; } if (depth > 1) depth--; }
    }
    if (open === -1) continue;
    // The brace must belong to a declaration: `const { … }` / `let { … }` / `var { … }`. Without this
    // guard a plain `const given = Astro.props.platforms` (PlatformMarks) walks backwards past its own
    // statement and harvests the `import { MARKS, markId }` braces above it as props.
    if (!/(const|let|var)\s*$/.test(region.slice(0, open))) continue;
    // Match the opening brace forward (quote-aware) to its closing one; the body is between them.
    let d = 1, quote = null, close = -1;
    for (let i = open + 1; i < m.index; i++) {
      const c = region[i];
      if (quote) { if (c === '\\') { i++; continue; } if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
      if (c === '{') d++;
      else if (c === '}') { d--; if (d === 0) { close = i; break; } }
    }
    if (close === -1) continue;
    const body = region.slice(open + 1, close);
    for (const entry of splitEntries(body)) {
      const name = entryName(entry);
      if (name === null) restSpread = true;
      else add(name);
    }
  }

  // 2. property access: `Astro.props.liveClock` (Navigation, PhotoSlot's extras, PlatformMarks)
  const accRe = /Astro\.props\.([A-Za-z_$][\w$]*)/g;
  while ((m = accRe.exec(accessRegion)) !== null) add(m[1]);

  return { props: names, restSpread };
};

/** Every file under src/ that can carry a call site. */
const callSiteFiles = () => {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return walk(p);
      return /\.(astro|svelte)$/.test(e.name) ? [p] : [];
    });
  return walk(SRC_DIR);
};

/** Where `<Name` opens, in every src file except the component's own, comments stripped (markup forms AND
 *  frontmatter JS comments — a note quoting `<SignUpLinks …>` in prose is not a call site). */
const findCallSites = (name, selfFile, files) => {
  const re = new RegExp(`<${name}(?![A-Za-z0-9_$])`, 'g');
  const sites = [];
  for (const file of files) {
    if (file === selfFile) continue;
    const text = stripJsComments(stripMarkupComments(readFileSync(file, 'utf8')));
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      if (re.test(lines[i])) sites.push(`${relative(ROOT, file)}:${i + 1}`);
    }
  }
  return sites.sort();
};

/** The whole record. Pure over the tree's source files, which is what makes the gate's comparison honest. */
export const inventory = () => {
  const files = callSiteFiles();
  const componentFiles = readdirSync(COMPONENTS_DIR)
    .filter((f) => /\.(astro|svelte)$/.test(f))
    .sort();
  const components = componentFiles.map((f) => {
    const abs = join(COMPONENTS_DIR, f);
    const source = readFileSync(abs, 'utf8');
    const kind = f.endsWith('.svelte') ? 'svelte' : 'astro';
    const { props, restSpread } = parseProps(source, kind);
    return {
      name: f.replace(/\.(astro|svelte)$/, ''),
      file: `src/components/${f}`,
      kind,
      props,
      restSpread,
      callSites: findCallSites(f.replace(/\.(astro|svelte)$/, ''), abs, files),
    };
  });
  return {
    rule: 'The component inventory: one row per component under src/components/, carrying its props surface (source order, external names, comments and frontmatter prose excluded) and every call site that opens its tag. GENERATED from the source — hand edits are drift; scripts/check-component-inventory.mjs fails the disagreement in both directions, and the props count is where the research\u2019s 7\u20138 prop threshold (component-composition report §5 [S3], finding F-1) is read.',
    gate: 'npm run check:component-inventory',
    howToRegenerate: 'node design/component-inventory.mjs',
    generatedBy: 'design/component-inventory.mjs',
    components,
  };
};

/** Pure verdict: the tracked record against a freshly generated one. The selftest plants here, in memory. */
export const verdict = (tracked, generated) => {
  const findings = [];
  if (!tracked) return ['inventory-missing: design/component-inventory.json does not exist - run node design/component-inventory.mjs and commit the record it writes'];
  if (!generated || !Array.isArray(generated.components) || generated.components.length === 0) {
    return ['inventory-empty-generator: the generator found no components under src/components/ - a parser that matches nothing cannot be trusted green (the denominator guard)'];
  }
  const byName = (rows) => Object.fromEntries((rows ?? []).map((r) => [r.name, r]));
  const t = byName(tracked.components);
  const g = byName(generated.components);
  for (const name of Object.keys(g)) {
    if (!t[name]) { findings.push(`inventory-missing-component: ${name} is in src/components/ and the record has no row for it - regenerate`); continue; }
    const tp = t[name].props ?? [], gp = g[name].props ?? [];
    const added = gp.filter((p) => !tp.includes(p));
    const removed = tp.filter((p) => !gp.includes(p));
    if (added.length || removed.length) {
      findings.push(`props-drift: ${name} - record says [${tp.join(', ')}], source says [${gp.join(', ')}]${added.length ? ` (source adds ${added.join(', ')})` : ''}${removed.length ? ` (source dropped ${removed.join(', ')})` : ''} - regenerate`);
    }
    if (Boolean(t[name].restSpread) !== Boolean(g[name].restSpread)) {
      findings.push(`props-drift: ${name} - the rest-spread flag disagrees (record ${t[name].restSpread}, source ${g[name].restSpread}) - regenerate`);
    }
    const tc = (t[name].callSites ?? []).join(' '), gc = (g[name].callSites ?? []).join(' ');
    if (tc !== gc) {
      findings.push(`callsite-drift: ${name} - record lists [${(t[name].callSites ?? []).join(', ') || 'none'}], source lists [${(g[name].callSites ?? []).join(', ') || 'none'}] - regenerate`);
    }
  }
  for (const name of Object.keys(t)) {
    if (!g[name]) findings.push(`inventory-stale-component: the record has a row for ${name}, but src/components/ no longer holds it - regenerate`);
  }
  return findings;
};

// --- CLI ---------------------------------------------------------------------------------------------
const main = () => {
  const show = process.argv.includes('--show');
  const record = inventory();
  if (show) {
    console.log(JSON.stringify(record, null, 1));
  } else {
    writeFileSync(OUT, `${JSON.stringify(record, null, 1)}\n`);
    console.log(`component-inventory: ${record.components.length} components -> design/component-inventory.json`);
  }
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();