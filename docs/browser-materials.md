# Browser WASM release materials

The browser app serves `@ffmpeg/core` 0.12.10 (GPL-2.0-or-later) together with locally built LC3 and LDAC WebAssembly modules. This document records the exact served bytes, their pinned upstream sources, how to generate and verify the corresponding source and license payload, and the remaining evidence bounds.

The website bundle packages this material tree for `/sources/browser/` and links `NOTICES.md` from the app's source offer.

## Served codec bytes

| Asset | SHA-256 | Notes |
| --- | --- | --- |
| `@ffmpeg/core` 0.12.10 npm tarball | `d00089ce82e1bdf637ddbe42e0c3d41a1ba8cf4c9e825e7fa4d0bb970e844bd4` | Registry tarball; SHA-1 `3177e888…`, npm integrity `sha512-dzNp…` |
| `dist/esm/ffmpeg-core.js` | `67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3` | Matches npm tarball, `node_modules` and `apps/client/public/codec-assets` |
| `dist/esm/ffmpeg-core.wasm` | `9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7` | Matches all three copies; 32,232,419 bytes |
| `dist/umd/ffmpeg-core.js` | `b266ab5b952555881dd6310663986994a182acb2b7ff25cf10a25f7a37ac2b21` | npm tarball |
| `dist/umd/ffmpeg-core.wasm` | `9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7` | Same WASM binary as ESM |
| `lc3_codec.js` | `38e628d47124fbde346c219bd81417e30a6c32af2dac88b38c4ceb95267db9c0` | Matches `third_party/wasm/bin` manifest and served copy |
| `lc3_codec.wasm` | `ca703c830295ba27b6c45b830e64a4f6ebcf762537703a4d70ac275183e83619` | Matches manifest; reproduces byte-for-byte |
| `ldac_codec.js` | `066f71a7252e8e7a66e6b61247bba6f487fd3a7405f6dd6b90abe4633ff0c21b` | Matches manifest |
| `ldac_codec.wasm` | `47d454c13bbfad979b78a6e0634c03cd03382f388747e1f380cd80caa0dbe4c0` | Matches manifest; reproduces under the build conditions below |

The collector checks the npm tarball, the installed package in `node_modules/@ffmpeg/core`, the supplemental files in `third_party/wasm/bin/` and any served copies in `apps/client/public/codec-assets/` against these hashes, rather than relying only on `package-lock.json`.

## Upstream source pins

`@ffmpeg/core` 0.12.10 is not built from the `v0.12.10` tag in `ffmpegwasm/ffmpeg.wasm`.

| Reference | Value | Why it matters |
| --- | --- | --- |
| Wrong tag `v0.12.10` | `c3a763857c5e615ae8674715ad5e4f63ff469e9d` (2023) | Its `packages/core/package.json` declares `0.12.6`/MIT and omits ffprobe and worker-only output |
| Release metadata commit | `71aa99d37c02a7b4c435275ca9ef50e612f6efa1` (tag `v12.15`) | Sets `packages/core/package.json` to `0.12.10`/GPL-2.0-or-later, 26 seconds before the npm publish |
| Last build-affecting commit | `bd903bbf18d133dc9add2149a2e921c392309451` (2024-08-30) | No `Dockerfile`, `Makefile`, `build/`, `src/bind/` or `src/fftools/` changes occur between this commit and `71aa99d` |
| npm publish time | `2025-01-07T10:13:14.328Z` | Matches the release sequence; npm metadata records no `gitHead` |

The published WASM embeds `emcc 3.1.40` and FFmpeg `5.1.4`, and the JavaScript wrapper includes the ffprobe binding added after the `v0.12.10` tag. Because the npm packument has no `gitHead` or provenance attestation and was published from a local tarball (`_from: file:ffmpeg-core-0.12.10.tgz`), the source link is an inference rather than an upstream attestation.

The build recipe at `71aa99d` uses `emscripten/emsdk:3.1.40`, FFmpeg `n5.1.4` and the following dependency commits:

