import type { Frame, Movie } from './MovieModel';
import { projection, type Chart, type EventPoint } from '../timeline/TimelineModel';
import { clamp, diamond, smooth, type Track } from '../timeline/CurveModel';

export type Playback = { movie: Movie; frame: Frame };
type TrackItem = Track<EventPoint>;

export function MovieTrackUI({
  chart,
  tracks,
  playback,
  light,
}: {
  chart: Chart;
  tracks: TrackItem[];
  playback: Playback;
  light: string;
}) {
  const { movie, frame } = playback;
  const { ms } = frame;
  const { head, screen, cursor, tip, date } = projection(chart, frame);
  const { y } = chart;
  let top = y,
    bottom = y;
  const marks = tracks.map(({ item, point, edge }) => {
    const chapter = movie.byKey.get(item.key)!;
    if (ms < chapter.at) return null;
    if (point) {
      const u = clamp((ms - chapter.at) / 1250);
      return u < 1 ? (
        <circle
          key={item.key}
          className="echo"
          cx={screen(edge.a)}
          cy={y}
          r={6 + 16 * smooth(u)}
          fill="none"
          stroke="var(--project-ink)"
          opacity={0.8 * Math.sin(u * Math.PI)}
        />
      ) : null;
    }
    const done = date >= item.stop;
    const fade = item.job || item.open ? 0 : smooth((ms - chapter.off) / 340);
    if (done && (item.open ? tip === 1 : item.job || fade === 1)) return null;
    const py = edge.height(head);
    top = Math.min(top, py);
    bottom = Math.max(bottom, py);
    return (
      <g
        className="tracer"
        key={item.key}
        data-key={item.key}
        transform={`translate(${done ? screen(edge.b) : cursor} ${py}) scale(${1 - fade * 0.4})`}
        opacity={(1 - tip) * (1 - fade) * (item.job ? 1 : smooth((ms - chapter.at) / 150))}
      >
        <circle r={item.job ? 13 : 16} fill={`url(#${light})`} />
        {item.job ? <circle r="3.1" fill="white" /> : <path d={diamond(0, 0, 4.4)} fill="white" />}
      </g>
    );
  });
  return (
    <g pointerEvents="none">
      <path
        d={`M${Math.max(0, screen(0))} ${y}H${cursor}M${cursor} ${top}V${bottom}`}
        stroke="var(--foam)"
        strokeWidth="1.2"
        opacity={0.64 * (1 - tip)}
      />
      <circle cx={cursor} cy={y} r={3.3} fill="white" opacity={1 - tip} />
      {marks}
    </g>
  );
}
