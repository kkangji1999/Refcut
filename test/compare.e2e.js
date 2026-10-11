/* 비교 재생 — 영상 여러 개가 같은 시점에 맞춰 함께 도는가.
   =========================================================================
   왜 필요한가 — 2026-10-11 사용자 요청:
     "내가 만든 영상 A버전과 B버전을 나란히 두고 비교 ... 최대 4개 ...
      프리미어 타임라인처럼 조정하며 동시재생"
   눈으로 보면 '같이 도는 것 같다' 로 끝난다. 한두 장 어긋난 것은 숫자로만 보인다.

   보는 것:
     · 넣기 — 파일 위치로 넣기 · 4개까지만 · 칸 위에 놓으면 그 칸만 바꾸기
     · 맞추기 — 재생 중 두 영상의 시각 차이 · 멈추면 같은 장에 서는가
     · 밀기 — 시작 시점을 민 만큼 전체 길이와 재생 시점이 따라가는가
     · 글쇠 — Space · → 가 여기서만 듣고 뒤쪽 화면으로 새지 않는가

   쓰는 법:  npm run test:compare
   ========================================================================= */
const { app, BrowserWindow } = require("electron");
const path = require("path"); const fs = require("fs");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "_생성물", "비교재생");
/* 시험은 진짜 앱데이터·기록을 건드리지 않는다 (test/_격리.js 설명 참고) */
require("./_격리")(app, "compare");
require(path.join(ROOT, "main.js"));
const FF = require(path.join(ROOT, "node_modules/ffmpeg-static"));

