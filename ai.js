/* 작업실의 AI 연결과 광고 구조 분석 (메인 프로세스)
   =========================================================================
   · API 키는 각자 자기 것을 넣는다. 이 컴퓨터에만, 윈도우 계정으로 암호화해 둔다 (safeStorage).
     화면 쪽에는 "넣었는지 · 끝 네 글자"만 알려 주고 키 자체는 돌려주지 않는다.
   · 구조 분석 = ① 컷이 바뀌는 곳을 찾고 ② 컷마다 그림 한 장을 떠서 ③ AI 에게 보여 주고
     ④ 장면 단위 구조(훅 · 설정 · 전개 …)를 정해진 틀로 돌려받는다.
   · Claude 는 공식 SDK 로, OpenAI(ChatGPT · Codex 와 같은 키)는 HTTP 로 부른다.
   ========================================================================= */
const { app, ipcMain, safeStorage, nativeImage } = require("electron");
const M = require("./measure");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn, execFile } = require("child_process");

const CLAUDE_MODEL = "claude-opus-5-5";
const OPENAI_MODEL = "gpt-5";
/* 구독(Claude Code)으로 분석할 때 쓸 모델 — 12/22 "어떤 모델로 하는지 상관없나?"
   정하지 않으면 그 사람 Claude Code 의 기본 모델로 돌아서, 계정마다 결과 품질과 사용량이 들쭉날쭉했다 */
/* 구독 분석 모델 — 「opus」 「sonnet」은 Claude Code 가 아는 그 줄의 가장 최신 모델로 풀린다.
   그래서 새 Opus 가 나오면 Claude Code 업데이트만으로 따라가고, Reftown 을 고칠 필요가 없다.
   기본은 최상위(Fable) 바로 아래인 최신 Opus — 충분히 깊으면서 사용량 부담이 덜하다. */
const SUB_MODELS = { opus: "최신 Opus", "claude-fable-5-2": "Fable 5.2", sonnet: "최신 Sonnet" };
const SUB_MODEL0 = "opus";                            // 연결 화면에서 바꿀 수 있다
const SUB_OLD = { "claude-opus-5-5": "opus", "claude-sonnet-5-5": "sonnet" };   // 예전에 고른 값은 자동 쪽으로
const subModelOf = (o) => { const m = SUB_OLD[o.subModel] || o.subModel; return SUB_MODELS[m] ? m : SUB_MODEL0; };
const ROLES = ["훅", "설정", "전개", "전환", "클라이맥스", "해결", "브랜드", "엔드카드"];
const MAX_FRAMES = 60;

