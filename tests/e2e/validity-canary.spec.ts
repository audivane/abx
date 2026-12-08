import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { CanaryMaterialReport, LevelMeasurement, PreparedArtifact } from "@codec-abx/contracts";

import {
  buildCanaryMaterial,
  chooseWav,
  collectPageErrors,
  configure,
  downloadCanaryWav,
  downloadJson,
  downloadWav,
  expectNoRemoteOrUpload,
  inspectWav,
  makePcm16Wav,
  measureDelivered,
  openLab,
  pcmPayload,
  prepare,
  sha256,
} from "./fixtures.js";

function expectLevelMatch(
  actual: LevelMeasurement,
  expected: LevelMeasurement,
  tolerance: number,
  label: string,
): void {
  expect(actual.status, `${label} status`).toBe(expected.status);
  if (actual.status === "finite" && expected.status === "finite") {
    expect(Math.abs(actual.value - expected.value), `${label} numeric error`)
      .toBeLessThanOrEqual(tolerance);
  }
}

function expectCanaryReportParity(
  actual: PreparedArtifact["canary"],
  expected: CanaryMaterialReport,
): void {
  if (!actual) throw new Error("test: artifact canary material is missing");
  const report = actual.report;
  expect(report.policy).toBe("delivered-canary-v1");
  expect(report.status).toBe(expected.status);
  expect(report.usable).toBe(expected.usable);
  expect(report.minimumResidualDb).toBe(expected.minimumResidualDb);
  expectLevelMatch(report.depthDb, expected.depthDb, 1e-9, "canary depth");
  expect(report.cutoffHz).toBe(expected.cutoffHz);
  expect(report.frequencyGrid).toBe(expected.frequencyGrid);
  expect(report.drive).toBe(expected.drive);
  expect(report.clipLevel).toBe(expected.clipLevel);
  expect(report.sampleRate).toBe(expected.sampleRate);
  expect(report.channels).toBe(expected.channels);
  expect(report.frames).toBe(expected.frames);
}

async function prepareCanary(
  page: Page,
  options: {
    readonly a: "noop_passthrough" | "opus";
    readonly b: "noop_passthrough" | "opus";
    readonly bitrateB?: number;
    readonly mode: "native" | "force_48k";
  },
): Promise<{ artifact: PreparedArtifact; exported: Awaited<ReturnType<typeof downloadJson>> }> {
  await configure(page, {
    a: options.a,
    b: options.b,
    ...(options.bitrateB === undefined ? {} : { bitrateB: options.bitrateB }),
    mode: options.mode,
    policy: "aligned-gain-matched-v1",
    canary: true,
  });
  await prepare(page);
  const exported = await downloadJson(page);
  return { artifact: exported.artifact, exported };
}

async function assertCanaryMaterialAgainstReference(
  page: Page,
  artifact: PreparedArtifact,
  finalA: Uint8Array,
): Promise<void> {
  const canary = artifact.canary;
  if (!canary?.audio) throw new Error("test: usable canary material is missing");
  const pristine = await downloadCanaryWav(page, "pristine");
  const degraded = await downloadCanaryWav(page, "degraded");
  expect(sha256(pristine)).toBe(canary.audio.pristine.wavSha256);
  expect(sha256(degraded)).toBe(canary.audio.degraded.wavSha256);

  const finalAFacts = inspectWav(finalA);
  const pristineFacts = inspectWav(pristine);
  const degradedFacts = inspectWav(degraded);
  for (const facts of [pristineFacts, degradedFacts]) {
    expect(facts.sampleRate).toBe(canary.report.sampleRate);
    expect(facts.channels).toBe(canary.report.channels);
    expect(facts.frames).toBe(canary.report.frames);
  }
  expect(pristineFacts.sampleRate).toBe(finalAFacts.sampleRate);
  expect(pristineFacts.channels).toBe(finalAFacts.channels);
  expect(pristineFacts.frames).toBe(finalAFacts.frames);
  expect(pcmPayload(pristine)).toEqual(pcmPayload(finalA));

  const reference = await buildCanaryMaterial(finalA);
  expect(reference.schema).toBe("codec-abx-validity-canary-shared-v1");
  expectCanaryReportParity(artifact.canary, reference.canary);
  expect(pcmPayload(pristine)).toEqual(pcmPayload(reference.pristineBytes));
  expect(pcmPayload(degraded)).toEqual(pcmPayload(reference.degradedBytes));
  expect(reference.pristine.sha256).toBe(sha256(reference.pristineBytes));
  expect(reference.degraded.sha256).toBe(sha256(reference.degradedBytes));

  const independent = await measureDelivered(pristine, degraded);
  expect(independent.a.frames).toBeGreaterThanOrEqual(0.4 * canary.report.sampleRate);
  expect(canary.report.frames).toBeGreaterThanOrEqual(0.4 * canary.report.sampleRate);
  expectLevelMatch(
    independent.nullDepth.depthDb,
    canary.report.depthDb,
    1e-9,
    "independently measured canary depth",
  );
}

