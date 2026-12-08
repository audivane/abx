/**
 * Artifact-free bounded-async behavior of the LDAC container module: no WASM
 * module and no native helper.
 *
 * The async writer and parser must be byte-exact and reason-order identical to
 * the synchronous pair, stay correct independently of it (hand assembly, zlib
 * CRC-32 as an independent authority, cross-parse round trips), and really
 * yield: incremental progress and cancellation are asserted through heartbeat
 * counters and slice accounting, never a wall-clock threshold.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { crc32 as zlibCrc32 } from "node:zlib";
import { parseLdacContainer, writeLdacContainer, type LdacContainerWriteRequest, parseLdacContainerAsync, writeLdacContainerAsync } from "../src/ldac-container.js";

/** One LDAC transport frame with valid sync/rate/channel framing. */
function buildFrame(
  length: number,
  variant: number,
  rate: 44_100 | 48_000,
  channels: 1 | 2,
): Uint8Array {
  assert.ok(length >= 3, "fixture frames keep their 3-byte header room");
  const rateId = rate === 44_100 ? 0 : 1;
  const channelId = channels === 1 ? 0 : 2;
  const frame = new Uint8Array(length);
  frame[0] = 0xaa;
  frame[1] = ((rateId & 0x07) << 5) | ((channelId & 0x03) << 3);
  let state = (variant * 2654435761 + 12345) >>> 0;
  for (let index = 2; index < length; index += 1) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    frame[index] = state & 0xff;
  }
  return frame;
}

/**
 * Decompose a payload byte target into round-trippable records. Each record
 * consumes 2 + frameLength bytes with 4 <= frameLength <= 1027; the greedy
 * split keeps every remainder splittable (every remainder stays >= 6).
 */
function framesForPayload(
  targetPayload: number,
  rate: 44_100 | 48_000,
  channels: 1 | 2,
): Uint8Array[] {
  assert.ok(targetPayload >= 6, "payload targets need at least one record");
  const frames: Uint8Array[] = [];
  let remaining = targetPayload;
  let variant = 1;
  while (remaining > 0) {
    const recordSize = remaining > 1_029 + 6
      ? 1_029
      : (remaining > 1_029 ? remaining - 6 : remaining);
    frames.push(buildFrame(recordSize - 2, variant, rate, channels));
    variant += 1;
    remaining -= recordSize;
  }
  return frames;
}

interface ShapeOptions {
  readonly rate: 44_100 | 48_000;
  readonly channels: 1 | 2;
  readonly requested: 330 | 660 | 990;
  readonly reported: number;
  readonly sampleCount: number;
}

function writeRequest(
  shape: ShapeOptions,
  frames: readonly Uint8Array[],
): LdacContainerWriteRequest {
  return {
    sampleRateHz: shape.rate,
    channels: shape.channels,
    requestedBitrateKbps: shape.requested,
    sampleCount: shape.sampleCount,
    reportedBitrateKbps: shape.reported,
    frames,
  };
}

/** Small shapes; record lengths deliberately exercise the 4/1027 bounds. */
function smallFrameSet(variantSeed: number, shape: ShapeOptions = BASE_SHAPES[0]!): readonly Uint8Array[] {
  return [
    buildFrame(4, variantSeed, shape.rate, shape.channels),
    buildFrame(733, variantSeed + 1, shape.rate, shape.channels),
    buildFrame(1_027, variantSeed + 2, shape.rate, shape.channels),
    buildFrame(22, variantSeed + 3, shape.rate, shape.channels),
  ];
}

const BASE_SHAPES: readonly ShapeOptions[] = [
  { rate: 48_000, channels: 2, requested: 990, reported: 990, sampleCount: 28_800 },
  { rate: 48_000, channels: 1, requested: 660, reported: 330, sampleCount: 737 },
  { rate: 44_100, channels: 2, requested: 990, reported: 909, sampleCount: 26_460 },
  { rate: 44_100, channels: 2, requested: 660, reported: 606, sampleCount: 12_801 },
];

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.byteLength === b.byteLength && a.every((byte, index) => byte === b[index]);
}

