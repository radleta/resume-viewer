# Resume Viewer application

The app is a small React host for the shared [Viewer](../lib/README.md). Open the [root guide](../README.md) for the paired preview, browser suite and release workflows.

## Local development

After `bash build.sh` in the parent directory, run `npm run dev` here. The app depends on `file:../lib` and imports its built output and public stylesheet. Rebuild the library when you edit it. Vite resolves both projects to the same React installation.

`src/example.ts` contains the name, title and dates used by the example poster. Keep those dates in sync when the example changes. The full data is retrieved only when the visitor opens the example. A short fictional resume is built into the shared Viewer for trying a different file without a network request.

When the main script is blocked, the public page still links to a readable resume. The browser suite interrupts startup and a later Infographic load, then checks recovery in the same tab. Keep native dynamic imports for these views. WebKit can retain a failed preload across a reload.

## Loading the app elsewhere

`npm run build` writes `dist/.vite/manifest.json`. Select the entry with `isEntry` and `name === 'index'`. Resolve its `css` files and module `file` against the parent of `.vite/`. The default Vite base is relative, so imports and typefaces continue to load from the app origin. A server hosting the bundle for another site must permit cross-origin reads. Publish the entire output, including the manifest and dynamically imported modules.

The HTML mount uses `id="resume-viewer"`. Its optional data attributes are listed below.

| Attribute | Purpose |
| --- | --- |
| `data-json-resume-url` | Open this resume directly. Omit it to show the demo. |
| `data-viewer-profile` | A same-origin JSON file with optional presentation settings for a supplied resume. If the profile is unavailable, the document opens with the default presentation. |
| `data-example-url` | Substitute an example data endpoint, useful for an isolated local preview. |

The host can listen on the mount for `viewer:ready` and `viewer:error`. Keep useful HTML visible until the first successful render. Test the initial page with scripts disabled, then block the manifest, styles, entry module, source file or a dynamic import independently.

The app serves local copies of Inter and Newsreader. License notices are in [public](public/).
