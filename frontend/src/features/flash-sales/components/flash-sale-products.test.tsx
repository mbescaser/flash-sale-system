import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useFlashSale,
  useFlashSales,
  usePurchaseProduct,
} from '@/features/flash-sales/api/hooks';
import { flashSaleFixture, flashSaleWithProductsFixture } from '@/test/fixtures';
import { useMockedNow } from '@/test/mock-now';
import { renderWithProviders } from '@/test/render';

import { FlashSaleProducts } from './flash-sale-products';

const toastError = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

vi.mock('@/features/flash-sales/api/hooks', () => ({
  useFlashSales: vi.fn(),
  usePurchaseProduct: vi.fn(),
  usePurchaseStatus: vi.fn(() => ({ data: undefined, isPending: false })),
  useFlashSale: vi.fn(),
  useUpdateFlashSale: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

const mockedUseFlashSales = vi.mocked(useFlashSales);
const mockedUsePurchaseProduct = vi.mocked(usePurchaseProduct);
const mockedUseFlashSale = vi.mocked(useFlashSale);

describe('FlashSaleProducts', () => {
  useMockedNow();

  const mutate = vi.fn();
  const refetch = vi.fn();

  beforeEach(() => {
    toastError.mockReset();
    mutate.mockReset();
    refetch.mockReset();

    mockedUsePurchaseProduct.mockReturnValue({
      mutate,
      isPending: false,
      variables: undefined,
    } as unknown as ReturnType<typeof usePurchaseProduct>);

    mockedUseFlashSale.mockReturnValue({
      data: flashSaleWithProductsFixture,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useFlashSale>);
  });

  it('shows a loading state while flash sales are fetching', () => {
    mockedUseFlashSales.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      refetch,
    } as unknown as ReturnType<typeof useFlashSales>);

    renderWithProviders(<FlashSaleProducts />);

    expect(screen.getByText('Fetching flash sales…')).toBeInTheDocument();
    expect(screen.getByLabelText('User identifier')).toBeDisabled();
  });

  it('allows retrying when the flash sales request fails', async () => {
    const user = userEvent.setup();

    mockedUseFlashSales.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    } as unknown as ReturnType<typeof useFlashSales>);

    renderWithProviders(<FlashSaleProducts />);

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state when there are no flash sales', () => {
    mockedUseFlashSales.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch,
    } as unknown as ReturnType<typeof useFlashSales>);

    renderWithProviders(<FlashSaleProducts />);

    expect(
      screen.getByText('No flash sales yet. Deploy the backend to seed data.'),
    ).toBeInTheDocument();
  });

  it('submits a purchase with the entered user identifier', async () => {
    const user = userEvent.setup();

    mockedUseFlashSales.mockReturnValue({
      data: [flashSaleFixture],
      isPending: false,
      isError: false,
      refetch,
    } as unknown as ReturnType<typeof useFlashSales>);

    renderWithProviders(<FlashSaleProducts />);

    await user.type(screen.getByLabelText('User identifier'), '  buyer-1  ');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Buy Now' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Buy Now' }));

    expect(mutate).toHaveBeenCalledWith({
      flashSaleId: flashSaleFixture.id,
      productId: 'prod-1',
      userIdentifier: 'buyer-1',
    });
  });

  it('shows a toast when buying without a user identifier', async () => {
    const user = userEvent.setup();

    mockedUseFlashSales.mockReturnValue({
      data: [flashSaleFixture],
      isPending: false,
      isError: false,
      refetch,
    } as unknown as ReturnType<typeof useFlashSales>);

    renderWithProviders(<FlashSaleProducts />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Buy Now' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Buy Now' }));

    expect(toastError).toHaveBeenCalledWith(
      'Enter a user identifier before buying.',
    );
    expect(mutate).not.toHaveBeenCalled();
  });
});
