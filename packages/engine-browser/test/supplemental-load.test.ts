/**
 * Deterministic unit coverage for the supplemental LC3/LDAC asset loader and
 * its engine integration. These tests never need the optional built WASM
 * artifacts, so they run everywhere and pin the loading contract:
 *
 * - a configured URL is not availability: the runtime must fetch the asset,
 *   check the WebAssembly magic and the glue entry points before a codec is
 *   "loaded";
 * - 404/SPA-HTML assets and invalid glue fail deterministically and allow retry;
 * - the caller that starts a load owns its cancellation; a joined caller's
 *   abort only stops waiting; engine teardown aborts every in-flight load;
 * - both sibling fetches share one AbortController, so a partial failure leaves
 *   nothing fetching in the dark;
 * - session creation propagates the caller's abort signal into the module load;
 * - prepare() refuses a missing/invalid asset with supplemental-codec-unconfigured
 *   before any source audio is read, even without a prior capabilities() call.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { SupplementalCodecRuntime, type RawEmscriptenModule } from "../src/supplemental-codecs.js";

const ORIGIN = "https://app.test";
const lc3WasmUrl = `${ORIGIN}/codec-assets/lc3_codec.wasm`;
const lc3GlueUrl = `${ORIGIN}/codec-assets/lc3_codec.js`;
const ldacWasmUrl = `${ORIGIN}/codec-assets/ldac_codec.wasm`;
const ldacGlueUrl = `${ORIGIN}/codec-assets/ldac_codec.js`;

interface FetchInvocation {
  readonly url: string;
  readonly signal: AbortSignal | null;
}

type Responder = (invocation: FetchInvocation) => Response | Promise<Response>;

function plainResponse(status: number, body: string | ArrayBuffer, contentType?: string): Response {
  const headers = new Headers();
  if (contentType) headers.set("content-type", contentType);
  return new Response(body as BodyInit, { status, headers });
}

/**
 * Installs a URL-keyed fetch stub. Unknown URLs answer 404 like a passive
 * static host; known URLs call their responder with the recorded invocation.
 * Hanging responders must reject on the invocation's abort signal, exactly
 * like a real fetch would.
 */
function installFetch(server: Record<string, Responder>): {
  calls: FetchInvocation[];
  restore(): void;
} {
  const calls: FetchInvocation[] = [];
  const original = globalThis.fetch;
  const stubbed: typeof fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input)).href;
    const nothingRequested: AbortSignal | null = null;
    const invocation: FetchInvocation = {
      url,
      signal: (init?.signal ?? (input instanceof Request ? input.signal : nothingRequested)) ?? null,
    };
    calls.push(invocation);
    const responder: Responder | undefined = server[url];
    const response = responder ? await responder(invocation) : plainResponse(404, "not found");
    return response;
  }) as unknown as typeof fetch;
  globalThis.fetch = stubbed;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const WASM_MODULE_BYTES = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]).buffer;

const SPA_HTML = "<!DOCTYPE html><html><body>supplemental host fallback</body></html>";

/**
 * A minimal valid glue for the Emscripten MODULARIZE contract used by
 * instantiateGlue: exports the factory, which returns a fake raw module the
 * runtime validates entry-point-wise before considering it "loaded".
 */
function fakeGlueSource(exportName: "createLC3Codec" | "createLDACCodec"): string {
  return `function ${exportName}(options) {
    return globalThis.__fakeSupplementalRawModule(options);
  }`;
}

