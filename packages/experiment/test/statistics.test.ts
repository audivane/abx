import assert from "node:assert/strict";
import test from "node:test";

import { CI_DECIMALS, CI_ABS_TOLERANCE, P_VALUE_ABS_TOLERANCE, binomialCi, isSignificant, minCorrectForSignificance, oneTailedPValue } from "../src/statistics.js";

function closeTo(actual: number, expected: number, tolerance: number): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test("published ABX tables agree within 1e-12", () => {
  const expected: ReadonlyArray<readonly [number, number, number]> = [
    [8, 7, 0.03515625],
    [8, 8, 0.00390625],
    [10, 8, 0.0546875],
    [10, 9, 0.0107421875],
    [13, 10, 0.046142578125],
    [16, 12, 0.0384063720703125],
    [16, 13, 0.0106353759765625],
    [20, 15, 0.020694732666015625],
    [25, 18, 0.021642625331878662],
    [10, 10, 0.0009765625],
    [1, 1, 0.5],
    [2, 2, 0.25],
  ];
  for (const [n, k, value] of expected) {
    closeTo(oneTailedPValue(n, k), value, P_VALUE_ABS_TOLERANCE);
  }
});

test("thresholds are the smallest strictly passing count", () => {
  const expected: ReadonlyArray<readonly [number, number | null]> = [
    [0, null],
    [1, null],
    [2, null],
    [3, null],
    [5, 5],
    [8, 7],
    [10, 9],
    [13, 10],
    [20, 15],
    [60, 37],
  ];
  for (const [n, threshold] of expected) {
    assert.equal(minCorrectForSignificance(n), threshold, `n=${n}`);
    if (threshold !== null) {
      assert.equal(isSignificant(n, threshold), true);
      assert.equal(isSignificant(n, threshold - 1), false);
    }
  }
  for (let n = 3; n <= 60; n += 1) {
    const threshold = minCorrectForSignificance(n);
    if (threshold === null) {
      continue;
    }
    assert.equal(isSignificant(n, threshold), true);
    assert.equal(isSignificant(n, threshold - 1), false);
  }
  assert.equal(minCorrectForSignificance(1), null);
  assert.equal(minCorrectForSignificance(2), null);
});

test("Clopper-Pearson intervals match known values and endpoints", () => {
  const expected: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [0, 0, 0.95, 0, 1],
    [1, 0, 0.95, 0, 0.975],
    [1, 1, 0.95, 0.025, 1],
    [10, 0, 0.95, 0, 0.308497],
    [10, 10, 0.95, 0.691503, 1],
    [10, 7, 0.95, 0.347547, 0.93326],
    [10, 7, 0.9, 0.393376, 0.912736],
    [16, 13, 0.95, 0.543543, 0.959526],
  ];
  for (const [n, k, confidence, lower, upper] of expected) {
    const interval = binomialCi(n, k, confidence);
    closeTo(interval[0], lower, CI_ABS_TOLERANCE);
    closeTo(interval[1], upper, CI_ABS_TOLERANCE);
    assert.ok(interval[0] >= 0 && interval[0] <= interval[1] && interval[1] <= 1);
    assert.match(String(interval[0]), new RegExp(`^\\d+(\\.\\d{0,${CI_DECIMALS}})?$`));
    assert.match(String(interval[1]), new RegExp(`^\\d+(\\.\\d{0,${CI_DECIMALS}})?$`));
  }

  assert.deepEqual(binomialCi(1, 0), [0, 0.975]);
  assert.deepEqual(binomialCi(1, 1), [0.025, 1]);
  assert.deepEqual(binomialCi(10, 10), [0.691503, 1]);
  assert.deepEqual(binomialCi(16, 13), [0.543543, 0.959526]);
  assert.deepEqual(binomialCi(0, 0), [0, 1]);
});

