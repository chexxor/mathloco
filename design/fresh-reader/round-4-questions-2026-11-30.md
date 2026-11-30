# Round 4 — the calendar-keeper reads the built site

**Every question the blind reader asked, annotated.** One section per question. Each quote block is
the reader's own line, copied verbatim from `design/fresh-reader/round-4/pass-answer.md` by this
instrument, and the pile line is read from `round-4/grading-union.md`. `node design/fresh-reader/check-report-coverage.mjs --round=4`
fails this file if a question is missing or a quote has drifted from the answer file.

## The run

| | |
|---|---|
| reader | `strata/qwen3.8-flash-next-q2_0` — the host's own local model over loopback. **A model, not a human.** |
| reader run | 277.0 s, exit 0; started in `/tmp/fresh-reader-pass-640421-0X5rk5 (outside the repository)`, `--no-tools --no-session --no-context-files --no-skills` |
| grader | the same model, blind: 308.0 s, exit 0 |
| OS | Linux native (no wsl, no docker), node v24.22.1 |
| material | 9 files — 7 images, |
| persona | `design/fresh-reader/persona.md`, changelog **version 1**; body sha256/16 `22eefa7a808d963f` |
| grading rule | `design/fresh-reader/grading-rule.md`, changelog **version 1**; body sha256/16 `32a72ca98a91e11d` |
| questions | **103** numbered lines in the answer file; **103** annotated here (100%) |
| piles | delegate A:89 B:6 C:8 X:0 · blind A:70 B:20 C:7 X:6 · **union A:93 B:5 C:5 X:0** |
| disagreements | **27 of 103**, listed one per line in `round-4/grading-blind.md`, never averaged |
| the reader picked up our vocabulary | 2 word (a measurement, not a failure) |

Union rule, written into `grading-rule.md`: **a question is pile A if either grader puts it in A.** The
delegate is the party that builds and changes the site, so the interested party cannot shop for a
lenient pile. The union is re-taken by one command and no model call: `node design/fresh-reader/grade.mjs --union-only --round=4` —
the totals in this table are that command's output.

Pile key — **A** the page could have answered it (a fault in the page) · **B** a tracked record answers
it and the page deliberately does not · **C** the operator or the club answers it · **X** about the exercise.

## The questions, annotated

### Q1 — **chat-1240 and chat-390**: In the header, what does “Matheapolis” mean

> **chat-1240 and chat-390**: In the header, what does “Matheapolis” mean? Is it the club’s name, the page name, or something I can tap?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D240 explicitly says “The club is Matheapolis,” which answers what the header word is.
- **What the artifact and the records support:** the built `<title>` is "Chat - Matheapolis, a Minneapolis math club" (@measured 2026-11-30 in `.design/rendered/chat.html`), so the page knows the word is the club's name and prints it in the header with no gloss.
- **What would fix it:** Name the club in the header's own words: the wordmark carries `aria-label="Matheapolis, home"` (@measured 2026-11-30) and the built `<title>` says "a Minneapolis math club" - one clause beside the mark, "Matheapolis - a Minneapolis math club", costs no geometry and answers the question where it is asked.

### Q2 — **chat-1240 and chat-390**: What does “Dates 5 Dec” mean

> **chat-1240 and chat-390**: What does “Dates 5 Dec” mean? Is it a link to all dates, the next meeting, or just a date shown in the header?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D311 describes the nav/subordinate date as chrome copy of the page of record, not just an unexplained header token.
- **What the artifact and the records support:** the header word is an anchor `href="/dates"` whose aria-label is "Dates 5 Dec, next meeting Saturday, Dec 5" (@measured 2026-11-30); the visible text is the four words a plain label would print.
- **What would fix it:** The nav chip's accessible name already says "Dates 5 Dec, next meeting Saturday, Dec 5" (@measured 2026-11-30); paint the word "next" in the visible text so the visible and spoken names agree.

### Q3 — **chat-1240 and chat-390**: In a calendar app, a date would usually show...

> **chat-1240 and chat-390**: In a calendar app, a date would usually show the next event clearly with time and place. Why does this header only show “Dates 5 Dec”?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page itself shows only “Dates 5 Dec” and gives no reason for omitting time/place, so the page could have said more.
- **What the artifact and the records support:** /dates carries the time and the venue and the page links to it; the header's own words could say "the next meeting - the time and place are on the dates page".
- **What would fix it:** The chip cannot hold time and place without breaking the nav's measured width budget (`check:space`); the honest fix is the word "next", not more pixels - the detail is one tap away on /dates.

### Q4 — **chat-1240 and chat-390**: Is “Chat” in the header the current page, or...

> **chat-1240 and chat-390**: Is “Chat” in the header the current page, or is it a link to another place?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page’s own header and title make “Chat” part of the page, but do not state whether it is a link or current page.
- **What the artifact and the records support:** "Chat" is `<a href="/chat">` (@measured 2026-11-30); a page never says which of its own nav words are the page you are on.
- **What would fix it:** A nav label that is the current page should read as current: `aria-current="page"` plus the underline every other link on the site carries, so the reader is not guessing which words are clickable.

### Q5 — **chat-1240 and chat-390**: What does “Join” in the header mean

> **chat-1240 and chat-390**: What does “Join” in the header mean? Join the chat, join the club, join a group, or something else?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D390 settled that the nav label for the join page is “Join,” answering what the header “Join” means.
- **What the artifact and the records support:** "Join" is an anchor to /join (@measured 2026-11-30); the label does not say join what, and the page has no sentence that does.
- **What would fix it:** "Join" alone reads as joining the chat you are standing in. The nav word is held by `check:naming` (D309), so the fix is the /join page's own heading, not a nav change - or the underline cue from Q4.

### Q6 — **chat-1240 and chat-390**: Is “The club’s chat” the actual chat, or a...

> **chat-1240 and chat-390**: Is “The club’s chat” the actual chat, or a page about the chat?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “The club’s chat” but does not say whether that is the live chat itself or a page about it.
- **What the artifact and the records support:** the h1 is "The club's chat" and the lede "The live channel, and the threads worth reading" — the page names a thing it is not, and never says the chat itself lives in Discord.
- **What would fix it:** Say what the page is in its first line: "The club talks in Discord. This page is what we keep from that conversation." The h1 names a thing that is not on the page (D409 already renamed it once for exactly this reason).

### Q7 — **chat-1240 and chat-390**: Where does the club’s chat happen

> **chat-1240 and chat-390**: Where does the club’s chat happen? Is it online, in a room, or on a separate app?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions repeatedly identify Discord as the chat/membership platform (e.g. D84, D274), even though the page does not state the chat location clearly.
- **What the artifact and the records support:** the gloss under the button says "The club keeps its own Discord server, and the invite adds you to it" (@measured 2026-11-30); "Discord server" is the answer the reader is missing, and it is not glossed.
- **What would fix it:** Gloss "Discord server" at first use, the way /dates' lede glosses "social": "the club's Discord - a chat room you join with one link". `check:copy-contract` is the gate that would hold the gloss.

