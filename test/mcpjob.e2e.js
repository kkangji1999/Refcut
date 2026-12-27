/* MCP 작업 — 각자의 Claude · Codex 가 reftown MCP 의 video_fetch 로 「이 링크 받아서 추출하고 작업실에 담아 구조 분석까지」를 맡기면
   Reftown 이 사람 손 없이 끝까지 해내는가. 시험방 안에서만 돈다(가짜 Claude Code · 내 컴퓨터 안의 영상 주소).
   쓰는 법: npx electron test/mcpjob.e2e.js */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), http = require("http"), { spawn, execFileSync } = require("child_process");
const OUT = path.join(__dirname, "_생성물"), SHOT = path.join(OUT, "mcpjob");
const 시험방 = require("./_격리")(app, "mcpjob");
const SAVE = path.join(시험방.저장, "결과"), CFG = path.join(시험방.저장, "가짜AI");
fs.mkdirSync(CFG, { recursive: true }); fs.mkdirSync(SHOT, { recursive: true });
fs.rmSync(path.join(시험방.앱데이터, "MCP 작업"), { recursive: true, force: true });
process.env.REFTOWN_CLAUDE_CLI = process.execPath + "|" + path.join(__dirname, "_가짜cli.js"); process.env.REFTOWN_CLI_AS_NODE = "1"; process.env.REFTOWN_CODEX_CLI = "none";
process.env.REFTOWN_FAKE_LOG = path.join(CFG, "cli.json"); process.env.REFTOWN_FAKE_ANSWER = path.join(CFG, "ans.json");
fs.writeFileSync(process.env.REFTOWN_FAKE_ANSWER, JSON.stringify({ title: "맡긴 브랜드 - 줄무늬 캠페인", brand: "맡긴 브랜드", cat: "IT·앱", fmt: "광고", kr: true, msg: "m", ins: "i", con: "c", st: "문제→해결", st2: "",
  beats: [{ s: 0, e: 4, r: "훅", w: "줄무늬." }, { s: 4, e: 99, r: "엔드카드", w: "끝." }], hook: "h", ht: "t", pa: null, ba: 999, copy: [], dev: ["타이포"], rhy: "r", why: "w", learn: ["l"], fl: "f", og: "o", np: "n", core: [], copyd: [] }));
