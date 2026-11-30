#!/usr/bin/env node
// report.mjs — the round report, assembled from the round's own records (S135, D519).
//
//   node design/fresh-reader/report.mjs --round 3 --notes design/fresh-reader/round-3/notes.json
//   node design/fresh-reader/report.mjs --round 3 --print
//
// Why this exists and is not a nicety: the report is the round's deliverable, and every number in it
// (question count, pile totals, disagreement count) was until now typed by hand from a file the writer
// did not read character by character. `check-report-coverage.mjs` exists precisely because a report
// that annotates 24 of 47 questions reads exactly like one that annotated 47. Typing the quotes is the
// same risk a third time: a tidied quote is a different question.
//
// So the instrument owns the parts that are facts — the verbatim quotes, the pile lines, the run table,
// the counts — and the delegate authors only the judgement (notes.json, one line per question). A
// question with no note THROWS rather than getting a generic filler: a filler line is what makes a
// report look complete while saying nothing.
//
// It refuses to write a report the coverage gate would fail, so a round cannot land a record that is
// green in one instrument and red in the other.
import fs from "node:fs";
import path from "node:path";
import { extractQuestions, parseGrading, union } from "./grade.mjs";
import { arg } from "./flag.mjs";

const HERE = "design/fresh-reader";
const QUOTE = "`"; // written this way so the template literals below stay readable

