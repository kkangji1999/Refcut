/* ================= 사용법 (12/27 새로 지었다) =================
   ★ 왜 새로 지었나 — 예전 안내는 9월에 만든 것이라 그 뒤에 생긴 작업실 · 구조 분석 · 트리트가 빠져 있었고,
     없어진 기능(5초 이동)까지 말하고 있었다. 화면도 740px 안에 8px 글자로 그려 읽기 힘들었다.
     "정확하게, 자연스러운 모션그래픽으로, 누가 봐도 알 수 있게. 간단한 단축키는 직접 눌러 보면서." (12/27 요청)
   지금은 —
     · 무대를 크게(960×500, 창에 맞춰 늘어난다) 세우고, 말하는 곳으로 카메라가 다가간다
     · 손가락(커서)이 실제로 누르고 끌고, 글쇠를 누르면 그 글쇠가 화면에 뜬 다음 그 일이 일어난다
     · 예시 영상은 이 파일이 그리는 여섯 컷짜리 필름이다 — 한 프레임 · 1초 · 컷 눈금이 숫자 그대로 움직인다
     · 마지막 마당 「직접 해보기」는 진짜 키보드와 마우스에 반응한다 (눌러 본 글쇠마다 ✓)
   마당 —  ① 넣기  ② 컷 쓰기  ③ 영상 보기  ④ 모으기 · 비교  ⑤ 작업실  ⑥ 직접 해보기
   밖에서 쓰는 것 — openGuide() · closeGuide() · GUIDE2.key(e) (index.html 의 글쇠 처리가 부른다) · GUIDE2.dry() (시험)
   ★ 장면은 '앞 장면이 끝난 모습'에서 이어진다. 아무 장면으로 건너뛰면 그 무대를 새로 세우고 앞 장면들을
     기다림 없이 한 번 돌려 같은 모습을 만든 뒤 그 장면을 튼다 — 그래서 장면마다 처음 모습을 따로 적지 않는다. */
