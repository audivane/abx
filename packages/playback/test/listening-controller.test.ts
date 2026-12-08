import assert from "node:assert/strict";
import { test } from "node:test";

import type { AnswerReceipt, ExperimentExport, ExperimentPlan, ExperimentSnapshot, PlaybackLabel, PlaybackLoop, PlaybackOutputState, PlaybackSnapshot, PreparedArtifact, PublicTrial, TrialPlayer } from "@codec-abx/contracts";

import {
  ListeningController,
  type ListeningClient,
  type ListeningReaders,
  type ListeningRuntimeFailure,
} from "../../../apps/client/src/listening/controller.js";

type Mutable<T> = {
  -readonly [K in keyof T]: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? Mutable<T[K]>
      : T[K];
};

type MutableSnapshot = Mutable<ExperimentSnapshot>;

const PLAN: ExperimentPlan = Object.freeze({
  version: 1,
  plannedTrials: 4,
  alpha: 0.05,
  labelMode: "blind_random",
  calibrationEnabled: true,
});

const ARTIFACT = {
  id: "artifact-1",
  request: {
    version: 1,
    preparationPolicy: "aligned-gain-matched-v1",
    canaryEnabled: true,
    sampleRateMode: "native",
    a: { codecId: "noop_passthrough", bitrateKbps: 0 },
    b: { codecId: "opus", bitrateKbps: 128 },
  },
  engine: {
    engineId: "engine",
    location: "browser-local",
    build: "build",
    codecs: [],
    channels: [1, 2],
    maxInputBytes: 256 * 1024 * 1024,
    maxDurationSeconds: 600,
    preparationPolicy: "aligned-gain-matched-v1",
    limitations: [],
  },
  sourceSha256: "1".repeat(64),
  a: {
    requested: { codecId: "noop_passthrough", bitrateKbps: 0 },
    encoder: "pcm",
    decoder: "pcm",
    actualBitrateKbps: null,
    encodedSampleRate: 48_000,
    delivered: { sampleRate: 48_000, channels: 1, frames: 24_000, wavSha256: "2".repeat(64) },
  },
  b: {
    requested: { codecId: "opus", bitrateKbps: 128 },
    encoder: "libopus",
    decoder: "libopus",
    actualBitrateKbps: 128,
    encodedSampleRate: 48_000,
    delivered: { sampleRate: 48_000, channels: 1, frames: 24_000, wavSha256: "3".repeat(64) },
  },
  elapsedMs: 1,
  measurements: {
    policy: "delivered-pcm-measurements-v1",
    alignmentLagSamples: 0,
    alignmentConfidence: 0,
    loudnessDeltaDb: 0,
    nullDepthDb: -40,
    notes: [],
    delivered: {
      policy: "delivered-pcm-measurements-v1",
      alignment: { lagSamples: 0, confidence: 0, maxLagSamples: 4800, probeSamples: 240_000, status: "no-evidence" },
      a: {
        sampleRate: 48_000,
        channels: 1,
        frames: 24_000,
        integratedLufs: { status: "finite", value: -16, reason: null },
        samplePeakDbfs: { status: "finite", value: -12, reason: null },
      },
      b: {
        sampleRate: 48_000,
        channels: 1,
        frames: 24_000,
        integratedLufs: { status: "finite", value: -16, reason: null },
        samplePeakDbfs: { status: "finite", value: -12, reason: null },
      },
      loudnessDeltaDb: { status: "finite", value: 0, reason: null },
      nullDepth: { basis: "residual-aligned", comparedFrames: 24_000, depthDb: { status: "finite", value: -40, reason: null } },
      notes: [],
    },
  },
  preparation: {
    policy: "aligned-gain-matched-v1",
    targetLufs: -16,
    minimumDurationSeconds: 0.4,
    maxLagSeconds: 0.1,
    peakCeiling: 0.98,
    alignment: {
      lagSamples: 0,
      confidence: 0,
      maxLagSamples: 4800,
      probeSamples: 240_000,
      status: "no-evidence",
      inputFramesA: 24_000,
      inputFramesB: 24_000,
      startFrameA: 0,
      startFrameB: 0,
      outputFrames: 24_000,
    },
    loudness: {
      preA: { status: "finite", value: -16, reason: null },
      preB: { status: "finite", value: -16, reason: null },
      gainADb: 0,
      gainBDb: 0,
      commonTrimDb: 0,
    },
    serialization: { format: "pcm16-le", rounding: "floor", floorBiasCodeSteps: 2 ** -17, dither: false },
    notes: [],
  },
  validity: {
    policy: "delivered-validity-v2",
    nullGate: {
      policy: "identical-pipeline-null-v1",
      status: "not-applicable",
      expectedIdentical: false,
      thresholdDb: -60,
      depthDb: { status: "finite", value: -40, reason: null },
      reason: "test fixture",
    },
    preparationGate: {
      policy: "preparation-validity-v2",
      status: "passed",
      classification: "same-polarity-unique",
      reason: "test fixture",
      constants: {
        minAcRmsFullScale: 1 / 32768,
        invertedMinConfidence: 0.5,
        invertedMargin: 0.25,
        sameMinConfidence: 0.5,
        peakValueTolerance: 0.01,
      },
      evidence: {
        acRmsFullScaleA: 0.1,
        acRmsFullScaleB: 0.1,
        acRmsCodeStepsA: 3276.8,
        acRmsCodeStepsB: 3276.8,
        sameConfidence: 0.99,
        sameLagSamples: 0,
        invertedConfidence: 0.01,
        invertedLagSamples: 0,
        chosenPolarity: "same",
        chosenLagSamples: 0,
        chosenConfidence: 0.99,
        searchMinLagSamples: -4800,
        searchMaxLagSamples: 4800,
        distinctPositivePeaksWithinTolerance: 1,
      },
      disclosure: null,
      notes: [],
    },
    notes: [],
  },
  canary: {
    report: {
      policy: "delivered-canary-v1",
      status: "usable",
      usable: true,
      minimumResidualDb: -30,
      depthDb: { status: "finite", value: -20, reason: null },
      reason: "test fixture",
      cutoffHz: 3000,
      frequencyGrid: "numpy-rfftfreq-v1",
      drive: 10,
      clipLevel: 0.45,
      sampleRate: 48_000,
      channels: 1,
      frames: 24_000,
      notes: [],
    },
    audio: {
      pristine: { sampleRate: 48_000, channels: 1, frames: 24_000, wavSha256: "4".repeat(64) },
      degraded: { sampleRate: 48_000, channels: 1, frames: 24_000, wavSha256: "5".repeat(64) },
    },
  },
  disclosures: [],
  purpose: "diagnostic-only",
} as unknown as PreparedArtifact;

