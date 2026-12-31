# Resume Viewer

Read a JSON Resume, explore a career with an animated Infographic, follow the timeline in Visualizer and trace a skill to its source. [The public app](https://resume-viewer.richardadleta.com/) opens with an example or a file chooser. [The personal site](https://resume.richardadleta.com/) supplies a resume URL, artwork and optional editorial context.

Both entry points use the same application and analysis. The personal host supplies a URL and optional display settings. This branch is a local implementation. The two hosted sites can be on different releases.

## Try it locally

Use Node.js 24 and npm with a Bash shell. Run from the repository root.

```sh
bash build.sh
node scripts/preview.mjs ../resume
```

Open the [public app](http://127.0.0.1:4005/) or [personal resume](http://127.0.0.1:4006/#resume). The preview serves the two sites from different loopback origins so it exercises real manifest requests, fonts and dynamic imports. The personal checkout is optional. Use `node scripts/preview.mjs --standalone` for the app alone. `VIEWER_PORT` and `RESUME_PORT` override the ports.

Open the [public Viewer](http://127.0.0.1:4005/). Richard’s Ink example opens his [personal Visualizer](http://127.0.0.1:4006/#visualizer). Older links such as [#example/infographic](http://127.0.0.1:4005/#example/infographic) keep the requested view and selection on that host. Try a skill combination, open one of its roles, then play the years and compare Duration with History. Choose [Maya Ellis](http://127.0.0.1:4005/#sample/resume) to try the public Graphite palette with a short fictional resume. **Print / PDF** offers highlights or a detailed print. Hosts with file links also offer **Print / Downloads**.

## What the views mean

| View | What to look for |
| --- | --- |
| Resume | The introduction, work history, projects and background. Jump to a section or organization, expand the roles or open a single entry. |
| Infographic | A scrolling profile of work, skill combinations, reuse across organizations, recent activity, titles, projects, skill history, education and references. Available sections depend on the document. |
| Visualizer | Jobs rise above the axis. Project curves start at diamonds below them. Only finished work returns to the axis. Forward arrows mark ongoing work. A left arrow means a span began before this view. Undated entries remain in the list. |
| Skills | Alphabetical or most matches first. A supplied skill leads to its dated experience and matching records, newest first. The host can also label a group of selected examples. |
| Projects | Open the work, any host-provided context, the original description and supporting links. |
| JSON | View the complete source or a formatted section. Copy original and Download JSON use the complete input, including unknown properties. |

Use Back, Forward and refresh for public links. Where the browser allows it, Alt+1 through Alt+6 select Infographic, Resume, JSON, Visualizer, Projects and Skills respectively.

Resume and Infographic have a table of contents when three or more sections are available. It follows the page while you read. On a phone, open **On this page** to jump. Scrolling leaves browser history alone. An explicit jump such as `#infographic?section=growth` can be bookmarked. JSON has a section picker of its own.

The first unfiltered visit to **Visualizer** for each resume opens an 8–30 second presentation at normal speed. Longer careers move quickly through early dates and slow down near the present. Overlapping entries appear on their actual dates. The captions may group related entries so the text stays readable. Every dated entry can be selected in the chapter menu or with the left and right arrows.

Pause, change speed, drag the playhead or use **Explore now**. Ending the presentation or pressing Escape returns to the interactive chart with the full list below it. Return visits offer **Replay timeline**. Reloading the page starts a fresh visit. Reduced motion, filters and entry links go straight to the chart. **Explore full screen** keeps exploration open until you close it.

**Recent years** plays the last three calendar years in 16 seconds. A project name below the drawing opens a closer look and pauses the movie. **Resume playback** continues from the same date. With the playhead focused, the arrow keys scrub in quarter-second steps. Hold Shift for one-second steps. After playback, a numbered diamond opens all projects that start close together. Select a project for its exact dates.

See [project dates and palettes](lib/README.md#project-dates-and-palettes) for one-day records, optional milestones and the Ink and Graphite colors.

### Reading the Infographic

Work experience merges overlapping calendar months across dated jobs and excludes gaps. The organization view repeats this calculation per employer. Two distinct titles at one employer can overlap. Selecting an employer reveals the records and, when supplied, a supporting highlight. Undated entries remain readable in the lists.

The opening graphic gives each skill one ray, up to 320. Longer rays represent more recorded time. A combination needs two distinct terms in one role, one per category. Each role counts once toward a pairing. Choose **See the roles** to inspect the terms. Across employers counts distinct named organizations per skill. The three-year comparison ends at the most recent dated skill. A first appearance tells you when that skill first appeared in this document.

Skills use explicit dates where available and otherwise inherit their job dates. A category merges the periods of its keywords. The same month can contribute to different categories. Share divides a category’s months by the sum of category months. Project tags add matches only. Host-curated topics do not affect the totals. A resume with no dated skills shows an employment chart when job dates are available.

### Opening a file

Choose or drop a UTF-8 `.json` file, paste JSON, or open a public HTTPS URL that accepts cross-origin reads. The document needs `basics.name`. The limit is 2 MiB. Local inputs stay in memory in this tab. Returning to the start page offers **Forget file**. Replacing the input or reloading also clears it. Private links use numbered references. They cannot carry a file to another device.

A URL import contacts the server you specify. Richard’s example links to his resume site. If a visitor has a file open, the link opens in a new tab to preserve the file. Maya’s sample works entirely in the current tab. Uploaded avatars and remote images are ignored. A host can opt into its own artwork. Visiting an external link, copying data and saving a file are explicit actions.

## Engineering

- [Library](lib/README.md) contains the React component, display model, schema exports, analyzer, timeline geometry and scoped CSS. See the [schema reference](lib/src/schema/README.md) for the analyzer API.
- [Application](app/README.md) loads the component, supplies the public example, fonts and icons and emits a Vite manifest. The [personal host](https://github.com/radleta/resume) can use the same bundle.
- `bash build.sh` performs clean installs from the lockfiles, lint, unit tests, library build, an isolated [package check](scripts/check-package.mjs) and the application build. The package check uses the actual tarball to test import, require, TypeScript declarations, server rendering and CSS resolution.
- Run the [browser suite](app/test/browser.mjs) against a built app. It starts a temporary local server and uses a fictional document. Set `BROWSER_PATH` to an installed Chrome or Chromium executable, or install the test browser with `app/node_modules/.bin/playwright-core install chromium --only-shell`.

```sh
npm --prefix app run test:browser
```

The [push workflow](.github/workflows/build.yml) checks the build and runs the Chromium suite. The [Pages workflow](.github/workflows/deploy.yml) is a separate manual deployment of `app/dist`. A host that reads the moving manifest will pick up a new release on reload. Check both host and demo, including direct links, before deploying. Building the sites requires no npm publication.

[Original project brief](SPEC.md) · [License](LICENSE) · [Contact Richard](mailto:radleta@gmail.com)
