import type { ComponentProps } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { flashSaleFixture, flashSaleWithProductsFixture } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';

import { FlashSaleProduct } from './flash-sale-product';

vi.mock('@/features/flash-sales/api/hooks', () => ({
  usePurchaseStatus: vi.fn(() => ({ data: undefined })),
}));

import { usePurchaseStatus } from '@/features/flash-sales/api/hooks';

const mockedUsePurchaseStatus = vi.mocked(usePurchaseStatus);

const product = flashSaleWithProductsFixture.products[0];

function renderProduct(
  props: Partial<ComponentProps<typeof FlashSaleProduct>> = {},
) {
  return renderWithProviders(
    <FlashSaleProduct
      flashSaleId={flashSaleFixture.id}
      product={product}
      userIdentifier="user-1"
      isPurchasing={false}
      showBuyButton
      onPurchase={vi.fn()}
      onMissingUserIdentifier={vi.fn()}
      {...props}
    />,
  );
}

describe('FlashSaleProduct', () => {
  beforeEach(() => {
    mockedUsePurchaseStatus.mockReturnValue({
      data: undefined,
      isPending: false,
    } as ReturnType<typeof usePurchaseStatus>);
  });

  it('renders product details', () => {
    renderProduct();

    expect(screen.getByText('Widget')).toBeInTheDocument();
    expect(screen.getByText('$79.99')).toBeInTheDocument();
    expect(screen.getByText('$100.00')).toBeInTheDocument();
    expect(screen.getByText('10 left')).toBeInTheDocument();
  });

  it('shows Buy Now for active sales with stock', () => {
    renderProduct();

    expect(screen.getByRole('button', { name: 'Buy Now' })).toBeEnabled();
  });

  it('hides Buy Now when the sale is not active', () => {
    renderProduct({ showBuyButton: false });

    expect(screen.queryByRole('button', { name: 'Buy Now' })).not.toBeInTheDocument();
  });

  it('shows Sold out when quantity is zero', () => {
    renderProduct({ product: { ...product, quantity: 0 } });

    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('shows Purchasing… while a purchase is in progress', () => {
    renderProduct({ isPurchasing: true });

    expect(screen.getByRole('button', { name: 'Purchasing…' })).toBeDisabled();
  });

  it('shows Already purchased when purchase status is true', () => {
    mockedUsePurchaseStatus.mockReturnValue({
      data: { purchased: true },
      isPending: false,
    } as ReturnType<typeof usePurchaseStatus>);

    renderProduct();

    expect(
      screen.getByRole('button', { name: 'Already purchased' }),
    ).toBeDisabled();
  });

  it('shows Checking… while purchase status is loading', () => {
    mockedUsePurchaseStatus.mockReturnValue({
      data: undefined,
      isPending: true,
    } as ReturnType<typeof usePurchaseStatus>);

    renderProduct();

    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  });

  it('requires a user identifier before purchasing', async () => {
    const user = userEvent.setup();
    const onMissingUserIdentifier = vi.fn();
    const onPurchase = vi.fn();

    renderProduct({
      userIdentifier: '   ',
      onPurchase,
      onMissingUserIdentifier,
    });

    await user.click(screen.getByRole('button', { name: 'Buy Now' }));

    expect(onMissingUserIdentifier).toHaveBeenCalledTimes(1);
    expect(onPurchase).not.toHaveBeenCalled();
  });

  it('calls onPurchase with the product id', async () => {
    const user = userEvent.setup();
    const onPurchase = vi.fn();

    renderProduct({ onPurchase });

    await user.click(screen.getByRole('button', { name: 'Buy Now' }));

    expect(onPurchase).toHaveBeenCalledWith('prod-1');
  });
});
