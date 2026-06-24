import { describe, expect, it } from 'vitest';

import {
  fromDateAndHour,
  HOUR_OPTIONS,
  toDateAndHour,
  validateFlashSaleDates,
} from './flash-sale-dates';

describe('flash-sale-dates utils', () => {
  it('exposes hourly options from 00:00 to 23:00', () => {
    expect(HOUR_OPTIONS).toHaveLength(24);
    expect(HOUR_OPTIONS[0]).toBe('00:00');
    expect(HOUR_OPTIONS[23]).toBe('23:00');
  });

  it('splits an ISO string into local date and floored hour', () => {
    const iso = '2026-06-01T09:37:00.000Z';
    const { date, time } = toDateAndHour(iso);
    const local = new Date(iso);

    expect(date).toBe(
      `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`,
    );
    expect(time).toBe(`${String(local.getHours()).padStart(2, '0')}:00`);
  });

  it('combines local date and hour into an ISO string', () => {
    const iso = fromDateAndHour('2026-06-01', '21:00');
    const local = new Date('2026-06-01T21:00:00');

    expect(iso).toBe(local.toISOString());
  });

  it('validates that end is after start', () => {
    const startsAt = fromDateAndHour('2026-08-15', '10:00');
    const endsAt = fromDateAndHour('2026-08-15', '09:00');

    expect(validateFlashSaleDates(startsAt, endsAt)).toBe(
      'End must be after start.',
    );
    expect(
      validateFlashSaleDates(
        fromDateAndHour('2026-08-15', '09:00'),
        fromDateAndHour('2026-08-15', '10:00'),
      ),
    ).toBeNull();
  });
});