(function () {
"use strict";
const W = 960, H = 500, FPS = 24, CUT = 96, NCUT = 6, TOTAL = CUT * NCUT, KEY = "cg_guide";
const X = { cancel: true };
const root = document.getElementById("guide"); if (!root) return;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const pad2 = (n) => String(n).padStart(2, "0");
const tstr = (f) => { f = Math.max(0, Math.round(f)); return Math.floor(f / FPS) + "초 " + pad2(f % FPS) + "장"; };

/* ---------- 예시 필름 — 여섯 컷, 컷마다 4초(96장). 몇 번째 장이든 그 장을 그대로 그린다 ---------- */
const PAL = [["#3b4654", "#232a33"], ["#5b4838", "#2f251d"], ["#31504a", "#1c2e2a"], ["#4c3c52", "#2a212e"], ["#55503a", "#2e2b1f"], ["#222b38", "#12171e"]];
const CUTNAME = ["걷는 사람", "달리는 차", "튀는 공", "돌아보는 얼굴", "날아가는 새", "불 켜지는 도시"];
function film(f, shift) {
  f = Math.max(0, Math.min(TOTAL - 1, Math.round(f)));
  const k = Math.floor(f / CUT), p = Math.min(1, ((f % CUT) + (shift || 0)) / CUT), bg = PAL[k][0], gr = PAL[k][1], ink = "#0d0c0b", lt = "#d8d2c6", r = (n) => Math.round(n * 10) / 10;
  let o = `<rect width="160" height="90" fill="${bg}"/>`;
  if (k === 0) { const x = r(22 + p * 116), sw = r(Math.sin(f * 0.8) * 5);
    o += `<circle cx="124" cy="22" r="9" fill="${lt}" opacity=".85"/><rect y="70" width="160" height="20" fill="${gr}"/>`
      + `<g stroke="${ink}" stroke-width="3" stroke-linecap="round"><path d="M${x} 58L${r(x - sw)} 73"/><path d="M${x} 58L${r(x + sw)} 73"/><path d="M${x} 48L${r(x + sw * 0.8)} 57" stroke-width="2.4"/></g>`
      + `<rect x="${r(x - 4)}" y="44" width="8" height="16" rx="3" fill="${ink}"/><circle cx="${x}" cy="39" r="4.6" fill="${ink}"/>`; }
  else if (k === 1) { const x = r(-34 + p * 196); o += `<rect y="62" width="160" height="28" fill="${gr}"/>`;
    for (let i = 0; i < 6; i++) o += `<rect x="${r(((i * 34 - p * 136) % 204 + 204) % 204 - 22)}" y="76" width="16" height="2.4" fill="${lt}" opacity=".35"/>`;
    o += `<rect x="${x}" y="50" width="42" height="13" rx="4" fill="${ink}"/><rect x="${r(x + 9)}" y="41" width="22" height="11" rx="4" fill="${ink}"/><rect x="${r(x + 13)}" y="44" width="14" height="6" rx="2" fill="${lt}" opacity=".5"/>`
      + `<circle cx="${r(x + 10)}" cy="64" r="4.6" fill="${ink}"/><circle cx="${r(x + 32)}" cy="64" r="4.6" fill="${ink}"/><circle cx="${r(x + 10)}" cy="64" r="1.6" fill="${lt}"/><circle cx="${r(x + 32)}" cy="64" r="1.6" fill="${lt}"/>`; }
  else if (k === 2) { const x = r(18 + p * 124), up = Math.abs(Math.sin(p * Math.PI * 3)) * 40, y = r(60 - up);
    o += `<rect y="68" width="160" height="22" fill="${gr}"/><ellipse cx="${x}" cy="71" rx="${r(9 - up * 0.12)}" ry="2" fill="${ink}" opacity=".6"/><circle cx="${x}" cy="${y}" r="8" fill="${lt}"/>`; }
  else if (k === 3) { const e = r((p - 0.5) * 10);
    o += `<path d="M48 90Q48 68 80 68Q112 68 112 90Z" fill="${ink}"/><circle cx="80" cy="42" r="23" fill="${lt}"/>`
      + `<circle cx="${r(72 + e)}" cy="40" r="2.7" fill="${ink}"/><circle cx="${r(88 + e)}" cy="40" r="2.7" fill="${ink}"/>`
      + `<path d="M${r(73 + e * 0.5)} 52Q${r(80 + e * 0.5)} ${r(53 + p * 6)} ${r(87 + e * 0.5)} 52" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`; }
  else if (k === 4) { o += `<rect x="${r(96 - p * 30)}" y="16" width="38" height="9" rx="4.5" fill="${lt}" opacity=".3"/><rect x="${r(30 - p * 18)}" y="30" width="26" height="7" rx="3.5" fill="${lt}" opacity=".22"/>`
      + `<path d="M0 90L0 74Q40 60 80 72Q120 82 160 68L160 90Z" fill="${gr}"/>`;
    for (let i = 0; i < 3; i++) { const x = r(14 + p * 126 - i * 17), y = r(46 - p * 16 + i * 9), w = r(2.5 + Math.sin(f * 0.9 + i) * 2);
      o += `<path d="M${r(x - 6)} ${y}Q${r(x - 3)} ${r(y - w - 2)} ${x} ${y}Q${r(x + 3)} ${r(y - w - 2)} ${r(x + 6)} ${y}" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`; } }
  else { const B = [[6, 22, 34], [32, 18, 50], [54, 26, 40], [84, 20, 58], [108, 24, 36], [136, 18, 46]], lit = Math.floor(p * 30) + 2; let n = 0;
    o += `<circle cx="130" cy="16" r="7" fill="${lt}" opacity=".8"/>`;
    B.forEach(([x, w, h]) => { o += `<rect x="${x}" y="${90 - h}" width="${w}" height="${h}" fill="${gr}"/>`;
      for (let yy = 90 - h + 5; yy < 84; yy += 9) for (let xx = x + 4; xx < x + w - 5; xx += 7) { n++; const on = ((n * 7) % 30) < lit;
        o += `<rect x="${xx}" y="${yy}" width="3.4" height="4.4" fill="${on ? lt : ink}" opacity="${on ? 0.9 : 0.5}"/>`; } }); }
  return o;
}
const thumbs = {};
const thumb = (f) => thumbs[f] || (thumbs[f] = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">${film(f)}</svg>`));
const sharp = (k) => k * CUT + 38, first = (k) => k * CUT;          // 분석 프레임(컷 안의 또렷한 한 장) · 스타트 프레임(컷의 첫 장)
/* 왼쪽 「추출 기록」 줄에는 내가 실제로 뽑아 둔 기록을 쓴다 (9/23 "진짜 추출 기록이 들어가 있어야 한다") */
function records() {
  let a = []; try { if (typeof HIST !== "undefined") a = (HIST || []).filter((j) => j && !j.archived).slice(0, 3).map((j) => ({ n: j.name, c: (j.shots || []).length, img: ((j.shots || [])[0] || {}).url || "" })); } catch (e) {}
  const d = [["인터뷰_02.mov", 9, 3], ["무드컷.mp4", 7, 4], ["제품_클로즈업.mp4", 11, 2]];
  while (a.length < 3) { const x = d[a.length]; a.push({ n: x[0], c: x[1], img: thumb(sharp(x[2])) }); }
  return a;
}

/* ---------- 재생기 (본 화면 무대와 「직접 해보기」가 같이 쓴다) ---------- */
/* ★ 조작감 (12/27 "무조건 조작감이 좋아야 한다" · "재생바가 뚝뚝 끊긴다") —
   그림(필름)은 24장 단위로 바뀌지만 재생바의 머리는 장과 장 사이도 지나간다. 그래서 자리(x)와 장(f)을 따로 둔다.
     set(x)   그 자리로 바로 — 재생 · 끌기처럼 화면 한 장마다 부르는 곳
     jump(f)  그 장으로 — 그림은 곧바로 바뀌고 머리는 짧게 미끄러져 간다 (← → · D F · 컷 누르기) */
function mkPlayer(el) {
  const g = (k) => el.querySelector(`[data-p="${k}"]`), pct = (f) => (f / (TOTAL - 1)) * 100, lim = (f) => Math.max(0, Math.min(TOTAL - 1, f));
  let raf = 0, shown = -1;
  const pos = (x) => { g("fill").style.width = pct(x) + "%"; g("head").style.left = pct(x) + "%"; };
  const draw = (fr) => { if (fr === shown) return; shown = fr; g("film").innerHTML = film(fr); g("time").textContent = tstr(fr) + " / " + TOTAL / FPS + "초"; };
  const P = { f: 0, x: 0, inF: null, outF: null, el,
    set(f) { cancelAnimationFrame(raf); P.x = lim(f); P.f = Math.round(P.x); draw(P.f); pos(P.x); return P; },
    jump(f, ms) { cancelAnimationFrame(raf); const a = P.x, b = lim(Math.round(f)); P.f = b; draw(b);
      if (fitEl.classList.contains("fast") || a === b) { P.x = b; pos(b); return P; }
      const t0 = performance.now(), d = ms || 170;
      const tick = () => { const p = Math.min(1, (performance.now() - t0) / d); P.x = a + (b - a) * (1 - Math.pow(1 - p, 3)); pos(P.x); if (p < 1) raf = requestAnimationFrame(tick); };
      tick(); return P; },
    io() { const b = g("band"), t = g("iot"), a = P.inF, o = P.outF, none = a == null && o == null;
      if (none) b.style.opacity = 0; else { b.style.left = pct(a == null ? 0 : a) + "%"; b.style.width = Math.max(0.6, pct(o == null ? TOTAL - 1 : o) - pct(a == null ? 0 : a)) + "%"; b.style.opacity = 1; }
      if (t) t.textContent = none ? "전체" : (a == null ? "처음" : tstr(a)) + " → " + (o == null ? "끝" : tstr(o)); return P; } };
  return P;
}
const trackHTML = () => `<div class="m-track" data-p="track"><i class="m-rail"></i><i class="m-band" data-p="band"></i><i class="m-fill" data-p="fill"></i>`
  + [1, 2, 3, 4, 5].map((k) => `<i class="m-mk" style="left:${(k * CUT / (TOTAL - 1)) * 100}%"></i>`).join("") + `<i class="m-hd" data-p="head"></i></div>`;

/* ================= 무대 ================= */
const SETS = {};
/* 본 화면 — 왼쪽(넣기 · 기록) · 가운데(원본 영상) · 오른쪽(캡쳐된 컷). empty 면 아직 아무것도 뽑지 않은 처음 모습 */
function appHTML(empty) {
  const rec = records(), row = (j, i, id) => `<div class="m-hr"${id ? ` id="${id}"` : ""}><em>${3 - i}</em><img src="${esc(j.img)}" alt=""><span><b>${esc(j.n)}</b><small>${j.c}장</small></span></div>`;
  const cuts = [0, 1, 2, 3, 4, 5].map((k) => `<div class="m-cut" id="g-c${k}"><img src="${thumb(sharp(k))}" alt=""><i class="m-now">▶ 재생 중</i><i class="m-heart" id="g-h${k}">♡</i><span>레퍼런스_CUT_${pad2(k + 1)}</span></div>`).join("");
  return `<div class="m-app${empty ? " empty" : ""}" id="g-app">
  <div class="m-side" id="g-side">
    <div class="m-logo">REFTOWN</div>
    <div class="m-in" id="g-in">
    <div class="m-drop" id="g-drop"><span>🎬</span><div><b>영상 파일 끌어다 놓기</b><small>눌러서 골라도 됩니다 · 여러 개 가능</small></div></div>
    <div class="m-url"><span class="m-fld" id="g-url">🔗 <i id="g-urlt">주소 붙여넣기</i></span><span class="m-b" id="g-q">1080p</span><span class="m-b pri" id="g-add">추가</span></div>
    <div class="m-hint">유튜브 · 비메오 · 인스타 · TVCF</div>
    <div class="m-queue" id="g-queue"></div>
    <div class="m-run" id="g-run">추출 시작</div>
    <div class="m-prog" id="g-prog"><i></i></div><div class="m-stat" id="g-stat"></div>
    </div>
    <div class="m-hwrap" id="g-histw"><div class="m-h">추출 기록</div><div id="g-hist">${empty ? "" : row({ n: "레퍼런스_01.mp4", c: 6, img: thumb(sharp(0)) }, -1, "g-h0row")}${rec.map((j, i) => row(j, i)).join("")}</div></div>
  </div>
  <div class="m-main">
    <div class="m-head"><b>REFTOWN</b><span class="sp"></span><span class="m-hb" id="g-fav">♡ 즐겨찾기 <b id="g-favn">20</b></span><span class="m-hb" id="g-cmp">◫ 비교 재생</span><span class="m-hb" id="g-room">🗂 작업실</span><span class="m-hb">🔍 루페 <small>공유 REF ↗</small></span><span class="m-hb" id="g-keys">⌨ 단축키</span></div>
    <div class="m-title" id="g-title"><b>레퍼런스_01.mp4</b><i class="n">6장</i><i>2026.12.27</i></div>
    <div class="m-hello" id="g-hello">${window.MASCOT ? MASCOT.html() : ""}<b>영상을 넣으면 컷이 바뀔 때마다 대표 프레임을 한 장씩 뽑습니다</b><small>왼쪽에 영상 파일을 끌어다 놓거나 주소를 붙여넣고 [추출 시작]</small></div>
    <div class="m-body" id="g-body">
      <div class="m-pane" id="g-player">
        <div class="m-ph" id="g-ph"><span>원본 영상 <b>레퍼런스_01.mp4</b></span><span class="sp"></span><span class="m-b xs">♡</span><span class="m-b xs">⬇ 영상</span><span class="m-b xs" id="g-bcmp">◫ 비교</span><span class="m-b xs" id="g-broom">🗂 작업실로</span><span class="m-b xs" id="g-codec">⇄ 코덱</span><span class="m-b xs" id="g-shrink">⇣ 용량</span></div>
        <div class="m-screen" id="g-screen"><svg viewBox="0 0 160 90" data-p="film"></svg>
          <div class="m-info" id="g-info" data-ov><b>ℹ 영상 정보 · 코덱</b><span>파일</span><i>레퍼런스_01.mp4</i><span>해상도</span><i>1920×1080 (16:9)</i><span>길이</span><i>24초</i><span>프레임</span><i>24 fps</i><span>용량</span><i>12.4 MB</i><span>코덱</span><i>H.264 · AAC</i></div>
          <div class="m-fullhint" id="g-fullhint">⛶ 전체화면 — Esc 로 나갑니다</div>
          <div class="m-toast" id="g-toast" data-ov></div>
          <div class="m-doc" id="g-doc" data-ov><div class="m-doch">● ● ●　피그마 · 슬랙 · 문서</div><div class="m-docb"><i></i><i></i><img id="g-pasted" src="${thumb(sharp(1))}" alt=""></div></div></div>
        <div class="m-time" data-p="time"></div>
        <div class="m-ctl"><span class="m-pb" id="g-play">▶</span><span class="m-pb s" id="g-pd">◀▌</span><span class="m-pb s" id="g-pf">▌▶</span>${trackHTML()}<span class="m-pb s">ℹ</span><span class="m-pb s">🔊</span></div>
        <div class="m-bar"><span class="m-grp" id="g-io"><small>구간</small><span class="m-b xs" id="g-in">⟦ 인</span><u data-p="iot">전체</u><span class="m-b xs" id="g-out">아웃 ⟧</span></span>
          <span class="m-grp" id="g-exp"><small>내보내기</small><span class="m-b xs" id="g-e1">🖼 연속</span><span class="m-b xs" id="g-e2">🎵 음원</span><span class="m-b xs" id="g-e3">🎬 영상</span></span>
          <span class="m-grp" id="g-grabs"><span class="m-b xs" id="g-grab">📷 저장</span><span class="m-b xs" id="g-copy">📋 복사</span></span>
          <span class="m-b xs" id="g-mark">⋮ 눈금</span><span class="m-b xs" id="g-kfull">⛶ 전체화면 <kbd>Enter</kbd></span><span class="m-b xs" id="g-kinfo">ℹ 정보 <kbd>Tab</kbd></span>
          <span class="m-res" id="g-res" data-ov></span></div>
      </div>
      <div class="m-pane" id="g-cuts">
        <div class="m-ph"><span>캡쳐된 컷 <b>6장</b></span><span class="sp"></span><span class="m-seg"><span class="on" id="g-tabA">분석 프레임</span><span id="g-tabS">스타트 프레임</span></span></div>
        <div class="m-selbar" id="g-selbar"><b id="g-seln">1장</b><span class="m-b xs">♥ 즐겨찾기</span><span class="m-b xs" id="g-seldl">⬇ 저장</span><span class="m-b xs">📋 복사</span><span class="m-b xs">해제</span></div>
        <div class="m-grid" id="g-grid">${cuts}</div>
        <div class="m-name" id="g-name"><small>저장 네이밍</small><div class="m-nrow"><span class="m-fld s"><i class="v">레퍼런스</i></span><u>_</u><span class="m-fld s"><i class="v">CUT</i></span><u>_</u><span class="m-fld s" id="g-seg2"><i id="g-seg2t">추가</i></span><em>_01</em></div><div id="g-fname">레퍼런스_CUT_01.png</div></div>
      </div>
    </div>
  </div>
  <div class="m-flyer" id="g-flyer"></div></div>`;
}
/* 첫 화면 — 마스코트가 먼저 나와 인사한다 (12/27 "시그니처 캐릭터가 먼저 나와서 간단히 알려 주겠다는 안내") */
SETS.hello = () => `<div class="h-wrap">${window.MASCOT ? MASCOT.html("h-mc") : ""}<b>Reftown 사용법</b><small>영상에서 컷이 바뀔 때마다 한 장씩 뽑아, 레퍼런스로 모아 두는 도구</small>
  <div class="h-list"><span><i>1</i>화면 구성</span><span><i>2</i>영상 넣기</span><span><i>3</i>컷 쓰기</span><span><i>4</i>영상 보기</span><span><i>5</i>모으기 · 작업실</span></div>
  <em>중간중간 <u>직접 눌러 보는 구간</u>이 있어요 · 아래 재생 줄을 긁으면 넘겨 볼 수 있습니다</em></div>`;
SETS.app0 = () => appHTML(true);
SETS.app = () => appHTML(false);
/* 즐겨찾기 보관함 */
SETS.fav = () => `<div class="f-app"><div class="f-top"><b>♥ 즐겨찾기 보관함</b><small>모아 둔 컷 22개 · 폴더 3개</small><span class="sp"></span><span class="m-b xs">2×</span><span class="m-b xs pri">4×</span><span class="m-b xs">8×</span><span class="m-b xs">✕ 닫기 Esc</span></div>
  <div class="f-body"><div class="f-side"><small>폴더</small><div class="f-fold on">🗂 전체<em>22</em></div><div class="f-fold" id="f-fold">🎬 인물<em id="f-foldn">8</em></div><div class="f-fold">💡 조명<em>5</em></div><div class="f-fold">🎨 색감<em>9</em></div><div class="f-fold add">＋ 새 폴더</div></div>
  <div class="f-grid" id="f-grid">${[3, 0, 5, 1, 4, 2, 3, 0].map((k, i) => `<div class="f-card" id="f-c${i}"><img src="${thumb(k * CUT + 20 + i * 8)}" alt=""><i>♥</i></div>`).join("")}</div></div>
  <div class="f-big" id="f-big" data-ov><img src="${thumb(3 * CUT + 20)}" alt=""><span>크게 보기 — ← → 로 앞뒤 장 · Esc 로 닫기</span></div></div>`;
/* 비교 재생 */
SETS.cmp = () => `<div class="c-app"><div class="c-top"><b>◫ 비교 재생</b><small>영상을 끌어다 놓거나 Ctrl+V · 최대 4개</small><span class="sp"></span><span class="c-seg"><span class="on" id="c-side">◫ 나란히</span><span id="c-mix">◩ 겹쳐 보기</span><span id="c-diff">◪ 차이</span></span><span class="m-b xs">⬇ 내보내기</span><span class="m-b xs">⌨ 단축키</span><span class="m-b xs">✕ 닫기</span></div>
  <div class="c-stage side" id="c-stage"><div class="c-v a"><svg viewBox="0 0 160 90" id="c-fa"></svg><span class="c-tag"><em>A</em>내영상_v1.mp4</span></div><div class="c-v b"><svg viewBox="0 0 160 90" id="c-fb"></svg><span class="c-tag"><em class="b">B</em>내영상_v2.mp4</span></div></div>
  <div class="c-tl"><span class="m-pb" id="c-play">▶</span><u id="c-time">0초 00장</u><div class="c-rows"><div class="c-clip a">A · 내영상_v1.mp4</div><div class="c-clip b">B · 내영상_v2.mp4</div><i class="c-head" id="c-head"></i></div></div></div>`;
/* 작업실 — REF 보관함 · 구조 분석 · 트리트 */
SETS.room = () => { const names = ["레퍼런스_01", "e& — GO FOR MORE", "Spotify — 나만의 스포티파이", "엔카 — 나의 잔존가치", "스퀘어스페이스 — Skydive", "정관장 — 설 캠페인", "삼삼엠투 — 단기임대", "네이버플러스 스토어"];
  const lane = (lb, inner) => `<div class="r-lane"><small>${lb}</small><div>${inner}</div></div>`;
  return `<div class="r-app"><div class="r-top"><b>작업실</b><span class="r-chip">내 작업실 ▾</span><span class="r-tab on" data-t="ref"><i>1</i>REF 보관함 <em>8</em></span><span class="r-tab" data-t="ad"><i>2</i>구조 분석 <em id="r-adn">3</em></span><span class="r-tab" data-t="plan"><i>3</i>트리트 <em>1</em></span><span class="r-tab s">톤</span><span class="r-tab s">그래픽</span><span class="r-tab s">트랜지션</span><span class="r-tab s">원테이크</span><span class="sp"></span><span class="r-chip" id="r-ai">● AI · Claude 구독</span><span class="m-b xs" id="r-add">＋ 영상 넣기</span><span class="m-b xs">✕</span></div>
  <div class="r-body">
    <div class="r-view on" data-v="ref"><div class="r-grid">${names.map((n, i) => `<div class="r-card${i ? "" : " new"}" id="r-c${i}"><img src="${thumb(sharp(i % 6) + i * 3)}" alt="">${i ? "" : `<i class="r-new">방금 담음</i>`}<span>${esc(n)}</span><small>${i ? 15 + i * 7 : 24}초${i && i < 4 ? " · 분석됨" : ""}</small></div>`).join("")}</div>
      <div class="r-det" id="r-det" data-ov><div class="r-deth"><b>레퍼런스_01</b><span class="sp"></span><span class="m-b xs">컷 추출</span><span class="m-b xs pri" id="r-an">🔎 구조 분석</span><span class="m-b xs">비교에 담기</span></div><img src="${thumb(sharp(0))}" alt=""><div class="r-anp" id="r-anp"><i></i></div><small id="r-ans">내 AI 가 읽을 수 있게 컷마다 그림을 뜹니다 · 영상 파일과 소리는 보내지 않아요</small></div></div>
    <div class="r-view" data-v="ad"><div class="r-adl"><img src="${thumb(sharp(0))}" alt=""><b>걷다 → 달리다 → 도시의 불빛</b><small>브랜드필름 · 24초 · 6컷, 평균 4초</small></div>
      <div class="r-lanes" id="r-lanes">${lane("핵심", `<i class="k a" style="width:62%">① 같은 방향으로 이어 달리는 움직임</i><i class="k b" style="width:38%;margin-left:40%">② 얼굴 한 번, 그리고 도시</i>`)}
        ${lane("구조", ["훅", "설정", "전개", "전환", "클라이맥스", "브랜드"].map((t) => `<i class="s">${t}</i>`).join(""))}
        ${lane("카피", `<i class="c" style="margin-left:4%">어디로 가든,</i><i class="c" style="margin-left:22%">멈추지 않는 사람에게</i><i class="c" style="margin-left:16%">불이 켜진다</i>`)}
        ${lane("음량", `<svg viewBox="0 0 300 24" preserveAspectRatio="none"><path d="M0 18 ${Array.from({ length: 60 }, (_, i) => `L${i * 5 + 2} ${Math.round(18 - Math.abs(Math.sin(i * 0.7) * 9 + Math.sin(i * 0.23) * 6))}`).join(" ")} L300 18" fill="none" stroke="#c9a15a" stroke-width="1.4"/></svg>`)}</div>
      <div class="r-sum" id="r-sum"><b>무엇을 말하나</b><span>움직이는 사람 곁에는 늘 불이 켜진다 — 브랜드가 그 '불'이다.</span><b>어떻게 보여 주나</b><span>모든 컷의 움직임을 왼쪽 → 오른쪽으로 맞춰, 컷이 바뀌어도 한 호흡으로 이어 붙인다.</span></div></div>
    <div class="r-view" data-v="plan"><div class="t-page"><div class="t-h"><b>MY PROJECT</b> ; TREATMENT<span class="sp"></span><span class="m-b xs" id="t-sample">예시 열기</span><span class="m-b xs">＋ 컷</span><span class="m-b xs" id="t-myref">내 REF</span></div><div class="t-act"># 1막 · 아침의 움직임</div>
      <div class="t-row">${[["01", "걷는 사람", "어디로 가든,", 0], ["02", "달리는 차", "멈추지 않는", 1], ["03", "돌아보는 얼굴", "사람에게", 3], ["04", "불 켜지는 도시", "불이 켜진다", 5]].map(([no, nm, cp, k], i) => `<div class="t-cut" id="t-c${i}"><span class="t-ref" id="t-r${i}"><img src="${thumb(sharp((k + 2) % 6))}" alt=""><i>REF</i></span><div class="t-no">${no}　${nm}</div><img class="t-img" src="${thumb(sharp(k))}" alt=""><div class="t-copy">${cp}</div><div class="t-snd">Se) 장면 소리 · 음악</div></div>`).join("")}</div></div>
      <div class="t-chat" id="t-chat" data-ov><div class="t-chath">내 Claude · Codex</div><div class="t-me" id="t-me"></div><div class="t-ai" id="t-ai">✓ Reftown 에 새 트리트를 만들었어요. 컷 4개에 내 REF 장면을 올려 두었습니다.</div></div></div>
  </div></div>`; };
/* 직접 해 보기 (12/27 세 번째 — "먼저 재생해서 알려 주고, 캐릭터가 한번 해 보라고 말을 걸면, 그때 직접 조작").
   조작을 가르치는 장면은 ① 시연이 흐르고 ② 마스코트가 "이번엔 직접" 하고 말을 걸고 ③ 내가 해내야 다음 장면으로 간다.
   아무 장면에서나 눌리는 것이 아니다 — 말을 건 그때만 무대가 진짜 글쇠 · 마우스에 반응한다. 해낸 것은 아래 줄에 ✓ 로 남는다. */
const TRY = [["cut", ["컷 누르기"], "컷을 누르면 영상이 그 장면으로"], ["space", ["Space"], "재생 / 멈춤"], ["arrow", ["←", "→"], "1초 앞뒤로"], ["df", ["D", "F"], "한 프레임 앞뒤로"], ["shift", ["Shift+끌기"], "재생바가 컷 눈금에 붙는다"],
  ["io", ["I", "O"], "구간 시작 · 끝 잡기"], ["vol", ["↑", "↓"], "소리 크게 · 작게"], ["tab", ["Tab"], "영상 정보 · 코덱"], ["enter", ["Enter"], "전체화면 (Esc 로 나오기)"], ["copy", ["Ctrl+C"], "지금 화면 복사"]];

/* ================= 틀 (마당 탭 · 무대 · 한 문장 · 넘기기) ================= */
let box, stage, fitEl, cam, cur, keyEl, capEl, built = false;
function chrome() {
  if (built) return; built = true;
  /* 짜임 (12/27 네 번째 — "무엇을 어떤 순서로 배우는지 머리에 안 들어온다 · 배치를 다시") —
     왼쪽: 차례(마당 다섯 개와 그 안의 장면 이름 — 지금 어디인지, 무엇이 남았는지 늘 보인다)
     오른쪽: 지금 장면 이름 → 무대 → 마스코트의 한마디 → 재생 줄(이전 · 재생 · 줄 · 다음) */
  root.innerHTML = `<div class="g2-box"><div class="g2-side">
      <div class="g2-brand">${window.MASCOT ? MASCOT.html("g2-mc") : ""}<span><b>Reftown 사용법</b><small id="gAll"></small></span></div>
      <div class="g2-tabs" id="gTabs"></div>
      <label class="g2-again"><input type="checkbox" id="gAgain"> 다시 보지 않기</label></div>
    <div class="g2-main">
    <div class="g2-head"><span class="g2-where" id="gWhere"></span><span class="sp"></span>
      <div class="g2-try" id="gTry" title="설명을 본 뒤 직접 해 본 것들 — 눌러서 그 장면으로">${TRY.map(([id, keys, what]) => `<span class="g2-q" id="q-${id}" title="${what}">${keys.map((k) => `<kbd data-k="${k}">${k}</kbd>`).join("")}<i>✓</i></span>`).join("")}<em id="gTryN">0 / ${TRY.length}</em></div>
      <button class="mini" id="gSkip" title="사용법 닫기 (Esc)">닫기 ✕</button></div>
    <div class="g2-stage"><div class="g2-fit" id="gStage"><div class="g2-cam"></div><div class="g2-keyov"></div></div><div class="g2-pause" id="gPause"><i></i>멈춤 — 화면을 누르면 이어 봅니다</div></div>
    <div class="g2-cap" id="gCap"></div>
    <div class="g2-bar" id="gBar"><button class="mini" id="gPrev" title="앞 장면 (PageUp)">이전</button><button class="g2-pp" id="gAuto" title="재생 / 멈춤 (Space)"></button><span class="g2-dots" id="gDots"></span><span class="g2-no" id="gNo"></span><button class="mini main" id="gNext" title="다음 장면 (PageDown)">다음</button><b class="g2-tip" id="gTip"></b></div>
    </div></div>`;
  box = root.querySelector(".g2-box"); stage = root.querySelector(".g2-stage"); fitEl = root.querySelector(".g2-fit"); cam = root.querySelector(".g2-cam"); keyEl = root.querySelector(".g2-keyov"); capEl = root.querySelector(".g2-cap");
  const dots = root.querySelector("#gDots");
  root.querySelector("#gTabs").onclick = (e) => { const a = e.target.closest("a[data-j]"); if (a) return go(ci, +a.dataset.j); const b = e.target.closest(".g2-tab"); if (b) go(+b.dataset.i, 0); };
  /* 무대를 누르면 멈추고, 다시 누르면 이어 본다 (영상처럼) — 내 차례일 때는 무대가 직접 반응하므로 빼고 */
  stage.addEventListener("click", () => { if (PR.want || root.classList.contains("scrub") || Date.now() - scrubT < 400) return; toggle(); });
  /* 재생 줄 위에 마우스를 올리면 그 칸이 어떤 장면인지 이름이 뜬다 */
  const tip = root.querySelector("#gTip"), tipAt = (x) => { const ss = [...dots.querySelectorAll("s")]; let j = ss.length - 1; for (let n = 0; n < ss.length; n++) if (x < ss[n].getBoundingClientRect().right + 2) { j = n; break; }
    const st = CH[ci].steps[j], br = root.querySelector("#gBar").getBoundingClientRect(); tip.textContent = j + 1 + ". " + st.t + (st.try ? " · 직접 해 보기" : ""); tip.style.left = x - br.left + "px"; tip.classList.add("on"); };
  dots.addEventListener("pointermove", (e) => tipAt(e.clientX)); dots.addEventListener("pointerleave", () => { if (!root.classList.contains("scrub")) tip.classList.remove("on"); });
  dots.onclick = (e) => { if (Date.now() - scrubT < 500) return; const b = e.target.closest("s"); if (b) go(ci, +b.dataset.j); };
  /* 재생 줄을 누른 채 긁는다 — 손잡이가 손을 그대로 따라오고, 무대는 그 자리의 모습을 바로 보여 준다. 떼면 거기서부터 흐른다 */
  dots.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); root.classList.add("scrub"); let raf = 0, x = e.clientX, was = "";
    const pick = () => { const ss = [...dots.querySelectorAll("s")]; let j = ss.length - 1; for (let n = 0; n < ss.length; n++) { if (x < ss[n].getBoundingClientRect().right + 2) { j = n; break; } }
      const r = ss[j].getBoundingClientRect(), w = r.width - (ss[j].classList.contains("hastry") ? 17 : 0); return [j, Math.max(0, Math.min(1, (x - r.left) / w))]; };
    const run = () => { raf = 0; const [j, p] = pick(), key = j + ":" + p.toFixed(4); if (key === was) return; was = key; go(ci, j, p); };
    const mv = (ev) => { x = ev.clientX; tipAt(x); if (!raf) raf = requestAnimationFrame(run); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); if (raf) { cancelAnimationFrame(raf); run(); }
      scrubT = Date.now(); tip.classList.remove("on"); setTimeout(() => { root.classList.remove("scrub"); if (tk && tk.resume) tk.resume(); }, 0); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); run(); });
  root.querySelector("#gSkip").onclick = () => closeGuide();
  root.querySelector("#gNext").onclick = () => step(1);
  root.querySelector("#gPrev").onclick = () => step(-1);
  root.querySelector("#gAuto").onclick = () => toggle();
  /* 아래 줄의 글쇠를 누르면 그것을 가르치는 장면으로 간다 */
  root.querySelector("#gTry").onclick = (e) => { const b = e.target.closest(".g2-q"); if (!b) return; const id = b.id.slice(2);
    for (let i = 0; i < CH.length; i++) for (let j = 0; j < CH[i].steps.length; j++) { const t = CH[i].steps[j].try; if (t && t.ids.indexOf(id) >= 0) return go(i, j); } };
  /* 무대 안 — 진짜 마우스로 누르고 끈다 */
  cam.addEventListener("click", (e) => { if (!prOn() || !e.isTrusted && !e.detail && e.target.closest('[data-p="track"]')) return;
    const hit = (sel) => e.target.closest(sel), map = [["#g-play", "Space"], ["#g-pd", "D"], ["#g-pf", "F"], ["#g-in", "I"], ["#g-out", "O"], ["#g-kfull", "Enter"], ["#g-kinfo", "Tab"], ["#g-copy", "Ctrl+C"]];
    for (const [sel, k] of map) if (hit(sel)) return prAct(k);
    const h = hit(".m-heart"); if (h) { const on = !h.classList.contains("on"); h.classList.toggle("on", on); h.textContent = on ? "♥" : "♡"; return prSay(on ? "♥ 즐겨찾기에 담았습니다" : "즐겨찾기에서 뺐습니다"); }
    const cutEl = hit(".m-cut"); if (cutEl) { prStop(); const k = +cutEl.id.replace("g-c", ""); P.jump(sharp(k), 260); cam.querySelectorAll(".m-cut").forEach((x) => x.classList.toggle("now", x === cutEl)); prSay("영상이 " + (k + 1) + "번째 컷으로 갔습니다 · " + tstr(sharp(k))); prHit("cut"); } });
  cam.addEventListener("pointerdown", (e) => { const tr = e.target.closest('#g-player [data-p="track"]'); if (!tr || !prOn() || e.button) return; e.preventDefault(); prStop(); tr.classList.add("drag");
    const at = (ev) => { const r = tr.getBoundingClientRect(); let x = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (TOTAL - 1);
      if (ev.shiftKey) { const m = Math.round(x / CUT) * CUT; if (m > 0 && m < TOTAL - 1 && Math.abs(m - x) < 34) {
          if (P.f !== m) { const mk = tr.querySelectorAll(".m-mk")[m / CUT - 1]; if (mk) { mk.classList.remove("snap"); void mk.offsetWidth; mk.classList.add("snap"); } P.jump(m, 110); prHit("snap"); prSay("착 — " + (m / CUT + 1) + "번째 컷의 시작에 붙었습니다 · " + tstr(m)); }
          return; } }
      P.set(x); };
    at(e); const mv = (ev) => at(ev), up = () => { tr.classList.remove("drag"); window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); });
  window.addEventListener("resize", fit);
}
function fit() { if (!built) return; const narrow = innerWidth < 1060, sw = narrow ? 148 : 214; root.classList.toggle("narrow", narrow);
  const s = Math.max(0.42, Math.min(1.5, (innerWidth - 78 - sw - 16) / W, (innerHeight - 256) / H));
  stage.style.width = Math.round(W * s) + "px"; stage.style.height = Math.round(H * s) + "px"; fitEl.style.transform = `scale(${s})`; box.style.width = Math.round(W * s) + sw + 16 + 36 + "px"; }

