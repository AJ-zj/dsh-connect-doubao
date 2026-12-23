#!/usr/bin/env node
import { B as clearRiskCircuit, Dt as CORE_AUTH_COOKIE_NAMES, Et as writeBrowserFingerprint, Ft as loadDoubaoCredentials, Rt as describeProfileLocation, S as DoubaoUpstreamError, St as openOfficialChat, Tt as readBrowserFingerprint, Vt as listDoubaoProfiles, bt as browserRelayAvailable, c as formatDuration, kt as REQUIRED_COOKIE_NAMES, nn as DOUBAO_PROVIDER, o as fetchQuota, pn as discoverDoubaoModels, rn as DOUBAO_PROVIDER_DISPLAY_NAME, s as findWindow, st as probeAccount, tn as DOUBAO_MODELS, u as millisUntilReset, wt as captureBrowserFingerprint, z as classifyDoubaoFailure } from "./doubao-quota-DnX9krzt.js";
import { O as discoverAllCachedModels, P as createDoubaoAdapter, _ as createDoubaoShim, j as liveModels, o as doubaoQuotaView, r as DOUBAO_QUOTA_PATH } from "./doubao-status-CBKgD9oB.js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
// src/cli-doctor.ts
/**
* `doctor` — verify the whole stack end to end without spending inference quota.
*
*   node lib/cli-doctor.js
*   node lib/cli-doctor.js --json
*
* Four checks, each reported independently so one failure does not hide the
* rest:
*
*   1. credentials  the Doubao profile is found and the cookie jar decrypts
*   2. account      the server accepts that session
*   3. provider     the plugin assembles: shim binds a loopback port, the
*                   adapter builds, the catalog and quota route respond
*   4. quota        both consumption windows are readable
*
* NOTHING here sends an inference request, so it is safe to run repeatedly.
* Credentials are never printed: only counts, names and booleans.
*/
/**
* Which peer dependency a check needs, absent?
*
* Resolution goes through `import.meta.resolve` rather than `require.resolve`:
* pi-ai and the dsh-* packages are ESM-only with an `exports` map that carries
* no `require` condition, so `require.resolve` reports them missing even when
* they are installed and perfectly loadable.
*/
function missingPeer(name) {
	try {
		import.meta.resolve(name);
		return false;
	} catch {
		return true;
	}
}
/** Run every check. Never throws: a failed check is data, not a crash. */
async function runDoctor() {
	const checks = [];
	const profiles = listDoubaoProfiles();
	const credentials = loadDoubaoCredentials();
	if (!credentials.ok) checks.push({
		name: "credentials",
		status: "fail",
		detail: credentials.reason ?? "unavailable"
	});
	else {
		const present = REQUIRED_COOKIE_NAMES.filter((name) => credentials.pairs.get(name));
		const coreMissing = CORE_AUTH_COOKIE_NAMES.filter((name) => !credentials.pairs.get(name));
		checks.push({
			name: "credentials",
			status: coreMissing.length === 0 ? "ok" : "fail",
			detail: `${credentials.pairs.size} cookies in the sealed browser session; ${present.length}/${REQUIRED_COOKIE_NAMES.length} session cookies present`,
			data: {
				source: "browser (sealed DPAPI file)",
				profile: profiles.length > 0 ? describeProfileLocation() : "no Doubao app profile (not needed)",
				candidates: profiles.map((entry) => `${entry.dir} (via ${entry.source})`),
				cookieCount: credentials.pairs.size
			}
		});
	}
	if (!credentials.ok) checks.push({
		name: "identity",
		status: "skip",
		detail: "no credentials"
	});
	else {
		const fingerprint = readBrowserFingerprint();
		if (fingerprint === void 0) checks.push({
			name: "identity",
			status: "fail",
			detail: "还没有网页身份，直连会以桌面端身份发请求（容易触发 710022004）；运行 dsh-connect-doubao-doctor --fingerprint"
		});
		else if (/SamanthaDoubao/i.test(fingerprint.userAgent)) checks.push({
			name: "identity",
			status: "fail",
			detail: "记录的仍是桌面端身份（UA 带 SamanthaDoubao）；重新运行 dsh-connect-doubao-doctor --fingerprint"
		});
		else checks.push({
			name: "identity",
			status: "ok",
			detail: `网页身份已对齐；aid=${fingerprint.query.aid ?? "?"}，UA 无桌面端后缀`,
			data: {
				aid: fingerprint.query.aid ?? null,
				params: Object.keys(fingerprint.query).length
			}
		});
	}
	if (!credentials.ok) checks.push({
		name: "account",
		status: "skip",
		detail: "no credentials"
	});
	else {
		const account = await probeAccount(credentials);
		checks.push({
			name: "account",
			status: account.ok ? "ok" : "fail",
			detail: account.ok ? "Doubao accepted the session" : `session rejected: ${account.detail}`
		});
	}
	if (missingPeer("@earendil-works/pi-ai") || missingPeer("@deepseek-ai/dsh-llm-pi-ai") || missingPeer("@deepseek-ai/dsh-llm")) checks.push({
		name: "provider",
		status: "skip",
		detail: "peer dependencies (@earendil-works/pi-ai, @deepseek-ai/dsh-llm-pi-ai) are not installed in this checkout"
	});
	else try {
		const shim = createDoubaoShim();
		try {
			const base = await shim.baseUrl();
			const { adapter, invalidate } = createDoubaoAdapter({ shim });
			invalidate();
			const authed = { Authorization: `Bearer ${shim.token()}` };
			const health = await fetch(`${base}/healthz`, { headers: authed });
			const unauthorized = await fetch(`${base}/healthz`, { headers: { Authorization: "Bearer wrong-secret" } });
			const models = discoverDoubaoModels();
			checks.push({
				name: "provider",
				status: health.ok && unauthorized.status === 401 ? "ok" : "fail",
				detail: `shim bound ${base.replace(/:\d+$/, ":<port>")}; authed health=${health.status}; bad bearer=${unauthorized.status}; adapter constructed=${adapter !== void 0}`,
				data: {
					provider: DOUBAO_PROVIDER,
					displayName: DOUBAO_PROVIDER_DISPLAY_NAME,
					modelCount: models.length,
					modelIds: models.map((model) => model.id),
					catalogSize: DOUBAO_MODELS.length,
					quotaRoute: DOUBAO_QUOTA_PATH,
					bearerGuard: unauthorized.status === 401
				}
			});
		} finally {
			await shim.close();
		}
	} catch (error) {
		checks.push({
			name: "provider",
			status: "fail",
			detail: error.message
		});
	}
	if (!credentials.ok) checks.push({
		name: "quota",
		status: "skip",
		detail: "no credentials"
	});
	else {
		const quota = await fetchQuota({ force: true });
		const describeWindow = (window) => {
			if (window === void 0) return "not offered";
			if (window.startsOnUse === true && window.resetUnknown === true) return `${window.usedPercent}% used, starts counting on first use`;
			if (window.resetUnknown === true) return `${window.usedPercent}% used, reset time unknown`;
			return `${window.usedPercent}% used, ${formatDuration(millisUntilReset(window))} to reset`;
		};
		const describeGrant = (window) => {
			if (window === void 0) return "none";
			const amounts = window.usedAmount !== void 0 && window.totalAmount !== void 0 ? `${window.usedAmount}/${window.totalAmount}` : `${window.usedPercent}%`;
			return `${window.label ?? "bonus"} ${amounts}, ${formatDuration(millisUntilReset(window))} to expiry`;
		};
		const packageWindow = findWindow(quota, "package");
		const fiveHour = findWindow(quota, "five_hour");
		const weekly = findWindow(quota, "weekly");
		const grant = findWindow(quota, "incentive");
		const view = await doubaoQuotaView();
		checks.push({
			name: "quota",
			status: quota.error === void 0 ? "ok" : "fail",
			detail: quota.error ?? `${quota.plan ?? "unknown plan"}; package=${describeWindow(packageWindow)}; 5-hour=${describeWindow(fiveHour)}; weekly=${describeWindow(weekly)}; bonus=${describeGrant(grant)}`,
			data: {
				plan: quota.plan ?? null,
				exhausted: quota.exhausted,
				packagePercent: packageWindow?.usedPercent ?? null,
				packageUsedAmount: packageWindow?.usedAmount ?? null,
				packageTotalAmount: packageWindow?.totalAmount ?? null,
				fiveHourPercent: fiveHour?.usedPercent ?? null,
				weeklyPercent: weekly?.usedPercent ?? null,
				grantPercent: grant?.usedPercent ?? null,
				grantUsedAmount: grant?.usedAmount ?? null,
				grantTotalAmount: grant?.totalAmount ?? null,
				viewHasNoSecrets: !JSON.stringify(view).match(/sessionid|sid_tt|msToken|odin_tt|ttwid|passport_csrf/i)
			}
		});
	}
	const cached = discoverAllCachedModels();
	const offered = liveModels();
	checks.push({
		name: "models",
		status: offered.length > 0 ? "ok" : "fail",
		detail: cached.length > 0 ? `客户端缓存 ${cached.length} 个模型，开放 ${offered.length} 个（仅排除「即将下线」等不可用条目）` : `读不到客户端缓存，回落到内置清单（${offered.length} 个）`,
		data: {
			source: cached.length > 0 ? "client-cache" : "static-fallback",
			cached: cached.map((entry) => `${entry.key}=${entry.name}${entry.taskOnly ? "[工作任务]" : ""}`),
			offered: offered.map((model) => `${model.id}=${model.name}`)
		}
	});
	return {
		ok: checks.every((check) => check.status === "ok"),
		plugin: "dsh-connect-doubao",
		checks
	};
}
function renderText(report) {
	const mark = {
		ok: "[ ok ]",
		fail: "[FAIL]",
		skip: "[skip]"
	};
	const lines = [`dsh-connect-doubao doctor`, ""];
	for (const check of report.checks) lines.push(`${mark[check.status]} ${check.name.padEnd(12)} ${check.detail}`);
	lines.push("");
	lines.push(report.ok ? "all checks passed" : "some checks did not pass");
	return lines.join("\n");
}
/**
* `--verify` / `--resume` are the human half of the risk-control story.
*
* The plugin will not and cannot clear a slider CAPTCHA. What it CAN do is put
* the official page in front of the user (the same dedicated profile the relay
* drives, signed in) and, once that human has cleared the challenge, forget the
* local cooldown that was started by the failed turn.
*/
/** Where the relay switch lives; the module reads this same file per request. */
function relayConfigPath() {
	return join(homedir(), ".dsh", "doubao-browser-relay.json");
}
/** Merge the switch into the existing config so a port/timeout survives. */
function writeRelayEnabled(enabled) {
	const path = relayConfigPath();
	let existing = {};
	try {
		existing = JSON.parse(readFileSync(path, "utf8"));
	} catch {}
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, JSON.stringify({
		...existing,
		enabled
	}, null, 2) + "\n", "utf8");
}
async function runCli() {
	const relayFlag = process.argv.indexOf("--relay");
	if (relayFlag !== -1) {
		const mode = process.argv[relayFlag + 1];
		if (mode !== "on" && mode !== "off") {
			process.stdout.write("用法：dsh-connect-doubao-doctor --relay on|off\n");
			process.exitCode = 2;
			return;
		}
		writeRelayEnabled(mode === "on");
		if (mode === "on" && !browserRelayAvailable()) {
			process.stdout.write(`已写入 ${relayConfigPath()}，但还没找到可用的浏览器配置。\n先运行 dsh-connect-doubao-doctor --verify 打开官方页面完成一次登录，之后对话才会走真实浏览器。
`);
			return;
		}
		process.stdout.write(mode === "on" ? "已开启：对话请求改由官方页面发出（任务模式与生图仍走插件自己的通道）。\n" : "已关闭：对话请求回到插件直连通道。\n");
		return;
	}
	if (process.argv.includes("--fingerprint")) {
		const captured = await captureBrowserFingerprint({ onProgress: (line) => process.stdout.write(line + "\n") });
		if (!captured.ok || captured.fingerprint === void 0) {
			process.stderr.write(`抓取失败：${captured.reason ?? "未知原因"}\n`);
			process.exitCode = 1;
			return;
		}
		const fingerprint = captured.fingerprint;
		const path = writeBrowserFingerprint(fingerprint);
		const query = fingerprint.query;
		process.stdout.write(`已写入 ${path}\nUA: ${fingerprint.userAgent}\nReferer: ${fingerprint.referer}\n身份: aid=${query.aid ?? "?"} device_platform=${query.device_platform ?? "?"} client_platform=${query.client_platform ?? "?"}（${String(Object.keys(query).length)} 个参数）\n重启宿主后，直连请求会改用这套身份。
`);
		return;
	}
	if (process.argv.includes("--verify")) {
		const url = await openOfficialChat();
		process.stdout.write(`已打开官方页面：${url}\n如果页面出现滑块/人机验证，请在这一个人工浏览器里完成它（插件不会绕过）。
验证完成后运行：dsh-connect-doubao-doctor --resume
`);
		return;
	}
	if (process.argv.includes("--resume")) {
		clearRiskCircuit();
		process.stdout.write("已解除插件本地的风控冷却；下一次请求会真正发往豆包。\n");
		return;
	}
	const json = process.argv.includes("--json");
	const report = await runDoctor();
	process.stdout.write(json ? JSON.stringify(report, null, 2) + "\n" : renderText(report) + "\n");
	process.exitCode = report.ok ? 0 : 1;
}
if (process.argv[1] && /cli-doctor\.(js|ts|mjs)$/.test(process.argv[1])) {
	process.stdout.setDefaultEncoding("utf8");
	runCli().catch((error) => {
		process.stderr.write(`doctor crashed: ${error.message}\n`);
		process.exitCode = 2;
	});
}
export { DoubaoUpstreamError, classifyDoubaoFailure, runDoctor };
