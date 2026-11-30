# Round 3 — the calendar-keeper reads the built site

**Every question the blind reader asked, annotated.** One section per question. Each quote block is
the reader's own line, copied verbatim from `design/fresh-reader/round-3/pass-answer.md` by this
instrument, and the pile line is read from `round-3/grading-union.md`. `node design/fresh-reader/check-report-coverage.mjs --round=3`
fails this file if a question is missing or a quote has drifted from the answer file.

## The run

| | |
|---|---|
| reader | `strata/qwen3.8-flash-next-q2_0` — the host's own local model over loopback. **A model, not a human.** |
| reader run | 392.4 s, exit 0; started in `/tmp/fresh-reader-pass-88258-hcO79B (outside the repository)`, `--no-tools --no-session --no-context-files --no-skills` |
| grader | the same model, blind: 867.9 s, exit 0 |
| OS | Linux native (no wsl, no docker), node v24.22.1 |
| material | 26 files — 20 images, |
| persona | `design/fresh-reader/persona.md`, changelog **version 1**; body sha256/16 `22eefa7a808d963f` |
| grading rule | `design/fresh-reader/grading-rule.md`, changelog **version 1**; body sha256/16 `32a72ca98a91e11d` |
| questions | **47** numbered lines in the answer file; **47** annotated here (100%) |
| piles | delegate A:42 B:3 C:2 X:0 · blind A:21 B:23 C:3 X:0 · **union A:42 B:3 C:2 X:0** |
| disagreements | **21 of 47**, listed one per line in `round-3/grading-blind.md`, never averaged |
| the reader picked up our vocabulary | 0 word (a measurement, not a failure) |

Union rule, written into `grading-rule.md`: **a question is pile A if either grader puts it in A.** The
delegate is the party that builds and changes the site, so the interested party cannot shop for a
lenient pile. The union is re-taken by one command and no model call: `node design/fresh-reader/grade.mjs --union-only --round=3` —
the totals in this table are that command's output.

Pile key — **A** the page could have answered it (a fault in the page) · **B** a tracked record answers
it and the page deliberately does not · **C** the operator or the club answers it · **X** about the exercise.

## The questions, annotated

### Q1 — On the home page top bar, what is “Dates 5 Dec”

> On the home page top bar, what is “Dates 5 Dec”? Is it a button, a link, or just text? If I tried to tap it, what would happen?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records settle the nav's subordinate date as chrome/copy rather than leaving it as an unexplained top-bar affordance.
- **What the artifact and the records support:** the chip is an anchor (`<a href="/dates" aria-label="Dates 5 Dec, next meeting Saturday, Dec 5">` @measured 2026-11-30 in `.design/rendered/index.html`); the visible words are the same four words a plain label would print, so the page knows it is a link and never says so.
- **What would fix it:** The chip is an anchor whose accessible name already says "next meeting Saturday, Dec 5"; paint those words instead of "Dates 5 Dec" so the visible text and the accessible name agree, or underline the chip so it reads as a link.

### Q2 — On the home page top bar, does “Chat” take me to the...

> On the home page top bar, does “Chat” take me to the club’s “chat”? Does “Join” do something else, or is it also a link? I do not know which parts are clickable.

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records define the nav paths and the Join label, so the top-bar click behavior is settled outside the page.
- **What the artifact and the records support:** nav anchors go to /chat and /join (@measured 2026-11-30 from the built nav); nothing on the page tells a first-time visitor which of the top-bar words are clickable.
- **What would fix it:** Nav labels that are destinations should name the destination: "Chat - the club's conversations" and "Join - how to come" in the top bar, or give the row the underline every other link on the site carries.

### Q3 — On the home page meeting box, is “Next meeting” a button I...

> On the home page meeting box, is “Next meeting” a button I can press, like an event in my calendar app? If I tap the whole box, does it open details, ask me to RSVP, or do nothing?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The meeting block presents text and links but never states whether the whole box is actionable; the page could have said that plainly.
- **What the artifact and the records support:** the hero card is `data-surface="next-meeting"`/`data-event-card` — a div, not a link (HeroSection.astro); only the stack beneath it is an anchor. The page prints no sentence saying what tapping the box does.
- **What would fix it:** The box is not a link (the pile under it is, D516). Say what the box IS in its own words - date, time, venue - and put the one action beside it, so a reader does not have to guess whether tapping it does something.

