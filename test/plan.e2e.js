/* 트리트 — 내 작업실의 [트리트] 탭에서 예시 콘티가 들어오고, 끌어 옮기고 고쳐 쓰고 저장되는가.
   쓰는 법: npx electron test/plan.e2e.js */
const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs");
const OUT = path.join(__dirname, "_생성물"), SHOT = path.join(OUT, "plan");
const 시험방 = require("./_격리")(app, "plan");
const SAVE = path.join(시험방.저장, "결과");
process.env.REFTOWN_CLAUDE_CLI = process.execPath + "|" + path.join(__dirname, "_가짜cli.js"); process.env.REFTOWN_CODEX_CLI = "none"; process.env.REFTOWN_CLI_AS_NODE = "1";
fs.mkdirSync(SHOT, { recursive: true });
const ANS = path.join(SHOT, "ans.json"), LOG = path.join(SHOT, "cli.json");
process.env.REFTOWN_FAKE_ANSWER = ANS; process.env.REFTOWN_FAKE_LOG = LOG;
fs.writeFileSync(ANS, JSON.stringify({ name: "시험 브랜드 — 초안", one: "한 줄 소개", concept: "빌려 온 구조를 이렇게 바꿨다", notes: ["모델을 쓸지 정하기", "음악 정하기"],
  tag: "10초 · 16:9 · 시험",
  cuts: [{ act: "기 · 도입 — 시험 막", name: "첫 컷", role: "훅", dur: 2, scene: "첫 장면", shot: "정면 클로즈업", copy: "첫 카피", snd: "정적", from: 0 }, { act: "기 · 도입 — 시험 막", name: "둘째 컷", role: "전개", dur: 5, scene: "둘째 장면", shot: "와이드", copy: "", snd: "음악 시작", from: 1 }, { act: "결 · 마무리 — 시험 막", name: "로고", role: "엔드카드", dur: 3, scene: "로고", shot: "고정", copy: "끝 카피", snd: "", from: 9 }] }));
