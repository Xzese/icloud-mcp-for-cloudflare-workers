import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { CheckpointSHA256, HashCheckpoint } from "../src/drive/hash-checkpoint.ts";
import { hex } from "../src/crypto/bytes.ts";

test("sealed SHA-256 checkpoints resume independently at block boundaries and preserve final padding", () => {
  for (const tail of [0, 1, 55, 56, 63, 64, 65, 127]) {
    const bytes = randomBytes(4096 + tail);
    let hash = new CheckpointSHA256();
    for (let offset = 0; offset < 4096; offset += 64) {
      hash.update(bytes.subarray(offset, offset + 64));
      const state = JSON.parse(JSON.stringify(hash.checkpoint())); hash.destroy();
      hash = new CheckpointSHA256(state);
    }
    hash.update(bytes.subarray(4096));
    if (tail % 64) assert.throws(() => hash.checkpoint(), /aligned/);
    assert.equal(hex(hash.digest()), createHash("sha256").update(bytes).digest("hex"));
    assert.throws(() => hash.checkpoint(), /unfinished/);
  }
  const state = new CheckpointSHA256().checkpoint();
  assert.equal(HashCheckpoint.safeParse({ ...state, bytes: 1 }).success, false);
  assert.equal(HashCheckpoint.safeParse({ ...state, words: [2 ** 40, ...state.words.slice(1)] }).success, false);
});

// Produced with the previous, lockfile-pinned @noble/hashes 2.4.0 for bytes 0..127.
// This is a synthetic saved v1 envelope, not a checkpoint from a real upload.
test("v1 checkpoints from noble 2.4 resume under noble 2.5", () => {
  const bytes = Uint8Array.from({ length: 133 }, (_, i) => i);
  const legacy = HashCheckpoint.parse({
    version: 1, bytes: 128,
    words: [1496470445, -78856168, -1100934251, 1214138305, 1515923229, -74604209, -386433100, -799101764],
  });
  const fresh = new CheckpointSHA256().update(bytes.subarray(0, 128));
  assert.deepEqual(fresh.checkpoint(), legacy);
  fresh.destroy();
  const resumed = new CheckpointSHA256(legacy);
  const snapshot = resumed.checkpoint();
  resumed.update(bytes.subarray(128));
  assert.equal(hex(resumed.digest()), createHash("sha256").update(bytes).digest("hex"));
  assert.deepEqual(snapshot, legacy);
});
