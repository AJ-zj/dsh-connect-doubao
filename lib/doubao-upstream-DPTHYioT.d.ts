interface DoubaoCredentials {
  /** Cookie pairs ready for a `Cookie:` header. */
  header: string;
  /** Individual pairs, for selective use (e.g. msToken in a query string). */
  pairs: Map<string, string>;
  /** True when a usable session was loaded. */
  ok: boolean;
  /** Human-readable reason when `ok` is false. Never contains a secret. */
  reason?: string;
}
/**
 * How long a loaded session stays in the process cache.
 *
 * Not a security boundary: DPAPI unprotect costs a PowerShell child process, and
 * every upstream call wants the header, so the cache is what keeps a chat turn
 * from spawning one process per request. Doubao rotates its own cookies
 * server-side; the first rejected request is the accurate expiry signal.
 */
declare const CREDENTIAL_TTL_MS: number;
/**
 * Core cookie names Doubao actually requires to authenticate an account.
 *
 * `browserLogin()` still waits briefly for the full 9-cookie jar below so
 * anti-bot and expiry cookies (`sid_guard`, `ttwid`, `s_v_web_id`, ...) are
 * captured whenever issued, while `loadBrowserCredentials()` will not discard an
 * otherwise working session merely because an auxiliary tracking cookie was
 * blocked or delayed on a user's machine.
 */
declare const CORE_AUTH_COOKIE_NAMES: readonly ["sessionid", "sessionid_ss", "sid_tt", "uid_tt"];
/**
 * Full cookie set Doubao's web/client stack normally sets.
 * Verified in M1/M2: this exact set authenticated while the app was closed.
 */
declare const REQUIRED_COOKIE_NAMES: readonly ["sessionid", "sessionid_ss", "sid_tt", "sid_guard", "uid_tt", "ttwid", "odin_tt", "passport_csrf_token", "s_v_web_id"];
/** Seal browser-harvested cookies to disk. Throws on a DPAPI failure. */
declare function saveBrowserCredentials(pairs: Map<string, string>): void;
/** Read the sealed browser session, or `undefined` when absent/unusable. */
declare function loadBrowserCredentials(): DoubaoCredentials | undefined;
/** True when a sealed browser session exists on disk. */
declare function hasBrowserCredentials(): boolean;
/** Drop the sealed session (a re-login always overwrites it). */
declare function clearBrowserCredentials(): void;
/**
 * The session this plugin runs on: the sealed browser sign-in, or a failure that
 * tells the user what to do about it.
 *
 * Cached in process memory for `CREDENTIAL_TTL_MS` because the read costs a
 * PowerShell child process. A failure is reported as `{ ok: false, reason }`
 * rather than thrown so the provider can surface an actionable message instead
 * of a stack trace; the login route drops this cache, so a fresh scan is visible
 * immediately. Missing-file (`ENOENT`) reads are cheap and never cached, so a
 * CLI sign-in is picked up immediately without a restart.
 */
declare function loadDoubaoCredentials(options?: {
  force?: boolean;
}): DoubaoCredentials;
/** Drop the in-memory cache. Used by tests and by explicit user refresh. */
declare function invalidateCredentialCache(): void;
/**
 * Revoke the sealed session on disk as well.
 *
 * Called when the server refuses the session. Replacing it needs a fresh QR
 * scan, so keeping the file would only make every later request fail the same
 * way while the card still showed a signed-in account — the user's fix
 * (「重新登录」) would then look like it had no effect. Deleting it makes the
 * next request say "log in", which is the truth.
 */
declare function clearCredentialCache(): void;
/**
 * Doubao model catalog.
 *
 * Doubao DOES let the caller pick a model. The choice travels in the request
 * body at TWO mirrored locations, and upstream ignores the request if only one
 * is written:
 *
 *   option.model_config.model_item_key       ← numeric or slug
 *   option.aggregate_params.model_item_key   ← same value, same body
 *
 * Every id below was read off a real request the desktop app sent, not inferred.
 * They are NOT interchangeable with numbers that appear elsewhere in the body:
 * `aggregate_params.mode_id` is also often "3", but it means the 对话/工作 mode
 * switch, NOT the Turbo model. The two are named apart throughout this codebase
 * precisely because the collision is easy to fall into.
 *
 * ⚠️ ENCODING IS MIXED. `seed-lite-7b` is a string slug; `3`, `5` and `9` are
 * numeric enum values. They travel as JSON strings either way and MUST be
 * forwarded verbatim — never parsed to a number, or the slug is lost.
 *
 * 推理强度 (reasoning effort) is a separate axis. It travels as
 * `reasoning_effort` (mirrored like the model) and, redundantly, as
 * `need_deep_think = 10000 + level` plus `ext.use_deep_think`. See
 * {@link DOUBAO_REASONING_LEVELS} for which levels are verified.
 *
 * @module dsh-connect-doubao/catalog
 */
/** Provider route id this bundle owns. */
declare const DOUBAO_PROVIDER = "doubao";
/** Shown in the DSH model picker. */
declare const DOUBAO_PROVIDER_DISPLAY_NAME = "豆包（Doubao）";
/**
 * How much context a Doubao conversation holds, in tokens.
 *
 * NOT 256k. Doubao's real ceiling is on the request BODY: 262,144 UTF-8 bytes,
 * measured 2026-11-22 (262,144 ASCII characters pass, 262,145 fail). The
 * server answers an oversized body with 710020202 "common invalid param", not
 * with a context-length error, so a window that merely *looks* like 256k
 * silently breaks the host's compaction: it would let history grow to a
 * threshold of ~158k tokens — roughly 475 KB of Chinese — and every request
 * past the byte wall fails with no way back.
 *
 * The estimator prices whitespace at 0.25 tokens/char, i.e. the worst case is
 * 4 UTF-8 bytes per token. The host's default compaction trigger for this
 * window is `min(W × 0.8, W − O − 65536)` = 54,272 tokens, i.e. 217,088 bytes
 * in the worst case — under the 262,144-byte wall with room for the tool
 * contract. A smaller window is NOT safe: at 64k the default headroom alone
 * (65,536) exceeds `W − O`, the compaction policy fails to resolve, and no
 * automatic compaction runs at all.
 *
 * The shim's own byte-budget fitter is the backstop when this still overflows.
 */
declare const DOUBAO_CONTEXT_WINDOW = 128000;
/**
 * Output ceiling, in tokens.
 *
 * Deliberately modest: the compaction trigger is `W − O − headroom`, so a
 * large reservation here would shrink the usable input window for no gain —
 * Doubao's subscription quota, not this number, is the real bound on replies.
 */
declare const DOUBAO_MAX_TOKENS = 8192;
/**
 * `option.agent_mode` / `ext.agent_mode`.
 *
 * VERIFIED AGAINST A CDP-CAPTURED REQUEST (2026-10-22, 对话 mode):
 *
 *   agent_mode 2  →  普通对话
 *   agent_mode 1  →  「工作任务」 (every turn is handed to `Agent-GeneralTask`)
 *
 * The previous revision of this constant said 1 for chat and carried a comment
 * claiming work mode sends 2 — BOTH were backwards, and sending 1 is exactly
 * what made every request from this plugin look like a work task.
 *
 * Task mode used to end in `710010702` because the executing runtime was the
 * desktop app's CUA process. Since 0.4.1 the plugin answers the server's
 * `tool_local` commands over HTTP instead, so task turns complete.
 */
declare const CHAT_AGENT_MODE = 2;
/** 「工作任务」 mode. Requires the `tool_local` responder — see `doubao-upstream.ts`. */
declare const TASK_AGENT_MODE = 1;
/**
 * Which machine runs a 「工作任务」.
 *
 * Read off the desktop client's own enum (`ai-views` bundle, module 941658):
 *
 *   RuntimeType_Cloud_VM  = 1   → 「工作任务 · 云电脑」: ByteDance's VM executes
 *   RuntimeType_Local_PC  = 2   → 「工作任务 · 本地电脑」: THIS machine executes
 *
 * The plugin uses 2 on purpose: the cloud VM's artefacts are unreachable from an
 * external client, whereas the local runtime is this very machine — the same one
 * the Harness already executes tools on.
 */