/* ---------- 장면이 쓰는 손짓들 ---------- */
/* 재생 시계 — [❚❚] 로 멈춘 동안은 흐르지 않는다. 장면의 움직임 · 재생 줄이 모두 이 시계를 본다 */
let heldAt = null, heldSum = 0;
const clock = () => (heldAt == null ? performance.now() : heldAt) - heldSum;
const DUR = {};                                   // 장면마다 실제로 걸린 시간 (한 번 본 장면은 재생 줄이 정확히 찬다)
let scrubT = 0, barRaf = 0, ci = 0, si = 0, auto = true, tk = null, nowSet = null, P = null, zNow = 1, cx = W / 2, cy = H / 2, miss = [], errs = [];
const seen = new Set();
const q = (s) => { if (typeof s !== "string") return s; const e = cam.querySelector(s); if (!e && miss.indexOf(s) < 0) miss.push(s); return e; };
function rect(el) { let x = 0, y = 0, n = el; while (n && n !== cam) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; }
function placeCur() { cur.style.transform = `translate(${cx}px,${cy}px) scale(${1 / zNow})`; }
function ctx(my) {
  /* ★ 재생 줄 긁기 (12/27 "마우스로 눌러서 긁어도 실시간으로 따라오게") — 장면은 '몇 초 지났나'로 되감을 수 있는 영상이 아니라 차례로 흐르는 손짓들이다.
     그래서 긁은 자리(lim, 장면이 시작하고 몇 ms)까지 손짓을 기다림 없이 돌리고, 그 자리에 닿으면 멈춰 선다(resume 을 부르면 거기서부터 제 속도로 흐른다). */
  const c = { fast: false, vt: 0, lim: null,
    hold() { c.vt = c.lim; return new Promise((res, rej) => { my.resume = () => { my.resume = null; c.capT = clock() - (c.vt - (c.capT || 0)); c.lim = null; c.fast = false; fitEl.classList.remove("fast"); if (my.onResume) my.onResume(); res(); }; my.clean.push(() => rej(X)); }); },
    wait(ms) { if (my.dead || !root.classList.contains("on")) return Promise.reject(X);
      if (c.fast) { if (c.lim != null && c.vt + ms > c.lim) return c.hold(); c.vt += ms; return Promise.resolve(); }
      return new Promise((res, rej) => { const end = clock() + ms;
        const tick = () => { if (my.dead || !root.classList.contains("on")) return rej(X); const left = end - clock();
          if (left <= 0 && (auto || my.free)) return res(); const t = setTimeout(tick, auto || my.free ? Math.min(Math.max(left, 0), 400) : 120); my.clean.push(() => clearTimeout(t)); };
        tick(); }); },
    /* 한 칸씩이 아니라 미끄러지듯 — p 가 0→1 로 가는 동안 fn(p) 을 화면 한 장마다 부른다 */
    async tween(ms, fn, ease) { let p0 = 0;
      if (c.fast) { if (c.lim == null || c.vt + ms <= c.lim) { fn(1); c.vt += ms; return; } p0 = (c.lim - c.vt) / ms; fn(ease ? ease(p0) : p0); await c.hold(); }
      const t0 = clock() - p0 * ms;
      for (;;) { const p = Math.min(1, (clock() - t0) / ms); fn(ease ? ease(p) : p); if (p >= 1) break; await c.wait(14); } },
    /* 손가락을 재생바 머리에 붙인다 (끌 때 — 손가락과 머리가 한 몸으로 움직인다) */
    stick() { const e = q('[data-p="head"]'); if (!e) return; const b = rect(e); cx = b.x + b.w * 0.5; cy = b.y + b.h * 0.5; cur.style.transitionDuration = "0ms"; placeCur(); },
    /* 한마디의 박자 — beat(n): n 번째 문장을 밝힌다 · read(): 그 문장을 읽을 틈이 찰 때까지 기다린다 · show(): 다음 문장 · tell(): 다음 문장 + 읽을 틈 */
    st: null, bi: 0, capT: 0, mute: false,
    beat(n) { c.bi = n; c.capT = c.fast ? c.vt : clock(); if (!c.mute) capShow(c.st, n); },
    async read(more) { const left = readMs(c.st.say[c.bi]) + (more || 0) - ((c.fast ? c.vt : clock()) - c.capT); if (left > 0) await c.wait(left); },
    async show() { await c.read(); if (c.bi < c.st.say.length - 1) c.beat(c.bi + 1); },
    async tell(more) { await c.show(); await c.read(more); },
    later(ms, fn) { if (c.fast) return fn(); const t = setTimeout(() => { if (!my.dead) fn(); }, ms); my.clean.push(() => clearTimeout(t)); },
    q,
    on(s, cls, v) { const e = q(s); if (e) e.classList.toggle(cls, v !== false); },
    tx(s, t) { const e = q(s); if (e) e.textContent = t; },
    lit(s, ms) { [].concat(s).forEach((x) => c.on(x, "lit")); if (ms) c.later(ms, () => [].concat(s).forEach((x) => c.on(x, "lit", false))); },
    /* 카메라 — 말하는 곳으로 다가간다. sel 이 없으면 전체 */
    async zoom(sel, o) { o = o || {}; let z = 1, tx = 0, ty = 0; const e = sel && q(sel);
      if (e) { const b = rect(e), p = o.pad == null ? 16 : o.pad; z = Math.min(W / (b.w + p * 2), H / (b.h + p * 2), o.max || 1.85);
        tx = Math.min(0, Math.max(W - W * z, (W - b.w * z) / 2 - b.x * z)); ty = Math.min(0, Math.max(H - H * z, (H - b.h * z) / 2 - b.y * z)); }
      const moved = Math.abs(z - zNow) > 0.01 || cam.dataset.t !== tx + "," + ty; cam.dataset.t = tx + "," + ty;
      cam.querySelectorAll(".zf").forEach((x) => x.classList.remove("zf")); if (e) e.classList.add("zf");
      cam.style.transform = `translate(${tx}px,${ty}px) scale(${z})`; cam.classList.toggle("zoomed", z > 1.05); zNow = z; placeCur(); if (moved) await c.wait(680); },
    /* 짚기 — 지금 말하는 바로 그 자리에 고리를 띄운다 (12/27 "정확히 어디인지 알려 줘야"). dim 이면 나머지를 어둡게, label 이면 이름표도 */
    spot(sel, o) { const e = q(sel), sp = cam.querySelector(".g2-spot"); if (!e || !sp) return; o = o || {}; const b = rect(e), p = o.pad == null ? 4 : o.pad, n = (c.spotN = (c.spotN || 0) + 1);
      sp.style.cssText = `left:${b.x - p}px;top:${b.y - p}px;width:${b.w + p * 2}px;height:${b.h + p * 2}px`; sp.className = "g2-spot" + (o.dim ? " dim" : "");
      sp.innerHTML = o.label ? `<span><b>${o.label}</b>${o.sub ? `<small>${o.sub}</small>` : ""}</span>` : ""; void sp.offsetWidth; sp.classList.add("on");
      if (!o.keep) c.later(o.ms || 1500, () => { if (c.spotN === n && !c.fast) sp.classList.remove("on"); }); },
    unspot() { const sp = cam.querySelector(".g2-spot"); if (sp) sp.classList.remove("on"); },
    /* 손가락 */
    async to(sel, ms, dx, dy) { const e = q(sel); if (!e) return; const b = rect(e); if (b.w < 420) c.spot(sel); cx = b.x + b.w * (dx == null ? 0.5 : dx); cy = b.y + b.h * (dy == null ? 0.6 : dy);
      cur.classList.add("on"); cur.style.transitionDuration = (ms == null ? 620 : ms) + "ms"; placeCur(); await c.wait((ms == null ? 620 : ms) + 60); },
    async click(sel, o) { o = o || {}; await c.to(sel, o.ms, o.dx, o.dy); const e = q(sel); cur.classList.add("press"); if (e) e.classList.add("hit"); await c.wait(190); cur.classList.remove("press"); if (e) e.classList.remove("hit"); await c.wait(140); },
    hide() { cur.classList.remove("on"); },
    /* 글쇠 — 누른 글쇠를 무대 아래 가운데에 큼직하게 띄운다 */
    async key(label, ms) { if (c.fast) { await c.wait(390); if (c.fast) return; } keyEl.innerHTML = label.split(" + ").map((k) => `<kbd>${k}</kbd>`).join("<i>+</i>"); keyEl.classList.add("on", "down");
      await c.wait(170); keyEl.classList.remove("down"); c.later(ms == null ? 900 : ms, () => keyEl.classList.remove("on")); await c.wait(220); },
    async type(sel, text, per) { const e = q(sel); if (!e) return; e.classList.add("v"); for (let i = 1; i <= text.length; i++) { e.textContent = text.slice(0, i); await c.wait(per || 42); } },
    toast(text, ms) { const e = q("#g-toast"); if (!e) return; e.textContent = text; e.classList.add("on"); c.later(ms || 1500, () => e.classList.remove("on")); },
    /* 재생 — a 장에서 b 장까지 실제 속도로 */
    async play(a, b, pl) { pl = pl || P; const ms = ((b - a) / FPS) * 1000;
      if (c.fast) { if (c.lim == null || c.vt + ms <= c.lim) { pl.set(b); c.vt += ms; return; } a += ((c.lim - c.vt) / 1000) * FPS; pl.set(a); await c.hold(); }
      const t0 = clock(); for (;;) { const f = a + ((clock() - t0) / 1000) * FPS; if (f >= b) break; pl.set(f); await c.wait(14); } pl.set(b); },
    async seek(f, ms) { P.jump(f); await c.wait(ms == null ? 320 : ms); } };
  return c;
}
function build(name) {
  nowSet = name; fitEl.classList.add("swap"); cam.innerHTML = SETS[name]() + `<div class="g2-spot" data-ov></div><div class="g2-cur"><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6.2 1.6L9.6 19z" fill="#f4f2ee" stroke="#0d0c0b" stroke-width="1.4" stroke-linejoin="round"/></svg><i></i></div>`;
  cur = cam.querySelector(".g2-cur"); cam.style.transform = ""; cam.classList.remove("zoomed"); cam.dataset.t = ""; zNow = 1; cx = W * 0.55; cy = H * 0.55; placeCur(); keyEl.classList.remove("on");
  const pe = cam.querySelector("#g-player"); P = pe ? mkPlayer(pe).set(0).io() : null; prStop(); PR.full = false; prPaint();
  requestAnimationFrame(() => requestAnimationFrame(() => fitEl.classList.remove("swap")));
}
function resetOv() { cam.querySelectorAll("[data-ov].on").forEach((e) => e.classList.remove("on")); cam.querySelectorAll(".lit").forEach((e) => e.classList.remove("lit")); }

/* ================= 마당과 장면 ================= */
const qItem = (name, sub, link) => `<div class="m-qi"><em>${link ? 2 : 1}</em><span><b>${name}</b><small>${sub}</small><span class="m-qa">${link ? `<span class="m-b xs" id="g-qdl">⬇ 영상다운</span>` : ""}<span class="m-b xs" id="g-qau${link ? 2 : 1}">♪ 음원만</span><span class="m-b xs">✕ 빼기</span></span></span></div>`;
const cutSel = (c, list) => { [0, 1, 2, 3, 4, 5].forEach((k) => c.on("#g-c" + k, "sel", list.indexOf(k) >= 0)); c.on("#g-selbar", "on", list.length > 0); c.tx("#g-seln", list.length + "장"); };
const cutNow = (c, k) => [0, 1, 2, 3, 4, 5].forEach((i) => c.on("#g-c" + i, "now", i === k));
const cutPics = (c, fn) => [0, 1, 2, 3, 4, 5].forEach((k) => { const im = c.q("#g-c" + k + " img"); if (im) im.src = thumb(fn(k)); });
const roomTab = (c, t) => { cam.querySelectorAll(".r-tab[data-t]").forEach((b) => b.classList.toggle("on", b.dataset.t === t)); cam.querySelectorAll(".r-view").forEach((v) => v.classList.toggle("on", v.dataset.v === t)); };
const cmpSet = (c, x) => { const f = Math.round(x), a = c.q("#c-fa"), b = c.q("#c-fb"); if (a && a.dataset.f !== String(f)) { a.dataset.f = f; a.innerHTML = film(f); if (b) b.innerHTML = film(f, 7); c.tx("#c-time", tstr(f)); } const h = c.q("#c-head"); if (h) h.style.left = (x / (TOTAL - 1)) * 100 + "%"; };
const cmpMode = (c, m) => { const s = c.q("#c-stage"); if (s) s.className = "c-stage " + m; ["side", "mix", "diff"].forEach((k) => c.on("#c-" + k, "on", k === m)); };

/* 한마디와 화면의 박자 (12/27 다섯 번째 — "설명이랑 화면이랑 타이밍이 맞아야 읽을 시간이 생긴다") —
   say 는 문장 여러 개다. 장면이 시작하면 첫 문장만 밝고, 손짓이 그 대목에 닿을 때 다음 문장이 밝아진다.
   c.read() = 지금 문장을 읽을 틈만큼 화면을 가만히 둔다 · c.show() = 다음 문장을 밝힌다 · c.tell() = 밝히고 읽을 틈까지 */
