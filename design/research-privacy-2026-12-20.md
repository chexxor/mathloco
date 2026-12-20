# Privacy & consent research — measured against this site

Compiled 2026-12-20 (Linux native). Every source section names a professional
or professional educator, a URL, and the date consulted (2026-12-20). No
unsourced claim: every lesson was read on the extracted page, and every
verdict cites a gate, probe, or file read on this branch
(`feat/r1-nav-floor`, HEAD `34067b0`). Research only — nothing here changes
`PLAN.md`, milestones, skills, gates, copy, tokens, or markup; proposed
changes are decisions for the operator in the closing section. This round
follows the plan in `design/plan-all-four-2026-12-20.md` §A, written before
any research on this topic.

## Measurements taken before any source was consulted

- **Byte census of the built chat page** (`dist/client/chat/index.html`,
  built 2026-12-20T06:32Z): the only Discord identifier painted is the invite
  URL `discord.com/invite/wx5S7YJSkU`. No usernames, message ids, or quoted
  message text in the built bytes.
- **Cookie / analytics census** (`grep -rniE 'cookie|analytics|gtag|plausible|
  umami|beacon' src scripts`, excluding gate selftests): no cookie, no
  analytics beacon. The only browser storage is `localStorage` for the
  remembered RSVP platform (`SignUpLinksCluster.svelte:78,87`;
  `src/lib/rsvp.mjs:657-667`, D281 — chosen over a cookie deliberately).
- **Third-party disclosure point**: `src/lib/discord.ts:248` sends
  `` `${msg.author.username}: ${msg.content}` `` (10 messages per channel)
  to `https://api.anthropic.com/v1/messages` for summarisation
  (`generateSummary`, `src/lib/discord.ts:322-335`). Raw text and usernames
  are deliberately **not** cached or served (`src/lib/discord.ts:280-282`);
  the KV/memory cache holds summaries only, 24h TTL
  (`KV_CACHE_TTL_SECONDS`, `MEMORY_CACHE_TTL_MS`).
- **Tracked history**: `data/discord-threads.json` carries evidence pointers
  only — channel id, message ids, dates — never a quotation or a member's
  name (its own `_rule` header). `check:thread-topics` fails an evidence
  object with any other key and fails any id, date or handle reaching a
  built byte.
- **Headcount**: `src/content.json` `membership` — 280, fetched from the
  club's Meetup page 2026-11-03, operator-confirmed; the number is NOT
  painted (D265/D276). `check:rsvp-page` fails a headcount tally in built
  HTML; `check:proof-line` refuses the D265 count near the proof line.
- **No privacy surface**: no `/privacy` route (`ls src/pages/`); the footer
  links `/conduct` (Footer.astro:279) and nothing privacy-related.

## P1. Informed consent — Therese Fessenden, Nielsen Norman Group (NN/G)

- **Author / credibility:** Therese Fessenden, NN/G Senior Experience
  Specialist; byline on the page, 3 Jul 2022.
- **Source:** "Obtaining Consent for User Research" —
  https://www.nngroup.com/articles/informed-consent/ (consulted 2026-12-20).
- **Lessons:** consent is an exchange, not a form: the researcher informs
  the participant of what involvement entails and consequences, and the
  participant fully understands and can decide voluntarily. A consent
  instrument must state purpose, format/duration, a voluntary-withdrawal
  clause, and data handling — anonymisation, use/access/storage, who has
  access, publication, deletion timing, and a deletion request path.
  Modular checkboxes beat one blanket signature. Transcribing a "private"
  conversation and sharing it without informing the participant violates
  research ethics.
- **Pitfalls:** umbrella consent with no end point; blanket consent that
  cannot be partly refused; reusing data collected for one purpose as if
  consent for another had been given.

### Verdicts against this site

- **HONOURS — chat summary does not publish raw identifiers.** The page
  renders only summaries; raw `username: content` pairs are not cached or
  served (`src/lib/discord.ts:280-282`). Backed by the byte census above
  and `check:thread-topics`.
- **VIOLATES (in spirit, by the letter of Fessenden's test) — members are
  summarised by a third party without any consent instrument in the tree.**
  Message text and usernames leave the club's server for Anthropic's API
  (`src/lib/discord.ts:248,335`) under no consent form, no notice, and no
  deletion-request path anywhere in `src/`. The site never tells a member
  that their words are sent to a third-party model. Whether Discord's own
  terms cover this is a legal question this round does not answer — the
  *notice* gap is measurable in this tree and it is real.
- **UNMEASURED — whether members know topics are published.** The
  `approvedBy`/`approvedAt` human sign-off gate in
  `data/discord-threads.json` proves a human approved a topic, not that
  the members quoted (or the channel author) consented. No probe in the
  rig distinguishes the two; the file records approval, not consent.

## P2. Cookie permissions — Samhita Tankala, Nielsen Norman Group (NN/G)

- **Author / credibility:** Samhita Tankala, NN/G author; byline on the
  page, 10 Nov 2023 (search result dated 3 Dec 2024 update).
- **Source:** "Cookie Permissions 101" —
  https://www.nngroup.com/articles/cookie-permissions/ (consulted
  2026-12-20).
- **Lessons:** consent must be active opt-in for anything beyond strictly
  necessary; options (Accept all / Deny / Manage settings) must be
  immediately available, in plain language, with no deceptive patterns
  (double-negative toggles, high-contrast Accept, ambiguous ×). GDPR/CCPA
  rights to control collection are the premise; a permission box alone
  does not build trust.