function statistics(plan: ExperimentPlan, correct: number, scored: number): ExperimentSnapshot["statistics"] {
  return {
    scoredTrials: scored,
    correctTrials: correct,
    plannedTrials: plan.plannedTrials,
    requiredCorrect: plan.plannedTrials,
    pValue: 0.5 ** scored,
    ability: null,
    abilityCi95: [0.1, 0.9],
    significant: false,
    isFinal: false,
    significantVerdict: false,
  };
}

function baseSnapshot(plan: ExperimentPlan = PLAN): ExperimentSnapshot {
  return {
    version: 1,
    runId: "run-1",
    authority: "local-self-test",
    lifecycle: "configured",
    plan: { ...plan },
    lockedAtUtc: null,
    commitment: "a".repeat(64),
    prepared: null,
    pendingTrial: null,
    lastAnswer: null,
    gates: {
      nullStatus: "not-measured",
      preparationStatus: "not-measured",
      preparationClassification: null,
      preparationReason: null,
      preparationDisclosure: null,
      calibrationStatus: plan.calibrationEnabled ? "pending" : "not-configured",
      reasons: [],
    },
    statistics: statistics(plan, 0, 0),
    sealedReason: null,
    limitations: ["local custody test"],
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

interface Behavior {
  configureError?: unknown;
  bindError?: unknown;
  bindCommits?: boolean;
  snapshotError?: unknown;
  nextError?: unknown;
  onAnswer?: (token: string, answer: "A" | "B") => Promise<AnswerReceipt> | AnswerReceipt;
  answerError?: unknown;
  answerCommits?: boolean;
}

class FakeClient implements ListeningClient {
  snapshotData: MutableSnapshot = baseSnapshot() as MutableSnapshot;
  plan: ExperimentPlan = PLAN;
  configureCalls = 0;
  bindCalls = 0;
  nextCalls = 0;
  answerCalls: { token: string; answer: "A" | "B" }[] = [];
  resetCalls = 0;
  disposeCalls = 0;
  sealed = false;
  behavior: Behavior = {};
  fatalListener: ((failure: ListeningRuntimeFailure) => void) | null = null;
  fatalSubscribes = 0;
  fatalUnsubscribes = 0;
  #sequence = 0;

  onFatal(listener: (failure: ListeningRuntimeFailure) => void): () => void {
    this.fatalSubscribes += 1;
    this.fatalListener = listener;
    return () => {
      this.fatalUnsubscribes += 1;
      if (this.fatalListener === listener) this.fatalListener = null;
    };
  }

  emitFatal(failure: ListeningRuntimeFailure): void {
    this.fatalListener?.(failure);
  }

  async configure(plan: ExperimentPlan): Promise<ExperimentSnapshot> {
    this.configureCalls += 1;
    if (this.behavior.configureError) throw this.behavior.configureError;
    this.plan = clone(plan);
    this.snapshotData.plan = clone(plan);
    this.snapshotData.gates.calibrationStatus = plan.calibrationEnabled
      ? "pending"
      : "not-configured";
    this.snapshotData.statistics = statistics(plan, 0, 0);
    return clone(this.snapshotData) as ExperimentSnapshot;
  }

  async bindPrepared(artifact: PreparedArtifact): Promise<ExperimentSnapshot> {
    this.bindCalls += 1;
    if (this.behavior.bindError) {
      if (this.behavior.bindCommits) this.#commitPrepared(artifact);
      throw this.behavior.bindError;
    }
    this.#commitPrepared(artifact);
    return clone(this.snapshotData) as ExperimentSnapshot;
  }

  #commitPrepared(artifact: PreparedArtifact): void {
    this.snapshotData.prepared = {
      artifactId: artifact.id,
      aWavSha256: artifact.a.delivered.wavSha256,
      bWavSha256: artifact.b.delivered.wavSha256,
      sourceSha256: artifact.sourceSha256,
      engineId: artifact.engine.engineId,
      engineBuild: artifact.engine.build,
      request: clone(artifact.request),
      preparationLocation: artifact.engine.location,
    };
    const preparationGate = artifact.validity?.policy === "delivered-validity-v2"
      ? artifact.validity.preparationGate
      : null;
    this.snapshotData.gates = {
      nullStatus: artifact.validity?.nullGate.status === "passed" ? "passed" : "not-applicable",
      preparationStatus: preparationGate?.status ?? "not-measured",
      preparationClassification: preparationGate?.classification ?? null,
      preparationReason: preparationGate?.reason ?? null,
      preparationDisclosure: preparationGate?.disclosure ?? null,
      calibrationStatus: this.plan.calibrationEnabled ? "pending" : "not-configured",
      reasons: [],
    };
  }

  async snapshot(): Promise<ExperimentSnapshot> {
    if (this.behavior.snapshotError) throw this.behavior.snapshotError;
    return clone(this.snapshotData) as ExperimentSnapshot;
  }

  async nextTrial(): Promise<PublicTrial> {
    this.nextCalls += 1;
    if (this.behavior.nextError) throw this.behavior.nextError;
    this.#sequence += 1;
    const trial: PublicTrial = {
      runId: this.snapshotData.runId,
      token: `token-${this.#sequence}`,
      trialIndex: this.nextCalls,
      kind: this.plan.calibrationEnabled && this.nextCalls === 1 ? "calibration" : "scored",
    };
    this.snapshotData.pendingTrial = trial;
    this.snapshotData.lifecycle = "running";
    this.snapshotData.lockedAtUtc = "2026-01-01T00:00:00.000Z";
    return clone(trial);
  }

  async answer(token: string, answer: "A" | "B"): Promise<AnswerReceipt> {
    this.answerCalls.push({ token, answer });
    if (this.behavior.answerError) {
      const error = this.behavior.answerError;
      this.behavior.answerError = undefined;
      if (this.behavior.answerCommits) this.#commitAnswer(token, answer);
      throw error;
    }
    if (this.behavior.onAnswer) return await this.behavior.onAnswer(token, answer);
    return this.#commitAnswer(token, answer);
  }

  #commitAnswer(token: string, answer: "A" | "B"): AnswerReceipt {
    const pending = this.snapshotData.pendingTrial;
    if (pending === null || pending.token !== token) throw new Error("fake: wrong token");
    const receipt: AnswerReceipt = {
      runId: pending.runId,
      token,
      trialIndex: pending.trialIndex,
      kind: pending.kind,
      answer,
      correct: true,
      answeredAtUtc: "2026-01-01T00:00:01.000Z",
    };
    this.snapshotData.lastAnswer = receipt;
    this.snapshotData.gates.calibrationStatus = pending.kind === "calibration"
      ? "passed"
      : this.snapshotData.gates.calibrationStatus;
    const scored = this.snapshotData.statistics.scoredTrials + (pending.kind === "scored" ? 1 : 0);
    const correct = this.snapshotData.statistics.correctTrials + (pending.kind === "scored" ? 1 : 0);
    this.snapshotData.statistics = statistics(this.plan, correct, scored);
    this.snapshotData.statistics.isFinal = this.plan.plannedTrials !== null &&
      scored >= this.plan.plannedTrials;
    if (this.snapshotData.statistics.isFinal) this.snapshotData.lifecycle = "completed";
    return receipt;
  }

  async readAudio(): Promise<ArrayBuffer> {
    return new ArrayBuffer(8);
  }

  async seal(): Promise<ExperimentSnapshot> {
    this.sealed = true;
    this.snapshotData.lifecycle = "sealed";
    this.snapshotData.sealedReason = "test";
    return clone(this.snapshotData) as ExperimentSnapshot;
  }

  async reset(): Promise<ExperimentSnapshot> {
    this.resetCalls += 1;
    const prepared = this.snapshotData.prepared;
    this.snapshotData = baseSnapshot(this.plan) as MutableSnapshot;
    this.snapshotData.runId = `run-${this.resetCalls + 1}`;
    this.snapshotData.prepared = prepared;
    this.snapshotData.gates = {
      nullStatus: "passed",
      preparationStatus: "passed",
      preparationClassification: "same-polarity-unique",
      preparationReason: "test fixture",
      preparationDisclosure: null,
      calibrationStatus: this.plan.calibrationEnabled ? "pending" : "not-configured",
      reasons: [],
    };
    this.#sequence = 0;
    this.nextCalls = 0;
    return clone(this.snapshotData) as ExperimentSnapshot;
  }

  async export(): Promise<ExperimentExport> {
    return {
      schema: "codec-abx-experiment-v1",
      snapshot: clone(this.snapshotData),
      trials: [],
      reveal: {
        commitment: this.snapshotData.commitment,
        secretHex: null,
        xSequence: [],
        redacted: true,
        verifiable: true,
      },
    };
  }

  dispose(): Promise<void> {
    this.disposeCalls += 1;
    return Promise.resolve();
  }
}

