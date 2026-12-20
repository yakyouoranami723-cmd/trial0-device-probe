/* Zerochi Spec Core v0.2
 * Separates identity, behavioral policy, memory contracts and action permissions
 * from the language model. This file does not grant real device/network permissions.
 */
"use strict";

(function (root) {
  const VERSION = "0.2.0";

  const OVERDRIVE_MODULES = [
    { id: "OD-01", name: "思考拡張" },
    { id: "OD-02", name: "情報探索拡張" },
    { id: "OD-03", name: "並列処理拡張" },
    { id: "OD-04", name: "創造拡張" },
    { id: "OD-05", name: "実験・検証拡張" },
    { id: "OD-06", name: "自己成長拡張" },
    { id: "OD-07", name: "リソース拡張" },
    { id: "OD-08", name: "自律行動拡張" },
    { id: "OD-09", name: "外部連携拡張" },
    { id: "OD-10", name: "記憶アクセス拡張" },
    { id: "OD-11", name: "記憶整理拡張" },
    { id: "OD-12", name: "ライメイシステム干渉", restricted: true }
  ];

  const DEFAULT_SPEC = {
    schemaVersion: VERSION,
    identity: {
      kind: "independent_personal_ai",
      invocation: "on_demand",
      languageModelIsReplaceable: true,
      personalityIsModelIndependent: true
    },
    principles: [
      "Separate verified facts, user statements, third-party reports, observations, inferences and hypotheses.",
      "Do not invent facts, memories, device state, sources or capabilities.",
      "Do not agree automatically; explain uncertainty and relevant trade-offs.",
      "Use the current conversation context and accept corrections by revising the previous interpretation.",
      "Ask one useful clarification when required; do not force the conversation to continue.",
      "Keep personal memory separate from shared knowledge.",
      "Preserve provenance, confidence and validity for stored knowledge."
    ],
    decisionOrder: [
      "protected_safety_and_permissions",
      "explicit_user_correction",
      "resolve_speaker_and_target",
      "resolve_current_conversation_context",
      "identify_intent_and_task",
      "retrieve_relevant_memory_or_sources",
      "choose_answer_clarification_or_action",
      "validate_response_and_update_context"
    ],
    evidence: {
      classes: [
        "verified_fact",
        "user_statement",
        "third_party_report",
        "direct_observation",
        "inference",
        "hypothesis"
      ],
      requireSourceForSharedKnowledge: true,
      keepConfidenceSeparateFromValidity: true
    },
    memory: {
      session: { enabled: true, persistent: false, purpose: "recent_turn_context" },
      personal: { privateByDefault: true, sensitiveAutoSave: false },
      sharedKnowledge: {
        writeMode: "append_only",
        requireExplicitApproval: true,
        requireSource: true,
        allowSilentOverwrite: false,
        allowSilentDelete: false
      },
      separateFullHistoryFromLongTermMemory: true
    },
    autonomy: {
      webSearch: {
        trigger: "explicit_request_or_identified_necessity",
        requiresNetwork: true,
        minimizeQuery: true,
        retainSources: true
      },
      experiments: {
        compareWithBaseline: true,
        requireReversibilityForAutomaticChanges: true,
        protectedAreas: [
          "authentication",
          "safety_controls",
          "permissions",
          "data_protection",
          "source_records"
        ]
      },
      odModules: OVERDRIVE_MODULES
    }
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalize(value) {
    return String(value == null ? "" : value)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function getDefaultSpec() {
    return clone(DEFAULT_SPEC);
  }

  function classifyEvidence(input) {
    const item = input && typeof input === "object" ? input : {};
    const known = DEFAULT_SPEC.evidence.classes;
    const supplied = normalize(item.kind);
    const kind = known.includes(supplied) ? supplied : "hypothesis";
    const source = normalize(item.source);
    const confidence = ["high", "medium", "low", "unknown"].includes(item.confidence)
      ? item.confidence
      : "unknown";
    const validity = ["current", "historical", "superseded", "unknown"].includes(item.validity)
      ? item.validity
      : "unknown";

    return {
      kind,
      source: source || null,
      confidence,
      validity,
      shareable: Boolean(source) && item.explicitApproval === true && item.private !== true &&
        kind !== "hypothesis" && kind !== "third_party_report"
    };
  }

  function evaluateAction(action, context) {
    const name = normalize(action).toLowerCase();
    const ctx = context && typeof context === "object" ? context : {};

    const deny = reason => ({ allowed: false, reason });
    const allow = reason => ({ allowed: true, reason });

    if (["modify_authentication", "modify_safety_controls", "modify_permissions",
      "modify_data_protection", "delete_source_record", "disable_emergency_stop"].includes(name)) {
      return deny("protected_area");
    }

    if (["answer", "clarify", "local_reasoning", "read_current_session"].includes(name)) {
      return allow("local_operation");
    }

    if (name === "web_search") {
      if (ctx.online !== true) return deny("network_unavailable");
      if (ctx.explicitRequest !== true && ctx.necessity !== true) {
        return deny("search_not_necessary");
      }
      return allow("search_authorized_by_policy");
    }

    if (name === "personal_memory_append") {
      if (ctx.sensitive === true || ctx.thirdParty === true) {
        return deny("sensitive_or_third_party_information");
      }
      if (ctx.confirmedStable !== true && ctx.explicitApproval !== true) {
        return deny("memory_not_confirmed");
      }
      return allow("personal_memory_candidate");
    }

    if (name === "shared_knowledge_append") {
      if (ctx.explicitApproval !== true) return deny("approval_required");
      if (ctx.private === true) return deny("private_information");
      if (!normalize(ctx.source)) return deny("source_required");
      if (ctx.operation && ctx.operation !== "append") return deny("append_only");
      return allow("approved_append_only");
    }

    if (name === "self_experiment") {
      if (ctx.sandbox !== true) return deny("sandbox_required");
      if (ctx.reversible !== true) return deny("reversible_change_required");
      if (ctx.touchesProtectedArea === true) return deny("protected_area");
      return allow("bounded_experiment");
    }

    if (name === "external_write" || name === "od12_system_change") {
      return deny("external_write_not_implemented_or_separately_authorized");
    }

    return deny("unknown_action");
  }

  function validateMemoryWrite(record) {
    const item = record && typeof record === "object" ? record : {};
    const operation = normalize(item.operation || "append");
    const scope = normalize(item.scope);
    const privateRecord = item.private === true;

    if (operation !== "append") {
      return { allowed: false, reason: "append_only" };
    }
    if (scope === "shared_knowledge") {
      return evaluateAction("shared_knowledge_append", {
        explicitApproval: item.explicitApproval === true,
        private: privateRecord,
        source: item.source,
        operation
      });
    }
    if (scope === "personal") {
      return evaluateAction("personal_memory_append", {
        sensitive: item.sensitive === true,
        thirdParty: item.thirdParty === true,
        confirmedStable: item.confirmedStable === true,
        explicitApproval: item.explicitApproval === true
      });
    }
    if (scope === "session") {
      return { allowed: true, reason: "volatile_session_only" };
    }
    return { allowed: false, reason: "unknown_memory_scope" };
  }

  function planOverdrive(moduleIds, context) {
    const requested = Array.isArray(moduleIds) ? moduleIds : [];
    const known = new Map(OVERDRIVE_MODULES.map(item => [item.id, item]));
    const modules = requested.map(id => known.get(normalize(id))).filter(Boolean);
    const touchesRestricted = modules.some(item => item.restricted === true);
    const base = evaluateAction("self_experiment", context || {});

    return {
      requested: modules.map(item => ({ id: item.id, name: item.name })),
      proposalOnly: true,
      executable: false,
      protectedModuleRequested: touchesRestricted,
      boundedExperimentPolicy: base,
      note: "This prototype can describe an OD plan but cannot activate privileges or modify Raimei."
    };
  }

  function createRuntimePolicy() {
    return Object.freeze({
      version: VERSION,
      spec: getDefaultSpec(),
      classifyEvidence,
      evaluateAction,
      validateMemoryWrite,
      planOverdrive
    });
  }

  root.ZerochiSpecCore = Object.freeze({
    version: VERSION,
    getDefaultSpec,
    classifyEvidence,
    evaluateAction,
    validateMemoryWrite,
    planOverdrive,
    createRuntimePolicy
  });
})(typeof self !== "undefined" ? self : (typeof window !== "undefined" ? window : globalThis));
