import { describe, expect, it } from 'vitest';

import { getFlashSaleStatus } from './flash-sale-status';

describe('getFlashSaleStatus', () => {
  const startsAt = '2026-06-01T18:00:00.000Z';
  const endsAt = '2026-06-01T20:00:00.000Z';

  it('returns upcoming before the sale starts', () => {
    expect(
      getFlashSaleStatus(startsAt, endsAt, new Date('2026-06-01T17:59:59.999Z').getTime()),
    ).toBe('upcoming');
  });

  it('returns active at the start boundary', () => {
    expect(
      getFlashSaleStatus(startsAt, endsAt, new Date('2026-06-01T18:00:00.000Z').getTime()),
    ).toBe('active');
  });

  it('returns active during the sale window', () => {
    expect(
      getFlashSaleStatus(startsAt, endsAt, new Date('2026-06-01T19:00:00.000Z').getTime()),
    ).toBe('active');
  });

  it('returns ended at the end boundary', () => {
    expect(
      getFlashSaleStatus(startsAt, endsAt, new Date('2026-06-01T20:00:00.000Z').getTime()),
    ).toBe('ended');
  });

  it('returns ended after the sale ends', () => {
    expect(
      getFlashSaleStatus(startsAt, endsAt, new Date('2026-06-01T20:00:00.001Z').getTime()),
    ).toBe('ended');
  });
});
