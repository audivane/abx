# Distribution licenses and source materials

Audivane ABX is a browser-only distribution from version 1.1.0 onward. `tools/collect-browser-materials.mjs` generates the license, notice, source and build payload for the served WebAssembly codecs, and `npm run build:website-demo` packages that output with the site bundle.

This document summarizes shipped components, their licenses and the required notices. It is a release engineering record and does not replace legal review of distribution channels, jurisdictions or codec patent exposure.

## License map

| Component | License | Role in the distribution |
| --- | --- | --- |
| Audivane application code | AGPL-3.0-only, copyright 2026 Triet (@Triet1402) | Original source and bundled client JavaScript |
| liblc3 1.1.3 | Apache-2.0 | Supplemental browser LC3 WASM module |
| AOSP libldac (`eeee1a3f…`) | Apache-2.0, including AOSP `NOTICE` | Supplemental browser LDAC encoder WASM |
| hegdi/libldacdec (`7f3bd6cc…`) | MIT, copyright 2021 Dirk Helbig | Supplemental browser LDAC decoder WASM |
| React and React DOM 19.3.1 | MIT | Bundled client JavaScript |
| `uqr` 0.1.3 | MIT | Bundled client JavaScript (share dialog QR codes) |
| Audivane Mono Latin (derived from IBM Plex Mono) | SIL Open Font License 1.1 | Self-hosted font (`apps/client/public/ibm-plex-OFL.txt`) |
| Geist 1.9.2 (Latin subset of the variable font) | SIL Open Font License 1.1 | Self-hosted font (`apps/client/public/geist-OFL.txt`) |
| Measurement attribution | MIT notice in `packages/measurements/NOTICE.md` | Translated loudness calculation and comparison code |
| `@ffmpeg/ffmpeg` 0.12.15 | MIT | Browser wrapper |
| `@ffmpeg/core` 0.12.10 | GPL-2.0-or-later | Browser WASM core |

Audivane's AGPL-3.0-only license applies only to Audivane's own code; never replace any dependency's license with it.

## Generating the browser materials

Run the collector to verify distributed codec bytes, download pinned upstream source archives, extract upstream license texts and build scripts, and write `build/browser-materials/`:

```bash
node tools/collect-browser-materials.mjs
```

Additional flags:

```bash
# Offline check; fail if any archive is missing
node tools/collect-browser-materials.mjs --offline

# Verify an existing tree against MANIFEST.json
node tools/collect-browser-materials.mjs --verify

# Fail if any required source archive is missing
node tools/collect-browser-materials.mjs --require-complete
```

Generated layout under `build/browser-materials/`:

```text
build/browser-materials/
  distributed/             npm tarball, package files and served supplemental modules
  sources/                 verified upstream source archives
  toolchain/               optional Emscripten/emsdk source archives
  licenses/<component>/    upstream license and notice files
  build/                   build scripts, C glue sources and ffmpeg.wasm build files
  provenance/              source-commit evidence, reproduction notes and toolchain pins
  NOTICES.md               human-readable notice inventory
  SOURCE-OFFER.md          source URLs and rebuild instructions
  REPORT.json              machine-readable completeness and evidence bounds
  MANIFEST.json            SHA-256 manifest for every file
```

`npm run build:website-demo` invokes the collector automatically so the `/sources/` payload matches the compiled client bundle.

## Corresponding source and preserved notices

Public web releases must serve `NOTICES.md`, the license tree and the corresponding source offer beside the app (or via an equivalent durable download for the exact same sources) for as long as the codec binaries remain published. The payload covers the `@ffmpeg/core` 0.12.10 tarball and its pinned upstream sources, the pinned liblc3, AOSP libldac and hegdi/libldacdec archives, `tools/build_codec_wasm.sh`, `tools/lc3_wasm.c`, `tools/ldac_wasm.c` and all upstream notices.

Keep these notice files with every release:

- `apps/client/public/ibm-plex-OFL.txt` and `apps/client/public/geist-OFL.txt` beside the font assets
- `packages/measurements/NOTICE.md` (copied into the client bundle as `measurements-NOTICE.md`)
- `LICENSE` and `THIRD_PARTY_NOTICES.md`

## Open publication items

- [x] Pin browser codec sources and build commands.
- [x] Collect upstream license texts, notices and matching source archives.
- [x] Provide a SHA-256 manifest for the materials tree.
- [ ] Complete legal review of distribution channels and codec patent exposure.
- [ ] Verify the final deployed site files against the generated bundle.

See [browser materials](browser-materials.md) for exact hashes and provenance details, and [third-party notices](../THIRD_PARTY_NOTICES.md) for the release inventory table.