require(path.join(__dirname, "..", "main.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitWindow = () => new Promise(res => { const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0]; if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200); });

/* MCP 를 실제로 띄워 도구를 부른다 — 설치 파일에 들어가는 묶음(mcp-dist) 그대로 */
function mcp() { const ENTRY = path.join(__dirname, "..", "mcp-dist", "lib", "reftown-mcp.mjs");
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "build-mcp.js")], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
  const c = spawn(process.execPath, [ENTRY], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", REFTOWN_SHARED: "1", REFTOWN_LIVE: path.join(시험방.앱데이터, "트리트 연결.json") }, windowsHide: true });
  let buf = "", n = 0; const wait = new Map();
  c.stdout.on("data", d => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } } catch (e) {} } });
  c.stderr.on("data", () => {});
  const rpc = (method, params) => new Promise(res => { const id = ++n; wait.set(id, res); c.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
  return { c, rpc, call: async (name, args) => { const m = await rpc("tools/call", { name, arguments: args }); const t = m.result && m.result.content && m.result.content[0] && m.result.content[0].text; try { return JSON.parse(t); } catch (e) { return { raw: t, err: m.error }; } } };
}

app.whenReady().then(async () => {
  let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
  const CLIP = path.join(OUT, "clip.mp4"); if (!fs.existsSync(CLIP)) await require("./make-clip").make(CLIP, false);
  const srv = http.createServer((req, res) => { const st = fs.statSync(CLIP); res.writeHead(200, { "content-type": "video/mp4", "content-length": st.size }); fs.createReadStream(CLIP).pipe(res); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const URL1 = `http://127.0.0.1:${srv.address().port}/stripe-ad.mp4`;
  let M = null;
  try {
    const win = await waitWindow(); const js = c => win.webContents.executeJavaScript(c);
    await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.setItem("cg_guide","off"); localStorage.setItem("reflib_own","1"); localStorage.removeItem("reflib_path"); 1`);
    await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}}); return 1 })()`);
    win.webContents.reload(); await sleep(2500); await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(1500); await js(`REFLIB.close(); 1`);          // 작업실을 한 번 열어 「트리트 연결.json」이 생기게
    for (let i = 0; i < 20 && !fs.existsSync(path.join(시험방.앱데이터, "트리트 연결.json")); i++) await sleep(250);
    ok(fs.existsSync(path.join(시험방.앱데이터, "MCP 작업", "_켜짐.json")), "Reftown 이 켜져 있다는 표시(_켜짐.json)를 남긴다");
    M = mcp(); await M.rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    const tl = await M.rpc("tools/list", {}); const names = tl.result.tools.map(t => t.name);
    ok(["video_fetch", "job_status", "ref_analyze"].every(n => names.includes(n)) && names.length === 15 && names.includes("treat_delete") && names.includes("video_shrink") && names.includes("video_convert"), "동료용 MCP 에 영상 받기 · 작업 보기 · 구조 분석 · 용량 줄이기 · 변환 도구가 있다 — " + names.join(","));

    /* ① 링크 하나로 받기 → 컷 추출 → 작업실 담기 → 구조 분석 */
    const t0 = Date.now();
    let st = await M.call("video_fetch", { url: URL1, analyze: true, wait_seconds: 20 });
    ok(st.id && st.state && st.state !== "error", `video_fetch 가 Reftown 에 일을 맡기고 바로 진행 상황을 돌려준다 — ${st.state} · ${st.message || ""}`);
    if (st.state !== "done") st = await M.call("job_status", { id: st.id, wait_seconds: 240 });
    ok(st.state === "done", `끝까지 간다 — ${st.state} ${st.error || ""} (${Math.round((Date.now() - t0) / 1000)}초)`);
    ok(st.shots > 0 && st.cuts_folder && fs.existsSync(st.cuts_folder) && st.contact_sheet && fs.existsSync(st.contact_sheet), `컷 ${st.shots}장을 뽑아 저장 폴더에 남긴다 — ${st.cuts_folder}`);
    ok(st.video && fs.existsSync(st.video), "받은 영상 파일이 남는다 — " + st.video);
    const room = await js(`(()=>{ const r=REFLIB.data.ref.find(x=>x.id===${JSON.stringify(st.ref_k || "")}); const a=REFLIB.data.ad.ads.find(x=>x.k===${JSON.stringify(st.ad_k || "")}); return {r:!!r, a:a?{brand:a.brand,title:a.title,orig:a.orig}:null} })()`);
    ok(room.r && room.a && st.ref_k === st.ad_k, "작업실 「REF 보관함」에 담기고, 구조 분석까지 저장된다 " + JSON.stringify(room.a));
    ok(room.a && room.a.title === "맡긴 브랜드 - 줄무늬 캠페인" && !!room.a.orig, "분석에는 캠페인 이름과 원래 영상 이름이 함께 남는다");
    const lg = JSON.parse(fs.readFileSync(process.env.REFTOWN_FAKE_LOG, "utf8"));
    ok(lg.args.includes("--model") && !(await js(`$("dlg").classList.contains("on")`)), "MCP 로 맡긴 분석은 [분석할까요?] 를 묻지 않고 내 구독(Claude Code)으로 돈다");
    fs.writeFileSync(path.join(SHOT, "1_끝.png"), (await win.webContents.capturePage()).toPNG());
    /* 12/24 — 받기 · 추출은 뒤에서 도는 일꾼 창이 한다: 보이는 화면의 대기열 · 결과 화면은 그대로이고, 기록에는 들어와 있다 */
    const seen = await js(`({q:S.queue.length, run:S.running, res:res.classList.contains("on"), hist:HIST.some(h=>String(h.srcPath||"").replace(/\\//g,"\\\\").toLowerCase()===${JSON.stringify(String(st.video || "").toLowerCase())}), n:HIST.length})`);
    ok(seen.q === 0 && !seen.run && !seen.res && seen.hist && BrowserWindow.getAllWindows().length === 2, "보이는 화면은 건드리지 않고(대기열 · 결과 화면 그대로) 뒤에서 처리하고, 기록에는 바로 뜬다 " + JSON.stringify(seen));

    /* ② 찾아 읽기 — 같은 MCP 의 ref_search 가 방금 분석한 것을 「브랜드 — 캠페인」으로 찾는다 */
    const sr = await M.call("ref_search", { query: "줄무늬 캠페인" });
    ok(sr.items && sr.items.some(x => x.k === st.ad_k), "ref_search 로 캠페인 이름을 찾으면 방금 분석한 REF 가 나온다");

    /* ③ 받기만 (추출 없이) */
    const URL2 = URL1.replace("stripe-ad", "only-download");
    let s2 = await M.call("video_fetch", { url: URL2, extract: false, to_workroom: true, wait_seconds: 120 });
    if (s2.state !== "done") s2 = await M.call("job_status", { id: s2.id, wait_seconds: 120 });
    ok(s2.state === "done" && s2.video && fs.existsSync(s2.video) && !s2.cuts_folder && s2.ref_k, `extract:false — 영상만 받아 작업실에 담는다 (${s2.state} ${s2.error || ""})`);

    /* ③-2 내 컴퓨터의 영상 파일 — 컷만 뽑는다 (작업실 X) */
    const LOCAL = path.join(시험방.저장, "내파일", "로컬 영상.mp4"); fs.mkdirSync(path.dirname(LOCAL), { recursive: true }); fs.copyFileSync(CLIP, LOCAL);
    const tL = Date.now();
    let sL = await M.call("video_fetch", { path: LOCAL, to_workroom: false, wait_seconds: 120 });
    if (sL.state !== "done" && sL.id) sL = await M.call("job_status", { id: sL.id, wait_seconds: 120 });
    ok(sL.state === "done" && sL.shots > 0 && sL.cuts_folder && fs.existsSync(sL.cuts_folder) && !sL.ref_k, `path — 내 컴퓨터의 영상에서 컷을 뽑는다 (${sL.state} ${sL.error || ""} · ${Math.round((Date.now() - tL) / 100) / 10}초)`);
    /* ④ 틀린 주소 · 없는 작업 */
    for (const w of BrowserWindow.getAllWindows()) await w.webContents.executeJavaScript(`window.__noSniff=true; 1`);        // 시험에서는 재생 창(사람이 재생해 주는 우회)을 열지 않는다
    let s3 = await M.call("video_fetch", { url: "http://127.0.0.1:1/nothing.mp4", wait_seconds: 90 });
    if (s3.state !== "error" && s3.id) s3 = await M.call("job_status", { id: s3.id, wait_seconds: 90 });
    await js(`$("dlg").classList.remove("on"); 1`);
    ok(s3.state === "error" && s3.error, "받을 수 없는 주소는 error 와 까닭을 돌려준다 — " + String(s3.error || s3.raw || "").slice(0, 80));
    /* ⑤ 용량 줄이기 · PPT 변환 — 앱을 거치지 않고 도구 안에서, 원본은 그대로 */
    const V = path.join(시험방.저장, "변환", "원본 영상.mp4"); fs.mkdirSync(path.dirname(V), { recursive: true }); fs.copyFileSync(CLIP, V);
    const big = fs.statSync(V).size / 1048576;
    let sh = await M.call("video_shrink", { path: V, target_mb: Math.max(1, Math.floor(big / 2)), force: true, wait_seconds: 120 });
    if (sh.state !== "done" && sh.id) sh = await M.call("job_status", { id: sh.id, wait_seconds: 120 });
    ok(sh.state === "done" && sh.output && fs.existsSync(sh.output) && /_\d+MB\.mp4$/.test(sh.output) && fs.existsSync(V), `video_shrink — 원본 옆에 「_NMB.mp4」로 만든다 (${sh.state} ${sh.size_mb}MB ${sh.error || ""})`);
    const small = await M.call("video_shrink", { path: V, target_mb: 500 });
    ok(small.state === "done" && small.output === V && /이미/.test(small.message), "이미 작은 영상은 다시 만들지 않는다");
    let cv = await M.call("video_convert", { path: V, to: "ppt", wait_seconds: 120 });
    if (cv.state !== "done" && cv.id) cv = await M.call("job_status", { id: cv.id, wait_seconds: 120 });
    ok(cv.state === "done" && /_PPT용\.mp4$/.test(cv.output || "") && fs.existsSync(cv.output) && /H\.264/.test(cv.video), `video_convert ppt — 「_PPT용.mp4」 (${cv.video} · ${cv.error || ""})`);
    let cm = await M.call("video_convert", { path: V, to: "mov", wait_seconds: 120 });
    ok(cm.state === "done" && /_프리미어용\.mov$/.test(cm.output || "") && cm.remux === true, "video_convert mov — H.264 는 다시 만들지 않고 그릇만 바꾼다");
    const bad = await M.call("video_convert", { path: path.join(시험방.저장, "없는파일.mp4") });
    ok(/찾지 못했습니다/.test(JSON.stringify(bad)), "없는 파일은 그렇다고 알려 준다");
    const s4 = await M.call("job_status", { id: "nope123" });
    ok(/없습니다/.test(JSON.stringify(s4)), "없는 작업 id 는 그렇다고 알려 준다");
  } catch (e) { console.log("  ✗ 예외: " + (e && e.stack || e)); fail++; }
  try { M && M.c.kill(); } catch (e) {} srv.close();
  console.log(fail ? `실패 ${fail}` : "모두 통과");
  app.exit(fail ? 1 : 0);
});
