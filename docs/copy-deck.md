# §1 — The copy deck

Commit as `docs/copy-deck.md`, then implement it. Every visible string in the site
appears below exactly once. "Action" is KEEP / REPLACE / DELETE / ADD.

**House rules for strings.** Sentence case for headings, buttons and links. No visible
label contains "opens in a new tab" — that is sr-only text added by the link component.
Time is written `noon – 1:00 pm Central` (en dash with spaces; noon, not 12:00 pm).
Dates are written `Saturday, Dec 19`. No sentence begins lowercase. No sentence refers
to the website itself.

## Shared: head, chrome, nav, footer

| Slot | Final string | Action |
|---|---|---|
| `<title>` `/` | Matheapolis — a Minneapolis math club | REPLACE |
| meta description `/` | A Minneapolis math club that meets around a table at a bakery or coffee shop. No membership, no testing — bring a question if you have one. | ADD |
| `<title>` `/dates` | Dates — Matheapolis | KEEP |
| meta description `/dates` | The club's next dates, where they are, and how to RSVP. | ADD |
| `<title>` `/join` | Join — Matheapolis | KEEP |
| meta description `/join` | Three ways in: a meeting, the chat, or the club's feeds. | ADD |
| `<title>` `/chat` | Chat — Matheapolis | KEEP |
| meta description `/chat` | The club's Discord server, and the threads worth reading. | ADD |
| Nav: wordmark, links | Matheapolis · Dates · Chat · Join | KEEP |
| Share image `alt` | (empty — decorative, `alt=""`) | REPLACE |
| Footer: freshness | Dates on this page were copied from the club's schedule on {build date}. | REPLACE |
| Footer: links | Add to a calendar · Join the Meetup group · Join the Discord server · Join the Facebook group | KEEP |
| Footer: club block | Matheapolis | KEEP |
| Footer: contact | Ask anyone at the table — the host is usually the one with a math book. Or Alex Berg, the club's named contact, in the club's chat. | REPLACE ("on" → "in") |
| Footer: tenure | Meeting since 2019. | REPLACE |
| Footer: place | Minneapolis, Minnesota | KEEP |
| Footer: former name | Formerly the Minneapolis Mathematics Book Club. | KEEP |
| Footer: legal | © 2026 Matheapolis. Meetup, Discord and Facebook are the platforms' own names; this site is the club's, and is not sponsored or endorsed by any of them. | KEEP |

## `/`

| Slot | Final string | Action |
|---|---|---|
| Eyebrow | Minneapolis math club | KEEP |
| H1 | We work through math together | KEEP |
| Lede | Matheapolis meets around a table at a bakery, a coffee shop, or a brewery in the Twin Cities. | REPLACE |
| Card label | Next meeting | KEEP |
| Date line | Saturday, Dec 19 · noon – 1:00 pm Central | REPLACE (time format) |
| Venue link | Angel Food Bakery | KEEP |
| Address | 8100 Minnetonka Boulevard, Saint Louis Park | KEEP |
| Card link | See the dates | KEEP |
| Follow line | The date is also announced on Meetup and Facebook. | REPLACE |
| **Primary button** | **RSVP on Meetup** | **REPLACE** |
| Who it is for | People bring textbooks, problem sets, and half-finished projects. Nobody is teaching and nobody is being tested. | ADD |
| Proof line | {members} members · {rating} from {ratingCount} reviews on Meetup · meeting since 2019 | ADD (fetched at build; omit on failure) |
| Find the table | [OPERATOR: one sentence — where inside the venue, what to look for] | ADD |
| Getting there | [OPERATOR: transit and parking, one sentence] | ADD |
| Step-free | [OPERATOR: entrance and access, one sentence] | ADD |
| Before you come | Questions before you come? Ask in the club's chat. | ADD |
| What the club is working on | What the club is working on — 31 threads in the chat: 13 problems, 14 ideas, 4 tools. Read the threads. | ADD |
| Plate caption | A coloured engraving after John Byrne's 1847 Euclid, Book IV, proposition XV — the whole leaf. | KEEP |

**The button's destination is a slot, not a URL typed into markup.** It is the next
event's Meetup URL, from the same data as the date line. Verify before commit: the
destination page's date and time equal the date line on this page; its page does not
contain "Event already passed"; it does not require a login. If no such destination
exists, drop the button and keep `See the dates`. The word "calendar" is removed from
this site's copy: it named a page that was not one.

