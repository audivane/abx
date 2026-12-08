import assert from "node:assert/strict";
import test from "node:test";
import { crc32 as zlibCrc32 } from "node:zlib";
import {
  ldacCrc32AfterHeader,
  parseLdacContainer,
} from "../src/ldac-container.js";

const KNOWN_CRC32 = new TextEncoder().encode("123456789");

test("the LDAC CRC-32 is the IEEE 802.3 polynomial zlib also uses", () => {
  assert.equal(ldacCrc32AfterHeader(KNOWN_CRC32), zlibCrc32(KNOWN_CRC32));
  assert.equal(zlibCrc32(KNOWN_CRC32), 0xcbf43926);
});

function encodeU16(bytes: number[]): number[] {
  return [bytes[0]! & 0xff, ((bytes[0]! >> 8) & 0xff)];
}

/** Build a minimal valid v1 container with one transport frame record. */
function makeContainer(options: {
  rate: 44_100 | 48_000;
  channels: 1 | 2;
  bitrate: 330 | 660 | 990;
  frames?: number;
  sampleCount?: number;
  reported?: number;
  corruptCrc?: boolean;
}): Uint8Array {
  const frames = options.frames ?? 1;
  const sampleCount = options.sampleCount ?? 128;
  const reported = options.reported ?? options.bitrate;
  // One record: u16 length, then a 3-byte LDAC transport header with 0xAA sync
  // and the configured sample-rate/channel ids, padded to length 4.
  const frame = [0xaa,
    ((options.rate === 44_100 ? 0 : 1) << 5) | ((options.channels === 1 ? 0 : 2) << 3),
    0, 0];
  const recordLength = 4;
  const records: number[] = [];
  for (let index = 0; index < frames; index += 1) {
    records.push(...encodeU16([recordLength]), ...frame);
  }
  const payload = new Uint8Array(records);
  const bytes = new Uint8Array(48 + payload.byteLength);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < 4; index += 1) {
    bytes[index] = "LDAC".charCodeAt(index);
  }
  view.setUint16(4, 1, true);
  view.setUint16(6, 48, true);
  view.setUint32(8, options.rate, true);
  view.setUint32(12, options.channels, true);
  view.setUint32(16, options.bitrate, true);
  view.setUint32(20, frames, true);
  view.setUint32(24, sampleCount >>> 0, true);
  view.setUint32(28, 0, true); // sample counts stay below 2^32 in tests
  view.setUint32(32, reported, true);
  view.setUint32(36, 1, true);
  const crc = ldacCrc32AfterHeader(payload);
  view.setUint32(40, options.corruptCrc === true ? crc ^ 0xffff : crc, true);
  view.setUint32(44, 0, true);
  bytes.set(payload, 48);
  return bytes;
}

test("malformed LDAC containers refuse with reason-specific errors", () => {
  assert.throws(() => parseLdacContainer(new Uint8Array(47)), /shorter than its 48-byte header/);

  const badMagic = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  badMagic[0] = 0x58;
  assert.throws(() => parseLdacContainer(badMagic), /bad magic/);

  const badVersion = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  badVersion[4] = 2;
  assert.throws(() => parseLdacContainer(badVersion), /Unsupported LDAC container version 2/);

  const badSize = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  badSize[6] = 52;
  assert.throws(() => parseLdacContainer(badSize), /Bad LDAC container header size 52/);

  for (const [offset, bitValue] of [[12, 3], [16, 132], [36, 0], [44, 7]] as const) {
    const bytes = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
    new DataView(bytes.buffer).setUint32(offset, bitValue, true);
    assert.throws(() => parseLdacContainer(bytes), offset === 44 ? /reserved/ : /unsupported|Unsupported/);
  }

  // Truncated record count: header claims 3 frames but only 2 records present.
  const recordCountMismatch = makeContainer({ rate: 48_000, channels: 1, bitrate: 330, frames: 2 });
  new DataView(recordCountMismatch.buffer).setUint32(20, 3, true);
  assert.throws(() => parseLdacContainer(recordCountMismatch), /declares 3 frames but carries 2/);

  // Frame record truncated inside the payload.
  const cutInFrame = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  const cut = new Uint8Array(cutInFrame.byteLength - 1);
  cut.set(cutInFrame.subarray(0, cut.byteLength));
  assert.throws(() => parseLdacContainer(cut), /truncated|checksum/i);

  // Mismatched frame sample-rate identifier: 48 kHz records presented under a
  // 44.1 kHz container header.
  const rateIdMismatch = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  new DataView(rateIdMismatch.buffer).setUint32(8, 44_100, true);
  assert.throws(() => parseLdacContainer(rateIdMismatch), /sample rate id 1, container says 44100/);

  // Mismatched channel configuration: mono records under a stereo header.
  const channelIdMismatch = makeContainer({ rate: 48_000, channels: 1, bitrate: 330 });
  new DataView(channelIdMismatch.buffer).setUint32(12, 2, true);
  assert.throws(() => parseLdacContainer(channelIdMismatch), /channel config id 0, container says 2/);

  // Corrupt CRC.
  assert.throws(() => parseLdacContainer(makeContainer({
    rate: 48_000, channels: 1, bitrate: 330, corruptCrc: true,
  })), /checksum mismatch/);
});

