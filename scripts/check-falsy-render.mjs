#!/usr/bin/env node
// check:falsy-render — a template guard must COMPARE, not just test, or Astro paints the number.
//
//   npm run check:falsy-render            # over src/**/*.astro
//   npm run check:falsy-render:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-falsy-render.mjs --show   # print every markup guard in src/ and how it tests
//
// WHY (the operator's ask of 2026-12-08: "I see a stray '0' in a few places on the /dates page").
// Astro's render step skips `null`, `undefined`, `false` and `''`. It does **not** skip `0`. A guard that tests a
// number therefore paints that number as text: `{items.length && <Row/>}` with an empty list paints a literal `0`
// where the markup was supposed to be silent. `grep -rn "\.length &&" src/` found four such guards
// @measured 2026-12-08 (Linux native, Node v24.22.1) and the render snapshot showed two of them firing on
// `/dates`: `…<li data-surface="row" data-date="2026-12-19" data-event-card …>0<div class="rounded-card…` (a `0`
// at the top of a date row) and `…can still claim it. -->0<!-- One standing row per page…` (a `0` between the
// band's comments). Both lists were empty *by design* — `spriteFor` claims one glyph set per render, `splitPaths`
// dedups the exits a band already owns — so the defect was not the empty list, it was the guard's shape. The fix
// is the shape this repo already writes elsewhere (`Schedule.astro`: `{items.length > 0 && (}`); this gate is what
// stops the shape coming back, and `check:stray-number` is the artifact half that catches a number painted by any
// other route to the same bug. (**S216**, **D612**.)
//
// Why a source gate and not only an artifact gate: the artifact half sees only the number a build produced, for
// the clock and the data that build happened to have. A guard whose list is empty only in a calendar state nobody
// is looking at is invisible there, while the shape is visible in the file for 0.02s before anyone builds (D118).
//
// What FAILS (in the template region of a `.astro`, comments and string literals blanked first):
//   length-guard    `<expr>.length && markup` (also `.size`) - the shipped defect, verbatim
//   numeric-guard   `{name && markup}` where this file's frontmatter bound `name` to a number (a `.length`,
//                   `Number(...)`, `parseInt(...)`, `Math.*` or a numeric literal) - the same bug wearing a
//                   variable's clothes
// What stays SILENT (each is a control in the selftest): `{x.length > 0 && …}`, `{x.length === 0 && …}`, a guard
// on a string or object, a ternary, a comment quoting the defect (`PlatformMarks.astro`'s fix note quotes it in
// the shipped tree), the shape inside a quoted string, a number painted as DATA (`{n} threads`), a name this file
// assigns both a number and a non-number (the gate refuses to guess), and a `.mjs`/`.ts` file - in JS
// `list.length && …` is a boolean expression, and only a template paints.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const show = args.includes('--show');

/** Byte ranges of comments and string literals, blanked to spaces (newlines kept, so line numbers survive).
 *  Mirrors `scripts/check-probe-paths.mjs`'s scanner for the same reason: a detector that cannot tell data from
 *  code reds the set on its own fixture (D496 §j). `://` is a URL, not a comment. */
function blankNonCode(text) {
  const out = text.split('');
  const blank = (s, e) => { for (let i = s; i < e && i < out.length; i++) if (out[i] !== '\n') out[i] = ' '; };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/' && text[i - 1] !== '/') { const s = i; while (i < text.length && text[i] !== '\n') i++; blank(s, i); continue; }
    if (c === '/' && text[i + 1] === '*') { const s = i; const e = text.indexOf('*/', i + 2); i = e < 0 ? text.length : e + 2; blank(s, i); continue; }
    if (c === "'" || c === '"' || c === '`') {
      const start = i++;
      while (i < text.length) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === c) { i++; break; }
        if (c === '`' && text[i] === '$' && text[i + 1] === '{') { let d = 1; i += 2; while (i < text.length && d) { if (text[i] === '{') d++; else if (text[i] === '}') d--; i++; } continue; }
        if (text[i] === '\n' && c !== '`') break;   // an unterminated quote on one line is not a region to blank
        i++;
      }
      blank(start, i);
      continue;
    }
    i++;
  }
  return out.join('');
}