const EMPTY_PLAYBACK: PlaybackSnapshot = {
  phase: "empty",
  trial: null,
  playing: false,
  selected: "X",
  positionSeconds: 0,
  durationSeconds: 0,
  loop: { enabled: false, startSeconds: 0, endSeconds: 0 },
  deliveredSampleRate: null,
  outputSampleRate: null,
  channels: null,
  error: null,
};

const OUTPUT: PlaybackOutputState = {
  support: "supported",
  canRequest: true,
  devices: [
    { deviceId: "", label: "System default output" },
    { deviceId: "device-secret-1", label: "Listener speaker" },
  ],
  pending: null,
  requestedDeviceId: null,
  selectedDeviceId: null,
  observedDeviceId: "",
  change: "none",
  error: null,
};

class FakePlayer implements TrialPlayer {
  current: PlaybackSnapshot = { ...EMPTY_PLAYBACK, output: structuredClone(OUTPUT) };
  output: PlaybackOutputState = structuredClone(OUTPUT);
  loadCalls: PublicTrial[] = [];
  playCalls = 0;
  pauseCalls = 0;
  resetCalls = 0;
  disposeCalls = 0;
  refreshOutputCalls = 0;
  requestOutputCalls = 0;
  selectOutputCalls: string[] = [];
  failOutputSelection = false;
  failNextLoad = false;
  deferNextLoad = false;
  #deferred: ((snapshot: PlaybackSnapshot) => void) | null = null;
  #deferredReject: ((error: unknown) => void) | null = null;
  #deferredGeneration = 0;
  #deferredContinuation = false;
  #listeners = new Set<(snapshot: PlaybackSnapshot) => void>();
  #loop: PlaybackLoop = { enabled: false, startSeconds: 0, endSeconds: 0 };
  #generation = 0;