test("real WASM canary material matches the shared policy and independent measurement across layouts and rates", async ({
  page,
  baseURL,
}) => {
  const errors = collectPageErrors(page);
  const guard = await openLab(page, new URL(baseURL!).origin);
  const cases = [
    {
      name: "canary-mono-44100-rounded-cutoff.wav",
      bytes: makePcm16Wav({ sampleRate: 44100, channels: 1, seconds: 22197 / 44100 }),
      a: "noop_passthrough", b: "noop_passthrough", mode: "native",
      expectedRate: 44100, expectedChannels: 1, expectedFrames: 22197,
    },
    {
      name: "canary-antiphase-stereo-48000.wav",
      bytes: makePcm16Wav({
        sampleRate: 48000, channels: 2, seconds: 0.6, antiPhase: true, amplitude: 0.3,
      }),
      a: "noop_passthrough", b: "opus", bitrateB: 96, mode: "native",
      expectedRate: 48000, expectedChannels: 2,
    },
    {
      name: "canary-force48-stereo.wav",
      bytes: makePcm16Wav({ sampleRate: 44100, channels: 2, seconds: 0.5 }),
      a: "noop_passthrough", b: "opus", bitrateB: 64, mode: "force_48k",
      expectedRate: 48000, expectedChannels: 2,
    },
    {
      name: "canary-mono-96000.wav",
      bytes: makePcm16Wav({ sampleRate: 96000, channels: 1, seconds: 0.6 }),
      a: "noop_passthrough", b: "opus", bitrateB: 64, mode: "native",
      expectedRate: 96000, expectedChannels: 1,
    },
  ] as const;

  for (const entry of cases) {
    await chooseWav(page, entry.name, entry.bytes);
    const { artifact, exported } = await prepareCanary(page, {
      a: entry.a, b: entry.b, mode: entry.mode,
      ...("bitrateB" in entry ? { bitrateB: entry.bitrateB } : {}),
    });
    expect(artifact.request.canaryEnabled).toBe(true);
    if ("expectedFrames" in entry) {
      expect(artifact.a.delivered.frames).toBe(entry.expectedFrames);
    }
    const canary = artifact.canary;
    if (!canary?.audio) throw new Error(`test: ${entry.name} did not serve usable canary material`);
    expect(canary.report.status).toBe("usable");
    expect(canary.report.usable).toBe(true);
    expect(canary.report.policy).toBe("delivered-canary-v1");
    expect(canary.report.frequencyGrid).toBe("numpy-rfftfreq-v1");
    expect(canary.report.cutoffHz).toBe(3000);
    expect(canary.report.drive).toBe(10);
    expect(canary.report.clipLevel).toBe(0.45);
    expect(canary.report.sampleRate).toBe(entry.expectedRate);
    expect(canary.report.channels).toBe(entry.expectedChannels);
    expect(canary.report.frames).toBe(artifact.a.delivered.frames);
    expect(canary.audio.pristine).toMatchObject({
      sampleRate: entry.expectedRate,
      channels: entry.expectedChannels,
      frames: artifact.a.delivered.frames,
    });
    expect(canary.audio.degraded).toMatchObject({
      sampleRate: entry.expectedRate,
      channels: entry.expectedChannels,
      frames: artifact.a.delivered.frames,
    });
    expect(exported.canary).toEqual(canary);
    expect(exported.scientificStatus).toMatchObject({
      nullGateEvaluated: true,
      canaryMaterialChecked: true,
      canaryMaterialGenerated: true,
      canaryAudioRetained: true,
      canaryMaterialUsable: true,
      listenerCalibrationRun: false,
      listenerCalibrationTrial: "not-run",
      scoringRun: false,
      canaryGates: false,
      scoredAbxRun: false,
    });

    const finalA = await downloadWav(page, "a");
    await assertCanaryMaterialAgainstReference(page, artifact, finalA);
    await expect(page.locator(".canary")).toContainText("usable");
    await expect(page.locator(".canary")).toContainText("numpy-rfftfreq-v1");
    await expect(page.locator(".canary")).toContainText("Pristine WAV SHA-256");
    await expect(page.getByRole("button", { name: "Download canary WAV pristine" }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: "Download canary WAV degraded" }))
      .toBeVisible();
    expect(JSON.stringify(exported)).not.toContain("Infinity");
    expect(JSON.stringify(exported)).not.toContain("NaN");
  }

  expectNoRemoteOrUpload(guard);
  expect(errors).toEqual([]);
});

