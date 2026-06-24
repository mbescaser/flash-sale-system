import type { ComponentProps } from 'react';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/test/render';

import { FlashSaleCountdown } from './flash-sale-countdown';

function renderCountdown(
  props: Omit<ComponentProps<typeof FlashSaleCountdown>, 'onExpire'> & {
    onExpire?: ComponentProps<typeof FlashSaleCountdown>['onExpire']
  },
) {
  const onExpire = props.onExpire ?? vi.fn();

  renderWithProviders(
    <FlashSaleCountdown {...props} onExpire={onExpire} />,
  );

  return { onExpire };
}

describe('FlashSaleCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows an ends-in countdown for active sales', () => {
    renderCountdown({
      status: 'active',
      startsAt: '2026-06-01T00:00:00.000Z',
      endsAt: '2026-06-15T12:01:30.000Z',
    });

    expect(screen.getByText('Ends in: 00:01:30')).toBeInTheDocument();
  });

  it('shows a starts-in countdown for upcoming sales', () => {
    renderCountdown({
      status: 'upcoming',
      startsAt: '2026-06-15T12:00:45.000Z',
      endsAt: '2026-07-01T00:00:00.000Z',
    });

    expect(screen.getByText('Starts in: 00:00:45')).toBeInTheDocument();
  });

  it('does not render for ended sales', () => {
    renderCountdown({
      status: 'ended',
      startsAt: '2026-05-01T00:00:00.000Z',
      endsAt: '2026-06-01T00:00:00.000Z',
    });

    expect(screen.queryByText(/Ends in:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Starts in:/)).not.toBeInTheDocument();
  });

  it('ticks down every second', () => {
    renderCountdown({
      status: 'active',
      startsAt: '2026-06-01T00:00:00.000Z',
      endsAt: '2026-06-15T12:00:03.000Z',
    });

    expect(screen.getByText('Ends in: 00:00:03')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByText('Ends in: 00:00:02')).toBeInTheDocument();
  });

  it('calls onExpire once when an active sale countdown reaches zero', () => {
    const { onExpire } = renderCountdown({
      status: 'active',
      startsAt: '2026-06-01T00:00:00.000Z',
      endsAt: '2026-06-15T12:00:03.000Z',
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onExpire).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('calls onExpire once when an upcoming sale countdown reaches zero', () => {
    const { onExpire } = renderCountdown({
      status: 'upcoming',
      startsAt: '2026-06-15T12:00:03.000Z',
      endsAt: '2026-07-01T00:00:00.000Z',
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
