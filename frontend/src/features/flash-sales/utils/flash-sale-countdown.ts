export function getRemainingSeconds(targetIso: string, now = Date.now()) {
  const remainingMs = new Date(targetIso).getTime() - now;

  return Math.max(0, Math.floor(remainingMs / 1000));
}

export function formatCountdown(seconds: number) {
  const totalSeconds = Math.max(0, seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
}
