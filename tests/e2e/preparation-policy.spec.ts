import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import type {
  DeliveredPairMeasurements,
  LevelMeasurement,
  PairPreparationReport,
  PreparedArtifact,
} from "@codec-abx/contracts";

import { chooseWav, collectPageErrors, configure, downloadJson, downloadWav, expectNoRemoteOrUpload, inspectWav, makePcm16Wav, measureDelivered, openLab, pcmPayload, prepare, prepareDelivered, sha256, type PreparationResult } from "./fixtures.js";

const PROBE_SAMPLES = 240_000;

function policyMaxLag(rate: number): number {
  return Math.floor(0.1 * rate);
}

function expectLevelMatch(
  actual: LevelMeasurement,
  expected: LevelMeasurement,
  tolerance: number,
  label: string,
): void {
  expect(actual.status, `${label} status`).toBe(expected.status);
  expect(actual.reason === null, `${label} reason nullity`).toBe(expected.reason === null);
  if (actual.status === "finite" && expected.status === "finite") {
    expect(Math.abs(actual.value - expected.value), `${label} numeric error`)
      .toBeLessThanOrEqual(tolerance);
  }
}

function expectDeliveredParity(
  actual: DeliveredPairMeasurements,
  expected: DeliveredPairMeasurements,
): void {
  expect(actual.policy).toBe("delivered-pcm-measurements-v1");
  expect(expected.policy).toBe("delivered-pcm-measurements-v1");
  expect(actual.alignment).toMatchObject({
    lagSamples: expected.alignment.lagSamples,
    status: expected.alignment.status,
    maxLagSamples: expected.alignment.maxLagSamples,
    probeSamples: expected.alignment.probeSamples,
  });
  expect(Math.abs(actual.alignment.confidence - expected.alignment.confidence))
    .toBeLessThanOrEqual(1e-9);
  for (const side of ["a", "b"] as const) {
    expect(actual[side].sampleRate).toBe(expected[side].sampleRate);
    expect(actual[side].channels).toBe(expected[side].channels);
    expect(actual[side].frames).toBe(expected[side].frames);
    expectLevelMatch(actual[side].integratedLufs, expected[side].integratedLufs,
      1e-5, `${side} integrated loudness`);
    expectLevelMatch(actual[side].samplePeakDbfs, expected[side].samplePeakDbfs,
      1e-9, `${side} sample peak`);
  }
  expectLevelMatch(actual.loudnessDeltaDb, expected.loudnessDeltaDb, 1e-5,
    "loudness delta");
  expect(actual.nullDepth.basis).toBe(expected.nullDepth.basis);
  expect(actual.nullDepth.comparedFrames).toBe(expected.nullDepth.comparedFrames);
  expectLevelMatch(actual.nullDepth.depthDb, expected.nullDepth.depthDb, 1e-9,
    "null depth");
}

function expectPreparationReportParity(
  actual: PairPreparationReport,
  expected: PreparationResult["report"],
): void {
  expect(actual.policy).toBe("aligned-gain-matched-v1");
  expect(expected.policy).toBe("aligned-gain-matched-v1");
  expect(actual.targetLufs).toBe(-16);
  expect(expected.targetLufs).toBe(-16);
  expect(actual.minimumDurationSeconds).toBe(0.4);
  expect(actual.minimumDurationSeconds).toBe(expected.minimumDurationSeconds);
  expect(actual.maxLagSeconds).toBe(0.1);
  expect(actual.maxLagSeconds).toBe(expected.maxLagSeconds);
  expect(actual.alignment).toMatchObject({
    lagSamples: expected.alignment.lagSamples,
    status: expected.alignment.status,
    maxLagSamples: expected.alignment.maxLagSamples,
    probeSamples: expected.alignment.probeSamples,
    inputFramesA: expected.alignment.inputFramesA,
    inputFramesB: expected.alignment.inputFramesB,
    startFrameA: expected.alignment.startFrameA,
    startFrameB: expected.alignment.startFrameB,
    outputFrames: expected.alignment.outputFrames,
  });
  expect(Math.abs(actual.alignment.confidence - expected.alignment.confidence))
    .toBeLessThanOrEqual(1e-9);
  expectLevelMatch(actual.loudness.preA, expected.loudness.preA, 1e-5,
    "pre-gain loudness A");
  expectLevelMatch(actual.loudness.preB, expected.loudness.preB, 1e-5,
    "pre-gain loudness B");
  expect(Math.abs(actual.loudness.gainADb - expected.loudness.gainADb))
    .toBeLessThanOrEqual(1e-9);
  expect(Math.abs(actual.loudness.gainBDb - expected.loudness.gainBDb))
    .toBeLessThanOrEqual(1e-9);
  expect(Math.abs(actual.loudness.commonTrimDb - expected.loudness.commonTrimDb))
    .toBeLessThanOrEqual(1e-9);
  expect(actual.peakCeiling).toBeCloseTo(expected.peakCeiling, 15);
  expect(actual.serialization).toMatchObject({
    format: "pcm16-le",
    rounding: "floor",
    floorBiasCodeSteps: 2 ** -17,
    dither: false,
  });
}

