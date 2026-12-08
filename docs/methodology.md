# Scientific policy

Audivane ABX prepares two codec chains from one decoded local source and runs a fixed-trial blind ABX listening test. All audio processing runs locally in dedicated browser Web Workers using WebAssembly codecs.

## Preparation and delivery

- Both chains start from the same decoded source snapshot (including when the input file is lossy), preserving mono or stereo channels and the explicit sample-rate policy (44.1, 48 or 96 kHz native, or explicit conversion to 48 kHz).
- `aligned-gain-matched-v1` time-aligns Side A and Side B, applies constant loudness gain matching and a common peak trim, and records the exact cropping, gain and trim applied.
- Alignment, loudness arithmetic order and PCM16 quantization semantics are frozen; any change to scientific behavior requires explicit policy or schema versioning.
- Measurements run on the final delivered PCM16 WAV, and exact bytes, sample rate, channel count and frame count are verified independently before binding to a listening run.
- Pair relation, preparation validity and delivered validity are versioned separately so historical records cannot authorize current scoring.
- Over-limit or malformed files are refused and never accepted as shortened prefixes. See [audio import](audio-import.md).

Core implementation lives in `packages/measurements`, `packages/preparation-policy`, `packages/experiment` and `packages/playback`, with the browser codec adapter in `packages/engine-browser`.

## Listening and scoring

**Prepare test** verifies the prepared pair and stages trial 1 paused; playback begins only when the listener presses **Play**. A, B and X must form a complete verified set. When advancing to a new trial, no label is selected and answering stays disabled until the listener explicitly switches to the new trial, while Pause and End test remain available during pending work.

The test plan locks when the first trial is staged. Scoring covers exactly the planned trial count; an early-ended, incomplete or void run is never scored as a completed result. Exports from an active run remain redacted, and completed, sealed and void runs keep distinct audit rules.

The readiness check (calibration) defaults to off. When enabled, it runs as a separate check on the first `min(10 seconds, prepared Side A)` before scored trials and is excluded from the scored trial count `N`. Canary material, listener calibration, preparation validity and null gates are separate checks and cannot substitute for one another.

The experiment package owns trial blinding, the fixed-`N` exact one-sided binomial p-value, the 95% confidence interval and run records. The client interface does not infer answers or compute scores from playback labels.

## What results establish

Preparation validity and listener audibility are separate questions. A passing test provides statistical evidence about what a listener heard on that playback setup during that run; a non-significant result does not prove the two sides identical.

Digital preparation and verification do not certify audibility, codec conformance, tamper-proof operation, or bit-perfect or exclusive hardware output. Physical playback hardware, drivers, cabling and OS or Bluetooth audio processing remain outside what the browser can verify.
