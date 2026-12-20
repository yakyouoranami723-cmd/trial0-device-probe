/* Zerochi Dialogue Manager v0.2
 * A small, deterministic conversation controller for the iPhone prototype.
 * It is not an LLM and does not claim open-domain language understanding.
 */
"use strict";

(function (root) {
  const VERSION = "0.2.0";
  const GREETING = /^(こんにちは|こんばんは|おはよう(?:ございます)?|やあ|おっす|もしもし|hello|hi|hey)[！!。\s]*$/i;
  const THANKS = /(ありがとう|ありがと|助かった|感謝|thanks|thank you)/i;
  const APOLOGY = /(ごめん|ごめんなさい|すまん|申し訳|sorry)/i;
  const FAREWELL = /(おやすみ|またね|じゃあね|バイバイ|さようなら|またあとで)/i;
  const MORE = /(もっと詳しく|詳しく教えて|もう少し詳しく|詳しく説明|続けて|続きを)/;
  const REFERENCE = /(それ|これ|あれ|そのこと|このこと|さっきの|前の話|今の話)/;
  const WHY = /(なぜ|どうして|なんで|理由|原因)/;
  const MEMORY_QUERY = /(覚えてる|覚えている|何を覚えて|記憶してる|記憶している)/;
  const MEMORY_STORE = /^(覚えて|記憶して|メモして|記録して)[：:、,\s]+(.+)$/;
  const REPAIR = /^(?:(?:いや\\s*そうじゃなくて)|(?:いや|いえ|違う|ちがう)[、,\\s]|(?:そうじゃなくて|そういう意味じゃなくて|そういうことじゃなくて))|^(?:違う|ちがう|いや|いえ)$/u;
  const ASSISTANT_REFERENCE = /(君|あなた|そっち|ゼロち|ゼロちゃん|私自身|僕自身|自分自身)/u;
  const ADDRESSED_SELF_STATE = /(?:君|あなた|そっち|ゼロち|ゼロちゃん|私自身|僕自身|自分自身).{0,20}(?:調子|体調|気分|状態|元気|どうしてる|大丈夫)/u;
  const BARE_SELF_STATE_QUESTION = /^(?:(?:今日は|ところで|ねえ)[、\\s]*)?(?:調子|体調|元気|大丈夫|どうしてる)(?:は|が|について|って)?(?:どう|どんな|教えて|聞きたい|知りたい|かな|ですか|でしょう|[?？])/u;
  const TOPIC_MARKERS = [
    { pattern: /(音響|PA|ミキサー|マイク|スピーカー|返し|モニター)/i, topic: "音響" },
    { pattern: /(照明|DMX|スポット|ピンスポ|明かり)/i, topic: "照明" },
    { pattern: /(転換|セッティング|撤収|仕込み)/, topic: "転換" },
    { pattern: /(ライメイ|ライト|オト|ゼロち|Trial Zero)/i, topic: "ライメイ" },
    { pattern: /(学校|授業|大学|受験|勉強|面接)/, topic: "学校・勉強" },
    { pattern: /(開発|プログラム|プログラミング|コード|実装|モデル|学習)/, topic: "開発" },
    { pattern: /(ゲーム|ポケモン|妖怪ウォッチ|ダンボール戦機)/, topic: "ゲーム" },
    { pattern: /(レジン|工作|制作|作った|作成)/, topic: "ものづくり" }
  ];

  function normalize(value) {
    return String(value == null ? "" : value)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function clean(value) {
    return normalize(value).replace(/[。！？!?…]+$/u, "").trim();
  }

  function detectTopic(text) {
    for (const item of TOPIC_MARKERS) {
      if (item.pattern.test(text)) return item.topic;
    }
    return null;
  }

  function isAssistantStateQuestion(text) {
    const asksAboutState = /(どう|教えて|聞きたい|聞かせて|知りたい|かな|[?？])/u.test(text);
    return (ADDRESSED_SELF_STATE.test(text) && asksAboutState) ||
      BARE_SELF_STATE_QUESTION.test(text);
  }

  function createDialogueManager(options) {
    const config = options && typeof options === "object" ? options : {};
    const policy = root.ZerochiSpecCore && typeof root.ZerochiSpecCore.createRuntimePolicy === "function"
      ? root.ZerochiSpecCore.createRuntimePolicy()
      : null;

    const state = {
      turnCount: 0,
      currentTopic: null,
      previousUserMessage: null,
      previousAssistantMessage: null,
      pendingQuestion: null,
      sessionFacts: [],
      recentTurns: [],
      lastIntent: null,
      lastFocus: null
    };

    function result(intent, message, extra) {
      const metadata = extra && typeof extra === "object" ? extra : {};
      return {
        intent,
        message,
        topic: state.currentTopic,
        target: metadata.target || (state.lastFocus && state.lastFocus.target) || null,
        turn: state.turnCount,
        specVersion: policy ? policy.version : null
      };
    }

    function rememberTurn(userMessage, assistantMessage, intent) {
      state.recentTurns.push({ role: "user", text: userMessage, turn: state.turnCount });
      state.recentTurns.push({ role: "assistant", text: assistantMessage, intent, turn: state.turnCount });
      if (state.recentTurns.length > 24) {
        state.recentTurns.splice(0, state.recentTurns.length - 24);
      }
    }

    function finish(intent, message, userMessage, nextQuestion, focus) {
      state.previousUserMessage = userMessage;
      state.previousAssistantMessage = message;
      state.lastIntent = intent;
      state.pendingQuestion = nextQuestion || null;
      if (focus) {
        state.lastFocus = focus;
      } else if (state.currentTopic && ["experience", "problem", "reference", "why", "question",
        "opinion_request", "topic_open", "expand", "correction_reframed"].includes(intent)) {
        state.lastFocus = { kind: "topic", target: "topic", value: state.currentTopic };
      } else {
        state.lastFocus = { kind: intent, target: null, value: null };
      }
      rememberTurn(userMessage, message, intent);
      return result(intent, message, { target: state.lastFocus.target });
    }

    function selfStateReply(input, intent) {
      const message = intent === "self_state_repair"
        ? "あ、私自身の状態を聞いてくれていたんだね。今この会話では、入力を受け取って返答できているよ。人間のような体調や気分は持たないので、機能面では会話に応答中という状態だよ。"
        : intent === "self_state_followup"
          ? "私自身についての話だね。人間のように元気や疲れを感じるわけではないけれど、今はこの会話に応答できているよ。"
          : "聞いてくれてありがとう。今この会話では、入力を受け取って返答できているよ。人間のような体調や気分は持たないので、機能面では会話に応答中という状態だね。";
      return finish(intent, message, input, null, {
        kind: "assistant_state",
        target: "assistant",
        value: "runtime_response_available"
      });
    }

    function reply(text) {
      const input = clean(text);
      if (!input) return result("empty", "メッセージが空みたい。話したいことを入力してね。");

      state.turnCount += 1;

      // A correction has priority over generic topic and fallback handling.
      // Re-evaluate its target instead of merely acknowledging the word "違う".
      if (REPAIR.test(input)) {
        if (isAssistantStateQuestion(input) ||
          (ASSISTANT_REFERENCE.test(input) &&
            state.lastFocus && state.lastFocus.kind === "assistant_state")) {
          return selfStateReply(input, "self_state_repair");
        }

        const correctedTopic = detectTopic(input);
        if (correctedTopic) {
          state.currentTopic = correctedTopic;
          return finish("correction_reframed",
            "了解。話題を「" + correctedTopic + "」に修正したよ。前の受け取り方はいったん取り消して、この話として続けよう。",
            input, "この話のどこを確認したい？",
            { kind: "topic", target: "topic", value: correctedTopic });
        }

        return finish("correction",
          "受け取り方が違っていたんだね。前の解釈にこだわらず修正するよ。どの部分をどう受け取ればいい？",
          input, "対象や意図を一言で教えて。", { kind: "correction", target: null, value: null });
      }

      // In a direct chat, an unqualified state question is normally addressed to the assistant.
      // Check it before topic detection so words such as 調子 do not become fake topics.
      if (isAssistantStateQuestion(input)) {
        return selfStateReply(input, "self_state_question");
      }

      if (GREETING.test(input)) {
        const message = state.turnCount <= 1
          ? "こんにちは。今日は何を話そうか？"
          : "こんにちは。続きの話でも、新しい話でも大丈夫だよ。";
        return finish("greeting", message, input, "何か話したいことはある？",
          { kind: "greeting", target: null, value: null });
      }

      if (THANKS.test(input) && input.length <= 32) {
        return finish("thanks", "どういたしまして。役に立ったならよかった。", input, null);
      }

      if (APOLOGY.test(input) && input.length <= 48) {
        return finish("apology", "大丈夫。気にしなくていいよ。続きから進めよう。", input, null);
      }

      if (FAREWELL.test(input)) {
        return finish("farewell", "またね。ここまでの話はこの画面を閉じると消えるので、必要な内容は別に保存しておいてね。", input, null);
      }

      const storeMatch = input.match(MEMORY_STORE);
      if (storeMatch) {
        const fact = clean(storeMatch[2]);
        if (fact.length > 180) {
          return finish("memory_limit", "この試験では短いメモだけ扱うよ。180文字以内にまとめてみて。", input, null);
        }
        const decision = policy
          ? policy.validateMemoryWrite({
              scope: "session",
              operation: "append",
              explicitApproval: true,
              source: "user_current_turn"
            })
          : { allowed: true };
        if (!decision.allowed) {
          return finish("memory_rejected", "その内容は、この試作の記憶ルールでは保存できないよ。", input, null);
        }
        state.sessionFacts.push({ text: fact, turn: state.turnCount });
        if (state.sessionFacts.length > 20) state.sessionFacts.shift();
        return finish("memory_store", "この画面を開いている間のメモとして記録したよ。ページを閉じたり再読み込みしたりすると消える、一時的な記憶だよ。", input, null);
      }

      if (MEMORY_QUERY.test(input)) {
        if (!state.sessionFacts.length) {
          return finish("memory_empty", "この会話画面では、まだメモを受け取っていないよ。『覚えて：〇〇』の形で伝えてくれた内容だけ、一時的に覚えておける。", input, null);
        }
        const facts = state.sessionFacts.slice(-5)
          .map((item, index) => (index + 1) + ". " + item.text).join("\n");
        return finish("memory_recall", "この画面で受け取ったメモはこれだよ。\n" + facts, input, null);
      }

      if (MORE.test(input)) {
        if (state.currentTopic) {
          return finish("expand", "「" + state.currentTopic + "」の話だね。もう少し詳しく説明するには、どの部分を知りたいか教えて。分からない情報を勝手に補わず、確認しながら進めるよ。", input, "どの部分を詳しく知りたい？");
        }
        return finish("expand_unknown", "もちろん。どの話を詳しくする？直前の話題を一言で教えてくれたら、そこから整理するよ。", input, null);
      }

      if (REFERENCE.test(input) && input.length <= 48) {
        if (state.currentTopic) {
          return finish("reference", "今の話題は「" + state.currentTopic + "」だと受け取っているよ。違うものを指していたら、対象を教えて。", input, "「" + state.currentTopic + "」のことを指している？");
        }
        return finish("reference_unknown", "「それ」が何を指しているか、まだ特定できないよ。対象をもう一度教えてくれる？", input, null);
      }

      if (state.pendingQuestion &&
        /^(はい|うん|そう|そうだよ|そうです|いいえ|いや|違う|ちがう|たぶん|わからない)[。！!、\s]*$/u.test(input)) {
        const pending = state.pendingQuestion;
        state.pendingQuestion = null;
        if (/違う|ちがう|いいえ|いや/u.test(input)) {
          return finish("negative_followup", "了解、こちらの受け取り方が違ったね。どの部分が違うか教えて。", input, null);
        }
        return finish("positive_followup", "分かった。「" + (state.currentTopic || pending) + "」について続けよう。いちばん確認したいところはどこ？", input, null);
      }

      if (WHY.test(input)) {
        const topic = state.currentTopic;
        if (topic) {
          return finish("why", "「" + topic + "」について、理由を知りたいんだね。今の情報だけでは原因を断定できないので、何が起きたかをもう少し教えて。", input, "何が起きたのか、具体的に教えてくれる？");
        }
        return finish("why_unknown", "理由を整理したいんだね。何についての理由か、対象を教えて。", input, null);
      }

      // "どう思う？" inherits an explicitly established assistant-state focus.
      // Otherwise it applies to the current topic, or asks for a missing target.
      if (/(どう思う|意見を聞かせて|感想を聞かせて)/u.test(input)) {
        if (state.lastFocus && state.lastFocus.kind === "assistant_state") {
          return selfStateReply(input, "self_state_followup");
        }
        const focusedTopic = state.lastFocus && state.lastFocus.kind === "topic"
          ? state.lastFocus.value
          : null;
        if (focusedTopic) {
          return finish("opinion_request", "「" + focusedTopic + "」についての意見だね。判断材料がまだ足りないので、目的や重視している条件を教えてくれる？", input, "何をいちばん重視している？");
        }
        return finish("opinion_unknown", "もちろん。何についての意見を聞きたい？対象を教えて。", input, null);
      }

      const explicitTopic = detectTopic(input);
      if (explicitTopic) state.currentTopic = explicitTopic;

      if (/(何話そう|何を話そう|話題がない|暇|ひま)/u.test(input)) {
        const suggestions = state.currentTopic
          ? "今の「" + state.currentTopic + "」の続き、最近あったこと、気になっていることのどれかから始められるよ。"
          : "最近あったこと、作っているもの、学校や趣味で気になっていることから始められるよ。";
        return finish("topic_suggestion", suggestions, input, "どれか気になる話題はある？");
      }

      if (/(困った|困ってる|うまくいかない|失敗した|できなかった|難しい|大変だった)/u.test(input)) {
        const topic = state.currentTopic || explicitTopic;
        const message = topic
          ? "「" + topic + "」でうまくいかないことがあったんだね。まず状況を整理しよう。"
          : "うまくいかないことがあったんだね。まず状況を整理しよう。";
        return finish("problem", message, input, "何が起きた？");
      }

      if (/(今日は|今日|さっき|この前|最近).*(した|だった|行った|作った|やった|担当した|見た|聞いた)/u.test(input)) {
        const topic = state.currentTopic || "今日の出来事";
        return finish("experience", "そうだったんだ。「" + topic + "」のことだね。どんなところが印象に残った？", input, "いちばん印象に残ったことは何？");
      }

      if (/[？?]$/u.test(input) || /(ですか|ますか|なの|って何|とは|どうすれば|どうしたら)/u.test(input)) {
        if (state.currentTopic) {
          return finish("question", "「" + state.currentTopic + "」についての質問だね。今の会話情報だけでは正確な答えを出せないので、前提や状況をもう少し教えて。", input, "どんな状況で知りたい？");
        }
        return finish("question_unknown", "質問として受け取ったよ。正確に答えるために、対象や前提をもう少し具体的に教えて。", input, null);
      }

      if (explicitTopic) {
        return finish("topic_open", "「" + explicitTopic + "」の話だね。そこについて話そう。", input, "今は何が気になっている？");
      }

      if (input.length <= 12) {
        return finish("short_message", "なるほど。もう少しだけ背景を教えてくれる？話の流れをつかみたい。", input, null);
      }

      return finish("fallback", "発言は受け取ったよ。ただ、まだ意図をうまく特定できていない。質問・相談・雑談のどれに近いか、少し補足してくれる？", input, "何を一番手伝えばいい？");
    }

    function inspect() {
      return {
        turnCount: state.turnCount,
        currentTopic: state.currentTopic,
        pendingQuestion: state.pendingQuestion,
        sessionFacts: state.sessionFacts.map(item => ({ ...item })),
        recentTurns: state.recentTurns.map(item => ({ ...item })),
        lastIntent: state.lastIntent,
        lastFocus: state.lastFocus ? { ...state.lastFocus } : null,
        specVersion: policy ? policy.version : null
      };
    }

    function reset() {
      state.turnCount = 0;
      state.currentTopic = null;
      state.previousUserMessage = null;
      state.previousAssistantMessage = null;
      state.pendingQuestion = null;
      state.sessionFacts = [];
      state.recentTurns = [];
      state.lastIntent = null;
      state.lastFocus = null;
    }

    return Object.freeze({ reply, inspect, reset });
  }

  root.ZerochiDialogue = Object.freeze({
    version: VERSION,
    createDialogueManager,
    normalize,
    detectTopic,
    isAssistantStateQuestion
  });
})(typeof self !== "undefined" ? self : (typeof window !== "undefined" ? window : globalThis));
