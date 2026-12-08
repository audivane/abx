import assert from "node:assert/strict";
import test from "node:test";

import { assessPairRelation } from "@codec-abx/measurements";

import { evaluatePreparationGate } from "../src/index.js";

const SAMPLE_RATE = 48_000;

function lcg(seedValue: number, length: number, amplitude = 0.2): Float64Array {
  let seed = seedValue >>> 0;
  const output = new Float64Array(length);
  for (let index = 0; index < length; index += 1) {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    output[index] = (seed / 4_294_967_296 - 0.5) * amplitude;
  }
  return output;
}

function delayed(source: Float64Array, delay: number): Float64Array {
  const output = new Float64Array(source.length);
  for (let index = delay; index < source.length; index += 1) {
    output[index] = source[index - delay] ?? 0;
  }
  return output;
}

function pcm(channels: readonly Float64Array[]) {
  return { sampleRate: SAMPLE_RATE, channels };
}

test("constant .1/.125 DC fails as non-evidentiary", () => {
  const a = new Float64Array(28_800).fill(0.1);
  const b = new Float64Array(28_800).fill(0.125);
  const relation = assessPairRelation(pcm([a]), pcm([b]));
  assert.equal(relation.acRms.a.fullScale, 0);
  assert.equal(relation.acRms.b.fullScale, 0);

  const gate = evaluatePreparationGate(relation);
  assert.equal(gate.status, "failed");
  assert.equal(gate.classification, "non-evidentiary");
});

test("correct positive and negative broadband delays pass as same-polarity-unique", () => {
  const source = lcg(42, 4096);
  for (const [a, b, expectedLag] of [
    [source, delayed(source, 37), 37],
    [delayed(source, 40), source, -40],
  ] as const) {
    const relation = assessPairRelation(pcm([a]), pcm([b]), {
      maxLagSamples: 200,
      probeSamples: 4096,
    });
    assert.equal(relation.same.lagSamples, expectedLag);
    const gate = evaluatePreparationGate(relation);
    assert.equal(gate.status, "passed");
    assert.equal(gate.classification, "same-polarity-unique");
    assert.equal(gate.disclosure, null);
  }
});

test("periodic tones pass only with a mandatory no-unique-lag disclosure", () => {
  const frames = 28_800;
  const tone = new Float64Array(frames);
  for (let index = 0; index < frames; index += 1) {
    tone[index] = 0.4 * Math.sin((2 * Math.PI * 480 * index) / SAMPLE_RATE);
  }
  const relation = assessPairRelation(pcm([tone]), pcm([tone]), {
    maxLagSamples: 200,
    probeSamples: frames,
  });
  const gate = evaluatePreparationGate(relation);
  assert.equal(gate.status, "passed");
  assert.equal(gate.classification, "same-polarity-periodic-ambiguous");
  assert.ok(gate.disclosure?.includes("no unique lag"));
  assert.ok(gate.notes.some((note) => note.includes("no unique lag")));
  assert.ok(gate.evidence.distinctPositivePeaksWithinTolerance > 1);
});

