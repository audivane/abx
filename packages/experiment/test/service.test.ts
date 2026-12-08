import assert from "node:assert/strict";
import test from "node:test";

import type { ExperimentPlan, PlaybackLabel } from "@codec-abx/contracts";
import { verifyReveal, xSourceForIndex } from "../src/commitment.js";
import { ExperimentService, ExperimentServiceError } from "../src/index.js";
import type { ArtifactReaders } from "../src/runtime/validation.js";
import { FIXTURE_SECRET, FIXTURE_SWAPS, buildArtifact, correctDisplay, deterministicOptions, makeReaders, type BuiltArtifact } from "./fixtures.js";

const PLAN_FIXED: ExperimentPlan = Object.freeze({
  version: 1,
  plannedTrials: 8,
  alpha: 0.05,
  labelMode: "fixed",
  calibrationEnabled: false,
});

function plan(overrides: Partial<ExperimentPlan> = {}): ExperimentPlan {
  return { ...PLAN_FIXED, ...overrides };
}

async function configured(
  built: BuiltArtifact = buildArtifact(),
  options: {
    readonly plan?: ExperimentPlan;
    readonly readers?: ArtifactReaders;
    readonly seams?: ReturnType<typeof deterministicOptions>;
  } = {},
): Promise<{
  readonly service: ExperimentService;
  readonly seams: ReturnType<typeof deterministicOptions>;
  readonly built: BuiltArtifact;
}> {
  const seams = options.seams ?? deterministicOptions();
  const service = new ExperimentService(seams);
  await service.configure(options.plan ?? PLAN_FIXED);
  await service.bindPrepared(built.artifact, options.readers ?? makeReaders(built));
  return { service, seams, built };
}

async function expectCode(
  operation: Promise<unknown>,
  code: string,
): Promise<ExperimentServiceError> {
  try {
    await operation;
  } catch (error) {
    assert.ok(error instanceof ExperimentServiceError, `expected service error, got ${String(error)}`);
    assert.equal(error.code, code, error.message);
    return error;
  }
  assert.fail(`expected operation to reject with ${code}`);
}

function audioEquals(buffer: ArrayBuffer, expected: Uint8Array): void {
  assert.deepEqual(new Uint8Array(buffer), new Uint8Array(expected));
}

async function readLabel(
  service: ExperimentService,
  token: string,
  label: PlaybackLabel,
): Promise<ArrayBuffer> {
  return service.readAudio(token, label);
}

function sourceSideBytes(built: BuiltArtifact, side: "A" | "B"): Uint8Array {
  return side === "A" ? built.bytes.a : built.bytes.b;
}

test("fixed perfect scoring uses one private mapping for bytes and scoring", async () => {
  const built = buildArtifact();
  const seams = deterministicOptions();
  const { service } = await configured(built, { seams });

  for (let index = 1; index <= 8; index += 1) {
    const trial = await service.nextTrial();
    assert.equal(trial.trialIndex, index);
    assert.equal(trial.kind, "scored");
    const x = await xSourceForIndex(FIXTURE_SECRET, index);
    const a = await readLabel(service, trial.token, "A");
    const b = await readLabel(service, trial.token, "B");
    const xAudio = await readLabel(service, trial.token, "X");
    audioEquals(a, sourceSideBytes(built, "A"));
    audioEquals(b, sourceSideBytes(built, "B"));
    audioEquals(xAudio, sourceSideBytes(built, x));
    const receipt = await service.answer(trial.token, correctDisplay(x, false));
    assert.equal(receipt.correct, true);
    const snapshot = await service.snapshot();
    assert.equal(snapshot.lastAnswer?.token, receipt.token);
    assert.deepEqual(snapshot.lastAnswer, receipt);
    assert.equal(snapshot.pendingTrial, null);
  }

  const final = await service.snapshot();
  assert.equal(final.lifecycle, "completed");
  assert.equal(final.statistics.scoredTrials, 8);
  assert.equal(final.statistics.correctTrials, 8);
  assert.equal(final.statistics.isFinal, true);
  assert.equal(final.statistics.significant, true);
  assert.equal(final.statistics.significantVerdict, true);
  assert.equal(final.statistics.requiredCorrect, 7);
  await expectCode(service.nextTrial(), "run-closed");

  const exported = await service.export();
  assert.equal(exported.reveal.redacted, false);
  assert.equal(exported.reveal.verifiable, true);
  assert.equal(exported.reveal.xSequence.length, 8);
  assert.ok(exported.reveal.secretHex);
  assert.equal(
    await verifyReveal(
      exported.reveal.secretHex!,
      exported.reveal.commitment,
      exported.reveal.xSequence,
    ),
    true,
  );
});

test("blind-swapped perfect scoring and audio mapping stay aligned", async () => {
  const built = buildArtifact();
  const seams = deterministicOptions({ swaps: FIXTURE_SWAPS });
  const { service } = await configured(built, {
    seams,
    plan: plan({ labelMode: "blind_random" }),
  });

  for (let index = 1; index <= 8; index += 1) {
    const trial = await service.nextTrial();
    const x = await xSourceForIndex(FIXTURE_SECRET, index);
    const swap = FIXTURE_SWAPS[index - 1] ?? false;
    const aDisplaySource = swap ? "B" : "A";
    const bDisplaySource = swap ? "A" : "B";
    audioEquals(await readLabel(service, trial.token, "A"), sourceSideBytes(built, aDisplaySource));
    audioEquals(await readLabel(service, trial.token, "B"), sourceSideBytes(built, bDisplaySource));
    audioEquals(await readLabel(service, trial.token, "X"), sourceSideBytes(built, x));
    const receipt = await service.answer(trial.token, correctDisplay(x, swap));
    assert.equal(receipt.correct, true);
  }
  const final = await service.snapshot();
  assert.equal(final.statistics.correctTrials, 8);
  assert.equal(final.statistics.significantVerdict, true);
});

// ── Deterministic lifecycle trace ─────────────────────────────────────────────