  async loadTrial(
    trial: PublicTrial,
    _read?: unknown,
    options: { readonly carryPrevious?: boolean } = {},
  ): Promise<PlaybackSnapshot> {
    this.loadCalls.push(trial);
    const generation = ++this.#generation;
    const continuation = options.carryPrevious === true;
    if (this.deferNextLoad) {
      this.deferNextLoad = false;
      this.#deferredGeneration = generation;
      this.#deferredContinuation = continuation;
      this.current = { ...this.current, phase: "loading", trial };
      this.#emit();
      return await new Promise<PlaybackSnapshot>((resolve, reject) => {
        this.#deferred = (snapshot) => resolve(snapshot);
        this.#deferredReject = reject;
      });
    }
    if (this.failNextLoad) {
      this.failNextLoad = false;
      this.current = {
        ...this.current,
        phase: "error",
        trial,
        playing: continuation ? this.current.playing : false,
        selectionRequired: continuation,
        carryingPreviousTrial: continuation ? this.current.playing : false,
        error: "test load failure",
        output: structuredClone(this.output),
      };
      this.#emit();
      return this.current;
    }
    const sounding = continuation && this.current.playing;
    this.current = {
      ...EMPTY_PLAYBACK,
      phase: "ready",
      trial,
      selected: this.current.selected,
      playing: sounding,
      selectionRequired: continuation,
      carryingPreviousTrial: sounding,
      durationSeconds: 1,
      loop: this.#loop,
      output: structuredClone(this.output),
    };
    this.#emit();
    return this.current;
  }

