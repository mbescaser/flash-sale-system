import { afterEach, beforeEach, vi } from 'vitest';

const fixedNow = new Date('2026-06-15T12:00:00.000Z').getTime();

export function mockNow() {
  vi.spyOn(Date, 'now').mockReturnValue(fixedNow);
}

export function restoreNow() {
  vi.restoreAllMocks();
}

export function useMockedNow() {
  beforeEach(() => {
    mockNow();
  });

  afterEach(() => {
    restoreNow();
  });
}
