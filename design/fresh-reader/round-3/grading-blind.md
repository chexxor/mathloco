# blind grader — round 3
# model: strata/qwen3.8-flash-next-q2_0 — a MODEL, not a human; os: Linux native; node v24.22.1
# cwd: /tmp/fresh-reader-grade-187725-gnoc1w (outside the repository) — exit 0, 867.9s wall
# rule: /home/chexxor/Git/mathloco/design/fresh-reader/grading-rule.md, only the text between its markers, quoted verbatim as the system prompt (2030 characters) — reproduced below
# rule changelog version: 1 (## Changelog row for round 1); rule body sha256/16 32a72ca98a91e11d
# persona changelog version this round read against: 1 (persona.md ## Changelog, round 1) — the grader was NOT handed the persona, only the questions it produced
# material handed over: 5 files — questions.txt (47 questions from pass-answer.md), 3 page word files, decision index 143782 bytes
# NOT handed over: the pictures (this grader reads words, so where a question is answered only by a colour or a position the delegate's grading is final), the delegate's answers, this repository's source
# blind grader's own counts: A:21 B:23 C:3 X:0; unanswered: 0 of 47

# --- the grading rule quoted as the system prompt, verbatim ---
You are sorting questions into four piles. You did not write them, and you did not build the thing they are
about. Sort by this rule and nothing else. Put every question in exactly one pile.

Pile A - the page could have answered it. Somewhere in the page's own words handed to you there is a
sentence, a number, a date, or a stated fact that answers this question, or would answer it if it stood
where the person asking was looking. A question in this pile is a fault in the page: the page had the
answer and did not put it in front of the person asking.

Pile B - a tracked document in this repository answers it, and the page does not. The answer exists in one
of the short records handed to you - a line saying what the project decided, and when - so the page is not
somewhere a volunteer would ever find it. This is not a fault in the page's wording. It is a question about
something the project has settled for itself and deliberately leaves out of the page.

Pile C - the owner of the project answers it. The answer is a decision that has not been made, not a fact
on a page or in a record: whether something will ever be built, what the club's own practice is, whether a
particular group of people is who this is for.

Pile X - the question is about the exercise, not about the site. It is about the pictures, about a word
that appeared in the instructions given to the person answering, or about what they were asked to do.

If A and C both seem to fit, ask: could the page have said this already, or does the answer need a decision
somebody has not made yet? The first is A, the second is C. If A and B both seem to fit, ask whether the
answer is in the page's own words or only in the records: a page that says it is somewhere else is not the
same as a page that says it.

Answer with every question number, its pile, and one short line saying what in the material you were handed
made you choose that pile. If you cannot tell, say so and put the question in A, because that is the pile
that keeps the page on the hook.
# --- end of rule ---

