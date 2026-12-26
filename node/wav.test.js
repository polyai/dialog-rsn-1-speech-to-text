import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readWav } from "./wav.js";

const SAMPLE_RATE = 24_000;

function recording(pcm, declaredSize = pcm.length) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + declaredSize + (declaredSize % 2), 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(declaredSize, 40);
  return Buffer.concat([header, pcm]);
}

function writeRecording(t, bytes) {
  const dir = mkdtempSync(join(tmpdir(), "transcribe-wav-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "recording.wav");
  writeFileSync(path, bytes);
  return path;
}

test("reads exactly the complete PCM samples", (t) => {
  const pcm = Buffer.from([1, 0, 2, 0]);
  assert.deepEqual(readWav(writeRecording(t, recording(pcm)), SAMPLE_RATE), pcm);
});

test("reports a truncated recording instead of returning partial audio", (t) => {
  const path = writeRecording(t, recording(Buffer.from([1, 0]), 4));
  assert.throws(() => readWav(path, SAMPLE_RATE), /truncated WAV data chunk/);
});

test("rejects a data chunk that ends mid-sample even when its padding exists", (t) => {
  const path = writeRecording(t, recording(Buffer.from([1, 0, 2, 0]), 3));
  assert.throws(() => readWav(path, SAMPLE_RATE), /incomplete PCM16 sample/);
});
