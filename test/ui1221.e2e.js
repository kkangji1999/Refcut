/* 12/21 화면 손질 확인 — 넣는 칸 · 한 줄 단추 · 기록 찾기/순서/크게 보기 · 음원 · 강제 업데이트
   쓰는 법:  npx electron test/ui1221.e2e.js     (스크린샷은 test/_생성물/ui1221/ 에 남는다) */
const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "_생성물");
const CLIP = path.join(OUT, "clip.mp4");
const VIDEO = path.join(OUT, "clip_소리.mp4");      // 컷이 있는 시험 영상 + 소리
const SHOT = path.join(OUT, "ui1221");
const 시험방 = require("./_격리")(app, "ui1221");
const SAVE = path.join(시험방.저장, "결과");
require(path.join(ROOT, "main.js"));

const waitWindow = () => new Promise(res => {
  const t = setInterval(() => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); }
  }, 200);
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  let fail = 0;
  const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
  try {
    fs.mkdirSync(SHOT, { recursive: true });
    if (!fs.existsSync(CLIP)) await require("./make-clip").make(CLIP, false);
    if (!fs.existsSync(VIDEO)) require("child_process").execFileSync(
      require(path.join(ROOT, "node_modules/ffmpeg-static")),
      ["-v","error","-y","-i",CLIP,"-f","lavfi","-i","sine=frequency=440:duration=120",
       "-shortest","-c:v","copy","-c:a","aac","-b:a","128k",VIDEO]);
    fs.rmSync(SAVE, { recursive: true, force: true });
    const win = await waitWindow();
    const errs = [];
    win.webContents.on("console-message", (_e, lvl, msg) => {
      if (lvl >= 2 && !/Content-Security-Policy/.test(msg)) { errs.push(msg); console.log("  [화면 오류]", msg); }
    });
    const js = (c) => win.webContents.executeJavaScript(c);
    const snap = async (n) => { await js(`$("guide").classList.remove("on"); 1`); await sleep(350); const im = await win.webContents.capturePage();
      fs.writeFileSync(path.join(SHOT, n + ".png"), im.toPNG()); };
    await sleep(1200);
    await js(`window.appAlert=async(m)=>{ console.error("ALERT "+String(m).slice(0,200)); };
      localStorage.setItem("cg_outdir_asked","1"); try{$("guide").classList.remove("on")}catch(e){}; $("dlg").classList.remove("on"); 1`);
    await snap("01_처음");

    ok(!(await js(`!!document.getElementById("dropVid")`)), "연결 해제 단추가 없다");
    ok(!(await js(`!!document.getElementById("cutMerge")||!!document.getElementById("editBar")`)), "교체·병합·분할·초기화 줄이 없다");
    ok(await js(`!!document.getElementById("outGear")`), "⚙ 저장 위치 단추가 있다");

    // 큐에 파일 넣기 → ♪ 음원만
    const r1 = await js(`(async()=>{
      await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}});
      const FILE=${JSON.stringify(VIDEO)};
      const p=await window.CG.probe(FILE);
      S.queue=[{name:"clip.mp4", path:FILE, duration:p.duration, fps:p.fps, w:p.width, h:p.height,
                size:p.size, type:"video/mp4", status:"wait"}];
      renderQueue();
      const b=[...document.querySelectorAll("#queue .qacts button")].find(x=>x.textContent.includes("음원만"));
      return {has:!!b};
    })()`);
    ok(r1.has, "대기열 줄에 ♪ 음원만 단추가 있다");
    await snap("02_대기열");
    js(`음원만뽑기(S.queue[0]); 1`);
    let r2=null;
    for(let k=0;k<40;k++){ await sleep(500); r2=await js(`S.queue[0].status`); if(r2==="done") break;
      if(await js(`$("dlg").classList.contains("on")`)){ console.log("  [창]", await js(`$("dlgBody").innerText`)); break; } }
    console.log("  상태:", r2, await js(`statusEl.textContent`));
    const 음원폴더 = path.join(SAVE, "음원");
    const 음원 = fs.existsSync(음원폴더) ? fs.readdirSync(음원폴더) : [];
    ok(r2 === "done" && 음원.length === 1, "음원만 → [음원] 폴더에 파일 하나 (" + 음원.join(",") + ")");

    // 추출
    await js(`(async()=>{ S.queue[0].status="wait"; renderQueue(); await startRun(); return !!S.out; })()`);
    await sleep(800);
    await js(`$("dlg").classList.remove("on"); 1`);
    await snap("03_결과");
    const one = await js(`(()=>{ const b=document.querySelectorAll("#vPane .ioBar"); const r=b[0].getBoundingClientRect();
      return {rows:b.length, scroll:b[0].scrollWidth>b[0].clientWidth+1, h:r.height}; })()`);
    console.log("  폭:", await js(`(()=>{ const b=document.querySelector("#vPane .ioBar");
      return [b.clientWidth, b.scrollWidth, ...[...b.children].map(c=>Math.round(c.getBoundingClientRect().width))].join(" "); })()`),
      await js(`innerWidth`));
    ok(one.rows === 1 && !one.scroll, "단추 줄이 한 줄이고 넘치지 않는다 " + JSON.stringify(one));
    const two = await js(`(()=>{ S.inT=1.2; S.outT=9.6; paintIO(); const b=document.querySelector("#vPane .ioBar");
      const r={need:b.scrollWidth, have:b.clientWidth, text:$("ioText").textContent}; clearIO(); return r; })()`);
    console.log("  구간 잡았을 때:", JSON.stringify(two));
    ok(two.need <= two.have, "구간을 잡아도 한 줄 안에 들어간다");

    // 구간 없이 음원
    const r3 = await js(`(async()=>{ clearIO&&clearIO(); 알림끔&&0; const before=Date.now();
      const _a=window.appAlert; let alerted=null; window.저장완료알림=async()=>{};
      await 구간음원저장($("ioAudio")); return true; })()`);
    const 구간폴더 = fs.readdirSync(SAVE, { recursive: true }).filter(f => /구간 음원/.test(f) && /_음원\./.test(f));
    ok(구간폴더.length >= 1, "구간을 안 잡아도 음원이 뽑힌다 (" + 구간폴더.join(",") + ")");

    // 기록 여러 개 만들어 순서 · 찾기
    await js(`(async()=>{ const j=await jobGet(S.jobId); for(let i=0;i<4;i++){ const c=JSON.parse(JSON.stringify(j));
      c.id=j.id+"_c"+i; c.name="복사본"+i+"_"+(i%2?"사과":"바나나"); c.createdAt=new Date(Date.now()-86400000*(i+1)).toISOString();
      c.fav=i===2; await jobPut(c); } await renderHist(); return 1; })()`);
    const n0 = await js(`document.querySelectorAll("#hist .job").length`);
    const 전체수 = await js(`HIST.filter(j=>!j.archived).length`);
    ok(n0 === 전체수 && n0 >= 5, "기록 " + n0 + "개");
    ok(await js(`document.querySelectorAll("#hist .job .jbtns").length===0`), "기록 줄에 단추가 없다");
    await win.webContents.sendInputEvent({ type: "keyDown", keyCode: "F", modifiers: ["control"] });
    await sleep(200);
    ok(await js(`$("histFind").classList.contains("on") && document.activeElement===$("histQ")`), "Ctrl+F 로 찾기 칸이 열린다");
    await js(`$("histQ").value="사과"; $("histQ").oninput(); 1`); await sleep(400);
    const n1 = await js(`document.querySelectorAll("#hist .job").length`);
    ok(n1 >= 2 && n1 === (await js(`HIST.filter(j=>!j.archived && /사과/.test(j.name)).length`)), "‘사과’ 로 찾으면 2개 (" + n1 + ")");
    await snap("04_찾기");
    await js(`$("histQ").value=""; $("histQ").oninput(); $("histSort").value="fav"; $("histSort").onchange(); 1`); await sleep(400);
    const first = await js(`document.querySelector("#hist .job .jname").textContent`);
    ok(/복사본2/.test(first), "♥ 먼저 — 첫 줄이 하트 기록 (" + first + ")");
    await js(`$("histSort").value="new"; $("histSort").onchange(); 1`); await sleep(300);
    // 오른쪽 클릭 메뉴
    await js(`(()=>{ const r=document.querySelector("#hist .job"); const b=r.getBoundingClientRect();
      r.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,clientX:b.left+40,clientY:b.top+10})); return 1; })()`);
    ok(await js(`!!$("ctxMenu") && $("ctxMenu").children.length>=3`), "오른쪽 클릭 메뉴가 뜬다");
    await snap("05_메뉴");
    await js(`$("ctxMenu")&&$("ctxMenu").remove(); 큰기록열기(); 1`);
    ok(await js(`document.querySelectorAll("#hbGrid .hbCard").length===HIST.filter(j=>!j.archived).length`), "크게 보기에 기록이 다 있다");
    await snap("06_크게보기");
    await js(`큰기록닫기(); 1`);

    // 칸 폭 끌기
    const w0 = await js(`document.querySelector("aside").getBoundingClientRect().width`);
    const g = await js(`(()=>{ const r=$("asideGrip").getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; })()`);
    win.webContents.sendInputEvent({ type: "mouseDown", x: Math.round(g.x), y: Math.round(g.y), button: "left", clickCount: 1 });
    await sleep(80);
    win.webContents.sendInputEvent({ type: "mouseMove", x: Math.round(g.x + 60), y: Math.round(g.y), button: "left" });
    await sleep(80);
    win.webContents.sendInputEvent({ type: "mouseMove", x: Math.round(g.x + 120), y: Math.round(g.y), button: "left" });
    await sleep(80);
    win.webContents.sendInputEvent({ type: "mouseUp", x: Math.round(g.x + 120), y: Math.round(g.y), button: "left", clickCount: 1 });
    await sleep(300);
    const w1 = await js(`document.querySelector("aside").getBoundingClientRect().width`);
    ok(w1 > w0 + 60, `왼쪽 칸을 끌어 넓힌다 (${Math.round(w0)} → ${Math.round(w1)})`);
    await snap("07_넓힘");
    await js(`$("asideGrip").ondblclick(); 1`);

    // 강제 업데이트 화면
    await js(`강제업데이트({version:"99.0.0", manual:true, url:"", notes:"★ 시험\\n\\n· 이것은 시험입니다"}); 1`);
    await sleep(400);
    ok(await js(`$("forceUpd").classList.contains("on")`), "새 버전이 있으면 강제 업데이트 화면이 뜬다");
    await snap("08_업데이트");
    ok(errs.length === 0, "화면 오류 없음");
  } catch (e) { console.log("  ✗ 예외", e); fail++; }
  console.log(fail ? `\n실패 ${fail}` : "\n모두 통과");
  app.exit(fail ? 1 : 0);
});
