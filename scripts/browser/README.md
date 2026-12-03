# Chromium browser harness

This is a local, opt-in Chromium proof for game-scoped persistence and a
cross-game builder route/export flow. It checks synthetic PoE 1 and PoE 2
directory handles and snapshots, then navigates the real PoE 1 builder into
the explicitly enabled local PoE 2 beta candidate, compiles, and downloads a
candidate `.filter`.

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
The runner enables `VITE_POE2_BETA_CANDIDATE=1` for its local Vite process only;
this is not a public route or production feature.

The browser assertions prove real IndexedDB structured-clone/reload persistence,
same-name values in separate synthetic OPFS directories, `isSameEntry`
identity, PoE 2 create/overwrite/backup, wrong-game write/delete rejection
without changing bytes, game-scoped clearing, and that `writeFilter` aborts an
actual OPFS writable stream after an injected interruption while preserving the
existing primary bytes.

The route/export path verifies that the public builder initially selects PoE 1,
the visible game selector navigates to the PoE 2 local-candidate hash, and the
downloaded bytes exactly match the same local candidate compiler's validated
output for that hash state and an empty My rules list. It also checks the
compiler-provided filename. This is a local beta artifact consistency check; it
does not certify the filter for game use. PoE 2 guides remain unpublished; no
PoB/export artifact is tested. Browser page errors fail the run.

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
