import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  assertAntiPhase,
  assertChannelIsolation,
  assertSilence,
  assertTone,
  decodePcm16,
  encodeWav,
  findActiveSegments,
  readWav,
  rms,
  toneAmplitude,
} from '../virtual-audio/analysis.mjs';

const RATE = 48_000;

function stereo(seconds, sample) {
  const frames = Math.round(RATE * seconds);
  const samples = new Int16Array(frames * 2);
  for (let frame = 0; frame < frames; frame += 1) {
    const time = frame / RATE;
    for (let channel = 0; channel < 2; channel += 1) {
      samples[frame * 2 + channel] = Math.round(Math.max(-1, Math.min(1, sample(time, channel))) * 32767);
    }
  }
  return { sampleRate: RATE, channels: 2, frames, samples };
}

const sine = (frequency, amplitude) => (time) => amplitude * Math.sin(2 * Math.PI * frequency * time);

test('channel-isolation negative control fails when the other channel carries the tone', () => {
  const capture = stereo(0.5, sine(440, 0.4));
  assert.throws(() => assertChannelIsolation(capture, 0.1, 0.4, {
    activeChannel: 0, otherChannel: 1, frequency: 660,
  }), /missing|leaked/);
});

test('empty or unrecorded windows cannot count as proof of silence', () => {
  const capture = stereo(0.3, () => 0);
  for (const [start, end] of [[0.5, 1], [0.1, 0.1], [0.1, 0.5], [NaN, 0.2], [0, Infinity]]) {
    assert.throws(() => assertSilence(capture, start, end), /window|recorded/);
  }
});