### Q8 — **chat-1240 and chat-390**: What is a “live channel”

> **chat-1240 and chat-390**: What is a “live channel”? Would I see it after joining? How would I know it is active?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page uses “live channel” without defining it or saying how to tell whether it is active.
- **What the artifact and the records support:** "the live channel" is printed with no definition and no activity signal; the page cannot show activity it does not fetch, so the phrase should not be a claim without a clock.
- **What would fix it:** "The live channel" is a promise the page cannot keep - it fetches nothing at request time (D73's topology). Either drop the word "live" or stamp it: the island already stamps its own last read on the populated branch.

### Q9 — **chat-1240 and chat-390**: What are “threads worth reading”

> **chat-1240 and chat-390**: What are “threads worth reading”? Are they side discussions inside the chat, or separate pages?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D464 and D465 say the thread list is a ratified Discord thread archive rendered on /chat, answering what “threads worth reading” are.
- **What the artifact and the records support:** the section's own lede says "Thirty-one threads the club is pulling on" and never says a thread is a Discord conversation the page does not hold.
- **What would fix it:** Define "thread" in the section lede, in the same register /dates uses for "social". One clause, no new markup.

### Q10 — **chat-1240 and chat-390**: What does the button labelled “Join the chat” do

> **chat-1240 and chat-390**: What does the button labelled “Join the chat” do? Does it open a new tab, require an account, ask for approval, or automatically add me?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “opens in a new tab” and “the invite adds you to it,” so it already contains the answer but does not phrase it for the reader.
- **What the artifact and the records support:** the anchor carries `target="_blank"` and an sr-only "on Discord, opens in a new tab" (@measured 2026-11-30); the cue a sighted reader needs is in screen-reader text only.
- **What would fix it:** The button's own words should say what it does: "Join the chat on Discord (opens a new tab)". The qualifier exists, but only in `<span class="sr-only">` (@measured 2026-11-30) - a sighted reader gets nothing the screen reader gets.

### Q11 — **chat-1240 and chat-390**: The text says “the invite adds you to it”

> **chat-1240 and chat-390**: The text says “the invite adds you to it”. Where is the invite? Is the button itself the invite link, or is there a code somewhere?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page mentions an invite but does not say where the invite is, so it could have specified it.
- **What the artifact and the records support:** the button IS the invite (`href="https://discord.com/invite/wx5S7YJSkU"` @measured 2026-11-30); the sentence beside it says "the invite" as if it were somewhere else.
- **What would fix it:** The button IS the invite (@measured 2026-11-30: `href="https://discord.com/invite/wx5S7YJSkU"`). Say so: "the button below is the invite" - one clause in the existing `CALL_TO_ACTION['discord-server'].says` slot (D381's path).

### Q12 — **chat-1240 and chat-390**: What is a “Discord server”

> **chat-1240 and chat-390**: What is a “Discord server”? Is it a chat room, a separate app, or something else?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page mentions Discord but does not explain what a Discord server is for a reader unfamiliar with it.
- **What the artifact and the records support:** undefined platform vocabulary at first use, the same class round 3 logged for "proof assistant" and "Lean".
- **What would fix it:** Same gloss as Q7. `check:copy-contract` already refuses a section with no declared reader; a platform word the reader has never met is exactly the contract's business.

### Q13 — **chat-1240 and chat-390**: Does joining require permission, a password, or approval

> **chat-1240 and chat-390**: Does joining require permission, a password, or approval?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether Discord joining requires permission, password, or approval is a club/owner practice question not settled by the page or records.
- **What the artifact and the records support:** whether this invite needs approval is the club's Discord setting, not a fact the repository holds; nothing here can answer it until the club states it.
- **What would fix it:** ASK - the club's own Discord invite settings. Once the operator states whether approval is required, the sentence goes in the CTA's gloss slot and `check:cta-context` holds it.

### Q14 — **chat-1240 and chat-390**: Why does the page say “The club keeps its...

> **chat-1240 and chat-390**: Why does the page say “The club keeps its own Discord server” but does not show how to reach it safely or what happens if I tap “Join the chat”?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page has a Discord invite button but does not show safe reaching conditions or what happens after tapping, so the page could have answered it.
- **What the artifact and the records support:** the page prints the invite and the gloss and never says what happens on the tap - the answer is in the page's own href, not in its words.
- **What would fix it:** Print what the tap does next to the tap. The gloss slot already exists (D467 wrote this block precisely to name the noun and the benefit together); the missing half is the outcome.

### Q15 — **chat-1240 and chat-390**: What does the heading “What the club is pulling...

> **chat-1240 and chat-390**: What does the heading “What the club is pulling on” mean? Are these topics, discussions, or unread messages?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “Thirty-one threads” but does not explain what “pulling on” means, so it could have clarified the heading.
- **What the artifact and the records support:** "What the club is pulling on" is the section heading; nothing on the page says what the list under it is (topics, messages, or pages).
- **What would fix it:** The heading is voice, not information. Keep it and add the lede that says what the list is: "Subjects the club has argued about in its Discord, from the last two years."

### Q16 — **chat-1240 and chat-390**: Why is “pulling on” used

> **chat-1240 and chat-390**: Why is “pulling on” used? In a chat app, I would expect clear labels such as “current discussions”, “unread threads”, or “pinned topics”.

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page uses the phrase “pulling on” without explaining it; the page could have used a clearer label or definition.
- **What the artifact and the records support:** the reader's expectation ("current discussions", "unread threads") is reasonable; the heading is a voice choice with no gloss beside it.
- **What would fix it:** "Pulling on" is the club's own register (the copy contract's `/chat` row says so). The fix is not to delete it but to make the lede carry the plain noun - the heading can keep its voice if the line under it carries the fact.

### Q17 — **chat-1240 and chat-390**: What does “Thirty-one threads” mean

> **chat-1240 and chat-390**: What does “Thirty-one threads” mean? Are there 31 unread items, 31 open discussions, or 31 recent topics?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D464 and D465 say the 31 items are ratified harvested Discord topics, not simply unread items.
- **What the artifact and the records support:** "Thirty-one threads" is generated from the archive length (census row C5, `generated:`), and the page never says what the 31 are or are not.
- **What would fix it:** Say what the number counts and what it does not: "Thirty-one subjects. We do not print the messages." The count is generated from the archive (census row C5), so the sentence cannot drift from the data.

### Q18 — **chat-1240 and chat-390**: Are the listed thread names links I can tap,...

> **chat-1240 and chat-390**: Are the listed thread names links I can tap, or just titles?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page lists thread titles but does not say whether they are clickable links, so the page could have stated that.
- **What the artifact and the records support:** the 31 rows are `<li class="py-2 ...">{t.topic}</li>` with no anchor (@measured 2026-11-30: 31 list items, 0 anchors in the list); the page prints them in link-shaped rows and never says they are not links.
- **What would fix it:** They are not links (31 `<li>` with no anchor @measured 2026-11-30). Say it in the lede: "These are names, not pages - the conversation itself is in Discord." `check:threads`'s `dead-anchor` rule is the precedent for a gate that refuses a promise the page cannot keep.

### Q19 — **chat-1240 and chat-390**: If I choose one of the listed items, what...

> **chat-1240 and chat-390**: If I choose one of the listed items, what would I see? A thread, a message, a page, or nothing?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page does not say what happens if a thread title is selected, so it could have specified the action.
- **What the artifact and the records support:** same fact as Q18 - tapping does nothing, and the page could say "these are names; the conversation is in Discord".
- **What would fix it:** Same fix as Q18, and it is the cheapest legibility win on this page: one sentence removes 19 of the reader's 103 questions.

### Q20 — **chat-1240 and chat-390**: Why does the thread list not show dates, times,...

> **chat-1240 and chat-390**: Why does the thread list not show dates, times, authors, or how much new activity there is?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D5 and D462 state raw usernames/messages are no longer cached/served and the page uses a filtered view, explaining why authors are omitted.
- **What the artifact and the records support:** `src/components/ThreadArchive.astro`'s own header states the rule - **UNDATED, ON PURPOSE (S088)** - and `publishedThreads()` hands out `{ id, topic }` only (D461), so the record answers it and the page does not.
- **What would fix it:** B, not A: D461 states the rule and `publishedThreads()` hands out only `{ id, topic }` - so the page cannot print a date by construction. The page should still say the rule in one clause, because the reader cannot be expected to know a privacy decision they were never told.

### Q21 — **chat-1240 and chat-390**: How do I know which threads are new, old,...

> **chat-1240 and chat-390**: How do I know which threads are new, old, active, or finished?

- **Pile:** delegate **B** / blind **A** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives no status markers for thread freshness, and the records do not fully answer how a reader would know.
- **What the artifact and the records support:** the archive carries evidence dates (52 entries, 2024-12-07 to 2026-11-12 @measured 2026-11-30 by `node -e` on `data/discord-threads.json`) and D461 keeps them off the page; the reader has no way to know either.
- **What would fix it:** The archive holds evidence dates and the ruling keeps them off the page (S088, D461). If the operator wants a freshness signal, the honest form is a section-level stamp ("the subjects listed were drawn from 2024-2026"), not per-row dates - `check:dated-surfaces` refuses a fourth dated surface (D218, D374).

### Q22 — **chat-1240 and chat-390**: In my chat apps, unread items usually have a...

> **chat-1240 and chat-390**: In my chat apps, unread items usually have a count or a marker. Does the number “Thirty-one” mean unread?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “Thirty-one threads,” but does not state whether that means unread; it could have said so.
- **What the artifact and the records support:** the count is the length of the archive, not unread messages; the page says "threads the club is pulling on" and the reader fills in "unread".
- **What would fix it:** Say plainly what the number is not: "Nothing here is unread - the chat lives in Discord." Same slot as Q17.

### Q23 — **chat-1240 and chat-390**: What do the thread titles mean, such as “Arrow’s...

> **chat-1240 and chat-390**: What do the thread titles mean, such as “Arrow’s theorem and voting methods”?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the thread title but not its meaning, so the page could have explained it.
- **What the artifact and the records support:** a bare title is the whole row; the page could carry one clause per topic or link to the thread.
- **What would fix it:** One clause per topic is the only real fix: "Arrow's theorem - no way of voting can satisfy all three fairness rules at once." Thirty-one bare titles with no gloss is why 31 of the reader's 103 questions are of this class; the operator's bucket decision decides whether the gloss comes from the bucket heading or from the row.

### Q24 — **chat-1240 and chat-390**: What does “Commutative hyperoperations and hyperlogarithms” mean

> **chat-1240 and chat-390**: What does “Commutative hyperoperations and hyperlogarithms” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23 - bare title, no gloss, no link.
- **What would fix it:** Gloss in the row: "hyperoperations - multiplication, exponentiation and what comes after them." A reader who has met none of the words cannot use the line.

### Q25 — **chat-1240 and chat-390**: What does “Constructive foundations of hyperreal numbers” mean

> **chat-1240 and chat-390**: What does “Constructive foundations of hyperreal numbers” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "hyperreal numbers - numbers with infinitesimals in them, a way of doing calculus without limits."

### Q26 — **chat-1240 and chat-390**: What does “Covering points with circle packings” mean

> **chat-1240 and chat-390**: What does “Covering points with circle packings” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "circle packings - how many circles fit in a shape without overlapping."

### Q27 — **chat-1240 and chat-390**: What does “Exact covering of planar points by unit...

> **chat-1240 and chat-390**: What does “Exact covering of planar points by unit disks” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "unit disks - circles of radius 1, and whether you can cover a set of points with them exactly once each."

### Q28 — **chat-1240 and chat-390**: What does “Framing a circle without its center” mean

> **chat-1240 and chat-390**: What does “Framing a circle without its center” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "you can find a circle's centre from a drawing of the circle without measuring it - the club is working out how far that goes."

### Q29 — **chat-1240 and chat-390**: What does “Frobenius theorem on division algebras” mean

> **chat-1240 and chat-390**: What does “Frobenius theorem on division algebras” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "the only dimensions where you can divide like you divide real numbers: 1, 2, 4 and 8."

### Q30 — **chat-1240 and chat-390**: What does “Gambler’s ruin with draws” mean

> **chat-1240 and chat-390**: What does “Gambler’s ruin with draws” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "gambler's ruin - when a gambler runs out of money - and what happens when a round can end in a draw."

### Q31 — **chat-1240 and chat-390**: What does “Generating function techniques in combinatorics” mean

> **chat-1240 and chat-390**: What does “Generating function techniques in combinatorics” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "generating functions - writing a sequence as a polynomial so you can count with algebra."

### Q32 — **chat-1240 and chat-390**: What does “Generating functions and binary representations” mean

> **chat-1240 and chat-390**: What does “Generating functions and binary representations” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "how binary digits and generating functions turn out to describe the same thing."

### Q33 — **chat-1240 and chat-390**: What does “Lambda calculus and interaction nets” mean

> **chat-1240 and chat-390**: What does “Lambda calculus and interaction nets” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "lambda calculus - the smallest language that can compute anything, drawn as diagrams."

### Q34 — **chat-1240 and chat-390**: What does “Lambda calculus booleans as power towers” mean

> **chat-1240 and chat-390**: What does “Lambda calculus booleans as power towers” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "building true and false out of towers of exponents in that tiny language."

### Q35 — **chat-1240 and chat-390**: What does “Learning OCaml and functional programming” mean

> **chat-1240 and chat-390**: What does “Learning OCaml and functional programming” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "OCaml - a programming language the club is learning together." This is the only entry in the list whose kind (a tool) is guessable from its own words; that is exactly what the bucket heading is supposed to supply for the rest.

### Q36 — **chat-1240 and chat-390**: What does “Linear logic and proof polarity” mean

> **chat-1240 and chat-390**: What does “Linear logic and proof polarity” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "linear logic - a way of reading proofs as resources you use up."

### Q37 — **chat-1240 and chat-390**: What does “Numbers built from repeated digit blocks” mean

> **chat-1240 and chat-390**: What does “Numbers built from repeated digit blocks” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "numbers like 121212 - what makes them divisible, what makes them prime."

### Q38 — **chat-1240 and chat-390**: What does “Pigeonhole principle in proofs” mean

> **chat-1240 and chat-390**: What does “Pigeonhole principle in proofs” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "the pigeonhole principle - if you have more pigeons than holes, two share a hole - and where the club has found it useful."

### Q39 — **chat-1240 and chat-390**: What does “Polynomials versus power series” mean

> **chat-1240 and chat-390**: What does “Polynomials versus power series” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "polynomials are finite; power series go on forever - and the club argues about when it is safe to treat them the same."

### Q40 — **chat-1240 and chat-390**: What does “Position jitter in airline flight trackers” mean

> **chat-1240 and chat-390**: What does “Position jitter in airline flight trackers” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "why a flight tracker's dot wiggles when the plane is flying straight." This is the one entry a reader can verify on their own phone, which is why it reads as the most usable line in the list.

### Q41 — **chat-1240 and chat-390**: What does “Professional societies for mathematics and computing” mean

> **chat-1240 and chat-390**: What does “Professional societies for mathematics and computing” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "the learned societies mathematicians belong to, and what they actually do." This is the entry the reader most often mistakes for an advertisement.

### Q42 — **chat-1240 and chat-390**: What does “Quantum Latin squares and Euler’s officers” mean

> **chat-1240 and chat-390**: What does “Quantum Latin squares and Euler’s officers” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "Euler's officers - a 250-year-old puzzle about arranging officers in a square that turned out to be impossible."

### Q43 — **chat-1240 and chat-390**: What does “Ramsey number R(3,3) and monochromatic triangles” mean

> **chat-1240 and chat-390**: What does “Ramsey number R(3,3) and monochromatic triangles” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "R(3,3) - however you colour the lines of six points, three of them always form a triangle of one colour."

### Q44 — **chat-1240 and chat-390**: What does “Repeated digit blocks and geometric series” mean

> **chat-1240 and chat-390**: What does “Repeated digit blocks and geometric series” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "what 121212 equals as a sum of a geometric series - and why it comes out neat."

### Q45 — **chat-1240 and chat-390**: What does “Roots of unity and complex domains” mean

> **chat-1240 and chat-390**: What does “Roots of unity and complex domains” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "roots of unity - the numbers that come back to 1 when you multiply them enough times."

### Q46 — **chat-1240 and chat-390**: What does “Stars and bars counting for ice cream...

> **chat-1240 and chat-390**: What does “Stars and bars counting for ice cream cones” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "stars and bars - the counting trick for distributing identical things, like scoops of ice cream, into different containers."

### Q47 — **chat-1240 and chat-390**: What does “Substitution in probabilistic type theory” mean

> **chat-1240 and chat-390**: What does “Substitution in probabilistic type theory” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "substitution in type theory - replacing one type with another, and what stays true when you do." The reader's question here is really "is this about computers or about mathematics" - the answer is both, and the page says neither.

### Q48 — **chat-1240 and chat-390**: What does “Transcendental numbers and branches of roots” mean

> **chat-1240 and chat-390**: What does “Transcendental numbers and branches of roots” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "transcendental numbers - numbers that are not the root of any polynomial, like pi and e."

### Q49 — **chat-1240 and chat-390**: What does “Type systems for proof assistants” mean

> **chat-1240 and chat-390**: What does “Type systems for proof assistants” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "proof assistants - programs that check a proof line by line." Round 3 flagged the same unexplained term on `/` (delegate Q13 there); it is a class, not a one-off.

### Q50 — **chat-1240 and chat-390**: What does “Unknown faces on a die using generating...

> **chat-1240 and chat-390**: What does “Unknown faces on a die using generating functions” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "how to work out the faces of a die you cannot see, using generating functions."

### Q51 — **chat-1240 and chat-390**: What does “Verified compilers and the F* proof assistant”...

> **chat-1240 and chat-390**: What does “Verified compilers and the F* proof assistant” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "F* - a programming language where a compiler can prove the program it compiled is correct."

### Q52 — **chat-1240 and chat-390**: What does “Visualizing task graphs with few crossings” mean

> **chat-1240 and chat-390**: What does “Visualizing task graphs with few crossings” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "drawing a task graph so the lines cross as little as possible." The reader asks this because the figure above the list is the only picture on the page and it is unlabeled.

### Q53 — **chat-1240 and chat-390**: What does “Voronoi diagrams for graph layout” mean

> **chat-1240 and chat-390**: What does “Voronoi diagrams for graph layout” mean?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the title but not the meaning, so it could have defined it.
- **What the artifact and the records support:** same class as Q23.
- **What would fix it:** Gloss: "Voronoi diagrams - the map of which point is nearest to which - used to lay out a graph."

### Q54 — **chat-1240 and chat-390**: What is the small drawing of three boxes connected...

> **chat-1240 and chat-390**: What is the small drawing of three boxes connected by a line with a curved arrow? Does it mean a conversation, a process, a map, or something else?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about a drawing/picture rather than a site fact in the handed text.
- **What the artifact and the records support:** the figure's aria-label is "A wire running through three boxes, and the same path traced back" (@measured 2026-11-30); the label describes the shape and never says what it is for.
- **What would fix it:** Name the picture in the reader's words, not the designer's. Its `aria-label` is "A wire running through three boxes, and the same path traced back" (@measured 2026-11-30) - that is the sentence the caption should print.

### Q55 — **chat-1240 and chat-390**: Can I tap that drawing, or is it only...

> **chat-1240 and chat-390**: Can I tap that drawing, or is it only an image?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about interaction with a picture, not about page text.
- **What the artifact and the records support:** the figure and its caption carry no anchor (@measured 2026-11-30); the page could say the picture is a picture.
- **What would fix it:** The figure carries no anchor (@measured 2026-11-30). Either say it is not a link, or make it one; a picture that looks like a diagram in a list of names invites a tap.

### Q56 — **chat-1240 and chat-390**: What does “Drawn for this site in the plates’...

> **chat-1240 and chat-390**: What does “Drawn for this site in the plates’ line language: ink hairlines, no fills, not a scan of a book” mean?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about the drawing caption/exercise wording, not a missing site fact.
- **What the artifact and the records support:** the caption reads "Drawn for this site in the plates' line language: ink hairlines, no fills, not a scan of a book" - design vocabulary ("plates", "line language", "hairlines") printed where a reader meets it for the first time.
- **What would fix it:** Rewrite the caption for the reader: "This drawing was made for this site, in the same line style as the date cards - thin black lines, no filled shapes, not a scan from a book." "Plates" and "hairlines" are design vocabulary that never reaches the reader (design/DESIGN.md uses them; the page should not).

### Q57 — **chat-1240 and chat-390**: What are “plates” here

> **chat-1240 and chat-390**: What are “plates” here?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about the picture/drawing terminology shown in the exercise.
- **What the artifact and the records support:** "plates" is this site's internal name for the hero date cards (MS52, D516); the reader has no way to know, and the copy contract has no row for it.
- **What would fix it:** Delete the word "plates" from shipped copy. It is the design system's name for the hero date cards (D516); a reader has no path to that meaning. `check:copy-contract` is where a word with no declared reader belongs.

### Q58 — **chat-1240 and chat-390**: What is a “line language”

> **chat-1240 and chat-390**: What is a “line language”?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about the drawing’s “line language” wording, tied to the picture/exercise.
- **What the artifact and the records support:** same class as Q57 - the caption explains the drawing in the designer's words, not the reader's.
- **What would fix it:** Same fix as Q56 - the caption's own words already carry the information in plain form; drop the specialist term and keep the plain one.

### Q59 — **chat-1240 and chat-390**: Why does the page explain how the drawing is...

> **chat-1240 and chat-390**: Why does the page explain how the drawing is drawn? Is that part of the chat?

- **Pile:** delegate **A** / blind **X** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** X: The question is about why the drawing is described, i.e. about the exercise picture rather than a site fact.
- **What the artifact and the records support:** the caption answers a question the reader did not ask; the page never says why the drawing is there at all.
- **What would fix it:** The caption answers a question nobody asked. Replace it with one that says what the drawing is FOR: the list above is the club's conversations, and the drawing is the path a conversation takes.

### Q60 — **chat-1240 and chat-390**: The box says “No summary this week

> **chat-1240 and chat-390**: The box says “No summary this week.” Does that mean the summary is missing, or is this just a placeholder?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “No summary this week” and gives no further explanation, so it could have clarified whether it is missing or placeholder.
- **What the artifact and the records support:** the island prints "No summary this week. Our bot writes this section from recent channel activity, after the noise settles." (@measured 2026-11-30) - the state names the absence but not what to do about it.
- **What would fix it:** The empty state names the absence and offers nothing. `check:notice-states` and the `/dates` notice grammar (D514) already give this page the pattern: status word, title, one body line, one action - the action here is the invite the page already owns.

### Q61 — **chat-1240 and chat-390**: What is a “bot”

> **chat-1240 and chat-390**: What is a “bot”? Is it a person, a program, or a service I need to understand?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions identify the bot as Claude-based (D12, D33), which answers what the bot is.
- **What the artifact and the records support:** DECISIONS.md records the model and the pipeline (D12, D33, D433); the page says "our bot" and never says what it is.
- **What would fix it:** Gloss "bot" at first use: "a program the site runs, not a person." The reader is entitled to know whether a human wrote the sentence in front of them.

### Q62 — **chat-1240 and chat-390**: How does the “bot” write this section

> **chat-1240 and chat-390**: How does the “bot” write this section? Does it read the chat automatically?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D12, D49, and D433 explain how the bot writes the summary from channel activity and stale caching rules.
- **What the artifact and the records support:** D433 and D49 hold the fetch and staleness rules; the page says "recent channel activity" with no scope.
- **What would fix it:** B: D12, D33 and D433 settle the pipeline. The page could say in one clause what it reads and when - "it reads the public channels of the club's Discord, once a week" - and the same stamp `check:dated-surfaces` already governs.

### Q63 — **chat-1240 and chat-390**: What does “after the noise settles” mean

> **chat-1240 and chat-390**: What does “after the noise settles” mean? Is the chat quiet? Is the summary waiting for something?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D433 says operational noise is excluded where the summary is written, giving the intended meaning of “noise settles.”
- **What the artifact and the records support:** "after the noise settles" is an idiom the page prints and never glosses; D433 defines noise as operational chatter, which is exactly the definition the reader needs.
- **What would fix it:** "After the noise settles" is the site talking to itself. D433 defines noise as operational chatter; print that definition or drop the clause.

### Q64 — **chat-1240 and chat-390**: When does the summary update

> **chat-1240 and chat-390**: When does the summary update? Would it tell me when it last looked?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D7, D49, and D433 settle stale-summary windows and stamps, answering update timing more than the page does.
- **What the artifact and the records support:** the populated branch prints "last updated {label} Central" and the empty branch prints no clock at all (@measured 2026-11-30) - the same section stamps itself in one state and not the other.
- **What would fix it:** The populated branch prints "last updated ... Central" and the empty branch prints no clock at all (@measured 2026-11-30). A state that promises freshness must stamp itself, or drop the promise - the same rule D514 applied to the hero.

### Q65 — **chat-1240 and chat-390**: Does this box show recent chat activity, or just...

> **chat-1240 and chat-390**: Does this box show recent chat activity, or just say there is no summary?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “No summary this week” but does not explicitly say whether the box shows activity or only absence, so it could have stated it.
- **What the artifact and the records support:** the box prints one sentence about what it would contain; the reader cannot tell absence from a placeholder.
- **What would fix it:** Say what is there: "No summary this week - the summary is written from the week's messages, and this week's were not enough to write one." That is the empty-states pattern the design skill already defines.

### Q66 — **chat-1240 and chat-390**: Is “Add to a calendar” a link, a button,...

> **chat-1240 and chat-390**: Is “Add to a calendar” a link, a button, or just text?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page presents “Add to a calendar” but does not say whether it is a link, button, or text.
- **What the artifact and the records support:** "Add to a calendar" is `<a href="/events.ics" data-cta="calendar-feed">` (@measured 2026-11-30), styled as band text; nothing on the page tells the reader it is pressable.
- **What would fix it:** It is an anchor (`href="/events.ics"` @measured 2026-11-30) styled as band text. The band's controls are declared with `data-cta`; the reader's eye cannot tell it from the sentence beside it.

### Q67 — **chat-1240 and chat-390**: Which event does “Add to a calendar” add

> **chat-1240 and chat-390**: Which event does “Add to a calendar” add? The chat? A meeting? A date?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions about the .ics window and published rows (e.g. D238, D371) answer which dates the calendar feed covers.
- **What the artifact and the records support:** `dist/client/events.ics` carries 7 VEVENTs on this build (@measured 2026-11-30 by `grep -c BEGIN:VEVENT`); the band line says "it changes when the club changes a date" and never says what is inside.
- **What would fix it:** The feed holds 7 VEVENTs on this build (@measured 2026-11-30 by `grep -c BEGIN:VEVENT dist/client/events.ics`), each with a time and a place. Say so in the band line: "the file carries every date on the dates page, with times and places."

### Q68 — **chat-1240 and chat-390**: If I tap it, would my calendar ask me...

> **chat-1240 and chat-390**: If I tap it, would my calendar ask me which date, time, and place to add, or would it fill them in automatically?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page does not say how the calendar client behaves when tapped, and the records do not fully settle that behavior.
- **What the artifact and the records support:** the feed prints DTSTART/DTEND with `TZID=America/Chicago` and a LOCATION for every event (@measured 2026-11-30); the page could say the file carries time and place.
- **What would fix it:** One clause: "your calendar fills in the date, time and place itself." The reader's expectation from a calendar app is exactly what the feed delivers, and the page never says it does.

### Q69 — **chat-1240 and chat-390**: Does it add one meeting only, or all future...

> **chat-1240 and chat-390**: Does it add one meeting only, or all future meetings?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D238 says the schedule/feed is a limited window, not the whole future, answering one versus all future meetings.
- **What the artifact and the records support:** the feed is the 8-week window (D238), not the club's whole future; the band line never bounds it.
- **What would fix it:** Name the window. D238's rule is the 8-week horizon; the band line says "when the club changes a date" without bounding it. "Everything in the next eight weeks" is the honest scope.

### Q70 — **chat-1240 and chat-390**: What does “it changes when the club changes a...

> **chat-1240 and chat-390**: What does “it changes when the club changes a date” mean? How would I know it changed?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says the calendar changes when the club changes a date, but does not say how a reader would notice the change.
- **What the artifact and the records support:** "it changes when the club changes a date" is a promise about a file the reader cannot inspect; the page offers no way to see the change.
- **What would fix it:** "Follow it" is the mechanism; the reader needs the consequence: "add it once and it updates itself - you do not have to add it again."

### Q71 — **chat-1240 and chat-390**: How do Google, Apple, and Outlook “follow it”

> **chat-1240 and chat-390**: How do Google, Apple, and Outlook “follow it”? Do they open a file, a link, or a recurring calendar feed?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D27, D72, and D371 establish the .ics feed as the mechanism calendars follow.
- **What the artifact and the records support:** the band names three apps and the mechanism (a feed) in one clause; "follow it" is not a fact a calendar-keeper can act on.
- **What would fix it:** Say the mechanism in the reader's language: "it is a calendar feed - your calendar checks it on its own."

### Q72 — **chat-1240 and chat-390**: Which calendar will it choose for me

> **chat-1240 and chat-390**: Which calendar will it choose for me? Will it ask, or will it force one?

- **Pile:** delegate **C** / blind **A** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page does not say which calendar app is chosen or forced, and the records do not fully settle that UI behavior.
- **What the artifact and the records support:** which app opens is the reader's device, not the club's; no page can decide it.
- **What would fix it:** C - that is the reader's device, not the club. The page can only say "your calendar app decides which calendar it goes into".

### Q73 — **chat-1240 and chat-390**: Is “Join the Meetup group” a link to an...

> **chat-1240 and chat-390**: Is “Join the Meetup group” a link to an app or a page?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “opens in a new tab” but does not specify whether the Meetup link goes to an app or page; it could have.
- **What the artifact and the records support:** the anchor's href is a Meetup group page and the visible words say "group" (@measured 2026-11-30); the reader's question is answered by the page and not by the label.
- **What would fix it:** A: the label already says "group"; add "opens Meetup's page in a new tab" - the same qualifier the anchor already carries in sr-only text (Q10's class).

### Q74 — **chat-1240 and chat-390**: Is “Join the Discord server” different from the “Join...

> **chat-1240 and chat-390**: Is “Join the Discord server” different from the “Join the chat” button?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D410 and D437 settled that /chat keeps only one Discord control, answering whether the Discord controls are different or duplicate.
- **What the artifact and the records support:** "Join the chat" and "Join the Discord server" are the same href (@measured 2026-11-30), labelled as if they were two different doors.
- **What would fix it:** Both controls point at the same invite (@measured 2026-11-30). One of them should say it is the same door: the band line can read "the Discord invite again, if you scrolled past it" - or drop the duplicate and let `check:cta-duplicates` decide which survives.

### Q75 — **chat-1240 and chat-390**: Is “Join the Facebook group” something I need an...

> **chat-1240 and chat-390**: Is “Join the Facebook group” something I need an account for?

- **Pile:** delegate **C** / blind **A** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page does not state whether Facebook joining requires an account, so it could have said so.
- **What the artifact and the records support:** whether a Facebook account is needed is the platform's, not the site's - the page cannot state it and the club has not.
- **What would fix it:** C - the platform's rule. The page can only say "you need a Facebook account to join that group".

### Q76 — **chat-1240 and chat-390**: Do I need to join all of these groups...

> **chat-1240 and chat-390**: Do I need to join all of these groups to attend or read the chat?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether one must join all groups is the club’s own practice/decision, not a fact in the page or records.
- **What the artifact and the records support:** the club's own practice; D264/D274 hold which platforms carry RSVP, but nothing states whether a visitor must join all three.
- **What would fix it:** ASK - the club's own practice. D264 and D274 hold which platforms carry RSVP; nothing states whether a visitor must join all three. The operator's answer goes in the band's gloss slot (D381's path).

### Q77 — **chat-1240 and chat-390**: What does “This page was rebuilt on Nov 30,...

> **chat-1240 and chat-390**: What does “This page was rebuilt on Nov 30, 2026” mean? Is that the last update?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page states the rebuild date and copied dates, but does not explain that as “last update” in a reader-friendly way.
- **What the artifact and the records support:** the footer prints "This page was rebuilt on Nov 30, 2026" (@measured 2026-11-30) and never says that is the build date, not the content date.
- **What would fix it:** A: the footer already prints the rebuild date; the missing word is "built", not "updated". "This page was built on Nov 30, 2026 from the schedule the club last published on Nov 13" - the two facts in one sentence, which is what round 3's Q26 asked for and MS50 did not yet do on this page.

### Q78 — **chat-1240 and chat-390**: What does “rebuilt” mean

> **chat-1240 and chat-390**: What does “rebuilt” mean? Is this a machine process? How can I tell whether the information is current?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions D447 and D431 address provenance, source, and freshness thresholds, answering how to judge currency.
- **What the artifact and the records support:** `check:figures` and D431 hold the freshness rules; the reader's "how do I tell if this is current" is answered in the records, not the page.
- **What would fix it:** B: D431 and D447 hold the provenance rules. The reader needs the plain version of the same fact: which date is the page's build and which is the data's.

### Q79 — **chat-1240 and chat-390**: Which dates were “copied from the club’s schedule”

> **chat-1240 and chat-390**: Which dates were “copied from the club’s schedule”? Are they shown on this page?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “Every date on it” and shows at least one date, so it could have listed or labeled the copied dates more clearly.
- **What the artifact and the records support:** /chat prints exactly one date - the nav chip "5 Dec" - while claiming "Every date on it was copied from the club's schedule" (@measured 2026-11-30). The page's own claim is wider than the page.
- **What would fix it:** A defect the page can see and does not say: /chat prints exactly one date (the nav chip) while claiming "Every date on it was copied from the club's schedule" (@measured 2026-11-30). The sentence's scope must match the page's contents, or the sentence moves to the pages that carry dates.

### Q80 — **chat-1240 and chat-390**: What is “the club’s schedule”

> **chat-1240 and chat-390**: What is “the club’s schedule”? Is there another page I should look for?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decision D373 identifies the schedule page of record as /dates, answering what “the club’s schedule” refers to.
- **What the artifact and the records support:** "the club's schedule" is /dates, linked in the same header (@measured 2026-11-30); the sentence names a destination without pointing at it.
- **What would fix it:** Name and link it: "the club's dates page" with an anchor to /dates. The destination is already in the header; the sentence beside it does not point at it.

### Q81 — **chat-1240 and chat-390**: What is “when the build ran”

> **chat-1240 and chat-390**: What is “when the build ran”? Is that something I can check?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives a build date, but does not explain how a reader can check the build run beyond that date.
- **What the artifact and the records support:** "when the build ran" is machine vocabulary; the reader is asking for a fact the footer already has in the wrong words.
- **What would fix it:** A: "when the build ran" is machine vocabulary for "when this page was generated". Same fix as Q77.

### Q82 — **chat-1240 and chat-390**: If a date has changed since Nov 30, 2026,...

> **chat-1240 and chat-390**: If a date has changed since Nov 30, 2026, will this page know?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says dates were copied when the build ran, so it already implies it may not know newer dates unless rebuilt.
- **What the artifact and the records support:** the page is prerendered (chat.astro `export const prerender = true` @measured 2026-11-30), so a date change after the build is not on this page until the next build - the page never says so.
- **What would fix it:** A: the page is prerendered (chat.astro `export const prerender = true` @measured 2026-11-30), so a date change after the build is not on this page until the next build. MS50 took / and /dates off the static path (S129); /chat has not, and the footer should say when its dates were last copied.

### Q83 — **chat-1240 and chat-390**: Does the header “Dates 5 Dec” match the rebuilt...

> **chat-1240 and chat-390**: Does the header “Dates 5 Dec” match the rebuilt date, or is it a future date?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives both the rebuild date and the shown date, so it has the facts needed to answer.
- **What the artifact and the records support:** both facts are printed on the page (the nav chip and the rebuild stamp); the page never puts them in one sentence.
- **What would fix it:** A: both numbers are on the page; the fix is one sentence that puts them together (Q77's fix answers this one too).

### Q84 — **chat-1240 and chat-390**: What time zone is “5 Dec” in

> **chat-1240 and chat-390**: What time zone is “5 Dec” in?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions about zones and stamped time (D298, D433) answer the zone question the page does not state.
- **What the artifact and the records support:** every `.ics` event is `TZID=America/Chicago` and /dates prints "Central" (@measured 2026-11-30); /chat's bare "5 Dec" carries no zone.
- **What would fix it:** A: every event in the feed is `TZID=America/Chicago` and /dates prints "Central" (@measured 2026-11-30); /chat's bare "5 Dec" does not. The nav budget is measured (check:space), so the answer is the zone on the date page, not the chip.

### Q85 — **chat-1240 and chat-390**: If “Add to a calendar” adds a date, would...

> **chat-1240 and chat-390**: If “Add to a calendar” adds a date, would it show the time and place like my calendar app does?

- **Pile:** delegate **A** / blind **B** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions about unconfirmed times publishing as DATE and place being offered as geo (D172, D509) answer what the calendar can carry.
- **What the artifact and the records support:** the feed carries time and place (Q68's measurement); the band's one clause does not say so.
- **What would fix it:** A: the feed carries DTSTART/DTEND with a zone and a LOCATION for all 7 events (@measured 2026-11-30). Say it in the band line.

### Q86 — **chat-1240 and chat-390**: What does “Ask for the host” mean

> **chat-1240 and chat-390**: What does “Ask for the host” mean? How do I ask? Is there a link, message, email, or person to find?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says “Ask for the host” but does not give a method, so it could have provided the how.
- **What the artifact and the records support:** "Ask for the host" has no method beside it, while the same page carries the Discord invite two lines above (@measured 2026-11-30).
- **What would fix it:** A: the sentence sits in the band with no verb the reader can act on, while the page's own invite is two lines above it (D467 rewrote this band precisely to name a noun and a benefit together). "Ask in the chat - the invite is above" is one clause.

### Q87 — **chat-1240 and chat-390**: How do I know who the host is

> **chat-1240 and chat-390**: How do I know who the host is?

- **Pile:** delegate **C** / blind **A** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says the host is usually the one with the laptop open, but does not say how to identify the host reliably.
- **What the artifact and the records support:** who hosts is the club's own arrangement; the page can only say what the club has said.
- **What would fix it:** C - the club's arrangement. The site can only print what the club says about it.

### Q88 — **chat-1240 and chat-390**: Why does it say the host is “usually the...

> **chat-1240 and chat-390**: Why does it say the host is “usually the one with the laptop open”? Is that something I need to know before going?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page states the laptop-open convention but does not explain its purpose or timing for a reader.
- **What the artifact and the records support:** the sentence is printed with no purpose attached; the reader cannot tell what to do with it.
- **What would fix it:** A: the line is printed without a purpose. "The host usually has the laptop open, so if you want to talk to someone, that is who to find" makes the sentence do something.

### Q89 — **chat-1240 and chat-390**: Do I need to contact the host before attending

> **chat-1240 and chat-390**: Do I need to contact the host before attending?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether visitors must contact the host before attending is a club practice/owner decision not given in the material.
- **What the artifact and the records support:** the club's practice.
- **What would fix it:** C - the club's practice, not a design choice.

### Q90 — **chat-1240 and chat-390**: Where is the meeting place

> **chat-1240 and chat-390**: Where is the meeting place? Is it online, in a pub, or in a back room?

- **Pile:** delegate **A** / blind **C** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** C: The exact meeting place is a club decision/practice not stated on the page or fully settled in the records.
- **What the artifact and the records support:** the site knows the venue - Kowalski's Market and Angel Food Bakery are in the schedule and in the feed (@measured 2026-11-30) - and /chat prints only "Minneapolis, Minnesota".
- **What would fix it:** A: the schedule names the venues (Kowalski's Market and Angel Food Bakery @measured 2026-11-30 from `dist/client/events.ics`) and /chat prints only a city. A /chat visitor deciding whether to come has no place to decide about.

### Q91 — **chat-1240 and chat-390**: Does the page show a place or a map

> **chat-1240 and chat-390**: Does the page show a place or a map?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page shows no map and only city text, so the page could have shown or stated the place.
- **What the artifact and the records support:** /chat paints no venue and no map link (@measured 2026-11-30: no `geo:` anchor on the page), while / does.
- **What would fix it:** A: / paints a `geo:` map exit; /chat paints none (@measured 2026-11-30). If the page keeps no venue it should point at the page that does.

### Q92 — **chat-1240 and chat-390**: What does “The club’s first year was 2019” tell...

> **chat-1240 and chat-390**: What does “The club’s first year was 2019” tell me? Is that relevant to when meetings happen?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the founding year but does not say why it matters, so it could have explained it.
- **What the artifact and the records support:** "The club's first year was 2019" is printed with no connection to what a visitor can do.
- **What would fix it:** A: the year is printed in the colophon with no use attached. Either drop it or connect it: "running since 2019 - the club has met every month since then" is the sentence the reader is asking for.

### Q93 — **chat-1240 and chat-390**: Is the club still active in 2026

> **chat-1240 and chat-390**: Is the club still active in 2026?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page has a 2026 rebuild and © 2026, but does not explicitly say the club is active, so it could have.
- **What the artifact and the records support:** a rebuilt page, a December date in the nav and 31 threads all say the club is active; none of them says it.
- **What would fix it:** A: the nav date, the 31 threads and the rebuild stamp all imply activity; none states it. One clause answers the reader's real question, which is "is this club still meeting?"

### Q94 — **chat-1240 and chat-390**: What does “Minneapolis, Minnesota” mean for me

> **chat-1240 and chat-390**: What does “Minneapolis, Minnesota” mean for me? Is that where meetings happen, or just the club’s home place?

- **Pile:** delegate **A** / blind **C** → union **A**  **DISAGREE**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether Minneapolis is the meeting location or merely the club’s home place is the club’s own practice/location decision.
- **What the artifact and the records support:** the city is printed where a venue belongs; the reader is asking exactly the question the missing venue would answer.
- **What would fix it:** A: the city sits where a venue belongs. D397 already puts a zone word in each venue group on /dates; /chat's colophon line should say "the club meets in Minneapolis and Saint Louis Park" if that is what the city line means.

### Q95 — **chat-1240 and chat-390**: What does “Formerly the Minneapolis Mathematics Book Club” mean

> **chat-1240 and chat-390**: What does “Formerly the Minneapolis Mathematics Book Club” mean? Is it still connected to that old club?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether the old book club remains connected is an owner/club history decision not stated in the material.
- **What the artifact and the records support:** the club's history; **D344** moved "Formerly the Minneapolis Mathematics Book Club." into the band and D240 settled the name itself, but neither says what the old name means for a visitor today.
- **What would fix it:** C - the club's own history. D344 kept the former name for a season of redirects; nothing on the page explains what the old name means for a new visitor.

### Q96 — **chat-1240 and chat-390**: Does the former name change the meeting time, place,...

> **chat-1240 and chat-390**: Does the former name change the meeting time, place, or purpose?

- **Pile:** delegate **C** / blind **C** → union **C**
- **Where it is:** the page in question
- **Blind grader's line:** C: Whether the former name affects meetings is a club practice/owner decision not settled by the page or records.
- **What the artifact and the records support:** the club's practice.
- **What would fix it:** C - the club's practice.

### Q97 — **chat-1240 and chat-390**: What does “© 2026 Matheapolis” mean

> **chat-1240 and chat-390**: What does “© 2026 Matheapolis” mean? Is it just a copyright notice, or does it tell me the page is current?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page includes a copyright notice but does not explain whether it indicates currentness, so it could have.
- **What the artifact and the records support:** "© 2026 Matheapolis" is the only place on the page besides the title where the name is explained by context, and it reads as a date stamp.
- **What would fix it:** A: the copyright year reads as a currency signal. If the page wants to signal currency, the stamp that does it is the build line, and the © line should not compete with it.

### Q98 — **chat-1240 and chat-390**: What does “Meetup, Discord and Facebook are the platforms’...

> **chat-1240 and chat-390**: What does “Meetup, Discord and Facebook are the platforms’ own names” mean? Are they official names, links, or just labels?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page says platform names are platforms’ own names but does not define the role of those links, so it could have clarified.
- **What the artifact and the records support:** the disclaimer is printed in the band next to the three links it is about; it never says which link is the club's.
- **What would fix it:** A: the disclaimer is true and useful, and printed where the reader is about to tap. It should name the club's own links: "the three links above are the club's."

### Q99 — **chat-1240 and chat-390**: Are those links safe to use, or do I...

> **chat-1240 and chat-390**: Are those links safe to use, or do I need to know which one belongs to the club?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page gives the disclaimer but not enough safety guidance, so it could have answered more directly.
- **What the artifact and the records support:** the three band anchors are the club's own (D274's resolver table, `src/lib/rsvp.mjs`'s `standingExits()`); the page does not tell the reader they are the club's.
- **What would fix it:** A: the three band anchors come from `src/lib/rsvp.mjs`'s resolver (@measured 2026-11-30), so the site can state in one clause that they are the club's official groups.

### Q100 — **chat-1240 and chat-390**: What does “this site is the club’s, and is...

> **chat-1240 and chat-390**: What does “this site is the club’s, and is not sponsored or endorsed by any of them” mean for how I join the chat?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page states the non-endorsement but does not explain how it affects joining, so it could have.
- **What the artifact and the records support:** the non-endorsement sentence sits in the band under the join links; nothing connects it to the act of joining.
- **What would fix it:** A: the sentence explains what the site is not. Put it where it helps: "the links above go to the club's own groups on those platforms; the club is not affiliated with the platforms themselves."

### Q101 — **chat-1240 and chat-390**: Where can I see who has answered yes, no,...

> **chat-1240 and chat-390**: Where can I see who has answered yes, no, or maybe about coming?

- **Pile:** delegate **B** / blind **B** → union **B**
- **Where it is:** the page in question
- **Blind grader's line:** B: Decisions say no headcount/attendance tally is painted anywhere (D265, D276, D406), answering where such answers are not shown.
- **What the artifact and the records support:** D265 rules that no headcount is painted anywhere; the RSVP lives on the platform, not the site.
- **What would fix it:** B: D265 rules out printing a headcount anywhere, and the RSVP lives on the platform. The page should say the one thing the reader can do: "RSVP on Meetup or Facebook - that is where the club sees who is coming."

### Q102 — **chat-1240 and chat-390**: Where is the next meeting date, time, and place

> **chat-1240 and chat-390**: Where is the next meeting date, time, and place?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page has one date and a city but not time/place, so it could have supplied the missing meeting details.
- **What the artifact and the records support:** the date is on the page (5 Dec), the time and the place are not, and /dates has both and is one tap away (@measured 2026-11-30).
- **What would fix it:** A: the date is on the page, the time and place are one tap away, and the page never says so. This is the same defect round 3 found on `/` (Q1, Q3) and MS50/MS51 fixed there.

### Q103 — **chat-1240 and chat-390**: Can I tell which evening is coming next without...

> **chat-1240 and chat-390**: Can I tell which evening is coming next without counting dates or scrolling?

- **Pile:** delegate **A** / blind **A** → union **A**
- **Where it is:** the page in question
- **Blind grader's line:** A: The page shows “Dates 5 Dec” but does not clearly say it is the next evening without further context, so it could have.
- **What the artifact and the records support:** the nav chip says "Dates 5 Dec" with no "next" in the visible words; the aria-label has it, the reader cannot see it.
- **What would fix it:** A: the visible nav text is "Dates 5 Dec"; the word "next" exists only in the aria-label (@measured 2026-11-30). MS52's hero stack already carries the count as visible text - the nav should do the same for the date it points at.
