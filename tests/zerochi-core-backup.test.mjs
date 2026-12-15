import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";

const html = readFileSync(new URL("../trial0-zerochi-core-v091.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open) + open.length;
const end = html.indexOf("</script>", start);
const source = html.slice(start, end);
const helpersStart = source.indexOf("const toBytes=");
const helpersEnd = source.indexOf("function marker()", helpersStart);
const backupStart = source.indexOf("async function derive(");
const backupEnd = source.indexOf("function downloadBundle(", backupStart);
assert.ok(helpersStart >= 0 && helpersEnd > helpersStart, "encoding helpers must exist");
assert.ok(backupStart >= 0 && backupEnd > backupStart, "backup helpers must exist");

const harness = [
  source.slice(helpersStart, helpersEnd),
  "const AAD='TrialZeroZerochi:Backup:v1';",
  "const BACKUP_FORMAT='trial0-zerochi-encrypted-backup-v1';",
  source.slice(backupStart, backupEnd),
  "globalThis.testApi={packBackup,unpackBackup,setData:(i,t,m)=>{identity=i;turns=t;memories=m;}};"
].join("\n");

const now = "2026-12-15T03:00:00.000Z";
const validIdentity = {
  id: "e17e70bd-f0e6-4439-9168-ac6573c1c855",
  name: "ゼロち",
  createdAt: now,
  kind: "independent-private-trial-zero",
  schema: 1,
  modelProfile: "smollm2-135m-wasm-q4f16"
};
const validTurn = {
  id: "2fb9c045-5c75-49d2-aa31-8cf5f8bb8d10",
  createdAt: now,
  user: "こんにちは",
  answer: "こんにちは。ゼロちだよ。",
  state: "complete",
  origin: "rule",
  retryCount: 0,
  finishedAt: now
};
const validMemory = {
  id: "58e2c930-6bb0-4674-b8d2-68e1328c6f18",
  title: "好きな果物",
  value: "マンゴー",
  active: true,
  source: "user_manual_confirmed",
  scope: "zerochi_private",
  createdAt: now
};

const sandbox = {
  crypto: webcrypto,
  TextEncoder,
  TextDecoder,
  Uint8Array,
  atob,
  btoa,
  identity: validIdentity,
  turns: [validTurn],
  memories: [validMemory],
  now: () => now
};
runInNewContext(harness, sandbox);
const api = sandbox.testApi;

test("valid backup round-trips through PBKDF2 and AES-GCM", async () => {
  const bundle = await api.packBackup("zerochi-test-passphrase-2026");
  const restored = await api.unpackBackup(bundle, "zerochi-test-passphrase-2026");
  assert.equal(restored.identity.id, validIdentity.id);
  assert.equal(restored.turns.length, 1);
  assert.equal(restored.turns[0].user, "こんにちは");
  assert.equal(restored.memories.length, 1);
  assert.equal(restored.memories[0].value, "マンゴー");
});

test("wrong passphrase is rejected by authenticated decryption", async () => {
  const bundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(bundle, "incorrect-passphrase"));
});

test("malformed salt and IV encodings are rejected before decryption", async () => {
  const bundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup({ ...bundle, salt: "not-base64!" }, "zerochi-test-passphrase-2026"));
  await assert.rejects(() => api.unpackBackup({ ...bundle, iv: "AAAA" }, "zerochi-test-passphrase-2026"));
});

test("truncated ciphertext is rejected", async () => {
  const bundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup({ ...bundle, ciphertext: "AAAA" }, "zerochi-test-passphrase-2026"));
});

test("duplicate conversation IDs are rejected", async () => {
  api.setData(validIdentity, [validTurn, { ...validTurn, user: "重複ID" }], [validMemory]);
  const bundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(bundle, "zerochi-test-passphrase-2026"), /会話レコード/);
});

test("malformed conversation and memory fields are rejected", async () => {
  api.setData(validIdentity, [{ ...validTurn, user: 42 }], [validMemory]);
  const badTurnBundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(badTurnBundle, "zerochi-test-passphrase-2026"), /会話レコード/);

  api.setData(validIdentity, [validTurn], [{ ...validMemory, active: "yes" }]);
  const badMemoryBundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(badMemoryBundle, "zerochi-test-passphrase-2026"), /記憶レコード/);
});

test("unsupported identity schema and unrecognized record states are rejected", async () => {
  api.setData({ ...validIdentity, kind: "unknown-kind" }, [validTurn], [validMemory]);
  const badIdentityBundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(badIdentityBundle, "zerochi-test-passphrase-2026"), /個体情報/);

  api.setData(validIdentity, [{ ...validTurn, state: "admin" }], [validMemory]);
  const badStateBundle = await api.packBackup("zerochi-test-passphrase-2026");
  await assert.rejects(() => api.unpackBackup(badStateBundle, "zerochi-test-passphrase-2026"), /会話レコード/);
});
