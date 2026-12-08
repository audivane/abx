import assert from "node:assert/strict";
import test from "node:test";

import type { PlaybackLoop } from "@codec-abx/contracts";

import { positionForLoop } from "../src/timeline.js";

function loop(startSeconds: number, endSeconds: number): PlaybackLoop {
  return { enabled: true, startSeconds, endSeconds };
}

test("loop positions wrap exactly at [start, end)", () => {
  const region = loop(0.2, 0.5);
  assert.equal(positionForLoop(0.2, region, 1), 0.2);
  assert.equal(positionForLoop(0.499, region, 1), 0.499);
  assert.equal(positionForLoop(0.5, region, 1), 0.2);
  assert.ok(Math.abs(positionForLoop(0.8, region, 1) - 0.2) < 1e-12);
  assert.ok(Math.abs(positionForLoop(0.1, region, 1) - 0.4) < 1e-12);
});

