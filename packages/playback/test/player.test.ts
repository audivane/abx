import assert from "node:assert/strict";
import test from "node:test";

import type { PlaybackLabel, TrialAudioReader } from "@codec-abx/contracts";

import { BrowserTrialPlayer, LIVE_SCHEDULE_LEAD_SECONDS } from "../src/player.js";
import {
  FakeAudioContext,
  bufferOf,
  deferred,
  makeWav,
} from "./fixtures.js";

interface MutableTrial {
  runId: string;
  token: string;
  trialIndex: number;
  kind: "calibration" | "scored";
}

function trial(token = "token-1", index = 1): MutableTrial {
  return { runId: "run-1", token, trialIndex: index, kind: "scored" };
}

function goodReader(options: {
  readonly seconds?: number;
  readonly channels?: 1 | 2;
  readonly sampleRate?: number;
  readonly calls?: Array<[string, PlaybackLabel]>;
  readonly returned?: ArrayBuffer[];
} = {}): TrialAudioReader {
  const bytes = makeWav({
    seconds: options.seconds ?? 1,
    channels: options.channels ?? 1,
    sampleRate: options.sampleRate ?? 48_000,
  });
  return async (tokenValue, label) => {
    options.calls?.push([tokenValue, label]);
    const buffer = bufferOf(bytes);
    options.returned?.push(buffer);
    return buffer;
  };
}

function playerWith(context: FakeAudioContext): BrowserTrialPlayer {
  return new BrowserTrialPlayer({ audioContext: context.asBase() });
}

test("late reads from a superseded load cannot publish over the new trial", async () => {
  const player = playerWith(new FakeAudioContext());
  const gate = deferred<void>();
  const slow: TrialAudioReader = async () => {
    await gate.promise;
    return bufferOf(makeWav({ seconds: 0.5 }));
  };
  const slowLoad = player.loadTrial(trial("slow"), slow);
  const fastLoad = player.loadTrial(trial("fast"), goodReader({ seconds: 1 }));
  const fast = await fastLoad;
  assert.equal(fast.trial?.token, "fast");
  assert.equal(fast.durationSeconds, 1);
  gate.resolve(undefined);
  const late = await slowLoad;
  assert.equal(late.trial?.token, "fast");
  assert.equal(late.phase, "ready");
  assert.equal(late.durationSeconds, 1);
});

test("live source groups share a future timestamp despite graph construction time", async () => {
  const context = new FakeAudioContext();
  const create = context.createBufferSource.bind(context);
  context.createBufferSource = () => { context.currentTime += 0.001; return create(); };
  const player = playerWith(context);
  await player.loadTrial(trial(), goodReader());
  await player.play();
  const times = context.sources.map((source) => source.started!.when);
  assert.equal(new Set(times).size, 1);
  assert.ok(times[0]! > context.currentTime, "a shared timestamp in the past can start live sources in different quanta");
});

function stagedReader(
  seconds: number,
  gate?: Promise<void>,
): TrialAudioReader {
  const bytes = makeWav({ seconds, channels: 1, sampleRate: 48_000 });
  return async () => {
    if (gate) await gate;
    return bufferOf(bytes);
  };
}

test("continuation keeps the sounding graph and clock, stages atomically, then switches at the shared position", async () => {
  const context = new FakeAudioContext();
  const player = playerWith(context);
  await player.loadTrial(trial("first"), goodReader({ seconds: 1 }));
  await player.play();
  context.currentTime = LIVE_SCHEDULE_LEAD_SECONDS + 0.2;
  player.select("B");
  const oldSources = context.sources.slice();
  const oldBuffers = context.buffers.slice();
  const gate = deferred<void>();

  const staging = player.loadTrial(trial("second", 2), stagedReader(0.5, gate.promise), {
    carryPrevious: true,
  });
  const during = player.snapshot();
  assert.equal(during.phase, "loading");
  assert.equal(during.trial?.token, "second");
  assert.equal(during.playing, true);
  assert.equal(during.carryingPreviousTrial, true);
  assert.equal(during.selectionRequired, true);
  assert.equal(during.selected, "B", "the retired label stays available only behind the flag");
  assert.ok(Math.abs(during.positionSeconds - 0.2) < 1e-9);
  assert.ok(oldSources.every((source) => source.stopAt === null), "staging must not stop the sounding graph");
  assert.equal(context.buffers.length, 3, "no new buffer is published before all reads settle");

  gate.resolve(undefined);
  const staged = await staging;
  assert.equal(staged.phase, "ready");
  assert.equal(staged.trial?.token, "second");
  assert.equal(staged.playing, true);
  assert.equal(staged.carryingPreviousTrial, true);
  assert.equal(staged.selectionRequired, true);
  assert.equal(staged.selected, "B");
  assert.equal(staged.durationSeconds, 1, "while carrying, duration describes the audible retired graph");
  assert.ok(Math.abs(staged.positionSeconds - 0.2) < 1e-9);
  assert.ok(oldSources.every((source) => source.stopAt === null));
  assert.equal(context.buffers.length, 6, "exactly one pending A/B/X set is retained");
  const newBuffers = context.buffers.slice(3);
  assert.deepEqual(newBuffers.map((buffer) => buffer.length), oldBuffers.map(() => 24_000));

  const switched = player.select("A");
  assert.equal(switched.selected, "A");
  assert.equal(switched.selectionRequired, false);
  assert.equal(switched.carryingPreviousTrial, false);
  assert.equal(switched.playing, true);
  assert.equal(switched.durationSeconds, 0.5);
  assert.ok(Math.abs(switched.positionSeconds - (0.2 + LIVE_SCHEDULE_LEAD_SECONDS)) < 1e-9);
  assert.ok(oldSources.every((source) => (source.stopAt ?? 0) > context.currentTime),
    "the retired graph fades out at the click-safe switch time");
  const newSources = context.sources.slice(3);
  assert.equal(newSources.length, 3);
  assert.ok(newSources.every((source) => source.started !== null));
  const start = newSources[0]!.started!;
  assert.ok(Math.abs(start.offset - (0.2 + start.when - context.currentTime)) < 1e-9,
    "the new token joins the live clock at its scheduled start");
  assert.ok(oldSources.every((source) => source.stopAt === start.when),
    "the live scheduling lead must not create silence between graphs");
  const oldMaster = context.gains[0]!;
  assert.ok(oldMaster.gain.events.some((event) => event.type === "set" && event.value === 1 &&
    Math.abs(event.time - (start.when - 0.005)) < 1e-9),
  "the old graph holds steady until its five millisecond fade");
  assert.equal(newSources[0]!.buffer, newBuffers[0]);
  assert.equal(newSources[1]!.buffer, newBuffers[1]);
  assert.equal(newSources[2]!.buffer, newBuffers[2]);
});

