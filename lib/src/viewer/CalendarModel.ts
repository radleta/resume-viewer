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

export function dates(
  item: { startDate?: string | null; endDate?: string | null },
  job: boolean,
  now = today(),
) {
  const from = calendar(item.startDate),
    to = calendar(item.endDate);
  const invalidEnd = !!item.endDate?.trim() && !to;
  const reversed = !!(from && to && from.at > to.at);
  const open = !!(job && from && !to && !invalidEnd && from.at <= now);
  const start = from && !invalidEnd && !reversed ? from.at : null;
  const stop = start === null ? null : (to?.at ?? (open ? now : start));
  let date = 'Date not listed';
  if (reversed || invalidEnd || (!from && item.startDate?.trim())) date = 'Check dates';
  else if (!from && to) date = 'Until ' + to.label;
  else if (from) {
    date = from.label;
    if (open) date += ' – Present';
    else if (to && to.label !== from.label) date += ' – ' + to.label;
    else if (!to && job) date = 'From ' + date;
  }
  return { date, start, stop, open, day: from?.day };
}
