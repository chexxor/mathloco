// src/lib/meetup-proof.mjs - the one home of the / hero's proof figures (D678).
//
// The snapshot is written by scripts/meetup-proof-harvest.mjs and committed; this module is the
// build's only reader of it. It returns the three figures the proof line PAINTS - the Meetup
// rating, the ratings count and the founding year - and their date, or NULL unless all three
// figures AND the date are present: a tombstoned or partial snapshot renders no line at all
// (Rule 0: a failed fetch omits the figure, it never defaults it). No figure is a constant
// here: the numbers live only in data/meetup-proof.json, so a wrong figure is a wrong snapshot,
// never a wrong literal typed into a component.
//
// The snapshot also carries the member count, fetched and dated, and this module deliberately
// does not hand it to the page: D265 (check:rsvp-page rule 8) forbids a headcount reaching a page,
// and its selftest plants "N members" prose as the failure. The count is a fetched fact the round
// records in the snapshot, not one it paints. If the operator ever rules to paint it, the ruling,
// this module, check-proof-line and check:rsvp-page change in the same commit.
//
// Imported by HeroSection.astro (a bundler-context importer, the events.mjs:13 pattern). A plain
// `node` process must not import this module - the gate that judges the built page reads the
// snapshot JSON directly (scripts/check-proof-line.mjs), the same split MS42/D264 drew for events.
import proof from '../../data/meetup-proof.json';

/** The figures the proof line paints and their date, or null when the snapshot cannot prove them. */
export function readProof() {
  const p = proof;
  if (!p || !p.fetchedAt) return null;
  if (!p.rating || p.rating.ok !== true || p.rating.value == null) return null;
  if (!p.ratingsCount || p.ratingsCount.ok !== true || p.ratingsCount.value == null) return null;
  if (!p.founded || p.founded.ok !== true || p.founded.value == null) return null;
  return { rating: p.rating.value, ratingsCount: p.ratingsCount.value, founded: p.founded.value, fetchedAt: p.fetchedAt };
}