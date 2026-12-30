# Resume Viewer library

The library exports a React component, a presentation schema and the existing [JSON Resume schemas](src/schema/README.md), analyzers and fluent collections. The [application](../app) is a working consumer.

```tsx
import { ResumeViewer, type ViewerProfile } from 'resume-viewer';
import 'resume-viewer/style.css';

const profile: ViewerProfile = {
  displayName: 'Maya Ellis',
  prioritySkills: ['Exhibit design'],
};

export function ResumePage() {
  return <ResumeViewer jsonResumeUrl="/data/resume.json" profile={profile} />;
}
```

Omit `profile` for a neutral Resume view. Omit `jsonResumeUrl` to offer file, paste and HTTPS inputs. Optional `example` and `publisher` props configure the welcome page. `onReady` and `onError` let a host manage a fallback.

## Integration

The Viewer uses the URL fragment, document title, print events and keyboard shortcuts for one active viewer per page. Its stylesheet is scoped under `.rv` and uses container queries. Set `--resume-viewer-height` on the parent to override the default viewport height. The host may provide Inter and Newsreader. System font fallbacks are included.

| Link for a supplied resume | Destination |
| --- | --- |
| `#resume` | Introduction and experience |
| `#infographic` | Career map, original highlights, experience totals and skill history |
| `#visualizer` | Full timeline playback or interactive exploration |
| `#visualizer?range=recent` | Last ten years in the data |
| `#skills` | Skills and supporting records, alphabetical by default |
| `#projects?sort=source` | Projects in source order |
| `#json?part=projects&entry=0` | First project as formatted JSON |

`#text` and `#reader` still open Resume. `#timeline`, `#connections` and `#source` still open Visualizer, Skills and JSON. The standalone app prefixes its examples and imports with `#example/`, `#sample/` or `#local/`. Use the built-in link action to get a public selection URL.

## Source and display model

- [DocumentModel](src/viewer/DocumentModel.ts) bounds input and keeps the original UTF-8 text beside the raw object and validated display fields. Formatted sections are for inspection. The original download preserves formatting, unknown keys and any byte order mark.
- [CalendarModel](src/viewer/CalendarModel.ts) reads year, month and day without shifting through a local time zone. [ResumeModel](src/viewer/ResumeModel.ts) assigns deterministic view keys, keeps overlapping jobs separate and indexes exact skill names.
- [ProfileModel](src/viewer/ProfileModel.ts) defines the host-controlled options. Use `ViewerProfileSchema.parse` to validate external settings. Host artwork and editorial examples stay outside imported documents. Curated topics reference keys from public detail links. A profile can include `downloads`, an array of groups with a `label` and a `files` object mapping display names to HTTP or HTTPS URLs.
- [AnalysisModel](src/viewer/infographic/AnalysisModel.ts) uses the existing key statistics and skill analyzers. It merges overlapping periods before computing calendar months. A work keyword inherits the role dates unless the skill supplies narrower dates. Project matches and editorial topics add no time. Skill History shows separate intervals. Undated records remain accessible.
- [MovieModel](src/viewer/visualizer/MovieModel.ts) schedules a chapter for every dated entry. The full-screen player follows a single calendar and ends in the same interactive chart used in the page. With reduced motion it waits for a deliberate play request.
- [TimelineModel](src/viewer/timeline/TimelineModel.ts) places roles and project starts using D3 scales. React owns selection, filters and keyboard access. Infographic, Visualizer, Skills and JSON load on demand.
- `ResumeSchema` and `ResumeAnalyzer` remain available for applications that want typed dates, internal IDs or statistics. The original file is kept separate from those transformations.

## Checks

Run `npm ci`, `npm run lint`, `npm test -- --run` and `npm run build` here. The [repository build](../build.sh) also installs the application and verifies the packed package from a separate consumer. A clean build emits ES modules, CommonJS, CSS, declarations and source maps in `dist/`.

See the [repository license](../LICENSE) before distribution.
