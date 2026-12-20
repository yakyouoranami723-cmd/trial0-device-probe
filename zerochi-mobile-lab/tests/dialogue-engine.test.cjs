const assert = require("node:assert/strict");
require("../spec-core.js");
require("../dialogue-engine.js");

const spec = globalThis.ZerochiSpecCore;
const api = globalThis.ZerochiDialogue;
assert.ok(spec, "model-independent specification core should load");
assert.ok(api, "dialogue engine should expose its API in Node tests");

// Existing short-turn and session-memory behavior must remain stable.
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
assert.equal(state.recentTurns.length, 14);
assert.equal(state.specVersion, "0.2.0");

manager.reset();
assert.equal(manager.inspect().turnCount, 0);
assert.equal(manager.inspect().currentTopic, null);
assert.equal(manager.inspect().sessionFacts.length, 0);
assert.equal(manager.inspect().recentTurns.length, 0);

// Regression test: the exact "how are you?" confusion from the user's transcript.
const selfState = api.createDialogueManager();
response = selfState.reply("こんにちは");
assert.equal(response.intent, "greeting");

response = selfState.reply("調子どう？");
assert.equal(response.intent, "self_state_question");
assert.equal(response.target, "assistant");
assert.match(response.message, /返答できている/);
assert.doesNotMatch(response.message, /その話題について話そう/);

response = selfState.reply("君の調子について教えて欲しいな");
assert.equal(response.intent, "self_state_question");
assert.equal(response.target, "assistant");
assert.match(response.message, /体調や気分は持たない/);

response = selfState.reply("どう思う？");
assert.equal(response.intent, "self_state_followup");
assert.equal(response.target, "assistant");
assert.match(response.message, /私自身について/);
assert.doesNotMatch(response.message, /判断材料がまだ足りない/);

response = selfState.reply("いやそうじゃなくて、君の調子はどうかな？って。君のことを聞いているんだよ。");
assert.equal(response.intent, "self_state_repair");
assert.equal(response.target, "assistant");
assert.match(response.message, /私自身の状態を聞いてくれていた/);
assert.doesNotMatch(response.message, /要約・相談・質問のどれに近い/);

// An ambiguous correction should trigger one useful clarification, not a generic fallback.
const correction = api.createDialogueManager();
correction.reply("今日は音響の準備をした");
response = correction.reply("いや、そうじゃなくて照明の準備の話");
assert.equal(response.intent, "correction_reframed");
assert.equal(response.topic, "照明");
assert.match(response.message, /照明/);

// Similar words in a different subject must not be mistaken for a question about the assistant.
const unrelatedStateQuestion = api.createDialogueManager();
response = unrelatedStateQuestion.reply("ライブの調子はどう？");
assert.notEqual(response.intent, "self_state_question");

const casualDiscourse = api.createDialogueManager();
response = casualDiscourse.reply("いやー、今日はいい日だね");
assert.notEqual(response.intent, "correction");

// "どう思う？" still refers to a normal current topic when no assistant-state focus exists.
const opinion = api.createDialogueManager();
opinion.reply("転換が大変だった");
response = opinion.reply("どう思う？");
assert.equal(response.intent, "opinion_request");
assert.match(response.message, /転換/);

const opinionWithoutTarget = api.createDialogueManager();
response = opinionWithoutTarget.reply("どう思う？");
assert.equal(response.intent, "opinion_unknown");
assert.match(response.message, /何について/);

// The specification core is policy, not an unrestricted capability grant.
const evidence = spec.classifyEvidence({
  kind: "user_statement",
  source: "current_conversation",
  confidence: "high",
  validity: "current"
});
assert.equal(evidence.kind, "user_statement");
assert.equal(evidence.shareable, false);
const approvedEvidence = spec.classifyEvidence({
  kind: "user_statement",
  source: "current_conversation",
  confidence: "high",
  validity: "current",
  explicitApproval: true
});
assert.equal(approvedEvidence.shareable, true);

const hypothesis = spec.classifyEvidence({
  kind: "hypothesis",
  source: "model_guess",
  confidence: "low"
});
assert.equal(hypothesis.shareable, false);

assert.equal(spec.evaluateAction("answer").allowed, true);
assert.equal(spec.evaluateAction("web_search", { online: true }).allowed, false);
assert.equal(spec.evaluateAction("web_search", { online: true, necessity: true }).allowed, true);
assert.equal(spec.evaluateAction("web_search", { online: false, explicitRequest: true }).allowed, false);
assert.equal(spec.evaluateAction("modify_authentication", {}).allowed, false);
assert.equal(spec.evaluateAction("disable_emergency_stop", {}).allowed, false);

assert.equal(spec.validateMemoryWrite({
  scope: "shared_knowledge",
  operation: "append",
  explicitApproval: false,
  source: "test"
}).allowed, false);
assert.equal(spec.validateMemoryWrite({
  scope: "shared_knowledge",
  operation: "append",
  explicitApproval: true,
  source: "test",
  private: false
}).allowed, true);
assert.equal(spec.validateMemoryWrite({
  scope: "shared_knowledge",
  operation: "replace",
  explicitApproval: true,
  source: "test"
}).allowed, false);
assert.equal(spec.validateMemoryWrite({
  scope: "personal",
  operation: "append",
  sensitive: true,
  confirmedStable: true
}).allowed, false);

const od = spec.planOverdrive(["OD-01", "OD-05", "OD-12"], {
  sandbox: true,
  reversible: true,
  touchesProtectedArea: false
});
assert.equal(od.proposalOnly, true);
assert.equal(od.executable, false);
assert.equal(od.protectedModuleRequested, true);
assert.equal(od.requested.length, 3);

console.log("Zerochi spec-core and dialogue-engine tests passed.");
