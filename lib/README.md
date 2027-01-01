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

The Viewer uses the URL fragment, document title, print events and keyboard shortcuts for one active viewer per page. Its stylesheet is scoped under `.rv` and uses container queries. By default the document scrolls. Set `--resume-viewer-height: 600px` on the parent for an independently scrolling embed. The table of contents, header and chapter links follow the active scroll surface. The host may provide Inter and Newsreader. System font fallbacks are included.

| Link for a supplied resume | Destination |
| --- | --- |
| `#resume` | Introduction and experience |
| `#resume?section=experience` | Work history |
| `#infographic` | Career overview, skill combinations, employers, titles, projects and background |
| `#infographic?section=together&pair=2` | Second supported skill combination |
| `#infographic?section=growth&year=2021` | Skill history through 2021 when covered by the data |
| `#visualizer` | Full timeline playback or interactive exploration |
| `#visualizer?range=recent` | Last ten years in the data |
| `#visualizer?range=years` | Three calendar years ending with the latest year in the data, with a 16-second opening |
| `#skills` | Skills and supporting records, alphabetical by default |
| `#projects?sort=source` | Projects in source order |
| `#json?part=projects&entry=0` | First project as formatted JSON |

`#text` and `#reader` still open Resume. `#timeline`, `#connections` and `#source` still open Visualizer, Skills and JSON. The standalone app uses `#sample/` for the fictional sample and `#local/` for imports. Set `example.viewerUrl` to an absolute HTTP or HTTPS address to link to a dedicated Viewer. Old `#example/` links then open the same view and filters there. Leave it unset to load `example.url` in place. Use the built-in link action to get a public selection URL.

## Project dates and palettes

Use the JSON Resume `startDate` and `endDate` fields to describe when the person contributed. Supply the precision you know with `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. For ongoing work omit `endDate`. To mark a single date, give both fields the same value. This matters for older files that used a start alone for a launch.

| Dates supplied | Viewer behavior |
| --- | --- |
| Start with no end | Draw through today and continue forward. Future starts wait until their date. |
| Start and later end | Return to the axis on the supplied end, including an end of today. |
| Equal dates | Draw one diamond. |
| End only | Mark the completion date with a single diamond. |
| Neither | Keep the entry in Projects and in the list. |
| Invalid or reversed | Show “Check dates” and omit the line. |

A document can opt into `ink` or `graphite` via `custom.resumeViewer.palette`. The next choices are the host profile's `palette` and then Graphite. Other names are ignored. The palette covers navigation, all six views, diagrams, dialogs and print. The welcome page uses Graphite. Its poster can use `example.palette`, which also supplies the fallback palette for an in-place example. A linked Viewer chooses its own palette. Only the host can provide brand assets and editorial selections. Keep `meta.theme` available for JSON Resume themes.

Both palettes follow the device’s light or dark appearance, including dialogs, diagrams and live changes. Print uses light paper. No appearance field is needed in the resume. The library scopes these styles to `.rv`. For a host page that also supports both appearances, declare `<meta name="color-scheme" content="light dark">` in the initial HTML and style the area outside the Viewer. A custom signature SVG can use `prefers-color-scheme` to choose inks that suit each background.

```json
{
  "basics": { "name": "Alex" },
  "custom": { "resumeViewer": { "palette": "ink" } },
  "projects": [
    {
      "name": "Field guide",
      "startDate": "2024-08",
      "endDate": "2025-06",
      "custom": {
        "resumeViewer": {
          "milestones": [
            { "date": "2025-02-12", "label": "First edition" }
          ]
        }
      }
    },
    { "name": "Launch", "startDate": "2025-06-04", "endDate": "2025-06-04" }
  ]
}
```

Milestones add dated annotations to the project detail. They leave the contribution interval and employment statistics unchanged. The original JSON is preserved on export.

A host can move an item from `profile.selected` to `profile.projects` to retain a short name, link and story after removing it from the featured list. In the app's lightweight `Example.projects` poster, use a date string for a single mark, `[start]` for an ongoing project or `[start, end]` for a range.

## Source and display model

- [DocumentModel](src/viewer/DocumentModel.ts) bounds input and keeps the original UTF-8 text beside the raw object and validated display fields. Formatted sections are for inspection. The original download preserves formatting, unknown keys and any byte order mark.
- [CalendarModel](src/viewer/CalendarModel.ts) reads year, month and day without shifting through a local time zone. [ResumeModel](src/viewer/ResumeModel.ts) assigns deterministic view keys, keeps overlapping jobs separate and indexes exact skill names.
- [ProfileModel](src/viewer/ProfileModel.ts) defines the host-controlled options. Use `ViewerProfileSchema.parse` to validate external settings. Host artwork and editorial examples stay outside imported documents. Curated topics reference keys from public detail links. A profile can include `downloads`, an array of groups with a `label` and a `files` object mapping display names to HTTP or HTTPS URLs.
- [AnalysisModel](src/viewer/infographic/AnalysisModel.ts) uses the existing key statistics and skill analyzers. It merges overlapping periods before computing calendar months. A work keyword inherits the role dates unless the skill supplies narrower dates. Project matches and editorial topics add no time. Skill History shows separate intervals. Undated records remain accessible.
- [InsightsModel](src/viewer/infographic/InsightsModel.ts) links category pairs to distinct terms and matching jobs, counts skills across employers and compares recent appearances with prior periods. Sections without supporting evidence are omitted.
- [ReadingUI](src/viewer/ReadingUI.tsx) builds navigation from rendered sections. [RouteHook](src/viewer/RouteHook.ts) handles chapter jumps and restores positions, expanded sections and focus on Back.
- [MovieModel](src/viewer/visualizer/MovieModel.ts) maps elapsed time to one calendar, retaining a selectable chapter for each dated entry. The 8–30 second presentation favors recent years on long careers. Automatic play runs once per document per mounted Viewer on the full or three-year link and respects reduced motion. No visit flag or resume content is stored in browser storage.
- [TimelineModel](src/viewer/timeline/TimelineModel.ts) and [CurveModel](src/viewer/timeline/CurveModel.ts) share the date axis, paths and hit testing across the movie, interactive chart and small previews. D3 drives the clock. React owns selection, filters and keyboard access. Infographic, Visualizer, Skills and JSON load on demand.
- `ResumeSchema` and `ResumeAnalyzer` remain available for applications that want typed dates, internal IDs or statistics. The original file is kept separate from those transformations.

## Checks

Run `npm ci`, `npm run lint`, `npm test -- --run` and `npm run build` here. The [repository build](../build.sh) also installs the application and verifies the packed package from a separate consumer. A clean build emits ES modules, CommonJS, CSS, declarations and source maps in `dist/`.

See the [repository license](../LICENSE) before distribution.
