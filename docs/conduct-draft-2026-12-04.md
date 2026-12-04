# Conduct: a draft the club has to sign

**Status: drafted, unsigned.** Nothing in this file is shipped copy. It is the raw material **MS75**
is waiting for: the sentences a `/conduct` page would need, sourced, adapted, and marked where the
club still has to answer. `src/`, `dist/` and every gate are untouched by this file beyond the rows
that index it.

**Why the delegate cannot close this row.** A conduct policy is a claim about a club, not a component:
**D247** put the words with the club, **D461** forbids a sentence reaching a page before the operator
signs it. So the work that can be done from this seat is the drafting and the pricing; the signing is
the club's.

---

## The source, named and dated

The operator's instruction was "copy what an ACM chapter has". An ACM student chapter's conduct rule
is not a separate document; it is one article of the model bylaws every chapter is expected to adopt.

> **Article IX: Code of Conduct** (Model Bylaws, Appendix A, *Student Chapter-in-a-Box: A practical
> guide to starting, running and marketing your Student Chapter*, Association for Computing
> Machinery)
>
> 1. "Harassment or hostile behavior is unwelcome, including speech that intimidates, creates
>    discomfort, or interferes with a person's participation or opportunity for participation, in a
>    Chapter meeting or Chapter event. Harassment in any form, including but not limited to
>    harassment based on alienage or citizenship, age, color, creed, disability, marital status,
>    military status, national origin, pregnancy, childbirth- and pregnancy-related medical
>    conditions, race, religion, sex, gender, veteran status, sexual orientation or any other status
>    protected by laws in which the Chapter meeting or Chapter event is being held, will not be
>    tolerated. Harassment includes the use of abusive or degrading language, intimidation, stalking,
>    harassing photography or recording, inappropriate physical contact, sexual imagery and unwelcome
>    sexual attention. A response that the participant was "just joking," or "teasing," or being
>    "playful," will not be accepted."
> 2. "Anyone witnessing or subject to unacceptable behavior should notify a Chapter officer or ACM
>    Headquarters."
> 3. "Individuals violating these standards may be sanctioned or excluded from further participation
>    at the discretion of the Chapter officers or responsible committee members."
>
> And, from **Article III: Membership**, clause 3: "Membership shall not be restricted according to
> race, creed, age, gender, disability, nationality, sexual orientation, economic status, veteran
> status, or parenthood."

