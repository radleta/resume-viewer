import { useId, useRef, useState, type ReactNode } from 'react';
import { safeUrl } from './DocumentModel';
import { IconUI, type IconName } from './IconUI';
import { useViewer, useViewerLayoutEffect } from './ViewerHook';
import { views, type View } from './RouteModel';

export function ExternalUI({
  href,
  children,
  className = 'external',
}: {
  href?: string | null;
  children: ReactNode;
  className?: string;
}) {
  const url = safeUrl(href);
  return url ? (
    <a href={url} rel="noopener noreferrer" target="_blank" className={className}>
      {children}
    </a>
  ) : null;
}
export function ToolUI({
  icon,
  label,
  onClick,
  size = 18,
  disabled,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  size?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="icon-only"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <IconUI name={icon} size={size} />
    </button>
  );
}
export function ModalUI({
  onClose,
  title,
  children,
  compact = false,
  toolbar,
}: {
  onClose: () => void;
  title: string;
  children: ReactNode;
  compact?: boolean;
  toolbar?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useViewerLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const title = dialog.querySelector('h2');
    const copy = dialog.querySelector<HTMLTextAreaElement>('textarea[readonly]');
    if (copy) {
      copy.focus();
      copy.select();
    } else if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="rv-layer"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={compact ? 'modal compact-dialog' : 'modal'}>
        <div className="drawer-tools">
          {toolbar || <h2 id={id}>{title}</h2>}
          <div>
            {toolbar && <ShareUI />}
            <ToolUI onClick={onClose} icon="cross" label="Close" size={22} />
          </div>
        </div>
        <div className="drawer-content">
          {toolbar && <h2 id={id}>{title}</h2>}
          {children}
        </div>
      </div>
    </dialog>
  );
}
export function ProductUI() {
  return (
    <span className="product-logo">
      <svg aria-hidden="true" width="32" height="32" viewBox="0 0 48 48" fill="none">
        <path fill="var(--accent)" d="M3 10.8c8.9-.9 15.3 1.2 20 5.5v26C17.4 37.7 9.7 36 3 37.6z" />
        <path
          fill="var(--mark)"
          d="M25 16.3C30.6 11.8 37.5 10 45 10.8v26.8c-7.1-1.3-13.8.3-20 4.7z"
        />
        <path
          fill="var(--light)"
          stroke="var(--cutout)"
          strokeWidth="1.6"
          d="M24.3 15.7C26.2 9.5 32.1 4 38.9 2.2V28c-6.8 1.7-12.3 6-14.6 13.7z"
        />
        <path
          stroke="var(--cutout)"
          strokeLinecap="round"
          strokeWidth="2"
          d="M9 19.3q5.8.1 9.3 2.7M9 25.5q5.8.1 9.3 2.7"
        />
      </svg>
      Resume Viewer
    </span>
  );
}
export function IdentityUI() {
  const {
    resume: { name, title, profile },
  } = useViewer();
  const [failed, setFailed] = useState(false);
  const parts = name.split(/\s+/);
  const initials =
    (Array.from(parts[0])[0] || '') +
    (parts.length > 1 ? Array.from(parts[parts.length - 1])[0] : '');
  return (
    <div className="mini-person">
      {profile?.portrait && !failed ? (
        <img
          className="portrait"
          referrerPolicy="no-referrer"
          src={profile.portrait}
          onError={() => setFailed(true)}
          width="72"
          height="72"
          alt=""
        />
      ) : (
        <span className="initials" aria-hidden="true">
          {initials}
        </span>
      )}
      <div>
        <b>{name}</b>
        {title && <span>{title}</span>}
      </div>
    </div>
  );
}
export function EmptyUI({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <section className="empty">
      <h2>{title}</h2>
      <p>{note}</p>
      {children}
    </section>
  );
}
export function BulletsUI({ items }: { items?: string[] | null }) {
  return items?.length ? (
    <ul className="bullets">
      {items.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  ) : null;
}
export function SkipUI({ selector, children }: { selector: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className="skip-link"
      onClick={(e) => {
        const destination = e.currentTarget
          .closest('.rv-page')
          ?.querySelector<HTMLElement>(selector);
        if (destination) {
          destination.tabIndex = -1;
          destination.focus({ preventScroll: true });
          destination.scrollIntoView({ block: 'start' });
        }
      }}
    >
      {children}
    </button>
  );
}
function ShareUI() {
  const { resume, share } = useViewer();
  return (
    <ToolUI
      icon="share"
      label={resume.local ? 'About sharing local files' : 'Copy link to this view'}
      onClick={share}
    />
  );
}
export function HeaderUI() {
  const { resume, route, link, print } = useViewer();
  const home = resume.profile?.url;
  const logo = resume.profile?.signature;
  const [failed, setFailed] = useState<string>();
  const brand =
    logo && failed !== logo ? (
      <img
        className="rca"
        alt={resume.name + ' website'}
        width="88"
        height="36"
        src={logo}
        onError={() => setFailed(logo)}
      />
    ) : home ? (
      <span className="product-logo">{resume.name}</span>
    ) : (
      <ProductUI />
    );
  return (
    <header className="header">
      <SkipUI selector="main">Skip to content</SkipUI>
      <div className="wrap bar">
        {safeUrl(home) ? (
          <ExternalUI className="brand" href={home}>
            {brand}
          </ExternalUI>
        ) : (
          <a className="brand" href={route.mode === 'host' ? link('reader') : '#open'}>
            {brand}
          </a>
        )}
        <nav aria-label="Resume views">
          {(Object.keys(views) as View[]).map((view) => (
            <a
              key={view}
              href={link(view)}
              className={route.view === view ? 'here' : ''}
              aria-current={route.view === view ? 'page' : undefined}
            >
              {views[view]}
            </a>
          ))}
        </nav>
        <div className="actions">
          <ShareUI />
          <button type="button" className="primary small" onClick={print}>
            <IconUI name="print" />{' '}
            {resume.profile?.downloads?.length ? 'Print / Downloads' : 'Print / PDF'}
          </button>
        </div>
      </div>
    </header>
  );
}
export function FooterUI() {
  const {
    resume: { profile },
    route,
    publisher,
  } = useViewer();
  return (
    <footer className="wrap foot">
      <span>
        {profile?.url ? (
          <ExternalUI href={profile.url}>
            Personal site <IconUI name="go" size={14} />
          </ExternalUI>
        ) : (
          route.mode !== 'host' && (
            <a href="#open">
              <IconUI name="open" size={16} /> Open another resume
            </a>
          )
        )}
      </span>
      <span>
        {profile?.tool ? (
          <ExternalUI href={profile.tool}>
            About Resume Viewer <IconUI name="next" size={15} />
          </ExternalUI>
        ) : (
          <ExternalUI href={publisher?.repository}>
            View project <IconUI name="go" size={14} />
          </ExternalUI>
        )}
      </span>
    </footer>
  );
}
