#!/usr/bin/env node
// round25.mjs — the MS44 grill runner: every candidate treatment of the home page's sections, measured and
// photographed from the SAME load that made the number.
//
//   npm run round25            # measure; writes design/grill/round25/report.json
//   npm run round25:specimen   # the page the operator chooses from, built from that record
//
// Why this round exists: **D503 §c** ("do it") opened **MS44**, and `.notes/roadmap-home-sections.md` §C.1
// (**S119**) states the rule the item exists to enforce — one subject per section, the overflow control last,
// the club's history out of the topics section. That is a layout claim, so it gets priced in boxes, at the four
// widths the rig owns, before any `.astro` file is edited.
//
// Method, inherited from round 19 (the nearest ancestor that changes the page rather than the mark):
//   - a treatment is a byte delta on the SHIPPED built page, written into a copy under
//     `.design/tmp-round25/<id>-<frame>/`. Nothing here edits `dist/`: a measurement step must not mutate what
//     gets deployed (design/README.md).
//   - every class a row paints is checked against the BUILT sheet first and a class the scanner never emitted
//     THROWS (D110 / record 0018). So the variants are built from the vocabulary the site already ships —
//     `rounded-card` + `border-rule` + `bg-panel` for a card, `rounded-control` + `inset-shadow-rule` for a
//     control — and a treatment that needs a new utility is a real build change, not a specimen fiction.
//   - the boxes come from `design/grill/round25-measure.js` inside Firefox after the ratified faces settle, so
//     the card's height at 320 is the height the page makes and not a fallback's.
//   - the shot is firefox's own at the row's viewport and frame. A `sections` frame carries
//     `round25-prelude.js`, which hides everything ABOVE the topics section at parse time, because
//     `--screenshot` photographs the top of the page and a below-fold section would otherwise never appear in a
//     pixel. Hiding what is above a section does not move the section; it moves the frame. The record says
//     which frame a shot came from.
//   - the numbers in the stack affordance are COMPUTED, not typed: the count line is
//     `stackCount(scheduleWindow(events, todayInZone(tz)))` from `src/lib/event-window.mjs` over `data/events.json`,
//     the same call the hero and the nav chip make. A specimen that typed "2 more" would be a claim about a
//     schedule nobody read.
//
// The baseline row is `shipped`: the built home untouched, measured in both frames, so every delta is this
// item's cost alone.
import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFile } from 'node:child_process';
import { OPTIONS, WIDTHS } from './grill/round25-options.mjs';
import { distState, staleLine } from './dist-fresh.mjs';
import { scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';

const OUT = resolve('design/grill/round25/report.json');
const SCRATCH = resolve('.design/tmp-round25');
const DIST = resolve('dist/client');
const HERO_ATTR = 'data-surface="next-meeting"';
const TOPICS_ID = 'what-we-take-up';

const args = process.argv.slice(2);
if (args.includes('--clean')) { rmSync(SCRATCH, { recursive: true, force: true }); console.log(`cleaned ${SCRATCH}`); process.exit(0); }
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;

{
  const s = distState(process.cwd());
  if (!s.fresh && !s.allowed) { console.error(staleLine(s)); process.exit(1); }
}

const SHIPPED = (() => {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('round25: no dist/client/index.html — run npm run build first');
  return readFileSync(join(DIST, 'index.html'), 'utf8');
})();

// Every class a row paints must be in the built sheet, or the row paints nothing (D110). The sheet escapes
// variant prefixes (`sm\:flex`), and `:hover`-style suffixes follow the name, so names are read from the sheet
// with the backslashes stripped and matched as whole selectors.
const SHEET = readdirSync(resolve(DIST, '_astro')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(resolve(DIST, '_astro', f), 'utf8')).join('\n').replace(/\\/g, '');
const CLASS_SET = new Set([...SHEET.matchAll(/\.((?:[-\w:.%#])+)\s*[,{]/g)].map((m) => m[1]));
for (const o of OPTIONS) {
  for (const c of o.classes ?? []) {
    if (!CLASS_SET.has(c)) throw new Error(`round25: .${c} (named by row ${o.id}) is not in the built sheet — a row that names it paints nothing (D110). Either the treatment needs a real class in src/, or the row is inventing a look no build makes.`);
  }
}

// -------------------------------------------------- the real schedule behind the stack affordance
// The hero prints ONE date. How many does the club have booked that the hero does not print? That is what a
// stack affordance has to say, so it is computed from the same window the page already uses.
const SCHED = (() => {
  const data = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8'));
  const today = todayInZone('America/Chicago');
  const win = scheduleWindow(data.events, today);
  // Every open date the hero does not print: the ones in the window behind the shown one, plus the ones the
  // window and the cap leave out. hiddenHorizon + hiddenCap alone is NOT this number — today the window hides
  // nothing (0 + 0) while three open dates exist and the hero prints one of them. The gate asserts this formula.
  const stackCount = Math.max(0, win.shown.length - 1) + win.hiddenHorizon + win.hiddenCap;
  return {
    today,
    horizonEnd: win.horizonEnd,
    open: win.total,
    shown: win.shown.length,
    hiddenHorizon: win.hiddenHorizon,
    hiddenCap: win.hiddenCap,
    stackCount,
    shownDates: win.shown.map((r) => r.date ?? r.start),
  };
})();

// -------------------------------------------------- locating the parts of the built page
// Found by what they PRINT and by the handle they carry, never by a generated class: a transform that stops
// landing would otherwise silently price the shipped page twice and call the delta zero.
function rangeOf(html, attr) {
  const at = html.indexOf(attr);
  if (at < 0) throw new Error(`round25: the built page carries no ${attr} — the page moved and a transform that no longer lands would price a page that does not exist`);
  const open = html.lastIndexOf('<div', at);
  let depth = 1, i = open + 4;
  while (depth > 0) {
    const no = html.indexOf('<div', i);
    const nc = html.indexOf('</div>', i);
    if (nc < 0) throw new Error('round25: the block never closes');
    if (no >= 0 && no < nc) { depth++; i = no + 4; } else { depth--; i = nc + 6; }
  }
  return [open, i];
}
const sectionRange = (html, id) => {
  const at = html.indexOf(`aria-labelledby="${id}"`);
  if (at < 0) throw new Error(`round25: no section labelled ${id} in the built page`);
  const open = html.lastIndexOf('<section', at);
  const close = html.indexOf('</section>', at);
  if (close < 0) throw new Error(`round25: section ${id} never closes`);
  return [open, close + 10];
};
// The column a section's paragraphs live in: the widest div that holds them. Both topics and "How it works"
// carry a max-w-measure or a space-y column; the transform names the one it found in the record.
const cut = (html, re, what) => {
  const m = re.exec(html);
  if (!m) throw new Error(`round25: ${what} is not where this transform expects it in the built page — the page moved`);
  return [html.slice(0, m.index) + html.slice(m.index + m[0].length), m[0]];
};

// -------------------------------------------------- the hero's meeting block, as data
// The rail's words are DERIVED from the shipped sentence, so a variant cannot put a date on the page that the
// schedule does not carry: the shipped line reads
//   "Next meeting: Saturday, Dec 5 · 12:00 pm – 1:00 pm Central"
// and the rail splits that same string into a label, a day, and a time span.
function heroParts(block) {
  const date = /data-date="([^"]+)"/.exec(block)?.[1] ?? null;
  const when = /<p class="tabular-nums"><time datetime="[^"]*"><span class="([^"]*)">([^<]*)<\/span><\/time><\/p>/.exec(block);
  if (!when) throw new Error('round25: the hero\'s when-line is not where this transform expects it');
  const sentence = when[2];
  const [leftRaw, ...rest] = sentence.split(' · ');
  const label = leftRaw.startsWith('Next meeting:') ? 'Next meeting' : leftRaw.trim();
  const wide = leftRaw.replace(/^Next meeting:\s*/, '').trim();
  // The wide form is "Saturday, Dec 5". The rail's big line takes the day-and-month; the weekday keeps its own
  // label line. Derived from the shipped sentence, never retyped, so the specimen cannot put a date on the page
  // that the schedule does not carry.
  const bits = wide.split(', ');
  const weekday = bits.length > 1 ? bits[0] : '';
  const day = bits.length > 1 ? bits.slice(1).join(', ') : wide;
  const span = rest.join(' · ').trim();
  const paras = [...block.matchAll(/<p class="(mt-1[^"]*)">([^<]*)<\/p>/g)].map((m) => ({ cls: m[1], text: m[2] }));
  const copy = paras.filter((p) => !/tabular-nums/.test(p.cls));
  const stamp = paras.find((p) => /text-label/.test(p.cls)) ?? null;
  if (!copy.length) throw new Error('round25: the meeting block carries no venue or rhythm paragraph');
  return { date, label, weekday, day, wide, span, copy, stamp, whenCls: when[1] };
}

const railHtml = (p) => `<div data-event-rail class="shrink-0"><p class="text-label text-ink-3">${p.label}</p>${p.weekday ? `<p class="text-label text-ink-2">${p.weekday}</p>` : ''}<p class="text-display-2 text-ink tabular-nums">${p.day}</p><p class="text-label text-ink-2 tabular-nums">${p.span}</p></div>`;
const copyHtml = (p) => `<div data-event-copy class="flex-1">${p.copy.map((c) => `<p class="${c.cls}">${c.text}</p>`).join('')}${p.stamp ? `<p class="${p.stamp.cls}">${p.stamp.text}</p>` : ''}</div>`;

const stackHtml = (kind) => {
  const n = SCHED.stackCount;
  const words = `${n} more ${n === 1 ? 'date' : 'dates'} ${n === 1 ? 'is' : 'are'} booked past this one`;
  const count = `<p data-event-stack data-stack-kind="count" class="mt-2 text-label text-ink-3">${words}</p>`;
  const peek = '<div data-event-stack data-stack-kind="peek" class="-mt-2 ml-6 border border-rule rounded-card bg-tint py-2"></div>';
  if (kind === 'count') return count;
  if (kind === 'peek') return peek;
  if (kind === 'both') return peek + count;
  return '';
};

function rebuildHero(html, opt) {
  if (!opt.card && !opt.stack) return html;
  const [s, e] = rangeOf(html, HERO_ATTR);
  const block = html.slice(s, e);
  const p = heroParts(block);
  // flex-col by default, sm:flex-row from 640 up: the shipped sheet already ships both utilities, and the
  // first version of this round used `flex gap-6` at every width, which at the 320 floor left the copy zone
  // 96px wide inside a 276px block (@measured 2026-11-27, first subset). A card that squeezes its own copy is
  // not a card, so the responsive form is the one being priced.
  const cardCls = {
    plain: 'flex flex-col sm:flex-row gap-6 items-start',
    plate: 'border border-rule rounded-card bg-panel px-4 py-4 flex flex-col sm:flex-row gap-6 items-start',
    stamp: 'flex flex-col sm:flex-row gap-6 items-start',
  }[opt.card];
  if (!cardCls) throw new Error(`round25: row ${opt.id} names card treatment ${opt.card}, which this runner does not build`);
  const inner = opt.card === 'stamp'
    ? `<div class="bg-ink text-band-text px-4 py-2 rounded shrink-0">${railInner(p)}</div>${copyHtml(p)}`
    : `${railHtml(p)}${copyHtml(p)}`;
  const open = `<div ${HERO_ATTR} data-date="${p.date}" class="mt-6 sm:mt-8 max-w-measure">`;
  const next = `${open}<div class="${cardCls}">${inner}</div>${stackHtml(opt.stack)}</div>`;
  return html.slice(0, s) + next + html.slice(e);
}
// the stamp variant puts the rail's words inside the ink plate, so the plate owns the whole date object
const railInner = (p) => `<div data-event-rail class="shrink-0"><p class="text-label text-band-text">${p.label}</p>${p.weekday ? `<p class="text-label text-band-text">${p.weekday}</p>` : ''}<p class="text-display-2 text-band-text tabular-nums">${p.day}</p><p class="text-label text-band-text tabular-nums">${p.span}</p></div>`;

// -------------------------------------------------- the topics section: control weight and order
const CTA_P_RE = /<p class="mt-4 max-w-measure text-body leading-prose text-ink-2 font-body" data-cta-block="chat-page">[\s\S]*?<\/p>/;
const CTL_A_RE = /<a href="\/chat#threads" data-cta="chat-page" class="([^"]*)">/;
const FACT_RE = {
  host: /<p class="mt-4 max-w-measure text-body leading-prose text-ink-2 font-body">Ask for the host;[\s\S]*?<\/p>/,
  year: /<p class="mt-3 max-w-measure text-body leading-prose text-ink-2 font-body">The club&#39;s first year was 2019\.[\s\S]*?<\/p>/,
};
const CTL_CLASS = {
  inline: null,
  keyline: 'inline-block text-label font-semibold text-ink inset-shadow-rule rounded-control px-4 py-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
  block: 'w-full flex items-center justify-center px-8 py-4 text-label font-semibold rounded-control text-ink bg-paper inset-shadow-rule hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition',
};

function rebuildTopics(html, opt) {
  if (!opt.ctl && !opt.facts) return html;
  const [ss, se] = sectionRange(html, TOPICS_ID);
  let sec = html.slice(ss, se);
  let moved = null;
  [sec, moved] = cut(sec, CTA_P_RE, 'the "rest of the list" block');
  const kind = opt.ctl ?? 'inline';
  const cls = CTL_CLASS[kind];
  if (kind !== 'inline' && !cls) throw new Error(`round25: row ${opt.id} names control ${kind}`);
  let para = moved;
  if (cls) {
    para = para.replace(CTL_A_RE, (m, old) => m.replace(old, cls));
    if (!para.includes(cls)) throw new Error('round25: the control rewrite did not land — the anchor\'s class list changed since this file was written');
  }
  const facts = [];
  if (opt.facts === 'footer') {
    for (const k of ['host', 'year']) {
      let f;
      [sec, f] = cut(sec, FACT_RE[k], `the ${k} fact line`);
      facts.push(f.replace(/^<p class="[^"]*"/, '<p class="mt-1 text-micro leading-prose text-band-text"').replace(/ data-cta-block="[^"]*"/g, ''));
    }
  }
  // re-insert the control LAST inside the section's measure column, before the column closes.
  const colEnd = sec.lastIndexOf('</div></section>');
  if (colEnd < 0) throw new Error('round25: the topics section does not end where this transform expects');
  sec = sec.slice(0, colEnd) + para + sec.slice(colEnd);
  // E: the two club-fact lines leave the section ENTIRELY. The first version of this transform restyled them
  // and re-appended them inside the same section as a bordered tail, which both failed the row's own claim and
  // pushed the control off the end of the section — so a row named "facts to the closing block" measured a
  // section that still held the facts (@measured 2026-11-27, first full run: ctl position 4 of 5 on the
  // facts-footer and pick rows). A move that does not move is the exact failure this round exists to catch.
  let out = html.slice(0, ss) + sec + html.slice(se);
  if (facts.length) {
    const fAt = out.lastIndexOf('</footer>');
    if (fAt < 0) throw new Error('round25: the page has no closing block to receive the facts');
    const inner = out.lastIndexOf('</div>', fAt);
    if (inner < 0) throw new Error('round25: the closing block does not close where this transform expects');
    out = out.slice(0, inner) + `<div class="mt-4 border-t border-rule pt-2">${facts.join('')}</div>` + out.slice(inner);
  }
  return out;
}

// -------------------------------------------------- the no-syllabus paragraph's section
const SYL_RE = /<p class="mt-3 text-lede leading-prose text-ink-2 sm:mt-6 font-body">There is no syllabus[\s\S]*?<\/p>/;
function moveSyllabus(html, home) {
  if (!home) return html;
  let p;
  [html, p] = cut(html, SYL_RE, 'the "There is no syllabus" paragraph');
  if (home === 'topics') {
    const anchor = '<p class="mt-4 text-lede leading-prose text-ink-2 font-body">Threads that are open';
    const at = html.indexOf(anchor);
    if (at < 0) throw new Error('round25: the topics lede is not where this transform expects it');
    const end = html.indexOf('</p>', at) + 4;
    return html.slice(0, end) + p + html.slice(end);
  }
  if (home === 'when') {
    // the "How it works" column: its paragraphs are bare <p> inside a space-y column, which is the same
    // register the sentence already uses, so the move costs no restyling.
    const anchor = '<div class="mt-2 space-y-3 text-body leading-prose text-ink-2 font-body"><p>Walk in';
    const at = html.indexOf(anchor);
    if (at < 0) throw new Error('round25: the "How it works" column is not where this transform expects it');
    const end = html.indexOf('</div>', at);
    return html.slice(0, end) + p.replace(/ class="[^"]*"/, ' class="text-body leading-prose"') + html.slice(end);
  }
  if (home === 'footer') {
    const at = html.lastIndexOf('</footer>');
    const div = html.lastIndexOf('</div>', at);
    if (div < 0) throw new Error('round25: the closing block does not close where this transform expects');
    return html.slice(0, div) + p.replace(/ class="[^"]*"/, ' class="mt-4 text-lede leading-prose text-band-text"') + html.slice(div);
  }
  throw new Error(`round25: syllabus home ${home} is not a home this runner builds`);
}

function variantHtml(id) {
  const opt = OPTIONS.find((o) => o.id === id);
  if (!opt) throw new Error(`round25: no option ${id}`);
  let html = SHIPPED;
  html = moveSyllabus(html, opt.syl);
  html = rebuildHero(html, opt);
  html = rebuildTopics(html, opt);
  return html;
}

// -------------------------------------------------- the harness
const ATTEMPTS = Number(process.env.ROUND_ATTEMPTS || 2);
const PRELUDE = resolve('design/grill/round25-prelude.js');
// A row that does not get a photograph passes NO shot argument at all. Passing `null` as the positional writes a
// screenshot into the repo root under the literal filename `null` (@caught 2026-11-27: an untracked 323KB PNG
// named `null` appeared in `git status` from the baseline duplicate sample) — a probe must not leave a file in
// the tree it never intended to create.
const run = (dir, w, h, shot, frame) => new Promise((done) => {
  const argv = ['design/grill/dist-measure.mjs', dir, '/', 'design/grill/round25-measure.js', String(w), String(h), ...(shot ? [shot] : [])];
  if (frame === 'sections') argv.push('--prelude', PRELUDE);
  execFile(process.execPath, argv, { encoding: 'utf8', timeout: 180000, maxBuffer: 32 * 1024 * 1024 }, (err, out, stderr) => done({ err, out, stderr }));
});
async function measure(dir, w, h, shot, frame) {
  for (let n = 1; n <= ATTEMPTS; n++) {
    const r = await run(dir, w, h, shot, frame);
    const json = r.out ? r.out.slice(r.out.indexOf('{'), r.out.lastIndexOf('}') + 1) : '';
    if (json) { try { return { j: JSON.parse(json) }; } catch { } }
    if (n < ATTEMPTS) console.error(`  retry ${dir} @${w}`);
  }
  return { err: new Error('firefox never posted') };
}
async function pool(items, work, jobs = 3) {
  const out = new Array(items.length); let i = 0;
  const workers = [];
  for (let n = 0; n < Math.min(jobs, items.length); n++) workers.push((async () => { while (i < items.length) { const k = i++; out[k] = await work(items[k]); } })());
  await Promise.all(workers);
  return out;
}

const opts = ONLY ? OPTIONS.filter((o) => ONLY.includes(o.id)) : OPTIONS;
if (!opts.length) throw new Error(`round25: --only named no known row (known: ${OPTIONS.map((o) => o.id).join(', ')})`);
mkdirSync(SCRATCH, { recursive: true });
const jobs = [];
for (const o of opts) {
  for (const frame of o.frames ?? [o.frame ?? 'hero']) {
    const dir = join(SCRATCH, `${o.id}-${frame}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    cpSync(DIST, dir, { recursive: true });
    const html = variantHtml(o.id);
    writeFileSync(join(dir, 'index.html'), html, 'utf8');
    for (const x of WIDTHS) jobs.push({ id: o.id, frame, dir, w: x.w, h: x.h, shot: join(SCRATCH, `shot-${o.id}-${frame}-${x.w}.png`) });
  }
}
// The baseline is sampled twice: the page's TOTAL height repeats across loads of identical bytes (round 19
// measured a 60px spread on one build), so a page-height delta smaller than that spread is no evidence. The
// block boxes are stable, which is why they are the quoted delta.
const baseJobs = [];
for (const x of WIDTHS) baseJobs.push({ id: 'shipped', frame: 'hero', dir: join(SCRATCH, 'shipped-hero'), w: x.w, h: x.h, shot: null, dup: true });
const rows = await pool([...jobs, ...(opts.some((o) => o.id === 'shipped') ? baseJobs : [])], async (job) => {
  const r = await measure(job.dir, job.w, job.h, job.shot, job.frame);
  return r.j ? { ...job, at: r.j } : { ...job, error: `firefox never posted at ${job.w} (${job.frame})` };
}, 3);

const cell = (id, frame, w) => {
  const mine = rows.filter((r) => r.id === id && r.frame === frame && r.w === w && r.at);
  if (!mine.length) return rows.some((r) => r.id === id && r.frame === frame && r.w === w) ? { error: rows.find((r) => r.id === id && r.frame === frame && r.w === w).error } : null;
  const pick = mine.reduce((a, b) => (b.at.doc.height < a.at.doc.height ? b : a));
  const a = pick.at;
  return {
    doc: a.doc, pageHeights: mine.map((r) => r.at.doc.height),
    meeting: a.meeting, rail: a.rail, copy: a.copy, zoneOrder: a.zoneOrder, railLeftOfCopy: a.railLeftOfCopy,
    stack: a.stack ? { ...a.stack, kind: a.stackKind, text: a.stackText } : null,
    topicsSection: a.topicsSection, ctl: a.ctl, ctlStyle: a.ctlStyle, ctlTarget: a.ctlTarget,
    ctlIsLast: a.ctlIsLast, ctlPosition: a.ctlPosition, topicsLast: a.topicsLast, topicsKidCount: a.topicsKidCount,
    syl: a.syl, sylOwner: a.sylOwner,
    facts: a.facts,
    shot: mine.find((r) => r.shot)?.shot ?? null,
  };
};

const report = {
  measuredAt: new Date().toISOString(),
  ask: 'MS44 / S119: one subject per section on the home page — the meeting block as a two-zone card, what the stack costs, the topics control\u2019s weight and position, and which section owns the syllabus sentence and the club facts',
  widths: WIDTHS.map((x) => x.w),
  schedule: SCHED,
  notes: [
    'a row is a byte delta on the built home under .design/tmp-round25/, measured inside Firefox after the ratified faces settle; nothing here edits dist/',
    'the quoted delta is the BLOCK box, not the page height: the shipped page came in different total heights across loads of identical bytes, so pageHeights prints every sample and a page-height delta inside that spread is no evidence',
    'a sections shot carries round25-prelude.js, which hides everything above the topics section at parse time so a below-fold section appears in the frame; the boxes are measured on that same load and hiding above a section does not move it',
    'the stack count is computed from src/lib/event-window.mjs over data/events.json, not typed: stackCount = max(0, shown-1) + hiddenHorizon + hiddenCap, because the hero prints ONE date and the window today hides none while three open dates exist',
    'zone order is read from the markup (data-event-rail before data-event-copy) and from x, so an ordering rule can be asserted two ways',
    'these are probe copies: the data-event-rail / data-event-copy / data-event-stack handles exist in the specimen only until MS44 ships them for real',
  ],
  options: opts.map((o) => ({
    id: o.id, q: o.q, name: o.name, claim: o.claim,
    card: o.card ?? null, stack: o.stack ?? null, ctl: o.ctl ?? null, syl: o.syl ?? null, facts: o.facts ?? null,
    at: Object.fromEntries((o.frames ?? [o.frame ?? 'hero']).map((f) => [f, Object.fromEntries(WIDTHS.map((x) => [x.w, cell(o.id, f, x.w)]))])),
  })),
};
mkdirSync(resolve('design/grill/round25'), { recursive: true });
if (ONLY) {
  // A subset run writes to `.design/` scratch, never beside the tracked record (D486 / S121): a `report.json.subset`
  // next to the record is a second record a reader can mistake for the round's answer @caught 2026-11-27, when one
  // landed in the tracked directory from this round's own --only probe.
  const sub = resolve('.design/tmp-round25/report-subset.json');
  writeFileSync(sub, JSON.stringify(report, null, 1));
  console.log(`round25: subset run (${opts.map((o) => o.id).join(',')}) wrote ${sub} and left the tracked record at ${OUT} untouched`);
  process.exit(0);
}
writeFileSync(OUT, JSON.stringify(report, null, 1));

const bad = rows.filter((r) => r.error);
console.log(`round25 — ${opts.length} rows x ${WIDTHS.length} widths, ${bad.length ? `${bad.length} unmeasured` : 'all measured'} @measured ${new Date().toISOString().slice(0, 16)} by this runner (Linux native, Node ${process.version})`);
console.log(`schedule behind the stack: ${SCHED.open} open, hero prints ${SCHED.shownDates[0]}, stackCount ${SCHED.stackCount} (hiddenHorizon ${SCHED.hiddenHorizon}, hiddenCap ${SCHED.hiddenCap})`);
for (const o of opts) {
  for (const f of o.frames ?? [o.frame ?? 'hero']) {
    console.log(`  ${o.id.padEnd(14)} ${f.padEnd(9)} ${WIDTHS.map((x) => {
      const c = cell(o.id, f, x.w);
      if (!c || c.error) return `@${x.w} UNMEASURED`;
      const own = c.sylOwner ? (c.sylOwner.region?.label ?? `under ${c.sylOwner.under?.text ?? '?'}`) : '?';
      return `@${x.w} meet ${c.meeting?.w}x${c.meeting?.h} rail ${c.rail ? c.rail.w + 'x' + c.rail.h : '-'} ctl ${c.ctl ? c.ctl.w + 'x' + c.ctl.h + ' tgt ' + c.ctlTarget + (c.ctlIsLast ? ' LAST' : ' pos' + (c.ctlPosition + 1) + '/' + c.topicsKidCount) : '-'} syl ${c.syl ? c.syl.w + 'x' + c.syl.h + ' in ' + own : 'absent'} page ${c.doc?.height}`;
    }).join('  ')}`);
  }
}
console.log(`report: ${OUT}`);
