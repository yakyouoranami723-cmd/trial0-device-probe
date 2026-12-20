const assert = require("node:assert/strict");
require("../dialogue-engine.js");

const api = globalThis.ZerochiDialogue;
assert.ok(api, "dialogue engine should expose its API in Node tests");

const manager = api.createDialogueManager();

let response = manager.reply("おはよう");
assert.equal(response.intent, "greeting");
assert.match(response.message, /おはよう|こんにちは/);

response = manager.reply("今日はライブで音響を担当した");
assert.equal(response.intent, "experience");
assert.equal(response.topic, "音響");
assert.match(response.message, /音響/);

response = manager.reply("転換が大変だった");
assert.equal(response.intent, "problem");
assert.equal(response.topic, "転換");

response = manager.reply("それって何？");
assert.equal(response.intent, "reference");
assert.match(response.message, /転換/);

response = manager.reply("覚えて：次の練習は金曜日");
assert.equal(response.intent, "memory_store");

response = manager.reply("何を覚えてる？");
assert.equal(response.intent, "memory_recall");
assert.match(response.message, /金曜日/);

response = manager.reply("ありがとう");
assert.equal(response.intent, "thanks");

const state = manager.inspect();
assert.equal(state.turnCount, 7);
assert.equal(state.sessionFacts.length, 1);

manager.reset();
assert.equal(manager.inspect().turnCount, 0);
assert.equal(manager.inspect().currentTopic, null);
assert.equal(manager.inspect().sessionFacts.length, 0);

console.log("Zerochi dialogue-engine tests passed.");
