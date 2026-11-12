/**
 * Shared result for lookups that find nothing. One frozen instance keeps the
 * returned reference stable, which matters for memoized React components.
 */
export const EMPTY_LIST: readonly never[] = Object.freeze([]);
