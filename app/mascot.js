/* ================= 마스코트 (12/27) =================
   앱 아이콘의 16×16 도트 얼굴(폴더에 종이 한 장)을 화면에도 세운다 — "마스코트를 모션그래픽으로 써서
   프로그램이 좀 더 고퀄리티 느낌이 나게. 너무 쓰진 말고."
   그래서 딱 세 군데 — 본 화면 머리의 이름 옆(작게) · 아무것도 열지 않은 빈 화면 한가운데 · 사용법 제목 옆.
   움직임은 도트 그림답게 한 칸씩만:
     · 평소(idle)  가끔 눈을 깜빡이고, 종이가 한 칸 올라왔다 내려간다
     · 일할 때(work)  종이를 한 칸씩 밀어 올리고, 눈이 좌우로 읽는다 (추출하는 동안)
     · 끝났을 때(yay)  두 번 폴짝 뛰고 눈웃음
   「움직임 줄이기」를 켠 컴퓨터에서는 가만히 있는다. */
(function () {
"use strict";
const ART = ["__############__", "_##############_", "################", "######WWWWWw####", "##YYYYWWWWWw####", "##YYYYWWWWWw####",
  "##YYYYYYYYYYYY##", "##YYYYYYYYYYYY##", "##YKKYYYYYYKKY##", "##YKKYYYYYYKKY##", "##YYYYYYYYYYYY##", "##YYYKYYYYKYYY##",
  "##YYYYKKKKYYYY##", "##yyyyyyyyyyyy##", "_##############_", "__############__"];
const DOT = { "#": "#2a2927", Y: "#d8d2c6", y: "#aaa497", W: "#f4f2ee", w: "#bdbab3", K: "#191817" };
const cell = (q, r, c) => `<rect x="${q}" y="${r}" width="1.02" height="1.02" fill="${c}"/>`;
function svg() {
  let base = "", paper = "", eyeL = "", eyeR = "", mouth = "";
  for (let r = 0; r < 16; r++) for (let q = 0; q < 16; q++) {
    const ch = ART[r][q]; if (ch === "_") continue;
    if (ch === "W" || ch === "w") { base += cell(q, r, DOT["#"]); paper += cell(q, r, DOT[ch]); }
    else if (ch === "K" && r <= 9) { base += cell(q, r, DOT.Y); if (q < 8) eyeL += cell(q, r, DOT.K); else eyeR += cell(q, r, DOT.K); }
    else if (ch === "K") { base += cell(q, r, DOT.Y); mouth += cell(q, r, DOT.K); }
    else base += cell(q, r, DOT[ch]);
  }
  /* 종이는 폴더 뒤에서 올라온다 — 폴더 앞판(6행부터)을 종이 위에 다시 덮는다 */
  let front = ""; for (let q = 2; q < 14; q++) front += cell(q, 6, DOT.Y);
  return `<svg viewBox="0 0 16 16" aria-hidden="true"><g class="mc-all">${base}<g class="mc-paper">${paper}</g>${front}<g class="mc-eyes"><g class="mc-eye">${eyeL}</g><g class="mc-eye">${eyeR}</g></g><g class="mc-mouth">${mouth}</g></g></svg>`;
}
const css = `
.mascot{display:inline-block;width:24px;height:24px;line-height:0;flex:none;vertical-align:middle}
.mascot svg{display:block;width:100%;height:100%;shape-rendering:crispEdges;overflow:visible}
.mascot .mc-eye{transform-box:fill-box;transform-origin:50% 100%;animation:mcBlink 5.6s steps(1) infinite}
.mascot .mc-paper{animation:mcPeek 7.4s steps(1) infinite}
@keyframes mcBlink{0%,100%{transform:none}93%{transform:scaleY(.5)}96%{transform:none}}
@keyframes mcPeek{0%,100%{transform:none}46%{transform:translateY(-1px)}58%{transform:none}}
.mascot.work .mc-paper{animation:mcFeed 1.05s steps(1) infinite}
.mascot.work .mc-eyes{animation:mcRead 2.1s steps(1) infinite}
.mascot.work .mc-eye{animation:none}
@keyframes mcFeed{0%{transform:none}34%{transform:translateY(-1px)}67%{transform:translateY(-2px)}}
@keyframes mcRead{0%,100%{transform:none}25%{transform:translateX(1px)}50%{transform:none}75%{transform:translateX(-1px)}}
.mascot.yay .mc-all{animation:mcHop .46s steps(1) 2}
.mascot.yay .mc-eye{animation:none;transform:scaleY(.5)}
.mascot.yay .mc-paper{animation:none;transform:translateY(-1px)}
@keyframes mcHop{0%,100%{transform:none}30%{transform:translateY(-1px)}55%{transform:translateY(-2px)}80%{transform:translateY(-1px)}}
@media (prefers-reduced-motion:reduce){.mascot *{animation:none!important}}
`;
{ const st = document.createElement("style"); st.id = "mascot-css"; st.textContent = css; document.head.appendChild(st); }
let state = "idle", timer = null;
function paint(el) { el.classList.toggle("work", state === "work"); el.classList.toggle("yay", state === "yay"); }
function mount(el) { if (!el) return null; el.classList.add("mascot"); el.innerHTML = svg(); paint(el); return el; }
function set(s) { if (s === state) return; state = s; clearTimeout(timer); document.querySelectorAll(".mascot").forEach(paint); if (s === "yay") timer = setTimeout(() => set("idle"), 1500); }
window.MASCOT = { svg, mount, set, html: (cls) => `<span class="mascot${cls ? " " + cls : ""}">${svg()}</span>`, get state() { return state; } };
document.querySelectorAll("[data-mascot]").forEach(mount);
})();