const CH = [
/* ---------------- ① 넣기 ---------------- */
{ tab: "시작 · 영상 넣기", desc: "화면 구성 · 영상을 넣고 추출하기", set: "app0", steps: [
  { set: "hello", kind: "hi", t: "인사", say: ["안녕하세요! <b>Reftown 사용법</b>을 <b>간단하게</b> 알려 드릴게요.", "먼저 화면이 어떻게 생겼는지부터 볼까요?"],
    run: async (c) => { c.hide(); await c.read(300); await c.tell(300); } },
  { set: "app", t: "화면 구성", say: ["화면은 <b>네 구역</b>입니다.", "왼쪽에서 영상을 <b>넣고</b>,", "가운데에서 <b>보고</b>,", "오른쪽에서 <b>컷을 쓰고</b>,", "위쪽에서 <b>모아 둔 것</b>을 엽니다."],
    run: async (c) => { c.hide(); await c.zoom(null); P.set(sharp(0)); cutNow(c, 0); await c.read(200);
      for (const [sel, label, sub] of [["#g-side", "① 넣는 곳", "영상 넣기 · 추출 시작 · 추출 기록"], ["#g-player", "② 원본 영상", "재생 · 구간 잡기 · 내보내기"], ["#g-cuts", "③ 뽑힌 컷", "컷마다 한 장 · 복사 · 저장 · ♡"], [".m-head", "④ 보관함 · 도구", "즐겨찾기 · 비교 재생 · 작업실 · 단축키"]]) {
        await c.show(); c.spot(sel, { dim: true, keep: true, label, sub, pad: 3 }); await c.read(1300); }
      c.unspot(); await c.wait(250); } },
  { t: "파일 끌어다 놓기", say: ["먼저 <b>영상 넣기</b>입니다.", "가지고 있는 영상은 왼쪽 위 칸에 <b>끌어다 놓으면</b> 됩니다.", "여러 개를 한꺼번에 놓아도 괜찮아요."],
    run: async (c) => { c.hide(); await c.zoom("#g-in", { max: 1.9, pad: 18 }); await c.read(); await c.show(); c.spot("#g-drop", { ms: 2600 }); await c.read();
      const fl = c.q("#g-flyer"), dr = rect(c.q("#g-drop")); fl.textContent = "🎬 레퍼런스_01.mp4"; fl.style.transitionDuration = "0ms"; fl.style.transform = `translate(${dr.x + 250}px,${dr.y + 90}px)`; fl.classList.add("on");
      cx = dr.x + 290; cy = dr.y + 106; cur.classList.add("on"); cur.style.transitionDuration = "0ms"; placeCur(); await c.wait(500);
      cur.classList.add("press"); fl.style.transitionDuration = "900ms"; fl.style.transform = `translate(${dr.x + 26}px,${dr.y + 8}px)`; await c.to("#g-drop", 900, 0.45, 0.7);
      c.on("#g-drop", "lit"); await c.wait(350); cur.classList.remove("press"); fl.classList.remove("on"); c.on("#g-drop", "lit", false);
      c.q("#g-queue").innerHTML = qItem("레퍼런스_01.mp4", "24초 · 12MB", false); await c.zoom("#g-in", { max: 1.9, pad: 18 }); await c.wait(400); await c.tell(200); } },
  { t: "주소로 넣기", say: ["웹에 있는 영상은 <b>주소를 붙여넣고 [추가]</b>.", "유튜브 · 비메오 · 인스타 · TVCF 영상을 알아서 받아 옵니다."],
    run: async (c) => { await c.zoom("#g-in", { max: 1.9, pad: 18 }); c.spot("#g-url", { ms: 2200 }); await c.read(); await c.click("#g-url", { dx: 0.4 }); c.tx("#g-urlt", ""); await c.type("#g-urlt", "youtu.be/AbCd"); await c.wait(350); await c.click("#g-add");
      c.q("#g-queue").insertAdjacentHTML("beforeend", qItem("youtu.be/AbCd", "1080p · 대기 중", true)); c.tx("#g-urlt", "주소 붙여넣기"); c.on("#g-urlt", "v", false); await c.zoom("#g-in", { max: 1.9, pad: 18 }); await c.wait(300); await c.tell(200); } },
  { t: "파일만 받기", say: ["컷은 필요 없고 <b>파일만</b> 받고 싶을 때는", "대기 목록의 <b>[⬇ 영상다운]</b> · <b>[♪ 음원만]</b> 을 누르면 됩니다."],
    run: async (c) => { await c.zoom("#g-in", { max: 1.9, pad: 18 }); await c.read(); await c.show(); await c.to("#g-qdl"); c.lit(["#g-qdl", "#g-qau2"], 3200); await c.read(500); } },
  { t: "추출 시작", say: ["<b>[추출 시작]</b> 한 번이면 받아 오기부터 컷 나누기까지 알아서 합니다.", "끝나면 <b>컷마다 한 장씩</b> 오른쪽에 쌓여요."],
    run: async (c) => { c.spot("#g-run", { ms: 2400 }); await c.read(); await c.click("#g-run"); c.on("#g-run", "busy"); c.on("#g-prog", "run"); c.tx("#g-stat", "받는 중…"); await c.wait(900); c.hide(); await c.zoom(null);
      c.tx("#g-stat", "컷 뽑는 중…"); c.on("#g-app", "empty", false); P.set(0); [0, 1, 2, 3, 4, 5].forEach((k) => c.on("#g-c" + k, "gone")); await c.show();
      for (let k = 0; k < 6; k++) { await c.wait(360); c.on("#g-c" + k, "gone", false); P.set(sharp(k)); }
      c.q("#g-queue").innerHTML = ""; c.on("#g-run", "busy", false); c.on("#g-prog", "run", false); c.on("#g-prog", "done"); c.tx("#g-stat", "모두 완료 · 6장"); prPaint();
      c.q("#g-hist").insertAdjacentHTML("afterbegin", `<div class="m-hr new" id="g-h0row"><em>4</em><img src="${thumb(sharp(0))}" alt=""><span><b>레퍼런스_01.mp4</b><small>6장</small></span></div>`); await c.read(400); } },
  { t: "추출 기록", say: ["끝난 영상은 <b>추출 기록</b>에 남습니다.", "누르면 다시 열리고, <b>오른쪽 클릭</b>으로 즐겨찾기 · 위치 열기 · 비교 · 삭제를 합니다."],
    run: async (c) => { await c.zoom("#g-histw", { max: 1.9, pad: 26 }); await c.to("#g-h0row", 700, 0.6); c.lit("#g-h0row", 4200); await c.read(200); await c.tell(300); } },
] },
/* ---------------- ② 컷 쓰기 ---------------- */
{ tab: "컷 쓰기", desc: "뽑힌 컷을 복사 · 저장 · ♡", set: "app", steps: [
  { t: "컷 누르기", say: ["오른쪽이 <b>뽑힌 컷</b>입니다.", "컷을 누르면 <b>영상도 그 장면으로</b> 이동해서 앞뒤 흐름을 바로 볼 수 있어요."],
    run: async (c) => { c.hide(); await c.zoom("#g-body", { pad: 6, max: 1.32 }); c.spot("#g-cuts", { ms: 1900 }); await c.read(200); await c.tell(); await c.click("#g-c2"); cutNow(c, 2); await c.seek(sharp(2), 1000); await c.click("#g-c4"); cutNow(c, 4); await c.seek(sharp(4), 800); },
    try: { ids: ["cut"], need: ["cut"], ask: "오른쪽 컷 가운데 <b>아무거나 하나 눌러</b> 보세요. 영상이 그 장면으로 따라갑니다.", ok: "컷을 고르면 영상도 같이 움직여요." } },
  { t: "분석 · 스타트 프레임", say: ["<b>분석 프레임</b>은 그 컷에서 가장 또렷한 한 장,", "<b>스타트 프레임</b>은 컷이 시작되는 첫 장입니다.", "위에서 바꿔 볼 수 있어요."],
    run: async (c) => { await c.zoom("#g-cuts", { max: 1.5, pad: 10 }); await c.to("#g-tabA"); await c.read(300); await c.show(); await c.click("#g-tabS"); c.on("#g-tabA", "on", false); c.on("#g-tabS", "on"); cutPics(c, first); await c.read(600);
      await c.show(); await c.click("#g-tabA"); c.on("#g-tabS", "on", false); c.on("#g-tabA", "on"); cutPics(c, sharp); await c.read(300); } },
  { t: "복사해서 붙이기", say: ["컷을 누르고 <b>Ctrl+C</b> — 또는 컷 위에서 <b>오른쪽 클릭</b>.", "파일로 저장하지 않아도 <b>피그마 · 슬랙 · 문서에 바로 붙습니다</b>."],
    run: async (c) => { await c.zoom("#g-body", { pad: 6, max: 1.32 }); cutNow(c, -1); await c.read(); await c.click("#g-c1"); cutSel(c, [1]); await c.wait(250); await c.key("Ctrl + C"); c.toast("복사했습니다 · Ctrl+V 로 붙여넣기", 1300); await c.wait(1100);
      await c.show(); c.on("#g-doc", "on"); c.on("#g-pasted", "on", false); await c.to("#g-doc", 700, 0.5, 0.6); await c.read(); await c.key("Ctrl + V"); c.on("#g-pasted", "on"); await c.wait(1000); } },
  { t: "여러 장 고르기", say: ["<b>Ctrl</b> 이나 <b>Shift</b> 를 누른 채 누르면 여러 장이 골라집니다.", "위에 뜨는 줄에서 한 번에 <b>즐겨찾기 · 저장 · 복사</b>."],
    run: async (c) => { await c.zoom("#g-cuts", { max: 1.5, pad: 10 }); cutSel(c, []); await c.read(); await c.click("#g-c0"); cutSel(c, [0]); await c.key("Shift", 1500); await c.click("#g-c3"); cutSel(c, [0, 1, 2, 3]); await c.wait(600); await c.show(); c.spot("#g-selbar", { ms: 2400 }); c.lit("#g-selbar", 2600); await c.read(500); } },
  { t: "저장 이름", say: ["저장되는 파일 이름은 아래 <b>저장 네이밍</b>대로 붙습니다.", "칸에 적은 말이 <b>_</b> 로 이어지고 번호는 저절로 매겨져요."],
    run: async (c) => { await c.zoom("#g-name", { max: 1.7, pad: 30 }); await c.read(); await c.show(); await c.click("#g-seg2"); c.tx("#g-seg2t", ""); await c.type("#g-seg2t", "러프", 160); c.tx("#g-fname", "레퍼런스_CUT_러프_01.png"); c.lit("#g-fname", 2600); await c.read(500); } },
  { t: "즐겨찾기 ♡", say: ["마음에 드는 컷은 <b>♡</b> 를 누르세요.", "위쪽 <b>즐겨찾기 보관함</b>에 담기고, 기록을 지워도 남아 있습니다."],
    run: async (c) => { cutSel(c, []); await c.zoom(null); await c.read();
      await c.click("#g-h1"); c.tx("#g-h1", "♥"); c.on("#g-h1", "on"); await c.wait(300); await c.show(); c.tx("#g-favn", 21); c.spot("#g-fav", { ms: 2600 }); c.on("#g-fav", "lit"); await c.wait(1100); c.on("#g-fav", "lit", false);
      await c.click("#g-h4"); c.tx("#g-h4", "♥"); c.on("#g-h4", "on"); c.tx("#g-favn", 22); c.on("#g-fav", "lit"); await c.wait(500); c.on("#g-fav", "lit", false); await c.read(300); } },
] },
/* ---------------- ③ 영상 보기 ---------------- */
{ tab: "영상 보기", desc: "재생 단축키 · 구간 내보내기", set: "app", steps: [
  { t: "재생 · 멈춤", say: ["재생바의 <b>초록 눈금</b>이 컷이 바뀌는 자리입니다.", "<b>Space</b> 로 재생하고, 다시 누르면 멈춥니다."],
    run: async (c) => { c.hide(); await c.zoom("#g-player", { max: 1.5, pad: 8 }); P.set(20); c.spot('#g-player [data-p="track"]', { ms: 2200, pad: 6 }); await c.read(200); await c.tell(); await c.key("Space"); c.tx("#g-play", "❚❚"); await c.play(20, 110); await c.key("Space"); c.tx("#g-play", "▶"); await c.wait(400); },
    try: { ids: ["space"], need: ["Space", "Space"], ask: "<kbd>Space</kbd> 를 눌러 재생하고, <b>한 번 더</b> 눌러 멈춰 보세요.", ok: "재생과 멈춤은 언제나 Space 입니다." } },
  { t: "1초씩 이동", say: ["<b>← →</b> 화살표는 <b>1초씩</b> 건너뜁니다.", "장면을 빠르게 훑어볼 때 쓰세요."],
    run: async (c) => { await c.read(); for (let i = 0; i < 3; i++) { await c.key("→", 500); await c.seek(P.f + FPS, 480); } await c.show(); await c.key("←", 500); await c.seek(P.f - FPS, 500); await c.read(); },
    try: { ids: ["arrow"], need: ["→", "←"], ask: "<kbd>→</kbd> 와 <kbd>←</kbd> 를 <b>한 번씩</b> 눌러 보세요. 1초씩 움직입니다.", ok: "꾹 누르고 있으면 계속 넘어갑니다." } },
  { t: "한 프레임씩 이동", say: ["<b>D · F</b> 는 <b>딱 한 프레임씩</b> 움직입니다.", "원하는 그 순간을 정확히 잡을 때 써요."],
    run: async (c) => { await c.read(); for (let i = 0; i < 4; i++) { await c.key("F", 380); c.on("#g-pf", "hit"); await c.seek(P.f + 1, 320); c.on("#g-pf", "hit", false); } await c.show(); for (let i = 0; i < 2; i++) { await c.key("D", 380); c.on("#g-pd", "hit"); await c.seek(P.f - 1, 320); c.on("#g-pd", "hit", false); } await c.read(); },
    try: { ids: ["df"], need: ["F", "D"], ask: "<kbd>F</kbd> 와 <kbd>D</kbd> 를 <b>한 번씩</b> 눌러 보세요. 그림이 딱 한 장씩 넘어갑니다.", ok: "원하는 순간을 한 장 단위로 잡을 수 있어요." } },
  { t: "컷 눈금에 붙이기", say: ["<b>Shift</b> 를 누른 채 재생바를 끌면 <b>컷 눈금에 자석처럼</b> 붙습니다.", "컷 단위로 넘겨 볼 때 좋아요."],
    run: async (c) => { await c.read(); await c.key("Shift", 5200); await c.to('[data-p="head"]', 500, 0.5, 0.5); cur.classList.add("press"); c.on('#g-player [data-p="track"]', "drag");
      const io = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2), back = (p) => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);
      for (const k of [2, 3, 4]) { const a = P.f, near = k * CUT - 30, mk = c.q("#g-player .m-mk:nth-of-type(" + (k + 3) + ")");
        if (k === 3) await c.show();
        await c.tween(640, (p) => { P.set(a + (near - a) * p); c.stick(); }, io);                 // 손으로 끌고 가다가
        if (mk) { mk.classList.remove("snap"); void mk.offsetWidth; mk.classList.add("snap"); }
        await c.tween(210, (p) => { P.set(near + 30 * p); c.stick(); }, back);                    // 눈금 가까이에서 착 붙는다
        await c.wait(560); }
      cur.classList.remove("press"); c.on('#g-player [data-p="track"]', "drag", false); },
    try: { ids: ["shift"], need: ["snap"], ask: "<kbd>Shift</kbd> 를 누른 채 <b>재생바를 마우스로 끌어</b> 초록 눈금 근처로 가져가 보세요.", ok: "눈금에 착 붙었죠. 컷이 바뀌는 첫 장입니다." } },
  { t: "구간 잡기", say: ["<b>I</b> 와 <b>O</b> 로 필요한 <b>구간</b>만 잡습니다.", "잡힌 곳은 재생바 위에 파란 띠로 보여요."],
    run: async (c) => { c.hide(); P.inF = P.outF = null; P.io(); await c.seek(5 * FPS, 500); await c.read(); await c.key("I"); c.on("#g-in", "hit"); P.inF = P.f; P.io(); await c.wait(300); c.on("#g-in", "hit", false);
      await c.play(5 * FPS, 11 * FPS - 60); await c.seek(11 * FPS, 200); await c.key("O"); c.on("#g-out", "hit"); P.outF = P.f; P.io(); await c.wait(300); c.on("#g-out", "hit", false); await c.show(); c.lit("#g-io", 2400); await c.read(300); },
    try: { ids: ["io"], need: ["I", "O"], ask: "<kbd>I</kbd> 를 누르고, <kbd>→</kbd> 로 조금 간 다음 <kbd>O</kbd> 를 눌러 보세요.", ok: "파란 띠가 방금 잡은 구간입니다." } },
  { t: "구간 내보내기", say: ["잡은 구간은 <b>연속 프레임(PNG 묶음)</b> · <b>음원</b> · <b>영상</b>으로 내보냅니다.", "해상도와 초당 장수는 원본 그대로예요."],
    run: async (c) => { c.hide(); P.inF = 5 * FPS; P.outF = 11 * FPS; P.set(P.outF).io(); await c.read();
      for (const [id, t] of [["#g-e1", "🖼 PNG 145장 — ZIP 한 묶음"], ["#g-e2", "🎵 그 구간의 소리만"], ["#g-e3", "🎬 6초짜리 영상 — 원본 화질"]]) { await c.click(id); c.on(id, "lit"); c.tx("#g-res", t); c.on("#g-res", "on"); await c.wait(1400); c.on(id, "lit", false); } await c.tell(200); c.later(900, () => c.on("#g-res", "on", false)); } },
  { t: "소리 크기", say: ["<b>↑ ↓</b> 화살표는 <b>소리 크기</b>입니다.", "한 번에 5%씩 바뀌어요."],
    run: async (c) => { c.hide(); await c.read(); await c.key("↓", 600); c.toast("🔊 볼륨 95%", 900); await c.wait(900); await c.show(); await c.key("↓", 600); c.toast("🔊 볼륨 90%", 900); await c.wait(900); await c.key("↑", 600); c.toast("🔊 볼륨 95%", 1100); await c.wait(700); },
    try: { ids: ["vol"], need: ["↑", "↓"], ask: "<kbd>↑</kbd> 와 <kbd>↓</kbd> 를 <b>한 번씩</b> 눌러 보세요.", ok: "소리는 5%씩 커지고 작아집니다." } },
  { t: "정보 · 전체화면", say: ["<b>Tab</b> 은 영상 정보 · 코덱,", "<b>Enter</b> 는 전체화면입니다.", "글쇠가 헷갈리면 <b>눈금 옆 단추</b>를 눌러도 똑같아요."],
    run: async (c) => { await c.read(); await c.click("#g-kinfo"); await c.key("Tab", 700); c.on("#g-info", "on"); await c.wait(1700); c.on("#g-info", "on", false);
      await c.show(); await c.click("#g-kfull"); await c.key("Enter", 700); c.on("#g-player", "full"); await c.read(900); await c.key("Esc", 600); c.on("#g-player", "full", false); await c.wait(400);
      await c.show(); c.hide(); c.spot("#g-kinfo", { ms: 2400, pad: 5 }); c.lit(["#g-kinfo", "#g-kfull"], 2400); await c.read(200); },
    try: { ids: ["tab", "enter"], need: ["Tab", "Enter", "Esc"], ask: "<kbd>Tab</kbd> 을 눌러 보고, <kbd>Enter</kbd> 로 크게 본 다음 <kbd>Esc</kbd> 로 나와 보세요.", ok: "눈금 옆 단추를 눌러도 똑같습니다." } },
  { t: "화면 저장 · 복사", say: ["<b>[📷 저장]</b> 은 지금 화면 한 장을 PNG 로(<b>Ctrl+S</b>),", "<b>[📋 복사]</b> 는 클립보드로(<b>Ctrl+C</b>) 보냅니다."],
    run: async (c) => { await c.to("#g-grab"); await c.read(); await c.click("#g-grab"); c.toast("현재 화면을 저장했습니다 · " + tstr(P.f), 1300); await c.wait(1400); await c.show(); await c.to("#g-copy"); await c.read(); await c.click("#g-copy"); c.toast("복사했습니다 · Ctrl+V 로 붙여넣기", 1300); await c.wait(900); },
    try: { ids: ["copy"], need: ["Ctrl+C"], ask: "<kbd>Ctrl</kbd> + <kbd>C</kbd> 를 눌러 지금 화면을 복사해 보세요.", ok: "이제 피그마 · 슬랙 · 문서에 Ctrl+V 로 붙습니다." } },
] },
/* ---------------- ④ 모으기 · 비교 ---------------- */
{ tab: "모으기 · 비교", desc: "즐겨찾기 보관함 · 비교 재생", set: "fav", steps: [
  { t: "즐겨찾기 보관함", say: ["위쪽 <b>[♡ 즐겨찾기]</b> 를 누르면 담아 둔 컷이 모인 <b>즐겨찾기 보관함</b>이 열립니다.", "컷을 <b>폴더에 끌어다 놓아</b> 정리하세요."],
    run: async (c) => { c.hide(); await c.zoom(null); await c.read(200); await c.show(); c.spot("#f-fold", { ms: 2400 }); await c.read(); await c.to("#f-c0", 600, 0.5, 0.5); cur.classList.add("press"); const e = c.q("#f-c0"), a = rect(e), b = rect(c.q("#f-fold"));
      e.classList.add("drag"); e.style.transform = `translate(${b.x + b.w - 52 - a.x - a.w / 2}px,${b.y - a.y - a.h / 2 + 12}px) scale(.28)`; await c.to("#f-fold", 900, 0.66, 0.5); c.on("#f-fold", "lit"); await c.wait(300);
      cur.classList.remove("press"); e.style.opacity = 0; c.tx("#f-foldn", "9"); await c.wait(600); c.on("#f-fold", "lit", false); } },
  { t: "크게 보기", say: ["컷을 <b>한 번 누르면 골라지고,</b>", "<b>두 번 누르면 크게</b> 봅니다.", "고른 컷은 <b>Ctrl+C · Ctrl+V</b> 로 다른 폴더에 복사할 수도 있어요."],
    run: async (c) => { await c.read(); await c.click("#f-c2"); c.on("#f-c2", "sel"); await c.wait(900); await c.show(); await c.read(); await c.click("#f-c2", { ms: 100 }); await c.click("#f-c2", { ms: 60 }); c.on("#f-big", "on"); await c.wait(1500); await c.tell(300); } },
  { set: "cmp", t: "비교 재생", say: ["<b>[◫ 비교 재생]</b> 은 영상 두 개(최대 4개)를 나란히 놓고 <b>같은 시점으로 함께</b> 재생합니다.", "내 영상의 A · B 버전을 견줄 때 쓰세요."],
    run: async (c) => { c.hide(); cmpSet(c, 30); await c.read(200); await c.key("Space"); c.tx("#c-play", "❚❚"); await c.show(); if (c.fast) { cmpSet(c, 150); await c.wait((120 / FPS) * 1000); } else { const t0 = clock(); for (;;) { const f = 30 + ((clock() - t0) / 1000) * FPS; if (f >= 150) break; cmpSet(c, f); await c.wait(14); } cmpSet(c, 150); } c.tx("#c-play", "▶"); } },
  { set: "cmp", t: "겹쳐 보기 · 차이", say: ["<b>[◩ 겹쳐 보기]</b> 는 두 영상을 포개서,", "<b>[◪ 차이]</b> 는 달라진 곳만 남겨서 보여 줍니다.", "글쇠는 <b>V</b> 입니다."],
    run: async (c) => { cmpSet(c, 150); await c.to("#c-mix"); await c.read(); await c.click("#c-mix"); cmpMode(c, "mix"); await c.wait(1500); await c.show(); await c.to("#c-diff"); await c.read(); await c.click("#c-diff"); cmpMode(c, "diff"); await c.wait(1500); await c.show(); await c.click("#c-side"); cmpMode(c, "side"); await c.read(300); } },
  { set: "app", t: "코덱 · 용량", say: ["영상이 프리미어 · PPT 에서 안 열리면 <b>[⇄ 코덱]</b>,", "용량 제한이 있으면 <b>[⇣ 용량]</b>.", "원본은 두고 새 파일을 만들어 줍니다."],
    run: async (c) => { c.hide(); await c.zoom("#g-player", { max: 1.5, pad: 8 }); await c.to("#g-codec"); await c.read(); await c.click("#g-codec"); c.lit("#g-codec", 1500); c.toast("⇄ MP4 · MOV 로 바꿔 저장", 1500); await c.wait(1500);
      await c.show(); await c.to("#g-shrink"); await c.read(); await c.click("#g-shrink"); c.lit("#g-shrink", 1500); c.toast("⇣ 정한 용량(예: 200MB) 아래로", 1500); await c.wait(1400); await c.tell(300); } },
] },
/* ---------------- ⑤ 작업실 ---------------- */
{ tab: "작업실", desc: "REF 보관함 · 구조 분석 · 트리트", set: "app", steps: [
  { t: "작업실로 보내기", say: ["보고 있는 영상에서 <b>[🗂 작업실로]</b> 를 누르면,", "묻지 않고 작업실의 <b>「REF 보관함」</b>에 바로 담깁니다."],
    run: async (c) => { c.hide(); await c.zoom("#g-player", { max: 1.5, pad: 8 }); await c.to("#g-broom"); await c.read(); await c.click("#g-broom"); c.lit("#g-broom", 1200); c.toast("작업실 「REF 보관함」에 담았습니다", 2400); await c.show(); await c.wait(1000); await c.zoom(null);
      const fl = c.q("#g-flyer"), a = rect(c.q("#g-broom")), b = rect(c.q("#g-room")); fl.textContent = "🎬 레퍼런스_01"; fl.style.transitionDuration = "0ms"; fl.style.transform = `translate(${a.x}px,${a.y}px)`; fl.classList.add("on"); await c.wait(60);
      fl.style.transitionDuration = "800ms"; fl.style.transform = `translate(${b.x}px,${b.y + 2}px) scale(.8)`; await c.wait(820); fl.classList.remove("on"); c.spot("#g-room", { ms: 2000 }); c.lit("#g-room", 1800); await c.read(500); } },
  { set: "room", t: "REF 보관함", say: ["위쪽 <b>[🗂 작업실]</b> 을 열면 모아 둔 영상이 <b>REF 보관함</b>에 있습니다.", "<b>[＋ 영상 넣기]</b> 로 파일을 바로 넣어도 돼요."],
    run: async (c) => { c.hide(); roomTab(c, "ref"); await c.wait(500); await c.to("#r-c0", 700, 0.5, 0.5); c.lit("#r-c0", 2600); await c.read(300); await c.show(); await c.to("#r-add"); c.lit("#r-add", 2400); await c.read(400); } },
  { set: "room", t: "구조 분석", say: ["영상을 눌러 <b>[🔎 구조 분석]</b>.", "내 <b>Claude · ChatGPT 구독</b>으로 AI 가 읽습니다. 보통 3~6분 걸려요.", "훅 · 전개 · 카피 · 소리의 흐름을 <b>장면 단위로</b> 풀어 줍니다."],
    run: async (c) => { roomTab(c, "ref"); await c.read(); await c.click("#r-c0", { dx: 0.5, dy: 0.5 }); c.on("#r-det", "on"); await c.wait(500); await c.click("#r-an"); c.on("#r-anp", "run"); c.tx("#r-ans", "AI 가 장면을 읽는 중…"); await c.show(); await c.read(300);
      c.on("#r-det", "on", false); c.on("#r-anp", "run", false); roomTab(c, "ad"); c.tx("#r-adn", "4"); c.hide(); c.on("#r-lanes", "in", false); await c.wait(250); await c.show(); c.on("#r-lanes", "in"); await c.read(900); } },
  { set: "room", t: "트리트", say: ["<b>트리트</b>는 콘티 보드입니다.", "컷마다 내 REF 장면을 올려 기획안을 짭니다.", "처음이라면 <b>[예시 열기]</b> 부터 눌러 보세요."],
    run: async (c) => { roomTab(c, "plan"); [0, 1, 2, 3].forEach((i) => { c.on("#t-c" + i, "in", false); c.on("#t-r" + i, "in", false); }); await c.wait(400);
      for (let i = 0; i < 4; i++) { c.on("#t-c" + i, "in"); await c.wait(260); } await c.read(); await c.show(); await c.to("#t-myref"); c.lit("#t-myref", 1600); await c.wait(500);
      for (let i = 0; i < 4; i++) { c.on("#t-r" + i, "in"); await c.wait(320); } await c.read(300); await c.show(); await c.to("#t-sample"); c.lit("#t-sample", 2600); await c.read(400); } },
  { set: "room", t: "AI 에 말로 시키기", say: ["<b>Claude · Codex 에 Reftown 을 연결</b>해 두면 말로 시킬 수 있습니다.", "연결 명령은 트리트 탭 첫 화면에 있고, 처음 한 번만 붙여 넣으면 돼요."],
    run: async (c) => { roomTab(c, "plan"); [0, 1, 2, 3].forEach((i) => { c.on("#t-c" + i, "in"); c.on("#t-r" + i, "in"); }); c.hide(); c.on("#t-ai", "on", false); c.tx("#t-me", ""); c.on("#t-chat", "on"); await c.read(200);
      await c.type("#t-me", "이 광고 받아서 구조 분석하고, 그 구조로 새 트리트 만들어 줘", 46); await c.wait(700); c.on("#t-ai", "on"); [0, 1, 2, 3].forEach((i) => c.lit("#t-c" + i, 1500)); await c.wait(1300); await c.tell(300); } },
] },
];