### Q4 — On the home page meeting box, what does “View location on a...

> On the home page meeting box, what does “View location on a map” do? Does a map open from here? Does the address still stay on the page?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records specify the venue link as a single `geo:`-style place affordance rather than a vendor map behavior, answering how the map link works.
- **What the artifact and the records support:** the built byte is `<a href="geo:44.9498412,-93.3824443?q=..." data-cta="venue-map">` (@measured 2026-11-30); it opens the phone's map app and the address stays on the page — both facts the page could state in the link's own words.
- **What would fix it:** The link's own words should say what it opens: "View location on a map (opens your phone's map app)". `check:cta-context` already requires a block to name its destination; this is the same rule at the anchor level.

### Q5 — On the home page meeting box, are “Join the Meetup group” and...

> On the home page meeting box, are “Join the Meetup group” and “Join the Facebook group” links? Do they take me away from the page? Are these the sign-up links the page later mentions?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page itself says “Join the Meetup group, opens in a new tab” and names Meetup/Facebook as the join routes.
- **What the artifact and the records support:** both are anchors with `target="_blank"` and an sr-only "opens in a new tab" qualifier (@measured 2026-11-30); the reader asked because the qualifier is spoken, not seen.
- **What would fix it:** The new-tab cue exists only in screen-reader text. Make it visible (a small arrow, or the word "opens elsewhere") so a sighted reader gets what a screen-reader user gets.

### Q6 — On the home page meeting box, what does “RSVP” mean in that...

> On the home page meeting box, what does “RSVP” mean in that sentence? Is there a form, a button, or a place I should type my name? I do not see a labelled box.

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “Join and RSVP on Meetup or Facebook,” which answers that RSVP means joining there rather than using a local box.
- **What the artifact and the records support:** the page prints "Join and RSVP on Meetup or Facebook to hear when a date changes" and never glosses RSVP; the persona's rule is that an unexplained word at the place it appears is a fault in the page.
- **What would fix it:** Gloss RSVP in the sentence itself: "Join and RSVP on Meetup or Facebook - that is how the club tells you a date moved." One clause, no new pixels, and it answers the word and the why at once.

### Q7 — On the home page, what does “2 more dates →” mean

> On the home page, what does “2 more dates →” mean? Are those dates not shown on this page? If I tap it, will I see the other dates?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records explicitly describe the “more dates” affordance as an anchor that carries the pile.
- **What the artifact and the records support:** the stack anchor's text is `2 more dates →` and its href is /dates; the count comes from `heroStackCount()` (MS52, D516) so the page knows exactly which dates it is pointing at and names none of them.
- **What would fix it:** Name the destination in the control's words: "2 more dates on the dates page ->". `check:cta-context` prices this class already; the stack anchor is the control, so the fix is its text, not a new element.

### Q8 — On the home page, what does the black “Join the club” button...

> On the home page, what does the black “Join the club” button do? Does it open an external page, add me to a chat, start a sign-up, or something else?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records establish the join action and the `/join` page, so the black Join button’s destination is settled outside the page.
- **What the artifact and the records support:** "Join the club" is `<a href="/join" data-cta="join-page" data-control="primary">` (@measured 2026-11-30) - a page in this site, not a sign-up or an external service. The label says neither.
- **What would fix it:** "Join the club" opens a page of this site, not a sign-up. Say so under the button or in the label, and keep the actual sign-up doors on /join where they are.

### Q9 — On the home page, are the lines under “What we take up”...

> On the home page, are the lines under “What we take up” links, topics, or names of conversations? If I press one, what happens?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page calls them “threads” but does not state whether each line is a link, label, or topic preview; that could have been made explicit.
- **What the artifact and the records support:** the six "What we take up" lines are plain text with no anchor (@measured 2026-11-30); the page says "The whole list is on the chat page" in the same section, so it owns the answer the lines themselves do not give.
- **What would fix it:** The six topic lines are names, not links - the section should say so in its lede ("These are the names the club uses; the whole list is on the chat page") so a reader does not tap a line looking for a page.

### Q10 — On the home page, what does “threads” mean in “Threads that are...

