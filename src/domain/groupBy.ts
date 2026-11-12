/** Groups items by key in one pass, keeping the source order inside a group. */
export function groupBy<K, T>(
  items: Iterable<T>,
  keyOf: (item: T) => K
): Map<K, T[]> {
  const groups = new Map<K, T[]>();

  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  return groups;
}

/** Shared result for lookups that find nothing. */
export const EMPTY: readonly never[] = Object.freeze([]);