| Component | Ref used by Dockerfile | Pinned commit | Archive SHA-256 |
| --- | --- | --- | --- |
| FFmpeg 5.1.4 | `n5.1.4` | `4729204c17f756e186d622060088371d10b34f7e` | `0d7ad57d4dd851d577fc6c19e5cec5b6e5faaeb2dbd52ab76127e3c3763fec6d` |
| x264 | branch `4-cores` | `33cac6b77d5b9259c552156013a817ab23119612` | `75434a5a1f2d7d4314821c6054dd300731d69e2fa73314ba4a5ec9df38d4ec80` |
| x265 3.4 | `3.4` | `2bb5520e9596f361bf0ed81b3b8da0d7fd999069` | `e5254828f5db7bc375d385e31247861d25facee87b43fa2d08ea3ab5569672ab` |
| libvpx 1.13.1 | `v1.13.1` | `10b9492dcf05b652e2e4b370e205bd605d421972` | `12181ed27342415e8b01bf09abfbf1dfa27a6a32f302fb78b48bd70efe50f702` |
| LAME 3.100 | branch `master` | `2badea1974ae36cb8312afe99cff1e6b3b5decee` | `0d97ba0776988f5730e0ce1fa936e7c5d6836c757993ba55073513fe89cf410a` |
| Ogg 1.3.4 | `v1.3.4` | `bada45718453ac27b56773ae663f7e65112f6a6e` | `4d61f8dfa248276c42bd5404b1a87ae9d8a0d58791f55e20018c7b39b38d8823` |
| Theora 1.1.1 | `v1.1.1` | `7ffd8b2ecfc2d93ae5e16028e7528e609266bfbf` | `c38e6a3fb19566a44dcb283323c48311dd484f1416f3f34676d3e7fd252dfbc5` |
| Opus 1.3.1 | `v1.3.1` | `e85ed7726db5d677c9c0677298ea0cb9c65bdd23` | `c6d574b17d70b8c289d997a8ac81314cf1fd8c52237c421b2ee34e69cea85bf8` |
| Vorbis 1.3.3 | `v1.3.3` | `7798164043197d7e33f02de4353ce2aa5b248225` | `69b87cafe2815d02609886a63b9d4c0b7461e1e2f6ecf3960ede04053da6e96a` |
| zlib 1.2.11 | `v1.2.11` | `cacf7f1d4e3d44d871b605da3b647f07d718623f` | `6d4d6640ca3121620995ee255945161821218752b551a1a180f4215f7d124d45` |
| libwebp 1.3.2 | `v1.3.2` | `ca332209cb5567c9b249c86788cb2dbf8847e760` | `1676107dc385f9bf6cb4c2b94d4a9359d1fd95ab6309cb587191a742df292fe2` |
| FreeType 2.10.4 | `VER-2-10-4` | `6a2b3e4007e794bfc6c91030d0ed987f925164a8` | `09acceb42508c65b7b744cc2ad01d7548868ca57babc39f7683ec3c0f7541e8c` |
| FriBidi 1.0.9 | `v1.0.9` | `f9e8e71a6fbf4a4619481284c9f484d10e559995` | `65ff6fb1a478c4d90ae16825da8c97b8a63e2674f8a2d6dae8800f89089640ba` |
| HarfBuzz 5.2.0 | `5.2.0` | `4a1d891c6317d2c83e5f3c2607ec5f5ccedffcde` | `69ba7c7a42643a3654781242016dd09245cab7353fc2a02cecb710e479c9a881` |
| libass 0.15.0 | `0.15.0` | `d149636f502f5774ae1a8fb4c554b122674393b2` | `5cfe23562fa623a3b209d156ad469aeb2e31f69bf6b256ea737d87d9ed89301d` |
| zimg 3.0.5 | `release-3.0.5` | `e5b0de6bebbcbc66732ed5afaafef6b2c7dfef87` | `3ab062eff30067799997bc3e911c0108a5b8cbcd6e0ef14053f17ff0ecd0add8` |
| SDL 2.24.2 | Emscripten 3.1.40 `sdl2` port | `55b03c7493a7abed33cf803d1380a40fa8af903f` | `a726e31f8ad9443a2a9a649f12751442d8ca5ea78a84fde14f760c81706b4127` |
| Emscripten 3.1.40 | `emscripten/emsdk:3.1.40` | emscripten `5c27e79dd0a9c4e27ef2326841698cdd4f6b5784`, emsdk `ae245715ef50e036b68a2412a323129676bf8300` | `3eb9ea2d…` / `74ca62e6…` |

SDL 2.24.2 comes from Emscripten 3.1.40's `tools/ports/sdl2.py` (`TAG=release-2.24.2`, SHA-512 `b178bdc8…`) rather than the `ffmpeg.wasm` Dockerfile.

The supplemental modules are built from liblc3 1.1.3 (`276752ff54ce6a77d54ec133397b9d7e71f90caf3d9afa32d8b0e891b8ecb8af`), AOSP libldac `eeee1a3f…` (canonical content hash `ebba69bc820b93c2ea4c49feaee9e82ffabdb604f89f6c332c2fe922ff3b4d95`) and hegdi/libldacdec `7f3bd6cc…` (`c6a1cde751cb18f69ccf7d8817f24972560be4e62b3fdbe75159c1207bc5a046`), along with `tools/lc3_wasm.c`, `tools/ldac_wasm.c` and `tools/build_codec_wasm.sh`. They use Emscripten/emsdk 6.0.13 (emscripten `e13ee988ce3d87a738dd8f3661d02223308c412a`, emsdk `35659964bc2762fffec0d257997fb61475f765b7`).

## Generating and verifying materials

