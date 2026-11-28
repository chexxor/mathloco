/**
 * src/lib/venue-geo.mjs — the one place a venue's coordinates become a link.
 *
 * MS48 (S126, D509), the operator's tick on item 1 of `docs/nycresistor-comparison-2026-11-28.md` §9:
 * "one map link, not four. Their address carries four providers; ours carries none. A single 'open in a map'
 * on `/dates` answers Q4 and Q76." The operator named the form: the vendor-neutral `geo:` anchor,
 * `geo:<lat>,<long>?q=<lat>,<long>`, labelled "View location on a map". Google and Apple are permitted only
 * as a fallback if `geo:` proves unusable — it did not (see the test quoted in the session report and in
 * D509), so no provider is named here and no provider's hue or brand is borrowed.
 *
 * WHERE THE COORDINATES COME FROM — stated so a reader can re-take it, because a number typed from memory
 * is a number nobody can check (D92's defect class, `measure-a-claim`'s rule):
 *   - Source: the club's own Mobilizon feed. Every row of `data/events.json` carries a `geo` field written
 *     by the organizer's calendar, in the form `lat;lon` (a semicolon, not a comma). @measured 2026-11-28 by
 *     `node design/venue-geo.mjs` reading `data/events.json`: 8 of 8 rows carry it; the two distinct venues
 *     in the current snapshot are Angel Food Bakery (44.9498412, -93.3824443) and Kowalski's Market
 *     (44.9057455, -93.2878163). The snapshot's own stamp is `source.fetchedAt` = 2026-11-13T17:05:33Z.
 *   - Cross-check, same day, independent source: OpenStreetMap Nominatim. Angel Food Bakery is OSM node
 *     4183614609 at 44.9498412, -93.3824443; Kowalski's Market is OSM way 80751585 at 44.9057455, -93.2878163
 *     — byte-for-byte the same numbers the feed carries. @measured 2026-11-28 by
 *     `curl 'https://nominatim.openstreetmap.org/search?format=jsonv2&q=8100+Minnetonka+Boulevard,+Saint+Louis+Park,+MN+55426'`
 *     (and the Lyndale address). A feed value confirmed to 7 decimal places by a second source is not a guess.
 *
 * Why the feed and not a geocoding call at build time: D73's topology — the build never reaches the network,
 * and a live geocoder would make a date's address depend on a third party being up (the same reason
 * `check:rsvp:links` is kept out of `verify`, D73). The coordinates arrive with the handoff commit.
 *
 * No imports on purpose, so `scripts/` and `design/` can recompute a printed href from the same code the
 * page runs — the `event-item.mjs` / `event-window.mjs` split (D264, one home per rule).
 */

/** Accept the feed's `lat;lon`, and also the comma form a future handoff might carry. Returns null when the
 *  row has no usable pair — a row with no coordinates gets no map link, never a link to somewhere invented. */
export const parseGeo = (value) => {
  if (!value) return null;
  const [lat, lon] = String(value).split(/[;,]\s*/);
  const a = Number(lat), b = Number(lon);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < -90 || a > 90 || b < -180 || b > 180) return null;   // a pair out of range is a corrupt field, not a place
  return { lat: a, lon: b };
};

/** The vendor-neutral anchor the operator named. Both the point and the query are the same pair: `q` is what
 *  a map app shows as the searched place, so a client that ignores the coordinate still lands on the venue
 *  rather than on an empty map centred on nowhere. */
export const geoHref = (geo) => {
  if (!geo) return null;
  return `geo:${geo.lat},${geo.lon}?q=${geo.lat},${geo.lon}`;
};

/** A human label for the anchor's screen-reader text: which place this opens, so three rows on one page do
 *  not all read "View location on a map" to a person navigating by link names (SC 2.4.4, the same rule
 *  `check:cta-context` enforces for every other action). */
export const geoLabel = (geo, name) =>
  geo ? `View location on a map — ${name || 'the venue'}` : null;