/** Split an .astro into {frontmatter, template, templateStart}. The fence is a line that is exactly `---`; a file
 *  with fewer than two fences has no frontmatter and its whole body is template. */
function splitAstro(src) {
  const lines = src.split('\n');
  const fences = [];
  for (let i = 0; i < lines.length; i++) if (/^---[ \t]*$/.test(lines[i])) fences.push(i);
  if (fences.length < 2) return { frontmatter: '', templateStart: 1, template: src };
  return {
    frontmatter: lines.slice(fences[0] + 1, fences[1]).join('\n'),
    templateStart: fences[1] + 2,
    template: lines.slice(fences[1] + 1).join('\n'),
  };
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const snippetAt = (text, index, len = 48) => text.slice(index, index + len).split('\n')[0].trim();

/** Is this right-hand side a number, as far as this file says? */
const numericRhs = (r) =>
  /\.(length|size)\b/.test(r) ||
  /^-?\d+(\.\d+)?$/.test(r) ||
  /(^|[^\w.])(Number|parseInt|parseFloat|Math)\s*\./.test(r);

/** Names this file binds to a number. Re-assignment counts. A name bound to anything else anywhere in the file is
 *  dropped rather than guessed at - the gate is allowed to be silent about a name it cannot read. */
function numericNames(frontmatter) {
  const fm = blankNonCode(frontmatter);
  const num = new Set();
  const unnum = new Set();
  const any = /([A-Za-z_$][\w$]*)\s*=(?!=)\s*([^\n;]*)/g;
  let m;
  while ((m = any.exec(fm))) {
    const name = m[1], rhs = m[2].trim();
    if (!rhs) continue;
    if (numericRhs(rhs)) num.add(name); else unnum.add(name);
  }
  for (const n of unnum) num.delete(n);
  return num;
}

/** Every markup guard in a template, for `--show`: how each one tests what it is guarding. */
function guardsIn(template, templateStart = 1) {
  const clean = blankNonCode(template);
  const out = [];
  const re = /\{[^{}()]{0,60}?\.(length|size)[^{}]{0,20}?(&&|\|\||\?)/g;
  let m;
  while ((m = re.exec(clean))) out.push({ line: lineOf(template, m.index) + templateStart - 1, text: snippetAt(template, m.index, 70) });
  return out;
}

/** Pure verdict over {path, src} records, so the selftest plants in memory and never touches the disk. */
function verdict(files) {
  const fail = [];
  for (const f of files) {
    const { frontmatter, templateStart, template } = splitAstro(f.src);
    const clean = blankNonCode(template);

    // R1 length-guard: a `.length` / `.size` tested rather than compared, with markup to its right.
    const re = /([A-Za-z_$][\w$.<>()[\]+*-]*?)\.(length|size)\s*&&\s*(?=[<(])/g;
    let m;
    while ((m = re.exec(clean))) {
      const line = lineOf(template, m.index) + templateStart - 1;
      fail.push(
        `${f.path}:${line}: ${snippetAt(clean, m.index)} - a bare \`.${m[2]} && markup\` guard paints the number ` +
        `when the list is empty (Astro skips null, undefined, false and '' but RENDERS 0). Write ` +
        `\`.${m[2]} > 0 &&\` (**S216**, **D612**).`
      );
    }

    // R2 numeric-guard: `{name && markup}` where `name` is a number in this file's own frontmatter.
    const nums = numericNames(frontmatter);
    if (nums.size) {
      const gre = new RegExp(`\\{\\s*(${[...nums].join('|')})\\s*(&&|\\|\\|)`, 'g');
      while ((m = gre.exec(clean))) {
        const line = lineOf(template, m.index) + templateStart - 1;
        const where = frontmatter.search(new RegExp(`(?:const|let|var)\\s+${m[1]}\\s*=`));
        fail.push(
          `${f.path}:${line}: {${m[1]} ${m[2]} markup} guards a NUMBER this file binds (${where >= 0 ? snippetAt(frontmatter, where, 56) : 'assigned in this file'}) ` +
          `- Astro paints 0 when it is 0. Write {${m[1]} > 0 && …} (**S216**, **D612**).`
        );
      }
    }
  }
  return fail;
}

/** Every .astro under src/, found by walking, not by a list a maintainer has to remember (D238). */
function astroSources(dir = 'src', out = []) {
  for (const e of readdirSync(root + dir, { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) astroSources(rel, out);
    else if (e.name.endsWith('.astro')) out.push({ path: rel, src: readFileSync(root + rel, 'utf8') });
  }
  return out;
}

function runGate() {
  const files = astroSources();
  if (files.length < 10) {
    console.error(`check:falsy-render: instrument-blind - the walk found ${files.length} .astro files under src/. A gate that reads no templates audits nothing; investigate the walk before believing a green run.`);
    return 2;
  }
  const fail = verdict(files);
  if (fail.length) {
    console.error(`check:falsy-render: ${fail.length} problem(s)`);
    for (const f of fail) console.error('  - ' + f);
    return 1;
  }
  const guards = files.reduce((n, f) => n + guardsIn(splitAstro(f.src).template).length, 0);
  console.log(
    `check:falsy-render: ok - ${files.length} .astro templates read, ${guards} length/size guards audited; none ` +
    `tests a number where it should compare one (comments and string literals blanked first, so a comment quoting ` +
    `the shape does not fire)`
  );
  return 0;
}

// Plantings mutate the strings the gate reads; the tree is never written. Every label must come back named.
const PLANTINGS = [
  ['PlatformMarks emits on a bare .length - the shipped defect, re-planted', (d) => d.map((f) => f.path.endsWith('PlatformMarks.astro')
    ? { ...f, src: f.src.replace('{marks.length > 0 && (', '{marks.length && (') } : f)],
  ['a card guard reverted to .length && ( a row paints 0 above its box', (d) => d.map((f) => f.path.endsWith('EventCard.astro')
    ? { ...f, src: f.src.replace('{sprite.length > 0 && <PlatformMarks', '{sprite.length && <PlatformMarks') } : f)],
  ['a standing-band guard that tests the number instead of comparing it', (d) => d.map((f) => f.path.endsWith('SignUpLinks.astro')
    ? { ...f, src: f.src.replace('{standingSprite.length > 0 && <PlatformMarks', '{standingSprite.length && <PlatformMarks') } : f)],
  ['.size tested instead of compared', (d) => [{ path: 'src/components/FixtureA.astro', src: '---\nconst q = Astro.props.q;\n---\n{q.size && <p>x</p>}\n' }, ...d]],
  ['a guard on a frontmatter number - the same bug wearing a variable', (d) => [{
    path: 'src/components/FixtureB.astro',
    src: '---\nconst rows = Astro.props.rows;\nconst hidden = rows.length;\n---\n{hidden && <p>hidden</p>}\n',
  }, ...d]],
  ['a literal 0 bound to a name and then guarded', (d) => [{
    path: 'src/components/FixtureC.astro',
    src: '---\nconst left = 0;\n---\n{left && <p>left</p>}\n',
  }, ...d]],
  ['a URL in the file does not desensitise the region after it', (d) => [{
    path: 'src/components/FixtureD.astro',
    src: '---\nconst href = "https://example.com/live";\nconst rows = Astro.props.rows;\n---\n<a href={href}>x</a>\n{rows.length && <p>x</p>}\n',
  }, ...d]],
];

const CONTROLS = [
  ['a block comment quoting the defect stays silent', (d) => d.map((f, i) => i === 0 ? { ...f, src: f.src + '\n{/* the shape that caused it was {items.length && (} and {marks.length && <Svg />} (**D612**) */}\n' } : f)],
  ['a frontmatter line comment quoting the defect stays silent', (d) => d.map((f, i) => i === 0 ? { ...f, src: f.src.replace(/^---\n/, '---\n// the old guard was rows.length && <Row/> (D612)\n') } : f)],
  ['the comparing guard stays silent', (d) => [{ path: 'src/components/FixtureE.astro', src: '---\nconst rows = Astro.props.rows;\n---\n{rows.length > 0 && <p>a</p>}\n{rows.length === 0 && <p>b</p>}\n' }, ...d]],
  ['a guard on a string, and a ternary, stay silent', (d) => [{ path: 'src/components/FixtureF.astro', src: '---\nconst title = Astro.props.title ?? "";\n---\n{title && <p>{title}</p>}\n{title ? <a href="/">x</a> : null}\n' }, ...d]],
  ['the shape inside a quoted string stays silent', (d) => [{ path: 'src/components/FixtureG.astro', src: '---\nconst note = "the old guard read {items.length && <Row/>}".slice(0, 5);\n---\n<p>{note}</p>\n' }, ...d]],
  ['a number painted as DATA stays silent', (d) => [{ path: 'src/components/FixtureH.astro', src: '---\nconst rows = Astro.props.rows;\nconst n = rows.length;\n---\n<p>{n} threads</p>\n' }, ...d]],
  ['a name bound to a number AND to a string is refused rather than guessed at', (d) => [{ path: 'src/components/FixtureI.astro', src: '---\nlet n = Astro.props.label;\nn = Astro.props.rows.length;\n---\n{n && <p>n</p>}\n' }, ...d]],
];

function runSelftest() {
  const base = astroSources();
  const shipped = verdict(base);
  if (shipped.length) {
    console.error('check:falsy-render:selftest: the real tree already fails the gate - fix it before trusting the selftest');
    for (const f of shipped) console.error('  - ' + f);
    return 1;
  }
  if (base.length < 10) { console.error(`check:falsy-render:selftest: the walker found ${base.length} .astro files - a rule cannot be proven over a set that small`); return 2; }

  let cases = 0, wrong = 0;
  for (const [label, mutate] of PLANTINGS) {
    cases++;
    const fail = verdict(mutate(base));
    if (fail.length) console.log(`  caught: ${label} -> ${fail[0]}`);
    else { wrong++; console.error(`  NOT caught: ${label}`); }
  }
  for (const [label, mutate] of CONTROLS) {
    cases++;
    const fail = verdict(mutate(base));
    if (fail.length) { wrong++; console.error(`  FALSE POSITIVE: ${label} -> ${fail[0]}`); }
    else console.log(`  silent: ${label}`);
  }
  // Scoping assertion: the denominator is templates. The same expression in a .mjs is a boolean, not a paint path.
  cases++;
  const scoped = verdict([...base, { path: 'src/lib/fake.mjs', src: 'const a = rows.length && "<p>x</p>";\n' }]);
  if (scoped.length) { wrong++; console.error(`  FALSE POSITIVE: a .mjs .length guard entered the findings (${scoped[0]})`); }
  else console.log('  silent: a .mjs `.length &&` is a boolean expression, not a paint path (scoping)');

  // Derivation assertion: the denominator is the walk, not a remembered list, and the planted fixtures still land
  // inside the scanned set (a planting outside the denominator measures nothing - the dead-anchor trap, D265).
  cases++;
  const planted = PLANTINGS[3][1](base).filter((f) => f.path.endsWith('.astro')).length;
  if (planted !== base.length + 1 || base.length < 20) {
    wrong++; console.error(`  DENOMINATOR: ${base.length} .astro files read, ${planted} after a fixture planting - the walk or the fixture is wrong`);
  } else console.log(`  denominator: ${base.length} .astro files read by the walk; a planted fixture lands inside it`);

  if (wrong) { console.error(`check:falsy-render:selftest: ${wrong} of ${cases} cases wrong`); return 1; }
  console.log(`check:falsy-render:selftest: ${cases} cases, 0 wrong (${PLANTINGS.length} plantings named, ${CONTROLS.length + 2} controls held) @measured ${new Date().toISOString().slice(0, 10)} by \`node scripts/check-falsy-render.mjs --selftest\` (Linux native, Node ${process.versions.node})`);
  return 0;
}

if (selftest) process.exit(runSelftest());
if (show) {
  for (const f of astroSources()) {
    const { templateStart, template } = splitAstro(f.src);
    for (const g of guardsIn(template, templateStart)) console.log(`${f.path}:${g.line}: ${g.text}`);
  }
  process.exit(0);
}
process.exit(runGate());
