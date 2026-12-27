/* 사용법(처음 오신 분을 위한 안내)을 시험한다 — app/guide.js
   =========================================================================
   왜 필요한가 — 2026-12-27 에 사용법을 새로 지었다:
     "사용법도 좀 정확하게, 자연스러운 모션그래픽으로 누가봐도 알수있도록.
      간단한 단축키도 뭔가 직접 터치하고 눌러보면서 설명볼수있도록"
   예전 안내는 9월 것이라 작업실 · 구조 분석 · 트리트가 없었고, 없어진 5초 이동을 말하고 있었다.
   여기서 채점하는 것 —
     · 처음 켜면 저절로 뜨는가 · 여섯 마당인가 · 마당마다 한 문장이 있는가
     · 모든 장면이 넘어지지 않고, 없는 자리를 가리키지 않는가 (GUIDE2.dry)
     · ★ 말이 맞는가 — "5초"는 없고, ← → 는 1초, 「REF 보관함」이라 부른다
     · 시연 뒤 마스코트가 말을 건 장면이 진짜 글쇠에 반응하는가 — ← → 는 24장(1초), D · F 는 1장,
       Space · I · O · ↑↓ · Tab · Enter/Esc · Ctrl+C · Shift+끌기, 눌러 본 것마다 ✓
     · 글쇠가 뒤쪽 화면으로 새지 않는가 · Esc · [다시 보지 않기] · [📖 사용법]
     · 장면이 저절로 흐르는가 · 창이 작아도 무대가 창 안에 드는가
   쓰는 법:  npm run test:guide
   ========================================================================= */
