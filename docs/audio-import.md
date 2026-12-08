# Local audio import and limits

Audivane ABX accepts local WAV, FLAC, MP3, M4A/MP4 audio, ADTS AAC and Ogg/Opus (`.ogg`, `.oga`, `.opus`) files. Input format classification inspects container signatures rather than file extensions or MIME types. Playlists and remote media URLs are refused.

## Resource limits

All import and retention limits are defined in `packages/contracts/src/audio-limits.ts`:

| Boundary | Limit |
| --- | --- |
| Original local file | 512 MiB |
| Nominal track duration | 1800 seconds |
| Decoded source end-padding budget | 0.1 seconds |
| Final delivery, including accumulated codec padding | 1800.5 seconds |
| One canonical PCM16 WAV (96 kHz stereo, 1800.5 s) | 691,392,044 bytes |
| Retained A/B and calibration material | 1,390,464,176 bytes |
| Calibration material | First `min(10 seconds, prepared Side A)` |

The WAV and retained-byte ceilings are computed from the maximum supported layout rather than rounded: `44 + ceil(1800.5 * 96000) * 2 channels * 2 bytes` for one delivery (about 691.4 MB per side), and two deliveries plus the pristine and degraded 10-second calibration pair for retention (about 1.39 GB of PCM16).

The small end-padding budgets are refusal ceilings, not crop instructions, and do not assume the extra samples are silent. An AAC stream can decode slightly longer than its nominal duration; accepted samples remain in the prepared audio, while alignment crops codec latency and unequal endings and records its actual edits. Files exceeding the resource limits are refused rather than shortened.

Browser decoding enforces both a duration sentinel (1810 seconds, well above every acceptance limit) and an output-byte cap above the canonical WAV ceiling so an overlong file cannot be accepted as a truncated prefix and a maximum-length decode is not cut short. Decoded frames determine actual duration, since container headers can be estimates (especially for ADTS). Complete linear WAV structure is validated before normalization, and any decode error fails the import.

## Source decoding and normalization

Both A and B chains start from one decoded source snapshot, so an MP3 source can feed AAC on Side A and Opus on Side B. The source SHA-256 always hashes the original selected file, while each delivered WAV carries its own hash and per-stage codec provenance.

FFmpeg normalizes compressed sources and higher-precision WAV files once to canonical PCM16, quantizing higher precision explicitly. Supported precisions include 32-bit integer and 32-bit or 64-bit float WAV, plus the FLAC bit depths supported by the pinned FFmpeg build; no precision is invented beyond what the decoder provides. Valid PCM16 WAV files are used unchanged. Normalization does not restore detail lost in a lossy source or recover precision removed when quantizing to PCM16. FFmpeg handles float-to-PCM16 clamping and non-finite sample values without a second pass.

Mono and stereo channel layouts are preserved, and multichannel files are refused rather than silently downmixed. Native source-rate mode allows 44.1, 48 and 96 kHz; other sample rates require explicit conversion to 48 kHz. Decoding runs in FFmpeg rather than `decodeAudioData` so the browser audio output device cannot silently choose the import sample rate. Any output-device resampling performed later by Web Audio is reported separately during playback.

## Calibration material

The optional readiness check inspects at most 10 seconds using the exact leading prefix of prepared Side A and records the selected frame range in its report. Validation checks the pristine prefix independently (a same-length suffix is rejected). Calibration never shortens the scored A/B audio.

## Memory considerations

At the maximum 96 kHz stereo layout, A/B/X playback holds about 4.15 GB of Float32 audio before Web Audio output buffers. The limits above are policy ceilings, not guarantees that every device or browser tab can allocate the largest layout. If WebAssembly or renderer memory runs out, preparation fails with guidance rather than producing shortened audio. Using shorter tracks, 48 kHz delivery or mono audio lowers memory use.