/* ---------- 직접 해 보기 ---------- */
const PR = { done: new Set(), cleared: new Set(), want: null, playing: false, raf: 0, vol: 100, full: false, sayT: 0 };
/* 마스코트가 말을 건 동안에만 무대가 반응한다 */
function prOn() { return !!(PR.want && P && root.classList.contains("on") && cam.querySelector("#g-app:not(.empty) #g-player")); }
function prPaint() { if (!built) return; const now = PR.want && !PR.want.over ? PR.want.ids : [];
  root.querySelector("#gTry").classList.toggle("all", PR.done.size === TRY.length); root.querySelector("#gTry").classList.toggle("show", !!PR.want);      /* 내 차례일 때만 보인다 (12/27 "설명 화면과 따로 떠 있으니 뭔지 모르겠다") — 자리는 그대로 둬서 화면이 들썩이지 않는다 */
  TRY.forEach(([id]) => { const q = root.querySelector("#q-" + id); q.classList.toggle("ok", PR.done.has(id)); q.classList.toggle("now", now.indexOf(id) >= 0); }); root.querySelector("#gTryN").textContent = PR.done.size + " / " + TRY.length; }
function prSay(h) { const e = cam.querySelector("#g-toast"); if (!e) return; e.innerHTML = h; e.classList.add("on", "mine"); clearTimeout(PR.sayT); PR.sayT = setTimeout(() => e.classList.remove("on", "mine"), 1900); }
function prMark(id) { if (PR.done.has(id)) return; PR.done.add(id); prPaint(); const q = root.querySelector("#q-" + id); q.classList.remove("pop"); void q.offsetWidth; q.classList.add("pop"); }
/* 해 보라고 한 것을 하나 해냈다 — 다 해내면 그 장면이 풀린다 */
function prHit(k) { const w = PR.want; if (!w || w.over) return; const i = w.need.indexOf(k); if (i < 0) return; w.need.splice(i, 1);
  capEl.querySelectorAll('kbd').forEach((b) => { if (w.need.indexOf(b.textContent) < 0 && (b.textContent === k || (k === "Ctrl+C" && /^(Ctrl|C)$/.test(b.textContent)))) b.classList.add("ok"); });
  if (!w.need.length) { w.over = true; w.res(); } }
/* 시연이 끝나면 마스코트가 말을 건다 → 내가 해낼 때까지 기다린다 → 칭찬하고 다음 장면으로 */
async function tryPhase(c, st, my) {
  const t = st.try, id = ci + "-" + si; c.hide(); keyEl.classList.remove("on"); prStop(); my.free = true;
  await new Promise((res, rej) => { PR.want = { ids: t.ids, need: t.need.slice(), res, over: false }; my.clean.push(() => rej(X));
    root.classList.add("try"); say(t.ask, "ask"); paint(); });
  t.ids.forEach(prMark); PR.cleared.add(id); say("<b>좋아요!</b> " + t.ok, "good"); paint(); if (window.MASCOT) MASCOT.set("yay");
  await c.wait(1500);
  prStop(); prFull(false); const inf = cam.querySelector("#g-info"); if (inf) inf.classList.remove("on");
  PR.want = null; root.classList.remove("try"); my.free = false; prPaint();
}
function prStop() { cancelAnimationFrame(PR.raf); if (!PR.playing) return; PR.playing = false; const b = cam.querySelector("#g-play"); if (b) b.textContent = "▶"; }
function prPlay() { if (P.f >= TOTAL - 1) P.set(0); PR.playing = true; const b = cam.querySelector("#g-play"); if (b) b.textContent = "❚❚"; const a = P.f, t0 = performance.now();
  const tick = () => { if (!PR.playing || !prOn()) return prStop(); const x = a + ((performance.now() - t0) / 1000) * FPS; if (x >= TOTAL - 1) { P.set(TOTAL - 1); return prStop(); } P.set(x); PR.raf = requestAnimationFrame(tick); };
  PR.raf = requestAnimationFrame(tick); }
function prFull(v) { PR.full = v; const e = cam.querySelector("#g-player"); if (e) e.classList.toggle("full", v); }
function prAct(k) { if (!prOn()) return false; const f0 = P.f, cap = () => { const q = root.querySelector('#gTry kbd[data-k="' + k + '"]'); if (q) { q.classList.add("down"); setTimeout(() => q.classList.remove("down"), 160); } prHit(k); };
  if (k === "Space") { if (PR.playing) { prStop(); prSay("<b>Space</b> — 멈춤"); } else { prPlay(); prSay("<b>Space</b> — 재생"); } cap(); }
  else if (k === "→" || k === "←") { const pl = PR.playing; prStop(); P.jump(f0 + (k === "→" ? FPS : -FPS)); if (pl) prPlay(); prSay("<b>" + k + "</b> 1초 " + (k === "→" ? "뒤로" : "앞으로") + " · " + tstr(P.f)); cap(); }
  else if (k === "D" || k === "F") { prStop(); P.jump(f0 + (k === "F" ? 1 : -1), 70); prSay("<b>" + k + "</b> 한 프레임 " + (k === "F" ? "뒤로" : "앞으로") + " · " + tstr(P.f)); cap(); }
  else if (k === "I" || k === "O") { if (k === "I") { P.inF = P.f; if (P.outF != null && P.outF <= P.f) P.outF = null; } else { P.outF = P.f; if (P.inF != null && P.inF >= P.f) P.inF = null; } P.io();
    const b = cam.querySelector(k === "I" ? "#g-in" : "#g-out"); if (b) { b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 200); } prSay("<b>" + k + "</b> 구간의 " + (k === "I" ? "시작" : "끝") + "을 잡았습니다 · " + tstr(P.f)); cap(); }
  else if (k === "↑" || k === "↓") { PR.vol = Math.max(0, Math.min(100, PR.vol + (k === "↑" ? 5 : -5))); prSay((PR.vol ? "🔊" : "🔇") + " 볼륨 " + PR.vol + "%"); cap(); }
  else if (k === "Tab") { const e = cam.querySelector("#g-info"), on = !e.classList.contains("on"); e.classList.toggle("on", on); cap(); }
  else if (k === "Enter") { prFull(!PR.full); cap(); }
  else if (k === "Ctrl+C") { prSay("📋 지금 화면을 복사했습니다 · Ctrl+V 로 붙여넣기"); cap(); }
  else return false; return true; }
