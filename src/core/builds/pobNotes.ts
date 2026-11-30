/**
 * PoB payload equivalence across the retired editorial ratings note.
 *
 * PoB codes carry a `<Notes>` block. Codes published before ratings left
 * generated notes contain one exact historical line:
 *
 *   Ratings: tankiness 10, single target 9, clear 8, cost 7.
 *
 * A freshly merged XML no longer contains it. Re-encoding would change the
 * code, its hash and every paste, so verify compares the two payloads with that
 * one exact line removed from the notes. Anything else — a changed metric, a
 * changed step label, a different prose sentence, a differently formatted
 * ratings line — still counts as a real change and gets a fresh code.
 */

/** The exact historical editorial line, as the old note generator wrote it. */
const HISTORICAL_RATINGS_LINE =
  /^Ratings: tankiness \d{1,2}, single target \d{1,2}, clear \d{1,2}, cost \d{1,2}\.$/;

/**
 * Remove the historical ratings line (and the extra blank line its block
 * introduced) from a notes string. Nothing else is touched.
 */
export function stripHistoricalRatingsLine(notes: string): string {
  const lines = notes.split('\n');
  const index = lines.findIndex((line) => HISTORICAL_RATINGS_LINE.test(line));
  if (index < 0) return notes;
  lines.splice(index, 1);
  // The old block pushed a blank line on both sides. Removing the line leaves
  // two blanks where the fresh notes have one; drop the following blank, or the
  // preceding one when the line was last.
  if (lines[index] === '') {
    lines.splice(index, 1);
  } else if (index > 0 && lines[index - 1] === '') {
    lines.splice(index - 1, 1);
  }
  return lines.join('\n');
}

/**
 * The same XML with only the historical ratings line removed from `<Notes>`.
 * The rest of the document is returned byte-identical.
 */
export function normalizeHistoricalPobXml(xml: string): string {
  return xml.replace(/<Notes>([\s\S]*?)<\/Notes>/, (whole, notes: string) => {
    const stripped = stripHistoricalRatingsLine(notes);
    return stripped === notes ? whole : `<Notes>${stripped}</Notes>`;
  });
}

/**
 * True when the payloads are identical, or differ only by the exact historical
 * editorial ratings line inside the notes block. This is the narrow reuse gate:
 * no other XML change is forgiven.
 */
export function pobPayloadEquivalent(previousXml: string, nextXml: string): boolean {
  if (previousXml === nextXml) return true;
  return normalizeHistoricalPobXml(previousXml) === normalizeHistoricalPobXml(nextXml);
}