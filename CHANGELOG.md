# Changelog

## 1.1.4 (2026-12-08)

A new logo, and Light and Dark now match the rest of audivane.app.

- New logo: a wave beside "Audivane ABX", in the header, the favicon and the share QR code.
- Light and Dark use the same colours as the audivane.app pages around them, with the same faint dot grid behind the page and see-through cards.
- A 144 × 144 PNG favicon is added for high-resolution screens.

## 1.1.3 (2026-11-27)

Light is now neutral white, and the layout adapts to the website header.

- Light uses neutral white surfaces matching the website and Audivane DSP.
- System resolved to Graphite on a dark OS in this release, while Midnight remained in the theme menu.
- On audivane.app, the site header, logo and theme switch sit above the app, and the ABX top bar becomes a compact step bar matching the site width.
- Geist replaces Inter and Instrument Serif across the client, and those older fonts are no longer bundled. Headings use normal case instead of uppercase, lists use commas instead of middots, and buttons no longer show decorative arrows.
- Sides A and B sit in two columns divided by a rule rather than nested boxes. Notices drop their coloured left borders, and status labels, the local-processing note and the result kicker drop pills and status dots.
- Status messages use full sentences.

## 1.1.2 (2026-11-22)

The blue accent from Audivane DSP replaces the copper accent, and setup labels are updated.

- All themes use the Audivane DSP blue accent.
- In Setup, the plan card labels the count "Test trials" and opens with the plan editor expanded, Side B defaults to AAC 128 kbps, and the source card limit note reads "32-bit file".
- The About dialog states that audio is never uploaded to any server.

## 1.1.1 (2026-11-22)

Secondary helper copy is removed across Setup, Share and Results.

- The Setup test plan card and advanced panel drop their explanatory paragraphs, and the sample-rate setting is renamed to Final sample rate.
- The Share dialog uses one sentence for the link note and one for the file-name option.
- A non-significant result in Results displays only its heading.

## 1.1.0 (2026-11-22)

Audivane ABX is browser-only starting with this release.

- The web app is served at <https://audivane.app/abx/> and is indexable by search engines. The previous `/abx/demo/` path redirects there.
- The Electron desktop app with native codecs is archived. Its 1.0.0 downloads remain on GitHub Releases, and its source is kept at the `desktop-final` tag.
- All eleven codec options run in the browser, including the supplemental LC3 and LDAC WebAssembly modules.
- Development, browser builds and the website bundle no longer require Electron, native codec tooling or desktop installers.
- Documentation and license materials cover the browser distribution only.
- Test setups (both codec chains and the trial plan) can be shared as a link or QR code. The setup is encoded in the URL `#` fragment so it never reaches a server, and audio and results are never included.

## 1.0.0

This is the first public release of Audivane ABX.

- Compares two codec chains prepared from one local file in blind ABX tests, running in the browser with WebAssembly codecs and as a desktop app for Linux and Windows with native codecs.
- Supports eleven codec options: lossless PCM16 passthrough, MP3, AAC, Opus, Ogg Vorbis, MP2, SBC, aptX, aptX HD, LC3 and LDAC.
- Applies automatic time alignment and loudness matching, and verifies the exact delivered PCM16 bytes before the first trial.
- Runs fixed-trial blind sessions with hidden answers, computes a one-sided exact binomial result and exports the full preparation record.
- Provides a three-step Setup, Listen and Results workflow, keyboard shortcuts during listening, and System, Light, Graphite and Midnight themes.
- Ships unsigned desktop packages for Ubuntu 24.04+ (`.deb`), Arch Linux (`.pkg.tar.zst`) and Windows (installer and portable ZIP) with SHA-256 checksums and matching source and codec materials.
