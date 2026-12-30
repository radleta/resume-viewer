import { normalize, type Entry } from '../ResumeModel';

// Use only explicitly written amounts. Keep the whole highlight alongside
// each one, including qualifiers like "up to", "from" and "more than".
const amount =
  /(?:^|[^\p{L}\p{N}.,])((?:[$£€]\d[\d,]*(?:\.\d+)?[KMBT]?|\d[\d,]*(?:\.\d+)?(?:[KMBT]?\+|%|×|x\b))(?:\s+(?:to|–|→)\s+[$£€]?\d[\d,]*(?:\.\d+)?[KMBT]?[+%×x]?)?)(?![\p{L}\p{N}])/u;

export function workHighlights(work: Entry[]) {
  const employers = new Set<string>();
  const seen = new Set<string>();
  const recent = [...work].sort(
    (a, b) =>
      Number(b.open) - Number(a.open) ||
      (b.stop ?? 0) - (a.stop ?? 0) ||
      (b.start ?? 0) - (a.start ?? 0) ||
      a.idx - b.idx,
  );
  const highlights = [];
  for (const entry of recent) {
    if (employers.has(normalize(entry.name))) continue;
    for (const line of entry.item.highlights || []) {
      const figure = line.match(amount)?.[1];
      if (!figure || seen.has(normalize(line))) continue;
      highlights.push({ entry, line, figure });
      seen.add(normalize(line));
      employers.add(normalize(entry.name));
      break;
    }
  }
  return highlights;
}
