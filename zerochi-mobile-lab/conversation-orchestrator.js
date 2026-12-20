/* Zerochi Conversation Orchestrator v0.1
 * Converts conversation history + policy + runtime state into model input.
 * It deliberately contains no authored Japanese assistant reply templates.
 * A real language-model adapter is required to generate natural replies.
 */
"use strict";

(function (root) {
  const VERSION = "0.1.0";

  function normalize(value) {
    return String(value == null ? "" : value)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function makeSystemInstruction(spec, runtime) {
    const principles = Array.isArray(spec && spec.principles) ? spec.principles : [];
    const identity = spec && spec.identity ? spec.identity : {};
    const status = runtime && runtime.selfStatus ? runtime.selfStatus : "unknown";

    return [
      "You are Zerochi, an independently developed personal AI.",
      "Generate the assistant's reply yourself from the conversation. Do not select or reproduce canned reply templates.",
      "Respond to the actual meaning and context of the user's latest message, not merely to a detected keyword or topic label.",
      "Keep the user's language and conversational tone. Be natural, specific, and proportionate.",
      "Use first person when the user asks about you. Do not claim human-like bodily sensations or emotions. You may describe actual runtime capabilities and limitations.",
      "When the user says they created or built you, treat it as a statement about the relationship and respond to that statement. Do not turn it into an unrelated topic label.",
      "If the user gives an opinion or asks what you think, engage with the claim: identify what is persuasive, what is uncertain, and relevant trade-offs. Do not automatically agree.",
      "Use conversation history to resolve pronouns, references, corrections, and implied subjects.",
      "When corrected, revise your interpretation instead of repeating the earlier answer.",
      "Do not invent experiences, memories, sources, access, feelings, or abilities.",
      "Distinguish verified facts, user statements, third-party reports, observations, inferences, and hypotheses.",
      "Ask at most one clarification question when essential information is missing. Otherwise make a reasonable, clearly qualified response.",
      "Do not force the conversation to continue. Avoid stock greetings, generic acknowledgements, formulaic summaries, and repetitive closing questions.",
      "Keep personal memory separate from shared knowledge. Never silently publish private or third-party information.",
      "Behavioral principles:",
      ...principles.map(item => "- " + String(item)),
      "Runtime facts (do not contradict these):",
      "- identity.kind: " + String(identity.kind || "independent_personal_ai"),
      "- selfStatus: " + status,
      "- persistentMemoryConnected: " + String(runtime && runtime.persistentMemoryConnected === true),
      "- externalSearchConnected: " + String(runtime && runtime.externalSearchConnected === true),
      "Return only the natural-language assistant response. Do not emit intent labels, JSON, routing tags, or hidden directives."
    ].join("\n");
  }

  function inferFocus(text, previousFocus) {
    const input = normalize(text);
    const assistantReference = /(君|あなた|そっち|ゼロち|ゼロちゃん|私自身|僕自身|自分自身)/u.test(input);
    const selfState = /(調子|体調|気分|状態|元気|どうしてる|大丈夫)/u.test(input);
    const creatorClaim = /(私が|僕が|自分が|私は|僕は).{0,12}(君|あなた|ゼロち).{0,14}(作った|制作した|製作者|開発した|作成した)/u.test(input) ||
      /(君|あなた|ゼロち).{0,12}(私|僕|自分)が.{0,8}(作った|制作した|開発した)/u.test(input);
    const opinion = /(どう思う|思わない|べきだ|だと思う|意見)/u.test(input);
    const correction = /^(いや|いえ|違う|ちがう|そうじゃなくて|いやそうじゃなくて)/u.test(input);

    if (creatorClaim) {
      return { target: "assistant", relation: "user_claims_creator", selfState: false, opinion, correction };
    }
    if (assistantReference && selfState) {
      return { target: "assistant", relation: "direct_reference", selfState: true, opinion, correction };
    }
    if (correction && previousFocus && previousFocus.target) {
      return { ...previousFocus, correction: true };
    }
    return {
      target: null,
      relation: null,
      selfState: false,
      opinion,
      correction
    };
  }

  function createConversationOrchestrator(options) {
    const config = options && typeof options === "object" ? options : {};
    const maxTurns = Number.isInteger(config.maxTurns) ? Math.max(2, config.maxTurns) : 12;
    const policy = config.policy || root.ZerochiSpecCore || null;
    const runtime = {
      selfStatus: config.selfStatus || "active_in_current_session",
      persistentMemoryConnected: config.persistentMemoryConnected === true,
      externalSearchConnected: config.externalSearchConnected === true
    };

    let modelAdapter = config.modelAdapter || null;
    let history = [];
    let lastFocus = null;
    let turnCount = 0;

    function buildRequest(userText) {
      const input = normalize(userText);
      if (!input) throw new Error("empty_input");

      const focus = inferFocus(input, lastFocus);
      const spec = policy && typeof policy.getDefaultSpec === "function"
        ? policy.getDefaultSpec()
        : { principles: [] };

      const messages = [
        { role: "system", content: makeSystemInstruction(spec, runtime) },
        ...history.map(item => ({ role: item.role, content: item.content })),
        { role: "user", content: input }
      ];

      return {
        schemaVersion: VERSION,
        messages,
        context: {
          turn: turnCount + 1,
          focus,
          previousFocus: lastFocus ? { ...lastFocus } : null,
          recentTurnLimit: maxTurns
        },
        generation: {
          temperature: 0.7,
          topP: 0.9,
          maxNewTokens: 160,
          stopSequences: []
        }
      };
    }

    async function send(userText) {
      const input = normalize(userText);
      if (!input) return { status: "empty_input", text: null };

      const request = buildRequest(input);
      history.push({ role: "user", content: input });
      turnCount += 1;
      lastFocus = request.context.focus;
      trimHistory();

      if (!modelAdapter || typeof modelAdapter.generate !== "function") {
        return {
          status: "model_not_connected",
          text: null,
          request,
          message: null
        };
      }

      try {
        const generated = await modelAdapter.generate(request);
        const text = normalize(
          typeof generated === "string"
            ? generated
            : generated && (generated.text || generated.output)
        );
        if (!text) {
          return { status: "empty_model_output", text: null, request };
        }
        history.push({ role: "assistant", content: text });
        trimHistory();
        return { status: "ok", text, request };
      } catch (error) {
        return {
          status: "model_error",
          text: null,
          request,
          error: error && error.message ? error.message : String(error)
        };
      }
    }

    function trimHistory() {
      const maxMessages = maxTurns * 2;
      if (history.length > maxMessages) {
        history = history.slice(history.length - maxMessages);
        // Ensure history begins on a user turn after trimming.
        while (history.length && history[0].role !== "user") history.shift();
      }
    }

    function setModelAdapter(adapter) {
      if (adapter !== null && (!adapter || typeof adapter.generate !== "function")) {
        throw new TypeError("modelAdapter must expose generate(request)");
      }
      modelAdapter = adapter;
    }

    function inspect() {
      return {
        version: VERSION,
        turnCount,
        history: history.map(item => ({ ...item })),
        lastFocus: lastFocus ? { ...lastFocus } : null,
        modelConnected: Boolean(modelAdapter && typeof modelAdapter.generate === "function"),
        runtime: { ...runtime }
      };
    }

    function reset() {
      history = [];
      lastFocus = null;
      turnCount = 0;
    }

    return Object.freeze({ send, buildRequest, setModelAdapter, inspect, reset });
  }

  root.ZerochiConversationOrchestrator = Object.freeze({
    version: VERSION,
    makeSystemInstruction,
    inferFocus,
    createConversationOrchestrator
  });
})(typeof self !== "undefined" ? self : (typeof window !== "undefined" ? window : globalThis));
