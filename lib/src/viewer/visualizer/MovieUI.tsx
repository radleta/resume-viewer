import { useMovieClock } from './MovieClockHook';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useViewer, useViewerLayoutEffect } from '../ViewerHook';
import { IconUI } from '../IconUI';
import { ToolUI } from '../CommonUI';
import { LandscapeUI } from '../timeline/LandscapeUI';
import type { Dated } from '../ResumeModel';
import {
  landingMs,
  makeMovie,
  movieContext,
  movieTime,
  monthLabel,
  projectCue,
} from './MovieModel';
import { ProjectInspectUI } from '../timeline/ProjectInspectUI';

interface MovieProps {
  entries: Dated[];
  play: boolean;
  recent: boolean;
  selected?: Dated;
  close: (entry?: Dated, details?: boolean, origin?: DOMRect, rate?: number) => void;
}
const two = (n: number) => String(n).padStart(2, '0');

export default function MovieUI({ entries, selected, play, close, recent }: MovieProps) {
  const { resume } = useViewer();
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const wall = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(!!document.fullscreenEnabled);
  const movie = useMemo(() => makeMovie(entries, recent), [entries, recent]);
  const { frame, running, seek, toggle, rate, setRate } = useMovieClock(movie, play);
  const { outro, index, finished, entry, ms, date } = frame;
  const [inspect, setInspect] = useState<Dated[]>();
  const [pick, setPick] = useState(
    () =>
      (selected && movie.list.includes(selected) ? selected : undefined) ||
      movie.list.find((r) => r.open) ||
      movie.list[movie.list.length - 1],
  );
  const current = finished ? pick : entry;
  const cue = projectCue(movie, ms);
  const inspectProjects = (keys: string[]) => {
    const selection = keys.flatMap((key) => movie.byKey.get(key)?.entry || []);
    if (!selection.length) return;
    if (running) toggle();
    setInspect(selection);
  };
  const offset = finished ? movie.list.indexOf(pick) : frame.chapterIndex;
  const projects = movie.list.length - movie.jobs;
  const summary = [
    movie.jobs ? movie.jobs + (movie.jobs === 1 ? ' role' : ' roles') : '',
    projects ? projects + (projects === 1 ? ' project' : ' projects') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const span = [
    Math.floor(movie.start),
    movie.list.some((r) => r.open) ? 'Present' : Math.floor(movie.end),
  ];
  const range = span[0] === span[1] ? String(span[0]) : span.join(' – ');
  const opening = !finished && outro;
  const move = (i: number) => {
    const n = (i + movie.list.length) % movie.list.length;
    if (finished) setPick(movie.list[n]);
    else seek(movie.chapters[n].at, false, n);
  };
  const land = (item?: Dated, show = false) => {
    if (leaving.current) return;
    leaving.current = true;
    close(item, show, show ? undefined : scene.current?.getBoundingClientRect(), rate);
  };
  // The end of an opening lands on the inline chart. Only an explicit
  // request to explore full screen keeps the expanded explorer open.
  useViewerLayoutEffect(() => {
    if (play && (finished || (running && ms >= movie.total - landingMs))) land();
  });
  const explore = () => {
    if (play) land(running || opening ? undefined : entry);
    else {
      setPick(!outro ? entry : pick);
      seek(movie.total);
    }
  };
  const leave = (show = false) => land(!opening && (show || !running) ? current : undefined, show);
  const fullScreen = async () => {
    try {
      if (document.fullscreenElement === wall.current) await document.exitFullscreen();
      else await wall.current!.requestFullscreen();
    } catch {
      setCanExpand(false);
    }
  };
  useViewerLayoutEffect(() => {
    const surface = dialog.current!;
    const body = wall.current!;
    surface.showModal();
    body.focus({ preventScroll: true });
    const resize = () => setExpanded(document.fullscreenElement === body);
    document.addEventListener('fullscreenchange', resize);
    return () => {
      document.removeEventListener('fullscreenchange', resize);
      if (document.fullscreenElement === body) void document.exitFullscreen().catch(() => {});
      surface.close();
    };
  }, []);
  function shortcuts(e: KeyboardEvent) {
    if (inspect || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = e.target as Element;
    if (target.closest('input,select,textarea')) return;
    if (e.key === ' ' && !target.closest('button')) toggle();
    else if (e.key === 'ArrowLeft') move(offset - 1);
    else if (e.key === 'ArrowRight') move(offset + 1);
    else if (e.key === 'Home') seek(0);
    else if (e.key === 'End') explore();
    else return;
    e.preventDefault();
  }
  const action = finished ? 'Replay' : running ? 'Pause' : 'Play';
  const together = !opening && !finished && frame.size > 1;
  const caption = opening ? (recent ? 'Recent years' : 'The full timeline') : current.short;
  const group = together ? movie.list.slice(index, index + frame.size) : [];
  const representative = group
    .filter((e) => e.position && e.position.length <= 36)
    .sort((a, b) => b.stop - b.start - (a.stop - a.start))[0];
  const position = opening
    ? summary
    : together
      ? current.job
        ? frame.size +
          ' roles' +
          (representative ? ' including ' + representative.position : ' at this organization')
        : (current.project?.title || 'Project') + ' · ' + frame.size + ' projects in this group'
      : current.position || current.project?.title || (current.job ? 'Role' : 'Project');
  const groupEnd = together ? movie.list[index + frame.size - 1] : current;
  return (
    <dialog
      ref={dialog}
      className="cinema"
      aria-label="Career visualizer"
      onKeyDown={shortcuts}
      onCancel={(e) => {
        e.preventDefault();
        if (!inspect) leave();
      }}
    >
      <div
        ref={wall}
        tabIndex={-1}
        className={'cinema-wall' + (finished ? ' exploring' : '')}
        data-state={finished ? 'explore' : running ? 'playing' : 'paused'}
      >
        {inspect && (
          <ProjectInspectUI
            entries={inspect}
            close={() => setInspect(undefined)}
            choose={(item) => {
              setInspect(undefined);
              if (finished) setPick(item);
              else land(item, true);
            }}
            play={
              finished
                ? undefined
                : () => {
                    setInspect(undefined);
                    toggle();
                  }
            }
          />
        )}
        <header className="cinema-top">
          <div className="cinema-byline">
            <IconUI name="line" size={26} />
            <span>{resume.name}</span>
          </div>
          <div>
            {!finished && (
              <button className="skip-film" type="button" onClick={explore}>
                Explore now <IconUI name="next" size={16} />
              </button>
            )}
            {canExpand && (
              <ToolUI
                size={20}
                icon={expanded ? 'shrink' : 'expand'}
                label={expanded ? 'Exit browser full screen' : 'Enter browser full screen'}
                onClick={() => void fullScreen()}
              />
            )}
            <ToolUI icon="cross" label="Close visualizer" size={24} onClick={() => leave()} />
          </div>
        </header>
        <div className="cinema-center">
          <div
            className="caption"
            key={opening ? caption : current.key}
            style={{ opacity: finished || !running ? 1 : frame.titleOpacity }}
            data-entry={opening ? '' : current.key}
          >
            <p className="cinema-date">
              {opening ? (
                range
              ) : (
                <>
                  <span className={current.kind}>{current.job ? 'Role' : 'Project'}</span>
                  <span>
                    {together
                      ? Array.from(
                          new Set([
                            Math.floor(current.start),
                            Math.floor(groupEnd.job ? groupEnd.stop : groupEnd.start),
                          ]),
                        ).join(' – ')
                      : current.date}
                  </span>
                </>
              )}
            </p>
            <h2 className={caption.length > 23 ? 'long' : ''}>{caption}</h2>
            <p className="cinema-position">{position}</p>
          </div>
          <div className="cinema-scene" ref={scene}>
            <LandscapeUI
              variant="full"
              records={movie.list}
              span={movie.span}
              selected={finished ? pick : undefined}
              playback={finished ? undefined : { movie, frame }}
              onProjects={inspectProjects}
              onPick={(key) => {
                const item = movie.byKey.get(key)?.entry;
                if (!item) return;
                if (finished) setPick(item);
                else land(item);
              }}
            />
          </div>
          <div className="context-line">
            {finished ? (
              <>
                <span>
                  {movie.jobs && projects
                    ? 'Select an arc or a diamond to explore the work.'
                    : movie.jobs
                      ? 'Select an arc to explore a role.'
                      : 'Select a diamond to explore a project.'}
                </span>
                <button type="button" onClick={() => leave(true)}>
                  {current.job ? 'Role details' : 'Project details'} <IconUI name="next" />
                </button>
              </>
            ) : (
              <>
                <b>{monthLabel(date)}</b>
                <span>{movieContext(movie, frame)}</span>
                {cue && !opening && (
                  <button
                    className="project-cue"
                    type="button"
                    aria-haspopup="dialog"
                    disabled={cue.opacity < 0.12}
                    style={{ opacity: cue.opacity }}
                    onClick={() => inspectProjects(cue.items.map((p) => p.key))}
                  >
                    <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M7 1 13 7 7 13 1 7Z" stroke="currentColor" fill="none" />
                    </svg>
                    <span>
                      {cue.items.length <= 3
                        ? cue.items.map((p) => p.short).join(' · ')
                        : cue.items.length + ' projects'}
                    </span>
                  </button>
                )}
                {!opening && !running && !cue && (
                  <button type="button" onClick={() => leave(true)}>
                    {current.job ? 'Role details' : 'Project details'} <IconUI name="next" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <div className="director">
          <div className="scrub">
            <span>{movieTime(ms)}</span>
            <div>
              <div className="reel" aria-hidden="true">
                <div style={{ width: (100 * ms) / movie.total + '%' }} />
                {movie.chapters.map((c) => (
                  <i
                    key={c.entry.key}
                    className={c.entry.kind}
                    style={{ left: (100 * c.at) / movie.total + '%' }}
                  />
                ))}
              </div>
              <input
                type="range"
                min={0}
                step={1}
                max={movie.total}
                value={Math.round(ms)}
                aria-label="Movie position"
                aria-valuetext={movieTime(ms) + ' · ' + (finished ? 'End of playback' : caption)}
                onChange={(e) => seek(Number(e.currentTarget.value))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    const step = e.shiftKey ? 1000 : 250;
                    seek(
                      Math.max(
                        0,
                        Math.min(movie.total, ms + (e.key === 'ArrowLeft' ? -step : step)),
                      ),
                    );
                  }
                }}
              />
            </div>
            <span>{movieTime(movie.total)}</span>
          </div>
          <div className="cinema-controls">
            <div className="transport">
              <ToolUI
                icon="previous"
                label="Previous entry"
                size={20}
                onClick={() => move(offset - 1)}
              />
              <button
                className="toggle-movie"
                type="button"
                aria-label={action + ' timeline'}
                onClick={toggle}
              >
                <IconUI name={finished ? 'replay' : running ? 'pause' : 'play'} size={18} />
                {action}
              </button>
              <ToolUI
                icon="forward"
                label="Next entry"
                size={20}
                onClick={() => move(offset + 1)}
              />
            </div>
            <label className="chapters">
              <span aria-hidden="true">
                {finished ? 'Browse entries' : two(offset + 1) + ' / ' + two(movie.list.length)}
              </span>
              <IconUI name="down" size={15} />
              <select
                aria-label="Choose timeline entry"
                value={opening || (!finished && index !== offset) ? '' : offset}
                onChange={(e) => move(Number(e.currentTarget.value))}
              >
                <option value="" disabled>
                  Choose an entry
                </option>
                {movie.list.map((r, i) => (
                  <option key={r.key} value={i}>
                    {Math.floor(r.start)} · {r.short}
                    {r.position ? ' · ' + r.position : ''}
                  </option>
                ))}
              </select>
            </label>
            {!finished ? (
              <div className="playback">
                <ToolUI icon="replay" label="Restart timeline" onClick={() => seek(0, true)} />
                <label>
                  <span>Speed</span>
                  <select
                    aria-label="Playback speed"
                    value={rate}
                    onChange={(e) => setRate(Number(e.currentTarget.value))}
                  >
                    {[0.75, 1, 1.5, 2].map((n) => (
                      <option key={n} value={n}>
                        {n}×
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <button type="button" className="leave-film" onClick={() => leave()}>
                Back to resume views <IconUI name="next" size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
