import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v091.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open) + open.length;
const end = html.indexOf("</script>", start);
const source = html.slice(start, end);
const fnStart = source.indexOf("function commitRestoreTransaction(");
const fnEnd = source.indexOf("async function applyRestore()", fnStart);
assert.ok(fnStart >= 0 && fnEnd > fnStart, "atomic restore function must exist");
const functionSource = source.slice(fnStart, fnEnd);

class MockDb {
  constructor({ vault = [], turns = [], memories = [] } = {}) {
    this.stores = {
      vault: new Map(vault.map(x => [x.id, x])),
      turns: new Map(turns.map(x => [x.id, x])),
      memories: new Map(memories.map(x => [x.id, x]))
    };
  }

  transaction(names, mode) {
    assert.equal(mode, "readwrite");
    const working = new Map(names.map(name => [name, new Map(this.stores[name])]));
    let finished = false;
    const tx = {
      error: null,
      oncomplete: null,
      onabort: null,
      onerror: null,
      objectStore: (name) => {
        const table = working.get(name);
        assert.ok(table, "transaction did not include store " + name);
        return {
          get: (key) => {
            const request = {};
            queueMicrotask(() => {
              request.result = table.get(key);
              request.onsuccess?.();
            });
            return request;
          },
          getAllKeys: () => {
            const request = {};
            queueMicrotask(() => {
              request.result = [...table.keys()];
              request.onsuccess?.();
            });
            return request;
          },
          put: (row) => {
            table.set(row.id, row);
            return {};
          },
          add: (row) => {
            if (table.has(row.id)) {
              queueMicrotask(() => tx.abort(new Error("ConstraintError: duplicate key")));
              return {};
            }
            table.set(row.id, row);
            return {};
          }
        };
      },
      abort: (reason = new Error("AbortError")) => {
        if (finished) return;
        finished = true;
        tx.error = reason;
        queueMicrotask(() => tx.onabort?.());
      }
    };

    setTimeout(() => {
      if (finished) return;
      finished = true;
      for (const [name, table] of working) this.stores[name] = table;
      tx.oncomplete?.();
    }, 0);
    return tx;
  }
}

function apiFor(db) {
  const sandbox = { db, Promise, Error };
  runInNewContext(functionSource + "\nglobalThis.testApi={commitRestoreTransaction};", sandbox);
  return sandbox.testApi;
}
const initialVault = [
  { id: "key", key: "current-device-key" },
  { id: "identity", box: { id: "existing-identity" } }
];

test("same-identity restore commits both stores after checking the current key", async () => {
  const db = new MockDb({ vault: initialVault });
  await apiFor(db).commitRestoreTransaction(
    true,
    null,
    [{ id: "turn-1", box: { encrypted: "turn" } }],
    [{ id: "memory-1", box: { encrypted: "memory" } }]
  );
  assert.ok(db.stores.turns.has("turn-1"));
  assert.ok(db.stores.memories.has("memory-1"));
  assert.equal(db.stores.vault.get("identity").box.id, "existing-identity");
});

test("different-identity restore replaces identity and adds records in one commit when empty", async () => {
  const db = new MockDb({ vault: initialVault });
  await apiFor(db).commitRestoreTransaction(
    false,
    { id: "identity", box: { id: "imported-identity" } },
    [{ id: "turn-2", box: { encrypted: "turn" } }],
    [{ id: "memory-2", box: { encrypted: "memory" } }]
  );
  assert.equal(db.stores.vault.get("identity").box.id, "imported-identity");
  assert.ok(db.stores.turns.has("turn-2"));
  assert.ok(db.stores.memories.has("memory-2"));
});

test("different-identity restore aborts when either destination store already has data", async () => {
  const db = new MockDb({
    vault: initialVault,
    turns: [{ id: "existing-turn", box: { encrypted: "keep" } }]
  });
  await assert.rejects(() => apiFor(db).commitRestoreTransaction(
    false,
    { id: "identity", box: { id: "should-not-write" } },
    [{ id: "new-turn", box: { encrypted: "new" } }],
    [{ id: "new-memory", box: { encrypted: "new" } }]
  ), /別個体の復元先に既存データ/);
  assert.equal(db.stores.vault.get("identity").box.id, "existing-identity");
  assert.ok(db.stores.turns.has("existing-turn"));
  assert.equal(db.stores.turns.has("new-turn"), false);
  assert.equal(db.stores.memories.has("new-memory"), false);
});

test("duplicate IDs abort all writes instead of partially adding memories", async () => {
  const db = new MockDb({
    vault: initialVault,
    turns: [{ id: "duplicate-turn", box: { encrypted: "existing" } }]
  });
  await assert.rejects(() => apiFor(db).commitRestoreTransaction(
    true,
    null,
    [{ id: "duplicate-turn", box: { encrypted: "new" } }],
    [{ id: "memory-should-abort", box: { encrypted: "new" } }]
  ), /duplicate key/);
  assert.equal(db.stores.turns.get("duplicate-turn").box.encrypted, "existing");
  assert.equal(db.stores.memories.has("memory-should-abort"), false);
});

test("restore aborts if the existing device encryption key is missing", async () => {
  const db = new MockDb({ vault: [{ id: "identity", box: { id: "existing" } }] });
  await assert.rejects(() => apiFor(db).commitRestoreTransaction(
    true,
    null,
    [],
    []
  ), /端末内暗号鍵が見つかりません/);
  assert.equal(db.stores.vault.has("identity"), true);
});
