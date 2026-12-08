import { expect, test } from "@playwright/test";
import type { DeliveredPairMeasurements, PairPreparationReport, PreparedArtifact,
  SingleStagePreparationRequest } from "@codec-abx/contracts";
import { openLab, pcmPayload, prepareDelivered, sha256 } from "./fixtures.js";

function makeWavFromSamples(samples: Float64Array, sampleRate: number): Uint8Array {
  const dataSize = samples.length * 2;
  const bytes = Buffer.alloc(44 + dataSize);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(36 + dataSize, 4);
  bytes.write("WAVE", 8, "ascii");
  bytes.write("fmt ", 12, "ascii");
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(sampleRate, 24);
  bytes.writeUInt32LE(sampleRate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36, "ascii");
  bytes.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.max(-32768, Math.min(32767,
      Math.round((samples[index] ?? 0) * 32767)));
    bytes.writeInt16LE(value, 44 + index * 2);
  }
  return new Uint8Array(bytes);
}

// This imports the real adapter through Vite's module server. Production UI
// behavior is covered separately; no test harness is shipped in the app bundle.
test("direct controlled worker fixture exercises nonzero lag crop and common trim against the shared TypeScript policy", async ({ page, baseURL }) => {
  await openLab(page, new URL(baseURL!).origin);
  const rate = 48000;
  const frames = Math.round(1.2 * rate);
  const source = new Float64Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    source[frame] = 0.02 * Math.sin((2 * Math.PI * 440 * frame) / rate) +
      0.015 * Math.sin((2 * Math.PI * 1234 * frame) / rate);
  }
  source[16000] = 0.9;
  source[16001] = -0.85;
  const delayed = new Float64Array(frames);
  for (let frame = 57; frame < frames; frame += 1) {
    delayed[frame] = (source[frame - 57] ?? 0) * 0.5;
  }
  const aBytes = makeWavFromSamples(source, rate);
  const bBytes = makeWavFromSamples(delayed, rate);
  const reference = await prepareDelivered(aBytes, bBytes);
  expect(reference.report.alignment.lagSamples).toBe(57);
  expect(reference.report.alignment.startFrameB).toBe(57);
  expect(reference.report.alignment.outputFrames).toBe(frames - 57);
  expect(reference.report.loudness.commonTrimDb).toBeGreaterThan(0);

  const moduleURL = `/@fs/${process.cwd()}/packages/engine-browser/src/measurement-worker.ts`;
  const result = await page.evaluate(async ({ url, wavURL, exportURL, a, b }) => {
    const { parsePcm16Wav, wavDescription } = await import(wavURL) as
      typeof import("../../packages/engine-browser/src/wav.js");
    const { buildDiagnosticExport } = await import(exportURL) as
      typeof import("../../apps/client/src/diagnostics.js");
    const decode = (base64: string): Uint8Array => Uint8Array.from(
      atob(base64), (character) => character.charCodeAt(0),
    );
    const digest = async (bytes: Uint8Array): Promise<string> => {
      const hash = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
      return [...new Uint8Array(hash)]
        .map((byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    const worker = new Worker(url, { type: "module" });
    try {
      return await new Promise<{
        report: PairPreparationReport;
        delivered: DeliveredPairMeasurements;
        aPcmSha: string;
        bPcmSha: string;
        aLayout: { sampleRate: number; channels: number; frames: number };
        bLayout: { sampleRate: number; channels: number; frames: number };
        exported: Record<string, unknown>;
      }>((resolve, reject) => {
        worker.addEventListener("error", (event) => {
          event.preventDefault();
          reject(new Error(event.message || "direct worker load failed"));
        });
        worker.addEventListener("messageerror", () => {
          reject(new Error("direct worker message could not be deserialized"));
        });
        worker.addEventListener("message", (event) => {
          const data = event.data as {
            type?: string;
            id?: string;
            message?: string;
            report?: PairPreparationReport;
            delivered?: DeliveredPairMeasurements;
            a?: ArrayBuffer;
            b?: ArrayBuffer;
          };
          if (data.type === "started") return;
          if (data.type === "error") {
            reject(new Error(data.message ?? "direct worker failed"));
            return;
          }
          if (data.type !== "prepare-result") return;
          void (async () => {
            if (!data.report || !data.delivered ||
                !(data.a instanceof ArrayBuffer) || !(data.b instanceof ArrayBuffer)) {
              throw new Error("test: malformed preparation worker result");
            }
            const aResult = new Uint8Array(data.a);
            const bResult = new Uint8Array(data.b);
            const aFacts = parsePcm16Wav(aResult);
            const bFacts = parsePcm16Wav(bResult);
            const aDelivered = wavDescription(aResult, await digest(aResult));
            const bDelivered = wavDescription(bResult, await digest(bResult));
            // Controlled decoded pair: this DTO exercises the real export
            // function without claiming it came from a codec-stage run.
            const artifact: PreparedArtifact = {
              id: "controlled-worker-crop", request,
              engine: { engineId: "controlled-worker-fixture", location: "browser-local",
                build: "controlled decoded PCM fixture", codecs: [], channels: [1],
                maxInputBytes: 16 * 1024 * 1024, maxDurationSeconds: 10,
                preparationPolicy: "aligned-gain-matched-v1", limitations: ["Test fixture"] },
              sourceSha256: await digest(decode(a)),
              a: { requested: request.a, encoder: "controlled-pcm", decoder: "controlled-pcm",
                actualBitrateKbps: null, encodedSampleRate: null, delivered: aDelivered },
              b: { requested: request.b, encoder: "controlled-pcm", decoder: "controlled-pcm",
                actualBitrateKbps: null, encodedSampleRate: null, delivered: bDelivered },
              elapsedMs: 0, preparation: data.report,
              measurements: { policy: "delivered-pcm-measurements-v1", delivered: data.delivered,
                alignmentLagSamples: data.delivered.alignment.lagSamples,
                alignmentConfidence: data.delivered.alignment.confidence,
                loudnessDeltaDb: null, nullDepthDb: null, notes: [] },
              disclosures: ["Controlled decoded pair, not a codec-stage artifact"],
              purpose: "diagnostic-only",
            };
            return {
              report: data.report, delivered: data.delivered,
              aPcmSha: await digest(aResult.subarray(aFacts.dataOffset, aFacts.dataOffset + aFacts.dataSize)),
              bPcmSha: await digest(bResult.subarray(bFacts.dataOffset, bFacts.dataOffset + bFacts.dataSize)),
              aLayout: { sampleRate: aFacts.sampleRate, channels: aFacts.channels, frames: aFacts.frames },
              bLayout: { sampleRate: bFacts.sampleRate, channels: bFacts.channels, frames: bFacts.frames },
              exported: buildDiagnosticExport(artifact, "2026-10-28T00:00:00Z"),
            };
          })().then(resolve, reject);
        });
        const aCopy = decode(a);
        const bCopy = decode(b);
        const request: SingleStagePreparationRequest = { version: 1, sampleRateMode: "native",
          preparationPolicy: "aligned-gain-matched-v1",
          a: { codecId: "noop_passthrough", bitrateKbps: 0 },
          b: { codecId: "noop_passthrough", bitrateKbps: 0 } };
        worker.postMessage({
          type: "prepare",
          id: "controlled-worker-crop",
          a: aCopy.buffer,
          b: bCopy.buffer,
          request,
        }, [aCopy.buffer, bCopy.buffer]);
      });
    } finally {
      worker.terminate();
    }
  }, {
    url: moduleURL,
    wavURL: `/@fs/${process.cwd()}/packages/engine-browser/src/wav.ts`,
    exportURL: `/@fs/${process.cwd()}/apps/client/src/diagnostics.ts`,
    a: Buffer.from(aBytes).toString("base64"),
    b: Buffer.from(bBytes).toString("base64"),
  });

  expect(result.report).toMatchObject({
    policy: "aligned-gain-matched-v1",
    alignment: {
      lagSamples: reference.report.alignment.lagSamples,
      status: reference.report.alignment.status,
      startFrameB: reference.report.alignment.startFrameB,
      outputFrames: reference.report.alignment.outputFrames,
    },
  });
  expect(result.aPcmSha).toBe(sha256(pcmPayload(reference.aPrepared)));
  expect(result.bPcmSha).toBe(sha256(pcmPayload(reference.bPrepared)));
  expect(result.aLayout).toEqual({ sampleRate: rate, channels: 1, frames: frames - 57 });
  expect(result.bLayout).toEqual(result.aLayout);
  expect(result.exported.scientificStatus).toMatchObject({
    preparationPolicyExecuted: true, alignmentApplied: true, tailCropApplied: true,
    commonPeakTrimApplied: true, normalizationApplied: true, gainMatchingApplied: true,
    scoredAbxRun: false, canaryGates: false,
  });
  expect(result.exported.appliedOperations).toEqual({
    policy: "aligned-gain-matched-v1", appliedLagSamples: 57,
    alignmentStatus: result.report.alignment.status,
    alignmentConfidence: result.report.alignment.confidence,
    inputFramesA: frames, inputFramesB: frames,
    startFrameA: 0, startFrameB: 57, outputFrames: frames - 57,
    gainADb: result.report.loudness.gainADb, gainBDb: result.report.loudness.gainBDb,
    commonTrimDb: result.report.loudness.commonTrimDb,
  });
  expect(result.exported.preparation).toEqual(result.report);
  expect(result.exported.deliveredMeasurements).toEqual(result.delivered);
});

