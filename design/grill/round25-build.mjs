#!/usr/bin/env node
// round25-build.mjs — the MS44 specimen: the page the operator chooses from, generated from
// design/grill/round25/report.json. `npm run round25:specimen`.
//
// Every number and every sentence on this page is a reading of that record, written by `npm run round25`. The
// builder throws rather than printing a blank or a guess: a specimen with an invented number is how a design
// round becomes a rumour.
//
// The photographs are the built page (the built sheet, the ratified faces) at the row's viewport, taken at
// load — so they are layout proof, not font proof (page-measure.mjs's note). A `sections` shot was taken with
// everything ABOVE the topics section hidden at parse time (round25-prelude.js) so a below-fold section appears
// in the frame at all; the boxes come from that same load and hiding above a section does not move it.
//
// This specimen page's own type and spacing are specimen-only: it loads no site CSS. Read colour and layout off
// the photographs, and read the numbers off the record.
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const REPORT = resolve('design/grill/round25/report.json');
const OUT = resolve('design/grill/round-25-home.html');

if (!existsSync(REPORT)) throw new Error(`round25-build: no ${REPORT} — run npm run round25 first`);
const R = JSON.parse(readFileSync(REPORT, 'utf8'));

const need = (v, what) => {
  if (v === undefined || v === null) throw new Error(`round25-build: the record carries no ${what} — the builder would have to invent it`);
  return v;
};
const WIDTHS = need(R.widths, 'widths');
const OPTS = need(R.options, 'options');
const SCHED = need(R.schedule, 'schedule');
if (!WIDTHS.length || !OPTS.length) throw new Error('round25-build: the record carries no rows or no widths');

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const b64 = (p) => (p && existsSync(p) ? readFileSync(p).toString('base64') : null);

// The photographs are CROPPED to the block the row changes. A full-page 1240x900 shot of a page whose hero card
// is 512x247 spends 90% of its bytes on a page the row did not touch, and 64 of them make the tracked specimen
// 13MB — a specimen the operator has to download to make a choice. The crop's geometry comes from the boxes the
// SAME load reported (the record's own meeting/stack/topics boxes), so the picture is the thing the number is
// about, and no hand-drawn rectangle enters the pipeline. ImageMagick is the cropper; when it is not installed
// the builder falls back to the full shot and the specimen prints that it did so — a specimen that silently
// shipped a different picture on a different machine would be worse than a big one.
let CROPPER = null;
try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); CROPPER = 'magick'; } catch { try { execFileSync('convert', ['-version'], { stdio: 'ignore' }); CROPPER = 'convert'; } catch { CROPPER = null; } }
function cropShot(path, c, frame) {
  if (!CROPPER || !path || !existsSync(path)) return null;
  const boxes = (frame === 'hero' ? [c.meeting, c.stack] : [c.topicsSection, c.syl, ...(c.facts ?? []).map((f) => f.box)])
    .filter((b) => b && b.w > 0 && b.h > 0);
  if (!boxes.length) return null;
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - 10);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - 10);
  const w = Math.max(...boxes.map((b) => b.x + b.w)) + 10 - x;
  const h = Math.max(...boxes.map((b) => b.y + b.h)) + 10 - y;
  if (w <= 0 || h <= 0) return null;
  const out = path.replace(/\.png$/, '-crop.png');
  // -strip matters: a PNG written with a creation timestamp makes two builds of the same record produce two
  // different specimen files, and a tracked specimen that cannot reproduce itself is a claim a fresh clone
  // cannot check @caught 2026-11-27 (two builds of this page hashed 194f5c0d… and 406bc8cb… before the strip).
  // A crop already on disk is reused rather than re-cut, so the specimen's bytes are a function of the record.
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(path).mtimeMs) return out;
  try { execFileSync(CROPPER, [path, '-crop', `${w}x${h}+${x}+${y}`, '-strip', out]); return out; } catch { return null; }
}
const box = (b) => (b ? `${b.w}×${b.h}` : '—');

// The baseline every delta is read against. It is a row in the record, not a remembered number.
const BASE = OPTS.find((o) => o.id === 'shipped');
if (!BASE) throw new Error('round25-build: the record has no `shipped` baseline row, so no delta can be stated');
const cell = (o, frame, w) => {
  const at = o.at?.[frame];
  if (!at) throw new Error(`round25-build: row ${o.id} records no ${frame} frame`);
  const c = at[w];
  if (!c) throw new Error(`round25-build: row ${o.id} / ${frame} records nothing at ${w}`);
  return c;
};
const base = (frame, w) => cell(BASE, frame, w);

