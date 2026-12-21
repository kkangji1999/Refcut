/* 칸 끌기 확인 — 왼쪽 칸 · 가운데 경계를 실제로 끌어 본다 (확대 단계별)
   쓰는 법:  npx electron test/drag.e2e.js     (스크린샷은 test/_생성물/small/ 에 남는다) */
const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "_생성물");
const CLIP = path.join(OUT, "clip.mp4");
const SHOT = path.join(OUT, "drag");
const 시험방 = require("./_격리")(app, "drag");
const SAVE = path.join(시험방.저장, "결과");
require(path.join(ROOT, "main.js"));

const waitWindow = () => new Promise(res => {
  const t = setInterval(() => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); }
  }, 200);
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* 1920×1080 화면을 넷으로 나눈 창의 안쪽 크기 — 100% · 125% · 150% 배율, 그리고 반쪽 · 큰 창 */
const SIZES = (process.env.SIZES || "944x477,752x381,624x313,944x985,1560x940").split(",").map(s => s.split("x").map(Number));

app.whenReady().then(async () => {
  let fail = 0;
  const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
  try {
    fs.mkdirSync(SHOT, { recursive: true });
    if (!fs.existsSync(CLIP)) await require("./make-clip").make(CLIP, false);
    const win = await waitWindow();
    win.webContents.on("console-message", (_e, lvl, msg) => {
      if (lvl >= 2 && !/Content-Security-Policy/.test(msg)) console.log("  [화면 오류]", msg);
    });
    const js = (c) => win.webContents.executeJavaScript(c);
    await sleep(1000);
    await js(`localStorage.setItem("cg_outdir_asked","1"); $("dlg").classList.remove("on"); 1`);
    const 있음 = await js(`HIST.filter(j=>!j.archived).length`);
    if (!있음) {
      await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}});
        const FILE=${JSON.stringify(CLIP)}; const p=await window.CG.probe(FILE);
        S.queue=[{name:"clip.mp4", path:FILE, duration:p.duration, fps:p.fps, w:p.width, h:p.height,
                  size:p.size, type:"video/mp4", status:"wait"}];
        renderQueue(); await startRun(); return 1; })()`);
    } else await js(`loadJob(HIST.filter(j=>!j.archived)[0].id); 1`);
    await sleep(800);
    /* 칸 끌기 — 실제 마우스로 끌어 본다. 확대(zoom) 단계별로 */
    const 끌기 = async (sel, toX) => {
      const b = await js(`(()=>{const r=document.querySelector("${sel}").getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2, devicePixelRatio]})()`);
      const z = win.webContents.getZoomFactor();
      const P = (x) => Math.round(x * z);
      win.webContents.sendInputEvent({ type: "mouseMove", x: P(b[0]), y: P(b[1]) }); await sleep(60);
      win.webContents.sendInputEvent({ type: "mouseDown", x: P(b[0]), y: P(b[1]), button: "left", clickCount: 1 }); await sleep(60);
      for (let i = 1; i <= 8; i++) { const x = b[0] + (toX - b[0]) * i / 8;
        win.webContents.sendInputEvent({ type: "mouseMove", x: P(x), y: P(b[1]), button: "left" }); await sleep(40); }
      win.webContents.sendInputEvent({ type: "mouseUp", x: P(toX), y: P(b[1]), button: "left", clickCount: 1 }); await sleep(250);
    };
    const 상태 = () => js(`(()=>{
      const a=document.querySelector("aside").getBoundingClientRect().width;
      const cut=document.querySelector("#resBody > .pane:last-child")||$("grid").closest(".pane");
      const cw=cut.getBoundingClientRect().width, vw=$("vPane").getBoundingClientRect().width;
      const 넘침=[...document.querySelectorAll("main *")].filter(e=>{const c=getComputedStyle(e);
        return e.offsetParent && e.scrollWidth>e.clientWidth+1 && /(hidden|auto|scroll)/.test(c.overflowX) && c.textOverflow!=="ellipsis" && !e.matches("#grid,.jname,.jsub,#resTitle,.ioText,#ioText,#ioText *,select,input")}).map(e=>e.id||e.className).slice(0,6);
      const seg=[...document.querySelectorAll("#modeSw button")].map(b=>Math.round(b.getBoundingClientRect().height));
      const rb=$("resBody").getBoundingClientRect(), last=cut.getBoundingClientRect();
      const 빈칸=Math.round(rb.right-last.right);
      return {빈칸, 좁힘:document.querySelector(".wrap").classList.contains("좁힘"), W:innerWidth, aside:Math.round(a), video:Math.round(vw), cut:Math.round(cw), seg, 넘침};
    })()`);
    for (const lv of (process.env.ZOOMS || "0,1.5").split(",").map(Number)) {
      win.webContents.setZoomLevel(lv); win.setMinimumSize(200, 200); win.setContentSize(1560, 940); await sleep(500);
      await js(`localStorage.removeItem("cg_asideW"); localStorage.removeItem("cg_vpRatio"); location.reload(); 1`).catch(()=>{});
      await sleep(1800);
      win.webContents.setZoomLevel(lv); await sleep(500);
      await js(`localStorage.setItem("cg_outdir_asked","1"); $("dlg").classList.remove("on"); $("guide").classList.remove("on"); 사이드보이기(true); loadJob(HIST.filter(j=>!j.archived)[0].id); 1`);
      await sleep(900);
      /* 최신 기록처럼 제목이 아주 긴 영상 */
      await js(`$("vName").textContent="ATEEZ(에이티즈) - 'BAD' Official MV — 아주 긴 유튜브 제목이 붙은 영상 (4K 2160p 60fps).mp4"; 최소폭재기(); 1`);
      await sleep(200);
      const s0 = await 상태();
      await 끌기("#asideGrip", s0.aside + 200); const s1 = await 상태();
      ok(s1.aside > s0.aside + 40, `확대 ${lv}: 왼쪽 칸 넓히기 ${s0.aside} → ${s1.aside}`);
      await 끌기("#asideGrip", 100); const s2 = await 상태();
      ok(s2.aside < s1.aside, `확대 ${lv}: 왼쪽 칸 좁히기 ${s1.aside} → ${s2.aside}`);
      await 끌기("#colGrip", s2.W + 50); const s3 = await 상태();
      fs.writeFileSync(path.join(SHOT, `끌기_z${lv}_오른끝.png`), (await win.webContents.capturePage()).toPNG());
      ok(s3.넘침.length === 0 && Math.max(...s3.seg) < 40, `확대 ${lv}: 가운데 끝까지 오른쪽 — 컷칸 ${s3.cut} 분석단추 높이 ${s3.seg} 넘침 ${JSON.stringify(s3.넘침)}`);
      await 끌기("#colGrip", 0); const s4 = await 상태();
      fs.writeFileSync(path.join(SHOT, `끌기_z${lv}_왼끝.png`), (await win.webContents.capturePage()).toPNG());
      ok(s3.빈칸 <= 2 && s4.빈칸 <= 2, `확대 ${lv}: 양 끝까지 밀어도 오른쪽에 빈 곳 없음 (${s3.빈칸} · ${s4.빈칸}px)`);
      ok(s4.넘침.length === 0, `확대 ${lv}: 가운데 끝까지 왼쪽 — 영상칸 ${s4.video} 넘침 ${JSON.stringify(s4.넘침)}`);
      await 끌기("#asideGrip", 2000); const s5 = await 상태();
      fs.writeFileSync(path.join(SHOT, `끌기_z${lv}_왼쪽최대.png`), (await win.webContents.capturePage()).toPNG());
      ok(s5.넘침.length === 0 && Math.max(...s5.seg) < 40, `확대 ${lv}: 왼쪽 칸 최대 ${s5.aside} — 영상 ${s5.video} 컷 ${s5.cut} 넘침 ${JSON.stringify(s5.넘침)} 좁힘 ${s5.좁힘}`);
    }
  } catch (e) { console.log("  ✗ 예외", e); fail++; }
  console.log(fail ? "실패" : "모두 통과");
  app.exit(fail ? 1 : 0);
});