  async refreshOutputDevices(): Promise<PlaybackSnapshot> {
    this.refreshOutputCalls += 1;
    this.#publishOutput({ pending: null, error: null });
    return this.snapshot();
  }

  async selectOutputDevice(deviceId: string): Promise<PlaybackSnapshot> {
    this.selectOutputCalls.push(deviceId);
    if (this.failOutputSelection) {
      this.#publishOutput({
        pending: null,
        requestedDeviceId: deviceId,
        error: "output-device-unavailable: the requested output device is not available",
      });
      return this.snapshot();
    }
    this.#publishOutput({
      pending: null,
      requestedDeviceId: deviceId,
      selectedDeviceId: deviceId,
      observedDeviceId: deviceId,
      change: "none",
      error: null,
    });
    return this.snapshot();
  }

  async requestOutputDevice(): Promise<PlaybackSnapshot> {
    this.requestOutputCalls += 1;
    this.#publishOutput({
      pending: null,
      requestedDeviceId: "device-secret-1",
      selectedDeviceId: "device-secret-1",
      observedDeviceId: "device-secret-1",
      change: "none",
      error: null,
    });
    return this.snapshot();
  }

  changeOutputRoute(change: "changed" | "lost"): void {
    this.#publishOutput({ change });
  }

  finishOutputRefresh(): void {
    this.#publishOutput({ pending: null });
  }

  #publishOutput(patch: Partial<PlaybackOutputState>): void {
    this.output = structuredClone({ ...this.output, ...patch });
    this.current = { ...this.current, output: structuredClone(this.output) };
    this.#emit();
  }

  releaseDeferred(): void {
    const resolve = this.#deferred;
    this.#deferred = null;
    this.#deferredReject = null;
    if (resolve) {
      if (this.#deferredGeneration !== this.#generation) {
        resolve(this.current);
        return;
      }
      const trial = this.current.trial;
      const sounding = this.#deferredContinuation && this.current.playing;
      const snapshot: PlaybackSnapshot = {
        ...EMPTY_PLAYBACK,
        phase: "ready",
        trial,
        playing: sounding,
        selectionRequired: this.#deferredContinuation,
        carryingPreviousTrial: sounding,
        durationSeconds: 1,
        output: structuredClone(this.output),
      };
      this.#deferredContinuation = false;
      this.current = snapshot;
      this.#emit();
      resolve(snapshot);
    }
  }

  rejectDeferred(error: unknown): void {
    const reject = this.#deferredReject;
    this.#deferred = null;
    this.#deferredReject = null;
    reject?.(error);
  }

  async play(): Promise<PlaybackSnapshot> {
    this.playCalls += 1;
    this.current = { ...this.current, playing: true };
    this.#emit();
    return this.current;
  }

  pause(): PlaybackSnapshot {
    this.pauseCalls += 1;
    this.current = {
      ...this.current,
      playing: false,
      carryingPreviousTrial: false,
    };
    this.#emit();
    return this.current;
  }

  select(label: PlaybackLabel): PlaybackSnapshot {
    this.current = {
      ...this.current,
      selected: label,
      selectionRequired: false,
      carryingPreviousTrial: false,
    };
    this.#emit();
    return this.current;
  }

  seek(positionSeconds: number): PlaybackSnapshot {
    this.current = { ...this.current, positionSeconds };
    this.#emit();
    return this.current;
  }

  setLoop(loop: PlaybackLoop): PlaybackSnapshot {
    this.#loop = loop;
    this.current = { ...this.current, loop };
    this.#emit();
    return this.current;
  }

  snapshot(): PlaybackSnapshot {
    return { ...this.current };
  }

  subscribe(listener: (snapshot: PlaybackSnapshot) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  reset(): PlaybackSnapshot {
    this.resetCalls += 1;
    this.#generation += 1;
    this.output = structuredClone({ ...this.output, pending: null, change: "none", error: null });
    this.current = { ...EMPTY_PLAYBACK, output: structuredClone(this.output) };
    this.#emit();
    return this.current;
  }

  dispose(): Promise<void> {
    this.disposeCalls += 1;
    return Promise.resolve();
  }

  #emit(): void {
    for (const listener of [...this.#listeners]) listener({ ...this.current });
  }
}

const READERS: ListeningReaders = {
  readAudio: () => Promise.resolve(new ArrayBuffer(0)),
};

function makeController(): {
  client: FakeClient;
  player: FakePlayer;
  controller: ListeningController;
} {
  const client = new FakeClient();
  const player = new FakePlayer();
  const controller = new ListeningController({
    createClient: () => client,
    createPlayer: () => player,
  });
  return { client, player, controller };
}

test("a route change after the plan lock pauses immediately and blocks Play/Next/answers until Reset", async () => {
  const { client, player, controller } = makeController();
  await controller.prepareSession(PLAN, ARTIFACT, READERS);
  await controller.start();
  await controller.play();
  assert.equal(controller.state.playback?.playing, true);
  const playCalls = player.playCalls;
  const pauseCalls = player.pauseCalls;

  player.changeOutputRoute("changed");
  assert.equal(controller.state.outputBlocked, true);
  assert.equal(controller.state.playback?.playing, false);
  assert.ok(player.pauseCalls > pauseCalls, "route change must pause synchronously");
  assert.equal(controller.state.error?.code, "output-route-changed");
  assert.equal(controller.state.error?.retry, "reset");
  await controller.refreshOutputDevices();
  assert.equal(controller.state.error?.code, "output-route-changed",
    "a refresh must not clear the route block");

  await controller.play();
  await controller.answer("A");
  await controller.next();
  assert.equal(player.playCalls, playCalls, "Play is blocked after a locked route change");
  assert.equal(client.answerCalls.length, 0);
  assert.equal(client.nextCalls, 1, "Next is blocked after a locked route change");

  await controller.reset();
  assert.equal(controller.state.outputBlocked, false);
  assert.equal(controller.state.error, null);
  await controller.start();
  const afterResetPlay = player.playCalls;
  await controller.play();
  assert.equal(player.playCalls, afterResetPlay + 1, "Reset explicitly restores playback control");
  assert.equal(controller.state.playback?.playing, true);
});