@retrieved 2026-12-04 from `https://www.acm.org/binaries/content/assets/chapters/chapter-in-a-box_student.pdf`
(Appendix A, Articles III and IX; the PDF's own table of contents lists Appendix A at page 14).

**Why not the ACM Code of Ethics.** That document is the profession's ethics code — harm, honesty,
discrimination, privacy, leadership — adopted by the ACM Council on 2022-06-22 per its own closing
note ("This Code and its guidelines were adopted by the ACM Council on June 22nd, 2018") @retrieved
2026-12-04 from `https://www.acm.org/about-acm/code-of-ethics`. It governs how a computing professional
works. A math club meeting in a bakery is not a computing profession's workplace, and a page that
quoted professional ethics to a first-time visitor would answer a question nobody asked. The **bylaws
article** is the one that speaks about behaviour *at a meeting*, which is exactly the surface the site
needs. (The club is not an ACM chapter; the bylaws are borrowed as a shape, not as an authority.)

**The comparable club.** NYC Resistor, the member-run makerspace this repo already compares against,
carries conduct as its own page: **364 words** of `<main>` text, 2,252 px tall at 1240, with "code of
conduct" appearing 3× on their home, 7× on participate, 3× on calendar and 5× on contact, and a
reporting route of `conduct@nycresistor.com` plus an incident form @measured 2026-12-03 by
`design/nycresistor-inventory.mjs` over bytes saved in `.design/nycresistor-2026-12-03/`. That is the
bar this draft is written against: a page, a named way to report, and consequences stated rather than
implied.

---

## The draft, in the club's register

Register is `club-voice` from `design/copy-contract.json`: the club speaking about itself, present
tense, no promise this tree cannot ground (**D92**). Reader is `first-visitor`, the reader the author
ruled for every page on 2026-11-19. Bracketed slots are questions the club has to answer, not
placeholders waiting for a delegate to fill (**D92**, **D415**).

### 1. Anyone can come

No membership is needed. You just come; an RSVP with your name is all the club asks.
*Grounded: `src/content.json` `membershipRule`, asOf 2026-11-17.* The ACM bylaws' non-discrimination
clause becomes, in the club's own terms: nobody at the table is chosen by age, how long they have
done math, what they study, or whether they have come before.

### 2. The table is shared

People bring textbooks, problem sets and half-finished projects. Nobody is teaching and nobody is
being tested.
*Grounded: `src/content.json` `studySessionShape`, asOf 2026-11-18.* The conduct rule that follows from it: the person working on the problem in front of you is
using the table too. Talking over them, taking the board, or explaining a result to the room instead
of answering the question asked are the three ways a shared table stops being shared.

### 3. What is not welcome

Hostile or harassing behaviour is not welcome at a meeting or in the club's chat: abusive or degrading
language, intimidation, stalking, photographing or recording someone without asking, inappropriate
physical contact, sexual imagery, unwelcome sexual attention, and remarks about a person's age, race,
religion, gender, disability, nationality, sexual orientation, economic situation, veteran status or
family status. "I was just joking" is not an answer to any of them.
*Adapted from Article IX clause 1, quoted above @retrieved 2026-12-04.*

### 4. What happens when something goes wrong

Tell whoever is running the evening, or say it in the club's chat, where the people who set the dates
read it. **[the club names the person or address a concern reaches — a name, an email, or a rule
that says "whichever of us is at the table"]** The club asks the behaviour to stop. If it does not,
the person may not be invited back.
*Adapted from Article IX clauses 2 and 3. The reporting route is the club's: NYC Resistor has an
address and a form; this site has no conduct address in any tracked file @measured 2026-12-04 by
`git grep -il conduct src/` — 0 files.*

**Who sets it.** The club's leadership. The only person the site names today is Alex Berg, who sets
the club's dates and reads its chat — a sourced slot, not a title
(`src/content.json` `leadership`, asOf 2026-12-03). Naming a conduct officer is the club's decision,
and the bylaws' own model is a chair, a vice chair and a treasurer; this club has none of those roles
in any tracked record.

---

## The four questions the club has to answer

1. **The tagline sentence** (**A1**, adopted on 2026-12-04 by **S169**/**D564**): one line in
   `<title>` and `og:description`, painted nowhere on the page. The artifact already carries the
   descriptor "a Minneapolis math club" in both slots, coupled by `scripts/check-copy.mjs`; a tagline
   is a different thing from a descriptor — it is the club's own sentence about itself. The club has
   never written one: "A book, a room, and whoever shows up" was retired with the 2026-11-07 rebrand
   (`docs/reply-to-the-design-read-2026-11-15.md` §5 records it as gone from the tree).
2. **Where a concern goes.** An address, a name, or the "whoever is at the table" rule. One of these
   has to be written down, because a policy with no reporting route is a statement, not a policy.
3. **Whether the rule reaches the chat as well as the room.** Article IX says "Chapter meeting or
   Chapter event"; the club's chat is where the site sends a stranger, so the draft says yes. The club
   decides.
4. **Whether consequences are named.** Clause 3 of the bylaws says sanction or exclusion. Naming a
   consequence makes the page a policy; leaving it out makes it a wish. This draft names it.

---

## What it will cost, priced before anyone builds it

From `design/surface-fit/report.json` and `design/ms45-variations/report.json`, both measured against
the artifact this tree builds:

- **`/conduct` as its own route** (the surface MS45 §B originally omitted, which is why **MS75**
  exists): chrome **629 / 556 / 524 px** at 320 / 390 / 1240; the conduct skeleton on that chrome measures
  **1,372 / 1,211 / 1,055 px** in total, so the body itself costs **743 / 655 / 531 px** @measured 2026-12-04
  by `node design/surface-fit.mjs`.
- **The band link that makes it reachable: +32 px at every width** — the closing band goes from
  589.3 to 621.3 px at 320, 483.5 to 515.5 at 390, 443.5 to 475.5 at 1240, measured against the shipped home
  page in the same harness @measured 2026-12-04 by `node design/surface-fit.mjs` (`newRoute.bandLinkCost`,
  `newRoute.bandLinkFooter`); rows P0 and P1 of `design/ms45-variations/report.json` give the same **+32** @measured 2026-12-03. **Ruled:** the band is how the page is reached, and a fifth nav label stays refused (**S173**, **D568**).
- **A fifth nav label: refused.** "Conduct" needs **335 px against the 276 px** the floor rung offers at 320
  (**59 px over**) and **375 against 346** at 390 @measured 2026-12-04 by `node design/ms45-variations.mjs`
  row C3; it fits at 1240 (501 of 1164), so the refusal is about the narrow rungs, not the nav as an idea.
  `check:render`'s nav-fit rule is the gate that fails it, and the shipped four-item row already needs
  266 of 276 — **10 px** of slack @measured 2026-12-04 by `node design/nav-lockup.mjs --no-build`. Both
  halves now sit in `design/surface-fit/report.json` under `nav.refused` (`widthsThatFail: [320, 390]`).
- **Two gate obligations before a byte ships**: a `design/section-scope.json` register row for the new
  region (`check:section-scope` R1) and a declared `data-cta` id in `src/lib/links.mjs`
  (`check:cta-context`) @measured 2026-12-04 by running both gates against the specimen page.

And the order, which is ruled (**S141**): the intent row in `design/copy-index/intents.json` is
authored **first**, the evidence regenerated, then the `design/copy-contract.json` row, then the
markup. A conduct page written first produces an index that records whatever the page happened to
say, which is the defect the index exists to remove.

---

## What this file does not decide

The policy itself (**D247**); whether `/conduct` ships and when (**MS75**, blocked on these
sentences); the merge, the push and the deploy (**D42**, **D124**).

**What it does decide, and why it is a record rather than a note.** Drafting an unsigned policy is a
deliverable only if a later session can find it: this document is routed by `docs/README.md`, and its
reasoning is **D567**. How the page would be reached is **D568** / **S173**, priced before anyone built it.