module.exports = function setupAI({ ffmpegPath, ffprobePath, getWin }) {
  /* ---------- 키 보관 ---------- */
  const file = () => path.join(app.getPath("userData"), "ai.json");
  const read = () => { try { return JSON.parse(fs.readFileSync(file(), "utf8")); } catch (e) { return {}; } };
  const write = (o) => { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(o, null, 2), "utf8"); };
  const canEnc = () => { try { return safeStorage.isEncryptionAvailable(); } catch (e) { return false; } };
  const enc = (s) => canEnc() ? { e: safeStorage.encryptString(s).toString("base64") } : { p: Buffer.from(s, "utf8").toString("base64") };
  const dec = (o) => { try { if (!o) return ""; if (o.e) return safeStorage.decryptString(Buffer.from(o.e, "base64")); if (o.p) return Buffer.from(o.p, "base64").toString("utf8"); } catch (e) {} return ""; };
  const keyOf = (who) => dec((read()[who] || {}).key);
  const status = async (fresh) => {
    const o = read(), one = (w) => { const k = dec((o[w] || {}).key); return { set: !!k, tail: k ? k.slice(-4) : "", ok: !!(o[w] || {}).ok }; };
    const c = one("claude"), g = one("openai");
    g.model = (o.openai || {}).model || OPENAI_MODEL; c.model = CLAUDE_MODEL;
    let prefer = o.prefer; const on = (x) => x.set && x.ok;              // 연결 확인까지 된 것만 "연결됨"으로 친다
    const sub = await subStatus(fresh);
    const ready = { "claude-sub": sub.claude.ready, "codex-sub": sub.codex.ready, claude: on(c), openai: on(g) };
    if (!ready[prefer]) prefer = Object.keys(ready).find((k) => ready[k]) || "";    // 구독 계정이 먼저
    const sm = subModelOf(o);
    let mcp = {}; try { mcp = await mcpStatus(sub); } catch (e) {}
    return { claude: c, openai: g, sub, ready, prefer, safe: canEnc(), subModel: sm, subModels: SUB_MODELS, mcp };
  };

  /* ---------- 구독 계정으로 쓰기 ----------
     API 키(쓴 만큼 결제) 대신, 이 컴퓨터에 깔려 로그인돼 있는 Claude Code · Codex 를 앱이 대신 돌린다.
     그러면 사용량이 그 사람의 Claude · ChatGPT 구독 한도에서 차감된다. */
  const where = (name) => new Promise((res) => execFile("where.exe", [name], { windowsHide: true, timeout: 8000 }, (e, out) => res(e ? [] : String(out).split(/\r?\n/).map((x) => x.trim()).filter(Boolean))));
  const firstFile = (a) => a.find((p) => { try { return p && fs.statSync(p).isFile(); } catch (e) { return false; } }) || "";
  async function findCli(name) {                 // → { cmd, pre:[앞에 붙일 인자] } 또는 null
    const ov = process.env[name === "claude" ? "REFTOWN_CLAUDE_CLI" : "REFTOWN_CODEX_CLI"];   // 시험 때만
    if (ov) { if (ov === "none") return null; const [cmd, ...pre] = ov.split("|"); return { cmd, pre }; }
    const A = process.env.APPDATA || "", H = os.homedir(), L = process.env.LOCALAPPDATA || "";
    if (name === "codex") { const c = firstFile([path.join(A, "npm", "codex.cmd")]); if (c) return { cmd: c, pre: [] }; }
    if (name === "claude") {
      const exe = firstFile([path.join(A, "npm", "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe"), path.join(H, ".local", "bin", "claude.exe"), path.join(L, "Programs", "claude-code", "claude.exe")]);
      if (exe) return { cmd: exe, pre: [] };
    }
    const found = await where(name);
    const exe = found.find((p) => /\.exe$/i.test(p)); if (exe) return { cmd: exe, pre: [] };
    const cmd = found.find((p) => /\.(cmd|bat)$/i.test(p));
    if (cmd && name === "claude") {              // npm 이 만든 껍데기(.cmd) 안에 진짜 실행 파일 자리가 적혀 있다
      try { const m = /"%dp0%\\([^"]+claude\.exe)"/i.exec(fs.readFileSync(cmd, "utf8")); const real = m && path.join(path.dirname(cmd), m[1]); if (real && fs.existsSync(real)) return { cmd: real, pre: [] }; } catch (e) {}
    }
    return cmd ? { cmd, pre: [] } : null;
  }
  const cleanEnv = () => { const e = { ...process.env };     // 키가 환경에 있으면 구독 대신 API 로 결제될 수 있어 지운다
    for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "ELECTRON_RUN_AS_NODE"]) delete e[k];
    if (process.env.REFTOWN_CLI_AS_NODE) e.ELECTRON_RUN_AS_NODE = "1";   // 시험 때만
    return e; };
  /* 프로그램 하나를 돌리고 끝까지 기다린다. 글은 stdin 으로 넣는다 (.cmd 는 셸을 거쳐야 해서 인자는 경로만 준다) */
  function runCli(cli, args, input, { cwd, job, timeout = 600000 } = {}) {
    return new Promise((res) => {
      const shell = /\.(cmd|bat)$/i.test(cli.cmd), q = (x) => shell ? '"' + String(x).replace(/"/g, "") + '"' : x;
      let c; try { c = spawn(shell ? q(cli.cmd) : cli.cmd, [...cli.pre, ...args].map(q), { cwd, env: cleanEnv(), windowsHide: true, shell }); } catch (e) { return res({ code: -1, out: "", err: String(e.message || e) }); }
      if (job) job.kill = () => { try { spawn("taskkill", ["/pid", String(c.pid), "/T", "/F"], { windowsHide: true }); } catch (e) {} };
      let out = "", err = ""; const t = setTimeout(() => { try { job && job.kill ? job.kill() : c.kill(); } catch (e) {} err += "\n시간이 너무 오래 걸려 멈췄습니다"; }, timeout);
      c.stdout.on("data", (d) => out += d); c.stderr.on("data", (d) => err += d);
      c.on("error", (e) => { clearTimeout(t); res({ code: -1, out, err: String(e.message || e) }); });
      c.on("close", (code) => { clearTimeout(t); res({ code, out, err }); });
      try { c.stdin.end(input || ""); } catch (e) {}
    });
  }
  /* ---------- Reftown MCP 를 각자의 Claude Code · Codex 에 같이 깔기 (12/22) ----------
     설치 파일의 resources\mcp 에 묶어 둔 동료용 MCP 를, 따로 Node 없이 Reftown.exe 가 돌린다 (ELECTRON_RUN_AS_NODE).
     · Claude Code: 사용자 범위(~/.claude.json 의 mcpServers) — `claude mcp add-json -s user` 로, 안 되면 파일에 직접
     · Codex: ~/.codex/config.toml 의 [mcp_servers.reftown]
     · 이미 reftown 이 있으면(직접 등록한 개발판 등) 건드리지 않는다. 빼기를 누르면 다시 저절로 넣지 않는다
     · 개발 중(npm start)과 시험에서는 저절로 넣지 않는다 — 시험이 진짜 설정 파일을 건드리지 않게 */
  const MCPN = "reftown";
  const mcpEntry = () => { const c = [process.env.REFTOWN_MCP_ENTRY, app.isPackaged ? path.join(process.resourcesPath, "mcp", "lib", "reftown-mcp.mjs") : path.join(__dirname, "mcp-dist", "lib", "reftown-mcp.mjs")].filter(Boolean); return c.find((p) => fs.existsSync(p)) || ""; };
  const mcpSpec = () => { const e = mcpEntry(); if (!e) return null; const ff = ffmpegPath();
    return { command: process.execPath, args: [e], env: { ELECTRON_RUN_AS_NODE: "1", REFTOWN_SHARED: "1", ...(path.isAbsolute(ff) ? { FFMPEG_PATH: ff } : {}) } }; };
  const claudeJson = () => process.env.REFTOWN_CLAUDE_JSON || path.join(os.homedir(), ".claude.json");
  const codexToml = () => path.join(process.env.REFTOWN_CODEX_HOME || process.env.CODEX_HOME || path.join(os.homedir(), ".codex"), "config.toml");
  /* Gemini — 구독(Google AI Pro · Ultra)으로 쓰는 Gemini CLI 도 MCP 를 읽는다: ~/.gemini/settings.json 의 mcpServers.
     (웹 · 앱의 Gemini 는 내 컴퓨터의 MCP 를 못 쓴다) */
  const geminiJson = () => process.env.REFTOWN_GEMINI_JSON || path.join(os.homedir(), ".gemini", "settings.json");
  const geminiHere = () => fs.existsSync(path.dirname(geminiJson()));
  const ours = (x) => !!x && /reftown-mcp\.mjs/i.test(JSON.stringify(x.args || x));
  function mcpGet(who) {
    if (who === "gemini") { let j = null; try { j = JSON.parse(fs.readFileSync(geminiJson(), "utf8")); } catch (e) {} const x = j && j.mcpServers && j.mcpServers[MCPN];
      return { on: !!x, ours: ours(x), stale: ours(x) && x.command !== process.execPath }; }
    if (who === "claude") { let j = null; try { j = JSON.parse(fs.readFileSync(claudeJson(), "utf8")); } catch (e) {} const x = j && j.mcpServers && j.mcpServers[MCPN];
      return { on: !!x, ours: ours(x), stale: ours(x) && x.command !== process.execPath }; }
    let t = ""; try { t = fs.readFileSync(codexToml(), "utf8"); } catch (e) {}
    const m = t.match(/^\[mcp_servers\.reftown\][\s\S]*?(?=^\[(?!mcp_servers\.reftown[.\]])|(?![\s\S]))/m), blk = m ? m[0] : "";
    return { on: !!m, ours: /reftown-mcp\.mjs/i.test(blk), stale: /reftown-mcp\.mjs/i.test(blk) && !blk.includes(tomlS(process.execPath)) };
  }
  const tomlS = (v) => /'/.test(v) ? JSON.stringify(v) : "'" + v + "'";
  function codexStrip(t) { return t.replace(/^\[mcp_servers\.reftown(\.[^\]]*)?\][\s\S]*?(?=^\[(?!mcp_servers\.reftown[.\]])|(?![\s\S]))/gm, "").replace(/\n{3,}/g, "\n\n"); }
  function writeAtomic(f, s) { fs.mkdirSync(path.dirname(f), { recursive: true }); try { fs.copyFileSync(f, f + ".reftown-backup"); } catch (e) {} fs.writeFileSync(f + ".tmp", s, "utf8"); fs.renameSync(f + ".tmp", f); }
  async function mcpSet(who, on) {
    const sp = mcpSpec(); if (on && !sp) throw new Error("Reftown MCP 파일을 찾지 못했습니다 — Reftown 을 다시 설치해 주세요");
    if (who === "gemini") { let j = {}; const f = geminiJson();
      if (fs.existsSync(f)) { try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { throw new Error("Gemini 설정 파일(settings.json)을 읽지 못해 건드리지 않았어요"); } }
      j.mcpServers = j.mcpServers || {}; if (on) j.mcpServers[MCPN] = { ...sp, timeout: 600000, trust: false }; else delete j.mcpServers[MCPN];
      writeAtomic(f, JSON.stringify(j, null, 2)); return mcpGet("gemini"); }
    if (who === "codex") { let t = ""; try { t = fs.readFileSync(codexToml(), "utf8"); } catch (e) {}
      t = codexStrip(t).replace(/\s*$/, "");
      if (on) t += (t ? "\n\n" : "") + `[mcp_servers.reftown]\ncommand = ${tomlS(sp.command)}\nargs = [${sp.args.map(tomlS).join(", ")}]\nstartup_timeout_sec = 30\n\n[mcp_servers.reftown.env]\n` +
        Object.entries(sp.env).map(([k, v]) => `${k} = ${tomlS(v)}`).join("\n");
      writeAtomic(codexToml(), t + "\n"); return mcpGet("codex"); }
    const cli = await findCli("claude");
    if (cli && /\.exe$/i.test(cli.cmd) && !process.env.REFTOWN_CLAUDE_JSON) {      // 켜져 있는 Claude Code 와 부딪치지 않게 CLI 로 먼저
      await runCli(cli, ["mcp", "remove", "-s", "user", MCPN], "", { timeout: 30000 });
      if (on) await runCli(cli, ["mcp", "add-json", "-s", "user", MCPN, JSON.stringify({ type: "stdio", ...sp })], "", { timeout: 30000 });
      const g = mcpGet("claude"); if (g.on === on) return g; }
    let j = {}; try { j = JSON.parse(fs.readFileSync(claudeJson(), "utf8")); } catch (e) { if (fs.existsSync(claudeJson())) throw new Error("Claude Code 설정 파일을 읽지 못했습니다"); }
    j.mcpServers = j.mcpServers || {}; if (on) j.mcpServers[MCPN] = { type: "stdio", ...sp }; else delete j.mcpServers[MCPN];
    writeAtomic(claudeJson(), JSON.stringify(j, null, 2)); return mcpGet("claude");
  }
  const mcpAuto = () => app.isPackaged ? process.env.REFTOWN_MCP_AUTO !== "0" : process.env.REFTOWN_MCP_AUTO === "1";
  const mcpTried = {};
  async function mcpStatus(sub) { const o = read(), off = o.mcpOff || {}, r = {};
    for (const w of ["claude", "codex", "gemini"]) { let g = mcpGet(w); const ready = w === "gemini" ? geminiHere() : sub && sub[w] && sub[w].ready;
      if (ready && mcpAuto() && !off[w] && !mcpTried[w] && mcpSpec() && (!g.on || g.stale)) { mcpTried[w] = 1; try { g = await mcpSet(w, true); g.just = true; } catch (e) { g.err = String(e.message || e); } }
      r[w] = { ...g, off: !!off[w], can: !!mcpSpec(), here: w === "gemini" ? geminiHere() : undefined }; }
    return r; }
  ipcMain.handle("aiMcp", async (_e, { who, on }) => { const o = read(); o.mcpOff = o.mcpOff || {}; o.mcpOff[who] = !on; write(o);
    try { await mcpSet(who, on); } catch (e) { return { err: String(e.message || e), ...(await status()) }; } return status(); });

  let subCache = null, subAt = 0;
  /* ★ 앱을 켠 뒤에 Claude Code · Codex 를 깔면, 앱이 쥐고 있는 PATH 는 깔기 전 그대로라 못 찾았다.
     (동료 컴퓨터에서 "깔고 로그인했는데 Reftown 을 껐다 켜야 됐다") — 확인할 때마다 윈도우에 적힌 PATH 를 다시 읽어 붙인다. */
  const regPath = (key) => new Promise((res) => execFile("reg.exe", ["query", key, "/v", "Path"], { windowsHide: true, timeout: 5000 }, (e, out) => {
    const m = /Path\s+REG_(?:EXPAND_)?SZ\s+(.*)/i.exec(String(out || "")); res(e || !m ? "" : m[1].trim()); }));
  async function freshPath() {
    if (process.platform !== "win32") return;
    const got = (await Promise.all([regPath("HKCU\\Environment"), regPath("HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment")])).join(";");
    const exp = (x) => x.replace(/%([^%]+)%/g, (m, n) => process.env[n] || m);
    const have = new Set(String(process.env.PATH || "").split(";").map((x) => x.trim().toLowerCase()).filter(Boolean));
    const add = got.split(";").map((x) => exp(x.trim())).filter((x) => x && !have.has(x.toLowerCase()));
    if (add.length) process.env.PATH = String(process.env.PATH || "").replace(/;?$/, ";") + add.join(";");
  }
  async function subStatus(fresh) {
    if (!fresh && subCache && Date.now() - subAt < 20000) return subCache;
    try { await freshPath(); } catch (e) {}
    const one = async (name) => {
      const cli = await findCli(name); if (!cli) return { found: false, ready: false, note: "" };
      if (name === "claude") {
        const r = await runCli(cli, ["auth", "status"], "", { timeout: 20000 }); let j = null; try { j = JSON.parse(r.out); } catch (e) {}
        if (!j || !j.loggedIn) return { found: true, ready: false, note: "login" };
        if (j.authMethod !== "claude.ai") return { found: true, ready: false, note: "api" };      // 구독이 아니라 API 계정으로 로그인돼 있다
        return { found: true, ready: true, plan: String(j.subscriptionType || "") };
      }
      const r = await runCli(cli, ["login", "status"], "", { timeout: 20000 }); const t = (r.out + " " + r.err).trim();
      if (r.code !== 0) return { found: true, ready: false, note: "login" };
      if (/api key/i.test(t) && !/chatgpt/i.test(t)) return { found: true, ready: false, note: "api" };
      return { found: true, ready: true, plan: /chatgpt/i.test(t) ? "ChatGPT" : "" };
    };
    const [claude, codex] = await Promise.all([one("claude"), one("codex")]);
    subCache = { claude, codex }; subAt = Date.now(); return subCache;
  }

  /* 시험 때만: 진짜 서버 대신 가짜 서버를 부른다 */
  const claudeBase = () => process.env.REFTOWN_AI_CLAUDE_BASE || undefined;
  const openaiBase = () => process.env.REFTOWN_AI_OPENAI_BASE || "https://api.openai.com/v1";

  const Anthropic = () => require("@anthropic-ai/sdk");
  const claudeClient = (key) => { const A = Anthropic(); return new A.Anthropic({ apiKey: key, baseURL: claudeBase(), maxRetries: 2 }); };

  /* 사람이 읽을 까닭 */
  function whyClaude(e) {
    const A = Anthropic();
    if (e instanceof A.AuthenticationError) return "키가 맞지 않습니다 — 복사할 때 빠진 글자가 없는지 봐 주세요";
    if (e instanceof A.PermissionDeniedError) return "이 키로는 쓸 수 없는 기능입니다 (권한 없음)";
    if (e instanceof A.RateLimitError) return "지금 요청이 몰렸습니다 — 잠시 뒤 다시 해 주세요";
    if (e instanceof A.BadRequestError) return /credit balance/i.test(e.message || "") ? "이 계정에 남은 크레딧이 없습니다 — Claude Console 의 Billing 에서 충전해야 합니다" : "요청이 거절됐습니다 — " + (e.message || "");
    if (e instanceof A.APIUserAbortError) return "취소했습니다";
    if (e instanceof A.APIConnectionError) return "인터넷 연결을 확인해 주세요 (Claude 서버에 닿지 못했습니다)";
    if (e instanceof A.APIError) return `Claude 서버 오류 ${e.status || ""} — 잠시 뒤 다시 해 주세요`;
    return String((e && e.message) || e);
  }
  async function openaiFetch(key, p, body, signal) {
    let r;
    try {
      r = await fetch(openaiBase() + p, { method: body ? "POST" : "GET", signal,
        headers: { Authorization: "Bearer " + key, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined });
    } catch (e) { if (e && e.name === "AbortError") throw new Error("취소했습니다"); throw new Error("인터넷 연결을 확인해 주세요 (OpenAI 서버에 닿지 못했습니다)"); }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) {
      const m = (j && j.error && j.error.message) || "";
      if (r.status === 401) throw new Error("키가 맞지 않습니다 — 복사할 때 빠진 글자가 없는지 봐 주세요");
      if (r.status === 429) throw new Error(/quota|billing/i.test(m) ? "이 계정에 남은 크레딧이 없습니다 — OpenAI Platform 의 Billing 을 확인해 주세요" : "지금 요청이 몰렸습니다 — 잠시 뒤 다시 해 주세요");
      if (r.status === 404) throw new Error("그 모델을 찾지 못했습니다 — 모델 이름을 확인해 주세요" + (m ? " (" + m + ")" : ""));
      throw new Error(`OpenAI 오류 ${r.status}` + (m ? " — " + m : ""));
    }
    return j;
  }

  /* 연결 확인 — 돈이 들지 않는 요청(모델 목록)만 보낸다 */
  async function check(who) {
    const key = keyOf(who); if (!key) return { ok: false, msg: "키를 먼저 넣어 주세요" };
    try {
      if (who === "claude") { await claudeClient(key).models.retrieve(CLAUDE_MODEL); }
      else { const m = (read().openai || {}).model || OPENAI_MODEL; await openaiFetch(key, "/models/" + encodeURIComponent(m)); }
      const o = read(); o[who] = { ...(o[who] || {}), ok: true }; write(o);
      return { ok: true, msg: "연결됐습니다" };
    } catch (e) {
      const o = read(); o[who] = { ...(o[who] || {}), ok: false }; write(o);
      return { ok: false, msg: who === "claude" ? whyClaude(e) : String(e.message || e) };
    }
  }

  ipcMain.handle("aiStatus", (_e, fresh) => status(fresh));
  ipcMain.handle("aiSetKey", (_e, { who, key, model }) => {
    if (who !== "claude" && who !== "openai") return status();
    if (key == null && model == null) return status();
    const o = read(), k = String(key == null ? "" : key).trim();
    if (key != null) { if (k) o[who] = { ...(o[who] || {}), key: enc(k), ok: false }; else delete o[who]; }
    if (who === "openai" && model != null && o.openai) o.openai.model = String(model).trim() || OPENAI_MODEL;
    write(o); return status();
  });
  ipcMain.handle("aiSubModel", (_e, m) => { const o = read(); if (SUB_MODELS[m]) { o.subModel = m; write(o); } return status(); });
  ipcMain.handle("aiPrefer", (_e, who) => { const o = read(); o.prefer = who; write(o); return status(); });
  ipcMain.handle("aiCheck", (_e, who) => check(who));

  /* ---------- 영상 읽기 ---------- */
  /* ★ 설치 파일에는 ffprobe 가 없다 — 없거나 실패하면 ffmpeg 가 뱉는 "Duration:" 줄에서 읽는다 */
  const probeFf = (p) => new Promise((res) => execFile(ffmpegPath(), ["-hide_banner", "-i", p], { timeout: 30000, windowsHide: true }, (_e, _o, er) => {
    const m = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(String(er || "")); res(m ? +m[1] * 3600 + +m[2] * 60 + parseFloat(m[3]) : 0); }));
  const probeDur = (p) => new Promise((res) => execFile(ffprobePath(), ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", p],
    { timeout: 30000, windowsHide: true }, (err, out) => { const d = err ? 0 : parseFloat(out) || 0; d ? res(d) : probeFf(p).then(res); }));

  /* 컷이 바뀌는 시각들 (작게 줄여 읽어서 빠르다) */
  function findCuts(p, job, onPct, dur) {
    return new Promise((res) => {
      const ff = spawn(ffmpegPath(), ["-hide_banner", "-nostats", "-i", p, "-an", "-vf", "scale=320:-2,select='gt(scene,0.32)',showinfo", "-f", "null", "-"], { windowsHide: true });
      job.kill = () => { try { ff.kill(); } catch (e) {} };
      const ts = []; let buf = "";
      ff.stderr.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1);
        const m = /pts_time:([\d.]+)/.exec(l); if (m && /showinfo/.test(l)) { const t = +m[1]; ts.push(t); if (dur) onPct(Math.min(1, t / dur)); } } });
      ff.on("error", () => res([])); ff.on("close", () => res(ts));
    });
  }
  /* 한 순간의 그림 한 장 (가로 512) */
  function frameAt(p, t, out) {
    return new Promise((res) => execFile(ffmpegPath(), ["-hide_banner", "-v", "error", "-ss", String(Math.max(0, t)), "-i", p, "-frames:v", "1", "-vf", "scale=512:-2", "-q:v", "3", "-y", out],
      { timeout: 60000, windowsHide: true }, (err) => { if (err) return res(null); try { res(fs.readFileSync(out)); } catch (e) { res(null); } }));
  }
  /* 컷 목록 → 보여 줄 순간들. 컷마다 가운데 한 장, 너무 많으면 고르게 덜어 내고, 긴 컷은 한 장 더 */
  function pickTimes(cuts, dur) {
    const edges = [0, ...cuts.filter((t) => t > 0.15 && t < dur - 0.15), dur];
    const shots = []; for (let i = 0; i < edges.length - 1; i++) if (edges[i + 1] - edges[i] > 0.08) shots.push({ n: shots.length + 1, a: edges[i], b: edges[i + 1] });
    let pts = shots.map((s) => ({ t: (s.a + s.b) / 2, shot: s }));
    const room = MAX_FRAMES - pts.length;
    if (room > 0) {                               // 남는 자리는 긴 컷에 한 장씩 더
      let left = room;                              // 글자가 뜨고 지는 때를 놓치지 않게, 긴 컷은 3초쯤마다 한 장
      for (const s of shots.filter((s) => s.b - s.a > 3.5).sort((x, y) => (y.b - y.a) - (x.b - x.a))) {
        const n = Math.min(left + 1, Math.max(2, Math.round((s.b - s.a) / 3))); if (n < 2) break;
        pts = pts.filter((x) => x.shot !== s); for (let i = 0; i < n; i++) pts.push({ t: s.a + (s.b - s.a) * (i + 0.5) / n, shot: s });
        left -= n - 1; if (left <= 0) break;
      }
    } else if (room < 0) { const keep = []; for (let i = 0; i < MAX_FRAMES; i++) keep.push(pts[Math.floor(i * pts.length / MAX_FRAMES)]); pts = keep; }
    pts.sort((x, y) => x.t - y.t);
    return { shots, pts };
  }

  /* ---------- AI 에게 맡길 일 ---------- */
  const nul = (t) => ({ anyOf: [{ type: t }, { type: "null" }] });
  const str = { type: "string" }, strs = { type: "array", items: { type: "string" } }, num = { type: "number" };
  const obj = (props) => ({ type: "object", additionalProperties: false, properties: props, required: Object.keys(props) });
  const SCHEMA0 = {
    type: "object", additionalProperties: false,
    properties: {
      title: str, brand: str, cat: str, fmt: str, kr: { type: "boolean" },
      msg: str, ins: str, con: str, st: str, st2: str,
      beats: { type: "array", items: { type: "object", additionalProperties: false,
        properties: { s: { type: "number" }, e: { type: "number" }, r: { type: "string", enum: ROLES }, w: str }, required: ["s", "e", "r", "w"] } },
      hook: str, ht: str, pa: nul("number"), ba: nul("number"),
      copy: strs, dev: strs, rhy: str, snd: str, why: str, learn: strs, fl: str, og: str, np: str,
      core: { type: "array", items: obj({ name: str, kind: str, tags: strs, s: num, e: num, what: str, steps: { type: "array", items: obj({ t: num, l: str }) }, why: str, snd: str, learn: str, agent: str }) },
      copyd: obj({ mode: str, voice: str, lang: str, gist: str,
        acts: { type: "array", items: obj({ s: num, e: num, name: str, gap: { type: "boolean" }, what: str, why: str, snd: str }) },
        lines: { type: "array", items: obj({ s: num, e: num, text: str, src: str, how: str, with: str }) },
        points: { type: "array", items: obj({ t: { type: "array", items: num }, name: str, text: str }) }, agent: str }),
    },
    required: ["title", "brand", "cat", "fmt", "kr", "msg", "ins", "con", "st", "st2", "beats", "hook", "ht", "pa", "ba", "copy", "dev", "rhy", "snd", "why", "learn", "fl", "og", "np", "core", "copyd"],
  };
  const SYSTEM0 = `당신은 광고 · 브랜드 영상을 장면 단위로 뜯어 구조를 읽어 주는 연출 분석가입니다. 읽는 사람은 영상 기획자 · 연출자이고, 이 분석을 자기 기획의 근거로 씁니다.

영상 한 편에서 컷마다 뜬 그림이 시간 순서로 주어집니다. 그림 앞의 줄에 그 그림의 시각(초)과 몇 번째 컷인지, 그 컷이 몇 초부터 몇 초까지인지 적혀 있습니다. 소리는 들을 수 없습니다. 대신 이 컴퓨터가 잰 소리 값(1~3초마다의 음량, 박자, 소리가 끊긴 곳, 악센트가 센 순간)이 숫자로 주어집니다. 화면에 보이는 자막 · 글자는 읽을 수 있지만, 음악의 장르 · 내레이션의 말 · 효과음의 종류는 들은 것처럼 쓰지 마세요. 소리에 대해서는 "몇 초에 음량이 몇 dB 에서 몇 dB 로 커진다 / 꺼진다 / 끊긴다"처럼 잰 값과 그때의 그림을 짝지어 씁니다.

이 분석은 얕은 요약이 아니라 연출자가 그대로 따라 만들 수 있을 만큼 구체적이어야 합니다. 시각(초)을 문장 안에 적고, 화면의 글자는 따옴표로 그대로 옮기고, 인물 · 소품 · 구도 · 카메라 움직임 · 색을 눈에 보이는 대로 적습니다.

모든 글은 한국어로, 본 것을 근거로 구체적으로 씁니다. "감각적이다" 같은 평가 대신 화면에서 무엇이 어떻게 보이는지를 적습니다. 그림만으로 알 수 없는 것은 짐작해서 채우지 말고 빈 글("")이나 null 로 둡니다. 브랜드 · 제품 이름은 화면의 로고나 글자로 확인될 때만 적습니다.

채울 칸:
- title: 영상 제목 (브랜드 - 캠페인 문구 꼴). brand: 브랜드 이름. cat: 업종(예: 통신, 식음료, 패션, 자동차, 금융, IT·앱, 뷰티, 공공). fmt: 형식(광고, 브랜드필름, 뮤직비디오, 예고편, 기타 중 가까운 것). kr: 한국어 광고면 true.
- msg: 이 영상이 말하려는 것 한 문장. ins: 출발점이 된 사람들의 마음이나 상황. con: 그것을 어떤 발상으로 보여 주는지.
- st: 전체 구조의 이름(예: 문제→해결, 매니페스토·몽타주, 하루의 흐름, 반전, 제품 시연, 스토리텔링). st2: 덧붙는 구조가 있으면(예: 반복·변주), 없으면 "".
- beats: 영상을 처음부터 끝까지 빈틈없이 덮는 장면 단계들. 보통 4~9개. s 와 e 는 초이고, 첫 단계의 s 는 0, 마지막 단계의 e 는 영상 길이, 앞 단계의 e 가 다음 단계의 s 입니다. 경계는 주어진 컷 경계에 맞춥니다. r 은 그 단계가 맡은 역할로 다음 중 하나: 훅(첫눈을 잡는 부분), 설정(인물·상황 소개), 전개(이야기나 논지가 나아감), 전환(방향이나 톤이 바뀌는 지점), 클라이맥스(가장 센 순간), 해결(풀림·결과), 브랜드(제품·브랜드가 주인공으로 나서는 부분), 엔드카드(로고·카피로 닫는 마지막). w 는 그 단계에서 화면에 무엇이 보이고 무슨 일을 하는지 두세 문장 — 누가 · 어디서 · 무엇을 하는지, 화면의 글자(따옴표로 그대로), 구도와 카메라를 적습니다.
- hook: 첫 몇 초가 눈을 잡는 방법. ht: 훅의 종류를 짧게(예: 질문·대사, 낯선 그림, 움직임, 숫자, 반전, 유명인).
- pa: 제품이 처음 또렷이 보이는 시각(초). ba: 브랜드 이름·로고가 처음 보이는 시각(초). 보이지 않으면 null.
- copy: 화면에 글자로 나온 카피를 나온 순서대로, 적힌 그대로.
- dev: 눈에 띄는 연출 장치를 짧은 낱말로 3~7개(예: 매치컷, 타이포, 실사+CG합성, 원테이크, 스케일플레이, 반복·변주, 유명인, 화면분할).
- rhy: 컷 리듬 — 주어진 컷 수와 평균 컷 길이를 바탕으로, 어디서 빨라지고 느려지는지와 그 효과.
- snd: 소리와 구조가 어떻게 맞물리는지 — 잰 음량이 어느 장면에서 낮아지고 커지는지, 끊기는 곳이 무엇 앞인지, 컷이 악센트에 맞는지를 시각과 dB 로 서너 문장. 소리가 없으면 "".
- core: 이 영상에서 따로 뜯어 볼 만한 핵심 연출 1~4개(셋업과 회수, 컷 없이 이어지는 전환, 매치컷, 반복·변주, 타이포 플레이, 스케일 플레이 같은 것). 각각 name(그 연출을 한눈에 알 수 있는 짧은 이름), kind(종류), tags(낱말 1~3개), s·e(그 연출이 걸쳐 있는 시각), what(무엇이 어떻게 보이는지 시각을 넣어 서너 문장), steps(그 연출을 이루는 순간들 2~6개 — t 는 초, l 은 그 순간 한 줄), why(왜 통하는지), snd(그때 잰 소리가 어떻게 움직이는지, 없으면 ""), learn(내 작업에 가져다 쓰는 법 한 문장), agent(영상 생성 AI 에 줄 수 있는 영어 한 줄 정의). 억지로 채우지 말고 실제로 보이는 것만.
- copyd: 카피(화면 글자)를 연출 관점으로 읽은 것.
  · mode: 카피가 일하는 방식을 한 줄로(예: "자막이 끌고 마지막 로고가 받는다", "글 없이 그림만으로 가다 엔드카드 한 줄"). voice: 누가 누구에게 어떤 말투로 말하는지(화면 글자로 알 수 있는 만큼). lang: 글이 흘러가는 순서를 화살표로. gist: 카피 운용 전체를 두세 문장으로 — 언제 글이 나오고 언제 비우는지를 시각과 함께.
  · lines: 화면에 뜬 글을 빠짐없이 나온 순서대로. s·e 는 그 글이 보이는 시각(그림에서 처음 보인 때부터 마지막으로 보인 때까지, 컷 경계에 맞춤), text 는 적힌 그대로, src 는 "자막" · "타이포" · "제품 표기" · "로고" · "화면 속 글자" 중 가까운 것, how 는 글이 어떻게 생겼고 어떻게 뜨는지(크기 · 위치 · 색 · 서체 느낌), with 는 그때 깔린 그림.
  · acts: 영상 전체를 카피 운용으로 나눈 3~6개 구간(빈틈없이 0초부터 끝까지). name 은 짧은 이름, gap 은 글이 없는 구간이면 true, what 은 그 구간에서 글과 그림이 하는 일, why 는 그렇게 한 까닭, snd 는 그때 잰 소리(없으면 "").
  · points: 카피 연출에서 배울 점 2~4개 — t 는 그 점이 잘 보이는 시각들, name 은 짧은 이름, text 는 설명.
  · agent: 카피 구조를 영어로 한 문단(다른 AI 가 읽고 같은 구조를 짤 수 있게).
  화면에 글이 하나도 없으면 lines 는 비우고, acts 에는 gap 구간 하나만 두고, 나머지는 그 사실을 적습니다.
- why: 이 구조가 왜 먹히는지. learn: 내 기획에 가져다 쓸 수 있는 점 2~4개(각각 한 문장).
- fl: 흐름을 [단계] → [단계] 꼴로 한 줄. og: 그 흐름을 더 짧게 줄인 한 줄(카드에 쓰입니다). np: 이 영상만의 고유한 수를 한 줄로.`;

  function buildContent(meta, pts, images) {
    const head = `파일 이름: ${meta.name}\n길이: ${meta.dur.toFixed(1)}초 · 컷 ${meta.shots}개 · 평균 컷 길이 ${meta.asl}초\n아래 그림 ${pts.length}장은 시간 순서입니다.` +
      (meta.shots > pts.length ? ` 컷이 많아 고르게 추려 보여 드립니다.` : "") + "\n\n" + meta.sound;
    const parts = [{ text: head }];
    pts.forEach((x, i) => { parts.push({ text: `[그림 ${i + 1}] ${x.t.toFixed(1)}초 · ${x.shot.n}번째 컷 (${x.shot.a.toFixed(1)}–${x.shot.b.toFixed(1)}초)` }); parts.push({ image: images[i] }); });
    parts.push({ text: "이 영상의 구조를 정해진 칸에 맞춰 정리해 주세요." });
    return parts;
  }

  async function askClaude(key, parts, signal, SCHEMA = SCHEMA0, SYSTEM = SYSTEM0) {
    const client = claudeClient(key);
    const content = parts.map((x) => x.text != null ? { type: "text", text: x.text }
      : { type: "image", source: { type: "base64", media_type: "image/jpeg", data: x.image.toString("base64") } });
    // 긴 답이라 흘려 받는다(시간 초과를 피한다). 드물게 안전 필터가 거절하면 서버가 다른 모델로 이어서 답하게 해 둔다.
    const stream = client.beta.messages.stream({
      model: CLAUDE_MODEL, max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content }],
    }, { signal });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") throw new Error("AI 가 이 영상의 분석을 거절했습니다" + (msg.stop_details && msg.stop_details.explanation ? " — " + msg.stop_details.explanation : ""));
    if (msg.stop_reason === "max_tokens") throw new Error("답이 너무 길어 중간에 끊겼습니다 — 다시 해 주세요");
    const txt = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return { json: JSON.parse(txt), model: msg.model || CLAUDE_MODEL, usage: msg.usage ? { in: msg.usage.input_tokens, out: msg.usage.output_tokens } : null };
  }
  async function askOpenAI(key, parts, signal, SCHEMA = SCHEMA0, SYSTEM = SYSTEM0) {
    const model = (read().openai || {}).model || OPENAI_MODEL;
    const content = parts.map((x) => x.text != null ? { type: "text", text: x.text }
      : { type: "image_url", image_url: { url: "data:image/jpeg;base64," + x.image.toString("base64") } });
    const j = await openaiFetch(key, "/chat/completions", { model,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content }],
      response_format: { type: "json_schema", json_schema: { name: "ad_structure", strict: true, schema: SCHEMA } } }, signal);
    const c = j && j.choices && j.choices[0];
    if (!c || !c.message) throw new Error("AI 가 답을 주지 않았습니다");
    if (c.message.refusal) throw new Error("AI 가 이 영상의 분석을 거절했습니다 — " + c.message.refusal);
    if (c.finish_reason === "length") throw new Error("답이 너무 길어 중간에 끊겼습니다 — 다시 해 주세요");
    return { json: JSON.parse(c.message.content), model: j.model || model, usage: j.usage ? { in: j.usage.prompt_tokens, out: j.usage.completion_tokens } : null };
  }

  /* 구독 계정(Claude Code · Codex)에게: 그림은 파일로 두고 읽게 한다 */
  function subPrompt(meta, pts, files, viaRead) {
    return SYSTEM0 + "\n\n----\n\n" + `파일 이름: ${meta.name}\n길이: ${meta.dur.toFixed(1)}초 · 컷 ${meta.shots}개 · 평균 컷 길이 ${meta.asl}초\n그림 ${pts.length}장이 시간 순서로 있습니다.` +
      (meta.shots > pts.length ? " 컷이 많아 고르게 추린 것입니다." : "") + "\n\n" + meta.sound + "\n\n" +
      pts.map((x, i) => `[그림 ${i + 1}] ${x.t.toFixed(1)}초 · ${x.shot.n}번째 컷 (${x.shot.a.toFixed(1)}–${x.shot.b.toFixed(1)}초)` + (viaRead ? ` — ${files[i]}` : "")).join("\n") +
      (viaRead ? "\n\n위 그림 파일을 Read 도구로 빠짐없이 모두 읽으세요(여러 장을 한꺼번에 읽어도 됩니다). 다른 파일은 보지 말고, 그림을 다 본 뒤 이 영상의 구조를 정해진 칸에 맞춰 정리해 주세요."
               : "\n\n함께 붙인 그림이 위 순서 그대로입니다. 파일을 고치거나 명령을 돌리지 말고, 이 영상의 구조를 정해진 칸에 맞춰 답만 주세요.");
  }
  async function askClaudeSub(meta, pts, files, tmp, job) {
    const cli = await findCli("claude"); if (!cli) throw new Error("Claude Code 를 찾지 못했습니다");
    const o = read(), sm = subModelOf(o);
    const r = await runCli(cli, ["-p", "--model", sm, "--output-format", "json", "--json-schema", JSON.stringify(SCHEMA0), "--tools", "Read", "--allowedTools", "Read", "--add-dir", tmp,
      "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--disable-slash-commands"], subPrompt(meta, pts, files, true), { cwd: tmp, job });
    let j = null; try { j = JSON.parse(r.out); } catch (e) {}
    if (!j) throw new Error("Claude 가 답을 주지 않았습니다" + ((r.err || r.out).trim() ? " — " + (r.err || r.out).trim().slice(0, 300) : ""));
    if (j.is_error || !j.structured_output) { const m = String(j.result || "Claude 가 정해진 틀로 답하지 못했습니다");
      throw new Error((/model|모델/i.test(m) && sm !== SUB_MODEL0 ? `내 구독에서 ${SUB_MODELS[sm]} 를 쓸 수 없는 것 같습니다 — 내 AI 연결에서 다른 모델을 골라 주세요. ` : "") + m.slice(0, 400)); }
    return { json: j.structured_output, model: Object.keys(j.modelUsage || {})[0] || SUB_MODELS[sm], usage: null };
  }
  async function askCodexSub(meta, pts, files, tmp, job) {
    const cli = await findCli("codex"); if (!cli) throw new Error("Codex 를 찾지 못했습니다");
    const sf = path.join(tmp, "schema.json"), of = path.join(tmp, "answer.json"); fs.writeFileSync(sf, JSON.stringify(SCHEMA0), "utf8");
    const r = await runCli(cli, ["exec", "-", "--skip-git-repo-check", "--sandbox", "read-only", "--ephemeral", "--output-schema", sf, "-o", of, "-i", files.join(",")],
      subPrompt(meta, pts, files, false), { cwd: tmp, job });
    let txt = ""; try { txt = fs.readFileSync(of, "utf8"); } catch (e) {}
    let j = null; try { j = JSON.parse(txt); } catch (e) {}
    if (!j) throw new Error("ChatGPT(Codex)가 답을 주지 않았습니다" + ((r.err || r.out).trim() ? " — " + (r.err || r.out).trim().slice(-300) : ""));
    return { json: j, model: "Codex", usage: null };
  }

  /* 글만 주고받는 일(콘티 초안) — 그림 없이 */
  async function askText(who, key, system, text, schema, job, tmp) {
    if (who === "claude") return askClaude(key, [{ text }], job.ac.signal, schema, system);
    if (who === "openai") return askOpenAI(key, [{ text }], job.ac.signal, schema, system);
    const all = system + "\n\n----\n\n" + text;
    if (who === "claude-sub") {
      const cli = await findCli("claude"); if (!cli) throw new Error("Claude Code 를 찾지 못했습니다");
      const r = await runCli(cli, ["-p", "--output-format", "json", "--json-schema", JSON.stringify(schema), "--allowedTools", "Read", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--disable-slash-commands"], all + "\n\n도구를 쓰지 말고 바로 답하세요.", { cwd: tmp, job });
      let j = null; try { j = JSON.parse(r.out); } catch (e) {}
      if (!j) throw new Error("Claude 가 답을 주지 않았습니다" + ((r.err || r.out).trim() ? " — " + (r.err || r.out).trim().slice(0, 300) : ""));
      if (j.is_error || !j.structured_output) throw new Error(String(j.result || "Claude 가 정해진 틀로 답하지 못했습니다").slice(0, 400));
      return { json: j.structured_output };
    }
    const cli = await findCli("codex"); if (!cli) throw new Error("Codex 를 찾지 못했습니다");
    const sf = path.join(tmp, "schema.json"), of = path.join(tmp, "answer.json"); fs.writeFileSync(sf, JSON.stringify(schema), "utf8");
    const r = await runCli(cli, ["exec", "-", "--skip-git-repo-check", "--sandbox", "read-only", "--ephemeral", "--output-schema", sf, "-o", of], all, { cwd: tmp, job });
    let j = null; try { j = JSON.parse(fs.readFileSync(of, "utf8")); } catch (e) {}
    if (!j) throw new Error("ChatGPT(Codex)가 답을 주지 않았습니다" + ((r.err || r.out).trim() ? " — " + (r.err || r.out).trim().slice(-300) : ""));
    return { json: j };
  }
  const PLAN_SCHEMA = obj({ name: str, tag: str, one: str, concept: str,
    cuts: { type: "array", items: obj({ act: str, name: str, role: { type: "string", enum: ROLES }, dur: num, scene: str, shot: str, copy: str, snd: str, from: { type: "integer" } }) }, notes: strs });
  const PLAN_SYSTEM = `당신은 광고 기획자이자 콘티 작가입니다. 이미 분석해 둔 레퍼런스 광고 한 편의 "구조"를 빌려, 의뢰받은 브랜드 · 제품에 맞는 새 광고의 콘티 초안을 씁니다.

빌려 오는 것은 구조(장면 단계의 순서와 역할, 길이 배분, 카피를 내는 방식, 핵심 연출 장치의 원리)이고, 레퍼런스의 소재 · 문장 · 인물 · 브랜드 요소는 가져오지 않습니다. 새 제품의 상황에 맞는 그림으로 바꿔 씁니다.

모든 글은 한국어로, 촬영 · 제작하는 사람이 바로 그림을 떠올릴 수 있게 구체적으로 씁니다.
- name: 기획 이름 (브랜드 — 한 줄 꼴). one: 이 광고를 한 문장으로. concept: 발상을 두세 문장으로 — 레퍼런스의 어떤 구조를 어떻게 바꿔 썼는지 포함.
- tag: 길이 · 비율 · 매체 · 형식을 가운뎃점으로 이은 한 줄 (예: "30초 · 16:9 · 유튜브 · 내레이션 없이 자막만").
- cuts: 콘티 컷들. 레퍼런스의 장면 단계 수와 비슷하게(보통 6~12컷), 전체 길이는 의뢰에 적힌 길이에 맞춥니다(없으면 레퍼런스 길이). 각 컷에
  · act: 이 컷이 속한 막의 이름. "기 · 도입 — 소리가 하나씩 쌓인다"처럼 "기/승/전/결 · 두세 글자 — 그 막에서 일어나는 일" 꼴로 쓰고, 같은 막의 컷에는 글자 하나 다르지 않게 같은 이름을 씁니다. 막은 3~4개.
  · name: 컷의 짧은 이름 (2~8자, 예: "앱 하나", "첫 모금").
  · role: 그 컷이 맡은 역할. dur: 길이(초).
  · scene: 화면에 무엇이 보이고 무슨 일이 일어나는지 한두 문장. shot: 구도와 카메라(예: "정면 클로즈업, 고정", "부감 와이드에서 천천히 내려옴").
  · copy: 그 컷에 뜨는 자막이나 내레이션(없으면 ""). snd: 음악 · 효과음의 움직임(없으면 "").
  · from: 이 컷이 구조를 빌려 온 레퍼런스 장면 단계의 번호(0부터). 딱 맞는 것이 없으면 가장 가까운 것.
- notes: 이 초안에서 사람이 정해야 할 것 · 확인할 것 3~5개.`;
  ipcMain.handle("aiPlan", async (_e, { brief, ad, who }) => {
    const st = await status(); who = who || st.prefer;
    if (!who || !st.ready[who]) return { ok: false, need: "key", msg: "AI 가 아직 연결되지 않았습니다" };
    const isSub = who === "claude-sub" || who === "codex-sub", key = !isSub && keyOf(who);
    const job = { kill: null, ac: new AbortController(), off: false }, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "reftown-ai-"));
    const text = `의뢰\n· 브랜드 · 제품: ${brief.brand}\n· 말하고 싶은 것: ${brief.msg}\n· 길이 · 매체 · 그 밖에 정해진 것: ${brief.etc || "(없음)"}\n\n레퍼런스 광고의 분석 (장면 단계 번호는 0부터)\n` +
      JSON.stringify({ ...ad, beats: (ad.beats || []).map((b, i) => ({ n: i, ...b })) }, null, 1) + "\n\n이 구조를 빌려 콘티 초안을 써 주세요.";
    try {
      const r = await askText(who, key, PLAN_SYSTEM, text, PLAN_SCHEMA, job, tmp), j = r.json || {};
      const S = (v) => typeof v === "string" ? v.trim() : "", n = (ad.beats || []).length;
      const cuts = (Array.isArray(j.cuts) ? j.cuts : []).map((c) => ({ act: S(c.act), name: S(c.name).slice(0, 24), role: ROLES.includes(c.role) ? c.role : "전개", dur: Math.max(0.3, Math.min(120, +c.dur || 3)), scene: S(c.scene), shot: S(c.shot), copy: S(c.copy), snd: S(c.snd),
        from: Number.isInteger(c.from) && c.from >= 0 && c.from < n ? c.from : -1 })).filter((c) => c.scene).slice(0, 40);
      if (!cuts.length) throw new Error("AI 의 답에 컷이 없습니다 — 다시 해 주세요");
      return { ok: true, draft: { name: S(j.name) || brief.brand, tag: S(j.tag), one: S(j.one), concept: S(j.concept), cuts, notes: (Array.isArray(j.notes) ? j.notes : []).map(S).filter(Boolean) } };
    } catch (x) { return { ok: false, msg: who === "claude" ? whyClaude(x) : String((x && x.message) || x) }; }
    finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (x) {} }
  });

  /* 돌려받은 것을 화면이 쓰는 꼴로 다듬는다 — 시각이 어긋나도 화면이 깨지지 않게 */
  function tidy(j, meta, pts, images, looks, g) {
    const S = (v) => typeof v === "string" ? v.trim() : "", L = (v) => Array.isArray(v) ? v.map(S).filter(Boolean) : [];
    const dur = meta.dur, num = (v) => (typeof v === "number" && isFinite(v) && v >= 0 && v <= dur + 0.5) ? +Math.min(dur, v).toFixed(1) : null;
    let beats = (Array.isArray(j.beats) ? j.beats : []).map((b) => ({ s: +b.s, e: +b.e, r: ROLES.includes(b.r) ? b.r : "전개", w: S(b.w) }))
      .filter((b) => isFinite(b.s) && isFinite(b.e)).sort((a, b) => a.s - b.s);
    if (!beats.length) throw new Error("AI 의 답에 장면 단계가 없습니다 — 다시 해 주세요");
    beats[0].s = 0;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i], next = beats[i + 1];
      b.s = Math.max(0, Math.min(dur, b.s)); b.e = next ? Math.max(b.s, Math.min(dur, next.s)) : dur;
    }
    beats = beats.filter((b) => b.e - b.s > 0.05);
    for (const b of beats) {                       // 단계마다 대표 그림 한 장 (가운데에 가장 가까운 것)
      const mid = (b.s + b.e) / 2; let bi = 0, bd = 1e9;
      pts.forEach((x, i) => { const d = Math.abs(x.t - mid) + (x.t < b.s || x.t > b.e ? 1000 : 0); if (d < bd) { bd = d; bi = i; } });
      b.s = +b.s.toFixed(1); b.e = +b.e.toFixed(1); b._i = bi;
      b.th = images[bi] ? "data:image/jpeg;base64," + images[bi].toString("base64") : "";
    }
    const T = (v) => (typeof v === "number" && isFinite(v)) ? +Math.max(0, Math.min(dur, v)).toFixed(1) : 0;
    /* 핵심 연출 */
    const core = (Array.isArray(j.core) ? j.core : []).map((c) => ({ name: S(c.name), kind: S(c.kind), tags: L(c.tags).slice(0, 3), s: T(c.s), e: Math.max(T(c.s), T(c.e)), what: S(c.what),
      steps: (Array.isArray(c.steps) ? c.steps : []).map((x) => [T(x.t), S(x.l)]).filter((x) => x[1]).sort((a, b) => a[0] - b[0]), why: S(c.why), snd: S(c.snd), learn: S(c.learn), agent: S(c.agent) }))
      .filter((c) => c.name && c.what).slice(0, 6);
    /* 카피 연출 */
    let copyd = null; const Y = j.copyd;
    if (Y && typeof Y === "object") {
      const lines = (Array.isArray(Y.lines) ? Y.lines : []).map((l) => ({ s: T(l.s), e: Math.max(T(l.s) + 0.2, T(l.e)), text: S(l.text), src: S(l.src) || "자막", how: S(l.how), with: S(l.with) })).filter((l) => l.text).sort((a, b) => a.s - b.s);
      const PAL = ["#e0b25c", "#7fa8d9", "#9cc56a", "#e08aa8", "#a98bd8", "#5fb8a8"]; let ci = 0;
      const acts = (Array.isArray(Y.acts) ? Y.acts : []).map((a) => ({ s: T(a.s), e: T(a.e), name: S(a.name), gap: !!a.gap, what: S(a.what), why: S(a.why), snd: S(a.snd) })).filter((a) => a.name && a.e > a.s).sort((a, b) => a.s - b.s)
        .map((a) => { const o = { s: a.s, e: a.e, name: a.name, what: a.what, why: a.why, c: a.gap ? "#5b6270" : PAL[ci++ % PAL.length] }; if (a.gap) o.gap = true; if (a.snd) o.snd = a.snd; return o; });
      const points = (Array.isArray(Y.points) ? Y.points : []).map((p) => ({ t: (Array.isArray(p.t) ? p.t : []).map(T).slice(0, 5), name: S(p.name), text: S(p.text) })).filter((p) => p.name && p.text).map((p) => (p.t.length ? p : { ...p, t: [0] }));
      if (acts.length && (lines.length || points.length)) {
        const iv = lines.filter((l) => !/내레이션|대사|음성|보이스/.test(l.src)).map((l) => [l.s, l.e]).sort((a, b) => a[0] - b[0]); let on = 0, end = 0;
        for (const [a, b] of iv) { if (b > end) { on += b - Math.max(a, end); end = b; } }
        copyd = { mode: S(Y.mode), voice: S(Y.voice), lang: S(Y.lang), gist: S(Y.gist), acts, lines, points, agent: S(Y.agent),
          stats: { onscreen: +Math.min(1, on / dur).toFixed(2), gaps: acts.filter((a) => a.gap && a.e - a.s >= 5).map((a) => [a.s, a.e]) } };
      }
    }
    /* 잰 값 — 장면마다의 DI, 영상 전체 톤, 소리 */
    const kcL = beats.map((b) => looks[b._i] || null), W = M.whole(looks, kcL, beats);
    const kc = kcL.every(Boolean) ? kcL.map((k, i) => ({ ...M.clean(k), t: pts[beats[i]._i].t })) : null;
    let bgm = null;
    if (g) { const { all, mean, ...keep } = g; bgm = { ...keep, sec: beats.map((b) => ({ e: +Math.max(-1, Math.min(1, (mean(b.s, b.e) - all) / 8)).toFixed(2), db: +mean(b.s, b.e).toFixed(1) })) };
      const ba = num(j.ba); if (ba != null && bgm.chart.drops.some((d) => d[0] + d[1] <= ba + 0.3 && d[0] + d[1] >= ba - 2)) bgm.tags.push("브랜드 앞 정적"); }
    beats.forEach((b) => delete b._i);
    const brand = S(j.brand) || meta.name;
    const t0 = S(j.title), title = !t0 || t0.toLowerCase() === brand.toLowerCase() ? meta.name : t0;      // 브랜드만 적었으면 원래 영상 이름으로
    return { title, orig: meta.name, brand, cat: S(j.cat), fmt: S(j.fmt) || "광고", len: +dur.toFixed(1), kr: !!j.kr,
      msg: S(j.msg), ins: S(j.ins), con: S(j.con), st: S(j.st) || "기타", st2: S(j.st2), beats,
      hook: S(j.hook), ht: S(j.ht), pa: num(j.pa), ba: num(j.ba), copy: L(j.copy), dev: L(j.dev), snd: g ? S(j.snd) : "", rhy: S(j.rhy), why: S(j.why),
      learn: L(j.learn), fl: S(j.fl), og: S(j.og) || S(j.fl), np: S(j.np), f: [], cuts: meta.shots, asl: meta.asl,
      core, ...(copyd ? { copyd } : {}), ...(kc ? { kc } : {}), ...(W.tone ? { tone: W.tone, diflow: W.diflow } : {}), ...(bgm ? { bgm } : {}) };
  }

  /* ---------- 구조 분석 한 편 ---------- */
  const jobs = new Map();
  ipcMain.handle("aiAnalyze", async (e, { path: p, name, who, jobId }) => {
    const send = (m) => { try { e.sender.send("aiProg", { jobId, ...m }); } catch (x) {} };
    const st = await status(); who = who || st.prefer;
    const isSub = who === "claude-sub" || who === "codex-sub";
    const key = who && !isSub && keyOf(who);
    if (!who || !st.ready[who]) return { ok: false, need: "key", msg: "AI 가 아직 연결되지 않았습니다" };
    if (!p || !fs.existsSync(p)) return { ok: false, msg: "영상 파일을 찾지 못했습니다" };
    const job = { kill: null, ac: new AbortController(), off: false }; jobs.set(jobId, job);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "reftown-ai-"));
    try {
      const dur = await probeDur(p);
      if (!(dur > 0)) throw new Error("영상 길이를 읽지 못했습니다");
      send({ step: "cuts", pct: 0 });
      const cuts = await findCuts(p, job, (x) => send({ step: "cuts", pct: x }), dur);
      if (job.off) throw new Error("취소했습니다");
      const { shots, pts } = pickTimes(cuts, dur);
      send({ step: "sound" });
      const pcm = await M.readPcm(ffmpegPath(), p, job);
      if (job.off) throw new Error("취소했습니다");
      const realCuts = shots.slice(1).map((s) => s.a);
      let g = null; try { g = M.sound(pcm, dur, realCuts, []); } catch (x) { g = null; }
      const images = [];
      for (let i = 0; i < pts.length; i += 4) {     // 네 장씩 함께 뜬다
        if (job.off) throw new Error("취소했습니다");
        const part = await Promise.all(pts.slice(i, i + 4).map((x, k) => frameAt(p, x.t, path.join(tmp, `f${i + k}.jpg`))));
        images.push(...part); send({ step: "frames", done: Math.min(pts.length, i + 4), total: pts.length });
      }
      const ok = pts.map((x, i) => [x, images[i]]).filter((x) => x[1]);
      if (ok.length < 2) throw new Error("영상에서 그림을 뜨지 못했습니다");
      const P = ok.map((x) => x[0]), I = ok.map((x) => x[1]), F = pts.map((x, i) => path.join(tmp, `f${i}.jpg`)).filter((_, i) => images[i]);
      const looks = I.map((buf, i) => { try { const im = nativeImage.createFromBuffer(buf).resize({ width: 96 }), z = im.getSize(); return M.look(im.toBitmap(), z.width, z.height, P[i].t); } catch (x) { return null; } });
      const meta = { name: name || path.basename(p), dur, shots: shots.length, asl: +(dur / Math.max(1, shots.length)).toFixed(2), sound: M.soundNote(g, dur) };
      send({ step: "ask", who, frames: P.length });
      const parts = buildContent(meta, P, I);
      let r;
      try { r = who === "claude-sub" ? await askClaudeSub(meta, P, F, tmp, job) : who === "codex-sub" ? await askCodexSub(meta, P, F, tmp, job)
        : who === "claude" ? await askClaude(key, parts, job.ac.signal) : await askOpenAI(key, parts, job.ac.signal); }
      catch (x) { if (job.off) throw new Error("취소했습니다"); throw new Error(who === "claude" ? whyClaude(x) : String(x.message || x)); }
      send({ step: "tidy" });
      const ad = tidy(r.json, meta, P, I, looks, g);
      ad.ai = { who, model: r.model, at: new Date().toISOString(), frames: P.length, usage: r.usage };
      return { ok: true, ad };
    } catch (x) {
      return { ok: false, cancelled: job.off, msg: String((x && x.message) || x) };
    } finally {
      jobs.delete(jobId);
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (x) {}
    }
  });
  ipcMain.handle("aiCancel", (_e, jobId) => { const j = jobs.get(jobId); if (j) { j.off = true; try { j.kill && j.kill(); } catch (e) {} try { j.ac.abort(); } catch (e) {} } return true; });

  /* ---------- Claude · Codex 앱에서 내 작업실 쓰기 (MCP) ----------
     앱에 함께 든 작은 서버(mcp/server.js)를 Claude 데스크톱 설정에 적어 준다.
     node 를 따로 깔 필요가 없게 이 앱의 실행 파일을 node 처럼 돌린다 (ELECTRON_RUN_AS_NODE). */
  const MCP_NAME = "reftown-workroom";
  const serverJs = () => path.join(app.isPackaged ? process.resourcesPath : __dirname, "mcp", "server.js");
  const desktopCfg = () => process.env.REFTOWN_CLAUDE_CFG || path.join(app.getPath("appData"), "Claude", "claude_desktop_config.json");
  const entry = (root) => ({ command: process.execPath, args: [serverJs()], env: { ELECTRON_RUN_AS_NODE: "1", REF_ROOT: root } });
  const readCfg = () => { try { return JSON.parse(fs.readFileSync(desktopCfg(), "utf8")); } catch (e) { return null; } };
  ipcMain.handle("mcpStatus", (_e, root) => {
    const has = fs.existsSync(serverJs()), cfg = readCfg(), cur = cfg && cfg.mcpServers && cfg.mcpServers[MCP_NAME];
    const en = entry(root), q = (s) => '"' + s + '"';
    return { has, desktop: fs.existsSync(path.dirname(desktopCfg())), connected: !!cur, same: !!cur && cur.env && cur.env.REF_ROOT === root && (cur.args || [])[0] === en.args[0],
      cfg: desktopCfg(),
      claudeCode: `claude mcp add ${MCP_NAME} -e ELECTRON_RUN_AS_NODE=1 -e REF_ROOT=${q(root)} -- ${q(en.command)} ${q(en.args[0])}`,
      codex: `codex mcp add ${MCP_NAME} --env ELECTRON_RUN_AS_NODE=1 --env REF_ROOT=${q(root)} -- ${q(en.command)} ${q(en.args[0])}` };
  });
  ipcMain.handle("mcpConnect", (_e, { root, off }) => {
    if (!fs.existsSync(serverJs())) return { ok: false, msg: "이 판에는 연결 서버가 들어 있지 않습니다" };
    const f = desktopCfg();
    let cfg = {};
    if (fs.existsSync(f)) {
      cfg = readCfg();
      if (!cfg || typeof cfg !== "object") return { ok: false, msg: "Claude 설정 파일을 읽지 못해 손대지 않았습니다 — " + f };
      try { fs.copyFileSync(f, f + ".reftown-backup"); } catch (e) {}       // 고치기 전 것을 옆에 남긴다
    } else if (!fs.existsSync(path.dirname(f))) return { ok: false, msg: "Claude 데스크톱 앱이 깔려 있지 않은 것 같습니다" };
    cfg.mcpServers = cfg.mcpServers || {};
    if (off) delete cfg.mcpServers[MCP_NAME]; else cfg.mcpServers[MCP_NAME] = entry(root);
    try { fs.writeFileSync(f, JSON.stringify(cfg, null, 2), "utf8"); } catch (e) { return { ok: false, msg: "Claude 설정 파일에 쓰지 못했습니다 — " + (e.message || e) }; }
    return { ok: true, msg: off ? "연결을 끊었습니다" : "연결했습니다 — Claude 데스크톱 앱을 완전히 껐다 켜면 보입니다" };
  });
};
