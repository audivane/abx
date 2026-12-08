import assert from "node:assert/strict";
import test from "node:test";

import type { PlaybackLabel, TrialAudioReader } from "@codec-abx/contracts";

import { BrowserTrialPlayer } from "../src/player.js";
import { FakeAudioContext, bufferOf, makeWav } from "./fixtures.js";

const TRIAL = Object.freeze({
  runId: "run-output",
  token: "token-output",
  trialIndex: 1,
  kind: "scored" as const,
});

function reader(): TrialAudioReader {
  const bytes = makeWav({ seconds: 1, channels: 1, sampleRate: 48_000 });
  return async (_token: string, _label: PlaybackLabel) => bufferOf(bytes);
}

function device(deviceId: string, label: string): MediaDeviceInfo {
  return {
    kind: "audiooutput",
    deviceId,
    label,
    groupId: "",
    toJSON() {
      return { kind: "audiooutput", deviceId, label, groupId: "" };
    },
  } as unknown as MediaDeviceInfo;
}

interface MediaBehavior {
  devices?: readonly MediaDeviceInfo[];
  enumerateError?: unknown;
  selectError?: unknown;
  selectedDevice?: string;
  enumerateGate?: Promise<void>;
  selectGate?: Promise<void>;
  enumerations?: number;
  getUserMediaCalls?: number;
  listener?: ((type: string) => void) | null;
}

function mediaDevices(behavior: MediaBehavior = {}): {
  readonly media: Record<string, unknown>;
  readonly behavior: MediaBehavior;
} {
  const state = behavior;
  const media: Record<string, unknown> = {
    async enumerateDevices() {
      state.enumerations = (state.enumerations ?? 0) + 1;
      if (state.enumerateGate) await state.enumerateGate;
      if (state.enumerateError) throw state.enumerateError;
      return state.devices ?? [];
    },
    async getUserMedia() {
      state.getUserMediaCalls = (state.getUserMediaCalls ?? 0) + 1;
      throw new Error("test must not capture media");
    },
    addEventListener(type: string, listener: () => void) {
      if (type === "devicechange") state.listener = () => listener();
    },
    removeEventListener(type: string, listener: () => void) {
      if (type === "devicechange" && state.listener) state.listener = null;
      void listener;
    },
  };
  if (state.selectError !== undefined) {
    media.selectAudioOutput = async () => {
      throw state.selectError;
    };
  } else if (state.selectedDevice !== undefined) {
    media.selectAudioOutput = async () => {
      if (state.selectGate) await state.selectGate;
      return { deviceId: state.selectedDevice };
    };
  }
  return { media, behavior: state };
}

async function withMedia<T>(media: Record<string, unknown>, run: () => Promise<T>): Promise<T> {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    value: { mediaDevices: media },
    configurable: true,
  });
  try {
    return await run();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "navigator", descriptor);
    else delete (globalThis as { navigator?: unknown }).navigator;
  }
}

class FakeOutputContext extends FakeAudioContext {
  sinkId = "";
  readonly sinkCalls: string[] = [];
  setSinkError: unknown = null;
  setSinkGate: Promise<void> | null = null;
  readonly sinkListeners = new Set<() => void>();

  async setSinkId(sinkId: string): Promise<void> {
    this.sinkCalls.push(sinkId);
    if (this.setSinkGate) await this.setSinkGate;
    if (this.setSinkError) throw this.setSinkError;
    this.sinkId = sinkId;
  }

  addEventListener(type: string, listener: () => void): void {
    if (type === "sinkchange") this.sinkListeners.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    if (type === "sinkchange") this.sinkListeners.delete(listener);
  }

  dispatchSinkChange(next: string): void {
    this.sinkId = next;
    for (const listener of [...this.sinkListeners]) listener();
  }
}

function outputPlayer(context: FakeAudioContext): BrowserTrialPlayer {
  return new BrowserTrialPlayer({ audioContext: context.asBase() });
}

test("enumeration denial is unavailable, sanitised and never requests media permission", async () => {
  const { media, behavior } = mediaDevices({
    enumerateError: Object.assign(new Error("user denied for group secret-7"), {
      name: "NotAllowedError",
    }),
  });
  await withMedia(media, async () => {
    const context = new FakeOutputContext();
    const player = outputPlayer(context);
    const snapshot = await player.refreshOutputDevices();
    assert.equal(snapshot.output?.support, "unavailable");
    assert.match(snapshot.output?.error ?? "", /^output-enumeration-failed:/);
    assert.doesNotMatch(snapshot.output?.error ?? "", /secret-7/);
    assert.deepEqual(snapshot.output?.devices, []);
    assert.equal(behavior.getUserMediaCalls ?? 0, 0);
    await player.dispose();
  });
});

test("unsolicited sink changes pause synchronously, including a default-route change", async () => {
  const { media } = mediaDevices({
    devices: [device("", "Default output"), device("speaker-2", "Speaker two")],
  });
  await withMedia(media, async () => {
    const context = new FakeOutputContext();
    const player = outputPlayer(context);
    await player.refreshOutputDevices();
    await player.loadTrial(TRIAL, reader());
    await player.play();
    assert.equal(player.snapshot().playing, true);
    context.dispatchSinkChange("");
    const snapshot = player.snapshot();
    assert.equal(snapshot.output?.change, "changed");
    assert.equal(snapshot.playing, false, "an unexpected route change must pause immediately");
    assert.equal(snapshot.output?.observedDeviceId, "");
    await player.dispose();
  });
});

test("unplugging the selected device is reported as lost and pauses playback", async () => {
  const { media, behavior } = mediaDevices({
    devices: [device("", "Default output"), device("speaker-2", "Speaker two")],
  });
  await withMedia(media, async () => {
    const context = new FakeOutputContext();
    const player = outputPlayer(context);
    await player.refreshOutputDevices();
    await player.selectOutputDevice("speaker-2");
    await player.loadTrial(TRIAL, reader());
    await player.play();
    assert.equal(player.snapshot().playing, true);
    behavior.devices = [
      device("", "Default output"),
      device("speaker-3", "Speaker three"),
    ];
    const refreshed = await player.refreshOutputDevices();
    assert.equal(refreshed.output?.change, "lost");
    assert.equal(refreshed.playing, false);
    assert.equal(refreshed.output?.selectedDeviceId, "speaker-2");
    await player.dispose();
  });
});