function fakeRawModule(): RawEmscriptenModule {
  const heap = new ArrayBuffer(1 << 16);
  const view = new DataView(heap);
  let cursor = 1024;
  const malloc = (bytes: number): number => {
    if (cursor + bytes > heap.byteLength) throw new Error("fake heap exhausted");
    const pointer = cursor;
    cursor += bytes + 16;
    return pointer;
  };
  return {
    HEAPU8: new Uint8Array(heap),
    HEAP16: new Int16Array(heap),
    HEAPU16: new Uint16Array(heap),
    HEAPU32: new Uint32Array(heap),
    HEAPF32: new Float32Array(heap),
    _malloc: malloc,
    _free: () => {},
    _lc3_encoder_new: (_rate, _channels, _bitrate, _frameUs, metaPtr) => {
      view.setInt32(metaPtr, 120, true); // block bytes
      view.setInt32(metaPtr + 4, 480, true); // frame samples
      view.setInt32(metaPtr + 8, 0, true); // delay samples
      view.setInt32(metaPtr + 12, 96_000, true); // effective bitrate
      return 7;
    },
    _lc3_encode_block: () => 0,
    _lc3_frame_len: () => 58,
    _lc3_frame_copy: () => 0,
    _lc3_encoder_free: () => {},
    _lc3_decoder_new: () => 9,
    _lc3_decode_block: () => 0,
    _lc3_decoder_free: () => {},
    _ldac_wasm_encoder_new: (_rate, _channels, _bitrate, metaPtr) => {
      view.setInt32(metaPtr, 128, true); // frame samples per block
      view.setInt32(metaPtr + 4, 990, true); // reported bitrate
      return 11;
    },
    _ldac_wasm_encode_block: () => 0,
    _ldac_wasm_encoder_flush: () => 0,
    _ldac_wasm_frame_len: () => 0,
    _ldac_wasm_frame_copy: () => 0,
    _ldac_wasm_encoder_free: () => {},
    _ldac_wasm_decoder_new: () => 13,
    _ldac_wasm_decode_block: () => 128,
    _ldac_wasm_decoder_free: () => {},
  };
}

function withFakeModule<T>(run: () => Promise<T>): Promise<T> {
  const original = (globalThis as Record<string, unknown>).__fakeSupplementalRawModule;
  (globalThis as Record<string, unknown>).__fakeSupplementalRawModule = () => fakeRawModule();
  return run().finally(() => {
    (globalThis as Record<string, unknown>).__fakeSupplementalRawModule = original;
  });
}

function validAssetServer(): Record<string, Responder> {
  return {
    [lc3GlueUrl]: () => plainResponse(200, fakeGlueSource("createLC3Codec"), "application/javascript"),
    [lc3WasmUrl]: () => plainResponse(200, WASM_MODULE_BYTES, "application/wasm"),
    [ldacGlueUrl]: () => plainResponse(200, fakeGlueSource("createLDACCodec"), "application/javascript"),
    [ldacWasmUrl]: () => plainResponse(200, WASM_MODULE_BYTES, "application/wasm"),
  };
}

test("supplemental runtime availability requires a validated module, not a configured URL", async () => {
  await withFakeModule(async () => {
    const fetch1 = installFetch(validAssetServer());
    try {
      const runtime = new SupplementalCodecRuntime({
        lc3HelperUrl: lc3WasmUrl,
        ldacHelperUrl: ldacWasmUrl,
      });
      const before = runtime.availability("lc3");
      assert.equal(before.configured, true);
      assert.equal(before.loadState, "unloaded");
      await runtime.load("lc3");
      const after = runtime.availability("lc3");
      assert.equal(after.loadState, "loaded");
      assert.equal(after.reason, null);
      await runtime.dispose();
      assert.equal(runtime.availability("lc3").loadState, "unloaded");
    } finally {
      fetch1.restore();
    }
  });
});

test("a SPA HTML response is refused for both the glue and the wasm asset", async () => {
  await withFakeModule(async () => {
    {
      const probe = installFetch({
        ...validAssetServer(),
        [lc3GlueUrl]: () => plainResponse(200, SPA_HTML, "text/html"),
      });
      try {
        const runtime = new SupplementalCodecRuntime({ lc3HelperUrl: lc3WasmUrl, ldacHelperUrl: null });
        await assert.rejects(
          runtime.load("lc3", null),
          /lc3_codec\.js.*did not produce a usable module/,
        );
        assert.equal(runtime.availability("lc3").loadState, "failed");
        assert.match(runtime.availability("lc3").reason ?? "", /lc3_codec\.js/);
        await runtime.dispose();
      } finally {
        probe.restore();
      }
    }
    {
      const probe = installFetch({
        ...validAssetServer(),
        [lc3WasmUrl]: () => plainResponse(200, SPA_HTML, "text/html"),
      });
      try {
        const runtime = new SupplementalCodecRuntime({ lc3HelperUrl: lc3WasmUrl, ldacHelperUrl: null });
        await assert.rejects(
          runtime.load("lc3", null),
          /lc3_codec\.wasm.*does not contain a WebAssembly module/,
        );
        assert.equal(runtime.availability("lc3").loadState, "failed");
        await runtime.dispose();
      } finally {
        probe.restore();
      }
    }
  });
});

