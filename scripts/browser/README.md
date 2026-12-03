# Chromium sync persistence harness

## Local production performance baseline

From the repository root, install the normal lockfile dependencies and the
pinned Chromium runtime as below, then run:

```sh
npm run performance:browser
# Optional repeat count (default 5):
PERF_ITERATIONS=10 node scripts/browser/performance.mjs
```

The runner forces `DEPLOY_ENV=production` and removes
`VITE_POE2_BETA_CANDIDATE`, runs the full production build, then launches Vite
preview against `dist/` and measures `/filter.html` (PoE 1 builder) and
`/poe2-builds.html` (the production PoE 2 guides route) in headless Chromium.
It reports each page's title, heading and visible main text alongside raw
navigation samples, script transfer bytes, and per-file production JavaScript
sizes (raw, gzip, Brotli). It also reports browser, OS, CPU and runtime
conditions. JSON is printed to stdout and is not committed automatically.

The measured production guide route may have an empty or restricted catalogue.
Its recorded visible state describes only that built artifact and must not be
treated as representative performance for a populated guide catalogue or
individual guide page.

These are reproducible local observations, not a performance budget or pass
threshold. Browser version, Node version, viewport and iterations are reported;
machine load, OS, cache state and browser scheduling still affect timings.
Each sample uses a fresh browser context, but shares the same browser process.
HTTP failures, incomplete documents, missing route headings, failed requests,
console errors and uncaught page errors fail the run before that sample is
reported as a successful measurement.
The measurements cover static route loading only, not saved-state restoration,
user interactions, exports, mobile/network throttling, real folder pickers or
the public PoE 2 product route. The PoE 2 page is explicitly local beta and
does not imply public availability.

This is a local, opt-in browser proof for the game-scoped IndexedDB keys in
`src/sync/handles.ts` and the PoE 2 write/delete guard in
`src/sync/fileSystem.ts`. It saves synthetic PoE 1 and PoE 2 directory handles
and same-name write snapshots, reloads the real Chromium page, and verifies
that each game reads only its own values.

The directory is an OPFS directory handle, not a handle returned by the
operating-system directory picker. This proves Chromium IndexedDB structured
cloning and reload persistence; it does **not** prove picker permissions,
permission re-prompting, picker cancellation, or behavior with user-selected
folders.

## Run

From the repository root, install the normal lockfile dependencies once, then
install this harness's pinned Playwright and Chromium:

```sh
npm ci
node scripts/browser/install.mjs
node scripts/browser/run.mjs
```

The pinned Playwright package and Chromium browser are installed under
`scripts/browser/.runtime/`; these are disposable, ignored artifacts. The
runner uses the repository's npm-ci-installed Vite, starts it on a loopback-only
ephemeral port, and uses a fresh temporary Chromium profile under
`/tmp/opencode`. It prints the assertion result and performs bounded cleanup of
the profile and Vite process. Browser installation requires network access. A
launch failure is an error; it must not be reported as a passing browser test.

The browser assertions prove real IndexedDB structured-clone/reload persistence,
same-name values in separate synthetic OPFS directories, `isSameEntry`
identity, PoE 2 create/overwrite/backup, wrong-game write/delete rejection
without changing bytes, game-scoped clearing, and that `writeFilter` aborts an
actual OPFS writable stream after an injected interruption while preserving the
existing primary bytes.

Permission assertions are deliberately separated: Chromium's actual OPFS
`ensurePermission` result is checked as granted, while a Proxy permission
adapter injects denial followed by retry success to test `ensurePermission`
control flow. This wrapper does not change OPFS grants and does not simulate
native picker behavior. OS picker permissions, native denial/revocation, and
picker cancellation remain untested.

## Follow-up coverage

- #61 can add route-level navigation assertions to `test.html` / `test.ts`
  without changing this persistence proof. Keep route tests separate from
  IndexedDB storage checks.
- #63 should use real picker handles in a user-gesture test to cover
  `queryPermission` / `requestPermission`, denied/revoked access, and picker
  cancellation. These OPFS assertions are not a substitute for OS-picked
  directory permission coverage.
