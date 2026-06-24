const pad = (value: number) => String(value).padStart(2, '0');

export const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => {
  return `${pad(hour)}:00`;
});

export type DateAndHour = {
  date: string
  time: string
};

export function toDateAndHour(isoString: string): DateAndHour {
  const date = new Date(isoString);

  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:00`,
  };
}

export function fromDateAndHour(date: string, time: string) {
  return new Date(`${date}T${time}:00`).toISOString();
}

export function validateFlashSaleDates(startsAt: string, endsAt: string) {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();

  if (end <= start) {
    return 'End must be after start.';
  }

  return null;
}

function formatDateRange(startsAt: string, endsAt: string) {
  const formatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return `${formatter.format(new Date(startsAt))} – ${formatter.format(new Date(endsAt))}`;
}

export { formatDateRange };
