import type { FlashSaleStatus } from '@/features/flash-sales/types';

export function getFlashSaleStatus(
  startsAt: string,
  endsAt: string,
  now = Date.now(),
): FlashSaleStatus {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();

  if (now < start) {
    return 'upcoming';
  }

  if (now >= end) {
    return 'ended';
  }

  return 'active';
}

export const flashSaleStatusLabels: Record<FlashSaleStatus, string> = {
  upcoming: 'Upcoming',
  active: 'Active',
  ended: 'Ended',
};

export const flashSaleStatusBadgeClassNames: Record<FlashSaleStatus, string> = {
  upcoming: 'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  active: 'border-transparent bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  ended: 'border-transparent bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};
