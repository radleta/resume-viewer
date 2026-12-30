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

Try [Infographic](http://127.0.0.1:4006/#infographic) with the personal host, or [the same data in the public app](http://127.0.0.1:4005/#example/infographic). Select an employer, play the years and compare Duration with History. Choose **Maya Ellis** for a short example with fewer dates. **Print / PDF** offers highlights or a detailed print. Hosts with file links also offer **Print / Downloads**.

## What the views mean

| View | What to look for |
| --- | --- |
| Resume | The introduction, work history, projects and background. Expand the roles or open a single entry. |
| Infographic | Calendar totals, an organization map, original highlights with figures, dated skill categories, a year slider and recent projects. Choose a category or a name to find supporting records. |
| Visualizer | A role spans its start and end dates. Height separates overlapping curves. Diamonds mark project starts. Arrows mark continuations beyond a focused range. Undated entries remain in the list. |
| Skills | Alphabetical or most matches first. A supplied skill leads to its dated experience and matching records, newest first. The host can also label a group of selected examples. |
| Projects | Open the work, any host-provided context, the original description and supporting links. |
| JSON | View the complete source or a formatted section. Copy original and Download JSON use the complete input, including unknown properties. |

Use Back, Forward and refresh for public links. Where the browser allows it, Alt+1 through Alt+6 select Infographic, Resume, JSON, Visualizer, Projects and Skills respectively.

A direct visit to **Visualizer** plays one chapter per dated role or project before settling into exploration. Use **Explore now** at any time. Reduced motion, filters and entry links open the interactive chart immediately. **Play timeline** remains available. The player supports pause, replay, speed, a chapter menu and a seek bar. Left and right step between entries. Escape closes the player. The entry list is a keyboard alternative to selecting curves and diamonds.

### Reading the Infographic

Work experience merges overlapping calendar months across dated jobs and excludes gaps. The organization view repeats this calculation per employer. A change of title is counted once per additional distinct title there. Highlights use the original wording in work records, one matching example per employer. Entries without dates remain readable in the other views.

Skills use explicit dates where available and otherwise inherit their job dates. A category merges the periods of its keywords. The same month can contribute to different categories. Share divides a category’s months by the sum of category months. Project tags add matches only. Host-curated topics do not affect the totals. A resume with no dated skills shows an employment chart when job dates are available.

### Opening a file

Choose or drop a UTF-8 `.json` file, paste JSON, or open a public HTTPS URL that accepts cross-origin reads. The document needs `basics.name`. The limit is 2 MiB. Local inputs stay in memory in this tab. Returning to the start page offers **Forget file**. Replacing the input or reloading also clears it. Private links use numbered references. They cannot carry a file to another device.

A URL import contacts the server you specify. The example fetches the public data when you open it. Uploaded avatars and remote images are ignored. A host can opt into its own artwork. Visiting an external link, copying data and saving a file are explicit actions.

## Engineering

- [Library](lib/README.md) contains the React component, display model, schema exports, analyzer, D3 geometry and scoped CSS. See the [schema reference](lib/src/schema/README.md) for the analyzer API.
- [Application](app/README.md) loads the component, supplies the public example, fonts and icons and emits a Vite manifest. The [personal host](https://github.com/radleta/resume) can use the same bundle.
- `bash build.sh` performs clean installs from the lockfiles, lint, unit tests, library build, an isolated [package check](scripts/check-package.mjs) and the application build. The package check uses the actual tarball to test import, require, TypeScript declarations, server rendering and CSS resolution.
- Run the [browser suite](app/test/browser.mjs) against a built app. It starts a temporary local server and uses a fictional document. Set `BROWSER_PATH` to an installed Chrome or Chromium executable, or install the test browser with `app/node_modules/.bin/playwright-core install chromium --only-shell`.

```sh
npm --prefix app run test:browser
```

The [push workflow](.github/workflows/build.yml) checks the build and runs the Chromium suite. The [Pages workflow](.github/workflows/deploy.yml) is a separate manual deployment of `app/dist`. A host that reads the moving manifest will pick up a new release on reload. Check both host and demo, including direct links, before deploying. Building the sites requires no npm publication.

[Original project brief](SPEC.md) · [License](LICENSE) · [Contact Richard](mailto:radleta@gmail.com)