const { app, BrowserWindow } = require("electron");
const path = require("path");
const ROOT = path.join(__dirname, "..");
require("./_격리")(app, "guide");
require(path.join(ROOT, "main.js"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const ok = (c, m, extra) => { console.log((c ? "  ✓ " : "  ✗ ") + m + (c || extra === undefined ? "" : "  → " + JSON.stringify(extra))); if (!c) fail++; };

app.whenReady().then(async () => {
  try {
    let win; for (;;) { win = BrowserWindow.getAllWindows()[0]; if (win && !win.webContents.isLoading()) break; await sleep(200); }
    win.setContentSize(1280, 860);
    const wc = win.webContents, js = (c) => wc.executeJavaScript(c, true);
    const errs = []; wc.on("console-message", (_e, lvl, msg) => { if (lvl >= 2 && !/Content-Security-Policy/.test(msg)) errs.push(msg); });
    const key = async (k, mod) => { wc.sendInputEvent({ type: "keyDown", keyCode: k, modifiers: mod || [] }); wc.sendInputEvent({ type: "keyUp", keyCode: k, modifiers: mod || [] }); await sleep(90); };
    const on = () => js(`document.getElementById("guide").classList.contains("on")`);

    console.log("\n[1] 처음 켜면 저절로 뜬다");
    await js(`localStorage.setItem("cg_outdir_asked","1"); localStorage.removeItem("cg_guide"); 1`);
    wc.reload(); await sleep(1500); await js(`try{ closeDlg(null) }catch(e){}; $("dlg").classList.remove("on"); 1`); await sleep(2600);
    ok(await on(), "사용법이 저절로 떴다");
    const ch = await js(`GUIDE2.chapters`);
    ok(ch.length === 5, "다섯 마당", ch.map((c) => c.tab));
    ok(ch.map((c) => c.tab).join("|") === "시작 · 영상 넣기|컷 쓰기|영상 보기|모으기 · 비교|작업실", "마당 이름", ch.map((c) => c.tab));
    ok(ch.slice(0, 5).every((c) => c.steps.length >= 4), "움직이는 마당마다 장면이 넷 이상", ch.map((c) => c.steps.length));
    const all = ch.flatMap((c) => c.steps), plain = all.map((s) => [].concat(s).join(" ").replace(/<[^>]+>/g, ""));
    ok(plain.every((s) => s.length >= 20 && s.length <= 110), "장면마다 한두 문장(20~110자)", plain.filter((s) => s.length < 20 || s.length > 110));
    ok(!/5\s*초/.test(plain.join(" ")) && /1초씩/.test(plain.join(" ")), "← → 를 1초라 말한다 (5초라는 말이 없다)");
    ok(!/전체 ?REF/.test(plain.join(" ")) && /REF 보관함/.test(plain.join(" ")), "「REF 보관함」이라 부른다");
    ok(/묻지 않고/.test(plain.join(" ")), "[작업실로] 는 묻지 않고 담긴다고 말한다");
    const ui = await js(`({ tabs: document.querySelectorAll("#gTabs .g2-tab").length, onTab: document.querySelector("#gTabs .g2-tab.on").textContent, cap: document.getElementById("gCap").textContent.length,
      dots: document.querySelectorAll("#gDots s").length, prev: getComputedStyle(document.getElementById("gPrev")).visibility, set: GUIDE2.set, app: !!document.querySelector("#guide .m-app") })`);
    ok(ui.tabs === 5 && /영상 넣기/.test(ui.onTab), "마당 탭 다섯 개, 첫 마당이 켜져 있다", ui);
    ok(ui.cap > 20 && ui.dots === ch[0].steps.length && ui.prev === "hidden", "아래에 한 문장 · 장면 칸 · 첫 장면에는 [이전]이 없다", ui);
    ok(await js(`!!document.querySelector("#guide .h-wrap .mascot svg") && !!document.querySelector("#guide .g2-brand .mascot svg") && !!document.querySelector("#gCap .mascot svg") && /간단/.test(document.getElementById("gCap").textContent)`), "첫 화면에 마스코트가 먼저 나와 인사한다");
    ok(await js(`document.querySelectorAll("#gTabs .g2-steps a").length === GUIDE2.chapters[0].steps.length && document.querySelector("#gTabs .g2-steps a.on").textContent === "인사" && /인사/.test(document.getElementById("gWhere").textContent) && /^전체 1 . 32/.test(document.getElementById("gAll").textContent)`), "왼쪽 차례에 마당과 장면 이름이 보이고, 지금 어디인지 표시된다");
    ok(ui.set === "hello", "첫 장면은 인사 화면이다", ui.set);
    await js(`GUIDE2.go(0,1); 1`); await sleep(2600);
    const ov = await js(`({ set: GUIDE2.set, on: document.querySelector("#guide .g2-spot").className, t: document.querySelector("#guide .g2-spot").textContent })`);
    ok(ov.set === "app" && /on/.test(ov.on) && /dim/.test(ov.on) && /[①②③④]/.test(ov.t), "둘째 장면은 화면 구성 — 구역을 하나씩 짚어 이름표를 붙인다 — " + ov.t, ov);
    await js(`GUIDE2.go(0,0); 1`); await sleep(200);

    console.log("\n[2] 모든 장면이 넘어지지 않는다");
    const d = await js(`GUIDE2.dry()`);
    ok(d.errs.length === 0, "넘어지는 장면이 없다", d.errs);
    ok(d.miss.length === 0, "없는 자리를 가리키는 장면이 없다", d.miss);
    ok(d.steps.length === all.length, "장면 " + d.steps.length + "개를 모두 돌렸다");
    ok(d.over.length === 0, "글자가 칸을 뚫고 나오는 곳이 없다", d.overAt);
    const film = await js(`[GUIDE2.film(0)===GUIDE2.film(1), GUIDE2.film(10)===GUIDE2.film(10), GUIDE2.film(95).slice(0,60)===GUIDE2.film(96).slice(0,60), GUIDE2.TOTAL, GUIDE2.FPS]`);
    ok(!film[0] && film[1] && !film[2] && film[3] === 576 && film[4] === 24, "예시 필름 — 한 장마다 그림이 다르고, 96장마다 컷이 바뀐다", film);

    console.log("\n[3] 넘기기 — 글쇠와 단추");
    await js(`GUIDE2.close(); GUIDE2.open(); 1`); await sleep(300);
    ok(await js(`document.querySelectorAll("#gBar #gDots s i").length === GUIDE2.chapters[0].steps.length && !!document.querySelector("#gBar #gAuto") && /^1 \\/ /.test(document.getElementById("gNo").textContent)`), "무대 아래에 재생 줄이 있다 (재생 · 멈춤 단추, 장면 칸, 몇 번째인지)");
    await sleep(1500);
    const w1 = await js(`parseFloat(document.querySelector("#gDots s.on i").style.width)`); await sleep(900);
    const w2 = await js(`parseFloat(document.querySelector("#gDots s.on i").style.width)`);
    ok(w1 > 0 && w2 > w1, "재생 줄이 차오른다 — 재생되고 있는 것이 보인다", [w1, w2]);
    await key("Space"); await sleep(700); const h1 = await js(`[GUIDE2.auto, parseFloat(document.querySelector("#gDots s.on i").style.width), document.getElementById("gAuto").classList.contains("held")]`); await sleep(900);
    const h2 = await js(`parseFloat(document.querySelector("#gDots s.on i").style.width)`);
    ok(h1[0] === false && h1[2] && Math.abs(h2 - h1[1]) < 0.01, "Space 로 멈추면 재생 줄도 그 자리에 멎는다", [h1, h2]);
    await key("Space"); await sleep(700);
    ok((await js(`GUIDE2.auto`)) === true && (await js(`parseFloat(document.querySelector("#gDots s.on i").style.width)`)) > h2, "다시 누르면 이어서 흐른다");
    await key("Right"); ok((await js(`GUIDE2.at`)).join() === "0,1", "→ 로 다음 장면");
    await key("Left"); ok((await js(`GUIDE2.at`)).join() === "0,0", "← 로 앞 장면");
    await js(`document.getElementById("gNext").click(); 1`); await sleep(100); ok((await js(`GUIDE2.at`)).join() === "0,1", "[다음] 단추");
    await js(`document.querySelectorAll("#gTabs .g2-tab")[2].click(); 1`); await sleep(300);
    const t3 = await js(`({ at: GUIDE2.at, set: GUIDE2.set, cuts: document.querySelectorAll("#guide .m-cut").length, marks: document.querySelectorAll("#guide #g-player .m-mk").length, k: [...document.querySelectorAll("#guide #g-kfull kbd, #guide #g-kinfo kbd")].map(x=>x.textContent) })`);
    ok(t3.at.join() === "2,0" && t3.set === "app", "마당 탭을 누르면 그 마당으로", t3);
    ok(t3.cuts === 6 && t3.marks === 5, "컷 여섯 장과 컷 눈금 다섯 개가 서 있다", t3);
    ok(t3.k.join() === "Enter,Tab", "눈금 옆에 Enter · Tab 단추가 그려져 있다", t3.k);
    await js(`document.querySelectorAll("#gDots s")[4].click(); 1`); await sleep(400);
    const jump = await js(`({ at: GUIDE2.at, f: GUIDE2.player.f })`);
    ok(jump.at.join() === "2,4", "장면 점을 누르면 그 장면으로", jump);
    ok((await js(`GUIDE2.auto`)) === true, "건너뛰면 늘 재생으로 돌아온다");
    /* 모으기 · 비교 — 시각에 소수점이 붙지 않는다 */
    await js(`GUIDE2.go(3,2); 1`); await sleep(2600);
    const ct = await js(`document.getElementById("c-time").textContent`); ok(/^\d+초 \d{2}장$/.test(ct), "비교 재생의 시각이 「N초 NN장」 꼴이다 (소수점 없음) — " + ct);

    /* 재생 줄을 누른 채 긁는다 — 무대가 그 자리의 모습을 바로 보여 주고, 떼면 거기서부터 흐른다 */
    await js(`GUIDE2.go(2,0); 1`); await sleep(500);
    const seg = (j) => js(`(()=>{ const r=document.querySelectorAll("#gDots s")[${j}].getBoundingClientRect(); return {x:r.left,w:r.width-17,y:r.top+r.height/2}; })()`);
    const s0 = await seg(0), sy = Math.round(s0.y), sx = (g, p) => Math.round(g.x + g.w * p);
    const st8 = () => js(`({ at: GUIDE2.at.join(), f: GUIDE2.player ? GUIDE2.player.x : -1, held: GUIDE2.held, fill: parseFloat(document.querySelector("#gDots s.on i").style.width), knob: parseFloat(document.getElementById("gKnob").style.left), want: GUIDE2.want })`);
    wc.sendInputEvent({ type: "mouseDown", x: sx(s0, 0.55), y: sy, button: "left", clickCount: 1 }); await sleep(150); const q1 = await st8();
    wc.sendInputEvent({ type: "mouseMove", x: sx(s0, 0.65), y: sy, button: "left", modifiers: ["leftButtonDown"] }); await sleep(150); const q2 = await st8();
    wc.sendInputEvent({ type: "mouseMove", x: sx(s0, 0.75), y: sy, button: "left", modifiers: ["leftButtonDown"] }); await sleep(150); const q3 = await st8(); await sleep(500); const q3b = await st8();
    ok(q1.held && q2.held && q1.at === "2,0" && q1.f > 20 && q2.f > q1.f + 3 && q3.f > q2.f + 3, "재생 줄을 긁으면 무대의 영상이 그 자리로 바로 따라온다", [q1.f, q2.f, q3.f]);
    ok(Math.abs(q2.fill - 65) < 3 && Math.abs(q3.fill - 75) < 3 && q3.knob > q2.knob && q2.knob > q1.knob, "손잡이와 채움이 손을 그대로 따라온다", [q1, q2, q3]);
    ok(q3b.f === q3.f && q3b.held, "누르고 있는 동안은 그 자리에 멈춰 있다", [q3.f, q3b.f]);
    wc.sendInputEvent({ type: "mouseMove", x: sx(s0, 0.55), y: sy, button: "left", modifiers: ["leftButtonDown"] }); await sleep(150); const q4 = await st8();
    ok(Math.abs(q4.f - q1.f) < 1.5, "뒤로 긁으면 되돌아간다", [q1.f, q4.f]);
    const s2 = await seg(2); wc.sendInputEvent({ type: "mouseMove", x: sx(s2, 0.5), y: sy, button: "left", modifiers: ["leftButtonDown"] }); await sleep(200); const q5 = await st8();
    ok(q5.at === "2,2" && q5.held && Math.abs(q5.fill - 50) < 3, "다른 칸으로 넘어가면 그 장면으로 바뀐다", q5);
    wc.sendInputEvent({ type: "mouseUp", x: sx(s2, 0.5), y: sy, button: "left", clickCount: 1 }); await sleep(900); const q6 = await st8();
    ok(!q6.held && q6.at === "2,2" && q6.fill > q5.fill && (await js(`!document.getElementById("guide").classList.contains("scrub") && !document.getElementById("gStage").classList.contains("fast")`)), "손을 떼면 그 자리에서부터 이어 흐른다", [q5.fill, q6.fill]);
    const s1 = await seg(1); wc.sendInputEvent({ type: "mouseDown", x: sx(s1, 1), y: sy, button: "left", clickCount: 1 }); await sleep(100); wc.sendInputEvent({ type: "mouseUp", x: sx(s1, 1), y: sy, button: "left", clickCount: 1 }); await sleep(2500);
    const q7 = await st8(); ok(q7.at === "2,1" && q7.want && q7.want.join() === "→,←", "칸의 끝을 누르면 시연이 끝난 자리 — 곧 내 차례가 온다", q7);

    console.log("\n[4] 직접 해 보기 — 시연이 끝나면 마스코트가 말을 걸고, 해내야 다음 장면으로 간다");
    const f = () => js(`GUIDE2.player.f`), done = () => js(`GUIDE2.done`), at = async () => (await js(`GUIDE2.at`)).join();
    const want = async (ms) => { for (let t = 0; t < (ms || 30000); t += 150) { const w = await js(`GUIDE2.want`); if (w) return w; await sleep(150); } return null; };
    const until = async (a, ms) => { for (let t = 0; t < (ms || 20000); t += 150) { if ((await at()) === a) return true; await sleep(150); } return false; };
    ok(await js(`document.querySelectorAll("#gTabs .g2-tab").length === 5 && !/직접/.test(document.getElementById("gTabs").textContent)`), "따로 있던 「직접 해보기」 마당은 없다 (다섯 마당)");
    await js(`GUIDE2.go(2,0); 1`); await sleep(700);
    const d0 = await js(`({ tr: GUIDE2.try === null, cls: document.getElementById("guide").classList.contains("try"), hastry: document.querySelectorAll("#gDots s.hastry u").length, n: document.querySelectorAll("#gDots s").length })`);
    ok(d0.tr && !d0.cls, "시연이 흐르는 동안에는 무대가 내 글쇠에 반응하지 않는다", d0);
    ok((await js(`getComputedStyle(document.getElementById("gTry")).display`)) === "none", "시연 동안에는 글쇠 줄이 보이지 않는다");
    ok(d0.hastry === 8 && d0.n === 9, "재생 줄 — 직접 해 보는 장면 칸에는 손 자리가 달려 있다 (9칸 가운데 8칸)", d0);
    const w0 = await want();
    const a0 = await js(`({ cap: document.getElementById("gCap").className, mc: !!document.querySelector("#gCap .mascot"), txt: document.getElementById("gCap").textContent, wait: document.querySelector("#gDots s.on").classList.contains("wait"), next: document.getElementById("gNext").textContent, cls: document.getElementById("guide").classList.contains("try"), now: document.getElementById("q-space").classList.contains("now"), at: GUIDE2.at })`);
    ok(w0 && w0.join() === "Space,Space" && a0.at.join() === "2,0", "시연이 끝나면 그 장면에서 멈춰 내 차례를 기다린다", [w0, a0.at]);
    ok(/ask/.test(a0.cap) && a0.mc && /직접 해 보세요/.test(a0.txt) && /Space/.test(a0.txt), "마스코트가 말풍선으로 말을 건다 — " + a0.txt.slice(0, 40));
    ok((await js(`getComputedStyle(document.getElementById("gTry")).display`)) === "flex", "내 차례가 되면 글쇠 줄이 나타난다");
    ok(a0.wait && a0.cls && a0.now && a0.next === "건너뛰기", "재생 줄의 손 자리가 깜박이고, 무대에 내 차례 표시가 켜진다", a0);
    await sleep(1200); ok((await at()) === "2,0", "해내기 전에는 넘어가지 않는다");
    await key("Space"); await sleep(400);
    /* 재생하는 동안 머리는 장과 장 사이도 지나간다 — 뚝뚝 끊기지 않는다 */
    const xs = await js(`new Promise(r=>{ const a=[]; const t=()=>{ a.push(GUIDE2.player.x); a.length<12 ? requestAnimationFrame(t) : r(a) }; t(); })`);
    ok(new Set(xs.map((x) => x.toFixed(3))).size >= 10 && xs.some((x) => Math.abs(x - Math.round(x)) > 0.05), "재생 중 머리가 화면 한 장마다 조금씩 움직인다 (24장 단위로 끊기지 않는다)", xs.slice(0, 6));
    ok(!(await done()).includes("space"), "한 번만 눌러서는 아직 ✓ 가 아니다");
    const p1 = await f(); await key("Space"); await sleep(150); const p2 = await f(); await sleep(250);
    const g0 = await js(`({ cap: document.getElementById("gCap").className, txt: document.getElementById("gCap").textContent, ok: document.getElementById("q-space").classList.contains("ok"), okd: document.querySelector("#gDots s.on").classList.contains("okd"), n: document.getElementById("gTryN").textContent })`);
    ok(p1 > 24 && (await f()) === p2, "Space 로 재생하고 다시 누르면 멈춘다", [p1, p2]);
    ok(/good/.test(g0.cap) && /좋아요/.test(g0.txt) && g0.ok && g0.okd && /^1 \//.test(g0.n), "해내면 마스코트가 칭찬하고 ✓ 가 붙는다", g0);
    ok(await until("2,1", 6000), "그리고 저절로 다음 장면으로 간다");
    /* ← → */
    ok((await want()).join() === "→,←", "다음 장면도 시연 뒤에 ← → 를 해 보라고 한다");
    const f0 = await f(); await key("Right"); const f1 = await f(); ok(f1 - f0 === 24, "→ 는 1초(24장) 뒤로", [f0, f1]);
    ok((await js(`document.querySelector("#gCap kbd.ok").textContent`)) === "→", "누른 글쇠는 말풍선에서 초록으로 바뀐다");
    await key("Left"); ok((await f()) === f0 && (await done()).includes("arrow"), "← 는 1초 앞으로 — 둘 다 해야 ✓");
    await sleep(250); const hx = await js(`(()=>{ const h=document.querySelector('#guide #g-player [data-p="head"]'); return [parseFloat(h.style.left), (GUIDE2.player.f/575)*100] })()`);
    ok(Math.abs(hx[0] - hx[1]) < 0.01, "재생바 머리가 그 장의 자리에 정확히 선다", hx);
    ok(await until("2,2", 6000), "다음 장면(D · F)으로");
    ok((await want()).join() === "F,D", "D · F 를 해 보라고 한다");
    const e0 = await f(); await key("F"); ok((await f()) === e0 + 1, "F 는 한 프레임 뒤로"); await key("D"); ok((await f()) === e0 && (await done()).includes("df"), "D 는 한 프레임 앞으로");
    ok(await until("2,3", 6000), "다음 장면(Shift + 끌기)으로");
    ok((await want(40000)).join() === "snap", "Shift 를 누른 채 재생바를 끌어 보라고 한다");
    const tr = await js(`(()=>{ const r=document.querySelector('#guide #g-player [data-p="track"]').getBoundingClientRect(); return {x:r.left,y:r.top+r.height/2,w:r.width}; })()`);
    const px = (fr) => Math.round(tr.x + (fr / 575) * tr.w), fpx = 575 / tr.w;
    wc.sendInputEvent({ type: "mouseDown", x: px(150), y: Math.round(tr.y), button: "left", clickCount: 1 }); await sleep(80);
    const m0 = await f();
    wc.sendInputEvent({ type: "mouseMove", x: px(155), y: Math.round(tr.y), button: "left", modifiers: ["leftButtonDown"] }); await sleep(120);
    wc.sendInputEvent({ type: "mouseMove", x: px(160), y: Math.round(tr.y), button: "left", modifiers: ["leftButtonDown"] }); await sleep(250);
    const m1 = await f();
    wc.sendInputEvent({ type: "mouseMove", x: px(180), y: Math.round(tr.y), button: "left", modifiers: ["shift", "leftButtonDown"] }); await sleep(250);
    const snap = await f();
    wc.sendInputEvent({ type: "mouseUp", x: px(180), y: Math.round(tr.y), button: "left", clickCount: 1 }); await sleep(60);
    ok(Math.abs(m0 - 150) <= fpx + 2 && Math.abs(m1 - 160) <= fpx + 2, "재생바를 누르고 끌면 머리가 손을 그대로 따라온다", [m0, m1]);
    ok(snap === 192 && (await done()).includes("shift"), "Shift + 끌기 — 180장 근처에서 192장(3번째 컷의 시작)에 붙는다", snap);
    ok(await until("2,4", 6000), "다음 장면(I · O)으로");
    ok((await want()).join() === "I,O", "I · O 를 해 보라고 한다");
    await key("I"); const i0 = await f(); await key("Right"); await key("Right"); await key("O");
    const io = await js(`({ a: GUIDE2.player.inF, o: GUIDE2.player.outF, t: document.querySelector("#guide #g-io u").textContent })`);
    ok(io.a === i0 && io.o === i0 + 48 && /→/.test(io.t) && (await done()).includes("io"), "I · O 로 구간이 잡힌다", io);
    ok(await until("2,6", 30000), "해 볼 것이 없는 장면(내보내기)은 저절로 지나간다");
    ok((await want()).join() === "↑,↓", "↑ ↓ 를 해 보라고 한다");
    await key("Down"); await key("Down"); await key("Up"); ok((await js(`GUIDE2.try.vol`)) === 95 && (await done()).includes("vol"), "↑ ↓ 로 소리가 5%씩");
    ok(await until("2,7", 6000), "다음 장면(Tab · Enter)으로");
    ok((await want()).join() === "Tab,Enter,Esc", "Tab · Enter · Esc 를 해 보라고 한다");
    await key("Tab"); ok(await js(`document.getElementById("g-info").classList.contains("on")`), "Tab 으로 영상 정보가 뜬다");
    await key("Enter"); ok(await js(`GUIDE2.try.full && document.getElementById("g-player").classList.contains("full")`), "Enter 로 전체화면");
    ok(!(await done()).includes("enter"), "Esc 로 나오기 전에는 아직 ✓ 가 아니다");
    await key("Escape"); ok((await on()) && !(await js(`document.getElementById("g-player").classList.contains("full")`)) && (await done()).includes("enter") && (await done()).includes("tab"), "Esc 는 전체화면에서 나온다 (사용법은 그대로)");
    ok(await until("2,8", 6000), "마지막 장면(복사)으로");
    ok((await want()).join() === "Ctrl+C", "Ctrl+C 를 해 보라고 한다");
    await key("C", ["control"]); ok((await done()).includes("copy"), "Ctrl+C 로 복사");
    await sleep(2200); ok((await at()) === "3,0", "해내면 다음 마당으로 넘어간다", await at());
    /* 시연을 따라 눌러도 다음 장면으로 넘어가지 않는다 — 곧바로 내 차례가 열리고 그 글쇠가 먹는다 */
    await js(`GUIDE2.go(2,1); 1`); await sleep(900); const y0 = await js(`GUIDE2.want`);
    await key("Right"); await sleep(400); const y1 = await js(`({ at: GUIDE2.at.join(), want: GUIDE2.want })`);
    ok(y0 === null && y1.at === "2,1" && y1.want && y1.want.join() === "←", "시연 도중 → 를 따라 누르면 넘어가지 않고 바로 내 차례가 된다 (→ 는 해낸 것으로)", y1);
    await js(`GUIDE2.go(2,1); 1`); await sleep(700); await key("F"); await sleep(300);
    ok((await at()) === "2,1" && (await js(`GUIDE2.want`)) === null, "그 장면과 상관없는 글쇠는 시연을 건드리지 않는다");
    /* 무대를 누르면 멈추고, 다시 누르면 이어 본다 */
    await js(`GUIDE2.go(3,0); 1`); await sleep(500); await js(`document.querySelector("#guide .g2-stage").click(); 1`); await sleep(150);
    const z1 = await js(`[GUIDE2.auto, getComputedStyle(document.getElementById("gPause")).display]`); await js(`document.querySelector("#guide .g2-stage").click(); 1`); await sleep(150);
    ok(z1[0] === false && z1[1] === "flex" && (await js(`GUIDE2.auto`)) === true, "무대를 누르면 멈춤 표시가 뜨고, 다시 누르면 이어 본다", z1);
    await js(`document.querySelectorAll("#gTabs .g2-steps a")[2].click(); 1`); await sleep(300); ok((await at()) === "3,2", "왼쪽 차례의 장면 이름을 누르면 그 장면으로 간다");
    /* 컷 누르기 · 무대 안 단추 */
    await js(`GUIDE2.go(1,0); 1`); ok((await want()).join() === "cut", "컷 쓰기 — 컷을 직접 눌러 보라고 한다");
    await js(`document.getElementById("g-c3").click(); 1`); ok((await f()) === 3 * 96 + 38 && await js(`document.getElementById("g-c3").classList.contains("now")`) && (await done()).includes("cut"), "컷을 누르면 영상이 그 장면으로 간다");
    const cnt = await js(`document.getElementById("gTryN").textContent + "|" + document.querySelectorAll("#gTry .g2-q.ok").length + "|" + document.getElementById("gTry").classList.contains("all")`);
    ok(cnt === "10 / 10|10|true", "열 가지를 다 해 보면 아래 줄이 모두 ✓", cnt);
    /* 건너뛰기 · 다시 보기 · 아래 줄 */
    await js(`GUIDE2.go(2,2); 1`); await want(); await js(`document.getElementById("g-pf").click(); 1`); const b0 = await f(); await js(`document.getElementById("g-pf").click(); 1`);
    ok((await f()) === b0 + 1, "내 차례에는 무대 안의 [▌▶] 단추도 눌린다");
    await js(`document.getElementById("gAuto").click(); 1`); await sleep(300);
    ok((await at()) === "2,2" && (await js(`GUIDE2.want`)) === null, "[↺] 를 누르면 시연을 처음부터 다시 본다");
    await want(); await js(`document.getElementById("gNext").click(); 1`); await sleep(300);
    ok((await at()) === "2,3" && (await js(`GUIDE2.want`)) === null, "[건너뛰기] 를 누르면 해 보지 않고 넘어간다");
    await js(`document.getElementById("q-io").click(); 1`); await sleep(300); ok((await at()) === "2,4", "아래 줄의 글쇠를 누르면 그것을 가르치는 장면으로 간다");
    const leak = await js(`({ t: (typeof pv!=="undefined" && pv ? pv.currentTime : 0), full: !!document.fullscreenElement })`);
    ok(!leak.t && !leak.full, "글쇠가 뒤쪽 본 화면으로 새지 않았다", leak);

    console.log("\n[5] 닫기 · 다시 보지 않기 · 다시 열기");
    await key("Escape"); ok(!(await on()), "Esc 로 닫힌다");
    const ver = await js(`[localStorage.getItem("cg_guide"), APP_VERSION]`); ok(ver[0] === ver[1], "본 버전이 적힌다 (다음 버전에서 한 번 더 뜬다)", ver);
    ok(await js(`GUIDE2.try === null && document.querySelector("#guide .g2-cam").innerHTML === ""`), "닫으면 무대도 비운다");
    await js(`document.getElementById("guideBtn").click(); 1`); await sleep(300);
    ok((await on()) && (await js(`GUIDE2.at`)).join() === "0,0", "[📖 사용법] 으로 처음부터 다시 연다");
    await js(`document.getElementById("gAgain").checked = true; document.getElementById("gSkip").click(); 1`); await sleep(100);
    ok((await js(`localStorage.getItem("cg_guide")`)) === "off" && !(await on()), "[다시 보지 않기] 를 켜고 닫으면 off 로 적힌다");
    wc.reload(); await sleep(4200); ok(!(await on()), "다시 켜도 저절로 뜨지 않는다");
    await js(`$("dlg").classList.remove("on"); 1`);

    console.log("\n[6] 저절로 흐른다 · 작은 창에도 든다");
    await js(`GUIDE2.open(); 1`); await sleep(9500);
    const flow = await js(`GUIDE2.at`); ok(flow[0] === 0 && flow[1] >= 1, "가만히 두면 다음 장면으로 넘어간다", flow);
    win.setContentSize(900, 620); await sleep(500);
    const fit = await js(`(()=>{ const b=document.querySelector("#guide .g2-box").getBoundingClientRect(), s=document.querySelector("#guide .g2-stage").getBoundingClientRect(); return { w: innerWidth, h: innerHeight, box:[Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)], st: Math.round(s.width) }; })()`);
    ok(fit.box[0] >= 0 && fit.box[1] >= 0 && fit.box[2] <= fit.w && fit.box[3] <= fit.h && fit.st >= 400, "900×620 창에서도 상자가 창 안에 든다", fit);
    await js(`GUIDE2.close(); 1`);
    ok((await js(`GUIDE2.errs`)).length === 0 && errs.length === 0, "화면 오류가 없다", errs.slice(0, 3));
  } catch (e) { console.log("  ✗ 시험이 넘어졌다:", e.stack || e); fail++; }
  console.log(fail ? `\n실패 ${fail}건` : "\n모두 통과");
  app.exit(fail ? 1 : 0);
});