/** One fact per line of a record's `#` header, keyed by the label the record uses. */
function headerFacts(text) {
  const head = [];
  for (const l of text.split("\n")) {
    if (l.startsWith("#")) head.push(l);
    else if (/^\s/.test(l) && head.length) head.push(l); // a header that wraps to the next line is one fact, not two
    else break;
  }
  const all = head.join(" ").replace(/\s+/g, " ");
  const grab = (re) => { const m = all.match(re); return m ? m[1].trim() : null; };
  return {
    model: grab(/model: (\S+)/),
    exit: grab(/exit (\d+),/),
    wall: grab(/exit \d+, ([\d.]+)s wall/),
    cwd: grab(/cwd: ([^—]+)/),
    personaVersion: grab(/persona changelog version: (\d+)/),
    personaSha: grab(/body sha256\/16 (\w+)/),
    ruleVersion: grab(/rule changelog version: (\d+)/),
    ruleSha: grab(/rule body sha256\/16 (\w+)/),
    material: grab(/material handed over: ([^#]+)/),
    vocab: grab(/vocabulary appearing in the reader's answer[^:]*: ([^(]+)/),
  };
}

/** The surface a question is about, from the reader's own opening words — never from a guess. */
function surfaceOf(q) {
  const t = q.text.toLowerCase();
  if (t.includes("home page")) return QUOTE + "/" + QUOTE;
  if (t.includes("dates page")) return QUOTE + "/dates" + QUOTE;
  if (t.includes("past meetings page")) return QUOTE + "/past" + QUOTE;
  return "the page in question";
}

/** A short heading for one question, cut from the reader's own words. */
function labelOf(q) {
  const words = q.text.split(/[?.!]/)[0].trim().split(/\s+/);
  return words.length > 12 ? words.slice(0, 12).join(" ") + "..." : words.join(" ");
}

/** Pile totals from a grader map, in the fixed A B C X order. */
function tally(map) {
  const t = { A: 0, B: 0, C: 0, X: 0 };
  for (const p of map.values()) if (t[p] !== undefined) t[p]++;
  return "A:" + t.A + " B:" + t.B + " C:" + t.C + " X:" + t.X;
}

function blindLine(blindText, n) {
  const m = blindText.match(new RegExp("^Q" + n + "\\s*[:.\\-]\\s*([ABCX])\\b\\s*[:|]?\\s*(.*)$", "im"));
  return m ? m[1] + ": " + ((m[2] || "").trim() || "no reason given") : "not recorded";
}

function delegateLine(delegateText, n) {
  const m = delegateText.match(new RegExp("^Q" + n + "\\s*[:.\\-]\\s*([ABCX])\\s*:\\s*(.*)$", "im"));
  return m ? m[2].trim() : "not recorded";
}

function buildReport({ round, answer, blind, delegate, notes, runFacts }) {
  const qs = extractQuestions(answer);
  const ids = qs.map((q) => q.n); // parseGrading takes the id LIST, not a count: a grader that skipped Q31 is a failure, not a smaller round
  const d = parseGrading(delegate, ids);
  const b = parseGrading(blind, ids);
  const u = union(d.grades, b.grades);
  const unionPile = new Map(u.map((r) => [r.id, r.pile])); // union() calls the merged pile `pile`; reading `.union` silently makes every line print "?"
  const missing = qs.filter((q) => !notes[q.n]).map((q) => "Q" + q.n);
  if (missing.length) throw new Error("no note for " + missing.join(", ") + " — the report refuses to print a fix it was not given (S135, D519)");

  const L = [];
  L.push("# Round " + round + " — the calendar-keeper reads the built site");
  L.push("");
  L.push("**Every question the blind reader asked, annotated.** One section per question. Each quote block is");
  L.push("the reader's own line, copied verbatim from `" + HERE + "/round-" + round + "/pass-answer.md` by this");
  L.push("instrument, and the pile line is read from `round-" + round + "/grading-union.md`. `node " + HERE + "/check-report-coverage.mjs --round=" + round + "`");
  L.push("fails this file if a question is missing or a quote has drifted from the answer file.");
  L.push("");
  L.push("## The run");
  L.push("");
  L.push("| | |");
  L.push("|---|---|");
  L.push("| reader | `" + (runFacts.reader.model ?? "not recorded") + "` — the host's own local model over loopback. **A model, not a human.** |");
  L.push("| reader run | " + (runFacts.reader.wall ? runFacts.reader.wall + " s" : "not recorded") + ", exit " + (runFacts.reader.exit ?? "?") + "; started in `" + (runFacts.reader.cwd ?? "outside the repository") + "`, `--no-tools --no-session --no-context-files --no-skills` |");
  L.push("| grader | the same model, blind: " + (runFacts.grader.wall ? runFacts.grader.wall + " s" : "not recorded") + ", exit " + (runFacts.grader.exit ?? "?") + " |");
  L.push("| OS | Linux native (no wsl, no docker), node " + process.version + " |");
  L.push("| material | " + (runFacts.reader.material ?? "not recorded") + " |");
  L.push("| persona | `" + HERE + "/persona.md`, changelog **version " + (runFacts.reader.personaVersion ?? "?") + "**; body sha256/16 `" + (runFacts.reader.personaSha ?? "?") + "` |");
  L.push("| grading rule | `" + HERE + "/grading-rule.md`, changelog **version " + (runFacts.grader.ruleVersion ?? "?") + "**; body sha256/16 `" + (runFacts.grader.ruleSha ?? "?") + "` |");
  L.push("| questions | **" + qs.length + "** numbered lines in the answer file; **" + qs.length + "** annotated here (100%) |");
  L.push("| piles | delegate " + tally(d.grades) + " · blind " + tally(b.grades) + " · **union " + tally(unionPile) + "** |");
  L.push("| disagreements | **" + u.filter((r) => r.disagree).length + " of " + qs.length + "**, listed one per line in `round-" + round + "/grading-blind.md`, never averaged |");
  L.push("| the reader picked up our vocabulary | " + (runFacts.reader.vocab ?? "not recorded") + " (a measurement, not a failure) |");
  L.push("");
  L.push("Union rule, written into `grading-rule.md`: **a question is pile A if either grader puts it in A.** The");
  L.push("delegate is the party that builds and changes the site, so the interested party cannot shop for a");
  L.push("lenient pile. The union is re-taken by one command and no model call: `node " + HERE + "/grade.mjs --union-only --round=" + round + "` —");
  L.push("the totals in this table are that command's output.");
  L.push("");
  L.push("Pile key — **A** the page could have answered it (a fault in the page) · **B** a tracked record answers");
  L.push("it and the page deliberately does not · **C** the operator or the club answers it · **X** about the exercise.");
  L.push("");
  L.push("## The questions, annotated");
  L.push("");
  for (const q of qs) {
    const dp = d.grades.get(q.n) ?? "?";
    const bp = b.grades.get(q.n) ?? "?";
    const up = unionPile.get(q.n) ?? "?";
    L.push("### Q" + q.n + " — " + labelOf(q));
    L.push("");
    L.push("> " + q.text);
    L.push("");
    L.push("- **Pile:** delegate **" + dp + "** / blind **" + bp + "** → union **" + up + "**" + (dp !== bp ? "  **DISAGREE**" : ""));
    L.push("- **Where it is:** " + surfaceOf(q));
    L.push("- **Blind grader's line:** " + blindLine(blind, q.n));
    L.push("- **What the artifact and the records support:** " + delegateLine(delegate, q.n));
    L.push("- **What would fix it:** " + notes[q.n]);
    L.push("");
  }
  return L.join("\n");
}

if (process.argv.includes("--selftest")) {
  const cases = [];
  const ok = (name, cond, detail = "") => cases.push({ name, pass: !!cond, detail });
  const answer = "x\n# --- end of persona ---\n1. On the home page, is the box a link?\n2. On the Dates page, what does the stamp mean?\n";
  const delegate = "Q1: A: the box is a div (measured today).\nQ2: B: a ruling answers it.\n";
  const blind = "Q1: B: the records settle it\nQ2: B: a ruling answers it\n# --- parsed ---\n# Q1 pile=B | the question restated\n";
  const notes = { 1: "Say in the card's own words what tapping it does.", 2: "Print the stamp's scope next to the stamp." };
  const facts = { reader: { model: "strata/x", wall: "1.0", exit: "0", cwd: "/tmp/a", personaVersion: "1", personaSha: "abc", material: "2 images", vocab: "0 word(s)" }, grader: { wall: "2.0", exit: "0", ruleVersion: "1", ruleSha: "def" } };
  const rep = buildReport({ round: 9, answer, blind, delegate, notes, runFacts: facts });
  ok("control: a complete report prints both questions and its own counts", /100%\)/.test(rep) && /### Q1 —/.test(rep) && /### Q2 —/.test(rep));
  ok("the quote block is the reader's line character for character", rep.includes("> On the home page, is the box a link?"));
  ok("the pile line carries all three graders and the DISAGREE flag", /- \*\*Pile:\*\* delegate \*\*A\*\* \/ blind \*\*B\*\* → union \*\*A\*\*  \*\*DISAGREE\*\*/.test(rep));
  ok("the run table prints the recorded wall and exit", /1\.0 s, exit 0/.test(rep));
  ok("the surface is read from the reader's words, not guessed", /- \*\*Where it is:\*\* `\/dates`/.test(rep));
  const missingNote = (() => { try { buildReport({ round: 9, answer, blind, delegate, notes: { 1: notes[1] }, runFacts: facts }); return false; } catch { return true; } })();
  ok("plants a question with no note (the report refuses to invent a fix)", missingNote);
  let bad = 0;
  for (const c of cases) { if (!c.pass) bad++; console.log((c.pass ? "ok  " : "FAIL") + " " + c.name + (c.detail ? " (" + c.detail + ")" : "")); }
  console.log("report.mjs selftest: " + (cases.length - bad) + "/" + cases.length + " — " + (bad ? "FAILED" : "every planted defect is caught, and the control report is clean"));
  process.exit(bad ? 1 : 0);
}

const ROUND = arg("round", "1");
const NOTES = path.resolve(arg("notes", HERE + "/round-" + ROUND + "/notes.json"));
const ANSWER = path.resolve(arg("answer", HERE + "/round-" + ROUND + "/pass-answer.md"));
const BLIND = path.resolve(arg("blind", HERE + "/round-" + ROUND + "/grading-blind.md"));
const DELEGATE = path.resolve(arg("delegate", HERE + "/round-" + ROUND + "/delegate-grading.txt"));
const DATE = arg("date", new Date().toISOString().slice(0, 10));

for (const [label, p] of [["answer file", ANSWER], ["blind grading", BLIND], ["delegate grading", DELEGATE], ["notes", NOTES]]) {
  if (!fs.existsSync(p)) { console.error("missing " + label + " at " + p + " — a report assembled from a missing record is a report built from memory (S135, D519)"); process.exit(1); }
}

const report = buildReport({
  round: ROUND,
  answer: fs.readFileSync(ANSWER, "utf8"),
  blind: fs.readFileSync(BLIND, "utf8"),
  delegate: fs.readFileSync(DELEGATE, "utf8"),
  notes: JSON.parse(fs.readFileSync(NOTES, "utf8")),
  runFacts: { reader: headerFacts(fs.readFileSync(ANSWER, "utf8")), grader: headerFacts(fs.readFileSync(BLIND, "utf8")) },
});

if (process.argv.includes("--print")) { process.stdout.write(report); process.exit(0); }
const file = path.resolve(arg("report", HERE + "/round-" + ROUND + "-questions-" + DATE + ".md"));
fs.writeFileSync(file, report);
console.log("round " + ROUND + " report -> " + file + " (" + report.length + " bytes)");