declare const TASK_RUNTIME_CLOUD_VM = 1;
declare const TASK_RUNTIME_LOCAL_PC = 2;
/**
 * Sandbox authorisation level.
 *
 * `2` is what the client sends with its 「全部允许」 authorisation setting (read
 * off the same captured task request). The cloud uses it to decide how freely it
 * may plan file and command actions inside the declared workspace.
 */
declare const TASK_SANDBOX_AUTH_ALLOW_ALL = 2;
/**
 * A reasoning-effort level.
 *
 * `level` is Doubao's own ordinal and maps onto the wire as
 * `reasoning_effort` and `need_deep_think = 10000 + level`.
 *
 * `level` IS Doubao's `reasoning_effort` — the two are the same number, not two
 * parallel scales. It also feeds `need_deep_think = 10000 + level` and
 * `ext.use_deep_think`. So 高 is `reasoning_effort: 5` AND
 * `need_deep_think: 10005`; there is no separate "tier" numbering anywhere.
 *
 * All three values were read off the running desktop app by diffing the config
 * it re-serialises when the level is switched (M8 续二). They are not inferred
 * and not extrapolated from a pattern.
 */
interface DoubaoReasoningLevel {
  /**
   * DSH-facing label. The five this catalog names are `low|mid|high|xhigh|max`,
   * but the client menu is not limited to them (自动 publishes 中 at ordinal 8), so
   * an unnamed ordinal carries its own decimal spelling instead of being dropped.
   */
  id: 'low' | 'mid' | 'high' | 'xhigh' | 'max' | (string & {});
  name: string;
  /** The value sent as `reasoning_effort`; also `need_deep_think - 10000`. */
  level: number;
  /** True when `level` was observed on the running client. */
  verified: boolean;
}
declare const DOUBAO_REASONING_LEVELS: readonly DoubaoReasoningLevel[];
/** The level used when a request names none. Verified on the wire. */
declare const DEFAULT_REASONING_LEVEL_ID = "high";
/** Reasoning level for an id, falling back to the default. */
declare function findReasoningLevel(id: string | undefined): DoubaoReasoningLevel;
/** The catalog entry for a wire ordinal, or undefined for one it does not know. */
declare function reasoningLevelOf(ordinal: number | undefined): DoubaoReasoningLevel | undefined;
/**
 * The wire spelling of an ordinal.
 *
 * `model_extra_params.reasoning_effort` for 2.1 Lite is a STRING in the captured
 * request, and that string is the level's name-id, not its number. An ordinal
 * with no catalog entry falls back to its own decimal form, so a level Doubao
 * adds later still travels instead of snapping back to 高.
 */
declare function levelIdOf(ordinal: number): string;
/**
 * `need_deep_think` / `ext.use_deep_think` — the 深度思考 switch.
 *
 * CDP-captured 2026-10-23, the same conversation sent with the switch OFF and ON:
 *
 *   off →  option.need_deep_think: 0   ext.use_deep_think: "0"
 *   on  →  option.need_deep_think: 3   ext.use_deep_think: "3"
 *
 * `3` is what the switch sends — NOT `10000 + reasoning_effort`. That shape
 * (10005 at 高) was this plugin's own invention, and sending it produced no
 * thinking at all: every frame still carried `block_type: 10000` and the reply
 * agent was `pc_general_nocot_agent` (no-CoT).
 *
 * The two axes are independent: effort still travels as `reasoning_effort`
 * 3/4/5, while this flag only says whether the model may think before answering.
 */
declare const DEEP_THINK_OFF = 0;
declare const DEEP_THINK_ON = 3;
/** `need_deep_think` value for the switch state. */
declare function needDeepThinkValue(deepThink: boolean): number;
/**
 * Doubao's skill table, transcribed verbatim from the client bundle
 * (`{FreeChat:0, SkillWrite:2, SkillImageGen:3, …}`), not inferred.
 *
 * `skill_id` is the decimal string of `skill_type`; the two are ALWAYS the same
 * number, which is why a plain turn carries `{"skill_id":"0","skill_type":0}`.
 * On the wire it is a JSON STRING inside `ext.input_skill`.
 *
 * There is no separate HTTP endpoint for text-to-image in the client — the only
 * generation URL is `/creativity/canvas/exec`, which is the image EDITOR
 * (cutout / outpaint / layer split). So a skill turn must go through
 * `/chat/completion`, and it does: verified 2026-11-02, `skill_type: 3` returns
 * real `rc_gen_image/*.jpeg` artefacts from Seedream 5.0.
 */
declare const DOUBAO_SKILLS: {
  readonly freeChat: 0;
  readonly write: 2;
  readonly imageGen: 3;
  readonly search: 4;
  readonly translate: 5;
  readonly read: 6;
  readonly webpage: 7;
  readonly deepSearch: 8;
  readonly musicGen: 9;
  readonly edu: 11;
  readonly codeInterpreter: 13;
  readonly codeAssistant: 16;
  readonly videoGeneration: 17;
  readonly aiPPT: 18;
};
type DoubaoSkillName = keyof typeof DOUBAO_SKILLS;
/** The `ext.input_skill` JSON string for a skill; undefined means plain chat. */
declare function inputSkillOf(skill: DoubaoSkillName | undefined): string | undefined;
/**
 * `block_type` of a creation (image-generation) block.
 *
 * Shape, from a captured stream:
 *   content.creation_block.creations[] = {
 *     type: 1,                       // 1 = image
 *     id: "<task id>",
 *     image: { key, status, image_ori{url,width,height}, image_preview{…}, image_thumb{…} }
 *   }
 */
declare const CREATION_BLOCK_TYPE = 2074;
/**
 * DSH-side alias for "generate an image".
 *
 * NOT a Doubao `model_item_key` — Doubao has no model by this name. Selecting it
 * makes the shim send an ordinary chat turn with `input_skill: imageGen`, and
 * Doubao answers with Seedream. Keeping it in the catalog is what puts 生图 in
 * DSH's model picker without inventing a second UI.
 */
