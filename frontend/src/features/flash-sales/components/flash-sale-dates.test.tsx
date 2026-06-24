import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useUpdateFlashSale } from '@/features/flash-sales/api/hooks';
import { flashSaleFixture } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';

import { FlashSaleDates } from './flash-sale-dates';

vi.mock('@/features/flash-sales/api/hooks', () => ({
  useUpdateFlashSale: vi.fn(),
}));

const mockedUseUpdateFlashSale = vi.mocked(useUpdateFlashSale);

async function selectTime(user: ReturnType<typeof userEvent.setup>, label: string, time: string) {
  await user.click(screen.getByRole('combobox', { name: label }));

  await waitFor(() => {
    expect(screen.getByRole('option', { name: time })).toBeInTheDocument();
  });

  await user.click(screen.getByRole('option', { name: time }));
}

describe('FlashSaleDates', () => {
  const mutate = vi.fn();

  beforeEach(() => {
    mutate.mockReset();
    mockedUseUpdateFlashSale.mockReturnValue({
      mutate,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateFlashSale>);
  });

  it('shows the formatted date range by default', () => {
    renderWithProviders(<FlashSaleDates flashSale={flashSaleFixture} />);

    expect(screen.getByText(/Jun/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    ).toBeInTheDocument();
  });

  it('disables the edit button while a purchase is in flight', () => {
    renderWithProviders(
      <FlashSaleDates flashSale={flashSaleFixture} isPurchasePending />,
    );

    expect(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    ).toBeDisabled();
  });

  it('enters edit mode and notifies the parent', async () => {
    const user = userEvent.setup();
    const onEditingChange = vi.fn();

    renderWithProviders(
      <FlashSaleDates
        flashSale={flashSaleFixture}
        onEditingChange={onEditingChange}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    );

    expect(screen.getByLabelText('Start')).toBeInTheDocument();
    expect(screen.getByLabelText('End')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Start time' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'End time' })).toBeInTheDocument();
    expect(onEditingChange).toHaveBeenCalledWith(true);
  });

  it('validates that the end is after the start', async () => {
    const user = userEvent.setup();

    renderWithProviders(<FlashSaleDates flashSale={flashSaleFixture} />);

    await user.click(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    );

    await user.clear(screen.getByLabelText('Start'));
    await user.type(screen.getByLabelText('Start'), '2026-08-15');
    await selectTime(user, 'Start time', '10:00');

    await user.clear(screen.getByLabelText('End'));
    await user.type(screen.getByLabelText('End'), '2026-08-15');
    await selectTime(user, 'End time', '09:00');

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('End must be after start.')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('saves valid dates and exits edit mode', async () => {
    const user = userEvent.setup();
    const onEditingChange = vi.fn();

    mutate.mockImplementation((_input, options) => {
      options?.onSuccess?.(
        {
          ...flashSaleFixture,
          startsAt: '2026-08-01T00:00:00.000Z',
          endsAt: '2026-08-31T23:00:00.000Z',
        },
        _input,
        undefined,
      );
    });

    renderWithProviders(
      <FlashSaleDates
        flashSale={flashSaleFixture}
        onEditingChange={onEditingChange}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    );

    await user.clear(screen.getByLabelText('Start'));
    await user.type(screen.getByLabelText('Start'), '2026-08-01');
    await selectTime(user, 'Start time', '00:00');

    await user.clear(screen.getByLabelText('End'));
    await user.type(screen.getByLabelText('End'), '2026-08-31');
    await selectTime(user, 'End time', '23:00');

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: flashSaleFixture.id,
          startsAt: expect.any(String),
          endsAt: expect.any(String),
        }),
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );
    });

    expect(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    ).toBeInTheDocument();
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });

  it('cancels editing without saving', async () => {
    const user = userEvent.setup();
    const onEditingChange = vi.fn();

    renderWithProviders(
      <FlashSaleDates
        flashSale={flashSaleFixture}
        onEditingChange={onEditingChange}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mutate).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Edit flash sale dates' }),
    ).toBeInTheDocument();
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });
});
