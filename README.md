# Resume Viewer

Read a JSON Resume, select an entry on a career timeline, follow a skill to the work where it appears and print a copy. [The public app](https://resume-viewer.richardadleta.com/) opens with an example or a file chooser. [The personal site](https://resume.richardadleta.com/) supplies a resume URL, artwork and optional editorial context.

This branch contains the Reader redesign. The two hosted sites can be on different releases.

## Try it locally

Use Node.js 24 and npm with a Bash shell. Run from the repository root.

```sh
bash build.sh
node scripts/preview.mjs ../resume
```

Open the [public app](http://127.0.0.1:4005/) or [personal Reader](http://127.0.0.1:4006/). The preview serves the two sites from different loopback origins so it exercises real manifest requests, fonts and dynamic imports. The personal checkout is optional. Use `node scripts/preview.mjs --standalone` for the app alone. `VIEWER_PORT` and `RESUME_PORT` override the ports.

For a quick walkthrough, choose **Maya Ellis**. Open the timeline, select a project, inspect its source record, then use Back. Open a skill in Connections and follow the matching entries to the timeline. Choose **Print / PDF** for highlights or a detailed history.

## What the views mean

| View | What to look for |
| --- | --- |
| Reader | The introduction, work history, projects and background. Expand the roles or open a single entry. |
| Timeline | A role spans its start and end dates. Height separates overlapping curves. Diamonds mark project starts. Arrows mark continuations beyond a focused range. Undated entries remain in the list. |
| Connections | A supplied skill or keyword leads to its matching records. A host can also label a set of selected examples. Counts refer to entries. No duration, rating or proficiency is inferred. |
| Projects | Open the work, any host-provided context, the original description and supporting links. |
| JSON | View the complete source or a formatted section. Copy original and Download JSON use the complete input, including unknown properties. |

All views have visible navigation. Back, Forward and refresh work for public links. Left and right step through dated entries on the timeline. Escape closes a panel. Where the browser allows it, Alt+1 through Alt+5 select Connections, Reader, JSON, Timeline and Projects respectively. The entry list provides a keyboard alternative to selecting an arc.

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