declare const DOUBAO_IMAGE_MODEL_ID = "image-gen";
declare const DOUBAO_IMAGE_MODEL_NAME: string;
/** The chat model a skill turn rides on: the app's own default. */
declare const SKILL_CARRIER_MODEL_ID = "0";
interface DoubaoModelInfo {
  /**
   * Catalog id, and the exact `model_item_key` to put on the wire. These are the
   * same string on purpose: DSH keys every join on the model id, so keeping them
   * identical removes a translation layer that could only be wrong.
   */
  id: string;
  /** UI name, verbatim from the desktop app's picker. */
  name: string;
  /**
   * Status badge shown next to the name, exactly as the app renders it.
   * `undefined` when the app shows no badge.
   *
   * Note 「即将下线」 is NOT a property of the Turbo model: the app publishes
   * TWO Turbo entries and only the retiring one carries it.
   */
  badge?: string;
  /**
   * Whether this route can actually think.
   *
   * NOT the same as "the app shows a reasoning-effort picker for it": the picker
   * is drawn from the app's own model menu, while this flag is what DSH uses to
   * decide whether to offer 低/中/高 at all. Measured 2026-11-07 — see
   * {@link NO_THINKING_MODEL_IDS}.
   */
  reasoning: boolean;
  /** True when the model runs in 「工作任务」 (`mode_id: "3"`, `agent_mode: 1`) mode. */
  taskMode?: boolean;
  /**
   * Billing-multiplier tag exactly as the client menu renders it ("0.65x"), or
   * a campaign label ("限时优惠 0.01x").
   *
   * DISPLAY ONLY. The plugin bills nothing and cannot verify what the server will
   * charge, so this is the client's own claim, shown unchanged and attributed.
   */
  rate?: DoubaoModelRate;
  /**
   * The thinking levels THIS model offers, in the client menu's own order.
   *
   * Absent on entries read from the IndexedDB cache (that source carries no
   * config) and on the static catalog, where the catalog-wide list applies. It
   * matters because the menu is per-model: GLM publishes 低/高/最高 while 2.1 Lite
   * publishes 低/中/高, so one shared list is wrong for at least one of them.
   */
  reasoningOptions?: readonly DoubaoReasoningOption[];
}
/** A menu tag that states a price multiplier or a campaign. */
interface DoubaoModelRate {
  /** The tag text verbatim, e.g. "0.65x" or "限时优惠 0.01x". */
  text: string;
  /** `ratio` is a plain multiplier; `promo` is a campaign label. */
  kind: 'ratio' | 'promo';
}
/** One selectable thinking level, as the client declares it for ONE model. */
interface DoubaoReasoningOption {
  /** Doubao's ordinal, sent as `reasoning_effort`. */
  level: number;
  /** The client's own label for it (低 / 中 / 高 / 极高 / 最高). */
  name: string;
}
/**
 * The entries DSH may offer.
 *
 * WHY THESE ENTRIES. Doubao groups models by MODE, and the model list is per-mode:
 *
 *   对话       → 豆包 快速 (0), 豆包 2.1 Turbo·专家 (3)
 *   工作任务   → 自动 (9), 2.1 Lite (seed-lite-7b), 2.1 Pro (5), Turbo (3)
 *
 * The 「工作任务」 group (`seed-lite-7b`, `5`, `9`) runs through `Agent-GeneralTask`
 * (`mode_id: "3"`, `agent_mode: 1`) and requires Doubao's separate local runtime.
 * The plugin satisfies that runtime's own bookkeeping (session dirs, board,
 * trajectory log) locally and bridges the real filesystem commands it dispatches
 * onto the DSH tools this request declared, so DSH executes them under the
 * session's permissions. Unmappable operations fail explicitly instead of being
 * reported complete.
 *
 * MEASURED, 2026-10-22: `model_item_key` is forwarded verbatim (the server stores
 * it on the message), but in 对话 mode it does NOT change what answers —
 * 0 / 3 / 5 / seed-lite-7b AND a deliberately bogus key all returned answers of
 * indistinguishable length and latency (12.3–14.0 s). So this list is honest
 * about what the PICKER can offer; it does not claim per-key routing.
 *
 * 「豆包 快速」 leads because it is the app's own chat-mode default, so an
 * unconfigured install reproduces the app rather than something that merely
 * happens to work.
 */
declare const DOUBAO_MODELS: readonly DoubaoModelInfo[];
/** True when `id` is a 「工作任务」-mode model (`seed-lite-7b`, `5`, `9`). */
declare function isTaskModel(id: string | undefined): boolean;
/**
 * Entries that exist in the desktop app but are deliberately NOT offered here.
 *
 * Kept as data rather than a comment so the README and any future UI can state
 * the reason from one place — and so re-adding one is a deliberate act that has
 * to confront this note.
 */
declare const DOUBAO_UNAVAILABLE_MODELS: readonly {
  id: string;
  name: string;
  reason: string;
}[];
/**
 * The model used when a request names none.
 *
 * 「豆包 快速」 is the app's own chat-mode default — `menuConfV2`'s
 * `default_select_mode_map.chat` points at it — so leaving it unnamed here
 * reproduces what the desktop app would have done. Spelled out rather than
 * taken from `DOUBAO_MODELS[0]`, so reordering the list cannot silently change
 * which model an unconfigured session gets.
 */
declare const DOUBAO_DEFAULT_MODEL_ID = "0";
/**
 * Catalog entry for a model id, falling back to {@link DOUBAO_DEFAULT_MODEL_ID}.
 *
 * An id the catalog does not know resolves to the default rather than throwing:
 * a stale id in a saved session should degrade to a working model, not break
 * the request. `describeRequestedModel` in the shim is what surfaces the miss.
 */
declare function findDoubaoModel(id: string | undefined): DoubaoModelInfo;
/** True when the key is a catalog entry this release knows by name. */
declare function isKnownModelId(id: string | undefined): boolean;
/** Entries as pi-ai-shaped descriptors, for model discovery. */
interface DiscoveredDoubaoModel {
  id: string;
  name: string;
  contextWindow: number;
  maxTokens: number;
  inputModalities: ('text' | 'image')[];
  reasoning: boolean;
}
/**
 * Model ids measured to never think, whatever the 深度思考 switch says.
 *
 * 「豆包 快速」 is served by a no-CoT agent: with the switch ON and effort 高 the
 * reply still came back `thinking: false` and the frames carried no 10040
 * container, while the identical request on 2.1 Pro flipped to `thinking: true`.
 * Discovered catalogs come from the client's own menu dump, which marks every
 * entry as reasoning-capable, so this set has to be applied AFTER discovery —
 * otherwise the picker would keep advertising a control that does nothing.
 */
declare const NO_THINKING_MODEL_IDS: ReadonlySet<string>;
/** Whether a model can think, by measurement rather than by menu declaration. */
declare function supportsReasoning(id: string): boolean;
/**
 * Publish the catalog as pi-ai model descriptors.
 *
 * `models` defaults to the static list but is normally the DISCOVERED one — the
 * caller passes whatever the client cache currently reports, so a model Doubao
 * ships appears without a plugin release.
 */
declare function discoverDoubaoModels(models?: readonly DoubaoModelInfo[]): DiscoveredDoubaoModel[];
/**
 * Narrow the catalog to the ids the user has ticked.
 *
 * Selecting an entry now genuinely selects a model, so this is a real
 * restriction — but it still only decides WHICH ENTRIES APPEAR IN DSH's MODEL
 * PICKER; the per-request choice is made by the DSH session, not here.
 *
 * `undefined` (never configured) serves the whole catalog: a first-run install
 * must show its models. Ids that no longer exist are dropped.
 *
 * A model DISCOVERED after the user last saved is kept even when it is not in
 * their tick list — otherwise a new Doubao release would be invisible until the
 * user thought to reopen the card and re-save, which is exactly the staleness
 * this path exists to remove.
 */
declare function enabledModelsOf(enabledIds: string[] | undefined, models?: readonly DoubaoModelInfo[]): DoubaoModelInfo[];
/** One catalog entry as the card's checklist consumes it. */
interface DoubaoCatalogEntry {
  /** The real `model_item_key`. */
  id: string;
  name: string;
  /** Status badge, or null when the app shows none. */
  badge: string | null;
  /** Billing-multiplier / campaign tag from the client, or null. Display only. */
  rate: DoubaoModelRate | null;
  /** Reasoning-effort levels this model offers. */
  reasoningLevels: Array<{
    id: string;
    name: string;
    level: number;
    verified: boolean;
  }>;
}
declare function doubaoCatalogEntries(models?: readonly DoubaoModelInfo[]): DoubaoCatalogEntry[];
/**
 * Prompt-level tool calling for a provider that has no tool channel.
 *
 * WHY THIS EXISTS. Doubao's `/chat/completion` silently ignores an OpenAI-style
 * `tools` array — measured 2026-10-22: the request succeeded, the model used its
 * OWN server-side skills (a 「正在搜索」 block appeared) and never once referenced
 * the functions we declared. A bogus `model_item_key` is accepted the same way,
 * so this is not validation we can trigger: the field simply is not read.
 *
 * So the tools are carried in the only channel that IS read — the prompt text —
 * and the model's answer is parsed back into standard `tool_calls`. This is a
 * simulation, not a native tool channel. Parsed calls are restricted to tools
 * declared by the current DSH request; the Harness remains responsible for
 * workspace permissions and actual execution.
 *
 * WHAT WAS MEASURED (2026-11-02, scripts/tool-emul-probe.mjs):
 *   9 tool calls across 5 task rounds · 0 malformed JSON · 1 duplicate call
 *   5/5 rounds converged · ~11.5s per round
 * The failure mode is repetition (there is no native stop token), not
 * malformation — hence {@link dedupeCalls} and the caller's step budget.
 *
 * @module dsh-connect-doubao/tools
 */
