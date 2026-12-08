import assert from "node:assert/strict";
import test from "node:test";

import { commitSecret, secretToHex, verifyReveal, xSequence, xSourceForIndex } from "../src/commitment.js";

const RANGE_SECRET = Uint8Array.from({ length: 32 }, (_value, index) => index);
const RANGE_SECRET_HEX = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
const RANGE_COMMITMENT = "0b4c46b94585ba71112d7d4e7b7b0a6e7e05aa7c0ed7e7a3d2e1becc3a5d06a7";
const RANGE_SEQUENCE =
  "ABAAAABBAAABAAABBBBBBAAAAABABABBBAABAABA";

function labels(text: string): ("A" | "B")[] {
  return [...text] as ("A" | "B")[];
}

test("commitment and sequence match a known deterministic vector", async () => {
  assert.equal(secretToHex(RANGE_SECRET), RANGE_SECRET_HEX);
  assert.equal(await commitSecret(RANGE_SECRET), RANGE_COMMITMENT);
  const sequence = await xSequence(RANGE_SECRET, 40);
  assert.equal(sequence.join(""), RANGE_SEQUENCE);
  assert.equal(sequence.length, 40);
  assert.ok(sequence.every((label) => label === "A" || label === "B"));
  assert.equal(await xSourceForIndex(RANGE_SECRET, 1), "A");
  assert.equal(await xSourceForIndex(RANGE_SECRET, 2), "B");
});

test("verification rejects a tampered sequence even when the commitment matches", async () => {
  const expected = labels(RANGE_SEQUENCE);
  expected[12] = expected[12] === "A" ? "B" : "A";
  assert.equal(
    await verifyReveal(RANGE_SECRET_HEX, RANGE_COMMITMENT, expected),
    false,
  );
});

