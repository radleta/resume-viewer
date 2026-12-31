import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ResumeViewer, ViewerProfileSchema, type ViewerProfile } from 'resume-viewer';
import 'resume-viewer/style.css';
import './index.css';
import { example } from './example';

const mount = document.getElementById('resume-viewer');
if (!mount) throw Error('Missing Resume Viewer mount.');
const publisher = {
  name: 'Richard C. Adleta',
  website: 'https://www.richardadleta.com/',
  repository: 'https://github.com/radleta/resume-viewer',
};

async function getProfile(path: string): Promise<ViewerProfile | undefined> {
  const url = new URL(path, document.baseURI);
  if (url.origin !== location.origin) throw Error('Host profile must be local.');
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, { credentials: 'omit', signal: controller.signal });
    if (!response.ok) throw Error('Profile unavailable');
    return ViewerProfileSchema.parse(await response.json());
  } finally {
    clearTimeout(timeout);
  }
}

async function start(element: HTMLElement) {
  const { jsonResumeUrl, viewerProfile, exampleUrl, exampleViewer } = element.dataset;
  let profile: ViewerProfile | undefined;
  if (jsonResumeUrl && viewerProfile) {
    try {
      profile = await getProfile(viewerProfile);
    } catch {
      // The source resume is useful even if its optional artwork is unavailable.
      element.dataset.profileState = 'unavailable';
    }
  }
  const ready = () => {
    if (element.dataset.state === 'ready') return;
    element.dataset.state = 'ready';
    element.dispatchEvent(new Event('viewer:ready'));
  };
  const error = () => {
    element.dataset.state = 'error';
    element.dispatchEvent(new Event('viewer:error'));
  };
  createRoot(element).render(
    <StrictMode>
      <ResumeViewer
        jsonResumeUrl={jsonResumeUrl}
        profile={profile}
        example={{ ...example, url: exampleUrl || example.url, viewerUrl: exampleViewer }}
        publisher={publisher}
        onReady={ready}
        onError={error}
      />
    </StrictMode>,
  );
}
void start(mount);