/** One inbound OpenAI tool definition, as pi-ai sends it. */
interface InboundTool {
  type?: string;
  function?: {
    name?: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
}
/** A tool call the model asked for. */
interface EmulatedToolCall {
  id: string;
  name: string;
  /** JSON string, because that is the OpenAI wire shape. */
  arguments: string;
}
/** The fence the model is told to use, and that we parse back. */
declare const TOOL_FENCE_LANGUAGE = "doubao-tool";
/**
 * Render the tool contract appended to the prompt.
 *
 * MEASURED, and the reason this reads like a rulebook rather than a suggestion
 * (2026-11-02, same task, same model, only the wording changed):
 *
 *   polite wording  → 0/2 tool calls, and the model answered 「已完成修改：…」
 *                     while touching nothing. That is the worst outcome
 *                     available: the user believes the file changed.
 *   hard wording    → 2/2 tool calls (read first, then edit).
 *
 * So the rules forbid the failure modes explicitly instead of implying them:
 * "never claim completion without a [tool result]", "do not paste code for the
 * user to apply themselves", and "your first reply must be a call". A simulation
 * has no protocol to fall back on — the prompt is the only enforcement there is,
 * and a soft prompt measurably produces the hallucination.
 */
declare function buildToolContract(tools: readonly InboundTool[]): string;
/**
 * Split a model reply into tool calls and the text the user should see.
 *
 * The fence is REMOVED from the visible text: a tool call is not prose, and
 * leaving it in would show the user JSON they never asked to read.
 *
 * Malformed JSON inside a fence is dropped rather than thrown — the caller still
 * has the remaining text, and a hard failure here would turn a half-good answer
 * into an error.
 */
declare function parseToolCalls(text: string, declaredTools: readonly InboundTool[], makeId?: (index: number) => string): {
  calls: EmulatedToolCall[];
  text: string;
  rejectedCalls: boolean;
};
/**
 * Convert a conservative subset of task-local filesystem operations into
 * functions declared by this DSH request. This helper never accesses disk.
 */
declare function taskWorkspaceOperationsToDshCalls(input: unknown, declaredTools: readonly InboundTool[]): {
  calls: EmulatedToolCall[];
  reason?: string;
};
declare function dedupeCalls(calls: readonly EmulatedToolCall[]): EmulatedToolCall[];
/**
 * Fold a tool result into the flattened prompt.
 *
 * Doubao's endpoint takes one text block, so the OpenAI `role: "tool"` message
 * has to become text. The `[tool result]` prefix is what the contract above
 * promises, and it is what the probe measured against.
 */
declare function toolResultAsText(name: string | undefined, content: unknown): string;
declare const CHAT_ENDPOINT = "https://www.doubao.com/chat/completion";
declare const QUOTA_ENDPOINT = "https://www.doubao.com/alice/commerce/sale/subscription/quota/summary/";
declare const ACCOUNT_ENDPOINT = "https://www.doubao.com/passport/account/info/v2/";
declare const TOOL_LOCAL_ACK_ENDPOINT = "https://www.doubao.com/alice/office/tool_local/msg/ack";
declare const TOOL_LOCAL_UPLOAD_ENDPOINT = "https://www.doubao.com/alice/office/tool_local/upload_command_result";
declare const TOOL_LOCAL_COMPLETE_ENDPOINT = "https://www.doubao.com/alice/office/tool_local/msg/complete";
declare const ACTION_BAR_BRIEF_LIST_ENDPOINT = "https://www.doubao.com/alice/slot/action_bar_v3/brief_list";
/**
 * Client version strings. These MOVE with every Doubao release — a newer app
 * sends different values here and a very old one will eventually stop being
 * accepted; the risk-control layer compares them against the session it sees.
 * They are read from the INSTALLED client at runtime, so an auto-update is
 * picked up without rebuilding. The literals are only the fallback for a
 * machine without the client installed.
 */
declare const DOUBAO_VERSION: string;
declare const RUNTIME_VERSION: string;
/**
 * Frozen, non-secret client identity.
 *
 * These are constant across Doubao sessions and are NOT credentials. Keeping
 * them fixed is what makes an external request look like the same install to
 * the risk-control layer.
 */
declare const CLIENT_PARAMS: {
  readonly aid: "582478";
  readonly real_aid: "582478";
  readonly version_code: "20800";
  readonly pc_version: string;
  readonly device_id: string;
  readonly tea_uuid: string;
  readonly web_id: "7677868049198630415";
  readonly fp: `verify_${string}`;
  readonly chromium_version: string;
  readonly runtime_version: string;
  readonly channel: "win";
  readonly language: "zh";
  readonly region: "CN";
  readonly sys_region: "CN";
  readonly tz_name: "Asia/Shanghai";
  readonly pkg_type: "release_version";
  readonly client_platform: "pc_client";
  readonly device_platform: "web";
  readonly doubao_device_platform: "desktop";
  readonly web_platform: "desktop";
  readonly samantha_web: "1";
  readonly 'use-olympus-account': "1";
};
/**
 * Optional fingerprint captured from the SAME browser profile that produced the
 * QR-login cookies. This is local configuration, never credentials.
 *
 * Browser login and request identity are separate: a web cookie presented with
 * desktop-only ids, UA and Referer is exactly the mismatch that can trigger
 * 710022004. The file lets this machine use its own web ids without hard-coding
 * them into the plugin or changing the login flow.
 */
interface DoubaoBrowserFingerprint {
  userAgent?: string;
  referer?: string;
  secChUa?: string;
  query?: Record<string, string>;
}
declare function browserFingerprint(): DoubaoBrowserFingerprint | null;
/**
 * Drop the cached web identity.
 *
 * A successful sign-in writes a NEW fingerprint (it may belong to another
 * browser install, hence another device_id/UA). Keeping the old cached object
 * in this process would pair the freshly issued cookies with the previous
 * identity — exactly the mismatch 710022004 is made of. The login route calls
 * this right after saving the new session.
 */
declare function invalidateBrowserFingerprint(): void;
/** The default Doubao assistant; content routing means the model is chosen server-side. */
declare const DEFAULT_BOT_ID = "7338286299411103781";
/** Headers that make an external request indistinguishable from the app's. */
declare function buildHeaders(credentials: DoubaoCredentials, extra?: Record<string, string>, fingerprint?: DoubaoBrowserFingerprint | null): Record<string, string>;
declare function buildQueryUrl(endpoint: string, msToken?: string, fingerprint?: DoubaoBrowserFingerprint | null): string;
interface DoubaoMessage {
  role: 'user' | 'assistant';
  content: string;
}
interface DoubaoUsage {
  /** Input + output token accounting when the server reports it. */
  promptTokens?: number;
  completionTokens?: number;
}
/** Server-reported context window breakdown from Doubao's `context_window_usage`. */
interface DoubaoContextWindowUsage {
  systemPrompt: number;
  messages: number;
  skills: number;
  tools: number;
  totalWindowSize: number;
  /** Sum of systemPrompt + messages + skills + tools reported by upstream. */
  totalUsed: number;
}
/** Optional timing and window telemetry emitted on upstream SSE frames. */
interface DoubaoUpstreamTelemetry {
  contextWindowUsage?: DoubaoContextWindowUsage;
  ackCostMs?: number;
  firstPacketCostMs?: number;
  finishTimeMs?: number;
  finishReasonChat?: string;
}
/** One generated image from a creation block (`block_type: 2074`). */
interface DoubaoImage {
  /** Server task id for this creation. */
  taskId?: string;
  /** Stable asset key, e.g. `tos-cn-i-…/rc_gen_image/<uuid>.jpeg`. */
  key?: string;
  /** Best available URL: original > preview > thumb. */
  url: string;
  width?: number;
  height?: number;
}
interface DoubaoChatResult {
  text: string;
  /** Model identifier reported by the server for this reply, if any. */
  model?: string;
  conversationId?: string;
  messageId?: string;
  reasoningText?: string;
  /** True when the server routed to a thinking-capable model. */
  thinking: boolean;
  /** Tool calls delegated to this request's declared DSH functions. */
  toolCalls?: EmulatedToolCall[];
  /**
   * Images produced by a skill turn (`input_skill: imageGen`).
   *
   * Empty unless the request asked for a creation. The URLs are signed but
   * long-lived (`x-expires` in 2037 on the captured ones), so they can be
   * handed straight to the user or downloaded.
   */
  images: DoubaoImage[];
  /**
   * The agent the server says served this turn (`intention_agent_name`).
   *
   * Not a model identifier — it names the server-side AGENT, which is how a
   * 「工作任务」 turn becomes visible at all: chat turns and task turns use the
   * same endpoint and the same stream, and this field is the only read-back
   * evidence of which one was actually used.
   */
  intentionAgent?: string;
  /** Server-side telemetry parsed from `ext.context_window_usage` and timing tags. */
  telemetry?: DoubaoUpstreamTelemetry;
}
/**
 * Extra evidence about a failure, carried on the error itself.
 *
 * Classification needs more than the business code: an HTTP status, whether
 * the transport (fetch/reader) failed, and whether the answer was cut off all
 * map to different kinds and different retry decisions. Keeping that evidence
 * on the error means the classifier never has to re-derive it from a message
 * string, and a throw site can declare its own class when the shape is
 * unusual (`kind`).
 */
interface DoubaoUpstreamErrorMeta {
  /** HTTP status of the failing response, when there was one. */
  httpStatus?: number;
  /** The socket/fetch itself failed — the server never answered. */
  transport?: boolean;
  /** The stream ended before the reply did: the answer is partial. */
  truncated?: boolean;
  /** Classify as this kind regardless of code/status. */
  kind?: DoubaoErrorKind;
  /**
   * The plugin refused the turn locally, before any byte reached the network.
   *
   * Needed because a local cooldown reuses the upstream risk-control code and
   * message shape: without this flag a blocked retry looks identical to a fresh
   * challenge, and recovery logic would try to "rescue" a turn that never ran.
   */
  local?: boolean;
}
declare class DoubaoUpstreamError extends Error {
  readonly code?: number | undefined;
  readonly rateLimited: boolean;
  readonly httpStatus: number | undefined;
  readonly transport: boolean;
  readonly truncated: boolean;
  readonly kindHint: DoubaoErrorKind | undefined;
  readonly local: boolean;
  constructor(message: string, code?: number | undefined, rateLimited?: boolean, meta?: DoubaoUpstreamErrorMeta);
}
/** Per-request knobs. Every field is optional and every default reproduces the
 *  desktop app's own behaviour, so an un-parameterised call is unchanged. */
interface ChatRequestOptions {
  /** Continue an existing conversation instead of opening a new one. */
  conversationId?: string;
  /**
   * The `model_item_key` to request — one of {@link DOUBAO_MODELS}.
   *
   * Defaults to 自动, matching what the app sends when the user has not chosen.
   * Forwarded VERBATIM: the values are a mix of string slugs and numeric enums,
   * so they must never be parsed to a number.
   */
  modelKey?: string;
  /**
   * Doubao SKILL to run the turn under — the capability axis.
   *
   * Orthogonal to `modelKey`: `imageGen` (3) makes Doubao answer with a
   * creation block (real generated images) while still riding the chat
   * endpoint. Verified live 2026-11-02: `input_skill: {skill_id:"3",
   * skill_type:3}` returns `rc_gen_image/*.jpeg` from Seedream 5.0.
   */
  skill?: DoubaoSkillName;
  /**
   * Reasoning effort: `low` | `mid` | `high`, mapping to `reasoning_effort`
   * 3 / 4 / 5.
   *
   * Defaults to 高 (5), the level the desktop app itself starts on. All three
   * values were read off the running client — see {@link DOUBAO_REASONING_LEVELS}.
   */
  reasoningLevel?: 'low' | 'mid' | 'high' | 'xhigh' | 'max';
  /**
   * `option.agent_mode` / `ext.agent_mode`.
   *
   * VERIFIED: the desktop app sends 1 for BOTH ordinary chat and a 「工作任务」
   * (a real 2026-09-15 task request carries 1). Kept explicit so these small
   * integers are never confused with the numeric model keys, which are also
   * small integers.
   */
  agentMode?: number;
  /**
   * Send the request as a 「工作任务 · 本地电脑」 instead of a plain chat.
   *
   * DEFAULTS TO TRUE. The whole point of this route is that the executing
   * machine is this one, which is where the Harness already runs its tools; the
   * cloud VM runtime (`runtime_type: 1`) puts execution somewhere we cannot
   * reach.
   *
   * What travels: `ext.general_task_param` as a JSON *string* — the client's own
   * shape, transcribed from a captured request. Its presence is what makes the
   * server treat the turn as a task (the client's `is_general_task` check is
   * `!!ext.general_task_param`); `agent_mode` stays 1.
   *
   * Set `DSH_DOUBAO_TASK=0` in the host environment to fall back to plain chat
   * without a rebuild — the escape hatch for a server-side rejection.
   */
  taskMode?: boolean;
  /**
   * Ask for the 深度思考 pass (probe knob; see `buildChatBody`).
   */
  deepThink?: boolean;
  /**
   * Continue the conversation named by {@link ChatRequestOptions.conversationId}
   * instead of opening a new one.
   *
   * The client sends `need_create_conversation: false` plus the id it got back;
   * omitting both starts a fresh thread. Set by the shim from its own
   * conversation store (see `doubao-session.ts`).
   */
  continueConversation?: boolean;
  /**
   * Directory the task declares as its workspace.
   *
   * The cloud plans against these paths, so they must be real on THIS machine.
   * Defaults to `DSH_DOUBAO_WORKSPACE`, then `process.cwd()`.
   */
  workspace?: string;
  /** DSH functions declared on this request; never expanded to undeclared tools. */
  declaredTools?: readonly InboundTool[];
}
/** Whether a request asks for local-PC task mode. Default: OFF — see below. */
declare function taskModeEnabled(options: ChatRequestOptions): boolean;
/** The directory this machine declares to the task runtime. */
declare function taskWorkspaceOf(options: ChatRequestOptions): string;
/**
 * Build `ext.general_task_param` — the field that makes a turn a 工作任务.
 *
 * Transcribed field-for-field from a real 「工作任务 · 本地电脑」 request the
 * desktop client sent (capture `41476.2024`, and the 2026-09-15 IndexedDB
 * sample it was cross-checked against):
 *
 *   action                   0 on a fresh submission
 *   thread_local_message_id  the local message id being submitted
 *   client_option            the workspace and the sandbox/authorisation policy
 *   runtime_type             2 — Local_PC; the cloud VM would be 1
 *   agent_task_param         the same facts again, device-side
 *   server_do_compare        true — the server cross-checks that identity
 *
 * Paths are computed from THIS machine rather than copied, because the cloud
 * plans against them: a workspace that does not exist here would make the task
 * fail inside the runtime instead of at submit time.
 *
 * `local_device_id` / `local_app_id` come from {@link CLIENT_PARAMS}, NOT from
 * the captured browser fingerprint. The two are different identities on
 * purpose: the fingerprint is the WEB install that owns the session cookies,
 * while these two are the DESKTOP install the task runtime lives in. The real
 * client sends `2697515174213273` / `582478` here even though its own query
 * carries the web ids, so overriding them with the fingerprint values is what
 * makes `server_do_compare` fail.
 */
declare function buildGeneralTaskParam(localMessageId: string, workspace: string, prompt?: string): Record<string, unknown>;
/**
 * Build the request body Doubao's chat endpoint expects.
 *
 * The model and the reasoning effort are each written at TWO locations, because
 * that is what the app does and what upstream reads. Writing only one is
 * silently ignored — the request succeeds and the answer comes from whatever
 * the server last used.
 *
 * `general_task_param` is deliberately absent: it carries the desktop app's
 * local sandbox and workspace paths, none of which apply to an external client,
 * and the endpoint has been observed answering correctly without it.
 */
/**
 * Add the 「生成图片：」 prefix that Doubao's image skill requires.
 *
 * The desktop app gets this for free: its `chat_ability.ability_param` carries
 * `reply_message_format: "生成图片：%s"`, which rewrites the outgoing text before
 * the request leaves. An external client has no such hook, so the same rewrite
 * happens here. Without it the server treats the turn as ordinary chat and
 * answers with prose instead of drawing.
 *
 * Deliberately ONLY the prefix: appending extra instructions makes Doubao read
 * them as part of the subject and drop the picture entirely (measured).
 */
/**
 * The Seedream model name to put in `chat_ability.ability_param.model`.
 *
 * The overlay written by `doubao_imagemodels.py --sync` names the version the
 * server currently offers, so a new Seedream release needs no code change.
 * Falls back to the last version verified against the app.
 */
declare function imageAbilityModel(): string;
declare function withImagePrefix(prompt: string, options?: ChatRequestOptions): string;
declare function buildChatBody(prompt: string, options?: ChatRequestOptions): {
  messages: {
    local_message_id: `${string}-${string}-${string}-${string}-${string}`;
    message_status: number;
    content_block: {
      block_type: number;
      block_id: `${string}-${string}-${string}-${string}-${string}`;
      parent_id: string;
      meta_info: never[];
      append_fields: never[];
      content: {
        text_block: {
          text: string;
          icon_url: string;
          icon_url_dark: string;
          summary: string;
        };
        pc_event_block: string;
      };
    }[];
  }[];
  option: {
    chat_ability?: {
      ability_type: number;
      ability_param: string;
    };
    conversation_init_ext: {
      model_item_key: string;
      reasoning_effort: string;
      mode_id: string;
    };
    regen_query_id: never[];
    edit_query_id: never[];
    regen_instruction: string;
    no_replace_for_regen: boolean;
    message_from: number;
    shared_app_name: string;
    shared_app_id: string;
    sse_recv_event_options: {
      support_chunk_delta: boolean;
    };
    support_lazy_fetch_stream: boolean;
    is_ai_playground: boolean;
    is_old_user: boolean;
    general_task_param: Record<string, unknown> | {
      server_do_compare: boolean;
    };
    recovery_option: {
      is_recovery: boolean;
      req_create_time_sec: number;
      append_sse_event_scene: number;
    };
    message_storage_type: number;
    related_deleted_message_ids: {};
    connector_info_list: never[];
    model_config: {
      model_item_key: string;
      model_extra_params: Record<string, string>;
      reasoning_effort: number;
    };
    aggregate_params: {
      mention_skill_list: string;
      mention_plugin_list: string;
      mention_ext: string;
      conversation_mode: string;
      mode_id: string;
      model_item_key: string;
      agent_mode: string;
      reasoning_effort: string;
      provider_id: string;
    };
    conversation_mode?: number;
    send_message_scene: string;
    create_time_ms: number;
    collect_id: string;
    is_audio: boolean;
    answer_with_suggest: boolean;
    agent_mode: number;
    tts_switch: boolean;
    need_deep_think: number;
    click_clear_context: boolean;
    from_suggest: boolean;
    is_regen: boolean;
    is_replace: boolean;
    is_from_click_option: boolean;
    is_from_click_softlink: boolean;
    disable_sse_cache: boolean;
    select_text_action: string;
    is_select_text: boolean;
    resend_for_regen: boolean;
    scene_type: number;
    unique_key: `${string}-${string}-${string}-${string}-${string}`;
    start_seq: number;
    need_create_conversation: boolean;
    conversation_init_option: {
      need_ack_conversation: boolean;
    };
  };
  client_meta: {
    local_conversation_id: string;
    conversation_id: string;
    bot_id: string;
    last_section_id: string;
    last_message_index: null;
    local_permissions: {
      permission_name: string;
      status: number;
    }[];
  };
  user_context: never[];
  ext: {
    input_skill?: never;
    agent_mode: string;
    use_deep_think: string;
    sub_conv_firstmet_type: string;
    general_task_param: string;
    collection_id: string;
    is_finish: string;
    conversation_init_option: string;
    commerce_credit_config_enable: string;
  } | {
    input_skill: string;
    agent_mode: string;
    use_deep_think: string;
    sub_conv_firstmet_type: string;
    general_task_param: string;
    collection_id: string;
    is_finish: string;
    conversation_init_option: string;
    commerce_credit_config_enable: string;
  };
};
interface StreamFrame {
  id?: string;
  event?: string;
  data: string;
}
/**
 * Parse ByteDance's three-line streaming frames out of a decoded text buffer.
 *
 * A frame is `id:` then `event:` then `data:` then a blank line. Standard SSE
 * also permits comment lines (`:`), so those are skipped. Returns the frames
 * plus whatever tail did not yet form a complete frame.
 */
declare function parseFrames(buffer: string): {
  frames: StreamFrame[];
  rest: string;
};
interface BlockCollectState {
  thinkingIds: Set<string>;
  /** Active target for id-less `CHUNK_DELTA` frames across SSE events. */
  activeTarget?: 'thinking' | 'answer';
  /** Last seen title per thinking block id. */
  lastTitles?: Map<string, string>;
  /** Normalized thinking titles already emitted in this stream. */
  seenTitles?: Set<string>;
  /** Last seen cumulative/snapshot `text_block.summary` per block id. */
  lastSummaries?: Map<string, string>;
  /** True once full CoT `text_block.text` has appeared for a thinking block. */
  hasFullThinkingText?: boolean;
  /** True when a `10040` thinking container or thinking content appeared. */
  sawThinkingBlock?: boolean;
  hasEmittedThinking?: boolean;
  trailingNewlines?: number;
}
declare function createBlockCollectState(): BlockCollectState;
declare function collectBlocks(node: unknown, into: {
  answer: string[];
  thinking: string[];
  images?: DoubaoImage[];
}, thinkingIdsOrState: Set<string> | BlockCollectState, depth?: number): void;
/** Read the model identifier the server actually used for a reply. */
declare function extractModel(payload: unknown): string | undefined;
interface StreamCallbacks {
  onText?: (delta: string) => void;
  /** Private reasoning deltas (deep-think turns); never part of the answer. */
  onThinking?: (delta: string) => void;
  onEvent?: (event: string) => void;
}
/**
 * Local workspace HTTP responder for 「工作任务」 (`Agent-GeneralTask`) turns.
 *
 * When a task-mode turn starts with `option.unique_key = <U>`, the server's
 * `Agent-GeneralTask` dispatches sequential local workspace commands with
 * deterministic IDs: `${uniqueKey}:${device_id}:${aid}:message:${seq}` for
 * `seq = 0, 1, 2, ...`.
 *
 * CRITICAL: `POST /alice/office/tool_local/msg/ack` MUST be called with a
 * SINGLE `msg_id` (`{ msg_ids: [msgId] }`). If `msg_ids` contains any `seq`
 * that has not been created on the server yet, the entire `msg/ack` batch fails
 * with `710010702`. Polling one `seq` at a time and replying to `cmd_call`
 * (`command: 6003`, e.g. `local.workspace.apply`) via `upload_command_result`
 * + `msg/complete` until `agent_finished` (`command: 6004`) satisfies the server
 * runtime without requiring the Doubao desktop CUA process.
 */
declare function unsupportedLocalTaskResult(inputObj: Record<string, unknown>, reason?: string): Record<string, unknown>;
/**
 * Perform a task runtime's own workspace bookkeeping (session dirs, board,
 * trajectory log) inside the workspace this turn declared.
 *
 * Only `ensure_dir`, `ensure_file` and appends to files under the session
 * prefix are honoured; every path is resolved under the root and rejected if it
 * escapes it, so a crafted `..` cannot write outside the workspace. Anything
 * unrecognised fails rather than being silently reported as done.
 */
/**
 * Whether a `cmd_call` is the task runtime's own workspace bookkeeping.
 *
 * Judged by what the command touches, not by an exhaustive name list: the
 * runtime names these per target (init_agent_workspace,
 * append_workspace_trajectory_memory, write_workspace_board,
 * write_workspace_assignment_main, …) and a list silently misses the next one —
 * which is what turned a finished turn into a redispatch loop. A command is
 * bookkeeping when every path it writes stays inside the runtime's own
 * `.sessions/` prefix; anything reaching a real workspace path is real work and
 * must go through the DSH tool bridge instead.
 */
declare function isTaskBookkeeping(commandName: string, input: Record<string, unknown>): boolean;
declare function applyTaskBookkeeping(input: Record<string, unknown>, workspaceRoot?: string): Promise<{
  ok: boolean;
  message: string;
}>;
/** Check before the quota preflight and again when a queued turn gets its slot. */
declare function checkModelAvailability(): void;
/** Milliseconds left on the local request pause (0 when none). */
declare function modelThrottleRemainingMs(): number;
/** Consecutive bare-710022004 / HTTP 429 strikes recorded in the pause state. */
declare function modelThrottleStrikes(): number;
/** Milliseconds left on the local risk cooldown (0 when it is not open). */
declare function riskCircuitRemainingMs(): number;
/**
 * Clear the local cooldowns (slider circuit + request pause/strikes).
 *
 * Called after a successful model call, and by `doctor --resume` once a human
 * has cleared a challenge upstream. A fresh success is the evidence that the
 * account is no longer being refused, so the escalation ladder starts over.
 */
declare function clearRiskCircuit(): void;
/** Never resubmit a failed turn on another channel or in a different mode. */
declare function streamChat(prompt: string, options?: ChatRequestOptions & {
  signal?: AbortSignal;
  callbacks?: StreamCallbacks;
  credentials?: DoubaoCredentials;
}): Promise<DoubaoChatResult>;
/**
 * Drop every rotated cookie this module has absorbed.
 *
 * MUST be called together with `invalidateCredentialCache()`. The two caches
 * hold halves of one credential: the auth cache holds what was decrypted from
 * disk, and `renewals` holds what the server rotated onto us afterwards
 * (`x-ms-token`, `bd_sso_hi3jfd`). Clearing one without the other leaves the
 * stale half behind — after a credential refresh the freshly-read cookies
 * would immediately be overwritten by values from the previous session, and
 * the user would be told to sign in again for no real reason.
 */
declare function invalidateRenewals(): void;
/**
 * The cookie jar as it stands right now: the login-time pairs with every value
 * the server rotated onto us since (`x-ms-token`, `Set-Cookie`) overlaid.
 *
 * ONE view for EVERY place a cookie-derived value is sent. The cookie header
 * and the `msToken` query parameter in particular must carry the SAME, current
 * token — the official page reads both from the same jar. Reading
 * `credentials.pairs` directly for the query kept sending the login-time token
 * after the cookie had moved on; once that old token aged out (~20 minutes),
 * every request was answered with 710022004 while the sealed file still looked
 * perfectly signed in.
 */
declare function currentCookiePairs(credentials: DoubaoCredentials): Map<string, string>;
/** Newest known value of one cookie; a server rotation beats the login jar. */
declare function currentCookieValue(credentials: DoubaoCredentials, name: string): string | undefined;
/**
 * Record rotated cookies (`x-ms-token`, `bd_sso_hi3jfd`) for the next request.
 *
 * Call on EVERY upstream response — chat, task polls, quota, catalog, checkin.
 * Missing one rotation leaves the next request with the previous token.
 */
declare function absorbSetCookies(headers: Headers, credentials?: DoubaoCredentials): void;
/**
 * Seal the merged jar (login + rotations) back to the DPAPI store.
 *
 * The in-memory `renewals` map dies with the host process. Without this write
 * the next process starts from the login-time file and sends an msToken that
 * the server stopped accepting long ago — the same 710022004 that a running
 * host hits when its query token goes stale. Best-effort: a failed save must
 * never fail the request that carried the rotation.
 *
 * `save` and `base` are injectable so tests can verify the merged jar without
 * touching Windows DPAPI or the user's real sealed session.
 */
declare function persistRenewals(save?: (pairs: Map<string, string>) => void, base?: DoubaoCredentials): boolean;
/** Cookie header with any rotated values overlaid. */
declare function applyRenewals(header: string): string;
/** The service may serialize the same business code as a number or decimal string. */
declare function doubaoBusinessCode(value: unknown): number | undefined;
/** The numeric code and generic rate-limit text cannot establish a slider challenge. */
declare function hasDoubaoSliderDecision(extra: unknown): boolean;
/**
 * Join the two halves of a reply.
 *
 * The opening of every answer arrives in STREAM_MSG_NOTIFY and the remainder as
 * patch deltas in STREAM_CHUNK. Reading only the chunks swallowed the first
 * character of EVERY reply — 「1+1等于2。」 came back as 「+1等于2。」, 「我是豆包」
 * as 「是豆包」 — and nothing failed loudly, which is exactly why it survived.
 *
 * A cumulative chunk stream (one that re-sends what was already delivered)
 * already starts with the notification text; that case is detected rather than
 * concatenated twice. Exported so the rule can be tested without a live stream.
 */
declare function assembleReplyText(notifyText: string, chunkText: string): string;
/**
 * Collect a complete reply. Convenience wrapper over `streamChat` for callers
 * that do not need incremental deltas.
 */
declare function chat(prompt: string, options?: ChatRequestOptions & {
  signal?: AbortSignal;
  callbacks?: StreamCallbacks;
  credentials?: DoubaoCredentials;
}): Promise<DoubaoChatResult>;
/**
 * Doubao's failure classes.
 *
 *   rate_limited     confirmed verification challenge or its local cooldown.
 *   quota_exhausted  the account's 5-hour or weekly window is spent.
 *   session_dead     credentials unreadable, or the server answers with its
 *                    "session expired" business code. Fix: sign in again.
 *   network          transport failure or timeout.
 *   upstream         anything else Doubao returns.
 */
type DoubaoErrorKind = 'rate_limited' | 'quota_exhausted' | 'session_dead' | 'network' | 'upstream' |
/**
 * The account is routing to the 「工作任务」 agent, whose executing runtime is
 * the desktop app's own process.
 *
 * Kept as its own class because the fix is a single toggle, and calling it
 * `network` (which is where the old classifier dropped it) sends the user to
 * check their Wi-Fi for a problem that is one switch away from solved.
 */
'task_runtime_unavailable' |
/**
 * The prompt is larger than Doubao's own request-body ceiling.
 *
 * Measured 2026-11-22: the wall is on the UTF-8 BYTES of the message text,
 * not on tokens and not on characters — 262,144 ASCII characters pass and
 * 262,145 fail, i.e. exactly 256 KiB. Doubao answers this with 710020202
 * ("common invalid param"), the same code a dead conversation id produces,
 * which is why it used to read as an unexplained parameter error.
 *
 * Its own class because the fix is the host's, not the user's: compact and
 * retry. Reported as CONTEXT_WINDOW_EXCEEDED so that path is taken.
 */
'context_overflow' |
/**
 * Doubao's CONTENT moderation stopped the message — not the risk-control
 * slider, not a broken upstream.
 *
 * Its own class because the only fix is the user's wording: the notice itself
 * says 「涉嫌违反豆包使用规范」 and offers 反馈与举报, and resending identical
 * text only adds to the same record.
 */
'content_blocked';
/** The business code is shared by several kinds of refusal. */
declare const CODE_RATE_LIMITED = 710022004;
/**
 * Whether the upstream rejected the request parameters outright.
 *
 * Callers that were continuing a remembered conversation should drop the id
 * after this failure — keeping it would repeat the same rejection for the rest
 * of the session TTL instead of opening a fresh thread.
 */
declare function isInvalidParamFailure(error: unknown): boolean;
/**
 * Map one upstream error onto its class.
 *
 * Order matters: the explicit evidence (code, hint, HTTP status) is consulted
 * before the generic `upstream` bucket, and the old catch-all was wrong — every
 * unrecognised failure was reported as `network`, i.e. "check your connection",
 * for HTTP 400s and business errors that a retry cannot fix.
 */
declare function classifyDoubaoFailure(error: DoubaoUpstreamError): DoubaoErrorKind;
/**
 * Whether the host should retry this failure.
 *
 * Deliberately narrow. Re-sending a turn costs quota AND opens a server-side
 * thread, so only a failure that provably never produced an answer qualifies:
 * a transport error before any bytes, or a 5xx. A truncated stream is NOT
 * retryable here — the retry would be a fresh conversation that silently
 * abandons the half-received one, so the user is told instead.
 */
declare function isRetryableFailure(error: unknown): boolean;
/** Actionable messages for explicitly classified failures. */
declare const DOUBAO_ERROR_HINTS: Readonly<Record<DoubaoErrorKind, string>>;
/**
 * Whether a text is Doubao's content-moderation notice rather than an answer.
 *
 * Deliberately narrow: a model that EXPLAINS the notice (a user asking
 * 「这句提示是什么意思」) quotes it inside a normal reply, and turning that reply
 * into an error would be worse than showing it. Both a head that names the
 * message as violating and the appeal hint are required, and the text must be
 * short — the real notice is one sentence.
 */
declare function isContentModerationNotice(text: string): boolean;
/** Build a user-facing message for a Doubao failure. */
/**
 * Whether a failure is the server's slider challenge itself.
 *
 * Excludes the local cooldown: a turn the plugin refused never reached the
 * network, so it has nothing to recover and must not look like a challenge.
 */
declare function isRiskChallengeFailure(error: unknown): boolean;
declare function describeDoubaoFailure(error: unknown): string;
/** Quick reachability probe that does not consume any inference quota. */
declare function probeAccount(credentials: DoubaoCredentials): Promise<{
  ok: boolean;
  detail: string;
}>;
export { isRetryableFailure as $, findDoubaoModel as $t, assembleReplyText as A, DOUBAO_MAX_TOKENS as At, collectBlocks as B, DoubaoModelRate as Bt, StreamCallbacks as C, DEEP_THINK_OFF as Ct, absorbSetCookies as D, DOUBAO_DEFAULT_MODEL_ID as Dt, TOOL_LOCAL_UPLOAD_ENDPOINT as E, DOUBAO_CONTEXT_WINDOW as Et, buildQueryUrl as F, DOUBAO_SKILLS as Ft, doubaoBusinessCode as G, SKILL_CARRIER_MODEL_ID as Gt, currentCookiePairs as H, DoubaoReasoningOption as Ht, chat as I, DOUBAO_UNAVAILABLE_MODELS as It, imageAbilityModel as J, TASK_RUNTIME_LOCAL_PC as Jt, extractModel as K, TASK_AGENT_MODE as Kt, checkModelAvailability as L, DiscoveredDoubaoModel as Lt, buildChatBody as M, DOUBAO_PROVIDER as Mt, buildGeneralTaskParam as N, DOUBAO_PROVIDER_DISPLAY_NAME as Nt, applyRenewals as O, DOUBAO_IMAGE_MODEL_ID as Ot, buildHeaders as P, DOUBAO_REASONING_LEVELS as Pt, isInvalidParamFailure as Q, enabledModelsOf as Qt, classifyDoubaoFailure as R, DoubaoCatalogEntry as Rt, RUNTIME_VERSION as S, CREATION_BLOCK_TYPE as St, TOOL_LOCAL_COMPLETE_ENDPOINT as T, DEFAULT_REASONING_LEVEL_ID as Tt, currentCookieValue as U, DoubaoSkillName as Ut, createBlockCollectState as V, DoubaoReasoningLevel as Vt, describeDoubaoFailure as W, NO_THINKING_MODEL_IDS as Wt, invalidateRenewals as X, discoverDoubaoModels as Xt, invalidateBrowserFingerprint as Y, TASK_SANDBOX_AUTH_ALLOW_ALL as Yt, isContentModerationNotice as Z, doubaoCatalogEntries as Zt, DoubaoUpstreamError as _, loadDoubaoCredentials as _n, dedupeCalls as _t, CLIENT_PARAMS as a, needDeepThinkValue as an, persistRenewals as at, DoubaoUsage as b, toolResultAsText as bt, DEFAULT_BOT_ID as c, CORE_AUTH_COOKIE_NAMES as cn, streamChat as ct, DoubaoBrowserFingerprint as d, REQUIRED_COOKIE_NAMES as dn, unsupportedLocalTaskResult as dt, findReasoningLevel as en, isRiskChallengeFailure as et, DoubaoChatResult as f, clearBrowserCredentials as fn, withImagePrefix as ft, DoubaoMessage as g, loadBrowserCredentials as gn, buildToolContract as gt, DoubaoImage as h, invalidateCredentialCache as hn, TOOL_FENCE_LANGUAGE as ht, CHAT_ENDPOINT as i, levelIdOf as in, parseFrames as it, browserFingerprint as j, DOUBAO_MODELS as jt, applyTaskBookkeeping as k, DOUBAO_IMAGE_MODEL_NAME as kt, DOUBAO_ERROR_HINTS as l, CREDENTIAL_TTL_MS as ln, taskModeEnabled as lt, DoubaoErrorKind as m, hasBrowserCredentials as mn, InboundTool as mt, ACTION_BAR_BRIEF_LIST_ENDPOINT as n, isKnownModelId as nn, modelThrottleRemainingMs as nt, CODE_RATE_LIMITED as o, reasoningLevelOf as on, probeAccount as ot, DoubaoContextWindowUsage as p, clearCredentialCache as pn, EmulatedToolCall as pt, hasDoubaoSliderDecision as q, TASK_RUNTIME_CLOUD_VM as qt, BlockCollectState as r, isTaskModel as rn, modelThrottleStrikes as rt, ChatRequestOptions as s, supportsReasoning as sn, riskCircuitRemainingMs as st, ACCOUNT_ENDPOINT as t, inputSkillOf as tn, isTaskBookkeeping as tt, DOUBAO_VERSION as u, DoubaoCredentials as un, taskWorkspaceOf as ut, DoubaoUpstreamErrorMeta as v, saveBrowserCredentials as vn, parseToolCalls as vt, TOOL_LOCAL_ACK_ENDPOINT as w, DEEP_THINK_ON as wt, QUOTA_ENDPOINT as x, CHAT_AGENT_MODE as xt, DoubaoUpstreamTelemetry as y, taskWorkspaceOperationsToDshCalls as yt, clearRiskCircuit as z, DoubaoModelInfo as zt };