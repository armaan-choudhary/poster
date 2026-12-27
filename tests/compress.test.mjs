import test from "node:test";
import assert from "node:assert/strict";
import {
  downsampleMono,
  encodeWavPcm16,
  dataUrlBytes,
  formatBytes,
} from "../src/lib/compress.mjs";

test("downsampleMono mixes stereo to mono and reduces sample rate cleanly", () => {
  const left = Float32Array.from({ length: 48000 }, () => 0.8);
  const right = Float32Array.from({ length: 48000 }, () => 0.2);
  const mono = downsampleMono([left, right], 48000, 16000);
  assert.equal(mono.length, 16000);
  assert.ok(Math.abs(mono[100] - 0.5) < 1e-4);
});

test("encodeWavPcm16 emits valid mono 16-bit PCM WAV header", () => {
  const samples = Float32Array.from([0, 0.5, -0.5, 1, -1]);
  const buf = encodeWavPcm16(samples, 16000);
  const view = new DataView(buf);
  assert.equal(buf.byteLength, 44 + samples.length * 2);
  assert.equal(new TextDecoder().decode(buf.slice(0, 4)), "RIFF");
  assert.equal(new TextDecoder().decode(buf.slice(8, 12)), "WAVE");
  assert.equal(view.getUint16(22, true), 1); // mono
  assert.equal(view.getUint32(24, true), 16000); // rate
  assert.equal(view.getUint16(34, true), 16); // 16-bit
  assert.equal(view.getUint32(40, true), samples.length * 2);
});

test("formatBytes and dataUrlBytes report accurate sizes", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2 KB");
  assert.equal(formatBytes(2.5 * 1024 * 1024), "2.5 MB");
  assert.equal(dataUrlBytes("data:text/plain;base64,SGVsbG8="), 5);
});
