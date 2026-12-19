# §4 — Art direction (commit verbatim as `docs/art-direction.md`)

Six rules. Each says what it forbids. They are not aspirational; each has a check.

1. **One left edge.** Every block of text on every route starts at the shell's left
   edge. Forbids: centred body copy or headings, `margin-inline: auto` on a text block,
   inset panels that shift their own prose, captions centred under an image. Check:
   `grep -rn 'text-align: *center' src/` → 0.

2. **Type is a ramp and the top rung is the ceiling.** One H1 size sitewide, at the top
   of the ramp; body leading 1.55–1.6; every number — counts, dates, addresses, times —
   set in the numeraI face with tabular figures. Forbids: a per-route H1 size, any
   display size above the ramp, letter-spaced all-caps longer than three words,
   centred type, a second leading value for prose.

3. **Ink does the heavy lifting.** One dark mass per screen — the footer, or the meeting
   card, never both in view. One accent hue, rust, on the single primary control and on
   links only; the amber belongs to the mark. Forbids: a second accent, coloured status
   chips, a dark panel in the body of a page that also shows the footer, a coloured
   button that is not the page's primary action.

4. **Rules and space, not boxes.** Structure is a hairline or a margin. A panel is a flat
   tint at ≥1.35 contrast or it is nothing. Forbids: border + fill + shadow on one
   object, a border on an empty state, rounded rectangles that only group text, nested
   boxes, a border on all four sides of the header.

5. **Pictures are engravings; one ratio per kind; the caption names the subject.** One
   visual language per page: engraving, line drawing, or photograph — never two kinds
   together. Photographs are 3:2. Forbids: a strip crop, a phone photo on a page that
   shows an engraving, a caption about technique ("ink hairlines, no fills", "the site's
   own drawing", "drawn for this site"), two large pictures in one screen, an image with
   `alt="Lead image"`.

6. **The page talks to a visitor, not to its reviewers.** Every sentence answers a
   question a reader has in the next hour. A number that comes from elsewhere carries
   its source and the date it was read, and is omitted when it cannot be read.
   Forbids: sentences about the website's own construction, apologies, promises the
   calendar cannot keep, adjectives the club has not earned, and any placeholder visible
   in a browser.