## `/dates`

| Slot | Final string | Action |
|---|---|---|
| Eyebrow | Dates | KEEP |
| H1, count 0 | No date is set yet. | ADD |
| H1, count 1 | One date on the calendar. | REPLACE |
| H1, count 2 | Two dates on the calendar. | ADD |
| H1, count N | {N} dates on the calendar. | ADD |
| Lede | Every other Saturday at noon for a social; every other Wednesday at 6 pm for a study session. Dates are set a few weeks ahead. | REPLACE |
| Row label | Social | KEEP |
| Row fields | When · Where | KEEP |
| Date line | Saturday, Dec 19 · noon – 1:00 pm Central | REPLACE |
| Venue / address | Angel Food Bakery · 8100 Minnetonka Boulevard, Saint Louis Park | KEEP |
| **Row link** | **RSVP on Meetup** | **REPLACE** |
| Follow line | The date is also announced on Meetup and Facebook. | REPLACE |
| Closing | A date can change or be cancelled — check this page before you plan around one. RSVP on Meetup and you will be told if it moves. | REPLACE |
| Photo caption | The club's own photograph, taken at Angel Food Bakery. | KEEP (capital T) |

The lede's second and third sentences are deleted, not reworded: the claim that study
sessions "are between dates right now" is false while the feed has one date. A schedule
sentence describes the pattern; it does not assert the next occurrence.

## `/join`

| Slot | Final string | Action |
|---|---|---|
| Eyebrow / H1 / lede | Join · You only need one to start · Come to a meeting, read the chat, or follow the club's feeds. | KEEP |
| Meeting line | Next meeting — see the dates | KEEP |
| H2 | What we do | KEEP |
| Body | A social: an afternoon around a table at a bakery or a coffee shop. A study session: an evening working side by side on whatever each person is learning, with help when someone asks for it. | KEEP |
| Body | People bring textbooks, problem sets, and half-finished projects; nobody is teaching and nobody is being tested. | KEEP |
| Definition list | Rhythm · Cost · People · Bring, with today's definitions | KEEP |
| Closing line of section | Walk in, find a table, buy a coffee if you want one — that is the rent. | KEEP |
| H2 | Three ways in | KEEP |
| Card 1 title / body | Come to a meeting · Pick a date that works and RSVP for that one. | REPLACE (body) |
| Card 1 button | See the dates | KEEP |
| Card 1 footnote | The dates page lists each date and whatever the club has posted for it: every date has its own sign-up page on the club calendar — the club announces dates on Meetup. | DELETE |
| Card 2 | Talk with us now · The conversation, on an ordinary day, in the club's own Discord server. · Join the chat on Discord | KEEP |
| Card 3 body | Meetup carries the dates and the RSVP list. Facebook is the public group. | REPLACE |
| Card 3 links | Join the Meetup group · Join the Facebook group | KEEP |
| Card 3 micro-labels | Where the club announces dates, and keeps the RSVP list. / The club's own public Facebook group. | DELETE (both) |
| Closing paragraph | Want to ask something before you turn up? Somebody from the club reads the channel, and the place to ask is the club's Discord server — the invite joins you to it. | KEEP |

## `/chat`

| Slot | Final string | Action |
|---|---|---|
| Eyebrow / H1 / lede | Chat · You can meet us in the chat · The live channel, and the threads worth reading | KEEP |
| Meeting line | Next meeting — see the dates | KEEP |
| Button | Join the chat on Discord | KEEP |
| Note | The club keeps its own Discord server, and the invite adds you to it. | KEEP |
| H2 / groups | What the club is pulling on · Problems the club is working on · Ideas the club is reading · Tools and communities the club is learning | KEEP |
| Counts | 13 threads · 14 threads · 4 threads | KEEP |
| Thread titles and one-liners | as today | KEEP |
| Diagram caption | Steps you can undo: a wire you can walk back. | REPLACE (sentence ending "The site's own drawing." deleted) |
| Empty state | No summary this week. The summary covers the channel's last seven days, and is written once the week settles. | REPLACE |

The empty state is a paragraph. It has no border, no fill, no box.

## Banned strings — after this round none of these appears in `dist/`

    mobilizon
    Event already passed
    One date left this year
    between dates right now
    The dates page lists each date
    where you can follow the club's dates
    the site's own drawing
    Drawn for this site
    opens in a new tab            (in a visible label — sr-only is fine)
    [OPERATOR
