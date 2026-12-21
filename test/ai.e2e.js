/* 작업실의 AI 연결과 구조 분석 — 진짜 AI 서버 대신 이 시험 안의 가짜 서버를 부른다 (돈이 들지 않는다).
   · 안내 세 걸음, AI 연결 창(틀린 키 · 맞는 키), 영상 고르기 → 분석 → 광고 구조 탭에 열림
   · Claude 와 OpenAI 양쪽, 실패했을 때의 안내, Claude 데스크톱 연결(시험방 안의 설정 파일에만 쓴다)
   쓰는 법: npx electron test/ai.e2e.js */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), http = require("http"), { spawn } = require("child_process");
const OUT = path.join(__dirname, "_생성물"), SHOT = path.join(OUT, "ai");
const 시험방 = require("./_격리")(app, "ai");
const SAVE = path.join(시험방.저장, "결과");
const CFGDIR = path.join(시험방.저장, "가짜Claude"); fs.mkdirSync(CFGDIR, { recursive: true });
process.env.REFTOWN_CLAUDE_CFG = path.join(CFGDIR, "claude_desktop_config.json");
process.env.REFTOWN_CLAUDE_CLI = "none"; process.env.REFTOWN_CODEX_CLI = "none";      // 처음엔 아무 AI 도 없는 컴퓨터처럼
process.env.ANTHROPIC_API_KEY = "sk-ant-should-not-leak";                             // 구독으로 돌릴 때 이 키가 넘어가면 안 된다
const REAL = process.argv.includes("--real");                                         // 진짜 Claude Code(내 구독)로 한 편 — 사용량이 조금 든다
fs.writeFileSync(process.env.REFTOWN_CLAUDE_CFG, JSON.stringify({ mcpServers: { other: { command: "x" } }, keep: 1 }));

const ANSWER = { title: "테스트 브랜드 - 줄무늬", brand: "테스트 브랜드", cat: "IT·앱", fmt: "광고", kr: true,
  msg: "줄무늬가 색으로 바뀐다.", ins: "단조로움.", con: "색 전환.", st: "문제→해결", st2: "",
  beats: [{ s: 0.4, e: 5, r: "훅", w: "줄무늬가 보인다." }, { s: 5, e: 9, r: "전개", w: "색이 바뀐다." }, { s: 8, e: 14, r: "없는역할", w: "겹친 구간." }, { s: 14, e: 99, r: "엔드카드", w: "끝." }],
  hook: "강한 줄무늬.", ht: "낯선 그림", pa: null, ba: 999, copy: ["HELLO"], dev: ["타이포", "매치컷"], rhy: "고른 리듬.", why: "단순해서.", learn: ["색 대비를 쓴다."],
  fl: "[줄무늬] → [색] → [끝]", og: "줄무늬 → 색 → 끝", np: "줄무늬 포털" };
