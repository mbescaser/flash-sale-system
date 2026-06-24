import type { ComponentProps } from 'react';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UseMutationResult } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PurchaseInput } from '@/features/flash-sales/api/api';
import { flashSaleKeys } from '@/features/flash-sales/api/query-keys';
import { useFlashSale } from '@/features/flash-sales/api/hooks';
import {
  flashSaleFixture,
  flashSaleWithProductsFixture,
} from '@/test/fixtures';
import { useMockedNow } from '@/test/mock-now';
import { renderWithProviders } from '@/test/render';

import { FlashSale } from './flash-sale';

vi.mock('@/features/flash-sales/api/hooks', () => ({
  useFlashSale: vi.fn(),
  usePurchaseStatus: vi.fn(() => ({ data: undefined, isPending: false })),
  useUpdateFlashSale: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

const mockedUseFlashSale = vi.mocked(useFlashSale);

function createPurchaseMock(
  overrides: Partial<UseMutationResult<{ message: string }, Error, PurchaseInput>> = {},
) {
  return {
    isPending: false,
    variables: undefined,
    mutate: vi.fn(),
    ...overrides,
  } as UseMutationResult<{ message: string }, Error, PurchaseInput>;
}

function renderFlashSale(
  props: Partial<ComponentProps<typeof FlashSale>> = {},
) {
  return renderWithProviders(
    <FlashSale
      flashSaleId={flashSaleFixture.id}
      userIdentifier="user-1"
      purchase={createPurchaseMock()}
      onPurchase={vi.fn()}
      onMissingUserIdentifier={vi.fn()}
      {...props}
    />,
  );
}

function createFlashSaleProps(
  props: Partial<ComponentProps<typeof FlashSale>> = {},
): ComponentProps<typeof FlashSale> {
  return {
    flashSaleId: flashSaleFixture.id,
    userIdentifier: 'user-1',
    purchase: createPurchaseMock(),
    onPurchase: vi.fn(),
    onMissingUserIdentifier: vi.fn(),
    ...props,
  };
}

describe('FlashSale', () => {
  useMockedNow();

  beforeEach(() => {
    mockedUseFlashSale.mockReturnValue({
      data: flashSaleWithProductsFixture,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useFlashSale>);
  });

  it('fetches the flash sale by id', () => {
    renderFlashSale();

    expect(mockedUseFlashSale).toHaveBeenCalledWith(flashSaleFixture.id);
  });

  it('shows a loading state while fetching', () => {
    mockedUseFlashSale.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    } as unknown as ReturnType<typeof useFlashSale>);

    renderFlashSale();

    expect(screen.getByText('Loading flash sale…')).toBeInTheDocument();
  });

  it('shows an error state when the fetch fails', () => {
    mockedUseFlashSale.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useFlashSale>);

    renderFlashSale();

    expect(screen.getByText('Could not load this flash sale.')).toBeInTheDocument();
  });

  it('shows an Active badge and Buy Now for an active sale', () => {
    renderFlashSale();

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText(/Ends in:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buy Now' })).toBeInTheDocument();
  });

  it('shows products without Buy Now for an upcoming sale', () => {
    mockedUseFlashSale.mockReturnValue({
      data: {
        ...flashSaleWithProductsFixture,
        startsAt: '2026-07-01T00:00:00.000Z',
        endsAt: '2026-08-01T00:00:00.000Z',
        status: 'upcoming',
      },
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useFlashSale>);

    renderFlashSale();

    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    expect(screen.getByText(/Starts in:/)).toBeInTheDocument();
    expect(screen.getByText('Widget')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buy Now' })).not.toBeInTheDocument();
  });

  it('shows an ended message without products', () => {
    mockedUseFlashSale.mockReturnValue({
      data: {
        ...flashSaleWithProductsFixture,
        startsAt: '2026-05-01T00:00:00.000Z',
        endsAt: '2026-06-01T00:00:00.000Z',
        status: 'ended',
      },
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useFlashSale>);

    renderFlashSale();

    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(
      screen.getByText('This flash sale has ended.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Widget')).not.toBeInTheDocument();
  });

  it('hides products while dates are being edited', async () => {
    const user = userEvent.setup();

    renderFlashSale();

    expect(screen.getByText('Widget')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    );

    expect(screen.queryByText('Widget')).not.toBeInTheDocument();
    expect(screen.queryByText(/Ends in:/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Start')).toBeInTheDocument();
  });

  it('delegates purchase clicks to the parent handler', async () => {
    const user = userEvent.setup();
    const onPurchase = vi.fn();

    renderFlashSale({ onPurchase });

    await user.click(screen.getByRole('button', { name: 'Buy Now' }));

    expect(onPurchase).toHaveBeenCalledWith(flashSaleFixture.id, 'prod-1');
  });

  describe('countdown expiry', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('invalidates list and detail queries when the countdown expires', () => {
      mockedUseFlashSale.mockReturnValue({
        data: {
          ...flashSaleWithProductsFixture,
          endsAt: '2026-06-15T12:00:03.000Z',
          status: 'active',
        },
        isPending: false,
        isError: false,
      } as unknown as ReturnType<typeof useFlashSale>);

      const { queryClient } = renderWithProviders(
        <FlashSale {...createFlashSaleProps()} />,
      );
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: flashSaleKeys.all,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: flashSaleKeys.detail(flashSaleFixture.id),
      });
    });
  });
});
