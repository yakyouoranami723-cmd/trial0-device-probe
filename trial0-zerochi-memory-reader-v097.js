'use strict';

const DB_NAME = 'trial0-zerochi-core-v090';
const DB_VERSION = 1;

function fromBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB read failed'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new Error('IndexedDB transaction aborted'));
    transaction.onerror = () => reject(transaction.error || new Error('IndexedDB transaction failed'));
  });
}

async function openExistingDatabase() {
  return new Promise((resolve, reject) => {
    // Deliberately omit a version. If this database does not exist, abort the
    // creation transaction instead of creating a new database as a side effect.
    const request = indexedDB.open(DB_NAME);
    request.onupgradeneeded = () => {
      try { request.transaction.abort(); } catch { /* no-op */ }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Existing Zerochi database is unavailable'));
    request.onblocked = () => reject(new Error('Zerochi database is busy in another page'));
  });
}

async function decryptRecord(box, key) {
  if (!box || typeof box.iv !== 'string' || typeof box.data !== 'string') {
    throw new Error('Encrypted record format is invalid');
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(box.iv) },
    key,
    fromBase64(box.data)
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

/**
 * Read the existing Zerochi v0.9.x vault without changing it.
 * Only readonly IndexedDB transactions are used. No records, keys, or schema
 * are created, updated, deleted, or migrated by this module.
 */
export async function readZerochiDataReadOnly() {
  if (!('indexedDB' in globalThis) || !globalThis.crypto?.subtle) {
    return { available: false, reason: '\u3053\u306e\u74b0\u5883\u3067\u306f\u65e2\u5b58\u306e\u6697\u53f7\u5316\u8a18\u61b6\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\u3002', memories: [], turns: [], identity: null };
  }

  let database;
  try {
    database = await openExistingDatabase();
    const requiredStores = ['vault', 'memories', 'turns'];
    if (!requiredStores.every(name => database.objectStoreNames.contains(name))) {
      database.close();
      return { available: false, reason: '\u65e2\u5b58\u306e\u30bc\u30ed\u3061\u8a18\u61b6\u9818\u57df\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093\u3002', memories: [], turns: [], identity: null };
    }

    const transaction = database.transaction(requiredStores, 'readonly');
    const done = transactionDone(transaction);
    const vaultStore = transaction.objectStore('vault');
    const memoryStore = transaction.objectStore('memories');
    const turnStore = transaction.objectStore('turns');

    const [keyRecord, identityRecord, memoryRows, turnRows] = await Promise.all([
      requestResult(vaultStore.get('key')),
      requestResult(vaultStore.get('identity')),
      requestResult(memoryStore.getAll()),
      requestResult(turnStore.getAll())
    ]);
    await done;

    const key = keyRecord?.key;
    if (!key || key.type !== 'secret' || key.algorithm?.name !== 'AES-GCM') {
      database.close();
      return { available: false, reason: '\u65e2\u5b58\u306e\u6697\u53f7\u9375\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\u3002\u5143\u30c7\u30fc\u30bf\u306f\u5909\u66f4\u3057\u3066\u3044\u307e\u305b\u3093\u3002', memories: [], turns: [], identity: null };
    }

    let identity = null;
    if (identityRecord?.box) {
      try { identity = await decryptRecord(identityRecord.box, key); }
      catch { /* identity display is optional; memory reads remain isolated */ }
    }

    const memories = [];
    const memoryFailures = [];
    for (const row of memoryRows.slice(0, 500)) {
      try {
        const memory = await decryptRecord(row.box, key);
        if (memory && memory.active === true && typeof memory.title === 'string' && typeof memory.value === 'string') {
          memories.push({
            id: String(memory.id || row.id || ''),
            title: memory.title.slice(0, 80),
            value: memory.value.slice(0, 600),
            createdAt: typeof memory.createdAt === 'string' ? memory.createdAt : null,
            source: typeof memory.source === 'string' ? memory.source : 'unknown'
          });
        }
      } catch {
        memoryFailures.push(String(row.id || 'unknown').slice(0, 40));
      }
    }

    const turns = [];
    for (const row of turnRows.slice(0, 1000)) {
      try {
        const turn = await decryptRecord(row.box, key);
        if (turn && turn.state === 'complete' && turn.origin === 'llm' &&
            typeof turn.user === 'string' && typeof turn.answer === 'string') {
          turns.push({
            id: String(turn.id || row.id || ''),
            user: turn.user.slice(0, 240),
            answer: turn.answer.slice(0, 600),
            createdAt: typeof turn.createdAt === 'string' ? turn.createdAt : null
          });
        }
      } catch { /* corrupted or incompatible history is skipped, never repaired here */ }
    }

    turns.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const recentTurns = turns.slice(-20);

    database.close();
    return {
      available: true,
      reason: '\u65e2\u5b58\u306e\u6697\u53f7\u5316\u8a18\u61b6\u3092\u8aad\u307f\u53d6\u308a\u5c02\u7528\u3067\u958b\u304d\u307e\u3057\u305f\u3002',
      identity: identity && typeof identity.id === 'string' ? { id: identity.id, name: String(identity.name || '\u30bc\u30ed\u3061') } : null,
      memories,
      turns: recentTurns,
      memoryFailures
    };
  } catch (error) {
    try { database?.close(); } catch { /* no-op */ }
    return {
      available: false,
      reason: String(error?.message || error || '\u8a18\u61b6\u306e\u8aad\u307f\u53d6\u308a\u306b\u5931\u6557\u3057\u307e\u3057\u305f').slice(0, 200),
      memories: [],
      turns: [],
      identity: null
    };
  }
}