async function rawCodecPair(
  page: Page,
  options: {
    readonly a: "noop_passthrough" | "opus";
    readonly b: "noop_passthrough" | "opus";
    readonly bitrateB?: number;
    readonly mode: "native" | "force_48k";
  },
): Promise<{
  readonly artifact: PreparedArtifact;
  readonly aBytes: Uint8Array;
  readonly bBytes: Uint8Array;
}> {
  await configure(page, {
    a: options.a,
    b: options.b,
    ...(options.bitrateB === undefined ? {} : { bitrateB: options.bitrateB }),
    mode: options.mode,
    policy: "codec-probe-only",
  });
  await prepare(page);
  const exported = await downloadJson(page);
  const aBytes = await downloadWav(page, "a");
  const bBytes = await downloadWav(page, "b");
  return { artifact: exported.artifact, aBytes, bBytes };
}

async function prepareCorrected(
  page: Page,
  options: {
    readonly a: "noop_passthrough" | "opus";
    readonly b: "noop_passthrough" | "opus";
    readonly bitrateB?: number;
    readonly mode: "native" | "force_48k";
  },
): Promise<{
  readonly artifact: PreparedArtifact;
  readonly aBytes: Uint8Array;
  readonly bBytes: Uint8Array;
  readonly exported: Awaited<ReturnType<typeof downloadJson>>;
}> {
  await configure(page, {
    a: options.a,
    b: options.b,
    ...(options.bitrateB === undefined ? {} : { bitrateB: options.bitrateB }),
    mode: options.mode,
    policy: "aligned-gain-matched-v1",
  });
  await prepare(page);
  const exported = await downloadJson(page);
  const aBytes = await downloadWav(page, "a");
  const bBytes = await downloadWav(page, "b");
  return { artifact: exported.artifact, aBytes, bBytes, exported };
}

function requirePreparation(artifact: PreparedArtifact): PairPreparationReport {
  const preparation = artifact.preparation;
  if (!preparation) throw new Error("test: prepared artifact is missing its report");
  return preparation;
}

