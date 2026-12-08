import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { chooseWav, collectPageErrors, configure, downloadJson, downloadWav, expectNoRemoteOrUpload, inspectWav, makePcm16Wav, openLab, prepare, sampleAt } from "./fixtures.js";

async function origin(page: Page, baseURL: string | undefined): Promise<string> {
  const resolved = baseURL ?? page.url();
  return new URL(resolved).origin;
}

test("anti-phase stereo is preserved by PCM passthrough and Opus stays stereo", async ({
  page,
  baseURL,
}) => {
  const errors = collectPageErrors(page);
  const guard = await openLab(page, await origin(page, baseURL));
  const fixture = makePcm16Wav({
    sampleRate: 48000,
    channels: 2,
    seconds: 0.5,
    antiPhase: true,
  });
  await chooseWav(page, "anti-phase-stereo-48000.wav", fixture);
  await configure(page, { a: "noop_passthrough", b: "opus", bitrateB: 96, mode: "native" });

  const elapsed = await prepare(page);
  console.log(`[observation] anti-phase stereo 48k preparation: ${elapsed} ms`);
  const { artifact } = await downloadJson(page);

  expect(artifact.a.delivered.sampleRate).toBe(48000);
  expect(artifact.a.delivered.channels).toBe(2);
  expect(artifact.a.delivered.frames).toBe(24000);
  expect(artifact.b.delivered.sampleRate).toBe(48000);
  expect(artifact.b.delivered.channels).toBe(2);
  expect(Math.abs(artifact.b.delivered.frames - 24000)).toBeLessThanOrEqual(1);
  expect(artifact.b.encodedSampleRate).toBe(48000);

  const aBytes = await downloadWav(page, "a");
  const aFacts = inspectWav(aBytes);
  expect(aFacts.channels).toBe(2);
  expect(aFacts.frames).toBe(24000);
  let antiPhasePairs = 0;
  for (let frame = 100; frame < 200; frame += 1) {
    const left = sampleAt(aBytes, aFacts, frame, 0);
    const right = sampleAt(aBytes, aFacts, frame, 1);
    if (left !== 0) {
      expect(right).toBe(-left);
      antiPhasePairs += 1;
    }
  }
  expect(antiPhasePairs).toBeGreaterThan(90);

  const bBytes = await downloadWav(page, "b");
  const bFacts = inspectWav(bBytes);
  expect(bFacts.channels).toBe(2);
  let antiPhaseProducts = 0;
  for (let frame = 100; frame < 200; frame += 1) {
    antiPhaseProducts +=
      sampleAt(bBytes, bFacts, frame, 0) * sampleAt(bBytes, bFacts, frame, 1);
  }
  expect(antiPhaseProducts).toBeLessThan(0);

  expectNoRemoteOrUpload(guard);
  expect(errors).toEqual([]);
});

