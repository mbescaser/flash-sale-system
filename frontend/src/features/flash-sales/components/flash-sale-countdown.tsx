
import { useEffect, useRef, useState } from 'react';

import type { FlashSaleStatus } from '@/features/flash-sales/types';
import {
  formatCountdown,
  getRemainingSeconds,
} from '@/features/flash-sales/utils/flash-sale-countdown';

type FlashSaleCountdownProps = {
  status: FlashSaleStatus
  startsAt: string
  endsAt: string
  onExpire: () => void
};

const countdownLabels: Record<Exclude<FlashSaleStatus, 'ended'>, string> = {
  active: 'Ends in:',
  upcoming: 'Starts in:',
};

export function FlashSaleCountdown({
  status,
  startsAt,
  endsAt,
  onExpire,
}: FlashSaleCountdownProps) {
  if (status === 'ended') {
    return null;
  }

  const targetIso = status === 'active' ? endsAt : startsAt;
  const label = countdownLabels[status];

  return (
    <FlashSaleCountdownTimer
      key={targetIso}
      label={label}
      targetIso={targetIso}
      onExpire={onExpire}
    />
  );
}

type FlashSaleCountdownTimerProps = {
  label: string
  targetIso: string
  onExpire: () => void
};

function FlashSaleCountdownTimer({
  label,
  targetIso,
  onExpire,
}: FlashSaleCountdownTimerProps) {
  const onExpireRef = useRef(onExpire);
  const [now, setNow] = useState(() => Date.now());
  const remainingSeconds = getRemainingSeconds(targetIso, now);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    let hasExpired = false;

    const intervalId = window.setInterval(() => {
      const currentNow = Date.now();

      setNow(currentNow);

      if (
        getRemainingSeconds(targetIso, currentNow) === 0 &&
        !hasExpired
      ) {
        hasExpired = true;
        onExpireRef.current();
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [targetIso]);

  return (
    <p
      className="text-muted-foreground shrink-0 text-sm tabular-nums"
      aria-live="polite"
    >
      {label} {formatCountdown(remainingSeconds)}
    </p>
  );
}
