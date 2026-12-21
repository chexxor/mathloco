# Draft: `/about`, `/method`, `/resources` — first draft for operator review

Status: **draft, not shipped.** Operator answers 2026-12-21: 1a (all three pages),
2a (footer band + internal links; nav stays Dates / Chat / Join), 3a (`/method`),
5 (harvest from chat; bookstores to recommend), 6a (two-column listings only,
prose stays single-column). No route is built, no gate moved, until the operator
approves this draft. Built in S141 order when approved: intents → regenerate →
contract → markup, one page at a time.

Voice ground: the letter's Q4 sentences (2026-12-21) and the Q3 definition —
"a group of like-minded people. People who want to understand foundations of
things and improve their understanding of the world."

---

## 1. The mantra — reworked to name the others, not the reader's troubles

The intent (operator, 2026-12-21): remind people there are others just like
them out there. The earlier draft named the reader's hungers (structure, proof,
understanding); this draft names the people instead.

1. **You're not the only one working through this.** *(recommended — short,
   shareable, and it points at the table, not at the trouble)*
2. Somewhere in Minneapolis, someone else is working through the same question.
3. You won't be the only one at the table.

Placement: `/` hero, above the "How it works" card, as the page's one
shareable line. By-the-way peer line for the threads band (the SUAW
"people start saving you a seat" slot): *"The people at the table are working
through things too — that's the point of the table."*

## 2. `/method` — first draft (full copy)

**H1:** The Matheapolis method
**Lede:** Math gets easier when you stop trying to do it alone. Show up at the
same time, in the same place, with other people who want to understand how
things work. Say what you're working on. Work side by side. Come back next
time. Everything else grows around that.

### What it isn't
It's not a class, a study group with an agenda, or a place to get your work
checked. It's a repeatable structure that makes it easier to return to the
problem. A social is an afternoon around a table at a bakery or a coffee
shop, talking over whatever people brought. A study session is an evening
working side by side on whatever each person is learning — we help each
other when someone asks. Both are the same method at different hours.

### The method
1. **Arrive and connect.** Show up at the set time and place. Say hi. That's
   how strangers become regulars.
2. **Say what you're working on.** Before the work starts, say what you're
   stuck on, or what you're trying to understand. "I don't know where to
   start" is a complete answer. This is the step that matters most: if you
   can't communicate it, you can't prove it. A problem you can say out loud
   is a problem the table can help with.
3. **Work side by side.** Everyone works on their own thing, at their own
   pace. Talk when it helps, stay quiet when it doesn't. No one is teaching,
   and no one is being tested.
4. **Wrap up.** Say what you got done, or where you're stuck. Sharing is
   optional, and it's about progress, not performance.
5. **Come back.** The same time, the same place, the same people. Coming
   back matters more than what you produced this time.

### What the method intentionally avoids
- **No syllabus, no reading list, no current focus.** Nobody sets an agenda.
- **No teaching, no critique, no required output.** Advice is opt-in: ask
  before offering.
- **No hierarchy by experience or credentials.** The person who has been
  coming for a year and the person who just arrived sit at the same table.

### Why it works
Nothing here is clever. The same structure repeats, so there is nothing to
decide and nothing to prove. You just show up, and the work gets done. The
table is where the progress happens; the people are why it keeps happening,
through the weeks when working alone would have failed.

**Closing:** Ready to try it once? See the dates →

## 3. `/resources` — category draft (harvested, nothing invented)

Seed rule: every entry below is either (a) a topic the chat has actually
discussed — `data/discord-threads.json`, 31 topics, ratified buckets
2026-11-30 — or (b) explicitly marked *operator to name*. No URL is
invented in this draft; links are added only when a source is named.

Two-column answer (6a): **column 1 = the resource; column 2 = what the club
has done with it** (the topic's gloss, and the chat thread it came from).
The second column is evidence, not decoration — it proves the resource is
one the club has actually used, and it is the only column that can be filled
from the harvest alone.

### A. Saying a problem clearly
*What the reader does after: state a stuck problem in words a peer can follow.*
- Seed: no chat topic yet — this is the method's step 2, and the one
  category the harvest does *not* evidence. **Operator to name** (a
  statement template, a "how to ask" page, or a worked example).

### B. Proofs and foundations
*What the reader does after: start a proof from solid ground.*
- Constructive foundations of hyperreal numbers — *infinitesimals built from
  filters rather than assumed* (chat thread).
- Frobenius theorem on division algebras — *which real algebras let you
  divide, and what you give up to do it* (chat thread).
- Pigeonhole principle in proofs — *combinatorial pigeonhole problems*
  (chat thread).

### C. Counting and probability
*What the reader does after: count a thing without double-counting it.*
- Stars and bars — *counting choices where repeats are allowed, with scoops
  as the picture* (chat thread).
- Generating functions and binary representations — *counting partitions with
  infinite products, one bit at a time* (chat thread).
- Ramsey number R(3,3) — *how many people at a party guarantee three who all
  know each other* (chat thread).
- Gambler's ruin with draws — *how long a random walk lasts when a draw is
  possible* (chat thread).

### D. Programming and proof tools
*What the reader does after: check a proof line by line instead of trusting
it.*
- Learning OCaml and functional programming (chat thread).
- Type systems for proof assistants — *the type systems behind the tools that
  check a proof line by line* (chat thread).
- Verified compilers and the F\* proof assistant (chat thread).

### E. Communities and societies
*What the reader does after: find the bigger room the club sits in.*
- Professional societies: AMS, MAA, SIAM, IEEE and ACM — *what each one is
  for* (chat thread).

### F. Books and bookstores
*What the reader does after: buy a book the club actually reads, from a
shop the club actually goes to.*
- **Operator to name** — bookstores first (the operator offered these), then
  two or three books the club has worked through. No entries until named.

## 4. `/about` — outline only (not drafted in full)

Identity, not pitch: what the club is (like-minded people who want to
understand foundations and improve their understanding of the world), why it
exists (mathematicians shouldn't feel alone; collaboration is essential),
history (founding year and first meeting — from the existing slots, not
invented), who it's for (first-time visitors, per the letter's Q1), and
what it is not (a class, a credential, a hierarchy). Points at `/dates`,
`/method` and `/join` rather than repeating them.

---

## What building these costs (for the milestone, after approval)

New routes move: `check:indexable`, the sitemap, the anchor ceiling (6 built
pages → 9), `design/copy-contract.json` rows, `design/copy-index/intents.json`
+ regenerated evidence, `design/section-scope.json`, `check:freshness`
(`datesPainted: false` on all three), footer-band links, and the browser
set's geometry probes. The method page's step 2 claim ("if you can't
communicate it, you can't prove it") is the club's own assertion — it
carries as club voice, not as a sourced fact, and the gate's fact lexicon
must not be taught to treat it as one.
