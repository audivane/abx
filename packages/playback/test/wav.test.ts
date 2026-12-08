import assert from "node:assert/strict";
import test from "node:test";

import { decodePcm16 } from "@codec-abx/measurements";

import { decodeCanonicalPcm16 } from "../src/wav.js";
import { makeWav } from "./fixtures.js";

test("decodes signed PCM16 without changing channel counts", () => {
  const clip = decodeCanonicalPcm16(
    makeWav({ channels: 2, antiPhase: true, seconds: 0.4 }),
  );
  assert.equal(clip.channelData.length, 2);
  const left = clip.channelData[0]!;
  const right = clip.channelData[1]!;
  assert.equal(left.length, right.length);
  for (let index = 0; index < left.length; index += 1) {
    const leftSample = left[index]!;
    const rightSample = right[index]!;
    assert.ok(Math.abs(leftSample + rightSample) < 1e-9);
  }
});

test("direct PCM16 to Float32 conversion preserves the Float64 decode bits", () => {
  for (const sampleRate of [44_100, 48_000, 96_000]) {
    for (const channels of [1, 2] as const) {
      const seconds = 0.45;
      const frames = Math.round(sampleRate * seconds);
      const bytes = makeWav({ sampleRate, channels, seconds, antiPhase: true });
      const clip = decodeCanonicalPcm16(bytes);
      const decoded = decodePcm16(bytes, {
        sampleRate,
        channels,
        dataOffset: 44,
        dataSize: frames * channels * 2,
      });
      for (let channel = 0; channel < channels; channel += 1) {
        const float32 = new Float32Array(decoded.channels[channel]!);
        assert.deepEqual(
          new Uint32Array(clip.channelData[channel]!.buffer),
          new Uint32Array(float32.buffer),
          `${String(sampleRate)} Hz ${String(channels)} ch`,
        );
      }
    }
  }
});
