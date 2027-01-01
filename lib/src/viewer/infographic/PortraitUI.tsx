import { memo, useId, type ReactNode } from 'react';
import { IconUI } from '../IconUI';
import { IntroUI } from '../reader/ReaderUI';
import { useViewer } from '../ViewerHook';
import { duration, type Analysis } from './AnalysisModel';
import type { Insights } from './InsightsModel';

// Interpolate in the SVG so every ray inherits this Viewer's palette.
const stops = ['deep', 'mark', 'accent', 'shade', 'comparison', 'light', 'line-art'];
function rayColor(fraction: number) {
  const at = fraction * (stops.length - 1);
  const i = Math.floor(at);
  return `color-mix(in srgb, var(--${stops[i]}), var(--${stops[i + 1]}) ${((at - i) * 100).toFixed(2)}%)`;
}

const RaysUI = memo(function RaysUI({ analysis }: { analysis: Analysis }) {
  const { entries, categories } = analysis;
  const id = useId().replace(/:/g, '');
  const top = entries.slice(0, 320);
  // Assign each skill one mark, even if it belongs to several categories.
  const groups = new Map<Analysis['entries'][number], number>();
  categories.forEach((group, i) =>
    group.members.forEach((s) => {
      if (!groups.has(s)) groups.set(s, i);
    }),
  );
  const group = (s: Analysis['entries'][number]) => groups.get(s) ?? categories.length;
  top.sort((a, b) => group(a) - group(b));
  const max = entries[0].months;
  const step = 360 / top.length;
  return (
    <svg className="skill-rays" aria-hidden="true" viewBox="-182 -182 364 364" fill="none">
      <defs>
        <radialGradient id={id}>
          <stop offset=".38" stopColor="var(--cutout)" />
          <stop offset=".52" stopColor="var(--tint)" />
          <stop offset=".79" stopColor="var(--wash)" />
          <stop offset="1" stopColor="var(--quiet)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="180" fill={`url(#${id})`} />
      {[82, 106, 132, 158].map((r) => (
        <circle
          key={r}
          r={r}
          stroke="var(--rule)"
          strokeWidth=".65"
          strokeDasharray={r === 82 ? '0' : '1 3'}
        />
      ))}
      {top.map((skill, i) => {
        const radius = 86 + (max ? (77 * skill.months) / max : 52);
        const ink = rayColor((i + 0.5) / top.length);
        const angle = i * step;
        return (
          <g
            key={skill.topic.key}
            transform={`rotate(${angle})`}
            stroke={ink}
            strokeLinecap="round"
          >
            <path d="M0 -73v-6" opacity=".65" />
            <path
              className="ray"
              pathLength="1"
              strokeWidth={Math.min(5, step * 0.99)}
              d={`M0 -86V-${radius}`}
              style={{ animationDelay: (i / top.length) * 1.15 + 's' }}
            />
            <circle cy={-radius - 4.5} r="1.25" stroke="none" fill={ink} />
          </g>
        );
      })}
      <circle r="66" stroke="var(--rule)" strokeWidth=".6" />
    </svg>
  );
});

export function PortraitUI({ analysis, info }: { analysis: Analysis; info: Insights }) {
  const { resume, link, update } = useViewer();
  const { profile, basics, name, title, location, work, projects, data } = resume;
  const { entries, stats, datedRoles, current, first, last } = analysis;
  const rays = entries.length >= 8;
  const facts: [ReactNode, string, string][] = [];
  if (datedRoles)
    facts.push([
      duration(stats.careerDuration),
      'Work experience',
      info.employers.length
        ? update({ section: 'organizations' })
        : link('reader', { section: 'experience' }),
    ]);
  if (work.length)
    facts.push([
      work.length,
      work.length === 1 ? 'Role' : 'Roles',
      link('reader', { section: 'experience' }),
    ]);
  if (info.totalEmployers)
    facts.push([
      info.totalEmployers,
      info.totalEmployers === 1 ? 'Organization' : 'Organizations',
      info.employers.length
        ? update({ section: 'organizations' })
        : link('reader', { section: 'experience' }),
    ]);
  if (entries.length && !rays)
    facts.push([
      entries.length,
      entries.length === 1 ? 'Skill' : 'Skills',
      update({ section: 'skills' }),
    ]);
  if (projects.length)
    facts.push([
      projects.length,
      projects.length === 1 ? 'Project' : 'Projects',
      update({ section: 'projects' }),
    ]);
  if (stats.totalCertifications)
    facts.push([
      stats.totalCertifications,
      stats.totalCertifications === 1 ? 'Certificate' : 'Certificates',
      link('reader', { section: 'certificates' }),
    ]);
  if (data.education?.length && facts.length < 4)
    facts.push([data.education.length, 'Education', link('reader', { section: 'education' })]);
  const summary = basics.summary?.trim();
  const long = !profile?.intro && summary && summary.length > 330;
  return (
    <section className="inf-portrait" data-chapter="profile" data-label="At a glance">
      <div className={'inf-portrait-layout' + (rays ? ' radial' : '')}>
        <header>
          <span className="kicker">
            Career at a glance{' '}
            {datedRoles > 0 && (
              <>
                {' '}
                &nbsp; / &nbsp; {first}
                {(current.length > 0 || first !== last) && (
                  <> – {current.length ? 'Present' : last}</>
                )}
              </>
            )}
          </span>
          <h1>{name}</h1>
          {title && <p className="inf-title">{title}</p>}
          {(profile?.intro || summary) && (
            <p className="inf-summary">
              {long ? (
                <>
                  {summary.slice(0, 315).replace(/\s+\S*$/, '')}…{' '}
                  <a href={link('reader')}>Read more</a>
                </>
              ) : (
                <IntroUI />
              )}
            </p>
          )}
          <div className="inf-links">
            {location && (
              <span>
                <IconUI name="pin" size={16} />
                {location}
              </span>
            )}
            <a href={link('reader')}>
              Read resume <IconUI name="next" size={16} />
            </a>
          </div>
        </header>
        {rays && (
          <a className="inf-portrait-figure" href={update({ section: 'skills' })}>
            <div className="dial">
              <RaysUI analysis={analysis} />
              <div>
                <strong>{entries.length}</strong>
                <span>Skills</span>
              </div>
            </div>
            <span className="rays-label">
              {entries.length > 320 ? '320 shown. ' : ''}
              {entries[0].months
                ? 'Longer rays show more time in use.'
                : 'Each ray represents a listed skill.'}
            </span>
          </a>
        )}
      </div>
      {facts.length > 0 && (
        <dl className="inf-totals">
          {facts.map(([value, label, href]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <a href={href} aria-label={String(value) + ' ' + label}>
                  {value}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
