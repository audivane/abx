import assert from "node:assert/strict";
import test from "node:test";
import { probedPlan } from "../src/codec-plan.js";

test("MP3 and MP2 explicitly select the actual advertised decoder without altering the encoder", () => {
  assert.equal(probedPlan("mp3", new Set(["mp3float", "mp3"]))?.decoder, "mp3float");
  assert.equal(probedPlan("mp3", new Set(["mp3"]))?.decoder, "mp3");
  assert.equal(probedPlan("mp3", new Set(["mp3"]))?.encoder, "libmp3lame");
  // A missing decoder stays missing, so the engine's capability check refuses it.
  assert.equal(probedPlan("mp3", new Set())?.decoder, "mp3float");

  assert.equal(probedPlan("mp2", new Set(["mp2float", "mp2"]))?.decoder, "mp2float");
  assert.equal(probedPlan("mp2", new Set(["mp2"]))?.decoder, "mp2");
  assert.equal(probedPlan("mp2", new Set(["mp2float"]))?.encoder, "mp2");
});