require(path.join(__dirname, "..", "main.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitWindow = () => new Promise(res => { const t = setInterval(() => { const w = BrowserWindow.getAllWindows()[0]; if (w && !w.webContents.isLoading()) { clearInterval(t); res(w); } }, 200); });

app.whenReady().then(async () => {
  let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
  try {
    fs.rmSync(path.join(SAVE, "작업실"), { recursive: true, force: true });
    const win = await waitWindow(); const js = c => win.webContents.executeJavaScript(c), wc = win.webContents;
    const errs = []; wc.on("console-message", (_e, lvl, msg) => { if (lvl >= 3 && !/Content-Security-Policy/.test(msg)) errs.push(msg); });
    win.setContentSize(1500, 900);
    await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.setItem("cg_guide","off"); localStorage.setItem("reflib_own","1"); localStorage.removeItem("reflib_path"); localStorage.removeItem("reflib_plan"); 1`);
    await js(`(async()=>{ await jobPut({id:OUTKEY, dir:${JSON.stringify(SAVE)}}); return 1 })()`);
    wc.reload(); await sleep(2500); await js(`$("dlg").classList.remove("on"); $("guide").classList.remove("on"); 1`);
    const shot = async n => fs.writeFileSync(path.join(SHOT, n + ".png"), (await wc.capturePage()).toPNG());
    const drag = async (x1, y1, x2, y2, mod = []) => { wc.sendInputEvent({ type: "mouseMove", x: x1, y: y1 }); wc.sendInputEvent({ type: "mouseDown", x: x1, y: y1, button: "left", clickCount: 1, modifiers: mod }); await sleep(60);
      for (let i = 1; i <= 6; i++) { wc.sendInputEvent({ type: "mouseMove", x: Math.round(x1 + (x2 - x1) * i / 6), y: Math.round(y1 + (y2 - y1) * i / 6), button: "left", modifiers: ["leftButtonDown", ...mod] }); await sleep(30); }
      wc.sendInputEvent({ type: "mouseUp", x: x2, y: y2, button: "left", clickCount: 1, modifiers: mod }); await sleep(150); };
    const rect = sel => js(`(()=>{ const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height} })()`);
    const items = () => js(`JSON.parse(JSON.stringify(PLANBOARD.items.map(x=>({id:x.id,t:x.t,x:x.x,y:x.y,w:x.w,h:x.h,no:x.no,name:x.name,head:x.head,scene:x.scene,text:x.text,img:(x.img||"").slice(0,30),ref:x.ref?{k:x.ref.k,t:x.ref.t,s:x.ref.s,e:x.ref.e}:null,copy:x.copy,role:x.role,dur:x.dur}))))`);

    await js(`REFLIB.open()`); await sleep(900); await js(`REFLIB.go("plan",0); 1`); await sleep(500);
    ok(await js(`document.querySelectorAll("#reflib .pb-way").length===4 && !!document.querySelector('#reflib [data-way="mcp"]') && !document.querySelector('#reflib [data-way="ai"]')`) && !errs.length, "기획 탭 첫 화면 — 시작하는 법 네 가지" + (errs[0] ? " 오류: " + errs[0].slice(0, 200) : ""));
    await shot("1_시작");
    /* ① 예시 */
    await js(`document.querySelector('#reflib [data-way="sample"]').click(); 1`); await sleep(1200);
    let it = await items();
    ok(it.filter(x => x.t === "cut").length === 8 && it.filter(x => x.t === "cut").every(x => /^data:image\/svg/.test(x.img)) && it.some(x => x.t === "note") && it.some(x => x.t === "sec"), "[예시 보기] — 컷 8장(그림 있음) · 메모 · 구역이 놓인다");
    const file = () => { const d = path.join(SAVE, "작업실", "_기획"), l = JSON.parse(fs.readFileSync(path.join(d, "기획 목록.json"), "utf8")); return { l, p: JSON.parse(fs.readFileSync(path.join(d, l[0].id + ".json"), "utf8")) }; };
    ok(file().l.length === 1 && file().p.board.items.length === it.length, "작업실 폴더\\_기획 에 저장된다");
    const pg = it.filter(x => x.t === "page"), sc = it.filter(x => x.t === "sec").sort((a, b) => a.y - b.y);
    ok(pg.length === 4 && pg.every(p => p.w === 1600 && p.h === 900 && p.head === "MORNING DRIP") && JSON.stringify(pg.map(p => p.text)) === JSON.stringify(["CONCEPT", "TONE", "TREATMENT", "TREATMENT"]), "예전 기획처럼 흰 16:9 쪽 — CONCEPT 한 쪽 + TREATMENT 두 쪽 (머리글 MORNING DRIP ; …)");
    ok(sc.length === 4 && /^기 · /.test(sc[0].text) && /^결 · /.test(sc[3].text) && await js(`document.querySelectorAll("#reflib .pb-sec .sh i").length===4`), "막 네 줄 (# 기 · 승 · 전 · 결 ──▶): " + sc.map(x => x.text.slice(0, 9)).join(" / "));
    const row1 = it.filter(x => x.t === "cut" && x.no <= 2).sort((a, b) => a.no - b.no);
    ok(row1[0].y === sc[0].y + 83 && row1[1].y === row1[0].y && row1[1].x === row1[0].x + row1[0].w + 5 && row1[0].name === "알람 직전", "막 안에 컷이 나란히 붙어 있다 (번호 · 이름 / 검은 틀 / 카피 / 소리)");
    ok(await js(`(()=>{ const c=document.querySelector('#reflib .pb-cut'); const f=getComputedStyle(c.querySelector(".fr")), cp=getComputedStyle(c.querySelector(".cp")); return c.classList.contains("in") && f.borderTopColor==="rgb(17, 17, 17)" && f.borderTopWidth==="2px" && parseFloat(cp.fontSize)>=17 && cp.textAlign==="center" && getComputedStyle(c).color==="rgb(17, 17, 17)" && getComputedStyle(document.querySelector("#reflib .pb-page")).backgroundColor==="rgb(255, 255, 255)" })()`), "컷 모양이 예전 그대로 — 흰 쪽 위 검은 16:9 틀, 가운데 카피");
    ok(await js(`/오늘도, 일어나야 하는 이유가 필요하다\\n기다리는 30초/.test(document.querySelector("#reflib .pb-nar p").innerText) && document.querySelectorAll("#reflib .pb-film img").length===8`), "CONCEPT 쪽에 NARRATION(컷의 카피 모음)과 아래 스틸 띠 8장이 저절로 채워진다");
    ok(await js(`(()=>{ const v=document.querySelector("#reflib .pb-view").getBoundingClientRect(), p=document.querySelector("#reflib .pb-page").getBoundingClientRect(); return p.left>=v.left && p.right<=v.right && p.top>=v.top && p.width>v.width*.8 })()`), "처음 열면 쪽 폭에 맞춰 맨 위(CONCEPT) 쪽부터 보인다");
    ok(await js(`document.querySelectorAll("#reflib .pb-page .pe").length===1 && /톤앤무드/.test(document.querySelector("#reflib .pb-page .pe").textContent)`), "CONCEPT 다음에 비어 있는 TONE(톤앤무드) 쪽이 늘 있다");
    ok(await js(`(()=>{ const P=[...document.querySelectorAll("#reflib .pb-page")]; const L=P.map(p=>Math.round((p.querySelector(".ph>span").getBoundingClientRect().left-p.getBoundingClientRect().left)*1000/p.getBoundingClientRect().width)); return L.every(x=>x===L[0]) && P.every(p=>getComputedStyle(p.querySelector(".ph")).textAlign==="left") })()`), "쪽 제목(; CONCEPT · ; TONE · ; TREATMENT)이 모두 같은 자리에서 왼쪽 정렬로 시작한다");
    await shot("2_예시_컨셉");
    await js(`(()=>{ const v=document.querySelector("#reflib .pb-view"); v.dispatchEvent(new WheelEvent("wheel",{deltaY:${Math.round(970 * 1)},bubbles:true,cancelable:true})); return 1 })()`); await sleep(300);
    ok(/컷 8개 · 28초/.test(await js(`document.querySelector("#reflib .pb-sum").textContent`)), "위 줄에 컷 수와 전체 길이: " + await js(`document.querySelector("#reflib .pb-sum").textContent`));
    await js(`(()=>{ const z=+/scale\\(([\\d.]+)\\)/.exec(document.querySelector("#reflib .pb-stage").style.transform)[1]; const v=document.querySelector("#reflib .pb-view"), p=document.querySelectorAll("#reflib .pb-page")[2].getBoundingClientRect(); v.dispatchEvent(new WheelEvent("wheel",{deltaY:p.top-v.getBoundingClientRect().top-40,bubbles:true,cancelable:true})); return 1 })()`); await sleep(300);
    ok(await js(`(()=>{ const v=document.querySelector("#reflib .pb-view").getBoundingClientRect(), p=document.querySelectorAll("#reflib .pb-page")[2].getBoundingClientRect(); return Math.abs(p.top-v.top-40)<3 })()`), "휠을 굴리면 아래 쪽(TREATMENT)으로 넘어간다");
    await shot("2_예시");
    /* ② 끌어 옮기기 */
    const c1 = it.find(x => x.t === "cut" && x.no === 1), z = await js(`(()=>{ const m=/scale\\(([\\d.]+)\\)/.exec(document.querySelector("#reflib .pb-stage").style.transform); return +m[1] })()`);
    let r = await rect(`#reflib .pb-it[data-id="${c1.id}"] .fr`);
    await drag(r.x + r.w / 2, r.y + r.h / 2, r.x + r.w / 2 + 120, r.y + r.h / 2 + 60);
    it = await items(); const m1 = it.find(x => x.id === c1.id);
    ok(Math.abs((m1.x - c1.x) * z - 120) < 6 && Math.abs((m1.y - c1.y) * z - 60) < 6, `컷을 끌면 그만큼 옮겨진다 (${Math.round((m1.x - c1.x) * z)}, ${Math.round((m1.y - c1.y) * z)})`);
    await js(`document.querySelector("#reflib .pb").dispatchEvent(new KeyboardEvent("keydown",{key:"ㅋ",code:"KeyZ",ctrlKey:true,bubbles:true,cancelable:true})); 1`); await sleep(300);
    it = await items(); ok(it.find(x => x.id === c1.id).x === c1.x, "Ctrl+Z 로 되돌아간다 (한글 자판 상태에서도)");
    /* ③ 빈 곳을 끌면 판이 움직이고, 휠로 확대된다 */
    const tf = () => js(`document.querySelector("#reflib .pb-stage").style.transform`), zNow = () => js(`+/scale\\(([\\d.]+)\\)/.exec(document.querySelector("#reflib .pb-stage").style.transform)[1]`);
    let v0 = await tf(); const vr = await rect("#reflib .pb-view");
    await drag(vr.x + 12, vr.y + vr.h - 60, vr.x + 92, vr.y + vr.h - 100);
    ok(await tf() !== v0, "빈 곳을 끌면 판이 움직인다");
    v0 = await tf(); const p0 = (await items()).filter(x => x.t === "page").map(p => [p.x, p.y]).join();
    { const pr = await js(`(()=>{ const r=document.querySelectorAll("#reflib .pb-page")[2].getBoundingClientRect(); return {x:r.x+40, y:r.bottom-25} })()`); await drag(Math.round(pr.x), Math.round(pr.y), Math.round(pr.x - 60), Math.round(pr.y - 40)); }
    ok(await tf() !== v0 && (await items()).filter(x => x.t === "page").map(p => [p.x, p.y]).join() === p0, "쪽의 흰 바닥을 끌어도 쪽은 그대로이고 판이 움직인다");
    const z0 = await zNow(), lv = wc.getZoomLevel();
    wc.sendInputEvent({ type: "mouseWheel", x: Math.round(vr.x + vr.w / 2), y: Math.round(vr.y + vr.h / 2), deltaX: 0, deltaY: 240, modifiers: ["control"] }); await sleep(400);
    ok(await zNow() > z0 && wc.getZoomLevel() === lv, `Ctrl+휠을 올리면 보드만 확대된다 (${z0.toFixed(2)} → ${(await zNow()).toFixed(2)}, 앱 글자 크기는 그대로)`);
    /* 쪽 머리글을 잡고 옮기면 안에 든 막 · 컷이 같이 간다 */
    await js(`document.querySelector('#reflib [data-pb="fit"]').click(); 1`); await sleep(300);
    { const b = await items(), P2 = b.filter(x => x.t === "page").sort((a, c) => a.y - c.y)[2], zz = await zNow(), hr = await rect(`#reflib .pb-it[data-id="${P2.id}"] .ph`);
      await drag(hr.x + 30, hr.y + hr.h / 2, hr.x + 30 + 50, hr.y + hr.h / 2 + 20);
      const a2 = await items(), dx = a2.find(x => x.id === P2.id).x - P2.x, cA = b.find(x => x.t === "cut" && x.no === 1), cB = a2.find(x => x.id === cA.id), sA = b.filter(x => x.t === "sec").sort((a, c) => a.y - c.y)[0], sB = a2.find(x => x.id === sA.id);
      ok(Math.abs(dx * zz - 50) < 6 && cB.x - cA.x === dx && sB.x - sA.x === dx && a2.filter(x => x.t === "page").sort((a, c) => a.y - c.y)[0].x === 0, `쪽 머리글을 잡고 옮기면 그 쪽의 막 · 컷이 같이 간다 (${Math.round(dx * zz)}px), 다른 쪽은 그대로`);
      await js(`document.querySelector("#reflib .pb").dispatchEvent(new KeyboardEvent("keydown",{key:"z",code:"KeyZ",ctrlKey:true,bubbles:true,cancelable:true})); 1`); await sleep(300); }
    await js(`document.querySelector('#reflib [data-pb="fit"]').click(); 1`); await sleep(300);
    /* ④ 글 고치기 */
    await js(`(()=>{ const f=document.querySelector('#reflib .pb-it[data-id="${c1.id}"] [data-f="copy"]'); f.dispatchEvent(new MouseEvent("dblclick",{bubbles:true})); f.innerText="고친 카피"; f.blur(); f.dispatchEvent(new FocusEvent("focusout",{bubbles:true})); return 1 })()`); await sleep(900);
    ok((await items()).find(x => x.id === c1.id).copy === "고친 카피" && file().p.board.items.find(x => x.id === c1.id).copy === "고친 카피", "두 번 눌러 카피를 고치면 저장된다");
    ok(await js(`/^고친 카피/.test(document.querySelector("#reflib .pb-nar p").innerText)`), "카피를 고치면 CONCEPT 쪽의 NARRATION 도 따라 바뀐다");
    await js(`(()=>{ const s=document.querySelector('#reflib .pb-it[data-id="${c1.id}"] select'); s.value="설정"; s.dispatchEvent(new Event("change",{bubbles:true})); const d=document.querySelector('#reflib .pb-it[data-id="${c1.id}"] input'); d.value="5"; d.dispatchEvent(new Event("change",{bubbles:true})); return 1 })()`); await sleep(300);
    it = await items(); ok(it.find(x => x.id === c1.id).role === "설정" && it.find(x => x.id === c1.id).dur === 5 && /30초/.test(await js(`document.querySelector("#reflib .pb-sum").textContent`)), "역할 · 길이를 바꾸면 전체 길이도 바뀐다");
    /* ⑤ 더하기 · 지우기 · 복제 · 줄 맞추기 */
    await js(`document.querySelector('#reflib [data-pb="cut"]').click(); 1`); await sleep(200);
    it = await items(); ok(it.filter(x => x.t === "cut").length === 9 && it.some(x => x.no === 9), "[＋ 컷] — 9번 컷이 생긴다");
    await js(`document.querySelector("#reflib .pb").dispatchEvent(new KeyboardEvent("keydown",{key:"ㅇ",code:"KeyD",ctrlKey:true,bubbles:true,cancelable:true})); 1`); await sleep(250);
    ok((await items()).filter(x => x.t === "cut").length === 10, "Ctrl+D 로 복제된다");
    wc.sendInputEvent({ type: "keyDown", keyCode: "Delete" }); wc.sendInputEvent({ type: "keyUp", keyCode: "Delete" }); await sleep(250);
    ok((await items()).filter(x => x.t === "cut").length === 9 && (await js(`PLANBOARD.state`)).sel === 0, "Delete 로 지워진다 (진짜 키 입력)");
    await js(`(()=>{ const f=document.querySelector('#reflib .pb-it[data-id="${c1.id}"] [data-f="snd"]'); f.dispatchEvent(new MouseEvent("dblclick",{bubbles:true})); return 1 })()`); await sleep(150);
    for (const k of ["/", "A", "Delete", "Escape"]) { wc.sendInputEvent({ type: "keyDown", keyCode: k }); if (k.length === 1) wc.sendInputEvent({ type: "char", keyCode: k }); wc.sendInputEvent({ type: "keyUp", keyCode: k }); await sleep(60); }
    await sleep(300);
    ok(await js(`document.getElementById("reflib").classList.contains("on") && !!document.querySelector("#reflib .pb-view") && document.activeElement.tagName!=="INPUT"`) && (await items()).filter(x => x.t === "cut").length === 9, "글을 고치는 중에는 / · Delete · Esc 가 검색 · 지우기 · 작업실 닫기로 새지 않는다");
    await js(`document.querySelector('#reflib [data-pb="note"]').click(); document.querySelector('#reflib [data-pb="sec"]').click(); document.querySelector('#reflib [data-pb="text"]').click(); 1`); await sleep(200);
    ok(await js(`document.querySelectorAll("#reflib .pb-page").length===4`), "[＋ 메모 · 막 · 글] 이 놓인다");
    await js(`document.querySelector('#reflib [data-pb="page"]').click(); 1`); await sleep(300);
    { const b = (await items()).filter(x => x.t === "page").sort((a, c) => a.y - c.y); ok(b.length === 5 && b[4].y === b[3].y + 900 + 70 && b[4].head === "MORNING DRIP", "[＋ 쪽] — 맨 아래에 흰 16:9 쪽이 하나 더 생긴다"); }
    await js(`document.querySelector('#reflib [data-pb="fit"]').click(); 1`); await sleep(300);
    { const b = await items(), c2 = b.find(x => x.t === "cut" && x.no === 2), zz = await zNow(), fr = await rect(`#reflib .pb-it[data-id="${c2.id}"] .fr`);
      await drag(fr.x + fr.w / 2, fr.y + fr.h / 2, fr.x + fr.w / 2 + 14, fr.y + fr.h / 2 + 9);
      const m = (await items()).find(x => x.id === c2.id); ok(m.y !== c2.y, `컷 02 를 살짝 흐트러뜨렸다 (${m.x - c2.x}, ${m.y - c2.y})`);
      await js(`document.querySelector('#reflib [data-pb="arr"]').click(); 1`); await sleep(300);
      const a2 = await items(), r = a2.filter(x => x.t === "cut" && x.no <= 2).sort((a, c) => a.no - c.no), s0 = a2.filter(x => x.t === "sec" && r[0].x >= x.x && r[0].x < x.x + x.w && r[0].y > x.y && r[0].y < x.y + x.h)[0];
      const inS = a2.filter(x => x.t === "cut" && x.x >= s0.x - 1 && x.x + x.w <= s0.x + s0.w + 1 && x.y === s0.y + 83).sort((a, c) => a.x - c.x);
      ok(r[0].y === s0.y + 83 && r[1].y === r[0].y && inS[0].x === s0.x && inS.every((c, i) => !i || c.x === inS[i - 1].x + inS[i - 1].w + 5) && s0.w === inS.reduce((n, c) => n + c.w + 5, -5), `[줄 맞추기] — 막 안의 컷 ${inS.length}장이 다시 가지런히 붙고, 막 줄 길이도 맞춰진다`); }
    /* ⑥ 그림 붙여 넣기 */
    await js(`(async()=>{ const c=document.createElement("canvas"); c.width=320; c.height=180; const g=c.getContext("2d"); g.fillStyle="#c33"; g.fillRect(0,0,320,180); const b=await new Promise(r=>c.toBlob(r,"image/png"));
      const dt=new DataTransfer(); dt.items.add(new File([b],"a.png",{type:"image/png"})); const pb=document.querySelector("#reflib .pb");
      const el=document.querySelector('#reflib .pb-it[data-id="${c1.id}"] .fr'); const r=el.getBoundingClientRect();
      el.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.x+10,clientY:r.y+10})); return 1 })()`); await sleep(700);
    ok(/^data:image\/jpeg/.test((await items()).find(x => x.id === c1.id).img) && await js(`document.querySelector("#reflib .pb-film img").src.startsWith("data:image/jpeg")`), "컷 위에 그림 파일을 끌어 놓으면 그 컷의 콘티 그림이 되고, 스틸 띠에도 들어간다");
    ok(await js(`REFLIB.data.ref.length===0`), "그림을 끌어 놓아도 작업실에 영상으로 들어가지 않는다");
    await shot("3_고친뒤");
    /* ⑦ 다시 열어도 그대로 */
    await js(`REFLIB.go("ref",0); 1`); await sleep(300); await js(`REFLIB.go("plan",0); 1`); await sleep(600);
    ok((await items()).find(x => x.id === c1.id).copy === "고친 카피" && await js(`document.querySelector("#reflib .pb .nm").value`) === "예시 — 모닝 드립 30초", "다른 탭에 갔다 와도 그대로다");
    /* ⑧ 분석한 광고의 구조 옮겨 오기 */
    await js(`(()=>{ const th="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
      REFLIB.data.ad.ads.push({k:"k1",title:"가짜 광고",brand:"가짜 브랜드",len:10,st:"문제→해결",st2:"",og:"문제 → 해결 → 로고",fl:"",msg:"",con:"",why:"까닭",dev:[],learn:[],copy:[],f:[],beats:[{s:0,e:3,r:"훅",w:"첫 장면 설명",th},{s:3,e:8,r:"전개",w:"둘째 장면 설명",th},{s:8,e:10,r:"엔드카드",w:"로고",th}],core:[{name:"핵심 하나",what:"무엇",why:"왜",learn:"배울 점",s:0,e:3,steps:[],tags:[]}]}); return 1 })()`);
    await js(`document.querySelector("#reflib [data-pbnew]").click(); 1`); await sleep(400);
    await js(`document.querySelector('#reflib [data-way="ad"]').click(); 1`); await sleep(300);
    await js(`document.querySelector("#reflib .pb-ad").click(); 1`); await sleep(1000);
    it = await items();
    ok(it.filter(x => x.t === "cut").length === 3 && it.filter(x => x.t === "cut").every(x => x.ref && x.ref.k === "k1") && await js(`document.querySelectorAll("#reflib .pb-cut .rf img").length===3 && document.querySelectorAll("#reflib .pb-page").length===4`) && it.some(x => x.t === "note" && /핵심 연출 1 — 핵심 하나/.test(x.text)),
      "[분석한 광고의 구조 옮겨 오기] — 장면 단계 3개가 컷으로 깔리고, 컷 오른쪽 위에 원본 장면이 REF 로 붙고, 핵심 연출이 메모로 온다");
    ok(it.filter(x => x.t === "sec").length >= 2 && it.filter(x => x.t === "cut").every(x => !x.img) && await js(`document.querySelectorAll("#reflib .pb-cut .fr .sc").length===3`), "막: " + it.filter(x => x.t === "sec").map(x => x.text).join(" / ") + " — 그림이 없는 컷은 검은 틀에 장면 글을 적는다");
    ok(await js(`document.querySelectorAll("#reflib [data-tropen]").length===2`), "왼쪽 목록에 트리트가 두 개");
    await shot("4_구조옮김");
    /* ⑨ 내 REF — 컷 위에 올리고, 그 구간만 재생한다 */
    let VID = ""; try { VID = path.join(SHOT, "ref.mp4"); if (!fs.existsSync(VID)) require("child_process").execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=10:duration=10", "-pix_fmt", "yuv420p", VID]); } catch (e) { VID = ""; }
    if (VID) await js(`REFLIB.data.ad.ads.find(a=>a.k==="k1").src=${JSON.stringify(VID)}; 1`);
    { const b = await items(), cs = b.filter(x => x.t === "cut").sort((a, c) => a.no - c.no), [c1, c2, c3] = cs;
      await js(`document.querySelector('#reflib [data-pb="fit"]').click(); 1`); await sleep(300);
      await js(`document.querySelector('#reflib .pb.side') || document.querySelector('#reflib [data-pb="sref"]').click(); 1`); await sleep(400);
      ok(await js(`document.querySelectorAll("#reflib .pb-side .pb-lib button").length>=1 && getComputedStyle(document.querySelector("#reflib .pb-side")).display==="flex" && !document.querySelector("#reflib .pb-side [data-sd='ai']")`), "[내 REF] — 오른쪽에 내가 모은 영상 목록 (AI 대화 칸은 없다)");
      await js(`document.querySelector('#reflib .pb-side [data-lk="k1"]').click(); 1`); await sleep(300);
      ok(await js(`document.querySelectorAll("#reflib .pb-side .pb-mo [data-mo]").length===3 && document.querySelector("#reflib .pb-side .pb-mo em").textContent==="0:00–0:03"`), "영상을 누르면 장면이 구간(0:00–0:03)으로 나온다");
      if (VID) { const tv = await rect(`#reflib .pb-side [data-mo="1"] .tv`); wc.sendInputEvent({ type: "mouseMove", x: Math.round(tv.x + tv.w / 2), y: Math.round(tv.y + tv.h / 2) }); await sleep(1500);
        const pv = await js(`(()=>{ const v=document.querySelector('#reflib .pb-side [data-mo="1"] video'); return v?{t:v.currentTime,p:!v.paused}:null })()`);
        ok(pv && pv.t >= 2.9 && pv.t <= 8.1, "장면에 마우스를 올리면 그 구간(3–8초)이 재생된다 " + JSON.stringify(pv));
        wc.sendInputEvent({ type: "mouseMove", x: 20, y: 400 }); await sleep(300); }
      await js(`document.querySelector("#reflib .pb").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:true})); 1`); await sleep(100);
      await js(`document.querySelector('#reflib .pb-side [data-put="2"]').click(); 1`); await sleep(200);
      ok(await js(`document.querySelector("#reflib .pb").classList.contains("picking") && getComputedStyle(document.querySelector("#reflib .pb-pick")).display==="flex"`), "고른 컷 없이 [컷 위에]를 누르면 「올릴 컷을 누르세요」가 뜬다");
      await shot("9_컷고르기");
      const fr = await rect(`#reflib .pb-it[data-id="${c2.id}"] .fr`);
      wc.sendInputEvent({ type: "mouseDown", x: Math.round(fr.x + fr.w / 2), y: Math.round(fr.y + fr.h / 2), button: "left", clickCount: 1 }); wc.sendInputEvent({ type: "mouseUp", x: Math.round(fr.x + fr.w / 2), y: Math.round(fr.y + fr.h / 2), button: "left", clickCount: 1 }); await sleep(600);
      let r2 = (await items()).find(x => x.id === c2.id).ref;
      ok(r2 && r2.k === "k1" && r2.s === 8 && r2.e === 10 && !(await js(`document.querySelector("#reflib .pb").classList.contains("picking")`)) && (await items()).find(x => x.id === c2.id).x === c2.x, "그 컷을 누르면 컷 위에 REF(8–10초)가 올라간다 — 컷은 안 움직인다 " + JSON.stringify(r2));
      ok(await js(`!!document.querySelector('#reflib .pb-it[data-id="${c2.id}"] .rf img')`), "컷 오른쪽 위에 REF 그림이 보인다");
      await js(`document.querySelector('#reflib .pb-side [data-put="0"]').click(); 1`); await sleep(500);
      r2 = (await items()).find(x => x.id === c2.id).ref; ok(r2.s === 0 && r2.e === 3, "컷이 골라져 있으면 [컷 위에] 한 번에 그 컷으로 간다");
      await js(`(()=>{ const el=document.querySelector('#reflib .pb-it[data-id="${c3.id}"] .fr'), r=el.getBoundingClientRect(), dt=new DataTransfer(); dt.setData("text/x-pbref", JSON.stringify({k:"k1",t:5.5,s:3,e:8,l:"둘째",th:""}));
        el.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.x+10,clientY:r.y+10})); return 1 })()`); await sleep(600);
      ok(((await items()).find(x => x.id === c3.id).ref || {}).s === 3, "장면을 컷 위로 끌어다 놓아도 올라간다");
      await js(`document.querySelector('#reflib .pb-side [data-tone="2"]').click(); 1`); await sleep(700);
      { const a = await items(), tp = a.find(x => x.t === "page" && x.text === "TONE"), im = a.filter(x => x.t === "img" && x.y > tp.y && x.y < tp.y + tp.h);
        ok(im.length === 1 && im[0].ref && im[0].ref.k === "k1", "[톤 쪽에] — TONE 쪽에 그림으로 놓인다"); }
      await shot("10_내REF");
      if (VID) { await js(`document.querySelector('#reflib [data-pb="fit"]').click(); 1`); await sleep(300);
        const rf = await rect(`#reflib .pb-it[data-id="${c2.id}"] .rf`), px = Math.round(rf.x + 6), py = Math.round(rf.y + 6);
        wc.sendInputEvent({ type: "mouseMove", x: px, y: py }); await sleep(1500);
        const hv = await js(`(()=>{ const v=document.querySelector('#reflib .pb-it[data-id="${c2.id}"] .rf video'); return v?{t:v.currentTime,p:!v.paused}:null })()`);
        ok(hv && hv.p && hv.t <= 3.1, "컷 위 REF 에 마우스를 올리면 그 자리에서 원본 영상 구간(0–3초)이 재생된다 " + JSON.stringify(hv));
        await shot("11_REF올리기");
        wc.sendInputEvent({ type: "mouseDown", x: px, y: py, button: "left", clickCount: 1 }); wc.sendInputEvent({ type: "mouseUp", x: px, y: py, button: "left", clickCount: 1 }); await sleep(1200);
        const dt = await js(`(()=>{ const R=document.getElementById("reflib"); return {det:R.classList.contains("det"), nm:(R.querySelector(".rl-dname")||{}).textContent, pop:!!R.querySelector(".pb-play"), board:!!R.querySelector(".pb-view")} })()`);
        ok(dt.det && dt.nm && !dt.pop && dt.board, "누르면 작은 창 대신 오른쪽 보기 창에 그 영상이 열리고, 트리트는 그대로 남는다 " + JSON.stringify(dt));
        await shot("11_오른쪽창");
        await js(`document.querySelector('#reflib .rl-det [data-act="x"]').click(); 1`); await sleep(300);
        /* 컷 위 REF 에 올리면 위에 뜨는 단추 — 구간 조절 · 떼기 */
        const hov = async () => { wc.sendInputEvent({ type: "mouseMove", x: 8, y: 300 }); await sleep(500);
          const q = await rect(`#reflib .pb-it[data-id="${c2.id}"] .rf`); const x = Math.round(q.x + q.w / 2), y = Math.round(q.y + q.h / 2);
          wc.sendInputEvent({ type: "mouseMove", x: x - 1, y }); await sleep(60); wc.sendInputEvent({ type: "mouseMove", x, y }); await sleep(800); };
        await hov();
        ok(await js(`(()=>{ const b=document.querySelector("#reflib .pb-rfbar"); return !!b && !b.hidden && b.querySelectorAll("[data-rf]").length===3 })()`), "컷 위 REF 에 올리면 [구간 조절 · 원본 열기 · 떼기] 단추가 뜬다");
        await shot("12_REF단추");
        await js(`document.querySelector('#reflib .pb-rfbar [data-rf="seg"]').click(); 1`); await sleep(1500);
        ok(await js(`!!document.querySelector("#reflib .pb-seg video") && !!document.querySelector("#reflib .pb-seg .tl .rg")`), "[구간 조절] — 영상 전체 위에서 시작 · 끝을 고르는 창이 열린다");
        await js(`(async()=>{ const v=document.querySelector("#reflib .pb-seg video"); v.pause(); v.currentTime=1; await new Promise(r=>setTimeout(r,300)); document.querySelector('#reflib .pb-seg [data-g="s"]').click(); v.pause(); v.currentTime=2.5; await new Promise(r=>setTimeout(r,300)); document.querySelector('#reflib .pb-seg [data-g="e"]').click(); return 1 })()`); await sleep(900);
        await shot("13_구간조절");
        await js(`document.querySelector('#reflib .pb-seg [data-g="ok"]').click(); 1`); await sleep(1200);
        r2 = (await items()).find(x => x.id === c2.id).ref;
        ok(r2 && Math.abs(r2.s - 1) < 0.2 && Math.abs(r2.e - 2.5) < 0.2 && !(await js(`!!document.querySelector("#reflib .pb-seg")`)), "[이 구간으로] — 컷 위 REF 가 고른 구간(1–2.5초)으로 바뀐다 " + JSON.stringify(r2 && [r2.s, r2.e]));
        await hov();
        await js(`document.querySelector('#reflib .pb-rfbar [data-rf="del"]').click(); 1`); await sleep(600);
        ok(!(await items()).find(x => x.id === c2.id).ref && !(await js(`!!document.querySelector('#reflib .pb-it[data-id="${c2.id}"] .rf')`)), "[떼기] — 컷에서 REF 가 떨어진다");
        await js(`document.querySelector('#reflib [data-pb="undo"]').click(); 1`); await sleep(500);
        ok(!!((await items()).find(x => x.id === c2.id).ref || {}).k, "되돌리기(Ctrl+Z)로 다시 붙는다"); }
      /* 사용법 · 더 보기 */
      await js(`document.querySelector('#reflib .pb-help').click(); 1`); await sleep(300);
      ok(await js(`document.querySelectorAll("#reflib .pb-modal .pb-keys kbd").length>=8`), "[⌨ 사용법] 을 누르면 키 설명이 표로 뜬다");
      await shot("14_사용법");
      await js(`document.querySelector('#reflib .pb-modal [data-x]').click(); document.querySelector('#reflib [data-pbm="more"]').click(); 1`); await sleep(300);
      ok(await js(`(()=>{ const m=document.querySelector("#reflib .pb-menu"); return !m.hidden && !!m.querySelector('[data-pb="del"]') && !!m.querySelector('[data-pb="arr"]') })()`), "[⋯] 에 줄 맞추기 · 번호 다시 · 지우기가 모여 있다");
      await js(`document.querySelector('#reflib [data-pbm="more"]').click(); 1`);
      /* 작은 창에서도 트리트 윗줄은 한 줄 — 메모 · 글 · 막 · 쪽은 [＋ 더하기 ▾] 로 */
      { const [W0, H0] = win.getSize(); win.setSize(1180, 760); await sleep(900);
        const bar = await js(`(()=>{ const b=document.querySelector("#reflib .pb-bar"), n=b.querySelector(".narrow"); return {h:b.getBoundingClientRect().height, n:getComputedStyle(n).display, w:b.querySelector('[data-pb="note"]').getBoundingClientRect().width} })()`);
        ok(bar.h < 60 && bar.n !== "none" && bar.w === 0, "작은 창에서 트리트 윗줄이 한 줄로 남고 [＋ 더하기 ▾] 로 모인다 " + JSON.stringify(bar));
        await js(`document.querySelector('#reflib [data-pbm="add"]').click(); 1`); await sleep(300);
        ok(await js(`(()=>{ const m=document.querySelector("#reflib .pb-menu"), r=m.getBoundingClientRect(), e=document.elementFromPoint(r.x+r.width/2, r.y+r.height-8); return !m.hidden && r.height>100 && m.contains(e) })()`), "[＋ 더하기 ▾] 메뉴가 보드 위에 가리지 않고 보인다");
        await shot("15_작은창");
        const n0 = (await items()).length; await js(`document.querySelector('#reflib .pb-menu [data-pb="note"]').click(); 1`); await sleep(400);
        ok((await items()).length === n0 + 1 && await js(`document.querySelector("#reflib .pb-menu").hidden`), "[＋ 더하기 ▾] → 메모를 고르면 메모가 생기고 메뉴는 닫힌다");
        await js(`document.querySelector('#reflib [data-pb="undo"]').click(); 1`); win.setSize(W0, H0); await sleep(600); }
      await js(`document.querySelector('#reflib .pb-side [data-sd="x"]').click(); 1`); await sleep(200);
    }
    /* ⑩ Claude · Codex 가 MCP 로 고치면 화면에 바로 */
    { const LV = path.join(시험방.앱데이터, "트리트 연결.json");
      for (let i = 0; i < 20 && !(fs.existsSync(LV) && JSON.parse(fs.readFileSync(LV, "utf8")).refs); i++) await sleep(250);
      const lv = JSON.parse(fs.readFileSync(LV, "utf8")), cur = await js(`PLANBOARD.id`);
      ok(lv.open === cur && /_기획$/.test(lv.dir) && lv.refs.some(r => r.k === "k1" && r.moments.length === 3), "앱이 MCP 에 지금 작업실 · 열린 트리트 · 내 REF 목록을 알려 준다");
      const run = (code) => require("child_process").execFileSync("node", ["--input-type=module", "-e", `import * as T from ${JSON.stringify("file:///" + path.join(__dirname, "..", "mcp", "lib", "treat.js").replace(/\\/g, "/"))}; ${code}`], { env: { ...process.env, REFTOWN_LIVE: LV }, encoding: "utf8" });
      const n0 = (await items()).filter(x => x.t === "cut").length;
      run(`const { L, P } = T.loadTreat(); const r = T.K.applyOps(P, [{ op: "edit_cut", cut: "01", copy: "MCP 가 고친 카피" }, { op: "add_cut", act: "결 · 마무리", name: "MCP 컷" }, { op: "add_note", text: "MCP 메모" }], T.refCtx(L)); T.saveTreat(L, P, r.touched);`);
      for (let i = 0; i < 12 && (await items()).filter(x => x.t === "cut").length === n0; i++) await sleep(250);
      const a = await items();
      ok(a.filter(x => x.t === "cut").length === n0 + 1 && a.some(x => x.t === "cut" && x.copy === "MCP 가 고친 카피") && a.some(x => x.t === "note" && x.text === "MCP 메모"), "MCP 가 트리트 파일을 고치면 켜 둔 화면에 바로 반영된다");
      await shot("12_MCP반영");
      await js(`document.querySelector("#reflib .pb").dispatchEvent(new KeyboardEvent("keydown",{key:"z",code:"KeyZ",ctrlKey:true,bubbles:true,cancelable:true})); 1`); await sleep(1500);
      ok((await items()).filter(x => x.t === "cut").length === n0 && (await items()).filter(x => x.t === "cut").length === n0, "Ctrl+Z 한 번이면 MCP 가 고친 것이 돌아가고, 되돌린 채로 남는다");
      const other = JSON.parse(fs.readFileSync(path.join(SAVE, "작업실", "_기획", "기획 목록.json"), "utf8")).find(x => x.id !== cur).id;
      run(`const L = T.live(); T.openInApp(L, ${JSON.stringify(other)});`); await sleep(2000);
      ok(await js(`PLANBOARD.id`) === other, "MCP 가 「이 트리트 열기」를 하면 앱이 그 트리트로 넘어간다");
    }
    if (fs.existsSync(path.join(OUT, "진짜.json"))) {       // 진짜로 분석해 둔 광고가 있으면 그 구조를 옮겨 와 본다 (AI 를 부르지 않는다)
      const ad = JSON.parse(fs.readFileSync(path.join(OUT, "진짜.json"), "utf8")); ad.k = "look1";
      await js(`REFLIB.data.ad.ads.unshift(${JSON.stringify(ad)}); 1`);
      await js(`document.querySelector("#reflib [data-pbnew]").click(); 1`); await sleep(400);
      await js(`document.querySelector('#reflib [data-way="ad"]').click(); 1`); await sleep(300);
      await js(`document.querySelector("#reflib .pb-ad").click(); 1`); await sleep(1200);
      const b = await items(), n = b.filter(x => x.t === "cut").length;
      ok(n === ad.beats.length && b.filter(x => x.t === "sec").length >= 2, `진짜 분석(${ad.brand || ad.title}) 옮겨 오기 — 컷 ${n}장, 막: ` + b.filter(x => x.t === "sec").sort((a, c) => a.y - c.y).map(x => x.text).join(" / "));
      await js(`(()=>{ const v=document.querySelector("#reflib .pb-view"), p=document.querySelectorAll("#reflib .pb-page")[2].getBoundingClientRect(); v.dispatchEvent(new WheelEvent("wheel",{deltaY:p.top-v.getBoundingClientRect().top-40,bubbles:true,cancelable:true})); return 1 })()`); await sleep(400);
      await shot("7_진짜구조");
      const c0 = b.find(x => x.t === "cut" && x.no === 2), fr = await rect(`#reflib .pb-it[data-id="${c0.id}"] .fr`);
      wc.sendInputEvent({ type: "mouseMove", x: Math.round(fr.x + 20), y: Math.round(fr.y + 20) }); wc.sendInputEvent({ type: "mouseDown", x: Math.round(fr.x + 20), y: Math.round(fr.y + 20), button: "left", clickCount: 1 }); wc.sendInputEvent({ type: "mouseUp", x: Math.round(fr.x + 20), y: Math.round(fr.y + 20), button: "left", clickCount: 1 }); await sleep(300);
      ok(await js(`getComputedStyle(document.querySelector('#reflib .pb-it[data-id="${c0.id}"] .mt')).display==="block"`), "컷 하나를 고르면 아래에 역할 · 길이 · REF 설명이 뜬다");
      await shot("8_컷고름");
    }
    { const n = await js(`document.querySelectorAll("#reflib [data-tropen]").length`), id = await js(`document.querySelector("#reflib [data-tropen]:not(.on)").dataset.tropen`);
      await js(`document.querySelector('#reflib [data-trdel="${id}"]').click(); 1`); await sleep(500);
      await js(`(()=>{ const b=document.querySelector('#dlg .choiceBtn[data-k="y"]'); if(b) b.click(); return !!b })()`); await sleep(800);
      const L = JSON.parse(fs.readFileSync(path.join(SAVE, "작업실", "_기획", "기획 목록.json"), "utf8"));
      ok(await js(`document.querySelectorAll("#reflib [data-tropen]").length`) === n - 1 && !L.some(x => x.id === id) && fs.existsSync(path.join(SAVE, "작업실", "_기획", "_지운 트리트", id + ".json")), "목록의 ✕ 로 트리트를 지운다 — 파일은 「_지운 트리트」에 남는다"); }
    ok(!errs.length, "오류 없음" + (errs[0] ? ": " + errs[0].slice(0, 300) : ""));
  } catch (e) { console.log("예외:", e && e.stack || e); fail++; }
  console.log(fail ? `\n실패 ${fail}` : "\n모두 통과");
  app.exit(fail ? 1 : 0);
});
