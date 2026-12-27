/* 작업실 — 데이터가 하나도 없는 컴퓨터(동료 컴퓨터)에서도 열리고, 모든 칸이 오류 없이 빈 안내를 보이는가.
   그리고 예전 데이터(E:\REF)가 있는 컴퓨터에서는 그대로 열리는가.   쓰는 법: npx electron test/workroom.e2e.js */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs");
const OUT = path.join(__dirname, "_생성물"), SHOT = path.join(OUT, "workroom");
const 시험방 = require("./_격리")(app, "workroom");
const SAVE = path.join(시험방.저장, "결과");
require(path.join(__dirname, "..", "main.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitWindow = () => new Promise(res => { const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0];
  if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200); });

app.whenReady().then(async () => {
  let fail = 0; const ok = (c, m, x) => { console.log((c ? "  ✓ " : "  ✗ ") + m + (c || x == null ? "" : "  → " + JSON.stringify(x))); if (!c) fail++; };
  try {
    fs.mkdirSync(SHOT, { recursive: true });
    fs.rmSync(path.join(SAVE, "작업실"), { recursive: true, force: true });   // 시험방 안의 것만 — 앞 실행에서 넣은 영상을 비운다
    const win = await waitWindow(); const js = c => win.webContents.executeJavaScript(c);
    const errs = []; win.webContents.on("console-message", (_e, lvl, msg) => { if (lvl >= 3 && !/Content-Security-Policy/.test(msg)) errs.push(msg); });
    win.setContentSize(1500, 900);
    const 준비 = async (own) => {
      await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.setItem("cg_guide","off");
        ${own ? `localStorage.setItem("reflib_own","1")` : `localStorage.removeItem("reflib_own")`}; localStorage.removeItem("reflib_path"); localStorage.removeItem("reflib_detw"); localStorage.removeItem("reflib_stage"); 1`);
      await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}}); return 1 })()`);
      win.webContents.reload(); await sleep(2500);
      await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    };
    const 돌기 = async (tag) => {
      const tabs = await js(`[...document.querySelectorAll("#reflib .rl-tab")].map(b=>b.dataset.sec)`);
      for (const t of tabs) {
        const segs = await js(`(()=>{ REFLIB.go(${JSON.stringify(t)},0); return document.querySelectorAll("#reflib .rl-seg").length||1 })()`);
        for (let g = 0; g < segs; g++) {
          errs.length = 0;
          await js(`REFLIB.go(${JSON.stringify(t)},${g}); 1`); await sleep(450);
          const txt = await js(`document.querySelector("#reflib .rl-main").innerText.trim().slice(0,60).replace(/\\s+/g," ")`);
          ok(errs.length === 0 && txt.length > 0, `${tag} · ${t}/${g}: "${txt}"${errs.length ? " 오류: " + errs[0].slice(0, 120) : ""}`);
          if (g === 0) fs.writeFileSync(path.join(SHOT, `${tag}_${t}.png`), (await win.webContents.capturePage()).toPNG());
        }
      }
    };
    /* ① 빈 작업실 */
    await 준비(true);
    ok(await js(`!document.getElementById("openRef").hidden && /작업실/.test(document.getElementById("openRef").textContent)`), "머리 줄에 [작업실] 단추가 보인다 (데이터 파일이 없어도)");
    errs.length = 0;
    await js(`REFLIB.open()`); await sleep(900);
    ok(await js(`document.getElementById("reflib").classList.contains("on")`) && !errs.length, "빈 작업실이 열린다" + (errs[0] ? " 오류: " + errs[0].slice(0, 160) : ""));
    ok(await js(`REFLIB.data.ref.length===0`), "데이터는 비어 있다 (남의 데이터가 섞이지 않는다)");
    await 돌기("빈");
    /* ①-2 탭 구성 · 영상 넣기 */
    const tabs = await js(`[...document.querySelectorAll("#reflib .rl-tab")].map(b=>b.querySelector("span").textContent.trim())`);
    ok(JSON.stringify(tabs) === JSON.stringify(["REF 보관함","광고 구조 분석","트리트","톤","그래픽","트랜지션 클립","원테이크 클립"]), "탭: " + tabs.join(" · "));
    ok(await js(`REFLIB.go("ref",0), !!document.querySelector('#reflib .rl-main [data-act="add"]') && getComputedStyle(document.querySelector('#reflib .rl-top [data-act="add"]')).display!=="none"`), "[＋ 영상 넣기] 단추가 위 줄과 빈 화면에 있다");
    ok(await js(`REFLIB.go("plan",0), getComputedStyle(document.querySelector('#reflib .rl-top [data-act="add"]')).display==="none" && (REFLIB.go("ad",1), getComputedStyle(document.querySelector('#reflib .rl-top [data-act="add"]')).display==="none") && (REFLIB.go("ref",0), true)`), "위 줄의 [＋ 영상 넣기] 는 「REF 보관함」 탭에서만 보인다");
    const CLIP = path.join(OUT, "clip.mp4");
    if (!fs.existsSync(CLIP)) await require("./make-clip").make(CLIP, false);
    const n = await js(`REFLIB.addVideos([{path:${JSON.stringify(CLIP)}}])`); await sleep(600);
    const c = await js(`(()=>{ const r=REFLIB.data.ref[0]||{}; const card=document.querySelector("#reflib .rl-card");
      return {n:REFLIB.data.ref.length, dur:r.dur, poster:(r.poster||"").slice(0,22), card:!!card, img:!!(card&&card.querySelector("img")), src:!!(card&&card.querySelector("img")&&/^file:/.test(card.querySelector("img").src)), w:card&&card.querySelector("img")?card.querySelector("img").naturalWidth:0, t:card?card.querySelector(".rl-t").textContent:""} })()`);
    ok(n === 1 && c.n === 1 && c.dur > 0 && /^_그림\//.test(c.poster) && c.card && c.img && c.src && c.w >= 300, `영상을 넣으면 카드가 생긴다 — "${c.t}" ${c.dur}초, 그림은 작업실 「_그림」 폴더에 (${c.w}px)`);
    const file = path.join(SAVE, "작업실", "작업실 데이터.json");
    ok(fs.existsSync(file) && JSON.parse(fs.readFileSync(file, "utf8")).ref.length === 1, "저장 폴더\\작업실 에 데이터 파일이 생겼다");
    ok(await js(`REFLIB.addVideos([{path:${JSON.stringify(CLIP)}}])`) === 0 && await js(`REFLIB.data.ref.length`) === 1, "같은 영상을 또 넣으면 건너뛴다");
    /* 메인 화면의 [작업실로] — 12/27 부터 묻지 않고 「REF 보관함」에 바로 담는다 (이미 있으면 그대로) */
    { ok(await js(`(()=>{ const a=[...document.querySelectorAll("#vPane .lbActs .mini")].map(b=>b.id); return a.indexOf("roomVid")===a.indexOf("cmpVid")+1 && a.indexOf("prVid")===a.indexOf("roomVid")+1 })()`), "메인 화면 영상 단추 줄 — [비교] 와 [코덱] 사이에 [작업실로]");
      const CLIP2 = path.join(OUT, "clip_소리.mp4"); if (!fs.existsSync(CLIP2)) fs.copyFileSync(CLIP, CLIP2);
      await js(`REFLIB.close(); S.playSrc=${JSON.stringify(CLIP2)}; document.getElementById("roomVid").click(); 1`); await sleep(2500);
      const d = await js(`({dlg:document.getElementById("dlg").classList.contains("on"), room:document.getElementById("reflib").classList.contains("on"), n:REFLIB.data.ref.length, toast:document.getElementById("toast").textContent, sec:(REFLIB.data.ref.find(r=>/clip_소리/.test(r.src))||{}).id||""})`);
      ok(!d.dlg && !d.room && d.n === 2 && !!d.sec && /REF 보관함/.test(d.toast), "[작업실로] — 아무것도 묻지 않고 「REF 보관함」에 바로 담긴다 (화면은 그대로) " + JSON.stringify(d));
      await js(`document.getElementById("roomVid").click(); 1`); await sleep(900);
      ok(await js(`REFLIB.data.ref.length===2 && /이미/.test(document.getElementById("toast").textContent) && !document.getElementById("dlg").classList.contains("on")`), "같은 영상을 또 보내면 「이미 있다」고만 알린다");
      /* 뒤 시험이 영상 한 편을 기준으로 하니, 방금 담은 것은 카드의 ✕ 로 다시 뺀다 */
      await js(`(async()=>{ S.playSrc=null; await REFLIB.open(); REFLIB.go("ref",0); return 1 })()`); await sleep(700);
      await js(`(()=>{ const i=REFLIB.list.findIndex(r=>/clip_소리/.test(r.src)); document.querySelectorAll("#reflib .rl-card")[i].querySelector(".rl-del").click(); return i })()`); await sleep(500);
      await js(`document.querySelector('#dlg .choiceBtn[data-k="y"]').click(); 1`); await sleep(800);
      ok(await js(`REFLIB.data.ref.length`) === 1 && fs.existsSync(CLIP2), "담은 영상을 다시 빼면 한 편으로 돌아온다"); }
    errs.length = 0;
    await js(`document.querySelector("#reflib .rl-card").click(); 1`); await sleep(1200);
    const d = await js(`(()=>{ const v=document.querySelector("#reflib .rl-det video"); return {v:!!v, rs:v?v.readyState:0, err:v&&v.error?v.error.code:0} })()`);
    ok(d.v && d.rs >= 1 && !d.err && !errs.length, `카드를 누르면 오른쪽에 영상이 열린다 (readyState ${d.rs})` + (errs[0] ? " 오류: " + errs[0].slice(0, 140) : ""));
    fs.writeFileSync(path.join(SHOT, "넣기_열림.png"), (await win.webContents.capturePage()).toPNG());
    /* 보기 창 — 제목은 제 줄을 따로 쓰고(단추에 묻히지 않는다), 영상 귀퉁이를 끌어 크기를 바꾼다 (12/27) */
    const hd = await js(`(()=>{ const R=document.getElementById("reflib"), n=R.querySelector(".rl-dtop .rl-dname").getBoundingClientRect(), a=R.querySelector(".rl-dacts").getBoundingClientRect(), d=R.querySelector(".rl-det").getBoundingClientRect(), g=R.querySelector(".rl-dv .rl-grip").getBoundingClientRect(), st=R.querySelector(".rl-stage");
      return { nameW:n.width, detW:d.width, under:a.top>=n.bottom-1, btns:R.querySelectorAll(".rl-dacts .rl-btn").length, gx:g.left+8, gy:g.bottom-8, w:d.width, h:st.offsetHeight }; })()`);
    ok(hd.under && hd.nameW > hd.detW - 160 && hd.btns >= 3, "보기 창의 제목은 한 줄을 통째로 쓰고, 단추는 그 아랫줄에 있다", hd);
    const wc0 = win.webContents, mx = Math.round(hd.gx), my = Math.round(hd.gy);
    wc0.sendInputEvent({ type: "mouseDown", x: mx, y: my, button: "left", clickCount: 1 }); await sleep(60);
    wc0.sendInputEvent({ type: "mouseMove", x: mx - 60, y: my + 20, button: "left", modifiers: ["leftButtonDown"] }); await sleep(60);
    wc0.sendInputEvent({ type: "mouseMove", x: mx - 120, y: my + 40, button: "left", modifiers: ["leftButtonDown"] }); await sleep(120);
    wc0.sendInputEvent({ type: "mouseUp", x: mx - 120, y: my + 40, button: "left", clickCount: 1 }); await sleep(120);
    const hd2 = await js(`(()=>{ const R=document.getElementById("reflib"); return { w:R.querySelector(".rl-det").getBoundingClientRect().width, h:R.querySelector(".rl-stage").offsetHeight, drag:R.classList.contains("gdrag"), v:!!R.querySelector(".rl-det video") }; })()`);
    ok(hd2.w > hd.w + 60 && hd2.h > hd.h + 20 && !hd2.drag && hd2.v, "영상 귀퉁이를 끌면 영상이 커진다 (왼쪽 · 아래로 끈 만큼)", [hd, hd2]);
    fs.writeFileSync(path.join(SHOT, "넣기_열림_크게.png"), (await win.webContents.capturePage()).toPNG());
    const wh = await js(`(()=>{ const R=document.getElementById("reflib"), dv=R.querySelector(".rl-dv"), h0=R.querySelector(".rl-stage").offsetHeight; dv.dispatchEvent(new WheelEvent("wheel",{deltaY:-300,bubbles:true,cancelable:true})); return [h0, R.querySelector(".rl-stage").offsetHeight]; })()`);
    ok(wh[0] === wh[1], "휠로는 크기가 바뀌지 않는다", wh);
    win.webContents.reload(); await sleep(2500);
    await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    await js(`REFLIB.open()`); await sleep(900);
    ok(await js(`REFLIB.data.ref.length`) === 1, "앱을 다시 열어도 넣은 영상이 남아 있다");
    ok(await js(`(()=>{ const j=HIST.filter(x=>!x.archived)[0]; if(!j) return "기록 없음"; REFLIB.close(); 기록메뉴({clientX:100,clientY:100,preventDefault(){}},j);
      const has=[...document.querySelectorAll("#ctxMenu button")].some(b=>/작업실에 담기/.test(b.textContent)); document.getElementById("ctxMenu").remove(); return has })()`) !== false, "추출 기록 오른쪽 클릭 메뉴에 [작업실에 담기]가 있다 (기록이 있을 때)");
    /* ①-2 화면 — 왼쪽 접기 · 모두 재생 · 빼기 (12/22) */
    await js(`REFLIB.open()`); await sleep(900);
    const sw0 = await js(`document.querySelector("#reflib .rl-side").offsetWidth`);
    await js(`document.querySelector('#reflib [data-act="side"]').click(); 1`); await sleep(200);
    ok(sw0 > 0 && await js(`document.querySelector("#reflib .rl-side").offsetWidth`) === 0, "왼쪽 위 단추로 왼쪽 목록을 접는다");
    await js(`document.querySelector('#reflib [data-act="side"]').click(); 1`); await sleep(200);
    ok(await js(`!document.querySelector("#reflib .rl-th video")`), "REF 보관함 는 처음엔 카드가 그림으로만 있다");
    await js(`document.querySelector('#reflib [data-act="allplay"]').click(); 1`); await sleep(1500);
    const ap = await js(`(()=>{ const v=document.querySelector("#reflib .rl-th video[data-all]"); return v?{p:!v.paused,t:v.currentTime,loop:v.loop}:null })()`);
    ok(await js(`(()=>{ const b=document.querySelector('#reflib [data-act="allplay"]'); return b.textContent.trim()==="모션 ON" && !!b.querySelector(".sw") && b.classList.contains("on") })()`), "단추가 「모션 ON」 스위치로 보인다");
    ok(ap && ap.p && ap.loop, "[모두 재생] — 보이는 카드가 전부 영상으로 되풀이 재생된다 " + JSON.stringify(ap));
    fs.writeFileSync(path.join(SHOT, "모두재생.png"), (await win.webContents.capturePage()).toPNG());
    await js(`document.querySelector('#reflib [data-act="allplay"]').click(); 1`); await sleep(300);
    ok(await js(`!document.querySelector("#reflib .rl-th video[data-all]")`), "다시 누르면 멈추고 그림으로 돌아간다");
    ok(await js(`document.querySelector('#reflib [data-act="allplay"]').textContent.trim()`) === "모션 OFF", "끄면 「모션 OFF」로 바뀐다");
    await js(`document.querySelector("#reflib .rl-card .rl-del").click(); 1`); await sleep(500);
    await js(`document.querySelector('#dlg .choiceBtn[data-k="y"]').click(); 1`); await sleep(800);
    ok(await js(`REFLIB.data.ref.length`) === 0 && JSON.parse(fs.readFileSync(file, "utf8")).ref.length === 0 && fs.existsSync(CLIP), "카드의 ✕ → [작업실에서 빼기] — 목록에서 빠지고, 원본 영상 파일은 남는다");
    await js(`REFLIB.addVideos([{path:${JSON.stringify(CLIP)}}])`); await sleep(600);
    /* ② 예전 데이터가 있는 컴퓨터 */
    if (fs.existsSync("E:\\REF\\00_REF 라이브러리 데이터.json") || fs.existsSync("E:\\REF\\00_REF 전체 INDEX.html")) {
      await 준비(false); errs.length = 0;
      await js(`REFLIB.open()`); await sleep(2500);
      ok(await js(`REFLIB.data && REFLIB.data.ref.length>0`) && !errs.length, "E:\\REF 가 있으면 그 데이터로 열린다 — " + await js(`REFLIB.data.ref.length`) + "편");
      await 돌기("원래");
      /* 모두 재생은 많아도 한 번에 12개까지만 — 버벅이지 않게 */
      await js(`[...document.querySelectorAll("#reflib .rl-tab")].find(b=>b.dataset.sec==="tc").click(); 1`); await sleep(2500);
      const vis = `(()=>{ const m=document.querySelector("#reflib .rl-main").getBoundingClientRect(); return [...document.querySelectorAll("#reflib .rl-th")].filter(t=>{ const r=t.getBoundingClientRect(); return r.bottom>m.top+r.height*0.3&&r.top<m.bottom-r.height*0.3 }).length })()`;
      const nv = await js(`[...document.querySelectorAll("#reflib .rl-th video[data-all]")].length`), nvis = await js(vis);
      ok(nv > 0 && nv >= nvis && nv <= nvis + 12, `트랜지션 클립은 처음부터 모두 재생 — 화면에 보이는 카드 ${nvis}개가 다 재생된다 (재생 ${nv}개, 화면 밖은 멈춤)`);
      await js(`document.querySelector("#reflib .rl-main").scrollTop=2000; 1`); await sleep(1500);
      const nv2 = await js(`(()=>{ const vs=[...document.querySelectorAll("#reflib .rl-th video[data-all]")], m=document.querySelector("#reflib .rl-main").getBoundingClientRect(); return {n:vs.length, vis:vs.filter(v=>{ const r=v.getBoundingClientRect(); return r.bottom>m.top-80&&r.top<m.bottom+80 }).length} })()`);
      ok(nv2.n > 0 && nv2.vis === nv2.n, "내려 보면 화면에 보이는 카드로 재생이 옮겨 간다 " + JSON.stringify(nv2));
      /* ③ 작업실 바꾸기 — 예전 라이브러리 → 빈 내 작업실 → 다시 예전 라이브러리 */
      const 고르기 = async (k) => { await js(`document.querySelector('#reflib [data-act="folder"]').click(); 1`); await sleep(500);
        await js(`document.querySelector('#dlg .choiceBtn[data-k="${k}"]').click(); 1`); await sleep(2500); };
      await 고르기("own");
      ok(await js(`REFLIB.data.ref.length===1 && document.querySelector("#reflib .rl-where").textContent.startsWith("내 작업실")`), "[작업실 바꾸기] → 내 작업실: 내가 넣은 1편만 있다 (예전 라이브러리와 섞이지 않는다)");
      fs.writeFileSync(path.join(SHOT, "바꾸기_내작업실.png"), (await win.webContents.capturePage()).toPNG());
      await 고르기("def");
      ok(await js(`REFLIB.data.ref.length>0 && /REF/.test(document.querySelector("#reflib .rl-where").textContent)`), "[작업실 바꾸기] → 예전 라이브러리: 원래 데이터가 그대로 있다 — " + await js(`REFLIB.data.ref.length`) + "편");
    } else console.log("  (E:\\REF 없음 — 건너뜀)");
  } catch (e) { console.log("  ✗ 예외", e); fail++; }
  console.log(fail ? "실패 " + fail : "모두 통과");
  app.exit(fail ? 1 : 0);
});