Q1: B: Decision records settle the nav's subordinate date as chrome/copy rather than leaving it as an unexplained top-bar affordance.
Q2: B: Decision records define the nav paths and the Join label, so the top-bar click behavior is settled outside the page.
Q3: A: The meeting block presents text and links but never states whether the whole box is actionable; the page could have said that plainly.
Q4: B: Decision records specify the venue link as a single `geo:`-style place affordance rather than a vendor map behavior, answering how the map link works.
Q5: A: The page itself says “Join the Meetup group, opens in a new tab” and names Meetup/Facebook as the join routes.
Q6: A: The page says “Join and RSVP on Meetup or Facebook,” which answers that RSVP means joining there rather than using a local box.
Q7: B: Decision records explicitly describe the “more dates” affordance as an anchor that carries the pile.
Q8: B: Decision records establish the join action and the `/join` page, so the black Join button’s destination is settled outside the page.
Q9: A: The page calls them “threads” but does not state whether each line is a link, label, or topic preview; that could have been made explicit.
Q10: B: Decision records define the chat/archive content as ratified Discord topics through one filtered view, so the term is settled in records rather than page text.
Q11: A: The page warns that lines can be “dropped mid-sentence,” but it does not clarify whether they are cut off or clickable; the wording could have answered that directly.
Q12: B: Decision records set provenance/freshness thresholds and stamp rules, so the project has settled how freshness is judged even if the page omits it.
Q13: A: The home page uses “proof assistant” without explaining it, but that explanation could have been put on the page.
Q14: A: The page gives enough of Lean’s role in the sentence: “Proofs a machine checks — Lean, and what it does to a proof when something verifies it line by line.”
Q15: A: The page ties Qiskit to “the mathematics under a quantum computer … the linear algebra those gates are made of,” so the explanation is partly there though not fully front-facing.
Q16: A: The sentence itself frames “linear algebra” as the mathematics under the gates, so the page could have made that label clearer where asked.
Q17: A: The page says “drawn as wires and boxes” but never says what those refer to; the page could have clarified the diagram language.
Q18: A: The page says “What mathematics sits on — foundations,” but does not define foundations; that explanation could have been included.
Q19: A: The page uses “language model” without defining it, but it could have explained the term directly.
Q20: A: The page says “The whole list is on the chat page,” so the “rest of the list” affordance is answerable from its own wording.
Q21: A: The page gives captions and alt-like wording but never says whether images/captions are clickable or what “leaf” means, so the page could have answered both.
Q22: A: The page says “buy a coffee if you want one — that is the rent,” which directly answers that the coffee is optional and functions as the informal “rent.”
Q23: A: The page says “No membership needed — you just come; an RSVP with your name is all the club asks,” which answers the RSVP point.
Q24: C: The page gives a turnout estimate but does not state the club’s rule for people without RSVP; that is club practice the owner would answer.
Q25: B: Decision records settle the “page of record” naming and the `/schedule` → `/dates` cleanup, so the reliable page is settled outside the page text.
Q26: A: The page itself says “rebuilt on Nov 30, 2026” and “Every date on it was copied from the club's schedule when the build ran,” distinguishing page assembly from date checking.
Q27: B: Decision records establish Mobilizon/club-of-record publishing and event-syndication architecture, answering what the copied schedule source actually is.
Q28: B: Decision records define sign-up links as sitting on the date and the schedule row carrying one Meetup action, so the link structure is settled outside the page.
Q29: B: Decision records define RSVP as a resolver/label system with no separate count and the date row carrying the Meetup action, answering the missing RSVP affordance.
Q30: B: Decision records treat “Social” and “Study session” as format words/series headings rather than interactive filters, settling their role.
Q31: B: Decision records establish that `/dates` groups rows by series, so the grouping behavior is settled outside the page.
Q32: B: Decision records say the zone word opens each venue group, so the omitted zone is understood through the venue grouping rule.
Q33: B: Decision records set provenance thresholds and dated-stamp rules, so what “Last checked” means is settled in project records rather than the page alone.
Q34: A: The page says “Between meetings: … this date” without naming the date, so the missing reference is a page omission rather than a record-settled fact.
Q35: C: The page says to “ask in the chat,” but the exact words or button to use are club practice the owner would supply.
Q36: B: Decision records establish the ICS/calendar-feed contract and where its reach is stated, answering how “Add to a calendar” works.
Q37: B: Decision records settle the calendar-feed contract and its published reach, so the app-following behavior is a project decision rather than page wording.
Q38: B: Decision records govern outbound link labels, standing rows, and new-tab suffix derivation, settling whether those controls are external links.
Q39: B: Decision records define Discord’s role in the club’s chat/archive architecture, so “Discord server” is answered by project records.
Q40: C: The page says “Ask for the host,” but who the host is and how to identify them in person is club practice the owner would answer.
Q41: B: Decision records settle the `/past` shelf behavior and its link status, so whether past entries are links is settled outside the page.
Q42: A: The page title itself says the list shows finished dates that “was not called off,” so cancelled meetings are omitted by the stated page rule.
Q43: A: The past list omits times and places without saying where those details are; the page could have stated whether they are hidden or elsewhere.
Q44: B: Decision records identify Mobilizon/club-of-record and the site’s publishing role, resolving the source contradiction left on the page.
Q45: A: The page’s own sentence names the Meetup group page before saying “stays listed there,” so “there” is answerable from the page wording.
Q46: B: Decision records settle the “page of record” naming and the `/dates` route as the canonical surface, answering which page is meant.
Q47: B: Decision records set provenance/freshness thresholds for dated surfaces, so the project’s rules answer how freshness is judged even though the page lacks a “Last checked” line.