test("corrected mono native matches the shared preparation policy on the same decoded raw pair and remeasures final bytes", async ({
  page,
  baseURL,
}) => {
  const errors = collectPageErrors(page);
  const guard = await openLab(page, new URL(baseURL!).origin);
  const fixture = makePcm16Wav({ sampleRate: 44100, channels: 1, seconds: 1 });
  await chooseWav(page, "policy-mono-44100.wav", fixture);

  const raw = await rawCodecPair(page, {
    a: "noop_passthrough", b: "opus", bitrateB: 128, mode: "native",
  });
  expect(raw.artifact.engine.preparationPolicy).toBe("codec-probe-only");
  expect(raw.artifact.request.preparationPolicy).toBeUndefined();
  expect(raw.artifact.preparation).toBeUndefined();

  const corrected = await prepareCorrected(page, {
    a: "noop_passthrough", b: "opus", bitrateB: 128, mode: "native",
  });
  const artifact = corrected.artifact;
  const preparation = requirePreparation(artifact);
  expect(artifact.request.preparationPolicy).toBe("aligned-gain-matched-v1");
  expect(artifact.engine.preparationPolicy).toBe("aligned-gain-matched-v1");
  expect(artifact.engine.supportedPreparationPolicies).toEqual([
    "codec-probe-only",
    "aligned-gain-matched-v1",
  ]);

  const reference = await prepareDelivered(raw.aBytes, raw.bBytes);
  expect(reference.schema).toBe("codec-abx-preparation-shared-v1");
  expectPreparationReportParity(preparation, reference.report);

  expect(pcmPayload(corrected.aBytes)).toEqual(pcmPayload(reference.aPrepared));
  expect(pcmPayload(corrected.bBytes)).toEqual(pcmPayload(reference.bPrepared));

  for (const side of ["a", "b"] as const) {
    const bytes = side === "a" ? corrected.aBytes : corrected.bBytes;
    const facts = inspectWav(bytes);
    const track = artifact[side];
    expect(facts.sampleRate).toBe(44100);
    expect(facts.channels).toBe(1);
    expect(facts.frames).toBe(preparation.alignment.outputFrames);
    expect(track.delivered).toEqual({
      sampleRate: facts.sampleRate,
      channels: facts.channels,
      frames: facts.frames,
      wavSha256: sha256(bytes),
    });
    expect(track.delivered.frames).toBe(reference.report.alignment.outputFrames);
  }
  // Bitrate provenance remains the codec-stage duration, not the cropped length.
  expect(artifact.b.actualBitrateKbps).toBe(raw.artifact.b.actualBitrateKbps);
  expect(artifact.b.encodedSampleRate).toBe(48000);

  const finalMeasurements = await measureDelivered(corrected.aBytes, corrected.bBytes, {
    maxLagSamples: policyMaxLag(44100),
    probeSamples: PROBE_SAMPLES,
  });
  if (!artifact.measurements.delivered) throw new Error("test: delivered measurement missing");
  expectDeliveredParity(artifact.measurements.delivered, finalMeasurements);
  expectDeliveredParity(finalMeasurements, reference.delivered);

  const status = corrected.exported.scientificStatus;
  expect(corrected.exported.schema).toBe("codec-abx-browser-diagnostic-v4");
  expect(status.preparationPolicyExecuted).toBe(true);
  expect(status.alignmentApplied).toBe(preparation.alignment.lagSamples !== 0);
  expect(status.normalizationApplied).toBe(
    Math.abs(preparation.loudness.gainADb) > 1e-9 ||
      Math.abs(preparation.loudness.gainBDb) > 1e-9,
  );
  expect(status.gainMatchingApplied).toBe(
    Math.abs(preparation.loudness.gainADb - preparation.loudness.gainBDb) > 1e-9,
  );
  expect(status.commonPeakTrimApplied).toBe(preparation.loudness.commonTrimDb > 1e-9);
  expect(status.canaryGates).toBe(false);
  expect(status.scoredAbxRun).toBe(false);
  expect(corrected.exported.deliveredMeasurements).toEqual(artifact.measurements.delivered);
  expect(corrected.exported.preparation).toEqual(preparation);
  const serialized = JSON.stringify(corrected.exported);
  expect(serialized).not.toContain("Infinity");
  expect(serialized).not.toContain("NaN");

  await expect(page.locator(".measurements")).toContainText("Timing difference");
  await expect(page.locator(".measurements")).toContainText("Null depth");
  await expect(page.locator(".evidence-audio pre")).toHaveCount(0);

  console.log("[preparation observation] mono 44.1k: " + JSON.stringify({
    lag: preparation.alignment.lagSamples,
    status: preparation.alignment.status,
    outputFrames: preparation.alignment.outputFrames,
    gainADb: preparation.loudness.gainADb,
    gainBDb: preparation.loudness.gainBDb,
    commonTrimDb: preparation.loudness.commonTrimDb,
    residualLag: artifact.measurements.delivered.alignment.lagSamples,
    null: artifact.measurements.delivered.nullDepth.depthDb.status,
  }));
  expectNoRemoteOrUpload(guard);
  expect(errors).toEqual([]);
});

