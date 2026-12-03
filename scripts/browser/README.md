# Chromium browser evidence harness

This is a local, opt-in browser proof for the game-scoped IndexedDB keys in
`src/sync/handles.ts` and the PoE 2 write/delete guard in
`src/sync/fileSystem.ts`. It saves synthetic PoE 1 and PoE 2 directory handles
and same-name write snapshots, reloads the real Chromium page, and verifies
that each game reads only its own values. A second page mounts the production
PoE 2 passive-tree component with the pinned geometry and records browser
render, accessibility, DOM-size and screenshot-baseline evidence.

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

The persistence browser assertions prove real IndexedDB structured-clone/reload persistence,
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

The passive-tree page mounts the actual `Poe2TreeThumbnail` component and checks
its SVG accessible role/name, native node-ID disclosure, all 4,903 positioned
node markers, and rendered topology. It records wall-clock time from React mount
to the finished SVG and total rendered element count (including 5,801 lines).
The timing is an observation, not a cross-machine performance guarantee. A
Playwright screenshot of the fixed 960px fixture is compared byte-for-byte by
SHA-256 against the pinned Chromium visual baseline. Update that baseline only
after reviewing the rendered screenshot and explaining the intended change.

## Follow-up coverage

- #61 can add route-level navigation assertions to `test.html` / `test.ts`
  without changing this persistence proof. Keep route tests separate from
  IndexedDB storage checks.
- #63 should use real picker handles in a user-gesture test to cover
  `queryPermission` / `requestPermission`, denied/revoked access, and picker
  cancellation. These OPFS assertions are not a substitute for OS-picked
  directory permission coverage.
