import { describe, expect, it } from 'vitest';
import { groupBy } from './groupBy.ts';

describe('groupBy', () => {
  it('groups items by key and keeps their order inside a group', () => {
    const groups = groupBy(['apple', 'bean', 'avocado', 'cherry'], (word) =>
      word.charAt(0)
    );

    expect([...groups.keys()]).toEqual(['a', 'b', 'c']);
    expect(groups.get('a')).toEqual(['apple', 'avocado']);
  });

  it('returns an empty map for no items', () => {
    expect(groupBy([], () => 'key').size).toBe(0);
  });
});