> On the home page, what does “threads” mean in “Threads that are open in the club’s chat”? Are they like side conversations, pinned messages, or something else?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records define the chat/archive content as ratified Discord topics through one filtered view, so the term is settled in records rather than page text.
- **What the artifact and the records support:** "Threads that are open in the club's chat" appears with no gloss; the persona has met Discord but never this site's use of the word.
- **What would fix it:** Define "threads" at first use, in the same breath /dates uses for "social": "Threads - the conversations the club keeps open in its Discord."

### Q11 — On the home page, what does “Any of them can be dropped...

> On the home page, what does “Any of them can be dropped mid-sentence” mean? Are the lines cut off, incomplete, or can I click to see the full text?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page warns that lines can be “dropped mid-sentence,” but it does not clarify whether they are cut off or clickable; the wording could have answered that directly.
- **What the artifact and the records support:** the sentence is on the page and the page never says whether a line is cut short on screen or clickable to the full text.
- **What would fix it:** "Any of them can be dropped mid-sentence" reads as truncation. Reword to what is meant: "Any of them can be abandoned halfway through." The sentence is in a `content.json` slot, so the club can re-word it without touching a component (D381).

### Q12 — On the home page, the list is described as changing when the...

> On the home page, the list is described as changing when the “chat” changes, but I do not see a time telling me when the page last looked at the “chat”. How do I know if the list is current?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records set provenance/freshness thresholds and stamp rules, so the project has settled how freshness is judged even if the page omits it.
- **What the artifact and the records support:** the section says "the list changes when the chat changes" and the footer stamps the build date ("This page was rebuilt on Nov 30, 2026"), but the thread list itself carries no "last looked at" line - `check:dated-surfaces` (D103) is the record that every other dated surface on this site stamps itself.
- **What would fix it:** Either stamp the thread list the way every other dated surface on this site stamps itself (`check:dated-surfaces`, D103) or drop the promise that the list changes when the chat changes. A promise with no clock is the defect, not the missing clock alone.

### Q13 — On the home page introduction, what does “proof assistant” mean here

> On the home page introduction, what does “proof assistant” mean here? Is it a tool, a person, a program, or something else?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The home page uses “proof assistant” without explaining it, but that explanation could have been put on the page.
- **What the artifact and the records support:** "proof assistant" is unexplained at first use; D405's rule is that a format word is defined where it appears, and this one is not in the contract's vocabulary.
- **What would fix it:** Gloss "proof assistant" where it appears: "proof assistant - a program that checks a proof step by step". It is a topic label in a list, so the gloss has to be in the list.

### Q14 — On the home page list, what is “Lean”

> On the home page list, what is “Lean”? The page does not explain it where it appears.

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page gives enough of Lean’s role in the sentence: “Proofs a machine checks — Lean, and what it does to a proof when something verifies it line by line.”
- **What the artifact and the records support:** "Lean" appears unexplained in the same list.
- **What would fix it:** Same class as Q13: "Lean, a proof assistant" puts the gloss beside the name. One word buys the answer.

### Q15 — On the home page list, what is “Qiskit”

> On the home page list, what is “Qiskit”? The page does not explain it where it appears.

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page ties Qiskit to “the mathematics under a quantum computer … the linear algebra those gates are made of,” so the explanation is partly there though not fully front-facing.
- **What the artifact and the records support:** "Qiskit" appears unexplained.
- **What would fix it:** Same class: "Qiskit, the quantum-computing library" names the kind of thing it is in the place the reader meets it.

### Q16 — On the home page list, what does “linear algebra” mean in this...

> On the home page list, what does “linear algebra” mean in this sentence? Is it a kind of maths, a course, a tool, or just a label?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The sentence itself frames “linear algebra” as the mathematics under the gates, so the page could have made that label clearer where asked.
- **What the artifact and the records support:** "the linear algebra those gates are made of" is unexplained at use; /dates' lede shows the site can gloss a term in the same breath ("A social is an afternoon around a table").
- **What would fix it:** The page already shows the idiom that works - /dates' lede glosses "A social is an afternoon around a table". Use it here: "the linear algebra those gates are made of - matrices and vectors, if you want the name".

### Q17 — On the home page list, what does “algorithms” mean in “Steps you...

> On the home page list, what does “algorithms” mean in “Steps you can undo — algorithms that lose nothing, drawn as wires and boxes”? What are the “wires and boxes” referring to?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “drawn as wires and boxes” but never says what those refer to; the page could have clarified the diagram language.
- **What the artifact and the records support:** "drawn as wires and boxes" is the page's own image and the page never says what drawing it refers to.
- **What would fix it:** Name the drawing: "drawn as wires and boxes" should say whose drawing, or the caption should describe it in the reader's words (D477 is the precedent for captioning a picture honestly).

