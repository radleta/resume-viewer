export const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// A resume date is a calendar value. Never shift its month to the reader's
// local time zone. Retain year-only labels when that's the input precision.
export function calendar(value?: string | null) {
  const match =
    /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?)?)?$/.exec(
      value?.trim() || '',
    );
  if (!match) return null;
  const year = Number(match[1]),
    month = Number(match[2] || 1),
    day = Number(match[3] || 1);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > days) return null;
  return {
    year,
    day: match[3] ? months[month - 1] + ' ' + day : undefined,
    label: match[2] ? months[month - 1] + ' ' + year : String(year),
    at: year + (month - 1 + (day - 1) / days) / 12,
  };
}
export function today() {
  return calendar(new Date().toISOString().slice(0, 10))!.at;
}

type Period = { startDate?: string | null; endDate?: string | null };

export function dateLabel(value: NonNullable<ReturnType<typeof calendar>>, precise = true) {
  return precise && value.day ? value.day + ', ' + value.year : value.label;
}

// Only a supplied end closes a dated contribution. A missing start is
// different from a same-day contribution and never creates a job interval.
export function dates(
  item: Period,
  job: boolean | 'background',
  now = today(),
): { start: number | null; stop: number | null; open: boolean; day?: string; date: string } {
  const from = calendar(item.startDate),
    to = calendar(item.endDate);
  const project = job === false;
  const label = (value: NonNullable<typeof from>) => dateLabel(value, project);
  const empty = { start: null, stop: null, open: false, day: undefined };
  const samePeriod = !!(from && to && item.startDate?.startsWith(item.endDate! + '-'));
  if (
    (!from && (project ? item.startDate !== undefined : item.startDate?.trim())) ||
    (!to && (project ? item.endDate !== undefined : item.endDate?.trim())) ||
    (from && to && from.at > to.at && !samePeriod)
  )
    return { ...empty, date: 'Check dates' };
  if (!from) {
    if (project && to)
      return {
        start: to.at,
        stop: to.at,
        day: to.day,
        open: false,
        date: 'Completed ' + label(to),
      };
    return { ...empty, date: to ? 'Until ' + label(to) : 'Date not listed' };
  }
  if (!to && project && from.at > now) return { ...empty, date: 'From ' + label(from) };
  const open = job !== 'background' && !to && from.at <= now;
  const stop = to ? Math.max(from.at, to.at) : open ? now : from.at;
  let date = label(from);
  if (open) date += ' – Present';
  else if (to && label(to) !== date && (project || !samePeriod)) date += ' – ' + label(to);
  else if (!to && job === true) date = 'From ' + date;
  return { date, start: from.at, stop, open, day: from.day };
}