`tools/collect-browser-materials.mjs` verifies the npm tarball, installed package, served codec assets and supplemental manifests, checks that every repository fetched by the core Dockerfile maps to a pinned archive, downloads the 21 required source archives (plus 4 optional toolchain archives), extracts complete license texts and the `ffmpeg.wasm` build files, and writes a hashed inventory and completeness report.

```sh
# Build the full materials tree and deployable archive (including toolchain sources)
node tools/collect-browser-materials.mjs \
  --source-cache /tmp/audivane-browser-source-cache \
  --output build/browser-materials \
  --include-toolchain-sources \
  --bundle build/browser-materials.tar.gz

# Verify an existing tree against MANIFEST.json
node tools/collect-browser-materials.mjs --verify \
  --output build/browser-materials

# Fail unless every required source archive is present and verified
node tools/collect-browser-materials.mjs --require-complete \
  --offline --output build/browser-materials --include-toolchain-sources
```

No source archives are committed to the repository or placed under `website/public`; regenerate the tree with the collector when packaging `/sources/browser/`. Passing `--require-complete` exits 0 only when all 21 required source archives are present and exits non-zero if any required archive is missing; the collector also aborts if a required archive does not match its pinned hash. The generated tree in `build/browser-materials/` is about 220 MB with toolchain sources (160 MB without), and the deployable archive `build/browser-materials.tar.gz` is 174 MB (SHA-256 `f1e37af4902661a6094886934075dec8d7a4d4cac7f9503c5c38cee8d15f3d72`, with sidecar `build/browser-materials.tar.gz.sha256`).

Generated files under `build/browser-materials/`:

- `distributed/`: exact npm tarball, unpacked `@ffmpeg/core` files and supplemental codec files
- `sources/`: pinned upstream source archives for all 21 required components
- `toolchain/`: optional Emscripten and emsdk source archives (when `--include-toolchain-sources` is set)
- `licenses/` and `build/`: extracted license texts, `ffmpeg.wasm` build files and supplemental build scripts
- `provenance/source-evidence.json`: `@ffmpeg/core` source-commit inference record
- `provenance/supplemental-reproduction.json`: LC3 and LDAC reproduction conditions
- `MANIFEST.json`: every file with its byte size and SHA-256
- `NOTICES.md`: license inventory
- `SOURCE-OFFER.md`: source URLs and rebuild instructions
- `REPORT.json`: source completeness and evidence bounds
- `SERVING.md`: directory layout for `/sources/browser/`

## Reproducing the supplemental WASM modules

Both supplemental modules reproduce byte-for-byte with the pinned sources and Emscripten 6.0.13 using the default settings in `tools/build_codec_wasm.sh`:

```sh
tools/build_codec_wasm.sh --clean
```

Three inputs affect the output bytes and are set automatically by the script:

1. **Toolchain**: `CODEC_WASM_EMSDK_VERSION` installs and activates emsdk 6.0.13.
2. **Locale**: `LC_ALL=C` fixes shell glob link ordering; another locale changes `ldac_codec.wasm` (LC3 is unaffected).
3. **Build directory**: `libldacdec.c` embeds its source path in assertion data, so the default `CODEC_WASM_BUILD_DIR=/tmp/audivane-codec-build` is part of the served `ldac_codec.wasm` bytes. Using another path produces a working binary with different bytes.

## Evidence bounds

1. **Inferred core source commit**: Because the npm package lacks `gitHead` and provenance attestation, commits `71aa99d` and `bd903bb` are inferred from publish timestamps, package metadata and embedded version strings. All 21 source archives for that inferred build are included.
2. **No Docker core rebuild**: The `@ffmpeg/core` WASM binary was not rebuilt in Docker from the collected archives, so bit-identical reproduction of `@ffmpeg/core` has not been independently confirmed.
3. **Supplemental build identity**: Byte-identical reproduction of `ldac_codec.wasm` depends on `LC_ALL=C` and `CODEC_WASM_BUILD_DIR=/tmp/audivane-codec-build`.
4. **Compiler toolchain scope**: Emscripten and emsdk archives are included when `--include-toolchain-sources` is set; LLVM, Binaryen and Node.js are recorded by version without bundling their compiler source trees.

## Verification commands

```sh
# Installed @ffmpeg/core version and WASM hash
node -e "console.log(require('./node_modules/@ffmpeg/core/package.json').version)"
sha256sum node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm

# Registry tarball hash (matches package-lock.json integrity)
curl -fsSL https://registry.npmjs.org/@ffmpeg/core/-/core-0.12.10.tgz \
  -o /tmp/core-0.12.10.tgz
sha256sum /tmp/core-0.12.10.tgz   # d00089ce82e1bdf637ddbe42e0c3d41a1ba8cf4c9e825e7fa4d0bb970e844bd4

# Supplemental codec module hashes
sha256sum third_party/wasm/bin/*.js third_party/wasm/bin/*.wasm

# Materials tree verification
node tools/collect-browser-materials.mjs --verify --output build/browser-materials
```

This document is a release engineering record and does not claim audio conformance, audibility or codec certification.