const QUESTIONS = [
  { q: 'A', title: 'A — what makes the meeting block read as one card with two zones', why: 'The block answers "when is it, where is it" today as four loose lines. The rule (S119) wants one object carrying two zones, the date zone before the copy zone, without the card squeezing its own copy.' },
  { q: 'B', title: 'B — how a reader learns there is more behind this date', why: `The hero prints one date. The schedule behind it has ${SCHED.open} open, and the window hides ${SCHED.hiddenHorizon} past ${SCHED.horizonEnd} and ${SCHED.hiddenCap} over the cap, so ${SCHED.stackCount} sit behind the one shown. That number is computed by src/lib/event-window.mjs over data/events.json, not typed.` },
  { q: 'C', title: 'C — how much the "the rest of the list →" action weighs, and where it sits', why: 'Today it is an underlined sentence mid-section with two fact lines after it, so the section ends on trivia. R4 wants the overflow action last; the ask is how loud it is.' },
  { q: 'D', title: 'D — which section owns the "There is no syllabus…" paragraph', why: 'It currently sits in the hero, under the club\'s name, where a reader who came for a date reads it before they know there is a date. It needs one section that is about what happens in the room.' },
  { q: 'E', title: 'E — where the club\'s history and facts go', why: 'The host line and the first-year line sit inside the topics section, which is about open threads. They are standing facts about the club, not threads.' },
];

const rowFacts = (o) => {
  const bits = [];
  if (o.card) bits.push(`card: ${o.card}`);
  if (o.stack) bits.push(`stack: ${o.stack}`);
  if (o.ctl) bits.push(`control: ${o.ctl}`);
  if (o.syl) bits.push(`syllabus → ${o.syl}`);
  if (o.facts) bits.push(`facts → ${o.facts}`);
  return bits.length ? bits.join(' · ') : 'no change — this is the baseline';
};

const numbers = (o, frame, w) => {
  const c = cell(o, frame, w);
  const b = base(frame, w);
  if (c.error) return `<p class="bad">UNMEASURED at ${w}: ${esc(c.error)}</p>`;
  const dMeet = c.meeting && b.meeting ? c.meeting.h - b.meeting.h : null;
  const out = [];
  out.push(`<span>meeting block <b>${box(c.meeting)}</b>${dMeet !== null ? ` (${dMeet >= 0 ? '+' : ''}${dMeet}px vs baseline)` : ''}</span>`);
  if (c.rail || c.copy) out.push(`<span>date zone <b>${box(c.rail)}</b> · copy zone <b>${box(c.copy)}</b> · order ${(c.zoneOrder ?? []).join(' then ') || 'no zones'} · ${c.railLeftOfCopy ? 'date left of copy' : 'stacked or absent'}</span>`);
  if (c.stack) out.push(`<span>stack <b>${box(c.stack)}</b> (${esc(c.stack.kind)}): ${esc(c.stack.text ?? '')}</span>`);
  out.push(`<span>topics control <b>${box(c.ctl)}</b>, tap target <b>${c.ctlTarget}px</b>, ${c.ctlIsLast ? '<b>last in its section</b>' : `position ${c.ctlPosition + 1} of ${c.topicsKidCount}`}</span>`);
  if (c.ctlStyle) out.push(`<span>control treatment: ${esc(c.ctlStyle.borderRadius)} radius · pad ${esc(c.ctlStyle.padding)} · ${esc(c.ctlStyle.fontWeight)} · ${esc(c.ctlStyle.display)}</span>`);
  out.push(`<span>the section ends on: <i>${esc(c.topicsLast?.text ?? '?')}</i></span>`);
  const sy = c.sylOwner;
  if (sy) out.push(`<span>syllabus paragraph <b>${box(c.syl)}</b> sits in ${esc(sy.region?.label ?? 'no landmark region')} under ${esc(sy.under?.heading ?? '?')} “${esc(sy.under?.text ?? '?')}” at y=${sy.y}</span>`);
  for (const f of c.facts ?? []) out.push(`<span>“${esc(f.needle)}” sits under ${esc(f.owner?.under?.text ?? '?')}</span>`);
  out.push(`<span>page height ${(c.pageHeights ?? []).join(' / ')} px</span>`);
  return out.map((x) => `<span class="n">${x}</span>`).join('');
};

const framesOf = (o) => Object.keys(o.at ?? {});

const shot = (o, frame, w) => {
  const c = cell(o, frame, w);
  const crop = cropShot(c.shot, c, frame);
  const img = b64(crop ?? c.shot);
  const wide = Math.min(620, w === 1240 ? 620 : w === 640 ? 480 : 300);
  const which = crop ? 'cropped to the block this row changes' : (CROPPER ? 'full page' : 'full page — no ImageMagick on this machine, so the crop step was skipped');
  return `<figure>${img ? `<img src="data:image/png;base64,${img}" width="${wide}" alt="row ${esc(o.id)} at ${w}px, ${esc(frame)} frame" />` : '<em class="bad">no photograph</em>'}<figcaption>${w}px · ${esc(frame)} frame · ${which}</figcaption></figure>`;
};