### Q18 — On the home page list, what does “foundations” mean in “What mathematics...

> On the home page list, what does “foundations” mean in “What mathematics sits on — foundations”?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “What mathematics sits on — foundations,” but does not define foundations; that explanation could have been included.
- **What the artifact and the records support:** "foundations" is a topic label with no gloss.
- **What would fix it:** Same class as Q13: "foundations - the mathematics underneath the topics" in the same line.

### Q19 — On the home page list, what does “language model” mean here

> On the home page list, what does “language model” mean here? Is it a program, a machine, a topic, or something else?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page uses “language model” without defining it, but it could have explained the term directly.
- **What the artifact and the records support:** "language model" appears unexplained.
- **What would fix it:** Same class: "language model - a program that predicts the next word" at first use.

### Q20 — On the home page, what does the button-like “the rest of the...

> On the home page, what does the button-like “the rest of the list →” do? Does it open the club’s “chat”, show the full list here, or take me somewhere else?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “The whole list is on the chat page,” so the “rest of the list” affordance is answerable from its own wording.
- **What the artifact and the records support:** the built byte is `<a href="/chat#threads" data-cta="chat-page">the rest of the list →</a>` (@measured 2026-11-30); the destination is a page of this site, and the control's words do not say so.
- **What would fix it:** The control reads "the rest of the list ->" while its href is /chat#threads. Say where it goes: "the rest of the list, on the chat page ->".

### Q21 — On the home page, are the pictures and captions clickable

> On the home page, are the pictures and captions clickable? Do they open something, or are they only descriptions? What does “leaf” mean in the caption?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page gives captions and alt-like wording but never says whether images/captions are clickable or what “leaf” means, so the page could have answered both.
- **What the artifact and the records support:** the figure and its caption carry no anchor (@measured 2026-11-30); "leaf 122" is library vocabulary the persona has never met, and D477's skip-link round shows the repo can caption a picture honestly.
- **What would fix it:** The figure and its caption carry no anchor, so the honest fix is a caption that says the picture is not a link and names what it shows in words a newcomer knows ("leaf 122" is library vocabulary).

### Q22 — On the home page “How it works”, what does “Walk in, find...

> On the home page “How it works”, what does “Walk in, find a table, buy a coffee if you want one — that is the rent” mean? Is there a fee, or is the coffee optional?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “buy a coffee if you want one — that is the rent,” which directly answers that the coffee is optional and functions as the informal “rent.”
- **What the artifact and the records support:** the next line on the same card says "Free.", so the page has the answer; the fault is that "that is the rent" reads as a charge before it.
- **What would fix it:** Put "Free." before "that is the rent", or re-word so "rent" does not read as a charge: "Walk in, find a table, buy a coffee if you want one - there is nothing to pay."

### Q23 — On the home page, if the club is “Free”, what exactly is...

