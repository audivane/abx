# Development

Requires Node.js 22.12 or newer (tested on Node.js 24). Install dependencies with `npm ci`.

## Running the client

```bash
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. All audio processing stays local in the browser tab. To include the optional LC3 and LDAC codecs, run `tools/build_codec_wasm.sh` before starting the client. That script downloads emsdk 6.0.13 on first run and records the compiler version; if those modules are absent or invalid, LC3 and LDAC remain unavailable.

`npm run build:client` outputs the production client to `apps/client/dist`. `npm run build:website-demo` builds the release bundle served at <https://audivane.app/abx/>, including its corresponding source offer and license notices. Public distribution requires the matching codec source and license materials documented in [browser materials](browser-materials.md) and [distribution licenses](distribution-licenses.md).

`npm run check:fonts` checks the bundled font subsets against `third_party/fonts.json` (see [font licensing](font-licensing.md)).

## Commands and checks

Install Chromium for browser tests with `npx playwright install chromium`.

| Command | Scope |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check |
| `npm run check:fonts` | Verify bundled font subsets against `third_party/fonts.json` |
| `npm run test:unit -- packages/experiment/test/statistics.test.ts` | Run a single unit test file |
| `npm run test:browser -- --project chromium-dev tests/e2e/preparation-policy.spec.ts` | Run a single browser test file |
| `npm run test:tooling` | Run tooling tests under `tools/test/` |
| `npm run build:website-demo` | Build and check the website bundle and metadata |
| `npm run verify:quick` | TypeScript check and unit tests |
| `npm run verify:production` | TypeScript check, production unit selection and production browser checks |
| `npm run verify:full` | Client build, typecheck, unit tests, browser tests and browser profiling |
| `npm run profile:browser` | Browser workload and cleanup profiling |
| `npm run test:audio-output` | Live digital output capture |

Some checks (loudness reference comparisons and browser import fixtures) use a system `ffmpeg` binary as an independent reference. `npm run verify:production` fails if system `ffmpeg` is missing.

Run performance profiling serially without competing CPU-heavy jobs. Live digital capture (`npm run test:audio-output`) requires `npm run setup:virtual-audio` first; it manages a private user-mode virtual audio server and verifies digital playback routing rather than physical speakers or headphones.

## Browser launcher, locks and build reuse

Run browser tests through `npm run test:browser` rather than invoking Playwright directly. The launcher builds client assets, holds an `flock` lock on `build/verification.lock` on Linux until exit, starts ephemeral loopback dev and preview servers, closes them afterward and writes reports into a unique directory under `test-results`.

Browser worker concurrency is bounded by available CPU and memory: `max(1, min(12, cpus - 2, floor(memory / 2 GiB)))`, capped at 2 under CI. Override it with `CODEC_ABX_BROWSER_WORKERS=4` or Playwright `--workers=1`.

The client build copies WASM assets before running Vite and caches outputs by fingerprinting sources, public assets, lockfiles, installed tool manifests, host versions and output bytes. Unchanged builds rehash outputs, source modifications during a build abort publication, and test or profiling results are never cached. Delete `build/verification-cache` to force a clean rebuild.

## Source map

| Directory | Purpose |
| --- | --- |
| `apps/client` | Browser interface |
| `packages` | Audio contracts, measurements, preparation policy, experiment authority, playback and browser codec adapter |
| `tools` | Build scripts, browser materials collector, verification runners and website bundle packaging |

See the [local audio runtime decision](adr/0001-local-audio-runtime.md) for architecture notes, [scientific policy](methodology.md) for behavioral rules and the [documentation index](README.md) for all guides.

## Remote local preview

To expose `npm run preview:client` behind a trusted reverse proxy, set `CODEC_ABX_PREVIEW_ALLOWED_HOSTS` to a comma-separated list of hostnames before starting Vite preview. By default no extra hosts are allowed; keep private hostnames in local environment settings rather than tracked files.
