<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/audivane-logo-dark.svg">
    <img src="assets/brand/audivane-logo.svg" alt="Audivane" height="56">
  </picture>
</p>

<h3 align="center">ABX: blind audio comparisons</h3>

<p align="center">
  Audivane ABX prepares two codec chains from your own audio file and runs a blind ABX listening test in your browser.
</p>

<p align="center">
  <a href="https://github.com/audivane/abx/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/audivane/abx?label=release&color=0b1020"></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0-only" src="https://img.shields.io/badge/license-AGPL--3.0--only-0b1020"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-web%20browser-0b1020">
</p>

<p align="center">
  <a href="https://audivane.app/abx/"><b>Open Audivane ABX</b></a>&nbsp;&nbsp;&nbsp;
  <a href="https://github.com/audivane/abx/releases/latest">Releases</a>&nbsp;&nbsp;&nbsp;
  <a href="docs/README.md">Docs</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/trial-dark.webp">
    <img src="docs/images/trial-light.webp" alt="An ABX trial: play A, B and the unknown X, then answer whether X is A or B" width="820">
  </picture>
</p>

## What it does

- Import a local audio file and configure two codec chains, Side A and Side B, from the same decoded source.
- Both sides are time-aligned and loudness-matched, and the delivered PCM16 bytes are verified before the first trial begins.
- Fixed-trial blind ABX hides the answers until the run ends and computes a one-sided exact binomial p-value and 95% confidence interval.
- All decoding, encoding and playback run locally in your browser using WebAssembly codecs. No audio or test results are uploaded.
- Results export with the full preparation record, and any test setup can be shared as a link or QR code without sharing your audio file.

## Use it

Open <https://audivane.app/abx/> in a current desktop browser. Nothing needs to be installed. The app downloads its codec modules on first load and then runs from the browser cache.

The desktop app is archived. Its 1.0.0 downloads remain on [GitHub Releases](https://github.com/audivane/abx/releases), unsigned and unsupported, and its source is tagged at `desktop-final`. Version 1.1.0 and later are browser-only.

## How a test works

<img src="docs/images/listen-light.webp" alt="The Listen step with the trial progress bar" width="420" align="right">

1. In **Setup**, choose a local track, configure the codec chains for Side A and Side B, and set the trial count and significance threshold.
2. Press **Prepare test** to encode both sides, time-align and loudness-match them, verify the delivered bytes, and stage trial 1 paused.
3. In **Listen**, switch between A, B and X as often as needed, then choose whether X is A or B. Keyboard shortcuts are <kbd>Space</kbd> for play/pause, <kbd>A</kbd>, <kbd>B</kbd> and <kbd>X</kbd> to switch sources, and <kbd>1</kbd> or <kbd>2</kbd> to answer.
4. In **Results**, review the score, p-value, confidence interval and preparation measurements, listen to A and B labelled, and export the full record.

<br clear="right">

## Supported formats and codecs

| Category | Details |
| --- | --- |
| Input formats | WAV, FLAC, MP3, M4A/MP4, AAC (ADTS), Ogg/Opus (up to 30 minutes and 512 MiB, mono or stereo) |
| Codec options | Lossless PCM16 passthrough, MP3, AAC, Opus, Ogg Vorbis, MP2, SBC, aptX, aptX HD, LC3, LDAC |
| Sample rates | 44.1, 48 and 96 kHz kept as-is; other sample rates converted to 48 kHz |
| Playback delivery | Verified PCM16 WAV for both sides |
| Themes | System, Light, Graphite and Midnight (Midnight is the default) |

Exact input limits are documented in [audio import](docs/audio-import.md), and the alignment, loudness and statistical rules are in [methodology](docs/methodology.md). A significant result reflects what you heard on your playback setup during that run; it is not a codec conformance test or certification.

## Build from source

Requires Node.js 22.12 or newer (tested on Node.js 24):

```sh
git clone https://github.com/audivane/abx.git && cd abx
npm ci
npm run dev        # http://127.0.0.1:5173
```

Run `tools/build_codec_wasm.sh` before starting the client if you want the optional LC3 and LDAC modules alongside the bundled codecs. Production builds and development commands are documented in [development](docs/development.md).

## Contributing

Bug reports and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; pull requests require signing a one-time [Contributor License Agreement](CLA.md).

## License

Copyright © 2026 Triet ([@Triet1402](https://github.com/Triet1402)). Audivane ABX is free software under the [GNU Affero General Public License v3.0 only](LICENSE). Bundled codecs, fonts and libraries keep their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md) and [browser materials](docs/browser-materials.md).
