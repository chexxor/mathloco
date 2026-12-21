<script lang="ts">
  import type { CachedData, ChannelSummary } from '../types/discord';
  import { parseSummaryBlocks } from '../lib/sanitize';
  import { NEW_TAB_QUALIFIER } from '../lib/links.mjs';

  let { discordUrl = '' } = $props();

  // One state, not three booleans: `loading && !error && data` could be true and false at once, which
  // is how the shipped component ended up able to render a spinner next to an error sentence.
  // 'pending' is also what the server renders, and the sentence in it is true whether or not the
  // browser ever runs the fetch — so a JavaScript-off visitor is not stuck on "loading" (DESIGN.md,
  // "States: empty, loading, failed").
  let phase = $state<'pending' | 'live' | 'empty' | 'failed'>('pending');

  // `$state.raw`: the API response is a large object that is only ever reassigned, so it does not
  // need to be proxied for deep reactivity.
  let data = $state.raw<CachedData | null>(null);

  const summaries = $derived(
    new Map<string, ChannelSummary>((data?.messages ?? []).map((entry) => [entry.channelId, entry])),
  );

  // Pinned locale and timezone on purpose: this renders on the server and in the browser, and any
  // difference between the two strings is a hydration mismatch.
  //
  // Round-7 communication review (2026-11-18), `/chat`/Revise "UTC on a Minnesota site": the stamp used to
  // print an epoch's zone, which is 5-6 hours off for every reader of a club that meets in Minneapolis, so
  // a summary stamped 2:44 reads as overnight-stale to the one person who decides whether to come. The zone
  // is the club's own - the rows above print D397's zone word, `data/events.json` carries TZID=America/Chicago
  // on every date, and `src/lib/discord.ts` names it as `SUMMARY_ZONE`. The literal is repeated here because
  // the island runs in the browser and that module is a Worker module with Cloudflare bindings: importing it
  // to say one word drags the whole summary service into the page. The two move together - if one changes, so
  // must the other, and `npm run check:cache` (`scripts/check-summary-cache.ts`) reads the Worker side.
  const lastUpdatedLabel = $derived(data ? formatStamp(data.lastUpdated) : '');

  function formatStamp(value: Date | string): string {
    // `lastUpdated` is typed `Date` but arrives from JSON as a string, so accept both.
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'America/Chicago',
    }).format(date);
  }

  async function fetchSummary() {
    phase = 'pending';
    try {
      const response = await fetch('/api/discord-summary');
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      // A static-only deploy answers *any* unmatched path with the home page: status 200,
      // `text/html`. So `response.ok` is not evidence that we reached the API - the content type is.
      const contentType = response.headers.get('content-type') ?? 'none';
      if (!contentType.includes('application/json')) {
        throw new Error(`/api/discord-summary returned ${contentType} instead of JSON - the API route is not deployed on this host`);
      }
      // `response.json()` is typed `any`, so assigning it straight to `data` (which is `CachedData | null`)
      // leaves the compiler unable to prove it is not null - the dereference on the next line is the
      // ts(18047) the LSP sees and `astro check` cannot (D288). Read it into a typed local, prove the shape,
      // then assign: the check is also the guard against a route that answers 200 JSON with a body this
      // component has no branch for.
      const payload: CachedData = await response.json();
      if (!Array.isArray(payload.channels) || !Array.isArray(payload.messages)) {
        throw new Error('/api/discord-summary returned a payload with no channels or messages array');
      }
      data = payload;
      phase = payload.channels.length === 0 ? 'empty' : 'live';
    } catch (cause) {
      // The bare `catch {}` here used to discard the reason, which is why a broken preview showed a
      // sentence and nothing else. The visitor gets the plain message; the console gets the cause.
      console.error('[discord-summary] load failed:', cause);
      phase = 'failed';
    }
  }

  // This island is also rendered on the server; the data load belongs in the browser only.
  if (!import.meta.env.SSR) {
    void fetchSummary();
  }
</script>

