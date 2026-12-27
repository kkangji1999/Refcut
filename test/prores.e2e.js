/* 작업실 — 크롬이 못 그리는 영상(ProRes mov)도 까만 화면이 아니라 재생용 사본으로 보이는가 (12/28).
   쓰는 법: npx electron test/prores.e2e.js */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const 시험방 = require("./_격리")(app, "prores");
const SAVE = path.join(시험방.저장, "결과"), CLIP = path.join(시험방.저장, "편집본_프로레스.mov");
require(path.join(__dirname, "..", "main.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitWindow = () => new Promise(res => { const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0];
  if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200); });

app.whenReady().then(async () => {
  let fail = 0; const ok = (c, m, x) => { console.log((c ? "  ✓ " : "  ✗ ") + m + (c || x == null ? "" : "  → " + JSON.stringify(x))); if (!c) fail++; };
  try {
    const ff = require("ffmpeg-static");
    fs.rmSync(path.join(SAVE, "작업실"), { recursive: true, force: true }); fs.mkdirSync(SAVE, { recursive: true });
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=3", "-f", "lavfi", "-i", "sine=f=440:d=3", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-c:a", "pcm_s16le", CLIP]);
    const size0 = fs.statSync(CLIP).size;
    const win = await waitWindow(); const js = c => win.webContents.executeJavaScript(c);
    win.setContentSize(1500, 900);
    await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.setItem("cg_guide","off"); localStorage.setItem("reflib_own","1"); localStorage.removeItem("reflib_path"); localStorage.removeItem("reflib_prev"); 1`);
    await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}}); return 1 })()`);
    win.webContents.reload(); await sleep(2500);
    await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(800);
    ok(await js(`REFLIB.addVideos([{path:${JSON.stringify(CLIP)}}])`) === 1, "ProRes mov 가 작업실에 담긴다");
    await sleep(600);
    const st = () => js(`(()=>{ const b=document.querySelector("#reflib .rl-dv"), v=b&&b.querySelector("video"), m=b&&b.querySelector(".rl-dmiss"); return { v: !!v, w: v?v.videoWidth:0, src: v?decodeURIComponent(v.currentSrc||v.src):"", msg: m?m.textContent:"" } })()`);
    await js(`document.querySelector("#reflib .rl-card").click(); 1`);
    let s = null, said = ""; for (let i = 0; i < 500; i++) { await sleep(50); s = await st(); if (s.msg) said = s.msg; if (s.v && s.w > 0) break; }
    ok(/재생용 사본/.test(said), "까만 화면 대신 「재생용 사본을 만드는 중」이라고 알려 준다", said);
    ok(s.v && s.w === 640 && /_미리보기/.test(s.src) && !s.msg, "사본이 만들어지면 그 자리에서 바로 재생된다", s);
    ok(fs.statSync(CLIP).size === size0 && (await js(`REFLIB.data.ref[0].src`)) === CLIP, "원본 파일과 작업실 데이터의 경로는 그대로다");
    await js(`document.querySelector('#reflib [data-act="closedet"], #reflib .rl-dx')?.click(); 1`); await sleep(300);
    win.webContents.reload(); await sleep(2500); await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(1000); await js(`document.querySelector("#reflib .rl-card").click(); 1`); await sleep(1500);
    s = await st(); ok(s.v && s.w === 640 && !s.msg, "앱을 다시 켜도 만들어 둔 사본으로 바로 열린다 (다시 만들지 않는다)", s);
    /* 사본이 지워졌으면 — 원본으로 돌아가 다시 만든다 */
    const prev = s.src.replace(/^file:\/+/, "").split("#")[0], ghost = prev.replace(/\.mp4$/, "_없어진것.mp4");
    await js(`(()=>{ const m=JSON.parse(localStorage.getItem("reflib_prev")); for(const k in m) m[k]=${JSON.stringify(ghost)}; localStorage.setItem("reflib_prev",JSON.stringify(m)); return 1 })()`);
    win.webContents.reload(); await sleep(2500); await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(1000); await js(`document.querySelector("#reflib .rl-card").click(); 1`);
    for (let i = 0; i < 60; i++) { await sleep(500); s = await st(); if (s.v && s.w > 0) break; }
    ok(s.v && s.w === 640 && !/없어진것/.test(s.src) && !/없어진것/.test(await js(`localStorage.getItem("reflib_prev")`)), "적어 둔 사본 파일이 없어졌으면 원본으로 돌아가 다시 만들어 보여 준다", s);
    /* 파일이 정말 없을 때 */
    await js(`REFLIB.data.ref[0].src=${JSON.stringify(CLIP + ".없음.mov")}; 1`);
    await js(`document.querySelector("#reflib .rl-card").click(); 1`); await sleep(1500); s = await st();
    ok(!s.v && /찾지 못했어요/.test(s.msg), "파일이 없을 때는 「찾지 못했어요」라고 한다", s);
  } catch (e) { console.log("  ✗ 예외", e); fail++; }
  console.log(fail ? "실패 " + fail : "모두 통과");
  app.exit(fail ? 1 : 0);
});
