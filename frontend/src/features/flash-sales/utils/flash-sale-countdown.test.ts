import { describe, expect, it } from 'vitest';

import {
  formatCountdown,
  getRemainingSeconds,
} from './flash-sale-countdown';

describe('flash-sale-countdown utils', () => {
  it('formats seconds as HH:mm:ss', () => {
    expect(formatCountdown(0)).toBe('00:00:00');
    expect(formatCountdown(59)).toBe('00:00:59');
    expect(formatCountdown(3661)).toBe('01:01:01');
    expect(formatCountdown(90000)).toBe('25:00:00');
  });

  it('never formats negative values', () => {
    expect(formatCountdown(-10)).toBe('00:00:00');
  });

  it('calculates remaining seconds until a target', () => {
    const now = new Date('2026-06-15T12:00:00.000Z').getTime();
    const target = '2026-06-15T12:01:30.000Z';

    expect(getRemainingSeconds(target, now)).toBe(90);
  });

  it('clamps remaining seconds at zero', () => {
    const now = new Date('2026-06-15T12:00:00.000Z').getTime();

    expect(getRemainingSeconds('2026-06-15T11:59:00.000Z', now)).toBe(0);
  });
});