const card = (o) => `
<article class="row" id="row-${esc(o.id)}">
  <h3>${esc(o.name)}</h3>
  <p class="meta">row <code>${esc(o.id)}</code> · question ${esc(o.q)} · ${esc(rowFacts(o))}</p>
  <p class="claim">${esc(o.claim)}</p>
  ${framesOf(o).map((f) => `
  <div class="strip">
    <div class="shots">${WIDTHS.map((w) => shot(o, f, w)).join('')}</div>
    ${WIDTHS.map((w) => `<div class="nums"><h4>${w}px · ${esc(f)}</h4><p>${numbers(o, f, w)}</p></div>`).join('')}
  </div>`).join('')}
</article>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Round 25 — the home page's sections (MS44)</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 2rem auto; max-width: 1100px; padding: 0 1rem; color: #1a1a1a; }
  h1 { font-size: 1.6rem; } h2 { font-size: 1.2rem; margin-top: 2.2rem; border-bottom: 1px solid #ccc; }
  h3 { margin: 0 0 .2rem; } h4 { margin: .8rem 0 .2rem; font-size: .85rem; color: #555; }
  .row { border: 1px solid #ddd; border-radius: 8px; padding: 1rem; margin: 1.2rem 0; }
  .meta { color: #666; font-size: .85rem; margin: .1rem 0 .5rem; }
  .claim { margin: 0 0 .8rem; }
  .strip { border-top: 1px dashed #ddd; padding-top: .6rem; }
  .shots { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-start; }
  figure { margin: 0; } figcaption { font-size: .72rem; color: #666; }
  img { border: 1px solid #eee; display: block; }
  .nums { display: flex; flex-wrap: wrap; gap: .35rem 1rem; font-size: .8rem; }
  .nums p { margin: 0; display: flex; flex-wrap: wrap; gap: .3rem 1rem; }
  .n { background: #f6f6f6; border-radius: 4px; padding: .12rem .4rem; }
  .bad { color: #a00; }
  table { border-collapse: collapse; font-size: .85rem; } td, th { border: 1px solid #ddd; padding: .3rem .5rem; text-align: left; }
</style></head><body>
<h1>Round 25 — the home page's sections (MS44, ${'S119'})</h1>
<p>Generated from <code>design/grill/round25/report.json</code>, written by <code>npm run round25</code> at ${esc(need(R.measuredAt, 'measuredAt'))} and re-rendered by <code>node design/grill/round25-build.mjs</code>. The record is the truth; this page is generated from it.</p>
<p>${OPTS.length} rows × ${WIDTHS.length} widths (${WIDTHS.join(', ')} px). Every row is a byte delta on the built home page under <code>.design/tmp-round25/</code>, measured inside Firefox after the ratified faces settle; nothing here edited <code>dist/</code>. The quoted delta is the block's own box: the page's total height repeats across loads of identical bytes, so every sample is printed and a page-height difference inside that spread is no evidence.</p>
<p><b>What is behind the stack line:</b> ${esc(SCHED.open)} open dates on ${esc(need(SCHED.today, 'today'))}, the hero prints ${esc((SCHED.shownDates ?? [])[0] ?? '?')}, the window ends ${esc(SCHED.horizonEnd)} and hides ${SCHED.hiddenHorizon} past it and ${SCHED.hiddenCap} over the cap, so the count a stack affordance would print is <b>${SCHED.stackCount}</b>. Computed by <code>scheduleWindow()</code> in <code>src/lib/event-window.mjs</code> over <code>data/events.json</code> — the same call the hero and the nav chip make.</p>
<h2>The baseline every delta is read against</h2>
<p>Every other row is a byte delta on this page, so the delta's number is meaningless without the row it came from. <code>shipped</code> is measured in both frames: <code>hero</code> is the page as loaded, <code>sections</code> is the same page with everything above the topics section hidden at parse time so the section appears in the photograph at all.</p>
${card(BASE)}
${QUESTIONS.map((Q) => `<h2>${esc(Q.title)}</h2><p>${esc(Q.why)}</p>${OPTS.filter((o) => o.q === Q.q).map(card).join('') || '<p><em>no row prices this question — see the pick row</em></p>'}`).join('')}
<h2>The pick, priced</h2>
${OPTS.filter((o) => o.q === 'pick').map(card).join('') || '<p class="bad">the record has no pick row</p>'}
<h2>Reading the photographs</h2>
<p><b>A page-height figure in a <code>sections</code> frame excludes everything the prelude hid</b>, so moving a paragraph from the hero into a visible section raises that figure by the paragraph's own height and nothing else — read the paragraph's own box, not the page total, for a move. A <code>hero</code> frame is the page as loaded. A <code>sections</code> frame carries <code>round25-prelude.js</code>, which hides everything above the topics section at parse time — Firefox's <code>--screenshot</code> photographs the top of the window, so a below-fold section otherwise never appears in a pixel. Hiding what is above a section does not move the section; it moves the frame, and the boxes on this page come from that same load.</p>
<p>These are <b>probe copies, not shipped pages</b>: the <code>data-event-rail</code>, <code>data-event-copy</code> and <code>data-event-stack</code> handles exist only in the specimen until MS44 ships them. Nothing in this round edits the site; the build follows the pick.</p>
</body></html>`;

writeFileSync(OUT, html);
console.log(`round25-build: ${OPTS.length} rows x ${WIDTHS.length} widths -> ${OUT} (${(html.length / 1024).toFixed(0)}k)`);
