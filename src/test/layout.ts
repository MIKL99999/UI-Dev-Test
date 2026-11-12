import { vi } from 'vitest';

/**
 * jsdom has no layout engine, so every element is 0×0 and a virtualized list
 * renders no rows. This gives every element the given client size. The spies
 * are removed by `vi.restoreAllMocks()`.
 */
export function mockElementSize(width: number, height: number) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
    height
  );
}