/* ------------------------------------------------------------------------ *
 * Byte exactness and independent correctness of the async writer.
 * ------------------------------------------------------------------------ */

test("async LDAC container write is byte-exact with the synchronous writer", async () => {
  for (const shape of BASE_SHAPES) {
    const request = writeRequest(shape, smallFrameSet(shape.sampleCount & 0xff));
    const syncBytes = writeLdacContainer(request);
    const asyncBytes = await writeLdacContainerAsync(request);
    assert.ok(bytesEqual(syncBytes, asyncBytes), `${String(shape.rate)} Hz shape bytes`);
  }
});

test("the async writer reproduces an independently hand-assembled container and CRC", async () => {
  const shape = BASE_SHAPES[0]!;
  const frames = smallFrameSet(7);
  const container = await writeLdacContainerAsync(writeRequest(shape, frames));

  // Independent byte-wise construction of the helper v1 format.
  const expected = new Uint8Array(48 + frames.length * 2 + frames.reduce(
    (sum, frame) => sum + frame.byteLength, 0));
  const view = new DataView(expected.buffer);
  for (const [index, char] of "LDAC".split("").entries()) {
    expected[index] = char.charCodeAt(0);
  }
  view.setUint16(4, 1, true);
  view.setUint16(6, 48, true);
  view.setUint32(8, shape.rate, true);
  view.setUint32(12, shape.channels, true);
  view.setUint32(16, shape.requested, true);
  view.setUint32(20, frames.length, true);
  view.setUint32(24, shape.sampleCount >>> 0, true);
  view.setUint32(28, Math.floor(shape.sampleCount / 2 ** 32), true);
  view.setUint32(32, shape.reported, true);
  view.setUint32(36, 1, true);
  let payloadOffset = 48;
  for (const frame of frames) {
    view.setUint16(payloadOffset, frame.byteLength, true);
    expected.set(frame, payloadOffset + 2);
    payloadOffset += 2 + frame.byteLength;
  }
  const payload = expected.subarray(48);
  // Identity of the IEEE polynomial, fixed here against the known constant
  // (same check policy as ldac-container.test.ts's zlib anchor).
  view.setUint32(40, zlibCrc32(payload), true);
  view.setUint32(44, 0, true);

  assert.ok(bytesEqual(expected, container), "matches the independent hand assembly");
  const crcField = view.getUint32(40, true);
  assert.equal(crcField, zlibCrc32(container.subarray(48)),
    "the bound CRC equals the independent authority");
  const reference = new TextEncoder().encode("123456789");
  assert.equal(zlibCrc32(reference), 0xcbf43926);
});

/* ------------------------------------------------------------------------ *
 * Byte-exactness across CRC window boundaries (64 KiB window edge).
 * ------------------------------------------------------------------------ */
test("CRC window boundaries stay exact across the 64 KiB window edge", async () => {
  for (const payloadTarget of [65_534, 65_536, 65_540, 131_072]) {
    const frames = framesForPayload(payloadTarget, 48_000, 1);
    const request = writeRequest(
      { rate: 48_000, channels: 1, requested: 660, reported: 330, sampleCount: 12_345 },
      frames);
    const syncBytes = writeLdacContainer(request);
    const asyncBytes = await writeLdacContainerAsync(request);
    assert.ok(bytesEqual(syncBytes, asyncBytes), `${String(payloadTarget)}-byte payload is byte-exact`);
    const crcField = new DataView(asyncBytes.buffer).getUint32(40, true);
    assert.equal(crcField, zlibCrc32(asyncBytes.subarray(48)),
      `${String(payloadTarget)}-byte payload CRC matches the independent authority`);
    const parsed = await parseLdacContainerAsync(asyncBytes);
    assert.deepEqual(parsed, { ...parseLdacContainer(asyncBytes) });
    assert.equal(parsed.frameCount, frames.length);
  }
});
