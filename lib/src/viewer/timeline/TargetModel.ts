type Point = [number, number];
export type Target = { key: string; path: Point[] };

// Measure in CSS pixels. The plot is intentionally stretched horizontally
// and vertically by different amounts at each responsive size.
export function hitTest(
  targets: Target[],
  x: number,
  y: number,
  sx: number,
  sy: number,
  previous?: string,
  touch = false,
) {
  const radius = touch ? 23 : 14;
  const hits: { key: string; distance: number }[] = [];
  for (const target of targets) {
    const { path, key } = target;
    const margin = radius + (key === previous ? 4 : 0);
    if (x < path[0][0] * sx - margin || x > path[path.length - 1][0] * sx + margin) continue;
    let ax = path[0][0] * sx - x,
      ay = path[0][1] * sy - y;
    let best = ax * ax + ay * ay;
    for (let i = 1; i < path.length; i++) {
      const bx = path[i][0] * sx - x,
        by = path[i][1] * sy - y;
      const dx = bx - ax,
        dy = by - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      const distance = (ax + t * dx) ** 2 + (ay + t * dy) ** 2;
      best = Math.min(best, distance);
      ax = bx;
      ay = by;
    }
    // At phone scale a short role can crest on top of the previous curve.
    // Give that crest its own target even when touch coordinates are rounded.
    const [mx, my] = path[Math.floor(path.length / 2)];
    const center = Math.hypot(mx * sx - x, my * sy - y);
    if (best <= margin ** 2)
      hits.push({ key, distance: touch && center <= 2.5 ? center - 3 : Math.sqrt(best) });
  }
  hits.sort((a, b) => a.distance - b.distance);
  // Pointer tremor at a crossing shouldn't rapidly alternate the highlight.
  // A clear approach to the other curve still changes it.
  const prior = hits.findIndex((h) => h.key === previous);
  if (prior > 0 && hits[prior].distance - hits[0].distance < 3.5)
    hits.unshift(hits.splice(prior, 1)[0]);
  return hits.filter((h) => h.distance <= hits[0].distance + (touch ? 9 : 4)).map((h) => h.key);
}