const normKey = (e) => { const k = e.key, ctrl = e.ctrlKey || e.metaKey; if (ctrl && k.toLowerCase() === "c") return "Ctrl+C"; if (k === " " || e.code === "Space") return "Space";
  return ({ ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓" })[k] || (k.length === 1 ? k.toUpperCase() : k); };
/* 시연이 흐르는 중에 그 글쇠를 따라 눌렀다 (12/27 "그냥 따라 했는데 다음으로 넘어가 버린다") —
   다음 장면으로 넘기지 않고, 시연을 끝난 자리로 보낸 뒤 곧바로 내 차례를 열어 그 글쇠를 받아 준다 */
function early(n) { root.classList.add("scrub"); go(ci, si, 1); const my = tk; my.skipRead = true;
  setTimeout(() => { root.classList.remove("scrub"); if (tk !== my) return; if (my.resume) my.resume(); setTimeout(() => { if (tk === my && prOn()) prAct(n); }, 40); }, 0); }
/* [▶ / ❚❚] — 내가 해 볼 차례에는 [↺ 다시 보기] 가 된다 (시연을 처음부터 다시 튼다) */
function toggle() { if (PR.want) go(ci, si); else setAuto(!auto); }

/* ================= 넘기기 ================= */
function kill() { PR.want = null; root.classList.remove("try"); cancelAnimationFrame(barRaf); if (tk) { tk.dead = true; tk.clean.forEach((f) => { try { f(); } catch (e) {} }); tk = null; } }
const setOf = (i, j) => CH[i].steps[j].set || CH[i].set;
function paint() {
  const end = ci === CH.length - 1 && si === CH[ci].steps.length - 1, wait = !!PR.want && !PR.want.over; seen.add(ci);
  let before = 0, all = 0; CH.forEach((c, i) => { if (i < ci) before += c.steps.length; all += c.steps.length; });
  root.querySelector("#gTabs").innerHTML = CH.map((c, i) => `<button class="g2-tab${i === ci ? " on" : seen.has(i) ? " seen" : ""}" data-i="${i}"><i>${i + 1}</i><span><b>${c.tab}</b><small>${c.desc}</small></span></button>` +
    (i === ci ? `<div class="g2-steps">${c.steps.map((st, j) => `<a data-j="${j}" class="${j === si ? "on" : j < si ? "past" : ""}">${st.t}${st.try ? `<u class="${PR.cleared.has(i + "-" + j) ? "okd" : ""}" title="설명을 보고 직접 해 보는 장면"></u>` : ""}</a>`).join("")}</div>` : "")).join("");
  root.querySelector("#gAll").textContent = "전체 " + (before + si + 1) + " / " + all + " 장면";
  root.querySelector("#gWhere").innerHTML = "<i>" + (ci + 1) + "</i>" + CH[ci].tab + "<u>›</u><b>" + CH[ci].steps[si].t + "</b>";
  { const on = root.querySelector("#gTabs a.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" }); }
  /* 재생 줄 — 직접 해 보는 장면은 칸 끝에 손 자리(○)가 달린다. 시연이 차오른 뒤 그 자리가 깜박이고, 해내면 ✓ 로 바뀐다 */
  root.querySelector("#gDots").innerHTML = CH[ci].steps.map((st, j) => `<s data-j="${j}" class="${j === si ? "on" : j < si ? "past" : ""}${st.try ? " hastry" : ""}${PR.cleared.has(ci + "-" + j) ? " okd" : ""}${j === si && wait ? " wait" : ""}" title="${st.try ? "설명을 보고 직접 해 보는 장면" : ""}"><i${j === si && PR.want ? ' style="width:100%"' : ""}></i>${st.try ? "<u></u>" : ""}</s>`).join("") + '<b class="g2-knob" id="gKnob"></b>'; knob();
  root.querySelector("#gNo").textContent = si + 1 + " / " + CH[ci].steps.length;
  root.querySelector("#gPrev").style.visibility = ci || si ? "" : "hidden";
  root.querySelector("#gNext").textContent = wait ? "건너뛰기" : end ? "시작하기" : "다음"; prPaint();
  paintAuto();
}
function paintAuto() { const b = root.querySelector("#gAuto"); if (!b) return; if (PR.want) { b.innerHTML = "<i class='re'>↺</i>"; b.classList.remove("held"); b.title = "설명 다시 보기"; root.classList.remove("held"); return; }
  b.innerHTML = auto ? "<i class='pa'></i>" : "<i class='pl'></i>"; b.classList.toggle("held", !auto); b.title = auto ? "멈춤 (Space)" : "재생 (Space)"; root.classList.toggle("held", !auto && root.classList.contains("on")); }
/* 재생 줄 — 지금 장면의 칸이 차오른다. 얼마나 걸릴지는 한 번 본 장면이면 정확히, 처음이면 어림으로 */
const plain = (h) => String(h || "").replace(/<[^>]+>/g, ""), readMs = (h) => 480 + plain(h).length * 60;
const EST = {};                                   // 장면을 기다림 없이 미리 돌려 잰 길이 (처음 보는 장면도 재생 줄이 제 속도로 찬다)
const estOf = (i, j) => DUR[i + "-" + j] || EST[i + "-" + j] || CH[i].steps[j].say.reduce((n, h) => n + readMs(h), 0) + 3600;
/* 재생 줄의 손잡이 — 지금 자리에 선다 */
function knob() { const k = root.querySelector("#gKnob"), sEl = root.querySelector("#gDots s.on"); if (!k || !sEl) return; k.style.left = sEl.offsetLeft + sEl.firstElementChild.offsetWidth + "px"; }
function barRun(i, j, t0) { cancelAnimationFrame(barRaf); const est = estOf(i, j);
  const tick = () => { if (!root.classList.contains("on") || ci !== i || si !== j || PR.want) return; const el = root.querySelector('#gDots s.on i'); if (!el) return;
    const p = Math.min(1, (clock() - t0) / est); el.style.width = (DUR[i + "-" + j] ? p : Math.min(0.97, p)) * 100 + "%"; knob(); barRaf = requestAnimationFrame(tick); };
  tick(); }
/* 한 문장 — kind 가 "ask" · "good" 이면 마스코트가 말풍선으로 말을 건다 */
function say(h, kind) { capAt = ""; capEl.classList.remove("in", "ask", "good"); void capEl.offsetWidth;
  capEl.innerHTML = (window.MASCOT ? MASCOT.html("g2-cm") : "") + '<span class="g2-say">' + (kind === "ask" ? "<em>직접 해 보세요</em>" : "") + h + "</span>"; capEl.classList.add("in"); if (kind) capEl.classList.add(kind); }
/* p 를 주면(0~1) 그 장면의 그 자리까지만 돌리고 멈춰 선다 — 재생 줄을 긁을 때 */
let capAt = "";
/* 장면의 문장들을 말풍선에 다 적어 두고(자리가 들썩이지 않게), 지금 화면이 보여 주는 문장만 밝힌다 */
function capShow(st, n) { const key = ci + "-" + si;
  if (capAt !== key || !capEl.querySelector(".bt")) { say(st.say.map((h) => '<span class="bt">' + h + "</span>").join(" "), st.kind); capAt = key; }
  capEl.querySelectorAll(".bt").forEach((e, i) => { e.classList.toggle("on", i === n); e.classList.toggle("past", i < n); }); }
async function go(i, j, p) {
  const scrub = p != null; let first = scrub;
  kill(); const my = (tk = { dead: false, clean: [] }); setAuto(true); ci = i; si = j; paint();
  let k = j; while (k > 0 && setOf(i, k - 1) === setOf(i, j)) k--;
  build(setOf(i, j)); const c = ctx(my);
  try {
    if (!EST[i + "-" + j]) { const m = ctx(my); m.fast = true; m.mute = true; fitEl.classList.add("fast");
      for (let n = k; n < CH[i].steps.length && setOf(i, n) === setOf(i, j); n++) { const st = CH[i].steps[n], v0 = m.vt; m.st = st; m.beat(0); await st.run(m); while (m.bi < st.say.length - 1) await m.tell(); await m.read(); EST[i + "-" + n] = m.vt - v0 + (st.try ? 450 : 800); resetOv(); }
      build(setOf(i, j)); if (!scrub && k === j) fitEl.classList.remove("fast"); }
    if (k < j) { c.fast = true; fitEl.classList.add("fast"); c.mute = true; for (let s = k; s < j; s++) { c.st = CH[i].steps[s]; c.beat(0); await CH[i].steps[s].run(c); resetOv(); } c.mute = false; if (!scrub) { c.fast = false; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); fitEl.classList.remove("fast"); } }
    if (scrub) { c.fast = true; fitEl.classList.add("fast"); c.vt = 0; c.lim = p >= 1 ? 1e8 : Math.max(0, p) * estOf(i, j); }
    for (;;) {
      const st = CH[ci].steps[si]; let t0 = clock(); paint(); resetOv(); c.st = st; c.beat(0);
      my.onResume = () => { if (first) { t0 = clock() - c.vt; barRun(ci, si, t0); } };      // 긁다가 손을 떼면 그 자리에서부터 재생 줄도 이어 찬다
      if (first) { const el = root.querySelector("#gDots s.on i"); if (el) el.style.width = p * 100 + "%"; knob(); } else barRun(ci, si, t0);
      await st.run(c);
      while (c.bi < st.say.length - 1) await c.tell();           // 손짓이 못 짚은 문장이 남았으면 마저 밝힌다
      if (c.lim != null) await c.wait(1e9);                       // 손짓이 다 끝난 뒤의 자리 — 마지막 모습에서 멈춰 선다
      /* 마지막 문장을 읽을 틈 — 직접 해 보는 장면은 시연이 끝나면 곧 말을 건다 */
      if (!my.skipRead) { await c.read(); await c.wait(st.try ? 450 : 800); } my.skipRead = false;
      if (!first) DUR[ci + "-" + si] = clock() - t0; first = false;
      if (st.try) await tryPhase(c, st, my);
      let ni = ci, nj = si + 1; if (nj >= CH[ci].steps.length) { ni = ci + 1; nj = 0; if (ni >= CH.length) return; }
      const fresh = ni !== ci || setOf(ni, nj) !== setOf(ci, si); ci = ni; si = nj; if (fresh) build(setOf(ci, si));
    }
  } catch (e) { if (e !== X) { errs.push(String((e && e.stack) || e)); console.error("[사용법]", e); } }
}
function step(d) { let i = ci, j = si + d; if (j < 0) { i--; if (i < 0) return; j = CH[i].steps.length - 1; } else if (j >= CH[i].steps.length) { i++; j = 0; if (i >= CH.length) return closeGuide(); } go(i, j); }
function setAuto(v) { v = !!v; if (v && heldAt != null) { heldSum += performance.now() - heldAt; heldAt = null; } else if (!v && heldAt == null) heldAt = performance.now(); auto = v; paintAuto(); }
function openGuide(i) { chrome(); root.querySelector("#gAgain").checked = false; setAuto(true); seen.clear(); PR.done.clear(); PR.cleared.clear(); PR.vol = 100; miss = []; errs = []; root.classList.add("on"); fit(); go(i || 0, 0); }
function closeGuide() { if (!built) return; kill(); prStop(); root.classList.remove("on"); cam.innerHTML = ""; nowSet = null; P = null; try { localStorage.setItem(KEY, root.querySelector("#gAgain").checked ? "off" : APP_VERSION); } catch (e) {} }
/* index.html 의 글쇠 처리가 안내가 떠 있을 때 여기로 넘긴다.
   마스코트가 "직접 해 보세요" 하고 말을 건 동안에는 글쇠가 무대로 간다 (Space · ← → · D F · I O · ↑ ↓ · Tab · Enter · Ctrl+C).
   그 밖에는 ← → 로 장면을 넘기고 Space 로 멈춘다. 언제든 PageUp · PageDown 으로 넘기고 Esc 로 닫는다. */
function key(e) {
  const k = e.key; if (/^F\d+$/.test(k)) return;
  if (k === "Escape") { e.preventDefault(); if (PR.full && prOn()) { prFull(false); prHit("Esc"); } else closeGuide(); return; }
  if (k === "PageDown" || k === "PageUp") { e.preventDefault(); step(k === "PageDown" ? 1 : -1); return; }
  if (e.altKey || ((e.ctrlKey || e.metaKey) && k.toLowerCase() !== "c")) return; e.preventDefault();
  const n = normKey(e);
  if (prOn()) { if (!e.repeat || /^[←→DF↑↓]$/.test(n)) prAct(n); return; }
  const st = CH[ci].steps[si]; if (st.try && st.try.need.some((x) => x !== "cut" && x !== "snap")) { if (!e.repeat && !PR.want && st.try.need.indexOf(n) >= 0) early(n); return; }      /* 글쇠를 가르치는 장면에서는 글쇠로 넘기지 않는다 */
  if (e.ctrlKey || e.metaKey) return;
  if (n === "Space") toggle(); else if (n === "→" || n === "Enter") step(1); else if (n === "←") step(-1);
}
/* 글자가 칸을 뚫고 나오는 곳을 찾는다 (12/27 "몇몇 UI 는 칸 뚫고 글자가 나온다") —
   ① 글이 제 칸보다 넓다  ② 줄 안의 단추 · 글이 그 줄(칸) 오른쪽 · 아래로 삐져나갔다 */
function audit() {
  const bad = [], name = (e) => (e.id ? "#" + e.id : "." + String(e.className).split(" ")[0]) + "「" + e.textContent.trim().slice(0, 14) + "」";
  const vis = (e) => e.offsetParent !== null && !e.closest("[data-ov]:not(.on)") && !e.closest(".g2-cur,.m-flyer") && getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.05;
  cam.querySelectorAll(".m-b,.m-hb,.m-fld,.m-hr b,.m-qi b,.m-cut span,.m-title b,.m-drop,.m-h,.m-stat,.m-time,.r-tab,.r-chip,.r-card span,.r-card small,.f-fold,.y-row,.y-what,.c-clip,.c-tag,.t-no,.t-copy,.t-snd,.m-seg span,.c-seg span,.r-lane i,.m-info,.t-me,.t-ai,.r-sum span").forEach((e) => {
    if (!vis(e)) return; const cs = getComputedStyle(e); if (cs.textOverflow === "ellipsis") return;
    if (e.scrollWidth > e.clientWidth + 1 && cs.display !== "inline") bad.push("글이 넘침 " + name(e)); });
  cam.querySelectorAll(".m-side,.m-in,.m-qi,.m-qi>span,.m-qa,.m-pane,.m-head,.m-ph,.m-bar,.m-name,.m-url,.m-ctl,.m-selbar.on,.m-title,.f-top,.c-top,.r-top,.f-side,.r-deth,.t-h,.y-right,.y-left,.y-io,.y-h,.c-tl,.m-grp,.r-view.on,.t-page,.r-det.on,.t-chat.on,.y-said").forEach((p) => {
    if (!vis(p)) return; const a = p.getBoundingClientRect();
    [...p.children].forEach((k) => { if (!vis(k) || getComputedStyle(k).position === "absolute") return; const b = k.getBoundingClientRect();
      if (b.width && (b.right > a.right + 1.5 || b.bottom > a.bottom + 1.5 || b.left < a.left - 1.5)) bad.push("칸 밖 " + name(k) + " ← " + name(p).split("「")[0]); }); });
  return bad;
}
/* 시험 — 모든 장면을 기다림 없이 한 번씩 돌려, 없는 자리를 짚거나 넘어지는 장면이 없는지 본다 */
async function dry() {
  chrome(); kill(); root.classList.add("on"); fit(); miss = []; errs = []; const out = [], over = [];
  for (let i = 0; i < CH.length; i++) for (let j = 0; j < CH[i].steps.length; j++) {
    const my = (tk = { dead: false, clean: [] }), c = ctx(my); c.fast = true; c.mute = true; c.st = CH[i].steps[j]; fitEl.classList.add("fast");
    if (j === 0 || setOf(i, j) !== setOf(i, j - 1)) build(setOf(i, j)); ci = i; si = j; resetOv();
    const m0 = miss.length; try { await CH[i].steps[j].run(c); } catch (e) { errs.push(i + 1 + "-" + (j + 1) + ": " + String((e && e.message) || e)); }
    cam.style.transform = ""; const ov = audit().map((t) => i + 1 + "-" + (j + 1) + " " + t); over.push(...ov);
    out.push({ ch: i + 1, st: j + 1, set: setOf(i, j), len: plain(CH[i].steps[j].say.join(" ")).length, miss: miss.slice(m0), over: ov }); kill();
  }
  fitEl.classList.remove("fast"); return { steps: out, miss, errs, over: [...new Set(over.map((t) => t.replace(/^\d+-\d+ /, "")))], overAt: over, tabs: CH.map((c) => c.tab), counts: CH.map((c) => c.steps.length) };
}

/* ================= 모양 ================= */
const css = `
#guide{display:none;position:fixed;inset:0;z-index:700;background:rgba(9,8,7,.9);align-items:center;justify-content:center;padding:14px}
#guide.on{display:flex}
#guide .sp{flex:1}
.g2-box{display:flex;gap:16px;background:#171615;border:1px solid #2e2d2c;border-radius:16px;padding:14px 18px 14px;box-shadow:0 24px 70px rgba(0,0,0,.6);max-width:100%;box-sizing:border-box}
/* 왼쪽 — 차례 */
.g2-side{position:relative;width:214px;flex:none;border-right:1px solid #2a2928;padding-right:14px;box-sizing:border-box}
#guide.narrow .g2-side{width:148px;padding-right:10px}#guide.narrow .g2-tabs{right:10px}
.g2-side .g2-again{position:absolute;left:0;bottom:0;margin:0}
.g2-tab{flex:none}
.g2-brand{display:flex;align-items:center;gap:9px;margin:2px 0 12px}
.g2-brand b{display:block;font-size:14.5px;letter-spacing:.02em;white-space:nowrap}
.g2-brand small{display:block;font-size:10.5px;color:#8b8a89;font-variant-numeric:tabular-nums;margin-top:1px}
.g2-mc{width:30px;height:30px;flex:none}
.g2-tabs{position:absolute;left:0;right:14px;top:50px;bottom:30px;display:flex;flex-direction:column;gap:3px;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}
.g2-tabs::-webkit-scrollbar{display:none}
.g2-tab{display:flex;align-items:center;gap:9px;width:100%;text-align:left;background:transparent;border:1px solid transparent;color:#8b8a89;font:inherit;padding:7px 8px;border-radius:10px;cursor:pointer;transition:background .2s,color .2s,border-color .2s}
.g2-tab i{font-style:normal;font-size:11px;font-weight:700;width:20px;height:20px;flex:none;border-radius:50%;display:grid;place-items:center;border:1px solid #454443;color:#8b8a89;transition:inherit}
.g2-tab span{min-width:0}.g2-tab b{display:block;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g2-tab small{display:block;font-size:10px;color:#6f6e6d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
#guide.narrow .g2-tab small{display:none}
.g2-tab:hover{color:#e5e4e3;background:#1e1d1c}
.g2-tab.seen{color:#b9b8b7}.g2-tab.seen i{border-color:#3d6e5a;color:#6ee7b7}
.g2-tab.on{background:#232220;border-color:#3a3937;color:#f2efe9}
.g2-tab.on i{background:#d8d2c6;border-color:#d8d2c6;color:#1a1a1a}
.g2-tab.on small{color:#a5a4a3}
.g2-steps{display:flex;flex-direction:column;margin:2px 0 6px 17px;padding-left:12px;border-left:1px solid #33322f}
.g2-steps a{position:relative;display:flex;align-items:center;gap:6px;font-size:11.5px;color:#7d7c7a;padding:3.5px 6px;border-radius:6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .2s,background .2s}
.g2-steps a:hover{color:#e5e4e3;background:#1e1d1c}
.g2-steps a.past{color:#a5a4a3}
.g2-steps a.on{color:#161514;background:#d8d2c6;font-weight:700}
.g2-steps a:before{content:"";position:absolute;left:-15px;top:50%;width:5px;height:5px;margin-top:-3px;border-radius:50%;background:#33322f}
.g2-steps a.past:before{background:#8f8b82}.g2-steps a.on:before{background:#d8d2c6}
.g2-steps u{flex:none;width:9px;height:9px;box-sizing:border-box;border-radius:50%;border:1.5px solid currentColor;text-decoration:none;margin-left:auto;opacity:.75}
.g2-steps u.okd{border-color:#3d6e5a;background:#6ee7b7;opacity:1}
#guide.narrow .g2-steps{margin-left:6px;padding-left:8px}#guide.narrow .g2-steps a{font-size:10.5px;padding:3px 4px}#guide.narrow .g2-steps a:before{left:-11px}
/* 오른쪽 */
.g2-main{min-width:0;flex:1;display:flex;flex-direction:column}
.g2-head{display:flex;align-items:center;gap:10px;height:30px;margin-bottom:8px}
.g2-where{display:flex;align-items:center;gap:7px;font-size:13px;color:#a5a4a3;white-space:nowrap;min-width:0;overflow:hidden}
.g2-where i{font-style:normal;font-size:11px;font-weight:800;width:20px;height:20px;flex:none;border-radius:50%;display:grid;place-items:center;background:#d8d2c6;color:#1a1a1a}
.g2-where u{text-decoration:none;color:#5b5a58}.g2-where b{color:#f2efe9;font-size:14.5px;font-weight:700}
#guide.try .g2-where{display:none}
.g2-pause{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;align-items:center;gap:9px;padding:10px 18px;border-radius:99px;background:#d8d2c6;color:#161514;font-size:13px;font-weight:700;z-index:80;pointer-events:none;white-space:nowrap}
.g2-pause i{width:9px;height:12px;border-left:3px solid #161514;border-right:3px solid #161514;box-sizing:border-box}
#guide.held .g2-pause{display:flex}#guide.held .g2-fit{opacity:.55}
.g2-stage{cursor:pointer}#guide.try .g2-stage{cursor:default}
.g2-tip{position:absolute;bottom:100%;margin-bottom:4px;transform:translateX(-50%);padding:4px 9px;border-radius:7px;background:#f2efe9;color:#161514;font-size:11px;font-weight:700;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .12s;z-index:5}
.g2-tip.on{opacity:1}
.g2-stage{position:relative;overflow:hidden;border-radius:12px;background:#0f0e0d;border:1px solid #2a2928;margin:0 auto}
.g2-fit{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;font-size:11px;color:#e5e4e3;line-height:1.35;user-select:none}
.g2-fit.fast *,.g2-fit.fast{transition:none!important;animation:none!important}
.g2-cam{position:absolute;inset:0;transform-origin:0 0;transition:transform .65s cubic-bezier(.45,.02,.2,1),opacity .3s ease}
.g2-cam :is(.m-side,.m-pane,.m-head,.m-title,.m-hwrap,.m-in){transition:opacity .45s ease}
.g2-cam.zoomed :is(.m-side,.m-pane,.m-head,.m-title,.m-hwrap,.m-in):not(.zf):not(:has(.zf)):not(.zf *){opacity:.2}
.g2-spot{position:absolute;z-index:55;border-radius:9px;pointer-events:none;opacity:0;transition:opacity .25s;box-sizing:border-box;border:2px solid #d8d2c6}
.g2-spot.on{opacity:1}
.g2-spot.on:after{content:"";position:absolute;inset:-2px;border-radius:10px;border:2px solid #d8d2c6;animation:g2Ping 1.1s ease-out infinite}
@keyframes g2Ping{0%{inset:-2px;opacity:.9}100%{inset:-13px;opacity:0}}
.g2-spot.dim{box-shadow:0 0 0 3000px rgba(10,9,8,.7)}
.g2-spot span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#d8d2c6;color:#161514;padding:8px 14px;border-radius:10px;text-align:center;white-space:nowrap;line-height:1.35}
.g2-spot span b{display:block;font-size:14px;font-weight:800}.g2-spot span small{display:block;font-size:10.5px;font-weight:600;color:#3a3833}
/* 첫 화면 */
.h-wrap{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center}
.h-mc{width:104px;height:104px;animation:g2Nod 1.6s ease-in-out infinite}
.h-wrap>b{font-size:26px;font-weight:800;letter-spacing:.02em;color:#f2efe9;margin-top:6px}
.h-wrap>small{font-size:13px;color:#a5a4a3}
.h-list{display:flex;gap:8px;margin-top:14px}
.h-list span{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:9px;background:#1b1a19;border:1px solid #2f2e2c;font-size:12px;font-weight:600;color:#d6d5d4;opacity:0;animation:g2In .45s ease-out both}
.h-list span:nth-child(1){animation-delay:.5s}.h-list span:nth-child(2){animation-delay:.7s}.h-list span:nth-child(3){animation-delay:.9s}.h-list span:nth-child(4){animation-delay:1.1s}.h-list span:nth-child(5){animation-delay:1.3s}
.g2-fit.fast .h-list span{opacity:1}
.h-list i{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;background:#d8d2c6;color:#161514;font-size:10px;font-weight:800}
.h-wrap em{font-style:normal;font-size:11.5px;color:#8b8a89;margin-top:12px}.h-wrap em u{text-decoration:none;color:#d8d2c6;font-weight:700}
.g2-fit.swap .g2-cam{opacity:0;transition:none}
.g2-cur{position:absolute;left:0;top:0;width:22px;height:22px;margin:-2px 0 0 -4px;z-index:60;pointer-events:none;opacity:0;transform-origin:4px 2px;transition:transform .62s cubic-bezier(.4,0,.2,1),opacity .3s ease}
.g2-cur.on{opacity:1}
.g2-cur svg{width:22px;height:22px;display:block;transition:transform .12s ease}
.g2-cur.press svg{transform:scale(.82)}
.g2-cur i{position:absolute;left:-7px;top:-9px;width:26px;height:26px;border-radius:50%;border:2px solid #d8d2c6;opacity:0;transform:scale(.3)}
.g2-cur.press i{animation:g2Rip .45s ease-out}
@keyframes g2Rip{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(1.25)}}
.g2-keyov{position:absolute;left:0;right:0;bottom:22px;display:flex;justify-content:center;align-items:center;gap:8px;z-index:70;pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .22s ease,transform .22s ease}
.g2-keyov.on{opacity:1;transform:none}
.g2-keyov kbd{font:inherit;font-size:22px;font-weight:800;color:#161514;background:#f2efe9;border-radius:10px;padding:8px 20px;min-width:30px;text-align:center;border-bottom:5px solid #a9a49a;box-shadow:0 10px 24px rgba(0,0,0,.55);transition:transform .12s ease,border-bottom-width .12s ease}
.g2-keyov.down kbd{transform:translateY(4px);border-bottom-width:1px}
.g2-keyov i{font-style:normal;font-size:20px;color:#f2efe9;font-weight:700}
.g2-cap{font-size:15px;line-height:1.6;color:#e5e4e3;min-height:66px;margin:10px 4px 0;display:flex;align-items:center;justify-content:center;gap:11px}
.g2-cap b{color:#d8d2c6;font-weight:700}
.g2-cap.in>.g2-say{animation:g2In .45s ease-out both}
.g2-say .bt{opacity:.26;transition:opacity .4s}.g2-say .bt.past{opacity:.6}.g2-say .bt.on{opacity:1}
@keyframes g2In{0%{opacity:0;transform:translateY(6px)}100%{opacity:1;transform:none}}
.g2-bar{position:relative;display:flex;align-items:center;gap:10px;margin:8px 0 0}
.g2-bar .mini{flex:none;padding:7px 13px}
.g2-pp{width:30px;height:30px;flex:none;border-radius:50%;border:1px solid #4a4948;background:#262524;cursor:pointer;display:grid;place-items:center;padding:0;transition:background .2s,border-color .2s}
.g2-pp:hover{border-color:#d8d2c6}
.g2-pp.held{background:#d8d2c6;border-color:#d8d2c6}
.g2-pp i{display:block}
.g2-pp i.pa{width:9px;height:11px;border-left:3px solid #e5e4e3;border-right:3px solid #e5e4e3;box-sizing:border-box}
.g2-pp i.pl{width:0;height:0;border-left:10px solid #1a1a1a;border-top:6px solid transparent;border-bottom:6px solid transparent;margin-left:3px}
.g2-no{flex:none;min-width:44px;text-align:right;font-size:11.5px;color:#8b8a89;font-variant-numeric:tabular-nums;white-space:nowrap}
.g2-again{display:flex;align-items:center;gap:6px;font-size:11px;color:#6f6e6d;cursor:pointer;margin-top:10px;white-space:nowrap}
.g2-again:hover{color:#a5a4a3}
.g2-again input{accent-color:#d8d2c6;margin:0;cursor:pointer}
.g2-dots{display:flex;gap:4px;flex:1;min-width:0;align-items:center;position:relative;cursor:pointer;touch-action:none;padding:5px 0;margin:-5px 0}
.g2-knob{position:absolute;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:#f2efe9;border:2px solid #161514;box-sizing:border-box;pointer-events:none;transition:transform .12s ease}
.g2-dots:hover .g2-knob,#guide.scrub .g2-knob{transform:scale(1.3)}
#guide.try .g2-knob{display:none}
#guide.scrub .g2-fit.swap .g2-cam{opacity:1}
#guide.scrub,#guide.scrub *{user-select:none}
.g2-dots s{position:relative;flex:1;height:14px;cursor:pointer;display:block;text-decoration:none}
.g2-dots s:before{content:"";position:absolute;left:0;right:0;top:4px;height:6px;border-radius:99px;background:#3a3938;transition:background .2s}
.g2-dots s i{position:absolute;left:0;top:4px;height:6px;width:0;border-radius:99px;background:#d8d2c6}
.g2-dots s.past i{width:100%;background:#8f8b82}
/* 직접 해 보는 장면 — 칸 끝의 손 자리 */
.g2-dots s.hastry:before,.g2-dots s.hastry i{right:17px}.g2-dots s.hastry i{max-width:calc(100% - 17px)}
.g2-dots s u{position:absolute;right:0;top:0;width:14px;height:14px;box-sizing:border-box;border-radius:50%;border:2px solid #4a4947;text-decoration:none;transition:border-color .2s,background .2s}
.g2-dots s.okd u{border-color:#3d6e5a;background:#18211d}
.g2-dots s.okd u:after{content:"✓";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;color:#6ee7b7;font-style:normal}
.g2-dots s.wait u{border-color:#d8d2c6;animation:g2Wait 1s ease-in-out infinite}
@keyframes g2Wait{50%{transform:scale(1.35);background:#d8d2c6}}
.g2-pp i.re{font-style:normal;font-size:15px;line-height:1;color:#d8d2c6}
/* 내 차례 — 무대에 테두리가 켜지고, 마스코트가 말풍선으로 말을 건다 */
#guide.try .g2-stage{outline:2px solid #d8d2c6;outline-offset:-2px}
.g2-cm{width:40px;height:40px;flex:none;animation:g2Nod 1.6s ease-in-out infinite}
@keyframes g2Nod{50%{transform:translateY(-3px)}}
.g2-say{position:relative;text-align:left;padding:9px 15px;border-radius:12px;background:#201f1d;border:1px solid #3d3c39;max-width:680px}
.g2-say b{color:#d8d2c6;font-weight:700}
.g2-cap.ask .g2-say{border-color:#d8d2c6}.g2-cap.ask .g2-say:before{border-color:#d8d2c6}
.g2-say:before{content:"";position:absolute;left:-6px;top:50%;width:10px;height:10px;margin-top:-5px;background:#201f1d;border-left:1px solid #3d3c39;border-bottom:1px solid #3d3c39;transform:rotate(45deg)}
.g2-say em{display:block;font-style:normal;font-size:11px;font-weight:800;letter-spacing:.04em;color:#d8d2c6;margin-bottom:1px}
.g2-cap.good .g2-say{border-color:#3d6e5a;background:#18211d}.g2-cap.good .g2-say:before{background:#18211d;border-color:#3d6e5a}
#guide .g2-say kbd{font-size:12px;font-weight:700;padding:1px 7px;border-radius:5px;background:#f2efe9;color:#161514;border-bottom:3px solid #a9a49a;margin:0 1px;transition:background .2s}
#guide .g2-say kbd.ok{background:#8fd9b6;border-bottom-color:#4f9a7a}
.g2-dots s:hover:before{background:#5b5a58}
.g2-bar .main{background:#d8d2c6;color:#1a1a1a;font-weight:700;border-color:#d8d2c6;padding:7px 18px}
@keyframes g2Pulse{50%{transform:scale(1.06)}}

/* ---- 무대 안 부품 (본 화면) ---- */
#guide .lit{outline:2px solid #d8d2c6;outline-offset:2px;border-radius:7px}
#guide .hit{transform:scale(.93)}
#guide small{font-size:9px;color:#807f7e}
#guide kbd{font:inherit}
.m-b{display:inline-flex;align-items:center;gap:3px;height:21px;padding:0 8px;border-radius:6px;background:#262524;border:1px solid #393837;color:#e2e1e0;font-size:10px;white-space:nowrap;transition:background .25s,color .25s,border-color .25s,transform .14s,outline-color .25s}
.m-b.xs{height:18px;padding:0 6px;font-size:9.5px;border-radius:5px}
.m-b.pri{background:#d8d2c6;border-color:#d8d2c6;color:#1a1a1a;font-weight:700}
.m-b kbd{font-size:8px;color:#9c9b9a;border:1px solid #454443;border-bottom-width:2px;border-radius:3px;padding:0 3px;background:#141312}
.m-b.hit,.m-pb.hit{background:#d8d2c6;color:#1a1a1a}
.m-fld{display:flex;align-items:center;gap:4px;height:22px;padding:0 7px;border-radius:6px;background:#0f0e0d;border:1px solid #343332;font-size:10px;color:#6d6c6b;white-space:nowrap;overflow:hidden;flex:1;min-width:0}
.m-fld i{font-style:normal}.m-fld .v,.m-fld i.v{color:#e2e1e0}
.m-fld.s{flex:1 1 0;min-width:0;height:19px;justify-content:center;padding:0 4px;font-size:9.5px}
.m-app{position:absolute;inset:0;display:grid;grid-template-columns:214px 1fr;gap:12px;padding:12px}
.m-side{display:flex;flex-direction:column;gap:7px;min-width:0;padding:10px;border-radius:10px;background:#141312;border:1px solid #262524;transition:outline-color .3s}
.m-logo{font-size:10px;letter-spacing:.32em;color:#a5a4a3;font-weight:700}
.m-drop{border:1px dashed #4a4948;border-radius:8px;padding:7px 10px;font-size:10.5px;display:flex;align-items:center;gap:8px;white-space:nowrap;transition:border-color .25s,background .25s}
.m-drop>span{font-size:14px}.m-drop b{display:block}
.m-drop small{display:block}
.m-drop.lit{border-color:#d8d2c6;background:#1f1e1c;outline:0}
.m-url{display:flex;gap:4px;align-items:center}
.m-url .m-b{padding:0 6px;flex:none}.m-url .m-fld{padding:0 6px;font-size:9.5px}
.m-url .m-fld i{overflow:hidden;text-overflow:ellipsis;min-width:0}
.m-hint{font-size:9px;color:#6d6c6b;margin-top:-3px}
.m-in{display:flex;flex-direction:column;gap:7px;border-radius:8px}
.m-queue{display:flex;flex-direction:column;gap:5px}
.m-qi>span{flex:1}.m-qa .m-b{padding:0 4px;font-size:9px;gap:2px}
.m-qi{display:flex;gap:7px;padding:6px 7px;border-radius:7px;background:#1c1b1a;border:1px solid #2e2d2c;animation:g2Pop .4s ease-out both}
.m-qi em,.m-hr em{font-style:normal;font-size:9px;font-weight:700;color:#a5a4a3;width:16px;height:16px;border-radius:4px;background:#262524;display:grid;place-items:center;flex:none}
.m-qi>span{display:flex;flex-direction:column;gap:1px;min-width:0}
.m-qi b{font-size:10px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m-qa{display:flex;gap:3px;margin-top:3px}
@keyframes g2Pop{0%{opacity:0;transform:translateY(-5px) scale(.97)}100%{opacity:1;transform:none}}
.m-run{height:28px;border-radius:8px;display:grid;place-items:center;font-size:11.5px;font-weight:700;background:#d8d2c6;color:#1a1a1a;transition:transform .14s,opacity .25s}
.m-run.busy{opacity:.45}
.m-prog{height:5px;border-radius:99px;background:#262524;overflow:hidden}
.m-prog i{display:block;height:100%;width:0;background:#d8d2c6;border-radius:99px}
.m-prog.run i{width:92%;transition:width 3s cubic-bezier(.2,.6,.3,1)}
.m-prog.done i{width:100%;transition:width .3s}
.m-stat{font-size:9.5px;color:#9c9b9a;min-height:13px;margin-top:-3px}
.m-hwrap{display:flex;flex-direction:column;gap:5px;margin-top:auto;border-radius:8px}
.m-h{font-size:10.5px;font-weight:700}
#g-hist{display:flex;flex-direction:column;gap:4px}
.m-hr{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:7px;background:#1c1b1a;border:1px solid #2e2d2c}
.m-hr.new{animation:g2Pop .45s ease-out both;border-color:#5b5a58}
.m-hr img{width:38px;height:22px;object-fit:cover;border-radius:3px;background:#0f0e0d;flex:none}
.m-hr span{display:flex;flex-direction:column;min-width:0}
.m-hr b{font-size:9.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m-main{display:flex;flex-direction:column;gap:8px;min-width:0}
.m-head{display:flex;align-items:center;gap:6px;height:28px}
.m-head>b{font-size:13px;letter-spacing:.3em}
.m-hb{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:8px;border:1px solid #343332;background:#1c1b1a;font-size:10px;white-space:nowrap;transition:outline-color .25s}
.m-hb b{color:#d8d2c6}
.m-title{display:flex;align-items:center;gap:7px;height:22px;min-width:0}
.m-title b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m-title i{font-style:normal;font-size:9px;color:#8b8a89;padding:2px 7px;border:1px solid #343332;border-radius:99px;white-space:nowrap}
.m-title i.n{color:#d8d2c6;border-color:#4a4845}
.m-hello{position:absolute;left:226px;right:0;top:60px;bottom:20px;display:none;flex-direction:column;align-items:center;justify-content:center;gap:5px;text-align:center}
.m-hello .mascot{width:64px;height:64px;margin-bottom:10px}
.m-hello b{font-size:12px;color:#c9c8c7}
.m-app.empty .m-hello{display:flex;transition:opacity .4s}
.g2-cam.zoomed .m-hello{opacity:0}
.m-body{flex:1;display:grid;grid-template-columns:1fr 244px;gap:10px;min-height:0}
.m-app.empty .m-title,.m-app.empty .m-body{visibility:hidden}
.m-pane{position:relative;display:flex;flex-direction:column;gap:6px;padding:9px;border-radius:10px;background:#171615;border:1px solid #2b2a29;min-width:0;min-height:0}
.m-ph{display:flex;align-items:center;gap:4px;font-size:10px;color:#9c9b9a;white-space:nowrap;border-radius:6px}
.m-ph b{color:#e5e4e3}
.m-screen{position:relative;flex:1;min-height:0;border-radius:7px;background:#000;overflow:hidden;display:flex}
.m-screen svg{width:100%;height:100%;display:block}
.m-info{position:absolute;right:8px;top:8px;display:grid;grid-template-columns:auto auto;gap:2px 10px;padding:8px 10px;border-radius:7px;background:rgba(15,14,13,.94);border:1px solid #4a4948;font-size:9px;opacity:0;transform:translateY(-4px);transition:opacity .25s,transform .25s;pointer-events:none}
.m-info.on{opacity:1;transform:none}
.m-info b{grid-column:1/3;font-size:9.5px;margin-bottom:2px}.m-info span{color:#8b8a89}.m-info i{font-style:normal}
.m-toast{position:absolute;left:50%;bottom:10px;transform:translate(-50%,6px);padding:5px 11px;border-radius:7px;background:#d8d2c6;color:#1a1a1a;font-size:10px;font-weight:700;white-space:nowrap;opacity:0;transition:opacity .25s,transform .25s}
.m-toast.on{opacity:1;transform:translate(-50%,0)}
.m-doc{position:absolute;right:10px;top:10px;width:46%;height:74%;border-radius:8px;background:#f2f0ec;border:1px solid #c9c6bf;box-shadow:0 14px 30px rgba(0,0,0,.6);opacity:0;transform:translateY(10px);transition:opacity .3s,transform .3s;overflow:hidden}
.m-doc.on{opacity:1;transform:none}
.m-doch{height:16px;background:#e2dfd9;font-size:7.5px;color:#7a776f;display:flex;align-items:center;padding:0 7px}
.m-docb{padding:8px;display:flex;flex-direction:column;gap:5px}
.m-docb i{height:5px;border-radius:99px;background:#d6d3cc;width:70%}.m-docb i+i{width:45%}
.m-docb img{width:78%;border-radius:4px;opacity:0;transform:scale(.85);transform-origin:0 0;transition:opacity .25s,transform .3s cubic-bezier(.3,1.4,.5,1)}
.m-docb img.on{opacity:1;transform:none}
.m-fullhint{position:absolute;left:10px;top:10px;padding:4px 9px;border-radius:6px;background:rgba(15,14,13,.85);font-size:10px;display:none}
#g-player.full .m-screen{position:absolute;inset:0;z-index:20;border-radius:10px}
#g-player.full .m-fullhint{display:block}
.m-time{font-size:10px;color:#a5a4a3;font-variant-numeric:tabular-nums}
.m-ctl{display:flex;align-items:center;gap:5px}
.m-pb{width:24px;height:22px;border-radius:6px;background:#262524;border:1px solid #393837;display:grid;place-items:center;font-size:10px;flex:none;transition:background .15s,color .15s}
.m-pb.s{width:22px;font-size:8px}
.m-track{position:relative;flex:1;height:22px;margin:0 6px}
.m-rail,.m-fill{position:absolute;left:0;top:11px;height:4px;border-radius:99px}
.m-rail{right:0;background:#343332}
.m-fill{background:#d8d2c6;width:0}
.m-band{position:absolute;top:3px;height:4px;border-radius:99px;background:#38bdf8;opacity:0;transition:opacity .25s,left .2s,width .2s}
.m-mk{position:absolute;top:7px;width:2px;height:12px;margin-left:-1px;border-radius:1px;background:#6ee7b7}
.m-hd{position:absolute;top:7px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px #171615;z-index:2}
.m-mk.snap{animation:g2Snap .5s cubic-bezier(.2,1.6,.4,1)}
@keyframes g2Snap{0%{transform:scaleY(1);background:#6ee7b7}25%{transform:scaleY(2);background:#fff}100%{transform:scaleY(1);background:#6ee7b7}}
.m-bar{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.m-grp{display:inline-flex;align-items:center;gap:3px;padding:2px 4px;border-radius:7px;border:1px solid #2e2d2c;background:#131211}
.m-grp u{text-decoration:none;font-size:9px;color:#9fd8f5;font-variant-numeric:tabular-nums;min-width:22px;text-align:center}
.m-res{position:absolute;left:0;bottom:calc(100% + 4px);padding:4px 9px;border-radius:6px;background:#d8d2c6;color:#1a1a1a;font-size:10px;font-weight:700;opacity:0;transition:opacity .25s}
.m-res.on{opacity:1}
.m-seg,.c-seg{display:inline-flex;border:1px solid #393837;border-radius:6px;overflow:hidden}
.m-seg span,.c-seg span{font-size:9.5px;padding:2px 7px;color:#9c9b9a;transition:background .25s,color .25s}
.m-seg span.on,.c-seg span.on{background:#d8d2c6;color:#1a1a1a;font-weight:700}
.m-selbar{display:flex;align-items:center;gap:3px;height:0;opacity:0;overflow:hidden;transition:height .25s,opacity .25s;border-radius:6px}
.m-selbar.on{height:22px;opacity:1}
.m-selbar b{font-size:10px;color:#d8d2c6;margin-right:2px}
.m-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start;flex:1;min-height:0}
.m-cut{position:relative;border-radius:6px;overflow:hidden;background:#1c1b1a;border:1px solid #2e2d2c;transition:transform .35s cubic-bezier(.3,1.3,.5,1),opacity .3s,box-shadow .2s,border-color .2s}
.m-cut img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.m-cut span{display:block;font-size:8px;color:#8b8a89;text-align:center;padding:1px 0 2px}
.m-cut.gone{opacity:0;transform:scale(.6)}
.m-cut.sel{border-color:#d8d2c6;box-shadow:0 0 0 2px #d8d2c6}
.m-cut.now{border-color:#6ee7b7}
.m-now{position:absolute;left:4px;top:4px;font-style:normal;font-size:7.5px;font-weight:700;padding:1px 5px;border-radius:4px;background:#6ee7b7;color:#0b2416;display:none}
.m-cut.now .m-now{display:block}
.m-heart{position:absolute;right:4px;top:4px;width:16px;height:16px;border-radius:50%;background:rgba(15,14,13,.82);font-style:normal;font-size:10px;display:grid;place-items:center;color:#d6d5d4;transition:transform .3s cubic-bezier(.3,1.6,.5,1),color .2s}
.m-heart.on{color:#f871a0;transform:scale(1.3)}
.m-name{display:flex;flex-direction:column;gap:3px;font-size:10px;color:#6d6c6b;border-radius:6px}
.m-nrow{display:flex;align-items:center;gap:3px}
.m-nrow u{text-decoration:none;flex:none}
.m-name em{font-style:normal;font-size:9.5px;color:#a5a4a3;flex:none}
#g-fname{font-size:10px;font-weight:700;color:#e5e4e3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:4px}
.m-flyer{position:absolute;left:0;top:0;padding:5px 9px;border-radius:7px;background:#2b2a29;border:1px solid #5b5a58;font-size:10px;white-space:nowrap;box-shadow:0 10px 24px rgba(0,0,0,.6);z-index:50;opacity:0;pointer-events:none;transform-origin:0 0;transition:transform .9s cubic-bezier(.4,0,.2,1),opacity .25s}
.m-flyer.on{opacity:1}

/* ---- 즐겨찾기 보관함 ---- */
.f-app,.c-app,.r-app,.y-app{position:absolute;inset:0;padding:14px;display:flex;flex-direction:column;gap:10px}
.f-top,.c-top,.r-top{display:flex;align-items:center;gap:6px;height:26px}
.f-top>b{font-size:13px;color:#f29ab8}.c-top>b{font-size:13px}.f-top small,.c-top small{font-size:10px}
.f-body{flex:1;display:grid;grid-template-columns:170px 1fr;gap:10px;min-height:0}
.f-side{display:flex;flex-direction:column;gap:5px;padding:10px;border-radius:10px;background:#141312;border:1px solid #262524}
.f-fold{display:flex;align-items:center;height:28px;padding:0 9px;border-radius:7px;background:#1c1b1a;border:1px solid #2e2d2c;font-size:11px;transition:outline-color .2s}
.f-fold em{margin-left:auto;font-style:normal;font-size:10px;color:#9c9b9a}
.f-fold.on{background:#d8d2c6;color:#1a1a1a;font-weight:700;border-color:#d8d2c6}.f-fold.on em{color:#1a1a1a}
.f-fold.add{border-style:dashed;color:#8b8a89;justify-content:center}
.f-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;align-content:start;padding:10px;border-radius:10px;background:#171615;border:1px solid #2b2a29}
.f-card{position:relative;border-radius:7px;overflow:hidden;border:1px solid #2e2d2c;transition:transform .9s cubic-bezier(.4,0,.2,1),opacity .3s,box-shadow .2s;transform-origin:50% 50%}
.f-card img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.f-card i{position:absolute;right:5px;top:5px;font-style:normal;font-size:11px;color:#f871a0}
.f-card.sel{box-shadow:0 0 0 2px #d8d2c6}.f-card.drag{z-index:5;box-shadow:0 12px 28px rgba(0,0,0,.6)}
.f-big{position:absolute;inset:0;background:rgba(9,8,7,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;opacity:0;pointer-events:none;transition:opacity .3s;z-index:8}
.f-big.on{opacity:1}
.f-big img{width:62%;border-radius:8px;transform:scale(.9);transition:transform .35s cubic-bezier(.3,1.2,.5,1)}
.f-big.on img{transform:none}.f-big span{font-size:11px;color:#a5a4a3}

/* ---- 비교 재생 ---- */
.c-stage{position:relative;flex:1;min-height:0;border-radius:10px;background:#000;overflow:hidden;display:flex;gap:6px;padding:6px}
.c-v{position:relative;flex:1;border-radius:5px;overflow:hidden;transition:opacity .4s}
.c-v svg{width:100%;height:100%;display:block}
.c-tag{position:absolute;left:8px;top:8px;display:flex;align-items:center;gap:5px;padding:3px 8px 3px 3px;border-radius:6px;background:rgba(0,0,0,.66);font-size:10px}
.c-tag em{font-style:normal;font-weight:800;font-size:9px;width:15px;height:15px;border-radius:4px;display:grid;place-items:center;background:#d8d2c6;color:#111}
.c-tag em.b{background:#5eb8ff}
.c-stage.mix,.c-stage.diff{display:block}
.c-stage.mix .c-v,.c-stage.diff .c-v{position:absolute;inset:6px}
.c-stage.mix .c-v.b{opacity:.5}.c-stage.diff .c-v.b{mix-blend-mode:difference}
.c-stage.mix .c-v.b .c-tag,.c-stage.diff .c-v.b .c-tag{top:32px}
.c-tl{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:#171615;border:1px solid #2b2a29}
.c-tl u{text-decoration:none;font-size:10.5px;font-variant-numeric:tabular-nums;min-width:58px}
.c-rows{position:relative;flex:1;display:flex;flex-direction:column;gap:4px}
.c-clip{height:20px;border-radius:5px;display:flex;align-items:center;padding:0 8px;font-size:9.5px;border:1px solid #8f8a80;background:#33312d}
.c-clip.b{border-color:#3f7fb3;background:#1f2f3d}
.c-head{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:#ff5a5a;border-radius:1px}

/* ---- 작업실 ---- */
.r-top>b{font-size:13px}
.r-chip{font-size:9.5px;padding:3px 8px;border-radius:99px;border:1px solid #343332;color:#a5a4a3;white-space:nowrap}
#r-ai{color:#9fe6c4}
.r-tab{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 10px 0 5px;border-radius:8px;border:1px solid #343332;font-size:10.5px;white-space:nowrap;color:#b9b8b7;transition:background .25s,color .25s}
.r-tab i{font-style:normal;font-size:9px;font-weight:700;width:15px;height:15px;border-radius:50%;border:1px solid #5b5a58;display:grid;place-items:center}
.r-tab em{font-style:normal;color:#8b8a89;font-size:9.5px}
.r-tab.s{border-color:transparent;padding:0 5px;color:#7c7b7a;font-size:10px}
.r-tab.on{background:#d8d2c6;color:#1a1a1a;font-weight:700;border-color:#d8d2c6}.r-tab.on i{border-color:#1a1a1a}.r-tab.on em{color:#3a3938}
.r-body{position:relative;flex:1;min-height:0}
.r-view{position:absolute;inset:0;opacity:0;pointer-events:none;transition:opacity .35s;border-radius:10px;background:#171615;border:1px solid #2b2a29;padding:12px;display:flex;gap:12px}
.r-view.on{opacity:1}
.r-grid{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;align-content:start}
.r-card{position:relative;border-radius:8px;overflow:hidden;background:#1c1b1a;border:1px solid #2e2d2c;padding-bottom:5px;display:flex;flex-direction:column;gap:1px}
.r-card img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;margin-bottom:3px}
.r-card span{font-size:10px;font-weight:600;padding:0 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.r-card small{padding:0 7px}
.r-card.new{border-color:#d8d2c6}
.r-new{position:absolute;left:6px;top:6px;font-style:normal;font-size:8.5px;font-weight:700;padding:2px 6px;border-radius:4px;background:#d8d2c6;color:#1a1a1a}
.r-det{position:absolute;right:12px;top:12px;bottom:12px;width:330px;border-radius:10px;background:#131211;border:1px solid #4a4948;padding:10px;display:flex;flex-direction:column;gap:8px;opacity:0;transform:translateX(16px);transition:opacity .3s,transform .3s;box-shadow:-14px 0 30px rgba(0,0,0,.45)}
.r-det.on{opacity:1;transform:none}
.r-deth{display:flex;align-items:center;gap:4px}.r-deth b{font-size:11.5px}
.r-det img{width:100%;border-radius:6px}
.r-anp{height:5px;border-radius:99px;background:#262524;overflow:hidden}
.r-anp i{display:block;height:100%;width:0;background:#d8d2c6}
.r-anp.run i{width:100%;transition:width 1.7s linear}
.r-adl{width:250px;display:flex;flex-direction:column;gap:5px;flex:none}
.r-adl img{width:100%;border-radius:7px}.r-adl b{font-size:11.5px}
.r-lanes{flex:1;display:flex;flex-direction:column;gap:7px;min-width:0}
.r-lane{display:grid;grid-template-columns:34px 1fr;align-items:center;gap:6px}
.r-lane>div{position:relative;display:flex;gap:2px;min-height:20px;flex-wrap:wrap;clip-path:inset(0 100% 0 0);transition:clip-path 1.1s cubic-bezier(.4,0,.2,1)}
.r-lanes.in .r-lane>div{clip-path:inset(0 0 0 0)}
.r-lanes.in .r-lane:nth-child(2)>div{transition-delay:.25s}.r-lanes.in .r-lane:nth-child(3)>div{transition-delay:.5s}.r-lanes.in .r-lane:nth-child(4)>div{transition-delay:.75s}
.r-lane i{font-style:normal;font-size:9px;height:18px;border-radius:4px;display:flex;align-items:center;padding:0 6px;white-space:nowrap;overflow:hidden;box-sizing:border-box}
.r-lane i.k{color:#101010;font-weight:700;margin-bottom:2px}.r-lane i.k.a{background:#63b59c}.r-lane i.k.b{background:#b592d6}
.r-lane i.s{flex:1;background:#2b2a29;color:#c9c8c7;justify-content:center}.r-lane i.s:first-child{background:#d8d2c6;color:#1a1a1a;font-weight:700}
.r-lane i.c{background:#3a3524;color:#e9d9a8;border:1px solid #6b6034}
.r-lane svg{width:100%;height:24px;display:block}
.r-view[data-v="ad"]{flex-wrap:wrap;align-content:flex-start}
.r-sum{flex-basis:100%;display:grid;grid-template-columns:auto 1fr;gap:5px 12px;padding:10px 12px;border-radius:8px;background:#131211;border:1px solid #2b2a29;font-size:10.5px}
.r-sum b{color:#d8d2c6}.r-sum span{color:#c9c8c7}
.r-view[data-v="plan"]{background:#0f0e0d}
.t-page{flex:1;background:#fbfaf7;border-radius:6px;color:#141414;padding:14px 18px;display:flex;flex-direction:column;gap:9px}
.t-h{display:flex;align-items:center;gap:6px;font-size:17px;font-weight:800;letter-spacing:-.01em}
.t-h .m-b{font-weight:400;background:#fff;border-color:#c9c6bf;color:#222}
.t-act{font-size:10.5px;font-weight:700;border-bottom:1.5px solid #141414;padding-bottom:4px;margin-top:8px}
.t-row{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px}
.t-cut{position:relative;display:flex;flex-direction:column;gap:3px;opacity:0;transform:translateY(10px);transition:opacity .35s,transform .4s cubic-bezier(.3,1.2,.5,1);border-radius:4px}
.t-cut.in{opacity:1;transform:none}
.t-no{font-size:9px;font-weight:700}
.t-img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border:1.5px solid #141414;filter:grayscale(1) contrast(1.15) brightness(1.25)}
.t-copy{font-size:11px;font-weight:600;text-align:center;margin-top:3px}.t-snd{font-size:8.5px;color:#6b6a69;text-align:center}
.t-ref{position:absolute;right:0;top:-12px;width:44%;border:1.5px solid #141414;border-radius:3px;overflow:hidden;z-index:2;opacity:0;transform:translateY(-12px) scale(.8);transition:opacity .3s,transform .4s cubic-bezier(.3,1.4,.5,1);box-shadow:0 4px 10px rgba(0,0,0,.25)}
.t-ref.in{opacity:1;transform:none}
.t-ref img{display:block;width:100%}.t-ref i{position:absolute;left:2px;top:2px;font-style:normal;font-size:7px;font-weight:800;background:#141414;color:#fff;padding:0 3px;border-radius:2px}
.t-chat{position:absolute;right:22px;bottom:22px;width:300px;border-radius:12px;background:#1c1b1a;border:1px solid #4a4948;box-shadow:0 16px 40px rgba(0,0,0,.55);padding:10px;display:flex;flex-direction:column;gap:7px;opacity:0;transform:translateY(14px);transition:opacity .3s,transform .3s;z-index:6}
.t-chat.on{opacity:1;transform:none}
.t-chath{font-size:9.5px;color:#9c9b9a}
.t-me{align-self:flex-end;max-width:92%;background:#d8d2c6;color:#1a1a1a;border-radius:10px 10px 2px 10px;padding:6px 9px;font-size:10.5px;min-height:15px}
.t-ai{align-self:flex-start;max-width:92%;background:#2b2a29;border-radius:10px 10px 10px 2px;padding:6px 9px;font-size:10.5px;opacity:0;transform:translateY(6px);transition:opacity .3s,transform .3s}
.t-ai.on{opacity:1;transform:none}

/* ---- 직접 눌러 보기 (아래 글쇠 줄) ---- */
.g2-try{display:flex;align-items:center;gap:4px;white-space:nowrap}
.g2-try>b{font-size:11.5px;color:#a5a4a3;font-weight:600;margin-right:4px;white-space:nowrap}
.g2-try{display:none}.g2-try.show{display:flex}
.g2-q{cursor:pointer}.g2-q.now{border-color:#d8d2c6;background:#201f1d}
.g2-try.all{border-color:#3d6e5a}
.g2-q{display:inline-flex;align-items:center;gap:3px;padding:3px 6px 3px 4px;border-radius:7px;border:1px solid transparent;transition:background .3s,border-color .3s}
#guide .g2-q kbd{font-size:11px;font-weight:700;min-width:14px;text-align:center;padding:2px 6px;border-radius:5px;background:#f2efe9;color:#161514;border-bottom:3px solid #a9a49a;cursor:pointer;white-space:nowrap;transition:transform .08s,border-bottom-width .08s,background .15s}
#guide .g2-q kbd:hover{background:#fff}
#guide .g2-q kbd.down,#guide .g2-q kbd:active{transform:translateY(2px);border-bottom-width:1px}
.g2-q i{font-style:normal;font-weight:800;font-size:11px;color:#6ee7b7;width:0;overflow:hidden;opacity:0;transition:width .25s,opacity .25s}
.g2-q.ok{background:#18211d;border-color:#3d6e5a}.g2-q.ok i{width:11px;opacity:1}
.g2-q.ok kbd{background:#cfd8d2;border-bottom-color:#8fa399}
.g2-q.pop{animation:g2Bump .35s cubic-bezier(.3,1.6,.5,1)}
@keyframes g2Bump{0%{transform:scale(1.22)}100%{transform:none}}
.g2-try em{font-style:normal;font-size:11.5px;color:#d8d2c6;font-weight:700;font-variant-numeric:tabular-nums;margin-left:4px;white-space:nowrap}
/* 무대 안 — 직접 만질 수 있는 것들은 손 모양으로, 누르면 바로 눌린 티가 난다 */
#guide.try #g-app #g-player .m-track{cursor:pointer;touch-action:none}
#guide.try #g-app #g-player .m-track:hover .m-hd,.m-track.drag .m-hd{transform:scale(1.25)}
.m-hd{transition:transform .12s ease}
.m-track:before{content:"";position:absolute;left:-6px;right:-6px;top:-4px;bottom:-4px}
#guide.try #g-app #g-play,#guide.try #g-app #g-pd,#guide.try #g-app #g-pf,#guide.try #g-app #g-in,#guide.try #g-app #g-out,#guide.try #g-app #g-kfull,#guide.try #g-app #g-kinfo,#guide.try #g-app #g-copy,#guide.try #g-app .m-cut{cursor:pointer}
#guide.try #g-app #g-play:hover,#guide.try #g-app #g-pd:hover,#guide.try #g-app #g-pf:hover,#guide.try #g-app #g-in:hover,#guide.try #g-app #g-out:hover,#guide.try #g-app #g-kfull:hover,#guide.try #g-app #g-kinfo:hover,#guide.try #g-app #g-copy:hover{border-color:#8f8b82}
#guide.try #g-app #g-play:active,#guide.try #g-app #g-pd:active,#guide.try #g-app #g-pf:active,#guide.try #g-app #g-in:active,#guide.try #g-app #g-out:active,#guide.try #g-app #g-kfull:active,#guide.try #g-app #g-kinfo:active,#guide.try #g-app #g-copy:active{background:#d8d2c6;color:#1a1a1a}
#guide.try #g-app .m-cut:hover{border-color:#8f8b82}
.m-toast.mine{font-weight:600}.m-toast b{font-weight:800}
`;
{ const st = document.createElement("style"); st.id = "g2-css"; st.textContent = css; document.head.appendChild(st); }

/* ================= 밖으로 ================= */
window.openGuide = openGuide; window.closeGuide = closeGuide;
window.GUIDE2 = { open: openGuide, close: closeGuide, key, step, go, dry, film, tstr, FPS, CUT, TOTAL,
  get at() { return [ci, si]; }, get auto() { return auto; }, set auto(v) { setAuto(v); }, get player() { return P; }, get try() { return prOn() ? PR : null; }, get held() { return !!(tk && tk.resume); }, get want() { return PR.want && !PR.want.over ? PR.want.need.slice() : null; }, get done() { return [...PR.done]; }, act: prAct, get set() { return nowSet; },
  get chapters() { return CH.map((c) => ({ tab: c.tab, steps: c.steps.map((s) => s.say) })); }, get errs() { return errs; }, get miss() { return miss; } };
{ const b = document.getElementById("guideBtn"); if (b) b.onclick = () => openGuide(); }
/* 처음 켰을 때(그리고 새 버전을 받은 뒤 한 번) 저절로 뜬다 — 다른 창이 떠 있거나 일하는 중이면 끝나기를 기다린다 */
(() => {
  let v = null; try { v = localStorage.getItem(KEY); } catch (e) {}
  if (v === "off" || v === APP_VERSION || (typeof BG !== "undefined" && BG)) return;
  let n = 0; const on = (id) => { const e = document.getElementById(id); return !!(e && e.classList.contains("on")); };
  const tryOpen = () => { if (root.classList.contains("on")) return;
    let busy = on("dlg") || on("howto") || on("res") || on("reflib") || on("forceUpd"); try { busy = busy || S.running || !!(S.queue && S.queue.length); } catch (e) {}
    if (!busy) return openGuide(); if (++n > 200) return; setTimeout(tryOpen, 600); };
  setTimeout(tryOpen, 1200);
})();
})();
