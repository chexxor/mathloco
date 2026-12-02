/**
 * thread-groups.mjs — the single derivation of how the `/chat` archive is grouped (MS54, **D465**, **D522**).
 *
 * WHY THIS MODULE EXISTS RATHER THAN A LIST IN THE COMPONENT. MS54's point is that 31 topics under one heading
 * read as one wall. A grouping written in markup is a grouping nothing checks: delete a heading, move a row, or
 * invent a category the club never ratified, and every other gate stays green (**D173**: a rule about structure
 * needs a handle the gate can read, not a shape a human remembers). So the vocabulary and the membership live in
 * `data/thread-groups.json`, this module derives the groups from it, `src/components/ThreadArchive.astro` renders
 * exactly what this module returns, and `scripts/check-thread-groups.mjs` re-derives the same thing from the data
 * and compares it with the built page (**D238**: a gate that reads the page's own claim about itself proves
 * nothing). Three readers, one definition.
 *
 * WHY THE RECORD IS A PARAMETER AND NOT AN IMPORT. `data/discord-threads.json` is a static import in the
 * component because Astro bundles it; a plain `node` process cannot import JSON at all (MS42, D264 - the reason
 * every gate here reads its data with `readFileSync`). A module that imported the JSON itself would be unreadable
 * to the gate, and a module that read it off disk would carry a path assumption into the Worker bundle, which is
 * exactly what killed `/chat` on 2026-11-21 (**D465**). So the logic sits here, JSON-free, and each reader brings
 * its own copy of the record: the component imports it, the gate reads it.
 *
 * WHO DECIDED THE BUCKETS. Not this file. The operator ratified three buckets on 2026-11-30 (option 1 of
 * `docs/chat-buckets-plan-2026-11-30.md`, the letter **D465** asked for and **D522** records): open problems,
 * ideas the club is reading, tools and communities the club is learning — the one-topic "wider field" entry
 * merged into the tools bucket, because a heading with a single child reads as a mistake rather than a category.
 * The words on the headings are a delegate choice, reversible in one edit to the data file; the structure is the
 * operator's ruling.
 *
 * WHAT HAPPENS TO A TOPIC WITH NO BUCKET. It is NOT dropped. It renders last, ungrouped, and the gate reports
 * `topic-without-bucket`. Silently omitting a signed topic would be worse than an ungrouped one: the archive's own
 * rule (**D461**) is that a topic a human signed publishes, and a bucket assignment is bookkeeping, not content. A
 * page render must not throw in a Worker either, so the fallback is graceful and the detector is what makes it loud.
 *
 * ORDER. Bucket order is declared in the data file, not derived, so the same archive reads the same way on every
 * visit. Topic order inside a bucket is the archive's own alphabetical order from `publishedThreads()` — the order
 * is a property of the data, not a ranking this module invents (**D465**).
 */
import { publishedThreads } from './threads-view.mjs';

/** The ratification as data, so a page or a gate can name who stood behind the grouping instead of trusting prose
 *  in a doc that may drift (S015: one home per rule). */
export function ratification(rec) {
  return Object.freeze({
    by: rec?.ratifiedBy ?? null,
    on: rec?.ratifiedOn ?? null,
    as: rec?.ratifiedAs ?? null,
    schema: rec?.schema ?? null,
  });
}

/** The bucket names the site is allowed to print, in the order they are printed. */
export function bucketVocabulary(rec) {
  return (rec?.buckets ?? []).map((b) => Object.freeze({ slug: b.slug, name: b.name, kind: b.kind }));
}

/**
 * Derive the groups for an archive document and a grouping record.
 *
 * @param {any} doc the archive document (data/discord-threads.json)
 * @param {any} rec the grouping record (data/thread-groups.json)
 * The topics carry `gloss` because MS63 prints a gloss under every signed topic (**S147**), and this module's
 * members are the very objects `publishedThreads()` returns - it does not rebuild them. Stating that type is
 * load-bearing: `astro check` types the component's `g.topics.map((t) => t.gloss)` from this line, and leaving
 * it as `{id, topic}` makes the shipped gloss an error in the build
 * @measured 2026-12-02 by `npm run check` (ts2339, ThreadArchive.astro:124 and :138).
 *
 * @returns {{ groups: Array<{slug: string, name: string, kind: string, topics: Array<{id: string, topic: string, gloss: string | null}>}>, ungrouped: Array<{id: string, topic: string, gloss: string | null}>, ratification: ReturnType<typeof ratification> }}
 */
export function threadGroups(doc, rec) {
  const topics = publishedThreads(doc);
  const byId = new Map(topics.map((t) => [t.id, t]));
  const used = new Set();
  const groups = [];

  for (const b of rec?.buckets ?? []) {
    const members = [];
    for (const id of b.topics ?? []) {
      const t = byId.get(id);
      if (!t) continue; // a bucket naming a topic that is not published: the gate calls it out, the page does not print it
      if (used.has(id)) continue; // listed twice: the first bucket wins, the gate reports the duplicate
      used.add(id);
      members.push(t);
    }
    if (members.length) groups.push({ slug: b.slug, name: b.name, kind: b.kind, topics: members });
  }

  return { groups, ungrouped: topics.filter((t) => !used.has(t.id)), ratification: ratification(rec) };
}

/** Every topic id the record places, across all buckets, duplicates included. */
export function placedIds(rec) {
  return (rec?.buckets ?? []).flatMap((b) => b.topics ?? []);
}

/* No `bucketOf(rec, id)` helper: nothing on this tree asks "which bucket is this id in?", and a second way to
 * answer a question the module already answers is a second source of truth (D264). If a future surface needs it,
 * derive it from threadGroups()'s own groups rather than adding a parallel walk of the record. */
