type KeywordChange = { type: "add" | "remove"; keyword: string };

const normalize = (value: string) => value.trim().toLocaleLowerCase("es-AR");

/** Mantiene al menos una palabra y respeta el máximo durante cada petición. */
export function planKeywordChanges(
  current: string[],
  next: string[],
  maxKeywords: number,
): KeywordChange[] | null {
  const currentValues = new Set(current.map(normalize));
  const nextValues = new Set(next.map(normalize));
  const removals = current.filter((item) => !nextValues.has(normalize(item)));
  const additions = next.filter((item) => !currentValues.has(normalize(item)));
  const changes: KeywordChange[] = [];
  let count = current.length;

  while (removals.length || additions.length) {
    if (removals.length && count > 1) {
      changes.push({ type: "remove", keyword: removals.shift()! });
      count--;
    } else if (additions.length && count < maxKeywords) {
      changes.push({ type: "add", keyword: additions.shift()! });
      count++;
    } else {
      return null;
    }
  }
  return changes;
}