<div class="space-y-6">
  {#if phase === 'pending'}
    <!-- DESIGN.md "States": loading is one notice, `role="status"`, no motion, and it reserves the
         height of the fixed part of what lands (the dated line + 24px gap + a card header = 16 + 24
         + 40 = 80px = min-h-20, measured in design/grill/states.html). No spinner: the shipped one
         measured a 2px keyline at contrast 4.98 against its ground, where --color-rule is 1.27.
         A notice, not a fill (D102): edge inset-shadow-rule, word ink, body ink-2, meta ink-3.

         Round-4 brief §9a (2026-11-15, D345): the sentence that opened this state used to be
         "The channel summaries have not loaded." — and this branch is what the server renders, so it was
         the FIRST screen of /chat to a crawler, to a JavaScript-off visitor, and to anyone who had not scrolled
         to the `client:visible` island yet (@measured 2026-11-15: the string is in dist/client/chat/index.html,
         and it is the pending branch, which is what the server paints). §9a's exit is a static fallback in place
         of the error string, so the state now names what the section is and hands over the path out; it claims
         nothing about whether a load succeeded, because the server-rendered state cannot know. The failed branch
         below keeps the failure sentence, since that one is a fact the browser established. -->
    <!-- Round-6 review (2026-11-16), `/chat`/Revise + `/chat`/Remove (D409, D410): two defects on the one
        branch the **server** paints, so it is also what a crawler, a JavaScript-off visitor and a visitor
        who never scrolled to the `client:visible` island all see.

        D409 — "The empty section: `The bot's reading of the channels` — a heading, one sentence, then the
        next H2. A section that promises summaries and delivers none is worse than a page that doesn't
        promise them." The heading over a void becomes a warm static state in the notice grammar DESIGN.md
        fixes (status word, title, one body line, one boundary), in the reviewer's own words - "No summary
        this week. The channel is the live thing." **That second half is gone**: the operator deleted it on
        2026-11-19 (**S079**, **D453**), so the state ships as "No summary this week." plus the bot-voice
        sentence — see the note on the line itself. It is an operator-granted draft (the ledger in
        `docs/reply-to-the-communication-review-round-6-2026-11-16.md` names it and its correction path):
        the server-rendered state cannot know whether a summary exists, which is why the branch below it
        still says "did not load" only where the browser established that fact.

        D410 — "Remove one of the three Discord invites on this page" (Hick's law: three identical buttons
        is a choice the reader makes for no reason). The invite the **pending state** carried inline is the
        one deleted, because it is the same path the page already offers twice in the ratified construction:
        the fold secondary above (D367) and the card primary below. The channel is still named in words here
        - "the button above" - which is D369's precedent, echoed rather than linked. That keeps the built
        page's Discord anchors at three (fold secondary, card primary, exit band) instead of four, and the
        `failed` and `empty` branches keep their path out, since there the link is the answer to a state the
        browser established.
        **Corrected in the same commit as round 7's `/chat` copy** (2026-11-18, D437): round 7's letter re-opened
        the same Hick's-law item against a page that still carried **two buttons**, and deleted the card's primary
        control. So the built page's Discord anchors are **two** — the fold secondary and the exit band — and "the
        button above" in the pending state still names a button that exists. `node design/review-round-7-census.mjs`
        row C10 is the instrument that re-counts it, and it reads 0 buttons in the card today. -->
    <div
      class="min-h-20 flex flex-col justify-center gap-1"
      aria-live="polite"
    >
      <p class="text-body text-ink-2 font-body">
        <!-- Round-8 review (2026-11-18), `/chat`/Revise: "move 'No summary written this week' to the end, as one
            line, no heading: 'No summary this week. The channel is the live thing.'" The heading over the void is
            gone — this state is one body line — and the island now sits below the thread list, so the note is the
            last thing before the band (D409's defect, one step further: the void
            was the page's #2 heading and its first impression). **The reviewer's wording is no longer verbatim
            here**: the operator deleted "The channel is the live thing." on 2026-11-19 (**S079**, **D453**) — it was
            one of the four sentences `npm run check:copy-contract --print-hollow` held on the worklist, and the
            author ruled all four go. Census row C1b flipped to `want: absent` for exactly that deletion; row C2 keeps
            the sentence below it byte for byte. Round 18 (letter 2026-12-12, `/chat` manifest, "fourth
            round"): the box's KEYLINE is gone — a keylined box reads as an error, not an empty state, and an
            empty state owes the reader an explanation, not a boundary. The live region stays (`aria-live`), so
            the state is still announced — DESIGN.md's "A painted notice is announced" in spirit; `role="status"`
            goes with the ring, because `check:render` styles every role=status block as a notice and demands
            its 1px inset ring (D102), and an empty state is not a notice. The failed state below keeps its
            alert grammar unchanged. The sentence that says how the section is
            made is the round's Keep row, kept byte for byte. **Round 21 §1 (the operator's letter of
            2026-12-17) replaces both sentences**: "No summary this week. The summary covers the channel's
            last seven days, and is written once the week settles." — the bot attribution leaves the
            pending/SSR surface (I24 moves to `missing`; the live and empty branches keep their bot
            wording, a deck-exhaustiveness finding the session report carries), and §1's two sentences are
            the state's own answer: what the summary is, and when it arrives. -->
        No summary this week yet — it usually covers the last seven days of chat.
      </p>
    </div>
  {:else if phase === 'failed'}
    <!-- The same notice grammar. **A notice is one boundary** (operator ruling, 2026-11-03): the ring around
         this block is the only keyline in it, so the retry is a quiet label and the second path is an inline
         link, not a second keylined box sitting inside the first. `check:render` now fails a notice that
         contains a filled or ringed action (DESIGN.md, "Notices"). The label keeps a 32px box and a visible
         focus ring, so making it quiet does not make it unfindable by keyboard. -->
    <div class="inset-shadow-rule rounded-control px-4 py-3 min-h-20" role="alert">
      <p class="text-body text-ink">The channel summaries did not load.</p>
      <p class="text-body text-ink-2">
        They come from our own summary service, not from Discord. Discord is a separate service and
        may be fine.
      </p>
      <div class="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <button
          class="inline-flex items-center min-h-8 text-label font-medium text-ink underline decoration-rule underline-offset-4 hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onclick={() => void fetchSummary()}
        >
          Try again
        </button>
        <span class="text-label text-ink-3">
          or read it where it is posted: <a class="underline hover:text-accent" href={discordUrl} target="_blank" rel="noopener noreferrer">Discord<span class="sr-only">{NEW_TAB_QUALIFIER}</span></a>.
        </span>
      </div>
    </div>
  {:else if phase === 'empty'}
    <!-- D108: missing content is a designed state — the fact, where it came from, one path out, and
         the dated line. Never a bare sentence, never a blank. -->
    <div class="inset-shadow-rule rounded-control px-4 py-3 min-h-20">
      <h2 class="text-lede font-bold text-ink font-body">No channel summaries on file</h2>
      <p class="text-body text-ink-2 font-body mt-1">
        This page shows summaries our bot writes from recent channel activity. There are none on
        file, so there is nothing here to read.
      </p>
      <!-- One boundary (see the failed branch): the path out is a sentence with a link in it, not a
           keylined box inside the notice's own ring. -->
      <p class="mt-2 text-body text-ink-2 font-body">
        Read the same thing where it is posted: <a class="underline hover:text-accent" href={discordUrl}>the
        Discord channel</a>.
      </p>
      {#if lastUpdatedLabel}
        <p class="text-label text-ink-3 mt-3">Last summary written {lastUpdatedLabel} Central</p>
      {/if}
    </div>
  {:else}
    <div class="space-y-6">
      <!-- A stranger needs to know what they are looking at: the summaries are generated by our bot from
           recent channel activity, not posted by a person. The dated tail this attribution used to carry
           ("· last updated <stamp> Central") was deleted 2026-12-10 (operator: the date is in the footer's
           freshness note, and the summary's own dated line is the empty-state's "Last summary written ...
           Central" above) - the age of the summaries was the fact said twice on one page. The `{#if}` the
           tail needed went with it: nothing in this branch depends on `lastUpdated` any more. Nothing here
           claims a rhythm either: "refreshed about daily" was deleted 2026-11-03. Nothing schedules a daily
           job — there is no cron trigger in wrangler.toml — the mechanism is a 24-hour cache
           (`KV_CACHE_TTL_SECONDS`, `MEMORY_CACHE_TTL_MS` in src/lib/discord.ts) refilled by whoever asks
           first, so "daily" was a guess about a schedule that does not exist. `check:content` could not see
           it: its cadence rule asks whether the PAGE has a cadence source, and this page has one for the
           club's meeting rhythm, which is not a source for a cache. -->
      <!-- Round-7 communication review (2026-11-18), `/chat`/Add "one line of human framing above the bot
          text": until this line the page was machine voice end to end, which the read called the opposite of
          a club. Placed above the attribution line, so the reader meets the sentence that says what these
          lines are before they meet the line that says who wrote them. It claims what the page shows: a
          machine wrote them, nobody here typed them, and the words the bot offers are not a person's. -->
      <p class="text-body text-ink-2">
        Nobody typed these lines. A summary service reads the last fortnight of the channel and writes them,
        and the channel above is where the club actually talks.
      </p>
      {#each data?.channels ?? [] as channel (channel.id)}
        {@const summary = summaries.get(channel.id)}
        <!-- One ground, one edge (D149-3c, record 0018): this card used to carry BOTH a `panel` fill and an
             `inset-shadow-rule` ring, which put the ring on two grounds at once - `rule` against panel on the
             inside and `rule` against paper on the outside. Record 0018 measured that pair as 2.88 / 3.01 on the
             palette before D316, and the same two grounds now measure 3.85 / 3.66 @measured 2026-11-14 by
             node design/grill/palette-remap.mjs, so the numbers cleared and the straddle is all the rule is
             about now. `check:render` measures both sides of every inset ring, and this branch is exactly what
             it cannot see: the channel cards only exist once the Discord fetch succeeds, so the gate's dist page
             never renders them. The fill is the half that goes, because the ring is this component's own grammar -
             the pending and failed states above are ring-and-no-fill notices measured at 3.66 on paper
             @measured 2026-11-14 by `npm run check:contrast` - and a ground that is not a layer (panel is 1.05
             against paper, under the 1.35 flat bar) was never doing the separation. -->
        <div class="rounded-card overflow-hidden inset-shadow-rule">
          <div class="px-4 py-3">
            <h2 class="text-label font-medium text-ink">#{channel.name}</h2>
          </div>
          {#if summary?.summary}
            {@const blocks = parseSummaryBlocks(summary.summary)}
            {#if blocks.length > 0}
              <div class="px-4 pb-4 space-y-3">
                {#if summary.timeRange}
                  <!-- Round-7 communication review (2026-11-18), `/chat`/Revise ("Title Case, and a fourth
                      nested label all saying 'summary'": the page had H1 -> "Channel summary" -> "Chat Topics
                      Summary"). The card's own heading is now the window it covers, in the register `summaryWindow`
                      builds in `src/lib/discord.ts` (words, not `11/1/2026 - 11/12/2026`), and the channel name
                      above it is the h2 the heading ladder was missing (H1 -> h2 -> h3 -> h4, no skipped level).
                      The model's own headings stay h4. Nothing here says "summary" a fourth time: what sits under
                      the window is the summary, and the window says which weeks it covers. -->
                  <h3 class="text-lede font-bold text-ink font-body">{summary.timeRange}</h3>
                {/if}
                <!-- Model output is rendered as text in our own markup: no raw HTML. The typography
                     ramp is written in tokens here, because `prose prose-blue` coloured the same text
                     through a class that is not a colour utility, and set 500/600 weights in a serif
                     that ships only 400 and 700. -->
                {#each blocks as block, blockIndex (block.kind + ':' + blockIndex)}
                  {#if block.kind === 'heading'}
                    <h4 class="text-body font-bold text-ink font-body">{block.text}</h4>
                  {:else if block.kind === 'list'}
                    <ul class="space-y-1 text-body text-ink-2 font-body">
                      {#each block.items as item, itemIndex (item + ':' + itemIndex)}
                        <li>{item}</li>
                      {/each}
                    </ul>
                  {:else}
                    <p class="text-body text-ink-2 font-body">{block.text}</p>
                  {/if}
                {/each}
              </div>
            {:else}
              <!-- A summary that parsed to no readable blocks is a state, not a blank card. -->
              <p class="px-4 pb-4 text-label text-ink-2">
                The summary for #{channel.name} arrived with nothing readable in it.
              </p>
            {/if}
          {:else}
            <p class="px-4 pb-4 text-label text-ink-2">No summary on file for #{channel.name}.</p>
          {/if}
        </div>
      {/each}
      <!-- Operator 2026-12-21: the attribution closes the section, under the channel cards,
           instead of opening it above them. -->
      <p class="text-label text-ink-3">
        Written by our bot from recent channel activity.
      </p>
    </div>
  {/if}
</div>