const waitWindow = () => new Promise(res => {
  const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0];
    if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200);
});
/* 장마다 그림이 달라지는 시험 영상 (소리도 넣는다 — 기준 영상은 소리 나는 쪽이다) */
function make(name, 초, fps) {
  const f = path.join(OUT, name);
  if (fs.existsSync(f)) return f;
  execFileSync(FF, ["-v", "error", "-y",
    "-f", "lavfi", "-i", `testsrc2=s=640x360:r=${fps}:d=${초}`,
    "-f", "lavfi", "-i", `sine=f=440:d=${초}`,
    "-c:v", "libx264", "-g", "12", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", f]);
  return f;
}
const 실패 = [];
const ok = (name, cond, extra) => {
  console.log("  " + (cond ? "통과  " : "실패  ") + name + (extra ? "  — " + extra : ""));
  if (!cond) 실패.push(name);
};
const 쉼 = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
 try {
  fs.mkdirSync(OUT, { recursive: true });
  const A = make("A.mp4", 6, 24), B = make("B.mp4", 5, 24), D = make("C.mp4", 3, 30);
  const win = await waitWindow();
  win.webContents.on("console-message", (_e, lvl, msg) => {
    if (lvl >= 2 && !/Content-Security-Policy/.test(msg)) console.log("  [화면오류]", msg);
  });
  const js = (code) => win.webContents.executeJavaScript(code, true);
  const 준비 = "for(let i=0;i<100 && CMP.C.items.some(x=>x.state==='busy');i++)" +
               " await new Promise(r=>setTimeout(r,100));";

  /* ---- 1) 넣기 ---- */
  const 넣기 = await js("(async()=>{ try{ localStorage.removeItem('cg_cmp'); closeDlg&&closeDlg(null);" +
    " document.getElementById('openCmp').click();" +
    " await CMP.addPath(" + JSON.stringify(A) + "); await CMP.addPath(" + JSON.stringify(B) + ");" + 준비 +
    " return {켜짐:document.getElementById('cmp').classList.contains('on')," +
    "  칸:document.querySelectorAll('#cmpStage .cmpPane').length," +
    "  상태:CMP.C.items.map(x=>x.state), 길이:CMP.total()," +
    "  줄:document.querySelectorAll('#cmpTracks .cmpTrack').length}; }catch(e){return {err:String(e.stack||e)};} })()");
  if (넣기.err) { console.log("시험 중 오류\n" + 넣기.err); app.exit(1); return; }
  console.log("\n=== 넣기 ===");
  ok("단추를 누르면 비교 재생이 열린다", 넣기.켜짐);
  ok("영상 두 개가 두 칸에 놓인다", 넣기.칸 === 2 && 넣기.상태.every((s) => s === "ready"), 넣기.상태.join(","));
  ok("타임라인에 줄이 두 개 생긴다", 넣기.줄 === 2);
  ok("전체 길이는 긴 쪽이다", Math.abs(넣기.길이 - 6) < 0.15, 넣기.길이.toFixed(2) + "초");

  /* ---- 2) 함께 재생 ---- */
  const 재생 = await js("(async()=>{ CMP.seek(0); CMP.play(); const 차=[];" +
    " for(let i=0;i<24;i++){ await new Promise(r=>setTimeout(r,100));" +
    "  const [a,b]=CMP.C.items; if(i>=6) 차.push(Math.abs((a.v.currentTime+a.off)-(b.v.currentTime+b.off))); }" +
    " const 도는중=CMP.C.items.every(x=>!x.v.paused), T=CMP.C.T; CMP.pause();" +
    " await new Promise(r=>setTimeout(r,400));" +
    " const [a,b]=CMP.C.items;" +
    " return {도는중, T, 최대차:Math.max(...차), 멈춘뒤T:CMP.C.T," +
    "  장A:a.v.currentTime*a.fps, 장B:b.v.currentTime*b.fps, 멈춤:CMP.C.items.every(x=>x.v.paused)}; })()");
  console.log("\n=== 함께 재생 ===");
  console.log("  2.4초 재생 → 타임라인 " + 재생.T.toFixed(2) + "초, 두 영상의 차이 최대 "
              + (재생.최대차 * 1000).toFixed(0) + "ms");
  ok("두 영상이 함께 돈다", 재생.도는중 && 재생.T > 1.5, 재생.T.toFixed(2) + "초");
  ok("재생 중 두 영상의 차이가 두 장(83ms) 안쪽이다", 재생.최대차 < 0.083, (재생.최대차 * 1000).toFixed(0) + "ms");
  ok("멈추면 두 영상이 같은 장에 선다",
     재생.멈춤 && Math.floor(재생.장A) === Math.floor(재생.장B),
     "A " + 재생.장A.toFixed(2) + "장 · B " + 재생.장B.toFixed(2) + "장");

  /* ---- 3) 시작 시점 밀기 ---- */
  const 밀기 = await js("(async()=>{ const [a,b]=CMP.C.items; CMP.setOff(b,2); CMP.seek(3);" +
    " await new Promise(r=>setTimeout(r,400));" +
    " const r={길이:CMP.total(), A:a.v.currentTime, B:b.v.currentTime};" +
    " CMP.seek(1); await new Promise(r=>setTimeout(r,300));" +
    " r.밖=b.pane.classList.contains('out'); r.안=!a.pane.classList.contains('out');" +
    " CMP.nudge(b,-12); r.민뒤=b.off; CMP.setOff(b,0); return r; })()");
  console.log("\n=== 시작 시점 밀기 ===");
  ok("B 를 2초 밀면 전체 길이가 7초가 된다", Math.abs(밀기.길이 - 7) < 0.15, 밀기.길이.toFixed(2) + "초");
  ok("3초 지점에서 A 는 3초, B 는 1초를 보인다",
     Math.abs(밀기.A - 3) < 0.05 && Math.abs(밀기.B - 1) < 0.05,
     "A " + 밀기.A.toFixed(3) + " · B " + 밀기.B.toFixed(3));
  ok("B 가 아직 시작하지 않은 시점에는 그렇다고 알려준다", 밀기.밖 && 밀기.안);
  ok("12장 앞당기면 0.5초 당겨진다", Math.abs(밀기.민뒤 - 1.5) < 0.001, 밀기.민뒤 + "초");

  /* ---- 4) 글쇠 — 진짜 글쇠로 눌러본다 ---- */
  /* 처음 켜면 저장 폴더를 묻는 창이 뜬다 — 그 창이 떠 있는 동안은 글쇠가 그쪽 몫이다 */
  const 딴창 = await js("(async()=>{ await new Promise(r=>setTimeout(r,900));" +
    " const 떠있던=['dlg','guide','twinDlg'].filter(id=>{ const el=document.getElementById(id); return el && el.classList.contains('on'); });" +
    " closeDlg(null); if(typeof closeGuide==='function') closeGuide();" +
    " await new Promise(r=>setTimeout(r,200)); CMP.seek(1); return 떠있던; })()");
  if (딴창.length) console.log("  (떠 있던 창을 닫았습니다: " + 딴창.join(", ") + ")");
  const 누르기 = async (k) => {
    win.webContents.sendInputEvent({ type: "keyDown", keyCode: k });
    win.webContents.sendInputEvent({ type: "keyUp", keyCode: k });
    await 쉼(250);
  };
  win.focus(); win.webContents.focus();
  await 누르기("Right");
  const 한장 = await js("CMP.C.T");
  await 누르기("Space"); await 쉼(700);
  const 돈다 = await js("({도는중:CMP.C.playing, 뒤:(typeof pv!=='undefined' && !pv.paused)})");
  await 누르기("Space");
  await 누르기("2");
  const 크게 = await js("({크게:document.querySelectorAll('#cmpStage .cmpPane.solo').length," +
    " 보이는칸:[...document.querySelectorAll('#cmpStage .cmpPane')].filter(p=>p.offsetWidth>0).length})");
  await 누르기("2");
  console.log("\n=== 글쇠 ===");
  ok("→ 는 한 장 넘긴다", Math.abs(한장 - (1 + 1 / 24)) < 0.002, 한장.toFixed(4) + "초");
  ok("Space 로 재생된다", 돈다.도는중);
  ok("뒤쪽 재생기는 움직이지 않는다", !돈다.뒤);
  ok("숫자 2 는 B 칸만 크게 보여준다", 크게.크게 === 1 && 크게.보이는칸 === 1);

  /* ---- 5) 4개까지 · 칸 바꾸기 · 붙여넣은 글 ---- */
  const 넷 = await js("(async()=>{ CMP.addText(" + JSON.stringify(D + "\n" + A) + ");" +
    " await new Promise(r=>setTimeout(r,300));" + 준비 +
    " const 넷=CMP.C.items.length; await CMP.addPath(" + JSON.stringify(B) + ");" +
    " const 다섯=CMP.C.items.length;" +
    " const 둘째=CMP.C.items[1]; CMP.setOff(둘째,1);" +
    " await CMP.addPath(" + JSON.stringify(D) + ",{at:둘째});" + 준비 +
    " return {넷, 다섯, 바뀐이름:CMP.C.items[1].name, 물려받음:CMP.C.items[1].off," +
    "  장수:CMP.C.items.map(x=>x.fps), 칸:document.querySelectorAll('#cmpStage .cmpPane').length}; })()");
  console.log("\n=== 여러 개 ===");
  ok("붙여넣은 파일 위치 두 줄이 두 칸으로 들어온다", 넷.넷 === 4, 넷.넷 + "칸");
  ok("다섯 번째는 들어가지 않는다", 넷.다섯 === 4 && 넷.칸 === 4);
  ok("칸 위에 놓으면 그 칸만 바뀌고 밀어둔 시점을 물려받는다",
     넷.바뀐이름 === "C.mp4" && Math.abs(넷.물려받음 - 1) < 0.001, 넷.바뀐이름 + " · " + 넷.물려받음 + "초");
  ok("영상마다 제 초당 장수를 읽는다", 넷.장수.includes(24) && 넷.장수.includes(30), 넷.장수.join(","));

  /* ---- 6) 닫기 ---- */
  await 누르기("Escape");
  const 닫힘 = await js("!document.getElementById('cmp').classList.contains('on')");
  console.log("\n=== 닫기 ===");
  ok("Esc 로 닫힌다", 닫힘);

  console.log("\n---------------- 결과 ----------------");
  if (실패.length) {
    console.log(실패.length + "개 실패\n  · " + 실패.join("\n  · "));
    app.exit(1); return;
  }
  console.log("전부 통과");
  app.exit(0);
 } catch (e) { console.log("시험이 터졌습니다\n" + (e.stack || e)); app.exit(1); }
});
