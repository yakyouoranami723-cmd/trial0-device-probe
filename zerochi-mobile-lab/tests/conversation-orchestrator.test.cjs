const assert = require("node:assert/strict");
require("../spec-core.js");
require("../conversation-orchestrator.js");

const api = globalThis.ZerochiConversationOrchestrator;
assert.ok(api, "conversation orchestrator should expose its API");

async function run() {
  // No model means no fabricated canned reply.
  const disconnected = api.createConversationOrchestrator();
  let result = await disconnected.send("こんにちは。君の調子はどう？");
  assert.equal(result.status, "model_not_connected");
  assert.equal(result.text, null);
  assert.equal(result.message, null);
  assert.equal(result.request.context.focus.target, "assistant");
  assert.equal(result.request.context.focus.selfState, true);

  // Relationship claims should remain about the assistant/user relationship.
  let focus = api.inferFocus("私は君の製作者なんだ。君の今の気分が知りたいな。");
  assert.equal(focus.target, "assistant");
  assert.equal(focus.relation, "user_claims_creator");

  focus = api.inferFocus("私が、自力で君を制作した");
  assert.equal(focus.relation, "user_claims_creator");

  // The opinion is passed to the language model as context, not answered by a canned phrase.
  const opinion = "相談かな、地方のものづくりは人が減っていくからもっとお金をかけて活性化すべきだと思わない？";
  const opinionRequest = disconnected.buildRequest(opinion);
  assert.equal(opinionRequest.context.focus.opinion, true);
  assert.ok(opinionRequest.messages.some(item => item.content.includes(opinion.normalize("NFKC"))));
  const system = opinionRequest.messages[0].content;
  assert.match(system, /Do not select or reproduce canned reply templates/);
  assert.match(system, /engage with the claim/);
  assert.match(system, /Avoid stock greetings/);

  // A connected model adapter receives role-based context and generates the natural-language reply.
  let captured = null;
  const connected = api.createConversationOrchestrator({
    modelAdapter: {
      async generate(request) {
        captured = request;
        return { text: "人口減少が進む地域ほど、ものづくりを支える投資には意味があると思う。ただ、資金だけでなく担い手や販路も一緒に考えたいね。" };
      }
    }
  });

  result = await connected.send("地方のものづくりはもっと活性化されるべきだよね");
  assert.equal(result.status, "ok");
  assert.match(result.text, /担い手/);
  assert.ok(captured.messages.some(item => item.role === "user"));
  assert.equal(captured.messages[0].role, "system");

  result = await connected.send("特に人が減っているのが心配なんだ");
  assert.equal(result.status, "ok");
  assert.ok(captured.messages.some(item => item.role === "assistant"));
  assert.ok(captured.messages.some(item => item.content.includes("人口減少")));

  // A model failure is surfaced; it is never replaced with a canned fallback.
  const failed = api.createConversationOrchestrator({
    modelAdapter: {
      async generate() {
        throw new Error("test_model_failure");
      }
    }
  });
  result = await failed.send("テスト");
  assert.equal(result.status, "model_error");
  assert.equal(result.text, null);
  assert.equal(result.error, "test_model_failure");

  console.log("Zerochi conversation orchestrator tests passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