> On the home page, if the club is “Free”, what exactly is “an RSVP with your name”? Is it required, optional, or just a way for the club to know people are coming?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page says “No membership needed — you just come; an RSVP with your name is all the club asks,” which answers the RSVP point.
- **What the artifact and the records support:** "an RSVP with your name is all the club asks" is printed; whether it is required or merely helpful is not stated anywhere on the page.
- **What would fix it:** The page says an RSVP is "all the club asks" but never says whether missing it costs anything. It cannot print that until the club answers (Q24's ask).

### Q24 — On the home page, does “Usually three to seven people at a...

> On the home page, does “Usually three to seven people at a table” tell me how many places are available? What happens if I come without an RSVP?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** `/`
- **Blind grader's line:** C: The page gives a turnout estimate but does not state the club’s rule for people without RSVP; that is club practice the owner would answer.
- **What the artifact and the records support:** whether a walk-in without an RSVP is turned away is the club's own practice - the page has no fact to print until the club states it.
- **What would fix it:** ASK - this is the club's practice, not a design choice. Once the club states whether a walk-in without an RSVP is turned away, the sentence goes in the "How it works" card through the same sourced-slot path MS51 used (D381), and `check:census-rows` holds the citation.

### Q25 — On the home page, “Dates can change - check here before you...

> On the home page, “Dates can change - check here before you plan around one” says “here”. Which page is “here”? Is this page the most reliable place, or is there another calendar-like page I should follow?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records settle the “page of record” naming and the `/schedule` → `/dates` cleanup, so the reliable page is settled outside the page text.
- **What the artifact and the records support:** "check here" has no link and no page name; /dates is the page of record (D218, D374) and the sentence sits in the "How it works" card where a link would fit.
- **What would fix it:** Link it. "check here before you plan around one" has an obvious target - /dates, the page of record (D218, D374) - and the sentence sits in a card that already links elsewhere.

### Q26 — On the home page bottom, what does “rebuilt on Nov 30, 2026”...

> On the home page bottom, what does “rebuilt on Nov 30, 2026” mean? Is that the last time someone checked the dates, or only the time the page text was assembled?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/`
- **Blind grader's line:** A: The page itself says “rebuilt on Nov 30, 2026” and “Every date on it was copied from the club's schedule when the build ran,” distinguishing page assembly from date checking.
- **What the artifact and the records support:** the footer's own two sentences - "This page was rebuilt on Nov 30, 2026. Every date on it was copied from the club's schedule when the build ran." - are exactly the distinction the reader is asking for, printed as two facts without saying they are different events.
- **What would fix it:** The footer already prints both facts as two sentences; make the distinction explicit in one: "rebuilt Nov 30, 2026 from the schedule the club last published on Nov 13". That is the same pair `check:provenance` already words (D431's refusal of an age form is about the card, not the footer).

### Q27 — On the home page bottom, what is the “schedule” that the dates...

> On the home page bottom, what is the “schedule” that the dates were “copied from”? Is it the club’s calendar, a “Meetup” page, the “Discord” “chat”, or something else?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** `/`
- **Blind grader's line:** B: Decision records establish Mobilizon/club-of-record publishing and event-syndication architecture, answering what the copied schedule source actually is.
- **What the artifact and the records support:** D171 records that the site publishes its own event snapshot and Mobilizon is the club's authoring surface; `data/events.json`'s `source.fetchedAt` is 2026-11-13T17:05:33Z @measured 2026-11-30. The page says only "the club's schedule".
- **What would fix it:** Name the schedule in words the reader can verify: "the club's own calendar, last copied Nov 13". The record that answers it (D171) says Mobilizon; the page can say "the club's calendar" and the stamp - it cannot silently assume the reader knows the authoring platform.

### Q28 — On the Dates page, are the date boxes themselves links to sign-up...

> On the Dates page, are the date boxes themselves links to sign-up pages? The page says each date links to a sign-up page, but I do not see a clear sign-up button inside the date boxes.

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records define sign-up links as sitting on the date and the schedule row carrying one Meetup action, so the link structure is settled outside the page.
- **What the artifact and the records support:** the /dates lede promises "Each one links to the page the club posts its sign-up on" and the three built rows carry only the standing Meetup and Facebook group anchors (@measured 2026-11-30 `.design/rendered/dates.html`); D259 and D361 rule that a row's primary is that date's own page, and none exists for these dates.
- **What would fix it:** The lede promises "Each one links to the page the club posts its sign-up on" and the shipped rows carry only the standing group links. Either the lede matches the rows (the cheapest fix, a slot change) or per-date pages are built (a scope decision, priced in the MS55 doc). A page that promises a link it does not paint is a defect the reader found in one look.

### Q29 — On the Dates page, where is the RSVP or sign-up action for...

> On the Dates page, where is the RSVP or sign-up action for each date? I see “Join the Meetup group” and “Join the Facebook group”, but not “RSVP” or “attend”.

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records define RSVP as a resolver/label system with no separate count and the date row carrying the Meetup action, answering the missing RSVP affordance.
- **What the artifact and the records support:** the rows print group joins, not a per-date RSVP; `SignUpLinks.astro` already prints the reason ("No sign-up page for this date yet") under the list, so the page holds the answer and does not put it beside the date.
- **What would fix it:** Print the reason beside the date instead of under the list: the component already writes "No sign-up page for this date yet" at the foot of the page; moving it into the row is a placement change, not new content.

### Q30 — On the Dates page, are the words “Social” and “Study session” links,...

> On the Dates page, are the words “Social” and “Study session” links, buttons, filters, or just section labels? If I tap them, would they change the list?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records treat “Social” and “Study session” as format words/series headings rather than interactive filters, settling their role.
- **What the artifact and the records support:** "Social" and "Study session" are `<h2 data-series-heading=...>` with a sibling count span (MS53, D517), not controls; the page gives no cue that they are labels rather than filters.
- **What would fix it:** The group headings are labels, not filters. One clause in the section lede ("grouped by what the evening is, not a filter you can switch") removes the question.

### Q31 — On the Dates page, why are the dates grouped by type instead...

> On the Dates page, why are the dates grouped by type instead of shown from soonest to latest? How do I know which meeting is next without counting or reading carefully?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records establish that `/dates` groups rows by series, so the grouping behavior is settled outside the page.
- **What the artifact and the records support:** D517 (2026-11-30) is the ruling that `/dates` groups its rows by series and puts the count beside the h2; the index line carries it and the page states no reason.
- **What would fix it:** The ruling (D517) exists and the page states no reason. A page that orders rows one way owes the reader the sentence that says why; "within each group, soonest first" costs one clause.

### Q32 — On the Dates page, the first meeting shows “Central”, but the second...

> On the Dates page, the first meeting shows “Central”, but the second meeting does not. Is the time zone missing, or is it supposed to be understood?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records say the zone word opens each venue group, so the omitted zone is understood through the venue grouping rule.
- **What the artifact and the records support:** D397 supersedes D327 and rules that the zone word opens **each venue group**, not each page, and the grouping comes from the `data-venue-key` handle the row prints; the artifact agrees (@measured 2026-11-30: "Central" on Dec 5 and Dec 9, not on the second Angel Food row, Dec 19).
- **What would fix it:** The zone word opens each venue group by rule (D397), so the second row of a group legitimately loses it. Either print the zone on every row of a group, or say the group shares a venue and a time - the reader should not have to infer that the missing word means "the same".

### Q33 — On the Dates page, what does “Last checked Nov 13, 2026” apply...

> On the Dates page, what does “Last checked Nov 13, 2026” apply to? Is the whole date list checked at that time, or only part of it?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records set provenance thresholds and dated-stamp rules, so what “Last checked” means is settled in project records rather than the page alone.
- **What the artifact and the records support:** "Last checked Nov 13, 2026" is the harvest stamp `source.fetchedAt` and it belongs to the whole list (Schedule.astro and `src/lib/provenance.mjs`), but the page never says "the whole list".
- **What would fix it:** Say what the stamp covers: "Last checked Nov 13, 2026" becomes "the whole list was last copied on Nov 13, 2026". `check:provenance` owns the phrase, so the wording change goes through its selftest (D431's boundary).

### Q34 — On the Dates page, the line “Between meetings:” does not name a...

> On the Dates page, the line “Between meetings:” does not name a date. Which date is “this date” referring to?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/dates`
- **Blind grader's line:** A: The page says “Between meetings: … this date” without naming the date, so the missing reference is a page omission rather than a record-settled fact.
- **What the artifact and the records support:** `SignUpLinks.astro` documents that the standing row is stamped with the FIRST date the page prints, so "this date" is Dec 5; the component knows it and the sentence names nothing.
- **What would fix it:** Name the date in the sentence: "Dec 5 has no sign-up page yet". `SignUpLinks.astro` already knows the first date the page prints, so the fix is printing a fact the component holds.

### Q35 — On the Dates page, “No sign-up page for this date yet” tells...

> On the Dates page, “No sign-up page for this date yet” tells me to “ask in the chat”. Is the “chat” the same thing as the “Discord” link? What exact words or button should I use?

- **Pile:** delegate **A** / blind **C** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** C: The page says to “ask in the chat,” but the exact words or button to use are club practice the owner would supply.
- **What the artifact and the records support:** "ask in the chat" carries no link while the band two lines below carries "Join the Discord server" (@measured 2026-11-30); the page owns the connection and does not draw it.
- **What would fix it:** "ask in the chat" carries no link while the band two lines below carries the Discord invite. Draw the connection in the sentence (D467 rewrote this block precisely to name the noun and the benefit together).

### Q36 — On the Dates page, what does “Add to a calendar” do

> On the Dates page, what does “Add to a calendar” do? Does it add every date on the page, only one date, or open a choice of apps?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records establish the ICS/calendar-feed contract and where its reach is stated, answering how “Add to a calendar” works.
- **What the artifact and the records support:** "Add to a calendar" is `<a href="/events.ics" data-cta="calendar-feed">` (@measured 2026-11-30) - one file, every open date in the window, no per-date file. Nothing on the page says so.
- **What would fix it:** Say what the file is: "Add to a calendar - one file with every date on this page". There is no per-date file, and the reader's only way to learn that is to open it.

### Q37 — On the Dates page, how do I know which calendar app to...

> On the Dates page, how do I know which calendar app to use? If “Google, Apple and Outlook can all follow it”, is there one link I tap, or do I need to pick one?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records settle the calendar-feed contract and its published reach, so the app-following behavior is a project decision rather than page wording.
- **What the artifact and the records support:** the band line "Google, Apple and Outlook can all follow it, and it changes when the club changes a date" is the answer; the reader's puzzle is that one control reads like a choice of apps.
- **What would fix it:** One control, one file, any app: "Add to a calendar - the same file works in Google, Apple and Outlook". The band line already contains the answer; the control's label is where the confusion starts.

### Q38 — On the Dates page bottom, are “Add to a calendar”, “Join the...

> On the Dates page bottom, are “Add to a calendar”, “Join the Meetup group”, “Join the Discord server”, and “Join the Facebook group” links or buttons? If I tap them, do they open external pages?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records govern outbound link labels, standing rows, and new-tab suffix derivation, settling whether those controls are external links.
- **What the artifact and the records support:** all four are anchors, three with `target="_blank"` (@measured 2026-11-30); the new-tab cue exists only in screen-reader text.
- **What would fix it:** The new-tab cue is screen-reader only. Make it visible for the four band links, the same fix as Q5, and `check:ext-links`' qualifier is the rule that already governs it.

### Q39 — On the Dates page bottom, what does “Discord server” mean in practical...

> On the Dates page bottom, what does “Discord server” mean in practical terms? Is it a chat room, a list of channels, or just the name for the club’s place?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records define Discord’s role in the club’s chat/archive architecture, so “Discord server” is answered by project records.
- **What the artifact and the records support:** "server" is platform vocabulary used unexplained; the home page says "The club keeps its own Discord server, and the invite adds you to it", which states the action and not the thing.
- **What would fix it:** Gloss the platform word where the club uses it: "the club's Discord server - the chat room people actually talk in, and the invite adds you to it".

### Q40 — On the Dates page footer, “Ask for the host; they’re usually the...

> On the Dates page footer, “Ask for the host; they’re usually the one with the laptop open.” How would I know who the host is if I have never been there? Is there a link or a name shown?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** `/dates`
- **Blind grader's line:** C: The page says “Ask for the host,” but who the host is and how to identify them in person is club practice the owner would answer.
- **What the artifact and the records support:** who hosts an evening, and whether the club would ever print a name, is the club's own practice - the page cannot print a fact the club has not stated.
- **What would fix it:** ASK - who hosts an evening is the club's answer, not the site's. If the club names hosts, the row gains a venue-adjacent field the handoff standard would have to carry (docs/spec/event-data-handoff.md is the gate half of that question).

### Q41 — On the Past meetings page, are the entries like “Nov 25, 2026...

> On the Past meetings page, are the entries like “Nov 25, 2026 — Study session” links? If I tap them, do they open details, a sign-up page, or nothing?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/past`
- **Blind grader's line:** B: Decision records settle the `/past` shelf behavior and its link status, so whether past entries are links is settled outside the page.
- **What the artifact and the records support:** the built row is `<li data-surface="past-row" data-date="2026-11-25"><time datetime="2026-11-25">Nov 25, 2026</time> — Study session</li>` with no anchor (@measured 2026-11-30 `.design/rendered/past.html`); the page never says what a finished date is for.
- **What would fix it:** A past row is a date and a series name with no destination. Either give it one - the club's own page for that date, or the Meetup event page the snapshot already carries in `url` - or state plainly that a finished date has no page. Both are priced in the MS55 doc; the current state is the one the reader could not resolve.

### Q42 — On the Past meetings page, the title says the list shows finished...

> On the Past meetings page, the title says the list shows finished dates that “was not called off”. What about meetings that were called off? Are they missing from this page?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/past`
- **Blind grader's line:** A: The page title itself says the list shows finished dates that “was not called off,” so cancelled meetings are omitted by the stated page rule.
- **What the artifact and the records support:** the page computes `closedOff` - 3 rows dated before today carry `status: CANCELLED` @measured 2026-11-30 from `data/events.json` - and prints that count only in the empty branch, which today does not paint; a reader with two dates listed is told nothing about the three called off.
- **What would fix it:** The page computes `closedOff` - three rows before today are CANCELLED - and prints that count only in the empty branch, which does not paint today. Print it in the lede: "3 evenings were called off". `check:rsvp-page` rule 10 already refuses a past page that mentions a cancelled date it does not hold.

### Q43 — On the Past meetings page, why do the past entries not show...

> On the Past meetings page, why do the past entries not show times or places? Are those details hidden, or are they only on another page?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/past`
- **Blind grader's line:** A: The past list omits times and places without saying where those details are; the page could have stated whether they are hidden or elsewhere.
- **What the artifact and the records support:** `data/events.json` carries `venue{name,street,city}`, `start` and `end` for every row (@measured 2026-11-30), so the time and place exist and the row prints date and series only.
- **What would fix it:** `data/events.json` carries `venue{name,street,city}`, `start` and `end` for every row, so the time and place exist and the row chooses not to print them. Either print them, or say why the list is date-and-kind only. The design consequence is priced: adding a venue or a link makes `check:row-geometry` apply and deletes the exemption in `design/section-scope.json` in the same commit (its trigger is written out).

### Q44 — On the Past meetings page, it says the club keeps its sessions...

> On the Past meetings page, it says the club keeps its sessions on its “Meetup group page”, but the page also says dates are from “our own calendar”. Which source is this list actually using?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/past`
- **Blind grader's line:** B: Decision records identify Mobilizon/club-of-record and the site’s publishing role, resolving the source contradiction left on the page.
- **What the artifact and the records support:** the lede says "our own calendar" and the sentence below says the club keeps its sessions on its Meetup group page; both are printed and the page never reconciles them.
- **What would fix it:** Name the authority: "the club's own calendar is the record; Meetup is where the club posts sign-up". Two sentences are already printed on the page; the missing thing is the word that ranks them.

### Q45 — On the Past meetings page, “a meeting that has already happened stays...

> On the Past meetings page, “a meeting that has already happened stays listed there” — what does “there” mean? Is it the “Meetup group page”, this page, or something else? Is there a visible link to it?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** `/past`
- **Blind grader's line:** A: The page’s own sentence names the Meetup group page before saying “stays listed there,” so “there” is answerable from the page wording.
- **What the artifact and the records support:** "there" refers to the Meetup group page named in the same sentence - the answer is in the sentence, and MS41 (D467) rewrote this block precisely so the noun and the benefit appear together.
- **What would fix it:** Replace "there" with the page's own name. "a meeting that has already happened stays listed here" answers the question in the same sentence.

### Q46 — On the Past meetings page, what is “The dates still to come...

> On the Past meetings page, what is “The dates still to come are the page of record”? Which page is “the page of record”? Is it the Dates page?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/dates`
- **Blind grader's line:** B: Decision records settle the “page of record” naming and the `/dates` route as the canonical surface, answering which page is meant.
- **What the artifact and the records support:** the anchor is "The dates still to come" → /dates (@measured 2026-11-30), so the page answers it; "page of record" is this site's own term (D218, D374) and is not glossed.
- **What would fix it:** "page of record" is this site's internal vocabulary (D218, D374). Say what it means: "the dates the club publishes - the ones this page keeps".

### Q47 — On the Past meetings page, I do not see a “Last checked”...

> On the Past meetings page, I do not see a “Last checked” time. How do I know when this list of past meetings was last looked at?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** `/past`
- **Blind grader's line:** B: Decision records set provenance/freshness thresholds for dated surfaces, so the project’s rules answer how freshness is judged even though the page lacks a “Last checked” line.
- **What the artifact and the records support:** /past is a RULED surface in `check:dated-surfaces` (D374's entry) and the page already reads the snapshot that carries the harvest stamp, so a "Last checked" line is available and is not printed.
- **What would fix it:** /past is a RULED dated surface (`check:dated-surfaces`, D374) and the page already reads the snapshot that carries the harvest stamp, so the line is available and simply is not printed. Whether it should be is priced in the MS55 doc; the cheapest version is one clause naming the copy date.
