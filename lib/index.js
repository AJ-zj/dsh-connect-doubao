import { A as invalidateDiscovery, C as estimateMessageTokens, D as DISCOVERY_TTL_MS, E as resolveChatUsage, M as refreshDiscovery, N as DOUBAO_STREAM_IDLE_TIMEOUT_MS, O as discoverAllCachedModels, P as createDoubaoAdapter, S as estimateContentTokens, T as estimateToolsTokens, _ as createDoubaoShim, a as DOUBAO_STATS_PATH, b as DOUBAO_STATS_MAX_SESSIONS, c as registerDoubaoCatalogRoute, d as registerDoubaoSaveRoute, f as registerDoubaoStatsRoute, g as buildPrompt, h as invalidateCheckinCache, i as DOUBAO_SAVE_PATH, j as liveModels, k as discoverModels, l as registerDoubaoCheckinRoute, m as doubaoSignin, n as DOUBAO_CATALOG_PATH, o as doubaoQuotaView, p as DOUBAO_CHECKIN_PATH, r as DOUBAO_QUOTA_PATH, s as registerDoubaoAuthRoute, t as DOUBAO_AUTH_PATH, u as registerDoubaoQuotaRoute, v as fitPromptToByteBudget, w as estimateTextTokens, x as DoubaoStatsTracker, y as overflowIfOversized } from "./doubao-status-CBKgD9oB.js";
import { $ as isInvalidParamFailure, $t as DOUBAO_IMAGE_MODEL_NAME, A as applyTaskBookkeeping, At as clearBrowserCredentials, B as clearRiskCircuit, Bt as findDoubaoUserDataDir, C as QUOTA_ENDPOINT, Cn as reasoningLevelOf, D as TOOL_LOCAL_UPLOAD_ENDPOINT, Dt as CORE_AUTH_COOKIE_NAMES, E as TOOL_LOCAL_COMPLETE_ENDPOINT, F as buildHeaders, Ft as loadDoubaoCredentials, G as describeDoubaoFailure, Gt as CHAT_AGENT_MODE, H as createBlockCollectState, Ht as looksLikeProfile, I as buildQueryUrl, It as saveBrowserCredentials, J as hasDoubaoSliderDecision, Jt as DEEP_THINK_ON, K as doubaoBusinessCode, Kt as CREATION_BLOCK_TYPE, L as chat, Lt as PROFILE_ENV, M as browserFingerprint, Mt as hasBrowserCredentials, N as buildChatBody, Nt as invalidateCredentialCache, O as absorbSetCookies, Ot as CREDENTIAL_TTL_MS, P as buildGeneralTaskParam, Pt as loadBrowserCredentials, Q as isContentModerationNotice, Qt as DOUBAO_IMAGE_MODEL_ID, R as checkModelAvailability, Rt as describeProfileLocation, S as DoubaoUpstreamError, Sn as needDeepThinkValue, T as TOOL_LOCAL_ACK_ENDPOINT, U as currentCookiePairs, Ut as resolveUserProvided, V as collectBlocks, Vt as listDoubaoProfiles, W as currentCookieValue, Wt as setProfileOverride, X as invalidateBrowserFingerprint, Xt as DOUBAO_CONTEXT_WINDOW, Y as imageAbilityModel, Yt as DEFAULT_REASONING_LEVEL_ID, Z as invalidateRenewals, Zt as DOUBAO_DEFAULT_MODEL_ID, _ as CLIENT_PARAMS, _n as findReasoningLevel, _t as parseToolCalls, a as evaluateQuotaExhausted, an as DOUBAO_SKILLS, at as parseFrames, b as DOUBAO_ERROR_HINTS, bn as isTaskModel, c as formatDuration, cn as SKILL_CARRIER_MODEL_ID, ct as riskCircuitRemainingMs, d as normalizeWindow, dn as TASK_RUNTIME_LOCAL_PC, dt as taskWorkspaceOf, en as DOUBAO_MAX_TOKENS, et as isRetryableFailure, f as quotaNearlyExhausted, fn as TASK_SANDBOX_AUTH_ALLOW_ALL, ft as unsupportedLocalTaskResult, g as CHAT_ENDPOINT, gn as findDoubaoModel, gt as dedupeCalls, h as ACTION_BAR_BRIEF_LIST_ENDPOINT, hn as enabledModelsOf, ht as buildToolContract, i as describeQuotaPressure, in as DOUBAO_REASONING_LEVELS, it as modelThrottleStrikes, j as assembleReplyText, jt as clearCredentialCache, k as applyRenewals, kt as REQUIRED_COOKIE_NAMES, l as invalidateQuotaCache, ln as TASK_AGENT_MODE, lt as streamChat, m as ACCOUNT_ENDPOINT, mn as doubaoCatalogEntries, mt as TOOL_FENCE_LANGUAGE, n as QUOTA_TTL_MS, nn as DOUBAO_PROVIDER, nt as isTaskBookkeeping, o as fetchQuota, on as DOUBAO_UNAVAILABLE_MODELS, ot as persistRenewals, p as quotaPressure, pn as discoverDoubaoModels, pt as withImagePrefix, q as extractModel, qt as DEEP_THINK_OFF, r as describeQuotaExhaustion, rn as DOUBAO_PROVIDER_DISPLAY_NAME, rt as modelThrottleRemainingMs, s as findWindow, sn as NO_THINKING_MODEL_IDS, st as probeAccount, t as QUOTA_PRESSURE_THRESHOLD, tn as DOUBAO_MODELS, tt as isRiskChallengeFailure, u as millisUntilReset, un as TASK_RUNTIME_CLOUD_VM, ut as taskModeEnabled, v as CODE_RATE_LIMITED, vn as inputSkillOf, vt as taskWorkspaceOperationsToDshCalls, w as RUNTIME_VERSION, wn as supportsReasoning, x as DOUBAO_VERSION, xn as levelIdOf, y as DEFAULT_BOT_ID, yn as isKnownModelId, yt as toolResultAsText, z as classifyDoubaoFailure, zt as extractUserDataDir } from "./doubao-quota-DnX9krzt.js";
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import z from "@deepseek-ai/schemastery";
// src/doubao-config.ts
/**
* Persisted settings for the Doubao plugin.
*
* The Host presents these settings as volatile references. The adapter and
* persisted settings file use plain snapshots.
*
* IMPORTANT: the schema lives in its own module so the browser half can mirror
* the field name without importing anything Node-side. The Loader reads `Config`
* from the plugin entry, which re-exports this.
*
* @module dsh-connect-doubao/config
*/
/** Model selection field mirrored by the card. */
const ENABLED_MODEL_IDS_FIELD = "enabledModelIds";
/** The settings field holding the tool-emulation switch. */
const TOOL_EMULATION_FIELD = "toolEmulation";
/** The settings field holding a manually chosen profile directory. */
const PROFILE_DIR_FIELD = "profileDir";
/** The settings field holding the automatic daily sign-in switch. */
const AUTO_CHECKIN_FIELD = "autoCheckin";
/** Read the automatic sign-in switch out of a config snapshot; default false. */
function autoCheckinOf(config) {
	return config?.autoCheckin === true;
}
/** Read the chosen profile directory, or `undefined` when it is not set. */
function profileDirOf(config) {
	const value = config?.profileDir;
	return typeof value === "string" && value.trim() !== "" ? value : void 0;
}
/** Read the switch out of an arbitrary config snapshot; default true. */
function toolEmulationOf(config) {
	return config?.toolEmulation !== false;
}
/** Whether the user has ever saved a selection (i.e. the field is not the default). */
function isConfigured(config) {
	return enabledIdsOf(config) !== void 0;
}
/**
* The settings SCHEMA the Loader reads.
*
* It MUST be a real schemastery schema: Cordis calls `.validate()` on it while
* resolving the entry's config, so a plain object literal throws
* `TypeError: Cannot read properties of undefined (reading 'validate')` and the
* Loader reports `1 entry did not activate` — the plugin then contributes
* nothing at all (no provider, no routes), with only that one warning to show
* for it. Verified against a real DSH 0.2.0-rc.2 host (M5-B).
*
* schemastery is a peer dependency resolved from the Harness at runtime and is
* never bundled (see tsdown.config.ts).
*/
const Config = z.object({
	enabledModelIds: z.array(z.string()).default([]).volatile().description("Catalog ids enabled in the DSH model picker. Doubao routes upstream by content, so this selects which entries are offered, never which model answers. Empty means \"not yet configured\" and serves the whole catalog."),
	toolEmulation: z.boolean().default(true).volatile().description("使用提示词模拟工具调用（OpenAI tools → doubao-tool 围栏 → tool_calls），让豆包及客户端接入的第三方模型能驱动 Harness 的本地工具。默认开启。"),
	autoCheckin: z.boolean().default(false).volatile().description("每天自动签到并领取奖励（北京时间 09:00 后，每小时重试一次，最多 3 次）。签到本身是幂等的，重复调用不会重复发奖。默认关闭。"),
	profileDir: z.string().default("").volatile().description("豆包客户端 User Data 目录。留空表示自动探测（%LOCALAPPDATA%、%APPDATA%、运行中客户端的 --user-data-dir、全盘扫描）。只有当豆包把数据放在自动探测找不到的位置时才需要填。")
});
/** Read a fresh snapshot while retaining plain settings for direct callers. */
function loaderSettings(config) {
	const { enabledModelIds, toolEmulation, autoCheckin, profileDir } = config;
	return {
		enabledModelIds: Array.isArray(enabledModelIds) ? [...enabledModelIds] : [...enabledModelIds?.get() ?? []],
		toolEmulation: typeof toolEmulation === "boolean" ? toolEmulation : toolEmulation?.get() ?? true,
		autoCheckin: typeof autoCheckin === "boolean" ? autoCheckin : autoCheckin?.get() ?? false,
		profileDir: typeof profileDir === "string" ? profileDir : profileDir?.get() ?? ""
	};
}
/**
* The ticked ids, or `undefined` when the field is ABSENT.
*
* The absent case is what `enabledModelsOf` keys off to mean "never
* configured"; a present-but-empty array is a real (empty) selection.
*/
function enabledIdsOf(config) {
	const value = config?.enabledModelIds;
	if (!Array.isArray(value)) return void 0;
	return value.filter((entry) => typeof entry === "string");
}
/**
* The ids the adapter should filter by, or `undefined` for "serve everything".
*
* Normalises the schemastery default (`[]`, meaning not-yet-configured) into
* the `undefined` that `enabledModelsOf` reads as "serve the whole catalog".
* Without this the default would read as a user who ticked nothing, and a
* first-run install would show an empty model picker.
*/
function effectiveIds(config) {
	const ids = enabledIdsOf(config);
	if (ids === void 0 || ids.length === 0) return void 0;
	return ids;
}
// src/doubao-auto-checkin.ts
/**
* Automatic daily sign-in, driven from the HOST process.
*
* The timer lives here rather than in the browser card for one reason: the card
* is a settings page. A user who closes the tab, or never opens it, still
* expects an automatic sign-in to have run — a scheduler that only ticks while
* a panel is on screen would be a promise the plugin cannot keep.
*
* SCHEDULE (Beijing time, UTC+8 — the day the campaign counts):
*
*   - Nothing happens before 09:00. Doubao publishes the day's task after the
*     date rolls over, and a 00:00 attempt races that publication.
*   - After 09:00, one attempt per hour, at most {@link MAX_ATTEMPTS} per day.
*   - A successful or already-signed result stops the day.
*   - A failure the clock cannot fix (expired session, risk challenge) also
*     stops the day: retrying an expired session six times just burns requests.
*
* The attempt counter is per Beijing date and resets with the date, so the
* schedule self-heals at midnight without any cleanup.
*
* @module dsh-connect-doubao/auto-checkin
*/
/** First hour of the day a sign-in is attempted, Beijing time. */
const START_HOUR = 9;
/** Attempts allowed per Beijing date before the day is given up. */
const MAX_ATTEMPTS = 3;
/**
* Failure classes that a later retry cannot fix.
*
* `login_expired` needs a human to scan a QR code; `risk_control` needs a
* human to solve a slider. Retrying either is noise that also looks like
* automation to the risk layer, so the day stops on the first one.
*/
const FATAL_REASONS = /* @__PURE__ */ new Set(["login_expired", "risk_control"]);
function beijingDate(now = Date.now()) {
	return new Date(now + 288e5).toISOString().slice(0, 10);
}
/** Fresh state for a date that has not been attempted yet. */
function freshState(date) {
	return {
		date,
		attempts: 0,
		lastAttemptAt: 0,
		done: false,
		outcome: null
	};
}
/**
* Start the automatic sign-in scheduler.
*
* The returned handle must be disposed with the plugin fiber; the timer is
* `unref`'d so it can never hold the host process open on shutdown.
*/
function registerAutoCheckin(options) {
	const now = options.now ?? Date.now;
	const signin = options.signin ?? doubaoSignin;
	let state = freshState(beijingDate(now()));
	let running = false;
	const tick = async () => {
		const current = now();
		const date = beijingDate(current);
		if (state.date !== date) state = freshState(date);
		if (!options.enabled()) return state;
		if (state.done) return state;
		if (running) return state;
		if (options.paused?.() === true) return state;
		if (new Date(current + 288e5).getUTCHours() < 9) return state;
		if (state.attempts >= 3) {
			state.done = true;
			options.onSettled?.(state);
			return state;
		}
		if (state.attempts > 0 && current - state.lastAttemptAt < 36e5) return state;
		running = true;
		state.attempts += 1;
		state.lastAttemptAt = current;
		try {
			const result = await signin();
			if (result.ok) {
				state.outcome = result.alreadySigned ? "already" : "signed";
				state.done = true;
				options.onSettled?.(state);
			} else if (result.reason !== null && FATAL_REASONS.has(result.reason)) {
				state.outcome = "failed";
				state.done = true;
				options.onSettled?.(state);
			}
		} catch {} finally {
			running = false;
		}
		return state;
	};
	const timer = setInterval(() => {
		tick();
	}, options.intervalMs ?? 6e4);
	timer.unref?.();
	return {
		dispose: () => {
			clearInterval(timer);
		},
		state: () => state,
		tick
	};
}
// src/doubao-store.ts
/**
* The plugin's OWN settings file.
*
* Why this exists instead of the host settings service.
*
* The Loader hands `apply` a config object and the host can write it back with
* `settings.mutate`, but on DSH 0.2.1 that whole path is closed to THIS plugin
* for a reason we could not fix from the outside: the plugin's fiber never
* reaches ACTIVE (it sits at state 1 = LOADING, next to `hmr`, `credentials` and
* `skill-mcp-manager`), so `entry.fiber.runtime.Config` is never populated.
* `ConfigEditor.entries()` keeps the row, `describe()` filters it out, and
* `mutate()` fails with
*
*   No configurable plugin entry "dsh-connect-doubao"
*
* which the card surfaced as `保存失败：namespace … missing from describe()`.
* The observable consequence is that EVERY settings write for this plugin has
* always been dropped — including the ones a user made by hand — so the switch
* could never persist, whatever the schema said.
*
* Rather than fight a lifecycle we do not control, the two switches live in a
* file this plugin owns. That is strictly more reliable than the host path:
* the write is synchronous, atomic (write-temp-then-rename), and the read does
* not depend on any host service being up.
*
* Precedence: the file WINS over the config the Loader passes in, because the
* file is the only place a write can land. A host config that disagrees is
* ignored on purpose — trusting it would resurrect the silent-revert bug.
*
* @module dsh-connect-doubao/store
*/
/** Absolute path of the settings file. Mirrors where the credential cache lives. */
function settingsFilePath() {
	return join(homedir(), ".dsh", "dsh-connect-doubao.settings.json");
}
/** The subset of a config blob this plugin can persist. */
function normalise(raw) {
	const out = {};
	const ids = enabledIdsOf(raw);
	if (ids !== void 0) out.enabledModelIds = ids;
	const tools = raw?.toolEmulation;
	if (typeof tools === "boolean") out.toolEmulation = tools;
	const profile = raw?.profileDir;
	if (typeof profile === "string") out.profileDir = profile;
	const auto = raw?.autoCheckin;
	if (typeof auto === "boolean") out.autoCheckin = auto;
	return out;
}
/**
* Read the persisted settings, or `{}` when the file is missing or unusable.
*
* Never throws: a corrupt file must not stop the provider from registering, and
* the caller treats "no file" and "bad file" identically — fall back to what
* the Loader supplied.
*/
function readStoredSettings(path = settingsFilePath()) {
	let text;
	try {
		text = readFileSync(path, "utf8");
	} catch {
		return {};
	}
	try {
		return normalise(JSON.parse(text));
	} catch {
		return {};
	}
}
/**
* Merge persisted settings over the Loader-supplied config.
*
* Only recognised keys are carried, so a hand-edited file cannot inject an
* unknown field into the live config object.
*/
function withStoredSettings(config, path = settingsFilePath()) {
	const base = {
		enabledModelIds: enabledIdsOf(config) ?? [],
		toolEmulation: config?.toolEmulation !== false,
		profileDir: profileDirOf(config) ?? "",
		autoCheckin: config?.autoCheckin === true
	};
	const stored = readStoredSettings(path);
	return {
		enabledModelIds: stored.enabledModelIds ?? base.enabledModelIds,
		toolEmulation: stored.toolEmulation ?? base.toolEmulation,
		profileDir: stored.profileDir ?? base.profileDir,
		autoCheckin: stored.autoCheckin ?? base.autoCheckin
	};
}
/**
* Persist one field, atomically.
*
* Write-temp-then-rename rather than a direct write: a crash mid-write would
* otherwise leave a truncated JSON file, and `readStoredSettings` would then
* silently fall back to the Loader config — the exact "my setting vanished"
* symptom this module exists to remove.
*/
function writeStoredSetting(field, value, path = settingsFilePath()) {
	if (field !== "enabledModelIds" && field !== "toolEmulation" && field !== "profileDir" && field !== "autoCheckin") throw new Error(`field ${field} is not persistable`);
	const next = { ...readStoredSettings(path) };
	if (field === "enabledModelIds") {
		if (!Array.isArray(value) || !value.every((entry) => typeof entry === "string")) throw new Error(`invalid value for ${field}`);
		next.enabledModelIds = value.filter((entry) => typeof entry === "string");
	} else if (field === "toolEmulation") {
		if (typeof value !== "boolean") throw new Error(`invalid value for ${field}`);
		next.toolEmulation = value;
	} else if (field === "autoCheckin") {
		if (typeof value !== "boolean") throw new Error(`invalid value for ${field}`);
		next.autoCheckin = value;
	} else {
		if (typeof value !== "string") throw new Error(`invalid value for ${field}`);
		next.profileDir = value;
	}
	mkdirSync(dirname(path), { recursive: true });
	const temp = `${path}.${process.pid.toString()}.tmp`;
	try {
		writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
		renameSync(temp, path);
	} catch (error) {
		try {
			unlinkSync(temp);
		} catch {}
		throw error;
	}
}
// src/index.ts
/**
* DSH Connect Doubao — plugin entrypoint.
*
* Assembles three pieces and hands them to the Harness LLM seam:
*
*   createDoubaoShim()         loopback HTTP surface + Doubao dialect
*   createDoubaoAdapter()      pi-ai provider registered into ctx.llm
*   registerDoubaoQuotaRoute   read-only quota view for the settings card
*
* The model catalog is STATIC and REAL: Doubao accepts an explicit
* `model_item_key`, so selecting an entry genuinely selects that model. See
* `doubao-catalog.ts` for the four verified keys and the reasoning-effort axis.
*
* 参考：dsh-connect-workbuddy 的 provider 注册链路（adapter + 可配置 provider +
*   模型发现 + webServer 只读路由），结构参照其做法。
*
* @module dsh-connect-doubao
*/
const PLUGIN_ID = "dsh-connect-doubao";
const PLUGIN_NAME = "DSH Connect Doubao";
/**
* Diagnostic trail for the settings-presentation registration.
*
* `settings.configure()` is what makes this plugin a settings namespace, and it
* can fail in four completely different places without raising: the inject
* child never runs (no `settings` service), `ctx.effect` never runs, the call
* itself throws, or it succeeds and the host still does not list us. Those look
* identical from the outside — a missing namespace — so each step records
* whether it was reached and the save route reports the trail.
*/
const presentationDiag = {};
/**
* The plugin's Cordis name — the value the Loader and the Settings service key
* on. It must be the ENTRY ID, not a human-readable title.
*
* Two working siblings prove the rule: `dsh-connect-trae` and
* `dsh-connect-workbuddy` both export `name === their entry id`, and both have
* a namespace in `settings.describe()`. This plugin exported
* `'DSH Connect Doubao'`, and its namespace was the ONE absent from a 28-entry
* `describe()` list even though it calls `settings.configure()` exactly like
* they do. A display title is not an identifier; the settings row never existed
* because nothing registered under that name.
*/
const name = PLUGIN_ID;
/**
* Settings namespace for this provider's configurable entry.
*
* DEPRECATED as a name to use: the Host resolves a provider's namespace by
* EXACT match against the Loader entry id, which a profile chooses. Use
* {@link settingsNamespaceOf}, which reads the entry the Loader actually made.
* Kept as a documented fallback for hosts that expose no entry id.
*/
const DOUBAO_SETTINGS_NS = "llm:doubao";
/**
* Services required before the provider may register.
*
* `inject: ['llm']` is REQUIRED, not decorative. Cordis only exposes a service
* to a plugin that declared it, and touching `ctx.llm` without the declaration
* throws `cannot get property "llm" without inject` from inside `apply()` — which
* takes the whole plugin down silently: no provider, no quota route, and only a
* log line to show for it. Verified against a real DSH 0.2.0-rc.2 host (M5-B).
*
* `webServer` is deliberately NOT listed: it mounts later, and on Desktop it may
* never appear, so listing it would hold the entire plugin back forever. The
* quota route waits on a NESTED `ctx.inject(['webServer'], ...)` instead.
*
* `settings` is a soft probe (`ctx.get`), not an inject entry: the settings
* surface differs by host line, and Cordis' gate is hard enough that naming a
* service this host does not provide stops `apply` from ever running.
*/
const inject = ["llm"];
/**
* The namespace the HOST actually serves this plugin's config under.
*
* The Host resolves a provider's namespace by EXACT match, and the namespace it
* serves is the Loader entry id — which a profile may mount as
* `dsh-connect-doubao` or, as the live Desktop host does, as an include. A
* guessed name that misses makes the config entry read as unconfigured and the
* model's settings disappear. So ask the Loader entry, with the declared id as
* the documented fallback.
*/
function settingsNamespaceOf(ctx) {
	return (ctx.fiber?.entry)?.options?.id ?? "dsh-connect-doubao";
}
/**
* Wire the provider and the read-only routes.
*
* `apply` wires every disposer into one `ctx.effect`, so unloading the plugin
* releases the shim's port, the adapter, the directory entry, the discovery
* callback and the HTTP routes — nothing outlives the plugin.
*/
function apply(ctx, config = Config()) {
	let shim;
	let adapterRelease;
	let directoryRelease;
	let discoveryRelease;
	let disposed = false;
	const settingsNs = settingsNamespaceOf(ctx);
	const readSettings = () => withStoredSettings(loaderSettings(config));
	let current = readSettings();
	setProfileOverride(profileDirOf(current));
	let notifyAdapters = () => {};
	const stats = new DoubaoStatsTracker();
	try {
		shim = createDoubaoShim({
			toolEmulation: () => toolEmulationOf(current),
			stats
		});
		let invalidateAdapter;
		notifyAdapters = () => {
			if (disposed) return;
			invalidateAdapter?.();
			try {
				adapterRelease?.replace?.([DOUBAO_PROVIDER]);
			} catch {}
		};
		const { adapter, invalidate, setEnabledModelIds } = createDoubaoAdapter({
			shim,
			enabledModelIds: effectiveIds(current),
			modelsProvider: liveModels,
			onBaseUrlReady: notifyAdapters
		});
		invalidateAdapter = invalidate;
		adapterRelease = ctx.llm.registerAdapter([DOUBAO_PROVIDER], adapter);
		directoryRelease = ctx.llm.registerConfigurableProviders([{
			provider: DOUBAO_PROVIDER,
			displayName: DOUBAO_PROVIDER_DISPLAY_NAME,
			settingsNs,
			settingsPath: [],
			declared: false
		}]);
		const autoCheckin = registerAutoCheckin({
			enabled: () => autoCheckinOf(current),
			paused: () => modelThrottleRemainingMs() > 0 || riskCircuitRemainingMs() > 0,
			onSettled: (state) => {
				ctx.logger.warn?.(`dsh-connect-doubao: 自动签到 ${state.date} 结果=${state.outcome ?? "none"} 尝试=${state.attempts}`);
			}
		});
		ctx.effect(() => () => {
			disposed = true;
			autoCheckin.dispose();
			adapterRelease?.();
			directoryRelease?.();
			discoveryRelease?.();
			shim?.close();
			shim = void 0;
		});
		invalidate();
		refreshDiscovery().then(() => {
			notifyAdapters();
		}).catch(() => {});
		try {
			discoveryRelease = ctx.llm.registerModelDiscovery(settingsNs, async (request) => {
				if (request.provider !== void 0 && request.provider !== "doubao") return [];
				const catalog = await refreshDiscovery();
				return enabledModelsOf(effectiveIds(current), catalog).map((model) => ({
					id: model.id,
					name: model.name,
					contextWindow: DOUBAO_CONTEXT_WINDOW,
					maxTokens: DOUBAO_MAX_TOKENS,
					inputModalities: ["text"]
				}));
			});
		} catch (error) {
			ctx.logger.error("dsh-connect-doubao: model discovery registration failed", error);
		}
		/**
		* Settings presentation, via a NESTED `ctx.inject(['settings'], ...)`.
		*
		* This used to be a soft `ctx.get('settings')` probe at apply time, and that
		* is why this plugin's settings row never existed: `apply` can run BEFORE
		* the settings service is mounted, so the probe returned `undefined` and
		* `configure()` was simply never called — no error, no retry, and the
		* namespace stayed absent from `settings.describe()` while
		* `dsh-connect-trae` and `dsh-connect-workbuddy` were both listed.
		*
		* Both working siblings use an inject child for exactly this reason: the
		* child is held back until the service exists, and re-runs if it is replaced.
		* The soft probe stays only as the fallback for hosts that never provide
		* `settings` at all (that is also why `settings` is not in the top-level
		* `inject`, which would stop `apply` from running entirely).
		*/
		const presentationOwner = ctx.fiber;
		try {
			if (typeof ctx.inject === "function") {
				ctx.inject(["settings"], (settingsCtx) => {
					const child = settingsCtx;
					presentationDiag.injectRan = true;
					presentationDiag.hasSettings = child.settings !== void 0;
					presentationDiag.hasFiber = presentationOwner !== void 0;
					presentationDiag.fiberEntryId = String(presentationOwner?.entry?.options?.id);
					presentationDiag.settingsNs = settingsNs;
					const settings = child.settings;
					if (settings === void 0 || typeof settings.configure !== "function") return;
					const claim = () => {
						presentationDiag.effectRan = true;
						const dispose = settings.configure({ auto: false }, presentationOwner);
						presentationDiag.configureRan = true;
						return dispose;
					};
					if (typeof child.effect === "function") child.effect.call(settingsCtx, claim);
					else claim();
				});
				ctx.inject(["configEditor"], (editorCtx) => {
					try {
						const editor = editorCtx;
						const rows = typeof editor.configEditor?.entries === "function" ? editor.configEditor.entries() : void 0;
						if (rows === void 0) {
							presentationDiag.editorError = "configEditor present but no entries()";
							return;
						}
						presentationDiag.editorEntries = rows.map((row) => {
							const config = (row.fiber?.runtime)?.Config;
							const ours = String(row.options?.id) === "dsh-connect-doubao" ? ":ours" : "";
							return `${String(row.options?.id)}@${String(row.fiber?.state)}${config === void 0 ? ":noschema" : ":schema"}${ours}`;
						});
					} catch (error) {
						presentationDiag.editorError = error?.message ?? String(error);
					}
				});
			}
		} catch (error) {
			presentationDiag.error = error?.message ?? String(error);
			ctx.logger.error("dsh-connect-doubao: settings presentation registration failed", error);
		}
		const onSettingsChanged = () => {
			const previousProfile = profileDirOf(current);
			current = readSettings();
			if (profileDirOf(current) !== previousProfile) {
				setProfileOverride(profileDirOf(current));
				invalidateQuotaCache();
				invalidateCheckinCache();
				invalidateDiscovery();
			}
			setEnabledModelIds(effectiveIds(current));
			notifyAdapters();
		};
		ctx.on("loader/volatile-update", onSettingsChanged);
		ctx.inject(["webServer"], (webCtx) => {
			try {
				const disposeQuota = registerDoubaoQuotaRoute(webCtx);
				const disposeCatalog = registerDoubaoCatalogRoute(webCtx, {
					modelsProvider: liveModels,
					refreshModels: async () => {
						await refreshDiscovery({ force: true });
					},
					onRefreshed: notifyAdapters
				});
				const disposeSave = registerDoubaoSaveRoute({ webServer: webCtx.webServer }, {
					write: (field, value) => {
						writeStoredSetting(field, value);
					},
					read: () => readStoredSettings(),
					diagnostics: () => ({
						...presentationDiag,
						pluginName: name
					}),
					onApplied: onSettingsChanged
				});
				const disposeAuth = registerDoubaoAuthRoute(webCtx, { onSignedIn: () => {
					refreshDiscovery({ force: true }).then(() => {
						notifyAdapters();
					}).catch(() => {});
				} });
				const disposeStats = registerDoubaoStatsRoute(webCtx, {
					read: () => shim?.stats() ?? stats.snapshot(0),
					reset: () => {
						shim?.resetStats();
						if (shim === void 0) stats.reset();
					}
				});
				const disposeCheckin = registerDoubaoCheckinRoute(webCtx);
				ctx.effect(() => () => {
					disposeQuota();
					disposeCatalog();
					disposeSave();
					disposeAuth();
					disposeStats();
					disposeCheckin();
				});
			} catch (error) {
				ctx.logger.error("dsh-connect-doubao: web route registration failed", error);
			}
		});
	} catch (error) {
		disposed = true;
		ctx.logger.error("dsh-connect-doubao: provider registration failed", error);
		adapterRelease?.();
		directoryRelease?.();
		discoveryRelease?.();
		shim?.close();
		shim = void 0;
	}
}
var src_default = {
	name,
	inject,
	Config,
	apply
};
export { ACCOUNT_ENDPOINT, ACTION_BAR_BRIEF_LIST_ENDPOINT, AUTO_CHECKIN_FIELD, CHAT_AGENT_MODE, CHAT_ENDPOINT, CLIENT_PARAMS, CODE_RATE_LIMITED, CORE_AUTH_COOKIE_NAMES, CREATION_BLOCK_TYPE, CREDENTIAL_TTL_MS, Config, DEEP_THINK_OFF, DEEP_THINK_ON, DEFAULT_BOT_ID, DEFAULT_REASONING_LEVEL_ID, DISCOVERY_TTL_MS, DOUBAO_AUTH_PATH, DOUBAO_CATALOG_PATH, DOUBAO_CHECKIN_PATH, DOUBAO_CONTEXT_WINDOW, DOUBAO_DEFAULT_MODEL_ID, DOUBAO_ERROR_HINTS, DOUBAO_IMAGE_MODEL_ID, DOUBAO_IMAGE_MODEL_NAME, DOUBAO_MAX_TOKENS, DOUBAO_MODELS, DOUBAO_PROVIDER, DOUBAO_PROVIDER_DISPLAY_NAME, DOUBAO_QUOTA_PATH, DOUBAO_REASONING_LEVELS, DOUBAO_SAVE_PATH, DOUBAO_SETTINGS_NS, DOUBAO_SKILLS, DOUBAO_STATS_MAX_SESSIONS, DOUBAO_STATS_PATH, DOUBAO_STREAM_IDLE_TIMEOUT_MS, DOUBAO_UNAVAILABLE_MODELS, DOUBAO_VERSION, DoubaoStatsTracker, DoubaoUpstreamError, ENABLED_MODEL_IDS_FIELD, MAX_ATTEMPTS, NO_THINKING_MODEL_IDS, PLUGIN_ID, PLUGIN_NAME, PROFILE_DIR_FIELD, PROFILE_ENV, QUOTA_ENDPOINT, QUOTA_PRESSURE_THRESHOLD, QUOTA_TTL_MS, REQUIRED_COOKIE_NAMES, RUNTIME_VERSION, SKILL_CARRIER_MODEL_ID, START_HOUR, TASK_AGENT_MODE, TASK_RUNTIME_CLOUD_VM, TASK_RUNTIME_LOCAL_PC, TASK_SANDBOX_AUTH_ALLOW_ALL, TOOL_EMULATION_FIELD, TOOL_FENCE_LANGUAGE, TOOL_LOCAL_ACK_ENDPOINT, TOOL_LOCAL_COMPLETE_ENDPOINT, TOOL_LOCAL_UPLOAD_ENDPOINT, absorbSetCookies, apply, applyRenewals, applyTaskBookkeeping, assembleReplyText, autoCheckinOf, browserFingerprint, buildChatBody, buildGeneralTaskParam, buildHeaders, buildPrompt, buildQueryUrl, buildToolContract, chat, checkModelAvailability, classifyDoubaoFailure, clearBrowserCredentials, clearCredentialCache, clearRiskCircuit, collectBlocks, createBlockCollectState, createDoubaoAdapter, createDoubaoShim, currentCookiePairs, currentCookieValue, dedupeCalls, src_default as default, describeDoubaoFailure, describeProfileLocation, describeQuotaExhaustion, describeQuotaPressure, discoverAllCachedModels, discoverDoubaoModels, discoverModels, doubaoBusinessCode, doubaoCatalogEntries, doubaoQuotaView, effectiveIds, enabledIdsOf, enabledModelsOf, estimateContentTokens, estimateMessageTokens, estimateTextTokens, estimateToolsTokens, evaluateQuotaExhausted, extractModel, extractUserDataDir, fetchQuota, findDoubaoModel, findDoubaoUserDataDir, findReasoningLevel, findWindow, fitPromptToByteBudget, formatDuration, hasBrowserCredentials, hasDoubaoSliderDecision, imageAbilityModel, inject, inputSkillOf, invalidateBrowserFingerprint, invalidateCredentialCache, invalidateDiscovery, invalidateQuotaCache, invalidateRenewals, isConfigured, isContentModerationNotice, isInvalidParamFailure, isKnownModelId, isRetryableFailure, isRiskChallengeFailure, isTaskBookkeeping, isTaskModel, levelIdOf, listDoubaoProfiles, liveModels, loadBrowserCredentials, loadDoubaoCredentials, loaderSettings, looksLikeProfile, millisUntilReset, modelThrottleRemainingMs, modelThrottleStrikes, name, needDeepThinkValue, normalizeWindow, overflowIfOversized, parseFrames, parseToolCalls, persistRenewals, presentationDiag, probeAccount, profileDirOf, quotaNearlyExhausted, quotaPressure, reasoningLevelOf, refreshDiscovery, registerAutoCheckin, registerDoubaoAuthRoute, registerDoubaoCatalogRoute, registerDoubaoCheckinRoute, registerDoubaoQuotaRoute, registerDoubaoSaveRoute, registerDoubaoStatsRoute, resolveChatUsage, resolveUserProvided, riskCircuitRemainingMs, saveBrowserCredentials, setProfileOverride, settingsNamespaceOf, streamChat, supportsReasoning, taskModeEnabled, taskWorkspaceOf, taskWorkspaceOperationsToDshCalls, toolEmulationOf, toolResultAsText, unsupportedLocalTaskResult, withImagePrefix };
