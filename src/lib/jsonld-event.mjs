// jsonld-event.mjs — the schema.org `Event` a dated page publishes about its next meeting, and the one
// place its instants are computed.
//
// WHY THIS FILE IS PLAIN JS (D238's split, the same reason event-window.mjs is): `scripts/check-jsonld-event.mjs`
// has to recompute what the page should publish from the code the page runs, and a gate that re-implements the
// offset arithmetic it checks is the drift the gate is supposed to prevent. The component emits; the gate imports.
//
// THE OFFSET IS THE RUNTIME'S, NOT THE GATE'S (D265's class, event-window.mjs's rule). The row carries a wall
// clock (`start: "2026-12-19T12:00"`) and the snapshot carries the zone (`calendar.timezone`, the TZID every
// published DTSTART wears per D188). The instant needs the zone's offset at that wall clock, and the offset is
// read from the runtime's tz database through `zoneWall` — the same function the frozen-clock gates read — so a
// DST transition moves the published offset with it and no table of "December is -06:00" is ever hand-kept.
//
// AN UNCONFIRMED HOUR PUBLISHES NO EVENT (D169/D172). A row whose hour the organizer has not confirmed prints
// "time not set" on the page; an Event with a defaulted `startDate` would be the second calendar the design
// refuses, so `eventJsonLd` answers null and the page ships no block. The gate's R1 keys on the page's own
// `data-start` handle for the same reason: a page with no confirmed hour owes no Event and gets no finding.
import { zoneWall } from './event-window.mjs';

/** The zone's UTC offset in minutes at a wall clock read in that zone. `wall` is `YYYY-MM-DDTHH:MM`. */
export const offsetMinutesFor = (wall, tz) => {
  // Read the wall clock as UTC to get an instant, ask the zone what its wall clock says there, and take the
  // difference: at 12:00Z in December Chicago the zone says 06:00, so the offset is -360 minutes.
  const at = Date.parse(`${wall}:00Z`);
  const zoneAtGuess = zoneWall(new Date(at), tz);
  return (Date.parse(`${zoneAtGuess}:00Z`) - at) / 60000;
};

const formatOffset = (minutes) => {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
};

/** One confirmed wall clock as an absolute ISO instant with the zone's own offset, or null. */
export const isoWallInstant = (wall, tz) => {
  if (!wall) return null;
  return `${wall}:00${formatOffset(offsetMinutesFor(wall, tz))}`;
};

/** The row's start and end instants, or nulls: an unconfirmed hour (D169) publishes neither. */
export const meetingInstants = (item, tz) => {
  if (!item || !item.time) return { start: null, end: null };
  return {
    start: isoWallInstant(`${item.date}T${item.time}`, tz),
    end: item.endTime ? isoWallInstant(`${item.date}T${item.endTime}`, tz) : null,
  };
};

/** The schema.org `Event` for the next meeting, or null when the row carries no confirmed hour. */
export const eventJsonLd = (item, tz) => {
  if (!item || !item.time) return null;
  const { start, end } = meetingInstants(item, tz);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: item.title,
    startDate: start,
    eventStatus:
      item.status === 'Cancelled' ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place' },
  };
  if (end) ld.endDate = end;
  if (item.venueName) ld.location.name = item.venueName;
  if (item.venueAddress) ld.location.address = item.venueAddress;
  return ld;
};

/** The bytes a page ships inside its `<script type="application/ld+json">`: JSON, escaped the way a script
 *  body has to be so a `<` inside a name can never close the tag. */
export const eventJsonLdBytes = (item, tz) => {
  const ld = eventJsonLd(item, tz);
  return ld ? JSON.stringify(ld).replace(/</g, '\\u003c') : null;
};