# --- parsed --- (each row commented out, so re-reading this file is not read as a second grading of its own round)
# Q1 pile=B | On the home page top bar, what is “Dates 5 Dec”? Is it a button, a link, or just text? If I tried to tap it, what would happen?
# Q2 pile=B | On the home page top bar, does “Chat” take me to the club’s “chat”? Does “Join” do something else, or is it also a link? I do not know which parts are clickable.
# Q3 pile=A | On the home page meeting box, is “Next meeting” a button I can press, like an event in my calendar app? If I tap the whole box, does it open details, ask me to RSVP, or do nothing?
# Q4 pile=B | On the home page meeting box, what does “View location on a map” do? Does a map open from here? Does the address still stay on the page?
# Q5 pile=A | On the home page meeting box, are “Join the Meetup group” and “Join the Facebook group” links? Do they take me away from the page? Are these the sign-up links the page later mentions?
# Q6 pile=A | On the home page meeting box, what does “RSVP” mean in that sentence? Is there a form, a button, or a place I should type my name? I do not see a labelled box.
# Q7 pile=B | On the home page, what does “2 more dates →” mean? Are those dates not shown on this page? If I tap it, will I see the other dates?
# Q8 pile=B | On the home page, what does the black “Join the club” button do? Does it open an external page, add me to a chat, start a sign-up, or something else?
# Q9 pile=A | On the home page, are the lines under “What we take up” links, topics, or names of conversations? If I press one, what happens?
# Q10 pile=B | On the home page, what does “threads” mean in “Threads that are open in the club’s chat”? Are they like side conversations, pinned messages, or something else?
# Q11 pile=A | On the home page, what does “Any of them can be dropped mid-sentence” mean? Are the lines cut off, incomplete, or can I click to see the full text?
# Q12 pile=B | On the home page, the list is described as changing when the “chat” changes, but I do not see a time telling me when the page last looked at the “chat”. How do I know if the list is current?
# Q13 pile=A | On the home page introduction, what does “proof assistant” mean here? Is it a tool, a person, a program, or something else?
# Q14 pile=A | On the home page list, what is “Lean”? The page does not explain it where it appears.
# Q15 pile=A | On the home page list, what is “Qiskit”? The page does not explain it where it appears.
# Q16 pile=A | On the home page list, what does “linear algebra” mean in this sentence? Is it a kind of maths, a course, a tool, or just a label?
# Q17 pile=A | On the home page list, what does “algorithms” mean in “Steps you can undo — algorithms that lose nothing, drawn as wires and boxes”? What are the “wires and boxes” referring to?
# Q18 pile=A | On the home page list, what does “foundations” mean in “What mathematics sits on — foundations”?
# Q19 pile=A | On the home page list, what does “language model” mean here? Is it a program, a machine, a topic, or something else?
# Q20 pile=A | On the home page, what does the button-like “the rest of the list →” do? Does it open the club’s “chat”, show the full list here, or take me somewhere else?
# Q21 pile=A | On the home page, are the pictures and captions clickable? Do they open something, or are they only descriptions? What does “leaf” mean in the caption?
# Q22 pile=A | On the home page “How it works”, what does “Walk in, find a table, buy a coffee if you want one — that is the rent” mean? Is there a fee, or is the coffee optional?
# Q23 pile=A | On the home page, if the club is “Free”, what exactly is “an RSVP with your name”? Is it required, optional, or just a way for the club to know people are coming?
# Q24 pile=C | On the home page, does “Usually three to seven people at a table” tell me how many places are available? What happens if I come without an RSVP?
# Q25 pile=B | On the home page, “Dates can change - check here before you plan around one” says “here”. Which page is “here”? Is this page the most reliable place, or is there another calendar-like page I should follow?
# Q26 pile=A | On the home page bottom, what does “rebuilt on Nov 30, 2026” mean? Is that the last time someone checked the dates, or only the time the page text was assembled?
# Q27 pile=B | On the home page bottom, what is the “schedule” that the dates were “copied from”? Is it the club’s calendar, a “Meetup” page, the “Discord” “chat”, or something else?
# Q28 pile=B | On the Dates page, are the date boxes themselves links to sign-up pages? The page says each date links to a sign-up page, but I do not see a clear sign-up button inside the date boxes.
# Q29 pile=B | On the Dates page, where is the RSVP or sign-up action for each date? I see “Join the Meetup group” and “Join the Facebook group”, but not “RSVP” or “attend”.
# Q30 pile=B | On the Dates page, are the words “Social” and “Study session” links, buttons, filters, or just section labels? If I tap them, would they change the list?
# Q31 pile=B | On the Dates page, why are the dates grouped by type instead of shown from soonest to latest? How do I know which meeting is next without counting or reading carefully?
# Q32 pile=B | On the Dates page, the first meeting shows “Central”, but the second meeting does not. Is the time zone missing, or is it supposed to be understood?
# Q33 pile=B | On the Dates page, what does “Last checked Nov 13, 2026” apply to? Is the whole date list checked at that time, or only part of it?
# Q34 pile=A | On the Dates page, the line “Between meetings:” does not name a date. Which date is “this date” referring to?
# Q35 pile=C | On the Dates page, “No sign-up page for this date yet” tells me to “ask in the chat”. Is the “chat” the same thing as the “Discord” link? What exact words or button should I use?
# Q36 pile=B | On the Dates page, what does “Add to a calendar” do? Does it add every date on the page, only one date, or open a choice of apps?
# Q37 pile=B | On the Dates page, how do I know which calendar app to use? If “Google, Apple and Outlook can all follow it”, is there one link I tap, or do I need to pick one?
# Q38 pile=B | On the Dates page bottom, are “Add to a calendar”, “Join the Meetup group”, “Join the Discord server”, and “Join the Facebook group” links or buttons? If I tap them, do they open external pages?
# Q39 pile=B | On the Dates page bottom, what does “Discord server” mean in practical terms? Is it a chat room, a list of channels, or just the name for the club’s place?
# Q40 pile=C | On the Dates page footer, “Ask for the host; they’re usually the one with the laptop open.” How would I know who the host is if I have never been there? Is there a link or a name shown?
# Q41 pile=B | On the Past meetings page, are the entries like “Nov 25, 2026 — Study session” links? If I tap them, do they open details, a sign-up page, or nothing?
# Q42 pile=A | On the Past meetings page, the title says the list shows finished dates that “was not called off”. What about meetings that were called off? Are they missing from this page?
# Q43 pile=A | On the Past meetings page, why do the past entries not show times or places? Are those details hidden, or are they only on another page?
# Q44 pile=B | On the Past meetings page, it says the club keeps its sessions on its “Meetup group page”, but the page also says dates are from “our own calendar”. Which source is this list actually using?
# Q45 pile=A | On the Past meetings page, “a meeting that has already happened stays listed there” — what does “there” mean? Is it the “Meetup group page”, this page, or something else? Is there a visible link to it?
# Q46 pile=B | On the Past meetings page, what is “The dates still to come are the page of record”? Which page is “the page of record”? Is it the Dates page?
# Q47 pile=B | On the Past meetings page, I do not see a “Last checked” time. How do I know when this list of past meetings was last looked at?

# (no --delegate= file given: the union with the delegate's own grading is taken in the round report)