- **Pitfalls:** hiding Deny behind "Learn more"; Accept-only designs that
  alienate privacy-conscious users; legalese that users read as concealment.

### Verdicts against this site

- **HONOURS — no cookies, no consent surface needed.** The census finds no
  cookie and no analytics beacon; the only storage is a functional
  `localStorage` preference that changes nothing the server sends
  (`src/lib/rsvp.mjs:663-667`). Tankala's opt-in rule is satisfied by
  absence, and a banner here would be a pure cost.
- **UNMEASURED — whether the `localStorage` preference is disclosed.**
  Nothing in the tree was found that tells a visitor the platform choice
  is remembered in their browser. The probe is a grep of built bytes for
  "remember" near the sign-up cluster (not yet run); the verdict stays
  UNMEASURED until it is.

## P3. Privacy-policy pages — Therese Fessenden, Nielsen Norman Group (NN/G)

- **Author / credibility:** Therese Fessenden, NN/G Senior Experience
  Specialist; byline on the page, 26 Jul 2020 (search result dated
  6 Sep 2022 update).
- **Source:** "Privacy Policies and Terms of Use: 5 Common Mistakes" —
  https://www.nngroup.com/articles/privacy-policies-terms-use-pages/
  (consulted 2026-12-20).
- **Lessons:** five failure modes — unreadable/vague legalese (users read
  it as concealment); no high-level summary, update date, or change
  record; poor formatting (small text, unbroken paragraphs, all-caps);
  no functional table of contents; information not in expected places
  (footer / settings). A plain-language summary, displayed more
  prominently than the legal version, with specific third-party disclosure
  (who, what data, where their policy is), is the fix that reassures.
- **Pitfalls:** assuming nobody reads policy pages; burying third-party
  collection in vague subsections; making the policy findable only by
  external search.

### Verdicts against this site

- **VIOLATES — there is no privacy surface at all.** No `/privacy` route,
  no footer privacy link (`Footer.astro` links `/conduct` only). A
  visitor who wants to know what the site collects, who it shares with
  (Anthropic, Meetup, Facebook, Discord), or how long it keeps it, cannot
  find an answer in this tree. Fessenden's fifth mistake is the whole
  page missing.
- **HONOURS (partially) — the conduct page is the expected-place pattern.**
  `/conduct` is linked from the footer on every page, the placement
  Fessenden prescribes. It covers conduct, not data — the pattern is
  right, the content class is absent.

## P4. Discord for educators — Common Sense Education

- **Author / credibility:** Common Sense Education (educator-facing
  organisation); "Teachers' Essential Guide to Discord" dated
  23 Mar 2023, and Discord review by Shaun Langevin, Common Sense
  Education, updated 10 Sep 2021.
- **Source:** https://www.commonsense.org/education/articles/teachers-essential-guide-to-discord
  and https://www.commonsense.org/education/reviews/discord
  (consulted 2026-12-20).
- **Lessons:** Discord usernames are customizable profiles; channels are
  topic spaces like supercharged hashtags; educators must treat public
  server content as findable by others and teach privacy/safety around
  profiles and direct messages.
- **Pitfalls:** assuming a server is private because it feels small;
  profiles visible beyond the intended audience.

### Verdicts against this site

- **HONOURS — the site never presents the chat as private.** `/chat` paints
  only the invite link and (approved) topic names, with no claim of
  confidentiality; the summary page says "No summary this week." rather
  than implying a private record. Backed by the byte census.
- **UNMEASURED — whether the invite's audience is bounded.** Whether the
  Discord server itself is public, invite-only, or small-server-gated
  (Discord's own profile-privacy setting distinguishes <200-member
  servers) cannot be measured from this tree; it needs the server's
  privacy settings, which only the operator holds. The research lesson
  applies to the *server*, not the site, and is recorded as such.

## Ranked follow-ups (each with the measurement that would change its ranking)

1. **A plain-language privacy statement naming the Anthropic summarisation,
   retention (24h cache, summary-only), and the third parties (Meetup,
   Facebook, Discord).** *Ranking-changing measurement:* a grep of built
   bytes + footer links for any privacy disclosure (currently zero hits);
   if a disclosure exists somewhere this round missed, this drops to
   "audit the existing statement."
2. **A consent/notice decision for chat summarisation** — tell members,
   and/or stop sending usernames (send content with authors redacted)
   before summarisation. *Ranking-changing measurement:* run the
   summariser on a fixture with usernames redacted vs. present and diff
   summary quality; if quality is unchanged, redaction is free and this
   jumps to first.
3. **Disclosure of the `localStorage` RSVP preference.** *Ranking-changing
   measurement:* the grep named in P2's UNMEASURED verdict.
4. **A retention inventory of tracked history carrying harvested
   identifiers** (`data/discord-threads.json` ids, `data/events.json`).
   *Ranking-changing measurement:* `grep -c '"id"' data/*.json` plus the
   `check:thread-topics` byte-leak run; a single leaked id promotes this
   above the statement.
5. **Server-side privacy settings audit** (public vs. invite-only, profile
   visibility). *Ranking-changing measurement:* the operator reading the
   Discord server's privacy settings — no delegate probe can reach it.

## Operator decisions required (none taken in this round)

- Is a privacy statement in scope at all, and on which route (new `/privacy`
  vs. a section on `/conduct`)?
- Does chat summarisation continue to send usernames to Anthropic, and is
  that disclosed to members?
- Who owns the deletion-request path, if any, for cached summaries?
