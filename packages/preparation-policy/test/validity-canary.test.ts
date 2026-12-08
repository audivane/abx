import assert from "node:assert/strict";
import { test } from "node:test";

import type { LevelMeasurement, PreparationRequest } from "@codec-abx/contracts";
import { createFftPlan } from "@codec-abx/measurements/fft";

import { evaluateCanaryDepth, evaluateNullGate } from "../src/index.js";

const finite = (value: number): LevelMeasurement => ({
  status: "finite", value, reason: null,
});
const negativeInfinity = (reason = "exact null"): LevelMeasurement => ({
  status: "negative-infinity", value: null, reason,
});
const undefinedLevel = (reason = "silent reference"): LevelMeasurement => ({
  status: "undefined", value: null, reason,
});
const unavailable = (reason = "not measured"): LevelMeasurement => ({
  status: "unavailable", value: null, reason,
});

// ---------------------------------------------------------------------------
// Arbitrary-length FFT kernel
// ---------------------------------------------------------------------------

function naiveDft(re: Float64Array, im: Float64Array, inverse: boolean): {
  re: Float64Array;
  im: Float64Array;
} {
  const n = re.length;
  const outRe = new Float64Array(n);
  const outIm = new Float64Array(n);
  const sign = inverse ? 1 : -1;
  for (let k = 0; k < n; k += 1) {
    let sumRe = 0;
    let sumIm = 0;
    for (let index = 0; index < n; index += 1) {
      const angle = (sign * 2 * Math.PI * k * index) / n;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const xr = re[index] ?? 0;
      const xi = im[index] ?? 0;
      sumRe += xr * c - xi * s;
      sumIm += xr * s + xi * c;
    }
    outRe[k] = inverse ? sumRe / n : sumRe;
    outIm[k] = inverse ? sumIm / n : sumIm;
  }
  return { re: outRe, im: outIm };
}

test("arbitrary-N FFT matches a direct DFT for odd, even and power-of-two lengths", () => {
  let maximumError = 0;
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 15, 16, 17, 31, 32, 33, 64, 65, 100, 127]) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let index = 0; index < n; index += 1) {
      re[index] = Math.sin(index * 0.37) + 0.2 * Math.cos(index * 0.11);
      im[index] = 0.3 * Math.sin(index * 0.23) - 0.1;
    }
    const expected = naiveDft(re, im, false);
    const plan = createFftPlan(n);
    const actualRe = new Float64Array(re);
    const actualIm = new Float64Array(im);
    plan.transform(actualRe, actualIm, false);
    for (let index = 0; index < n; index += 1) {
      const error = Math.max(
        Math.abs((actualRe[index] ?? 0) - (expected.re[index] ?? 0)),
        Math.abs((actualIm[index] ?? 0) - (expected.im[index] ?? 0)),
      );
      maximumError = Math.max(maximumError, error);
      assert.ok(error <= 1e-8, `n=${n} bin ${index} error ${error}`);
    }
    plan.transform(actualRe, actualIm, true);
    for (let index = 0; index < n; index += 1) {
      assert.ok(Math.abs((actualRe[index] ?? 0) - (re[index] ?? 0)) <= 1e-10,
        `n=${n} roundtrip re ${index}`);
      assert.ok(Math.abs((actualIm[index] ?? 0) - (im[index] ?? 0)) <= 1e-10,
        `n=${n} roundtrip im ${index}`);
    }
  }
  assert.ok(maximumError <= 1e-8);
});

// ---------------------------------------------------------------------------
// Null gate and canary depth decisions
// ---------------------------------------------------------------------------

const identicalRequest: PreparationRequest = {
  version: 1,
  preparationPolicy: "aligned-gain-matched-v1",
  sampleRateMode: "native",
  a: { codecId: "opus", bitrateKbps: 128 },
  b: { codecId: "opus", bitrateKbps: 128 },
};
const differentBitrate: PreparationRequest = {
  ...identicalRequest,
  b: { codecId: "opus", bitrateKbps: 96 },
};
const differentCodec: PreparationRequest = {
  ...identicalRequest,
  b: { codecId: "aac", bitrateKbps: 128 },
};
const noopRequest: PreparationRequest = {
  ...identicalRequest,
  a: { codecId: "noop_passthrough", bitrateKbps: 0 },
  b: { codecId: "noop_passthrough", bitrateKbps: 0 },
};

test("null gate decisions follow the strict -60 dB floor and applicability rules", async (t) => {
  const cases: ReadonlyArray<readonly [
    string,
    PreparationRequest,
    LevelMeasurement,
    "passed" | "failed" | "not-applicable",
  ]> = [
    ["identical_finite_at_floor", identicalRequest, finite(-60), "passed"],
    ["identical_finite_above_floor", identicalRequest, finite(-60 + 1e-12), "failed"],
    ["identical_finite_below_floor", identicalRequest, finite(-60 - 1e-12), "passed"],
    ["identical_exact_null", identicalRequest, negativeInfinity(), "passed"],
    ["identical_undefined", identicalRequest, undefinedLevel(), "failed"],
    ["identical_unavailable", identicalRequest, unavailable(), "failed"],
    ["different_bitrate_shallow", differentBitrate, finite(-0.5), "not-applicable"],
    ["different_codec_shallow", differentCodec, finite(-0.5), "not-applicable"],
    ["same_noop_exact", noopRequest, negativeInfinity("exact digital null"), "passed"],
    ["identical_64_finite", identicalRequest, finite(-64), "passed"],
  ];
  for (const [id, request, level, status] of cases) {
    await t.test(id, () => {
      const before = JSON.stringify(request);
      const result = evaluateNullGate(request, level);
      assert.equal(result.policy, "identical-pipeline-null-v1");
      assert.equal(result.expectedIdentical, status !== "not-applicable");
      assert.equal(result.thresholdDb, -60);
      assert.equal(result.status, status);
      assert.ok(result.reason.length > 0);
      assert.deepEqual(result.depthDb, level);
      assert.equal(JSON.stringify(request), before, "request must not be mutated");
    });
  }
});

test("canary depth decisions are strict at -30 dB and reject non-finite levels", async (t) => {
  const cases: ReadonlyArray<readonly [string, LevelMeasurement, boolean]> = [
    ["deeper_than_floor", finite(-31), false],
    ["floor_representation", finite(-30), false],
    ["just_below_floor", finite(-30.001), false],
    ["just_above_floor", finite(-29.999), true],
    ["clearly_above", finite(-2), true],
    ["exact_null", negativeInfinity(), false],
    ["silence", undefinedLevel(), false],
    ["unavailable", unavailable(), false],
  ];
  for (const [id, level, usable] of cases) {
    await t.test(id, () => {
      const result = evaluateCanaryDepth(level);
      assert.equal(result.status, usable ? "usable" : "not-usable");
      assert.equal(result.usable, usable);
      assert.equal(result.minimumResidualDb, -30);
      assert.ok(result.reason.length > 0);
      assert.deepEqual(result.depthDb, level);
    });
  }
});

