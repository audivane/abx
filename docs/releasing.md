# Release preparation

Audivane ABX 1.1.4 is a browser-only release. The version number is synchronized across workspace manifests, internal package dependencies, lockfiles and application metadata. See the [changelog](../CHANGELOG.md) for release notes.

## Release workflow

Releases are published from [audivane/abx](https://github.com/audivane/abx) and deployed to <https://audivane.app/abx/>. Build the site bundle from the reviewed release commit, verify its metadata and source materials, and stage a GitHub draft release. Keep public links pointing to the latest published release until the draft goes live, and never relabel an earlier artifact with a new version number.

## Building the site bundle

Build the optional LC3 and LDAC modules with `tools/build_codec_wasm.sh` first when releasing all eleven codec options. If those assets are omitted, LC3 and LDAC remain unavailable and that omission must be noted in the release.

Run the release checks and bundle build:

```sh
npm ci
npm run typecheck
npm run test:unit
npm run test:tooling
npm run build:website-demo
npm run test:browser
```

`npm run build:website-demo` writes `build/website-demo/` containing:

- `abx-demo-<version>.tar.zst`: the production client built with base `/abx/`
- `audivane-source.tar.gz`: the matching application source archive
- `browser-codec-materials.tar.gz`, `NOTICES.md`, `SOURCE-OFFER.md` and `REPORT.json`: exact codec source, build and notice materials
- `SHA256SUMS.txt`, `release.json` and `manifest.json`

The build aborts if tracked inputs change while compiling or collecting materials. It also checks that the built `index.html` retains its title, meta description, `https://audivane.app/abx/` canonical URL and Open Graph/Twitter tags without injecting a `robots` noindex tag.

Unpack `abx-demo-<version>.tar.zst` so the client is served at `/abx/` and publish the source offer at `/sources/`. The website repository manages DNS, caching headers and redirects from the former `/abx/demo/` path. Retain the SHA-256 sums and corresponding source materials for as long as the served codec files remain online.

## Licenses and fonts

Audivane's application code is licensed under [AGPL-3.0-only](../LICENSE), copyright 2026 Triet (`@Triet1402`). Bundled dependencies keep their own licenses, including `@ffmpeg/core` (GPL-2.0-or-later) and the supplemental LC3/LDAC modules; see [third-party notices](../THIRD_PARTY_NOTICES.md), [distribution licenses](distribution-licenses.md) and [browser materials](browser-materials.md) for full obligations and provenance.

`npm run check:fonts` verifies the bundled font subsets against `third_party/fonts.json`; see [font licensing](font-licensing.md).

## Release checklist

- [x] Synchronize version numbers across workspace manifests and lockfile.
- [x] Pass TypeScript, unit, tooling and browser checks.
- [x] Build the site bundle with verified indexable metadata.
- [x] Collect and verify browser codec source, build and notice materials.
- [ ] Verify the deployed site bytes and source offer against the built bundle.
- [ ] Complete legal review of distribution channels and codec patent exposure.
