import { describe, expect, it } from 'vitest';
import { cellKey } from './cellRef.ts';

describe('cellKey', () => {
  it('joins the series, the period and the column', () => {
    expect(
      cellKey({ seriesId: 7, period: '2010-03', column: 'QY_SALES' })
    ).toBe('7|2010-03|QY_SALES');
  });
});
