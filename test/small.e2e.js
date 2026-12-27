/* 작은 창(화면 4분할) 확인 — 스크롤 없이 모든 단추가 보이는가
   쓰는 법:  npx electron test/small.e2e.js     (스크린샷은 test/_생성물/small/ 에 남는다) */
const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "_생성물");
const CLIP = path.join(OUT, "clip.mp4");
const SHOT = path.join(OUT, "small");
const 시험방 = require("./_격리")(app, "small");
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
    /* 보이는지 재는 단추들 — 하나라도 창 밖이거나 남에게 가려 잘리면 실패 */
    const 잴것 = ["#openFav","#openCmp","#openKeys",
      "#favVid","#saveVid","#cmpVid","#pPlay","#pPrev","#pNext","#pInfo","#pMute",
      "#setIn","#setOut","#clrIO","#ioSeq","#ioAudio","#ioClip","#grabStill","#pCopy","#markView","#fullKey","#infoKey",
      "[data-m=smart]","[data-m=start]","#nameSeg0","#nameSeg2","#nameReset","#updBtn","#sideBtn"];
    for (const [w, h] of SIZES) {
      for (const side of ["off", "on"]) {
        win.setMinimumSize(200, 200);
        win.setContentSize(w, h);
        await sleep(300);
        await js(`$("guide").classList.remove("on"); $("dlg").classList.remove("on"); 사이드보이기(${side === "on"}); 1`);
        await sleep(400);
        const r = await js(`(()=>{
          const W=innerWidth, H=innerHeight, bad=[];
          const 잴=${JSON.stringify(잴것)};
          for(const q of 잴){ const e=document.querySelector(q); if(!e){ bad.push(q+" 없음"); continue; }
            const b=e.getBoundingClientRect();
            /* 눈금 옆 글쇠 단추(Enter · Tab)는 자리가 모자라면 스스로 숨는다 — 같은 일을 하는 단추가 따로 있어 숨어도 된다 (12/27) */
            if(!b.width && (q==="#fullKey"||q==="#infoKey")) continue;
            if(!b.width){ bad.push(q+" 안 보임"); continue; }
            if(b.left<-1||b.top<-1||b.right>W+1||b.bottom>H+1){ bad.push(q+" 창 밖 "+[b.left,b.top,b.right,b.bottom].map(Math.round)); continue; }
            /* 잘림 — 부모 중 넘침을 자르는 칸 밖으로 나가 있으면 */
            let p=e.parentElement;
            while(p && p!==document.body){ const cs=getComputedStyle(p);
              if(/(hidden|auto|scroll)/.test(cs.overflowX+cs.overflowY)){ const pb=p.getBoundingClientRect();
                if(b.right>pb.right+1||b.bottom>pb.bottom+1||b.left<pb.left-1||b.top<pb.top-1){ bad.push(q+" 잘림 ("+(p.id||p.className)+")"); break; } }
              p=p.parentElement; }
          }
          const sc=[...document.querySelectorAll("main *")].filter(e=>{ const cs=getComputedStyle(e);
            return e.offsetParent && (e.scrollWidth>e.clientWidth+2 && /(auto|scroll)/.test(cs.overflowX)) }).map(e=>"가로스크롤:"+(e.id||e.className));
          return {W,H,bad,sc, page: document.documentElement.scrollHeight>H+1 || document.documentElement.scrollWidth>W+1};
        })()`);
        const 이름 = `${w}x${h}_side-${side}`;
        const im = await win.webContents.capturePage();
        fs.writeFileSync(path.join(SHOT, 이름 + ".png"), im.toPNG());
        ok(!r.page && !r.bad.length && !r.sc.length, `${이름} (${r.W}×${r.H}) ` + [...r.bad, ...r.sc].join(" · "));
      }
    }
    /* 다른 큰 화면들도 작은 창에서 찍어 둔다 (눈으로 본다) */
    for (const [w, h] of [[752,381],[624,313]]) {
      win.setContentSize(w, h); await sleep(300);
      for (const [n, open, close] of [
        ["보관함", `$("openFav").click()`, `$("archive").classList.remove("on")`],
        ["비교", `$("openCmp").click()`, `document.getElementById("cmp").classList.remove("on")`],
        ["크게보기", `큰기록열기()`, `큰기록닫기()`],
        ["단축키", `$("openKeys").click()`, `$("howto").classList.remove("on")`]]) {
        await js(`${open}; 1`); await sleep(500);
        const im = await win.webContents.capturePage();
        fs.writeFileSync(path.join(SHOT, `${w}x${h}_${n}.png`), im.toPNG());
        await js(`${close}; 1`); await sleep(200);
      }
    }
  } catch (e) { console.log("  ✗ 예외", e); fail++; }
  console.log(fail ? `\n실패 ${fail}` : "\n모두 통과");
  app.exit(fail ? 1 : 0);
});
