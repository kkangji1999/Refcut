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
  await 누르기("F");
  const 한장 = await js("CMP.C.T");
  await 누르기("Right");
  const 일초 = await js("CMP.C.T");
  await 누르기("D"); await 누르기("Left");
  const 되돌림 = await js("CMP.C.T");
  /* Space 를 누른 채 끌면(확대한 화면 옮기기) 재생되지 않는다 — 12/28 */
  win.webContents.sendInputEvent({ type: "keyDown", keyCode: "Space" }); await 쉼(80);
  await js("window.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
  win.webContents.sendInputEvent({ type: "keyUp", keyCode: "Space" }); await 쉼(200);
  const 끌고 = await js("CMP.C.playing");
  win.webContents.sendInputEvent({ type: "keyDown", keyCode: "Space" }); await 쉼(600);
  win.webContents.sendInputEvent({ type: "keyUp", keyCode: "Space" }); await 쉼(200);
  const 오래 = await js("CMP.C.playing");
  await 누르기("Space"); await 쉼(700);
  const 돈다 = await js("({도는중:CMP.C.playing, 뒤:(typeof pv!=='undefined' && !pv.paused)})");
  await 누르기("Space");
  await 누르기("2");
  const 크게 = await js("({크게:document.querySelectorAll('#cmpStage .cmpPane.solo').length," +
    " 보이는칸:[...document.querySelectorAll('#cmpStage .cmpPane')].filter(p=>p.offsetWidth>0).length})");
  await 누르기("2");
  console.log("\n=== 글쇠 ===");
  ok("F 는 한 장 넘긴다", Math.abs(한장 - (1 + 1 / 24)) < 0.002, 한장.toFixed(4) + "초");
  ok("→ 는 1초 넘긴다", Math.abs(일초 - (2 + 1 / 24)) < 0.002, 일초.toFixed(4) + "초");
  ok("D · ← 로 제자리에 돌아온다", Math.abs(되돌림 - 1) < 0.002, 되돌림.toFixed(4) + "초");
  ok("Space 를 누른 채 끌거나 오래 누르면 재생되지 않는다", !끌고 && !오래);
  ok("Space 로 재생된다", 돈다.도는중);
  ok("뒤쪽 재생기는 움직이지 않는다", !돈다.뒤);
  ok("숫자 2 는 B 칸만 크게 보여준다", 크게.크게 === 1 && 크게.보이는칸 === 1);

  /* ---- 4-1) 칸 위에 놓아도 · 겹쳐 둔 채 놓아도 새 칸으로 들어간다 (12/1 — 놓으면 덮여 사라졌다) ---- */
  const 놓기 = await js("(async()=>{ const 놓아=(el,p)=>{ const dt=new DataTransfer(); dt.setData('text/plain',p);" +
    "  el.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true})); };" +
    " const 첫=CMP.C.items[0]; CMP.view('side'); 놓아(첫.pane," + JSON.stringify(D) + ");" +
    " await new Promise(r=>setTimeout(r,300));" + 준비 +
    " const r={나란히:CMP.C.items.length, 첫그대로:CMP.C.items[0]===첫 && 첫.name==='A.mp4'};" +
    " CMP.view('mix'); 놓아(첫.pane," + JSON.stringify(D) + "); await new Promise(r=>setTimeout(r,300));" + 준비 +
    " r.겹침=CMP.C.items.length; r.새것맨위=CMP.layers().slice(-1)[0]===CMP.C.items[3];" +
    " while(CMP.C.items.length>2) CMP.remove(CMP.C.items[2]); CMP.view('side'); return r; })()");
  console.log("\n=== 놓기 ===");
  ok("나란히 볼 때 칸 위에 놓아도 그 칸을 바꾸지 않고 새 칸으로 들어간다", 놓기.나란히 === 3 && 놓기.첫그대로);
  ok("겹쳐 볼 때 놓아도 새 칸으로 들어가고 맨 위에 얹힌다", 놓기.겹침 === 4 && 놓기.새것맨위);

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

  /* ---- 5-1) 겹쳐 보기 · 차이 · 소리 ---- */
  const 겹 = await js("(async()=>{ const 칸=()=>[...document.querySelectorAll('#cmpStage .cmpPane')];" +
    " const 자리=()=>칸().map(p=>{ const r=p.getBoundingClientRect(); return [r.left,r.top,r.width,r.height].map(Math.round).join(','); });" +
    " const r={}; CMP.view('mix'); await new Promise(r=>setTimeout(r,200));" +
    " r.포갬=new Set(자리()).size===1; r.옅기=CMP.C.items.map(x=>+getComputedStyle(x.v).opacity);" +
    " CMP.view('diff'); await new Promise(r=>setTimeout(r,200));" +
    " r.섞기=CMP.C.items.map(x=>getComputedStyle(x.v).mixBlendMode); r.차이옅기=CMP.C.items.map(x=>+getComputedStyle(x.v).opacity);" +
    /* 겹친 순서 — 맨 위로 · 100% · 눈 끄기 */
    " CMP.view('mix'); const I=CMP.C.items, 옅=x=>+getComputedStyle(x.v).opacity, 층=x=>+x.v.style.zIndex;" +
    " r.판=document.querySelectorAll('#cmpLayers .cmpLyRow').length;" +
    " CMP.toTop(I[0]); r.맨위=층(I[0])===4 && 옅(I[0])===0.5 && 옅(I[1])===1;" +
    " r.판첫줄=document.querySelector('#cmpLayers .cmpLyRow .cmpChip').textContent;" +
    " CMP.alpha(1); r.백=I.map(옅);" +
    " CMP.eye(I[0]); r.끔=옅(I[0])===0 && document.querySelector('#cmpLayers .cmpLyRow.hid')!==null;" +
    " CMP.eye(I[0]); CMP.alpha(0.5); r.되돌림=옅(I[0])===0.5;" +
    " CMP.view('side'); await new Promise(r=>setTimeout(r,200)); r.다시=new Set(자리()).size;" +
    " r.나란히옅기=I.map(옅);" +
    " const [a,b]=CMP.C.items; r.처음=CMP.C.items.map(x=>x.snd);" +
    " CMP.sound(b); r.둘다=[!a.v.muted,!b.v.muted];" +
    " r.단추=[a,b].map(x=>x.pane.querySelector('.au').textContent);" +
    " r.단추보임=[a,b].every(x=>x.pane.querySelector('.au').offsetWidth>0);" +
    " CMP.sound(a); r.B만=[!a.v.muted,!b.v.muted]; r.꺼진단추=a.pane.querySelector('.au').textContent;" +
    " CMP.sound(a); CMP.sound(b); return r; })()");
  console.log("\n=== 겹쳐 보기 · 소리 ===");
  ok("겹쳐 보기는 모든 칸을 한자리에 포갠다", 겹.포갬);
  ok("둘째 칸은 50% 로 얹힌다", Math.abs(겹.옅기[0] - 1) < 0.01 && Math.abs(겹.옅기[1] - 0.5) < 0.01,
     겹.옅기.map((x) => x.toFixed(2)).join(","));
  ok("차이 보기는 위 칸을 difference 로 섞는다",
     겹.섞기[0] === "normal" && 겹.섞기.slice(1).every((x) => x === "difference") && 겹.차이옅기.every((x) => x === 1),
     겹.섞기.join(","));
  ok("겹쳐 볼 때 [겹친 순서] 판에 영상마다 한 줄씩 뜬다", 겹.판 === 4, 겹.판 + "줄");
  ok("맨 위로 올리면 그 영상이 가장 위에 쌓이고 50% 로, 새 맨 아래는 100% 로 보인다", 겹.맨위);
  ok("판의 첫 줄이 맨 위 영상(A)이다", 겹.판첫줄 === "A", 겹.판첫줄);
  ok("100% 로 바꾸면 모두 불투명하다", 겹.백.every((x) => x === 1), 겹.백.join(","));
  ok("눈을 끄면 그 영상이 사라지고 판에 꺼짐으로 표시된다", 겹.끔);
  ok("눈을 다시 켜고 50% 로 돌리면 원래대로", 겹.되돌림);
  ok("나란히로 돌아오면 칸이 다시 흩어진다", 겹.다시 === 4, 겹.다시 + "자리");
  ok("나란히에서는 숨김 · 옅기가 남지 않는다", 겹.나란히옅기.every((x) => x === 1), 겹.나란히옅기.join(","));
  ok("처음에는 첫 영상만 소리가 켜져 있다", 겹.처음[0] === true && 겹.처음.slice(1).every((x) => !x), 겹.처음.join(","));
  ok("소리를 양쪽 다 켤 수 있다", 겹.둘다[0] && 겹.둘다[1]);
  ok("소리 단추가 마우스를 올리지 않아도 보이고 켜짐을 적는다",
     겹.단추보임 && 겹.단추.every((t) => /🔊 소리 켜짐/.test(t)), 겹.단추.join(" / "));
  ok("한쪽만 끌 수 있고 단추가 꺼짐으로 바뀐다", !겹.B만[0] && 겹.B만[1] && /🔇 소리 꺼짐/.test(겹.꺼진단추), 겹.꺼진단추);

  /* ---- 5-2) Tab 영상 정보 · 보기 단추 ---- */
  await 누르기("Tab"); await 쉼(1500);
  const 정보 = await js("(()=>{ const d=[...document.querySelectorAll('#cmpStage .cmpDetail')];" +
    " const r={보임:d.filter(x=>x.offsetWidth>0).length, 글:d[0].textContent};" +
    " document.querySelector('#cmpView [data-v=diff]').click(); r.차이=CMP.C.view;" +
    " r.켜진단추=[...document.querySelectorAll('#cmpView .on')].map(b=>b.dataset.v).join(',');" +
    " document.querySelector('#cmpView [data-v=side]').click(); r.나란히=CMP.C.view; return r; })()");
  await 누르기("Tab");
  const 정보닫힘 = await js("[...document.querySelectorAll('#cmpStage .cmpDetail')].filter(x=>x.offsetWidth>0).length");
  console.log("\n=== 영상 정보 · 보기 단추 ===");
  ok("Tab 을 누르면 칸마다 영상 정보가 뜬다", 정보.보임 === 4, 정보.보임 + "칸");
  ok("정보에 해상도와 코덱이 적힌다", /640×360/.test(정보.글) && /h264/.test(정보.글), 정보.글.slice(0, 90));
  ok("Tab 을 다시 누르면 닫힌다", 정보닫힘 === 0);
  ok("[차이] 단추로 곧바로 차이 보기가 된다", 정보.차이 === "diff" && 정보.켜진단추 === "diff" && 정보.나란히 === "side");

  /* ---- 5-3) 영상으로 내보내기 ---- */
  const 낼곳 = path.join(OUT, "내보내기");
  fs.rmSync(낼곳, { recursive: true, force: true });
  const 냄 = await js("(async()=>{ const 곳=" + JSON.stringify(낼곳.split(path.sep).join("/")) + ";" +
    " while(CMP.C.items.length>2) CMP.remove(CMP.C.items[2]);" +
    " CMP.setOff(CMP.C.items[1],1); CMP.C.inP=1.5; CMP.C.outP=3.5;" +
    " const r={}; r.구간=await CMP.exportNow({name:'겹침 구간', dir:곳, range:true, view:'mix'});" +
    " r.전체=await CMP.exportNow({name:'나란히:전체', dir:곳, range:false, view:'side'});" +
    " r.차이=await CMP.exportNow({name:'차이', dir:곳, range:true, view:'diff'});" +
    /* 맨 위를 숨기고 100% 로 — 남은 영상만 그대로 나와야 한다 */
    " const 위=CMP.layers().slice(-1)[0]; CMP.eye(위); CMP.alpha(1);" +
    " r.숨김=await CMP.exportNow({name:'숨김', dir:곳, range:true, view:'mix'});" +
    " r.표없이=await CMP.exportNow({name:'표없이', dir:곳, range:true, view:'side', label:false});" +
    " CMP.eye(위); CMP.alpha(0.5);" +
    " r.길이=CMP.total(); CMP.C.inP=CMP.C.outP=null; return r; })()");
  const 속 = (f) => {
    let t = "";
    try { execFileSync(FF, ["-hide_banner", "-i", f], { stdio: ["ignore", "ignore", "pipe"] }); }
    catch (x) { t = String(x.stderr || ""); }
    const d = t.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/), s = t.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
    return { 길이: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : 0,
             크기: s ? s[1] + "x" + s[2] : "", 소리: /Audio:/.test(t) };
  };
  console.log("\n=== 내보내기 ===");
  for (const [이름, 길이, 크기, 파일] of [["구간", 2, "640x360", "겹침 구간.mp4"],
       ["전체", 냄.길이, "1280x360", "나란히_전체.mp4"], ["차이", 2, "640x360", "차이.mp4"],
       ["숨김", 2, "640x360", "숨김.mp4"]]) {
    const r = 냄[이름];
    if (!r || !r.ok) { ok(이름 + " 내보내기", false, (r && r.error) || "응답 없음"); continue; }
    const p = 속(r.path);
    ok(이름 + " — 정한 이름으로, 그 길이와 크기로 나온다",
       path.basename(r.path) === 파일 && Math.abs(p.길이 - 길이) < 0.2 && p.크기 === 크기 && p.소리,
       path.basename(r.path) + " · " + p.길이.toFixed(2) + "초 · " + p.크기 + (p.소리 ? " · 소리" : " · 소리 없음"));
  }

  /* 12/28 — 영상마다 이름표가 박히고, 용량은 원본들의 속도 × 1.5 를 넘지 않게 묶인다 */
  const 표 = (k) => (냄[k] && 냄[k].labels) || 0;
  ok("나란히 · 겹쳐 보기 · 차이 — 보이는 영상마다 이름표가 들어간다", 표("전체") === 2 && 표("구간") === 2 && 표("차이") === 2,
     [표("전체"), 표("구간"), 표("차이")].join(","));
  ok("숨긴 영상의 이름표는 빠지고, 이름표를 끄면 하나도 안 들어간다", 표("숨김") === 1 && 냄.표없이 && 냄.표없이.ok && 표("표없이") === 0,
     표("숨김") + " · " + 표("표없이"));
  ok("용량 천장이 걸린다 (원본들의 속도를 읽었다)", 냄.전체 && 냄.전체.maxrate >= 3000 && 냄.전체.size * 8 / 1000 / 냄.길이 < 냄.전체.maxrate * 1.25 + 300,
     냄.전체 && (냄.전체.maxrate + "k 천장 · 실제 " + Math.round(냄.전체.size * 8 / 1000 / 냄.길이) + "k"));

  /* ---- 5-4) 추출 기록 · 즐겨찾기에서 보내기 ---- */
  const 보냄 = await js("(async()=>{ while(CMP.C.items.length) CMP.remove(CMP.C.items[0]); CMP.close();" +
    " await sendToCompare([{path:" + JSON.stringify(A) + ",name:'가'},{path:" + JSON.stringify(A) + "}," +
    "{path:" + JSON.stringify(B) + "},{path:" + JSON.stringify(path.join(OUT, "없는파일.mp4")) + "}]);" + 준비 +
    " const r={켜짐:document.getElementById('cmp').classList.contains('on'), 칸:CMP.C.items.length," +
    "  이름:CMP.C.items.map(x=>x.name).join(','), 상태:CMP.C.items.map(x=>x.state).join(',')};" +
    " await sendToCompare([{path:" + JSON.stringify(B) + "}]); r.또=CMP.C.items.length; return r; })()");
  console.log("\n=== 비교 재생으로 보내기 ===");
  ok("보내면 비교 재생이 열리고 영상이 올라간다", 보냄.켜짐 && 보냄.상태 === "ready,ready", 보냄.상태);
  ok("같은 영상은 한 번만, 없는 파일은 빼고 올린다", 보냄.칸 === 2 && 보냄.이름 === "가,B.mp4", 보냄.이름);
  ok("이미 올라간 영상은 또 넣지 않는다", 보냄.또 === 2);

  /* ---- 5-5) 크게 확대 · 끊긴 영상 다시 열기 · ✕ 로 빼기 (12/28) ----
     Ctrl+휠로 10배쯤 확대하면 그래픽 쪽이 죽어 영상이 모두 "이 형식은 재생하지 못했습니다" 로 까맣게 떨어졌다.
     · 확대해도 영상은 칸보다 커지지 않고(보이는 부분만 잘라 그린다), 중간 면을 거치게 필터가 걸린다
     · 잘 나오던 영상이 끊기면 사본을 만들거나 실패로 두지 않고, 같은 것을 다시 열어 보던 자리로 돌아온다
     · 칸 오른쪽 위에 ✕ 가 늘 보이고, 누르면 그 영상이 빠진다 */
  let 죽음 = 0; app.on("child-process-gone", () => 죽음++);
  const 확대 = await js("(async()=>{ CMP.view('side'); CMP.seek(1); CMP.play();" +
    " const p=CMP.C.items[0].pane, r=p.getBoundingClientRect();" +
    " for(let i=0;i<30;i++){ p.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:true,deltaY:-100," +
    "   clientX:r.left+r.width*0.3,clientY:r.top+r.height*0.4})); await new Promise(r=>setTimeout(r,30)); }" +
    " await new Promise(r=>setTimeout(r,1500));" +
    " const out={배율:CMP.C.z.s, 칸안:CMP.C.items.every(x=>{ const a=x.v.getBoundingClientRect(), b=x.pane.getBoundingClientRect();" +
    "   return a.width<=b.width+1 && a.height<=b.height+1 && a.left>=b.left-1 && a.top>=b.top-1; })," +
    "  필터:CMP.C.items.every(x=>/brightness/.test(x.v.style.filter)), 키움:CMP.C.items.some(x=>x.v.style.transform)," +
    "  상태:CMP.C.items.map(x=>x.state).join(',')};" +
    " for(let i=0;i<40;i++) p.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:100,clientX:r.left+50,clientY:r.top+50}));" +
    " out.풀림=CMP.C.z.s===1 && CMP.C.items.every(x=>!x.v.style.filter && !x.v.style.objectViewBox && !x.v.style.width); return out; })()");
  console.log("\n=== 크게 확대 ===");
  ok("16배까지 확대해도 영상이 칸보다 커지지 않는다 (통째로 키우지 않는다)", 확대.배율 === 16 && 확대.칸안 && !확대.키움, "배율 " + 확대.배율);
  ok("확대한 동안에는 중간 면을 거치게 필터가 걸린다", 확대.필터);
  ok("확대해도 그래픽 쪽이 죽지 않고 영상이 그대로 나온다", 죽음 === 0 && 확대.상태 === "ready,ready", 확대.상태 + " · 죽음 " + 죽음);
  ok("끝까지 줄이면 원래대로 돌아온다", 확대.풀림);

  const 끊김 = await js("(async()=>{ CMP.seek(2); CMP.play(); await new Promise(r=>setTimeout(r,400));" +
    " const 전=CMP.C.T; for(const x of CMP.C.items) x.v.dispatchEvent(new Event('error'));" +
    " const 직후=CMP.C.items.map(x=>x.state+':'+x.msg).join(' / ');" + 준비 + " await new Promise(r=>setTimeout(r,500));" +
    " return {직후, 상태:CMP.C.items.map(x=>x.state).join(','), 사본:CMP.C.items.some(x=>x.tried)," +
    "  도는중:CMP.C.playing && CMP.C.items.every(x=>!x.v.paused), T:CMP.C.T, 전}; })()");
  console.log("\n=== 끊긴 영상 다시 열기 ===");
  ok("잘 나오던 영상이 끊기면 실패로 두지 않고 다시 연다", /다시 여는 중/.test(끊김.직후) && 끊김.상태 === "ready,ready" && !끊김.사본, 끊김.직후 + " → " + 끊김.상태);
  ok("다시 열리면 보던 자리에서 이어서 재생된다", 끊김.도는중 && 끊김.T >= 끊김.전 - 0.2 && 끊김.T < 끊김.전 + 3, 끊김.전.toFixed(2) + " → " + 끊김.T.toFixed(2));

  const 엑스 = await js("(()=>{ CMP.pause(); const p=CMP.C.items[1].pane, b=p.querySelector('.cmpX'), r=b.getBoundingClientRect(), pr=p.getBoundingClientRect();" +
    " const 보임=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b;" +
    " const 안겹침=(()=>{ const i=p.querySelector('.cmpInfo').getBoundingClientRect(); return i.right<=r.left; })();" +
    " b.click(); return {보임, 안겹침, 오른쪽위:pr.right-r.right<16 && r.top-pr.top<16, 남음:CMP.C.items.map(x=>x.name).join(',')}; })()");
  const 판엑스 = await js("(async()=>{ await CMP.addPath(" + JSON.stringify(B) + ");" + 준비 + " CMP.view('mix');" +
    " const 줄=document.querySelectorAll('#cmpLayers .cmpLyRow'); const 단추=줄[0].querySelector('.x');" +
    " const r={줄:줄.length, 있음:!!단추}; if(단추) 단추.click(); r.남음=CMP.C.items.length; CMP.view('side'); return r; })()");
  console.log("\n=== ✕ 로 빼기 ===");
  ok("칸 오른쪽 위에 ✕ 가 마우스를 올리지 않아도 보인다", 엑스.보임 && 엑스.오른쪽위 && 엑스.안겹침);
  ok("✕ 를 누르면 그 영상만 빠진다", 엑스.남음 === "가", 엑스.남음);
  ok("겹쳐 볼 때는 [겹친 순서] 판의 줄마다 ✕ 가 있고, 누르면 빠진다", 판엑스.줄 === 2 && 판엑스.있음 && 판엑스.남음 === 1);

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
