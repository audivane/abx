# Bundled font licensing

The client self-hosts two font families under SIL Open Font License 1.1, separately from Audivane's AGPL-3.0-only application code:

| CSS family name | Upstream source | Bundled file | Notice files |
| --- | --- | --- | --- |
| Geist | Geist 1.9.2 (`geist` package), Latin subset of the variable font, weights 400 to 600 | `apps/client/src/assets/fonts/geist-latin-wght.woff2` | `OFL-Geist.txt`, `apps/client/public/geist-OFL.txt` |
| Audivane Mono Latin | IBM Plex Mono 500 Latin subset, renamed | `apps/client/src/assets/fonts/ibm-plex-mono-latin-500.woff2` | `OFL.txt`, `apps/client/public/ibm-plex-OFL.txt` |

IBM Plex Sans, Inter and Instrument Serif are no longer bundled.

## Naming and subsetting policy

Geist declares no Reserved Font Name, so it keeps its upstream name. The bundled file is a Latin subset of the upstream variable font (weights 400 to 600), shared with audivane.app. `third_party/fonts.json` pins the package version (`source`), upstream file path and SHA-256 (`subset.from`, `subset.fromSha256`), weight axis range, Unicode ranges and `fonttools` commands (`subset.command`).

IBM Plex declares "Plex" as a Reserved Font Name. Because the bundled Mono file is a modified webfont subset, its internal family, unique, full and PostScript name records and CSS family name are renamed to **Audivane Mono Latin**, following the [OFL webfont guidance](https://openfontlicense.org/webfonts-and-reserved-font-names/). Glyphs, outlines, metrics, character coverage, copyright and license records remain unchanged, and the existing asset filename is kept to preserve origin traceability. The outlined wordmark artwork is unaffected.

## Manifest and reproduction

`third_party/fonts.json` records each family's upstream source (`source` for pinned packages), copyright holder (`copyrightHolder`), Reserved Font Name policy (`reservedFontNames`), notice file and file hashes (`originalSha256`, `sha256`, `contentSha256` and `originalContentSha256`).

`npm run check:fonts` runs `tools/check-subset-fonts.mjs` to decode every bundled WOFF2 and verify that:

- the manifest matches the bundled font files on disk with no missing, extra or duplicate entries, and preserves the license, pinned `fonttools` version and family policy fields (`copyrightHolder`, `reservedFontNames`, `source`, `subset.from`, `subset.fromSha256` and `subset.command`);
- file hashes match disk bytes, and the renamed font differs from its upstream input while unmodified fonts match theirs;
- name records follow each family's policy (renamed records use `Audivane Mono Latin` with no reserved name and keep the IBM copyright and OFL license fields; unmodified records retain upstream names);
- each font directory retains the required OFL notice file; and
- the content fingerprint over all font tables except `name` and the `head` table's `checkSumAdjustment` matches the manifest's `contentSha256`, and for non-subset families `contentSha256` equals `originalContentSha256` recorded from the upstream subset, confirming unchanged glyph and metric data.

Anyone can reproduce a recorded original fingerprint from an upstream WOFF2 file with:

```sh
node tools/check-subset-fonts.mjs --fingerprint <file>
```

To reproduce the Geist subset, install `fonttools[woff]==4.61.1` and run the `subset.command` recorded in `third_party/fonts.json` against the pinned upstream file (`subset.from`, verified against `subset.fromSha256`).

To reproduce the IBM Plex Mono metadata rename, start from the original upstream WOFF2 files (never already-renamed files), install `fonttools[woff]==4.61.1` in a Python virtual environment and run `tools/rename-subset-fonts.py`. It renames only `ibm-plex-*` files, fingerprints the originals to record `originalContentSha256`, preserves other manifest entries and runs `node tools/check-subset-fonts.mjs --update` to record `contentSha256` and verify the result.

Keep the OFL notices alongside redistributed font files and include this record in release materials. For codec licenses and source obligations, see [distribution licenses](distribution-licenses.md) and [browser materials](browser-materials.md).