const seen = { claude: [], openai: [] }; let claudeMode = "ok";
const body = req => new Promise(r => { let b = ""; req.on("data", d => b += d); req.on("end", () => { try { r(JSON.parse(b)); } catch (e) { r(null); } }); });
const server = http.createServer(async (req, res) => {
  const j = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  const u = req.url.split("?")[0];
  if (u.startsWith("/v1/models/claude")) return (req.headers["x-api-key"] === "sk-ant-good" || req.headers.authorization === "Bearer sk-ant-good") ? j(200, { id: "claude-opus-5-5", type: "model", display_name: "Claude Opus 5.5" })
    : j(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } });
  if (u === "/v1/messages") {
    const b = await body(req); seen.claude.push({ b, beta: req.headers["anthropic-beta"], q: req.url });
    if (claudeMode === "credit") return j(400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } });
    res.writeHead(200, { "content-type": "text/event-stream" });
    const ev = (t, d) => res.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`);
    ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 0 } } });
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    const t = JSON.stringify(ANSWER); for (let i = 0; i < t.length; i += 200) ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: t.slice(i, i + 200) } });
    ev("content_block_stop", { index: 0 });
    ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 300 } });
    ev("message_stop", {}); return res.end();
  }
  if (u.startsWith("/oai/models/")) return req.headers.authorization === "Bearer sk-good" ? j(200, { id: "gpt-5", object: "model" }) : j(401, { error: { message: "Incorrect API key" } });
  if (u === "/oai/chat/completions") { const b = await body(req); seen.openai.push({ b });
    return j(200, { model: "gpt-5", choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ ...ANSWER, brand: "오픈 브랜드" }) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } }); }
  j(404, { error: { message: "no route " + u } });
});
server.listen(0, "127.0.0.1", () => { const port = server.address().port;
  process.env.REFTOWN_AI_CLAUDE_BASE = "http://127.0.0.1:" + port; process.env.REFTOWN_AI_OPENAI_BASE = "http://127.0.0.1:" + port + "/oai"; });

require(path.join(__dirname, "..", "main.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitWindow = () => new Promise(res => { const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0];
  if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200); });

app.whenReady().then(async () => {
  let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
  try {
    fs.mkdirSync(SHOT, { recursive: true });
    fs.rmSync(path.join(SAVE, "작업실"), { recursive: true, force: true });
    try { fs.rmSync(path.join(app.getPath("userData"), "ai.json"), { force: true }); } catch (e) {}
    const win = await waitWindow(); const js = c => win.webContents.executeJavaScript(c);
    const errs = []; win.webContents.on("console-message", (_e, lvl, msg) => { if (lvl >= 3 && !/Content-Security-Policy/.test(msg)) errs.push(msg); });
    const shot = async n => fs.writeFileSync(path.join(SHOT, n + ".png"), (await win.webContents.capturePage()).toPNG());
    win.setContentSize(1500, 900);
    await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.setItem("cg_guide","off"); localStorage.setItem("reflib_own","1"); localStorage.removeItem("reflib_path"); localStorage.setItem("rl_an_ok","1"); 1`);
    await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}}); return 1 })()`);
    win.webContents.reload(); await sleep(2500);
    await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(900);
    const Q = s => `document.querySelector(${JSON.stringify("#reflib " + s)})`;

    /* ① 처음 화면 */
    const tabs = await js(`[...document.querySelectorAll("#reflib .rl-tab")].map(b=>(b.querySelector(".no")?b.querySelector(".no").textContent+" ":"")+b.querySelector("span").textContent)`);
    ok(JSON.stringify(tabs) === JSON.stringify(["1 전체 REF", "2 광고 구조 분석", "3 트리트", "톤", "그래픽", "트랜지션 클립", "원테이크 클립"]), "탭: " + tabs.join(" · "));
    const g0 = await js(`[...document.querySelectorAll("#reflib .rl-guide .rl-gs")].map(x=>x.className.replace("rl-gs","").trim()+":"+x.querySelector("b").textContent)`);
    ok(g0.length === 3 && /^next:내 AI 연결/.test(g0[0]) && !/done|next/.test(g0[1] + g0[2]), "빈 작업실에 안내 세 걸음이 보이고 첫 걸음이 강조된다 — " + g0.join(" / "));
    ok(await js(`${Q('.rl-top [data-act="ai"]')}.textContent.trim()`) === "AI 연결", "머리 줄에 [AI 연결] 단추 (아직 연결 전)");
    await shot("1_처음");

    /* ② AI 연결 */
    await js(`${Q('.rl-guide [data-act="ai"]')}.click(); 1`); await sleep(500);
    ok(await js(`!!${Q(".rl-ai")} && document.querySelectorAll("#reflib .rl-aic").length===4`), "안내의 [AI 연결하기] → 연결 창 (구독 두 칸 + API 키 두 칸)");
    const s0 = await js(`[...document.querySelectorAll('#reflib .rl-aic[data-who$="-sub"]')].map(c=>c.querySelector("b").textContent+": "+c.querySelector(".stt").textContent+" / 걸음 "+c.querySelectorAll("ol.how li").length)`);
    ok(s0.length === 2 && s0.every(x => /아직 준비 안 됨/.test(x) && /걸음 3/.test(x)) && await js(`!${Q(".rl-ai details")}.open`), "구독 칸이 먼저 나오고, 준비가 안 됐으면 할 일을 순서대로 알려 준다 (API 키 칸은 접혀 있다) — " + s0.join(" | "));
    await shot("2_연결창");
    const save = async (who, key) => { await js(`(()=>{ const c=${Q(`.rl-aic[data-who="${who}"]`)}; c.dataset.old="1"; c.querySelector(".rl-key").value=${JSON.stringify(key)}; c.querySelector("[data-aisave]").click(); })()`);
      for (let i = 0; i < 60 && !(await js(`(()=>{ const c=${Q(`.rl-aic[data-who="${who}"]`)}; return !!c && !c.dataset.old && /ok|bad/.test(c.querySelector(".msg").className) })()`)); i++) await sleep(200);
      return js(`(()=>{ const c=${Q(`.rl-aic[data-who="${who}"]`)}; return {msg:c.querySelector(".msg").textContent, stt:c.querySelector(".stt").textContent, ok:c.classList.contains("ok")} })()`); };
    let r = await save("claude", "sk-ant-wrong");
    ok(!r.ok && /키가 맞지 않습니다/.test(r.msg), `틀린 키 → "${r.msg}"`);
    r = await save("claude", "sk-ant-good");
    ok(r.ok && /연결됐습니다/.test(r.msg) && /good$/.test(r.stt.trim()), `맞는 키 → "${r.msg}" · ${r.stt.trim()}`);
    const raw = fs.readFileSync(path.join(app.getPath("userData"), "ai.json"), "utf8");
    ok(!raw.includes("sk-ant-good"), "키는 파일에 그대로 적히지 않는다 (암호화)");
    ok(await js(`${Q('.rl-top [data-act="ai"]')}.textContent.trim()`) === "AI · Claude API", "머리 줄 단추가 [AI 연결됨 · Claude API] 로 바뀐다");
    await shot("3_연결됨");
    /* Claude 데스크톱 연결 — 시험방 안의 설정 파일 */
    await js(`${Q('.rl-ai [data-mcp="on"]')}.click(); 1`); await sleep(600);
    const cfg = JSON.parse(fs.readFileSync(process.env.REFTOWN_CLAUDE_CFG, "utf8")), me = cfg.mcpServers["reftown-workroom"];
    ok(me && me.env.REF_ROOT === path.join(SAVE, "작업실") && cfg.mcpServers.other && cfg.keep === 1 && fs.existsSync(process.env.REFTOWN_CLAUDE_CFG + ".reftown-backup"),
      "[연결] → Claude 설정에 내 작업실이 적히고, 원래 있던 것은 그대로 · 고치기 전 것은 옆에 남는다");
    await js(`${Q(".rl-ai [data-ovx]")}.click(); 1`); await sleep(200);

    /* ③ 영상 넣기 → 구조 분석 */
    const CLIP = path.join(OUT, "clip.mp4");
    if (!fs.existsSync(CLIP)) await require("./make-clip").make(CLIP, false);
    await js(`REFLIB.addVideos([{path:${JSON.stringify(CLIP)}}])`); await sleep(600);
    const g1 = await js(`[...document.querySelectorAll("#reflib .rl-guide .rl-gs")].map(x=>x.className.replace("rl-gs","").trim())`);
    ok(g1.join(",") === "done,done,next", "연결 · 넣기를 마치면 셋째 걸음(구조 분석)이 강조된다 — " + g1.join(","));
    await js(`${Q('.rl-guide [data-act="pickan"]')}.click(); 1`); await sleep(300);
    ok(await js(`document.querySelectorAll("#reflib .rl-pick .rl-pki").length`) === 1, "[분석할 영상 고르기] → 아직 분석 안 한 영상이 나온다");
    await shot("4_고르기");
    errs.length = 0;
    await js(`${Q(".rl-pick .rl-pki")}.click(); 1`); await sleep(250);
    ok(await js(`!!${Q(".rl-prog")} && document.querySelectorAll("#reflib .rl-steps li").length===5`), "고르면 진행 창이 뜬다 (다섯 단계)");
    for (let i = 0; i < 80 && await js(`!!${Q(".rl-prog")}`); i++) await sleep(250);
    await sleep(900);
    const a = await js(`(()=>{ const d=REFLIB.data, x=d.ad.ads[0]||{}; return {n:d.ad.ads.length, k:x.k, id:d.ref[0].id, brand:x.brand, len:x.len, cuts:x.cuts,
      beats:(x.beats||[]).map(b=>[b.s,b.e,b.r,(b.th||"").slice(0,15)]), pa:x.pa, ba:x.ba, who:x.ai&&x.ai.who, sum:d.ref[0].sum, kind:d.ref[0].kind,
      sec:document.querySelector("#reflib .rl-tab.on span").textContent, det:document.getElementById("reflib").classList.contains("det"), name:(document.querySelector("#reflib .rl-dname")||{}).textContent } })()`);
    ok(a.n === 1 && a.k === a.id && a.brand === "테스트 브랜드" && a.who === "claude", `분석이 저장된다 — ${a.brand} · ${a.len}초 · ${a.cuts}컷`);
    const B = a.beats; const cont = B.length >= 3 && B[0][0] === 0 && B.every((b, i) => b[1] > b[0] && (i === 0 || b[0] === B[i - 1][1])) && Math.abs(B[B.length - 1][1] - a.len) < 0.11;
    ok(cont && B.every(b => /^data:image\/jpeg/.test(b[3])) && B.some(b => b[2] === "전개") && !B.some(b => b[2] === "없는역할") && a.ba === null,
      "어긋난 답도 다듬어 쓴다 — 단계가 0초부터 끝까지 빈틈없이 이어지고, 없는 역할 · 길이 밖의 시각은 걸러진다: " + B.map(b => `${b[0]}–${b[1]} ${b[2]}`).join(" / "));
    ok(a.sec === "광고 구조 분석" && a.det && a.name === "테스트 브랜드" && !errs.length, "마치면 광고 구조 분석 탭에서 그 영상이 열린다" + (errs[0] ? " 오류: " + errs[0].slice(0, 160) : ""));
    ok(a.sum === ANSWER.og && a.kind === "광고", "모은 영상 카드에도 한 줄 요약과 구분이 붙는다");
    const rq = seen.claude[0] || {}, cb = rq.b || {}, imgs = ((cb.messages || [])[0] || { content: [] }).content.filter(c => c.type === "image");
    ok(cb.model === "claude-opus-5-5" && cb.stream === true && cb.fallbacks === "default" && /server-side-fallback-2026-07-01/.test(rq.beta || "") && cb.output_config && cb.output_config.format.type === "json_schema"
      && !cb.thinking && !("temperature" in cb) && imgs.length >= 2 && imgs.length <= 48 && imgs.every(i => i.source.type === "base64" && i.source.media_type === "image/jpeg"),
      `Claude 에 보낸 요청 — 모델 ${cb.model}, 그림 ${imgs.length}장, 정해진 틀(JSON), 흘려 받기`);
    await shot("5_분석됨");
    for (const k of ["sum", "scene", "sound", "copy"]) { errs.length = 0;
      await js(`${Q(`.rl-dtab[data-dtab="${k}"]`)}.click(); 1`); await sleep(500);
      const t = await js(`${Q(".rl-db")}.innerText.trim().length`);
      ok(!errs.length && t > 20, `분석 화면의 [${k}] 칸이 오류 없이 열린다` + (errs[0] ? " 오류: " + errs[0].slice(0, 200) : ""));
      if (k !== "sum") await shot("5_" + k);
    }
    await js(`${Q('.rl-dtab[data-dtab="sum"]')}.click(); 1`);
    const file = path.join(SAVE, "작업실", "작업실 데이터.json");
    ok(JSON.parse(fs.readFileSync(file, "utf8")).ad.ads.length === 1, "데이터 파일에 분석이 저장됐다");
    ok(await js(`!document.querySelector("#reflib .rl-guide")`), "세 걸음을 다 마치면 안내가 사라진다");
    await js(`REFLIB.go("ref",0); 1`); await sleep(400);
    ok(await js(`/구조 분석됨/.test(${Q(".rl-card")}.textContent)`), "모은 영상 카드에 [구조 분석됨] 표시");
    await js(`${Q(".rl-card")}.click(); 1`); await sleep(800);
    ok(await js(`${Q('.rl-dbar [data-act="toad"]')}.textContent`) === "구조 보기", "분석한 영상을 열면 [구조 보기] 단추");
    await js(`${Q('.rl-dbar [data-act="toad"]')}.click(); 1`); await sleep(700);
    ok(await js(`document.querySelector("#reflib .rl-tab.on span").textContent==="광고 구조 분석" && !!${Q('.rl-dbar [data-act="reanalyze"]')}`), "[구조 보기] → 구조 분석이 열리고 [다시 분석] 단추가 있다");

    /* ④ 실패했을 때 */
    claudeMode = "credit";
    await js(`${Q('.rl-dbar [data-act="reanalyze"]')}.click(); 1`);
    for (let i = 0; i < 80 && !(await js(`$("dlg").classList.contains("on")`)); i++) await sleep(250);
    const al = await js(`$("dlgTitle").textContent+" | "+$("dlgBody").innerText.trim().slice(0,90)`);
    ok(/마치지 못했습니다/.test(al) && /크레딧이 없습니다/.test(al), "크레딧이 없으면 까닭을 알려 준다 — " + al.replace(/\s+/g, " "));
    await shot("6_실패");
    await js(`$("dlg").querySelector("button").click(); 1`); await sleep(300); await js(`$("dlg").classList.remove("on"); 1`);
    ok(await js(`REFLIB.data.ad.ads.length===1 && REFLIB.data.ad.ads[0].brand==="테스트 브랜드"`), "실패해도 앞의 분석은 그대로 남는다");
    claudeMode = "ok";

    /* ⑤ OpenAI 로도 */
    await js(`REFLIB.openAI(); 1`); await sleep(500);
    r = await save("openai", "sk-good");
    ok(r.ok, `ChatGPT 키도 연결된다 — ${r.stt.trim()}`);
    ok(await js(`document.querySelectorAll("#reflib .rl-pref [data-aiprefer]").length`) === 2, "둘 다 연결하면 [분석에 쓸 AI] 를 고를 수 있다");
    await js(`${Q('.rl-pref [data-aiprefer="openai"]')}.click(); 1`); await sleep(500);
    await shot("7_둘다");
    await js(`${Q(".rl-ai [data-ovx]")}.click(); 1`); await sleep(200);
    ok(await js(`${Q('.rl-top [data-act="ai"]')}.textContent.trim()`) === "AI · ChatGPT API", "머리 줄 단추가 고른 AI 를 보여 준다");
    await js(`REFLIB.analyze(REFLIB.data.ref[0]); 1`);
    for (let i = 0; i < 80 && seen.openai.length === 0; i++) await sleep(250);
    for (let i = 0; i < 40 && await js(`!!${Q(".rl-prog")}`); i++) await sleep(250);
    await sleep(600);
    const ob = (seen.openai[0] || {}).b || {}, oi = ((ob.messages || [])[1] || { content: [] }).content.filter(c => c.type === "image_url");
    ok(ob.model === "gpt-5" && ob.response_format && ob.response_format.json_schema.strict === true && oi.length >= 2 && /^data:image\/jpeg;base64,/.test(oi[0].image_url.url),
      `OpenAI 에 보낸 요청 — 모델 ${ob.model}, 그림 ${oi.length}장, 정해진 틀(JSON)`);
    ok(await js(`REFLIB.data.ad.ads.length===1 && REFLIB.data.ad.ads[0].brand==="오픈 브랜드" && REFLIB.data.ad.ads[0].ai.who==="openai"`), "다시 분석하면 같은 영상의 분석을 덮어쓴다 (두 개로 늘지 않는다)");

    /* ⑤-2 구독 계정으로 — 이 컴퓨터의 Claude Code 를 대신 돌린다 (여기서는 가짜) */
    const LOG = path.join(CFGDIR, "cli.json"), ANS = path.join(CFGDIR, "ans.json");
    fs.writeFileSync(ANS, JSON.stringify({ ...ANSWER, brand: "구독 브랜드" }));
    process.env.REFTOWN_FAKE_LOG = LOG; process.env.REFTOWN_FAKE_ANSWER = ANS; process.env.REFTOWN_CLI_AS_NODE = "1";
    process.env.REFTOWN_CLAUDE_CLI = process.execPath + "|" + path.join(__dirname, "_가짜cli.js");
    await js(`REFLIB.openAI(); 1`); await sleep(500);
    await js(`${Q('.rl-aic[data-who="claude-sub"] [data-airecheck]')}.click(); 1`);
    for (let i = 0; i < 50 && !(await js(`(()=>{ const c=${Q('.rl-aic[data-who="claude-sub"]')}; return !!c && c.classList.contains("ok") })()`)); i++) await sleep(200);
    const s1 = await js(`${Q('.rl-aic[data-who="claude-sub"] .stt')}.textContent`);
    ok(/연결됨/.test(s1) && /max/.test(s1), "Claude Code 에 구독 계정으로 로그인돼 있으면 [다시 확인] 한 번에 연결된다 — " + s1.trim());
    await shot("8_구독");
    await js(`${Q('.rl-pref [data-aiprefer="claude-sub"]')}.click(); 1`); await sleep(600);
    await js(`${Q(".rl-ai [data-ovx]")}.click(); 1`); await sleep(200);
    ok(await js(`${Q('.rl-top [data-act="ai"]')}.textContent.trim()`) === "AI · Claude 구독", "머리 줄 단추: AI 연결됨 · Claude 구독");
    const nApi = seen.claude.length + seen.openai.length;
    await js(`REFLIB.analyze(REFLIB.data.ref[0]); 1`);
    for (let i = 0; i < 80 && !fs.existsSync(LOG); i++) await sleep(250);
    for (let i = 0; i < 40 && await js(`!!${Q(".rl-prog")}`); i++) await sleep(250);
    await sleep(600);
    const lg = JSON.parse(fs.readFileSync(LOG, "utf8")), ar = lg.args;
    ok(ar[0] === "-p" && ar.includes("--json-schema") && JSON.parse(ar[ar.indexOf("--json-schema") + 1]).properties.beats && ar[ar.indexOf("--tools") + 1] === "Read" && lg.files >= 2 && lg.exist === lg.files && !lg.hasKey,
      `Claude Code 에 맡긴 일 — 그림 파일 ${lg.files}장(모두 실제로 있음), 읽기 도구만, 정해진 틀, API 키는 넘기지 않음`);
    ok(seen.claude.length + seen.openai.length === nApi, "구독으로 돌릴 때는 API 서버를 부르지 않는다 (따로 결제되지 않는다)");
    ok(await js(`REFLIB.data.ad.ads.length===1 && REFLIB.data.ad.ads[0].brand==="구독 브랜드" && REFLIB.data.ad.ads[0].ai.who==="claude-sub"`), "구독 계정으로 분석한 결과가 저장된다");
    if (REAL) {
      delete process.env.REFTOWN_CLAUDE_CLI; delete process.env.REFTOWN_CLI_AS_NODE;
      await js(`REFLIB.openAI(null,null,null,true); 1`); await sleep(4000); await js(`${Q(".rl-ai [data-ovx]")}.click(); 1`);
      const RV = process.env.REFTOWN_TEST_VIDEO;                   // 진짜 광고 한 편으로 (없으면 시험용 무늬 영상)
      if (RV) { await js(`window.__old=REFLIB.data.ref.map(r=>r.id); REFLIB.addVideos([{path:${JSON.stringify(RV)}}])`); await sleep(2500); }
      const t0 = Date.now(); await js(`REFLIB.analyze(${RV ? "REFLIB.data.ref.find(r=>!window.__old.includes(r.id))" : "REFLIB.data.ref[0]"}); 1`); await sleep(1500);
      for (let i = 0; i < 1200 && await js(`!!${Q(".rl-prog")}`); i++) await sleep(500);
      await sleep(800);
      if (RV) fs.writeFileSync(path.join(OUT, "진짜.json"), JSON.stringify(await js(`(()=>{ const x=JSON.parse(JSON.stringify(REFLIB.data.ad.ads[0])); x.beats.forEach(b=>delete b.th); return x })()`), null, 1));
      const ra = await js(`(()=>{ const x=REFLIB.data.ad.ads[0]; return {who:x.ai.who, model:x.ai.model, brand:x.brand, og:x.og, msg:x.msg, beats:x.beats.map(b=>b.s+"–"+b.e+" "+b.r+": "+b.w), dev:x.dev, dlg:$("dlg").classList.contains("on")?$("dlgBody").innerText:""} })()`);
      ok(ra.who === "claude-sub" && ra.brand !== "구독 브랜드" && ra.beats.length >= 1 && !ra.dlg, `진짜 Claude Code(구독)로 한 편 — ${Math.round((Date.now() - t0) / 1000)}초, 모델 ${ra.model}` + (ra.dlg ? " 실패: " + ra.dlg.slice(0, 200) : ""));
      console.log("     흐름: " + ra.og + "\n     말하려는 것: " + ra.msg + "\n     " + ra.beats.join("\n     ") + "\n     장치: " + ra.dev.join(", "));
      await shot("9_진짜");
      for (const k of ["scene", "sound", "copy"]) { await js(`(()=>{ const b=document.querySelector('#reflib .rl-dtab[data-dtab="${k}"]')||[...document.querySelectorAll('#reflib .rl-dtab')].find(x=>x.dataset.k==="${k}"||x.dataset.tab==="${k}"); b&&b.click(); return !!b })()`); await sleep(1800); await shot("9_진짜_" + k); }
      process.env.REFTOWN_CLAUDE_CLI = "none";
    }

    /* ⑥ 연결 서버가 내 작업실을 읽는가 */
    const en = cfg.mcpServers["reftown-workroom"];
    const 지금 = await js(`REFLIB.data.ad.ads[0].brand`);
    const out = await new Promise(res => { const c = spawn(en.command, en.args, { env: { ...process.env, ...en.env }, windowsHide: true }); let o = "", e2 = "";
      c.stdout.on("data", d => { o += d; if (o.split("\n").filter(Boolean).length >= 2) { c.kill(); } }); c.stderr.on("data", d => e2 += d); c.on("close", () => res({ o, e: e2 }));
      const send = m => c.stdin.write(JSON.stringify(m) + "\n");
      send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "ref_search", arguments: { brand: 지금 } } });
      setTimeout(() => { try { c.kill(); } catch (x) {} }, 15000); });
    ok(out.o.includes(JSON.stringify(지금).slice(1, -1)) && /"k"|\\"k\\"/.test(out.o), "Claude 쪽 연결 서버(MCP)가 내 작업실의 분석을 찾아 준다" + (/"k"/.test(out.o) ? "" : " — " + (out.e || out.o).slice(0, 300)));
  } catch (e) { console.log("  ✗ 예외: " + (e && e.stack || e)); fail++; }
  console.log(fail ? `실패 ${fail}` : "모두 통과");
  server.close(); app.exit(fail ? 1 : 0);
});
