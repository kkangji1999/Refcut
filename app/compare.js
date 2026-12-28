/* =========================================================================
   비교 재생 — 내 영상 A · B 버전을 나란히 놓고 함께 재생한다 (최대 4개)
   -------------------------------------------------------------------------
   레퍼런스를 모으는 칸이 아니라 '내가 만든 영상을 검수하는' 칸이다.
   그래서 컷을 뽑지도, 기록에 남기지도 않는다 — 넣으면 곧바로 재생된다.

     넣는 법     · 파일을 끌어다 놓는다 (어디에 놓든 늘 새 칸으로 들어간다)
                 · Ctrl+V — 복사한 파일 · 영상 주소 · 웹페이지 주소
     맞추는 법   · 아래 타임라인에서 영상 막대를 좌우로 끌면 시작 시점이 밀린다
                   (다른 막대의 앞뒤 · 재생 머리에 달라붙는다, Alt 를 누르면 안 붙는다)
     보는 법     · 한 칸에서 휠로 확대하면 모든 칸이 같은 자리를 함께 확대한다
                 · 1~4 로 한 칸만 크게 — 같은 자리에서 A/B 를 번갈아 볼 때 쓴다
                 · 위쪽 단추나 V 로 나란히 → 겹쳐 보기 → 차이(같은 곳은 까맣게)
                 · 겹쳐 볼 때는 오른쪽 위 [겹친 순서] 에서 맨 위에 올릴 영상 · 눈(보이기/숨기기) ·
                   위 영상을 50% 로 비쳐 볼지 100% 로 덮어 볼지를 고른다
                 · Tab 으로 칸마다 영상 정보 (해상도 · 길이 · 코덱 · 소리)
     내보내는 법 · ⬇ 내보내기(E) — 이름과 폴더를 정하고, 전체나 잡아둔 구간을
                   지금 보는 모습(나란히 · 겹쳐 보기 · 차이) 그대로 영상 한 편으로 뽑는다
     듣는 법     · 소리는 칸마다 따로 켜고 끈다 — 둘 다 켜 놓고 함께 들을 수도 있다

   ★ 재생을 어떻게 맞추는가.
     영상마다 따로 재생시키면 몇 초 만에 한두 장씩 어긋난다. 그래서 소리가
     나는 영상 하나(여럿이면 앞의 것)를 '기준' 으로 삼아 그 시각을 타임라인의 시각으로 쓰고,
     나머지는 매 화면마다 그 시각과 견주어 조금 빠르게·느리게 따라붙게 한다.
     많이 벌어졌을 때만(0.12초) 그 자리로 건너뛴다.
     멈춰 있을 때는 모든 영상을 '그 장의 한가운데' 로 정확히 옮긴다.

   index.html 의 $ · toast · appAlert · fileURL · IS_EL · VIDEO_EXT · NOT_VIDEO ·
   escHtml · isVideoURL · openSniff 를 그대로 쓴다.
   ========================================================================= */
(function(){
"use strict";
const CG=window.CG||{};
const MAX=4;
const 색=["#d8d2c6","#5eb8ff","#f871a0","#4ade80"];
const 글자=["A","B","C","D"];
const 속도들=[0.25,0.5,1,1.5,2,4];
const 머리칸=320, 눈금높이=26, 줄높이=38;

/* ------------------------------ 모양 ------------------------------ */
const css=`
#cmp{display:none; position:fixed; inset:0; z-index:445; background:#0f0e0d;
  flex-direction:column; overflow:hidden; user-select:none}
#cmp.on{display:flex}
.cmpTop{display:flex; align-items:baseline; gap:12px; padding:13px 20px 11px;
  border-bottom:1px solid var(--border); flex-shrink:0}
.cmpTitle{font-size:17px; font-weight:700; white-space:nowrap; flex-shrink:0}
.cmpTitle::first-letter{color:#5eb8ff}
.cmpSub{font-size:12px; color:var(--muted); flex:1; min-width:0; white-space:nowrap;
  overflow:hidden; text-overflow:ellipsis}
.cmpTopBtns{margin-left:auto; display:flex; gap:6px; flex-shrink:0}
.cmpStage{flex:1; min-height:0; display:grid; gap:3px; padding:3px; background:#000; position:relative}
.cmpPane{position:relative; overflow:hidden; background:#090807; min-width:0; min-height:0;
  outline:1px solid #222120; cursor:default}
.cmpPane.sel{outline:2px solid var(--c); outline-offset:-2px}
.cmpPane.zoomed{cursor:grab}
.cmpPane.zoomed:active{cursor:grabbing}
#cmp.hand .cmpPane{cursor:grab}
#cmp.hand .cmpPane:active{cursor:grabbing}
.cmpPane video{position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
  transform-origin:50% 50%; pointer-events:none; background:#000}
.cmpPane.out video{opacity:.18}
.cmpStage.solo .cmpPane:not(.solo){display:none}
.cmpTag{position:absolute; left:8px; top:8px; display:flex; align-items:center; gap:7px;
  max-width:60%; background:rgba(1,0,0,.62); border-radius:7px; padding:4px 9px 4px 4px;
  font-size:11.5px; color:#e4e3e2; pointer-events:none; z-index:2}
.cmpChip{flex-shrink:0; width:20px; height:20px; border-radius:5px; background:var(--c);
  color:#111; font-weight:800; font-size:12px; display:flex; align-items:center; justify-content:center}
.cmpTag .nm{white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.cmpInfo{position:absolute; right:42px; top:8px; text-align:right; pointer-events:none; z-index:2;
  background:rgba(1,0,0,.62); border-radius:7px; padding:4px 9px; font-size:11px; color:#b6b5b4;
  font-variant-numeric:tabular-nums; line-height:1.5}
.cmpInfo b{color:#fff; font-size:12.5px; font-weight:600}
/* ★ 12/28 영상 빼기 — 칸 오른쪽 위에 늘 보이는 ✕. 예전에는 마우스를 올려야 왼쪽 아래에 [✕ 빼기] 가 나타나서
   지우려면 어디를 눌러야 할지 몰랐다. 겹쳐 볼 때는 [겹친 순서] 판의 줄마다 ✕ 가 있다. */
.cmpX{position:absolute; right:8px; top:8px; z-index:3; width:28px; height:28px; padding:0;
  display:flex; align-items:center; justify-content:center; background:rgba(1,0,0,.72);
  border:1px solid #4a4948; color:#e4e3e2; border-radius:7px; font-size:13px; line-height:1;
  font-family:inherit; cursor:pointer}
.cmpX:hover{background:#7a2c2c; border-color:#c25b5b; color:#fff}
.cmpStage.ov:not(.solo) .cmpX{display:none}
.cmpPane.zoomed{background:#000}
.cmpPaneBtns{position:absolute; left:8px; bottom:8px; display:flex; gap:5px; z-index:3; opacity:0;
  transition:opacity .12s}
.cmpPaneBtns{opacity:1}
.cmpPaneBtns button{background:rgba(1,0,0,.66); border:1px solid #424140; color:#d0cfce;
  border-radius:6px; padding:4px 8px; font-size:11px; font-family:inherit; cursor:pointer}
.cmpPaneBtns button:hover{color:#fff; border-color:#656463}
.cmpPane:not(:hover) .cmpPaneBtns button:not(.au){display:none}
/* ★ 소리 단추는 늘 보인다 — 마우스를 올려야만 나타나서 어디서 켜고 끄는지 찾기 어려웠다.
   켜진 것은 그 칸의 색으로 빛나게, 꺼진 것은 붉게 — 멀리서도 한눈에 갈린다.
   (바탕을 칸 색으로 칠하면 회색인 🔊 그림이 묻혀서, 바탕은 어둡게 둔다) */
.cmpPaneBtns button.au{font-size:12.5px; font-weight:700; padding:5px 11px; background:rgba(1,0,0,.78)}
.cmpPaneBtns button.au.on{color:var(--c); border-color:var(--c); box-shadow:0 0 0 1px var(--c), 0 0 12px color-mix(in srgb, var(--c) 45%, transparent)}
.cmpPaneBtns button.au:not(.on){color:#ff9a9a; border-color:#7a3b3b}
/* ---- 겹쳐 보기 · 차이 — 모든 칸을 한자리에 포갠다 ----
   ★ 쌓는 순서는 칸이 아니라 영상(video)의 z-index 로 정한다. 칸(div)은 층을 만들지 않으므로
     영상만 순서대로 포개지고, 칸 안의 글자·단추는 모두 그 위에 뜬다.
     (칸의 DOM 순서를 바꾸면 영상이 옮겨 붙으며 재생이 멎는다)
   이름표 · 시각 · 소리 단추는 칸마다 겹쳐 그리면 서로를 가린다 — [겹친 순서] 판에 모아 둔다. */
.cmpStage.ov:not(.solo) .cmpPane{grid-area:1/1; outline:none; background:transparent}
.cmpStage.ov:not(.solo) .cmpPane video{background:transparent}
.cmpStage.ov:not(.solo) .cmpPane.out video{opacity:0 !important}
.cmpStage.ov:not(.solo) .cmpOutNote{display:none !important}
.cmpStage.ov:not(.solo) .cmpTag,
.cmpStage.ov:not(.solo) .cmpInfo,
.cmpStage.ov:not(.solo) .cmpPaneBtns{display:none}
.cmpStage.ov:not(.solo) .cmpMsg{inset:auto 0 calc(var(--i)*40px) auto; padding:8px 14px;
  flex-direction:row; border-radius:8px 0 0 8px; z-index:20}
/* ---- [겹친 순서] 판 — 위에 있는 영상이 위에 적힌다 ---- */
.cmpLayers{position:absolute; right:10px; top:10px; z-index:5; width:312px; display:none;
  background:rgba(15,14,13,.92); border:1px solid #363534; border-radius:10px; padding:8px;
  font-size:11.5px; color:#d0cfce; box-shadow:0 8px 26px rgba(1,0,0,.5)}
.cmpStage.ov:not(.solo) ~ .cmpLayers{display:block}
.cmpLyHead{display:flex; align-items:center; gap:6px}
.cmpLyHead .ttl{flex:1; font-weight:700; color:var(--muted); cursor:pointer; white-space:nowrap}
.cmpLyHead .ttl:hover{color:var(--fg)}
.cmpLyHead .cmpSeg .mini{padding:2px 8px; font-size:11px}
.cmpLyRows{display:flex; flex-direction:column; gap:3px; margin-top:7px}
.cmpLayers.min .cmpLyRows,.cmpLayers.min .cmpLyTip{display:none}
.cmpLyRow{display:flex; align-items:center; gap:5px; padding:4px 5px; border-radius:7px;
  cursor:pointer; border:1px solid transparent}
.cmpLyRow:hover{background:#1f1e1d}
.cmpLyRow.top{border-color:var(--c); background:color-mix(in srgb, var(--c) 13%, transparent)}
.cmpLyRow.hid .cmpChip,.cmpLyRow.hid .nm,.cmpLyRow.hid .t{opacity:.35}
.cmpLyRow .nm{flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.cmpLyRow .t{font-variant-numeric:tabular-nums; color:var(--muted); font-size:10.5px}
.cmpLyRow button{background:none; border:1px solid transparent; color:#d0cfce; border-radius:5px;
  padding:1px 4px; font-size:12px; cursor:pointer; font-family:inherit; line-height:1.25}
.cmpLyRow button:hover:not(:disabled){border-color:#424140; color:#fff}
.cmpLyRow button.off{color:#ff9a9a}
.cmpLyRow button.x:hover{border-color:#c25b5b; color:#ff9a9a}
.cmpLyRow button.eye.off{opacity:.45; text-decoration:line-through}
.cmpLyRow button:disabled{opacity:.2; cursor:default}
.cmpLyTip{margin-top:6px; font-size:10.5px; color:#747372; line-height:1.55}
.cmpStage.ov:not(.solo) .cmpMsgBar{width:120px}
.cmpStageWrap{position:relative; flex:1; min-height:0; display:flex}
/* 보는 방식 — 단추 셋을 한 줄로 붙여 지금 것이 무엇인지 늘 보이게 한다 */
.cmpSeg{display:inline-flex}
.cmpSeg .mini{border-radius:0; margin-left:-1px}
.cmpSeg .mini:first-child{border-radius:7px 0 0 7px; margin-left:0}
.cmpSeg .mini:last-child{border-radius:0 7px 7px 0}
.cmpSeg .mini.on{background:var(--accent); border-color:var(--accent); color:#111; font-weight:700}
.cmpTopBtns>.mini.on{border-color:var(--accent); color:var(--accent)}
.cmpTopBtns>.mini.go{border-color:#3d7a5c; color:#8fe3b5}
/* 영상 정보 (Tab) — 칸마다 오른쪽 위, 시각 표시 아래에 */
.cmpDetail{position:absolute; right:8px; top:60px; z-index:2; pointer-events:none;
  display:grid; grid-template-columns:auto auto; gap:3px 12px; max-width:min(330px,90%);
  background:rgba(11,10,9,.92); border:1px solid color-mix(in srgb, var(--c) 55%, #302f2e);
  border-radius:8px; padding:9px 12px; font-size:11.5px; line-height:1.45}
.cmpDetail span{color:#949392; white-space:nowrap}
.cmpDetail b{color:#ebeae9; font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.cmpStage.ov:not(.solo) .cmpDetail{top:auto; bottom:12px; left:calc(8px + var(--i)*250px); right:auto;
  max-width:240px; z-index:20}
/* 내보내는 동안 — 화면 위쪽 가운데에 얼마나 됐는지 */
.cmpExBar{position:absolute; left:50%; top:12px; transform:translateX(-50%); z-index:6; display:none;
  align-items:center; gap:12px; background:rgba(15,14,13,.94); border:1px solid #3d7a5c;
  border-radius:10px; padding:9px 14px; font-size:12.5px; color:#e4e3e2; white-space:nowrap;
  box-shadow:0 10px 30px rgba(1,0,0,.6)}
.cmpExBar.on{display:flex}
.cmpExBar .cmpMsgBar{width:180px}
.cmpExBar .cmpMsgBar i{background:#6ee7b7}
.cmpExForm{display:grid; grid-template-columns:auto 1fr; gap:10px 12px; align-items:center;
  text-align:left; font-size:12.5px; margin-top:4px}
.cmpExForm>span{color:var(--muted); white-space:nowrap}
.cmpExForm .row.nw{flex-wrap:nowrap}
.cmpExForm input[type=text]{flex:1; min-width:0; box-sizing:border-box; background:#0f0e0d; color:var(--fg);
  border:1px solid var(--border); border-radius:7px; padding:7px 9px; font-size:12.5px; font-family:inherit}
.cmpExForm .row{display:flex; gap:8px; align-items:center; min-width:0; flex-wrap:wrap}
.cmpExForm .dir{flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  color:#d0cfce; direction:rtl; text-align:left}
.cmpExForm label{display:inline-flex; gap:5px; align-items:center; cursor:pointer; white-space:nowrap}
.cmpExForm label.dim{opacity:.45; cursor:default}
.cmpExForm small{grid-column:2; color:#747372; font-size:11px; margin-top:-6px}

.cmpViewNote{position:absolute; left:50%; bottom:10px; transform:translateX(-50%); z-index:4;
  background:rgba(1,0,0,.7); border-radius:99px; padding:4px 14px; font-size:11.5px; color:#d0cfce;
  pointer-events:none; display:none; white-space:nowrap}
.cmpStage.ov:not(.solo) ~ .cmpViewNote{display:block}
.cmpMsg{position:absolute; inset:0; display:none; flex-direction:column; align-items:center;
  justify-content:center; gap:10px; text-align:center; padding:20px; z-index:1;
  font-size:13px; color:#d0cfce; background:rgba(9,8,7,.86); line-height:1.6; white-space:pre-line}
.cmpPane.busy .cmpMsg,.cmpPane.err .cmpMsg{display:flex}
.cmpPane.err .cmpMsg{color:#f2a8a8}
.cmpMsgBar{width:min(260px,60%); height:5px; border-radius:99px; background:#2c2b2a; overflow:hidden}
.cmpMsgBar i{display:block; height:100%; width:0; background:var(--c)}
.cmpPane.err .cmpMsgBar{display:none}
.cmpOutNote{position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); display:none;
  font-size:12px; color:#858483; pointer-events:none; z-index:1}
.cmpPane.out .cmpOutNote{display:block}
.cmpEmpty{grid-column:1/-1; grid-row:1/-1; display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:14px; border:2px dashed #363534; border-radius:14px; margin:26px;
  color:var(--muted); font-size:13.5px; line-height:1.9; text-align:center; background:#0f0e0d}
.cmpEmpty b{color:var(--fg)}
.cmpEmpty .big{font-size:19px; font-weight:700; color:var(--fg)}
.cmpEmpty kbd,.cmpKeys kbd{background:#2c2b2a; border:1px solid #424140; border-radius:5px;
  padding:1px 6px; font-family:inherit; font-size:11.5px; color:#e4e3e2}
#cmp.hot .cmpStage::after{content:"여기에 놓으세요 — 새 칸으로 들어갑니다";
  position:absolute; inset:8px; border:2px dashed #5eb8ff; border-radius:12px; z-index:9;
  display:flex; align-items:flex-end; justify-content:center; padding-bottom:18px;
  font-size:13px; color:#5eb8ff; background:rgba(94,184,255,.07); pointer-events:none}

.cmpBar{display:flex; align-items:center; gap:7px; padding:8px 14px; flex-shrink:0;
  background:var(--panel); border-top:1px solid var(--border); border-bottom:1px solid var(--border)}
.cmpBar .cb{background:var(--panel2); border:1px solid var(--border); color:var(--fg);
  border-radius:7px; height:30px; min-width:32px; padding:0 9px; font-size:12.5px;
  font-family:inherit; cursor:pointer; white-space:nowrap}
.cmpBar .cb:hover{border-color:#656463}
.cmpBar .cb.on{border-color:var(--accent); color:var(--accent)}
.cmpBar .cb.off{border-color:#7a3b3b; color:#ff9a9a}
.cmpBar .cb.play{min-width:46px; background:var(--accent); color:#111; border-color:var(--accent); font-weight:700}
.cmpBar select.cb{padding:0 5px}
.cmpBar .gap{width:1px; height:20px; background:var(--border); margin:0 5px}
#cmpTC{font-variant-numeric:tabular-nums; font-size:17px; font-weight:700; letter-spacing:.4px;
  margin:0 4px 0 8px; min-width:118px}
#cmpTotal{font-variant-numeric:tabular-nums; font-size:12px; color:var(--muted); min-width:96px}
#cmpRangeTxt{font-size:11.5px; color:#5eb8ff; font-variant-numeric:tabular-nums}
.cmpBar .sp{flex:1}
/* 작은 창(화면 4분할) — 단추 줄이 창 밖으로 나가지 않게 접어 내린다 (12/21) */
@media (max-width:1180px), (max-height:760px){
  .cmpSub{display:none}
  .cmpTop{flex-wrap:wrap; align-items:center; padding:7px 10px; gap:6px}
  .cmpTitle{font-size:15px}
  .cmpTopBtns{flex-wrap:wrap; margin-left:0; flex-shrink:1; min-width:0; gap:4px}
  .cmpTopBtns .mini{padding:4px 8px; font-size:11px}
  .cmpBar{flex-wrap:wrap; padding:5px 10px; gap:4px}
  .cmpBar .sp{display:none}
  .cmpStage{overflow:hidden}
  .cmpEmpty{margin:8px; gap:6px; font-size:11.5px; line-height:1.6; overflow:auto; justify-content:safe center}
  .cmpEmpty .big{font-size:15px}
}
#cmpVol{width:90px; accent-color:var(--accent)}

.cmpTL{display:flex; flex-shrink:0; background:#141312; position:relative}
.cmpTLHead{width:${머리칸}px; flex-shrink:0; border-right:1px solid var(--border)}
.cmpCorner{height:${눈금높이}px; display:flex; align-items:center; gap:4px; padding:0 8px;
  border-bottom:1px solid var(--border); font-size:11px; color:var(--muted)}
.cmpCorner .mini{padding:2px 8px; font-size:11px}
.cmpCorner span{flex:1}
.cmpTH{height:${줄높이}px; display:flex; align-items:center; gap:6px; padding:0 8px;
  border-bottom:1px solid #201f1e; font-size:11.5px; cursor:pointer}
.cmpTH.sel{background:#1d1c1b}
.cmpTH .nm{flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#d0cfce}
.cmpTH .off{font-variant-numeric:tabular-nums; color:var(--muted); min-width:52px; text-align:center;
  font-size:11px}
.cmpTH .off.moved{color:var(--c)}
.cmpTH button{background:none; border:1px solid transparent; color:var(--muted); border-radius:5px;
  padding:2px 5px; font-size:11px; font-family:inherit; cursor:pointer; line-height:1.2}
.cmpTH button:hover{border-color:#424140; color:var(--fg)}
.cmpTH button.on{color:var(--c)}
.cmpTH button.a{font-size:14px; padding:1px 5px}
.cmpTH button.a:not(.on){color:#ff9a9a}
.cmpTLScroll{flex:1; min-width:0; overflow-x:auto; overflow-y:hidden; position:relative}
.cmpTLInner{position:relative; min-width:100%}
#cmpRuler{position:sticky; left:0; display:block; height:${눈금높이}px; cursor:ew-resize;
  border-bottom:1px solid var(--border)}
.cmpTrack{height:${줄높이}px; position:relative; border-bottom:1px solid #201f1e; cursor:ew-resize}
.cmpTrack.sel{background:#191817}
.cmpClip{position:absolute; top:4px; bottom:4px; border-radius:6px; cursor:grab; overflow:hidden;
  background:color-mix(in srgb, var(--c) 26%, #181716); border:1px solid var(--c);
  display:flex; align-items:center; padding:0 9px; font-size:11px; color:#f2f1f0; white-space:nowrap}
.cmpClip:active{cursor:grabbing}
.cmpClip.wait{border-style:dashed; opacity:.55}
.cmpTrack.sel .cmpClip{box-shadow:0 0 0 1px var(--c)}
.cmpClip .nm{overflow:hidden; text-overflow:ellipsis}
#cmpRange{position:absolute; top:0; bottom:0; background:rgba(94,184,255,.09);
  border-left:1px solid #5eb8ff; border-right:1px solid #5eb8ff; pointer-events:none; display:none}
#cmpHeadLine{position:absolute; top:0; bottom:0; width:1px; background:#ff5a5a; pointer-events:none; z-index:3}
#cmpHeadLine::before{content:""; position:absolute; left:-6px; top:0; border:6.5px solid transparent;
  border-top:9px solid #ff5a5a}
.cmpKeys{display:grid; grid-template-columns:auto 1fr; gap:5px 16px; text-align:left;
  font-size:12.5px; align-items:center}
.cmpKeys span{white-space:nowrap}
.cmpKeys i{font-style:normal; color:var(--muted)}
`;
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);

/* ------------------------------ 뼈대 ------------------------------ */
const root=document.createElement("div"); root.id="cmp";
root.innerHTML=`
  <div class="cmpTop">
    <div class="cmpTitle">◫ 비교 재생</div>
    <div class="cmpSub">내 영상의 A · B 버전을 나란히 놓고 함께 재생합니다 — 기록에 남기지 않고 보기만 합니다</div>
    <span class="cmpTopBtns">
      <button class="mini" id="cmpAdd" title="영상 파일 고르기 (끌어다 놓거나 Ctrl+V 로도 됩니다)">＋ 영상 추가</button>
      <span class="cmpSeg" id="cmpView" title="보는 방식 — V 를 누를 때마다 차례로 바뀝니다">
        <button class="mini" data-v="side" title="칸을 나란히 놓고 봅니다">◫ 나란히</button>
        <button class="mini" data-v="mix" title="한자리에 포개어 고르게 섞어 봅니다 (둘이면 50%씩)">◩ 겹쳐 보기</button>
        <button class="mini" data-v="diff" title="같은 곳은 까맣게 지우고 달라진 곳만 봅니다">◪ 차이</button>
      </span>
      <button class="mini" id="cmpLayout" title="칸을 어떻게 늘어놓을지"></button>
      <button class="mini" id="cmpZoom" title="확대해 둔 화면을 원래 크기로 (Z)">화면 100%</button>
      <button class="mini" id="cmpInfoBtn" title="칸마다 영상 정보 보기 — 해상도 · 길이 · 코덱 · 소리 (Tab)">ℹ 정보</button>
      <button class="mini go" id="cmpExport" title="지금 보는 모습 그대로 영상 한 편으로 내보내기 (E) — 전체 또는 잡아둔 구간">⬇ 내보내기</button>
      <button class="mini" id="cmpHelp" title="단축키 보기">⌨ 단축키</button>
      <button class="mini" id="cmpFull" title="전체화면 (Enter)">⛶ 전체화면</button>
      <button class="mini" id="cmpClose" title="닫기 (Esc)">✕ 닫기 <span style="opacity:.6">Esc</span></button>
    </span>
  </div>
  <div class="cmpStageWrap">
    <div class="cmpStage" id="cmpStage"></div>
    <div class="cmpViewNote" id="cmpViewNote"></div>
    <div class="cmpLayers" id="cmpLayers"></div>
    <div class="cmpExBar" id="cmpExBar"><span id="cmpExTxt"></span>
      <div class="cmpMsgBar"><i id="cmpExFill"></i></div>
      <button class="mini" id="cmpExStop">그만두기</button></div>
  </div>
  <div class="cmpBar">
    <button class="cb" id="cmpHome" title="맨 앞으로 (Home)">⏮</button>
    <button class="cb" id="cmpPrev" title="한 장 뒤로 (D) · Shift 10장">◀</button>
    <button class="cb play" id="cmpPlay" title="재생 / 멈춤 (Space)">▶</button>
    <button class="cb" id="cmpNext" title="한 장 앞으로 (F) · Shift 10장">▶</button>
    <button class="cb" id="cmpEnd" title="맨 뒤로 (End)">⏭</button>
    <span id="cmpTC">00:00:00:00</span><span id="cmpTotal"></span>
    <span class="gap"></span>
    <select class="cb" id="cmpRate" title="재생 속도 (J 느리게 · L 빠르게)"></select>
    <button class="cb" id="cmpLoop" title="끝나면 처음부터 다시 (R)">🔁 반복</button>
    <span class="gap"></span>
    <button class="cb" id="cmpIn" title="여기부터 (I)">[ 시작</button>
    <button class="cb" id="cmpOut" title="여기까지 (O)">끝 ]</button>
    <button class="cb" id="cmpClr" title="구간 지우기 (X)">구간 해제</button>
    <span id="cmpRangeTxt"></span>
    <span class="sp"></span>
    <button class="cb" id="cmpMute" title="전체 소리 끄기 / 켜기 (M) — 칸마다 따로 켜고 끄려면 칸의 소리 단추를 누릅니다">🔊 소리 켜짐</button>
    <input type="range" id="cmpVol" min="0" max="1" step="0.01" value="1" title="소리 크기">
  </div>
  <div class="cmpTL">
    <div class="cmpTLHead" id="cmpTLHead"></div>
    <div class="cmpTLScroll" id="cmpTLScroll"><div class="cmpTLInner" id="cmpTLInner">
      <canvas id="cmpRuler"></canvas>
      <div id="cmpTracks"></div>
      <div id="cmpRange"></div>
      <div id="cmpHeadLine"></div>
    </div></div>
  </div>`;
document.body.appendChild(root);
const stage=$("cmpStage"), scr=$("cmpTLScroll"), inner=$("cmpTLInner"),
      ruler=$("cmpRuler"), tracks=$("cmpTracks"), headLine=$("cmpHeadLine");
속도들.forEach(r=>{ const o=document.createElement("option"); o.value=r; o.textContent=r+"×";
  $("cmpRate").appendChild(o); });
$("cmpRate").value="1";

/* ------------------------------ 상태 ------------------------------ */
const C={ items:[], T:0, playing:false, rate:1, loop:false, inP:null, outP:null,
  pxs:60, sel:null, solo:null, muted:false, vol:1,
  layout:"auto", view:"side", info:false, z:{s:1,x:0,y:0}, seq:0, restored:false,
  alpha:0.5, lyMin:false };
const 켜짐=()=>root.classList.contains("on");
const 준비된=()=>C.items.filter(it=>it.state==="ready");
/* 보는 방식 — 나란히 · 겹쳐 보기(고르게 섞는다) · 차이(같은 곳은 까맣게 사라진다) */
const 보기이름={side:"나란히", mix:"겹쳐 보기", diff:"차이"};
const 겹침=()=>C.view!=="side" && !C.solo;
/* 겹쳐 볼 때 쌓는 순서 — it.z 가 클수록 위. 숨긴 영상(it.hide)은 겹쳐 볼 때만 감춘다. */
const 층=()=>[...C.items].sort((a,b)=>a.z-b.z);                 // 아래 → 위
const 맨위=()=>{ const l=층().filter(x=>!x.hide); return l[l.length-1]||null; };
const 층정리=()=>층().forEach((it,i)=>{ it.z=i; });
const total=()=>준비된().reduce((m,it)=>Math.max(m,it.off+it.dur),0);
/* 타임라인의 한 장 — 고른 영상의 초당 장수를 따른다 */
const fpsM=()=>{ const it=(C.sel&&C.sel.state==="ready")?C.sel:준비된()[0]; return (it&&it.fps)||30; };
const snap=t=>{ const f=fpsM(); return Math.round(t*f)/f; };
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const 끝점=()=>C.outP!=null?Math.min(C.outP,total()):total();
const 시작점=()=>C.inP!=null?C.inP:0;

/* 시:분:초:장 */
function tc(t,f){
  f=f||fpsM(); const fr=Math.max(1,Math.round(f));
  const n=Math.max(0,Math.floor(t*f+1e-3)), ff=n%fr, s=Math.floor(n/fr);
  const p=v=>String(v).padStart(2,"0");
  return `${p(Math.floor(s/3600))}:${p(Math.floor(s/60)%60)}:${p(s%60)}:${p(ff)}`;
}
/* 밀어둔 만큼 — 1초 안쪽은 장으로, 넘으면 초로 */
function 밀림글(it){
  const n=Math.round(it.off*(it.fps||30));
  if(!n) return "0";
  return Math.abs(it.off)<1 ? `+${n}장` : `+${it.off.toFixed(2)}초`;
}

/* ------------------------------ 영상 한 칸 ------------------------------ */
function 새칸(name){
  const it={ id:++C.seq, name:name||"영상", path:null, url:null, blob:null, off:0, dur:0, fps:30,
    w:0, h:0, snd:false, z:0, hide:false, state:"busy", msg:"여는 중...", pct:null, dead:false, tried:false, pend:null, lastJump:0 };
  const pane=document.createElement("div"); pane.className="cmpPane busy";
  pane.innerHTML=`<video playsinline preload="auto"></video>
    <div class="cmpTag"><span class="cmpChip"></span><span class="nm"></span></div>
    <div class="cmpInfo"><b></b><br><span></span></div>
    <div class="cmpDetail" style="display:none"></div>
    <div class="cmpOutNote">— 이 시점에는 영상이 없습니다 —</div>
    <div class="cmpMsg"><div class="t"></div><div class="cmpMsgBar"><i></i></div></div>
    <div class="cmpPaneBtns">
      <button class="au" title="이 영상의 소리 켜기 / 끄기 (S) — 여러 칸을 함께 켤 수 있습니다">🔊 소리</button>
      <button class="so" title="이 칸만 크게 보기 (숫자 글쇠)">⛶ 크게</button>
    </div>
    <button class="cmpX rm" title="이 영상 빼기 (Delete)">✕</button>`;
  it.pane=pane; it.v=pane.querySelector("video");
  const v=it.v;
  v.addEventListener("loadedmetadata",()=>{
    if(it.dead) return;
    /* 소리는 나는데 그림이 없다 — 크롬이 풀지 못하는 형식이다 (HEVC · ProRes 등) */
    if(!v.videoWidth && it.path && IS_EL && !it.tried){ 사본만들기(it); return; }
    if(isFinite(v.duration) && v.duration>0) it.dur=v.duration;
    if(!it.w){ it.w=v.videoWidth; it.h=v.videoHeight; }
    it.played=v.currentSrc||v.src;
    it.state="ready"; it.msg="";
    if(it.reopen){ it.reopen=false; if(다시열고()) return; }
    그리기(); seek(C.T); 기억();
  });
  v.addEventListener("error",()=>{
    if(it.dead || it.state==="err") return;
    /* ★ 12/28 잘 나오던 영상이 보는 도중에 끊겼다 — 형식 탓이 아니다. 그래픽 쪽이 잠깐 죽었다 살아나면
       (크게 확대했을 때 그랬다) 틀어 둔 영상이 모두 '해독 오류' 로 떨어진다. 그대로 두면 멀쩡한 영상에
       "이 형식은 재생하지 못했습니다" 가 뜨고 까만 화면이 됐다. 같은 것을 그 자리에서 다시 연다. */
    const 지금=v.currentSrc||v.src;
    if(it.played && it.played===지금){
      const now=Date.now();
      if(now-(it.reAt||0)>20000) it.re=0;
      if((it.re=(it.re||0)+1)<=3){
        it.reAt=now; it.reopen=true;
        if(!보던곳) 보던곳={T:C.T, playing:C.playing};      // 다시 열리는 동안 타임라인이 0 으로 돌아가 멈춘다 — 보던 자리를 적어 둔다
        일하는중(it,"영상을 다시 여는 중...");
        setTimeout(()=>{ if(!it.dead && it.state==="busy") 틀기(it,지금); }, 300*it.re);
        return;
      }
      return 실패(it,"영상이 자꾸 끊깁니다\n이 칸을 빼고 다시 넣어 주세요");
    }
    if(it.path && IS_EL && !it.tried) return void 사본만들기(it);
    /* 주소를 그대로 틀어 보려다 막혔으면 받아서 본다 */
    if(it.url && !it.path && IS_EL && !it.triedDl){ it.triedDl=true; return void 받아오기(it,it.url); }
    실패(it,"이 형식은 여기서 재생하지 못했습니다");
  });
  v.addEventListener("seeked",()=>{
    if(it.pend==null) return;
    const t=it.pend; it.pend=null;
    if(Math.abs(v.currentTime-t)>0.001) v.currentTime=t;
  });
  pane.querySelector(".au").onclick=e=>{ e.stopPropagation(); 소리고르기(it); };
  pane.querySelector(".so").onclick=e=>{ e.stopPropagation(); 크게(it); };
  pane.querySelector(".rm").onclick=e=>{ e.stopPropagation(); 빼기(it); };
  칸크기.observe(pane);
  return it;
}
/* at 이 있으면 그 칸을 바꾼다 (밀어둔 시점은 물려받는다 — 새로 뽑은 B 버전을 갈아 끼울 때) */
function 놓기(it,at){
  if(at && C.items.includes(at)){
    it.off=at.off;
    const i=C.items.indexOf(at);
    if(C.sel===at) C.sel=it; if(C.solo===at) C.solo=it;
    it.snd=at.snd; it.z=at.z; it.hide=at.hide;
    치우기(at); C.items[i]=it;
  }else{
    /* 처음 넣은 영상만 소리가 켜진 채로 들어온다 — 나머지는 칸에서 켠다 */
    if(!C.items.length) it.snd=true;
    it.z=C.items.reduce((m,x)=>Math.max(m,x.z),-1)+1;     // 새로 넣은 것은 맨 위에 얹힌다
    C.items.push(it);
  }
  if(!C.sel) C.sel=it;
  그리기();
}
function 치우기(it){
  it.dead=true;
  try{ 칸크기.unobserve(it.pane); }catch(e){}
  try{ it.v.pause(); it.v.removeAttribute("src"); it.v.load(); }catch(e){}
  if(it.blob){ try{ URL.revokeObjectURL(it.blob); }catch(e){} }
  if(it.job){ try{ CG.ytCancel(it.job); }catch(e){} }
  if(it.pjob){ try{ CG.cancelPreview(it.pjob); }catch(e){} }
}
function 빼기(it){
  if(!C.items.includes(it)) return;
  pause();
  치우기(it);
  C.items=C.items.filter(x=>x!==it);
  if(C.sel===it) C.sel=C.items[0]||null;
  if(it.snd && C.items.length && !C.items.some(x=>x.snd)) C.items[0].snd=true;
  if(C.solo===it) C.solo=null;
  층정리();
  그리기(); seek(Math.min(C.T,total())); 기억();
}
function 일하는중(it,msg,pct){
  if(it.dead) return;
  it.state="busy"; it.msg=msg; it.pct=(typeof pct==="number")?pct:null; 칸칠하기(it);
}
function 실패(it,msg){
  if(it.dead) return;
  it.state="err"; it.msg=msg;
  if(it.reopen){ it.reopen=false; if(다시열고()) return; }
  그리기();
}
/* 끊겨서 다시 연 영상이 모두 돌아오면, 끊기기 전에 보던 시점 · 재생 상태로 되돌린다 */
let 보던곳=null;
function 다시열고(){
  if(!보던곳 || C.items.some(x=>x.reopen && !x.dead)) return false;
  const b=보던곳; 보던곳=null;
  그리기(); seek(b.T); if(b.playing) play(); 기억();
  return true;
}
function 틀기(it,src){
  if(it.dead) return;
  일하는중(it,"여는 중...");
  it.v.src=src; it.v.load();
}
const 꽉참=()=>{ toast(`한 번에 ${MAX}개까지 비교할 수 있습니다 — 하나를 빼고 넣어주세요`); return true; };

/* 컴퓨터에 있는 파일
   opt.at 은 그 칸을 갈아 끼울 때만 쓴다 (화면에서 넣는 길은 쓰지 않는다 — 넣으면 늘 새 칸이다) */
async function addPath(p,opt){
  opt=opt||{};
  if(!opt.at && C.items.length>=MAX) return 꽉참();
  const it=새칸(opt.name||String(p).split(/[\\/]/).pop());
  it.path=p; if(opt.off) it.off=opt.off;
  놓기(it,opt.at);
  if(typeof opt.z==="number") it.z=opt.z;
  if(opt.hide) it.hide=true;
  if(typeof opt.snd==="boolean"){ it.snd=opt.snd; 칸칠하기(it); 머리그리기(); }
  await 재서틀기(it,p);
  return it;
}
/* 길이·초당 장수를 재고 나서 튼다 (장 단위로 움직이려면 초당 장수를 알아야 한다) */
async function 재서틀기(it,p){
  let q=null; try{ q=await CG.probe(p); }catch(e){}
  if(it.dead) return;
  if(!q || !q.ok) return 실패(it,"영상으로 열지 못했습니다\n파일을 옮기거나 지우지 않았는지 확인해 주세요");
  if(q.hasVideo===false) return 실패(it,"화면이 없는 파일입니다 — 소리만 들어 있는 것 같습니다");
  it.dur=q.duration||0; it.fps=q.fps||30; it.w=q.width||0; it.h=q.height||0;
  틀기(it,fileURL(p));
}
/* 위치를 모르는 파일 (브라우저판 · 붙여넣은 영상 덩어리) */
function addBlob(f,opt){
  opt=opt||{};
  if(!opt.at && C.items.length>=MAX) return 꽉참();
  const it=새칸(f.name||"붙여넣은 영상");
  it.blob=URL.createObjectURL(f);
  놓기(it,opt.at); 틀기(it,it.blob);
  return it;
}
/* ★ 프리미어에서 뽑은 ProRes · HEVC 같은 형식은 크롬이 그대로 틀지 못한다.
   그때만 재생용 사본을 임시 칸에 만들어 그것을 튼다 (원본은 건드리지 않는다). */
async function 사본만들기(it){
  it.tried=true;
  일하는중(it,"이 형식은 그대로 재생되지 않아\n재생용 사본을 만드는 중입니다...");
  let r=null;
  try{
    const dir=await CG.cmpDir();
    let h=0; for(const c of it.path) h=(h*31+c.charCodeAt(0))>>>0;
    it.pjob="cp"+Date.now()+"_"+it.id;
    r=await CG.makePreview(it.path, `${dir}/사본_${h.toString(36)}.mp4`, it.pjob, m=>{
      if(typeof m.percent==="number")
        일하는중(it,`재생용 사본을 만드는 중입니다  ${m.percent.toFixed(0)}%`, m.percent);
    });
  }catch(e){}
  it.pjob=null;
  if(it.dead) return;
  if(!r || !r.ok) return 실패(it,"이 형식은 여기서 재생하지 못했습니다");
  틀기(it,fileURL(r.path));
}
/* 인터넷 주소.
   영상 파일 주소(…mp4)면 받지 않고 그대로 튼다. 웹페이지 주소면 임시 칸에 받아서 튼다
   (유튜브 · 비메오 · 인스타처럼 링크 받기가 되는 곳은 모두 된다). */
async function addUrl(url,opt){
  opt=opt||{};
  url=String(url||"").trim();
  if(/^blob:/i.test(url))
    return toast("이 주소는 그 웹페이지 안에서만 통합니다 — 페이지 주소를 복사해 붙여넣어 주세요");
  if(!opt.at && C.items.length>=MAX) return 꽉참();
  let host=""; try{ host=new URL(url).hostname.replace(/^www\./,""); }catch(e){}
  const 파일이름=decodeURIComponent((url.split(/[?#]/)[0].split("/").pop()||""));
  const 직접=/[.](mp4|m4v|webm|mov|ogv)$/i.test(파일이름);
  const it=새칸(직접?파일이름:(host||"웹 영상"));
  it.url=url;
  놓기(it,opt.at);
  if(직접 || !IS_EL){
    /* 초당 장수를 알아두면 장 단위로 넘길 수 있다 — 오래 걸리면 기다리지 않는다 */
    if(IS_EL){ try{ const q=await Promise.race([CG.probe(url), new Promise(r=>setTimeout(r,6000))]);
      if(q&&q.ok&&q.fps){ it.fps=q.fps; it.dur=q.duration||0; } }catch(e){} }
    if(!it.dead) 틀기(it,url);
    return it;
  }
  await 받아오기(it,url);
  return it;
}
async function 받아오기(it,url,referer){
  일하는중(it,"주소 확인 중...");
  const want=parseInt(($("linkRes")||{}).value||"1080",10)||0;
  let info=null;
  try{ info=await CG.ytInfo(url,false,referer||null,want); }catch(e){}
  if(it.dead) return;
  /* 일반 방식이 막힌 사이트는 링크 받기와 똑같이 재생 창을 띄워 주소를 잡는다 */
  if((!info||!info.ok) && !referer && !(info&&info.blocked)
     && typeof openSniff==="function" && CG.sniffOpen){
    일하는중(it,"재생 창에서 영상을 찾는 중...");
    let best=null; try{ best=await openSniff(url); }catch(e){}
    if(it.dead) return;
    if(!best) return 실패(it,(info&&info.error)||"이 주소에서 영상을 찾지 못했습니다");
    return best.kind==="YT" ? 받아오기(it,best.url) : 받아오기(it,best.url,url);
  }
  if(!info||!info.ok) return 실패(it,(info&&info.error)||"이 주소에서 영상을 찾지 못했습니다");
  if(info.title && info.title!=="영상"){ it.name=info.title; 그리기(); }
  일하는중(it,"받는 중...",0);
  let r=null;
  try{
    const dir=await CG.cmpDir();
    it.job="cw"+Date.now()+"_"+it.id;
    r=await CG.ytDownload(url, `${dir}/웹_${Date.now()}_${it.id}.mp4`, it.job,
      {height:want, plan:info.plan, referer:referer||null}, m=>{
        if(m.text) 일하는중(it,m.text,it.pct);
        else if(typeof m.percent==="number") 일하는중(it,`받는 중...  ${m.percent.toFixed(0)}%`,m.percent);
      });
  }catch(e){ r={ok:false,error:String(e&&e.message||e)}; }
  it.job=null;
  if(it.dead) return;
  if(!r||!r.ok) return 실패(it,(r&&r.error)||"영상을 받지 못했습니다");
  it.path=r.path;
  await 재서틀기(it,r.path);
}

/* ------------------------------ 넣기: 끌어다 놓기 · 붙여넣기 ------------------------------ */
const 영상아님=nm=>typeof NOT_VIDEO!=="undefined" && NOT_VIDEO.test(nm||"");
/* 파일 여러 개 — 늘 빈자리에 새 칸으로 채운다.
   ★ 예전에는 칸 위에 놓거나 칸이 꽉 찼을 때 그 칸을 갈아 끼웠다. 겹쳐 볼 때는 모든 칸이
     한자리에 있어서, 무엇을 넣든 이미 넣어 둔 영상이 덮여 사라졌다. 이제 넣으면 무조건 들어간다. */
function addFiles(list){
  let 넣음=0, 거름=0;
  for(const x of list){
    if(영상아님(x.name)){ 거름++; continue; }
    if(C.items.length>=MAX){ 꽉참(); break; }
    if(x.path && IS_EL) addPath(x.path);
    else if(x.file && x.file.size) addBlob(x.file);
    else continue;
    넣음++;
  }
  if(!넣음 && 거름) toast("영상 파일이 아닙니다");
  return 넣음;
}
function 파일들(fileList){
  const noted=(IS_EL && CG.lastDropped) ? CG.lastDropped() : [];
  return [...(fileList||[])].map((f,i)=>{
    let p=null;
    if(IS_EL && CG.pathOf){ try{ p=CG.pathOf(f); }catch(e){} }
    if(!p){ const m=noted.find(x=>x.name===f.name && x.size===f.size); p=(m&&m.path)||null; }
    return {name:f.name, path:p, file:f};
  });
}
/* 글자로 들어온 것 — 주소나 파일 위치가 여러 줄일 수 있다 */
function addText(t){
  const 줄=String(t||"").split(/[\r\n]+/).map(s=>s.trim().replace(/^"|"$/g,"")).filter(Boolean);
  let n=0;
  for(const s of 줄){
    if(/^(https?|blob):/i.test(s)){ addUrl(s); n++; }
    else if(IS_EL && /^([a-z]:[\\/]|\\\\)/i.test(s) && !영상아님(s)){ addPath(s); n++; }
  }
  return n;
}
/* 웹페이지에서 영상을 통째로 복사하면 주소가 글자가 아니라 꼬리표 속에 들어온다 */
function 꼬리표속주소(html){
  const m=String(html||"").match(/<(?:video|source)[^>]+src=["']([^"']+)["']/i)
       || String(html||"").match(/<a[^>]+href=["'](https?:[^"']+)["']/i);
  return m ? m[1].replace(/&amp;/g,"&") : "";
}
async function 붙여넣기(e){
  const cd=e.clipboardData;
  const fs_=cd?파일들(cd.files):[];
  const 글=cd?(cd.getData("text/plain")||""):"", 꼬리=cd?(cd.getData("text/html")||""):"";
  if(fs_.some(x=>x.path || (x.file.type||"").startsWith("video"))) return addFiles(fs_);
  if(addText(글)) return;
  const u=꼬리표속주소(꼬리);
  if(u && addText(u)) return;
  /* 탐색기에서 복사한 파일 — 화면 쪽이 위치를 못 받았으면 프로그램 쪽에 물어본다 */
  if(IS_EL && CG.clipFile){
    let p=""; try{ p=await CG.clipFile(); }catch(x){}
    if(p){ if(영상아님(p)) return toast("영상 파일이 아닙니다"); return addPath(p); }
  }
  toast("붙여넣을 영상이 없습니다 — 영상 파일이나 영상 주소를 복사해 주세요");
}
async function 고르기(){
  if(IS_EL && CG.pickVideos){
    const ps=await CG.pickVideos();
    addFiles((ps||[]).map(p=>({name:p.split(/[\\/]/).pop(), path:p})));
    return;
  }
  const inp=document.createElement("input"); inp.type="file"; inp.accept="video/*"; inp.multiple=true;
  inp.onchange=()=>addFiles(파일들(inp.files));
  inp.click();
}

/* ------------------------------ 그리기 ------------------------------ */
const 배치이름={auto:"자동", row:"가로로", col:"세로로", grid:"격자"};
function 격자(n,크게빼고){
  if(C.solo && !크게빼고) return [1,1];
  if(C.layout==="row") return [Math.max(1,n),1];
  if(C.layout==="col") return [1,Math.max(1,n)];
  if(C.layout==="grid") return n<=1?[1,1]:[2,Math.ceil(n/2)];
  return n<=3?[Math.max(1,n),1]:[2,2];
}
/* 칸이 늘거나 줄 때만 부른다 (영상을 옮겨 붙이면 재생이 멎으므로 그때는 멈춰 둔다) */
function 그리기(){
  const n=C.items.length;
  if(C.solo && !C.items.includes(C.solo)) C.solo=null;
  const [cols,rows]=격자(n);
  stage.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;
  stage.style.gridTemplateRows=`repeat(${rows},minmax(0,1fr))`;
  stage.classList.toggle("solo",!!C.solo);
  stage.classList.toggle("ov",C.view!=="side");
  if(겹침()){ stage.style.gridTemplateColumns="minmax(0,1fr)"; stage.style.gridTemplateRows="minmax(0,1fr)"; }
  const 지금=[...stage.children];
  const 바뀜=n ? (지금.length!==n || C.items.some((it,i)=>지금[i]!==it.pane))
               : !stage.querySelector(".cmpEmpty");
  if(바뀜){
    if(C.playing) pause();
    if(n) stage.replaceChildren(...C.items.map(it=>it.pane));
    else{
      const em=document.createElement("div"); em.className="cmpEmpty";
      em.innerHTML=`<div class="big">비교할 영상을 넣어주세요</div>
        <div>영상 파일을 <b>여기로 끌어다 놓거나</b>, 파일·영상 주소를 복사해 <kbd>Ctrl</kbd>+<kbd>V</kbd><br>
        유튜브 · 비메오 · 인스타 같은 <b>웹 영상 주소</b>도 그대로 붙여넣으면 받아서 놓습니다<br>
        한 번에 <b>${MAX}개</b>까지 나란히 놓거나 <b>겹쳐서</b> 함께 재생합니다</div>
        <button class="mini" style="padding:9px 18px; font-size:13px">📂 영상 파일 고르기</button>`;
      em.querySelector("button").onclick=고르기;
      stage.replaceChildren(em);
    }
  }
  C.items.forEach(칸칠하기);
  $("cmpLayout").textContent="배치 · "+배치이름[C.layout];
  $("cmpLayout").style.display=C.view==="side"?"":"none";
  $("cmpView").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===C.view));
  $("cmpViewNote").textContent = C.view==="mix"
    ? "겹쳐 보기 — 1~4 맨 위로 · Shift+1~4 끄고 켜기 · Q 다음 영상을 맨 위로 · V 차이 보기"
    : "차이 — 같은 곳은 까맣게 사라지고 달라진 곳만 남습니다 · V 를 누르면 나란히";
  $("cmpAdd").style.display=n>=MAX?"none":"";
  머리그리기(); 줄그리기(); 층판그리기(); 시각칠하기();
}
/* ------------------------------ 겹친 순서 판 ------------------------------
   겹쳐 볼 때만 오른쪽 위에 뜬다. 위에 있는 영상이 위에 적힌다.
     · 줄을 누르면 그 영상이 맨 위로 (숨겨 뒀으면 다시 보인다)
     · 👁 보이기 / 숨기기 — 하나씩 껐다 켜며 볼 때
     · ▲ ▼ 한 칸씩 올리고 내리기
     · 50% — 아래 영상이 비쳐 보이게 / 100% — 맨 위 영상만 보이게 (순서를 바꿔 가며 본다) */
function 층판그리기(){
  const box=$("cmpLayers");
  box.classList.toggle("min",C.lyMin);
  if(!C.items.length){ box.innerHTML=""; return; }
  const 위부터=층().reverse(), 꼭대기=맨위();
  const 섞기=C.view==="mix";
  box.innerHTML=`<div class="cmpLyHead">
      <span class="ttl" title="접기 / 펴기">${C.lyMin?"▸":"▾"} 겹친 순서</span>
      ${섞기?`<span class="cmpSeg" title="맨 아래 영상 위에 얹는 영상을 얼마나 비치게 할지">
        <button class="mini${C.alpha<1?" on":""}" data-a="0.5" title="위 영상을 50% 로 — 아래 영상이 비쳐 보입니다">50%</button>
        <button class="mini${C.alpha>=1?" on":""}" data-a="1" title="100% — 맨 위 영상만 보입니다 · 순서를 바꿔 가며 봅니다">100%</button></span>`:""}
    </div>
    <div class="cmpLyRows"></div>
    <div class="cmpLyTip">줄을 누르면 맨 위로 · 1~4 맨 위로 · Shift+1~4 끄고 켜기</div>`;
  box.querySelector(".ttl").onclick=()=>{ C.lyMin=!C.lyMin; 층판그리기(); 기억(); };
  box.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>비침(+b.dataset.a));
  const rows=box.querySelector(".cmpLyRows");
  위부터.forEach((it,k)=>{
    const i=C.items.indexOf(it), 난다=it.snd && !C.muted;
    const r=document.createElement("div");
    r.className="cmpLyRow"+(it===꼭대기?" top":"")+(it.hide?" hid":"");
    r.style.setProperty("--c",색[i]);
    r.title="눌러서 맨 위로";
    r.innerHTML=`<span class="cmpChip">${글자[i]}</span><span class="nm"></span><span class="t"></span>
      <button class="eye${it.hide?" off":""}" title="보이기 / 숨기기 (Shift+${i+1})">👁</button>
      <button class="au${난다?"":" off"}" title="이 영상의 소리 켜기 / 끄기">${난다?"🔊":"🔇"}</button>
      <button class="up" title="한 칸 위로"${k===0?" disabled":""}>▲</button>
      <button class="dn" title="한 칸 아래로"${k===위부터.length-1?" disabled":""}>▼</button>
      <button class="x" title="이 영상 빼기">✕</button>`;
    r.querySelector(".nm").textContent=it.name;
    it._lyT=r.querySelector(".t");
    r.onclick=()=>맨위로(it);
    const 단추=(sel,fn)=>{ r.querySelector(sel).onclick=e=>{ e.stopPropagation(); fn(); }; };
    단추(".eye",()=>보이기(it));
    단추(".au",()=>소리고르기(it));
    단추(".up",()=>층옮기기(it,1));
    단추(".dn",()=>층옮기기(it,-1));
    단추(".x",()=>빼기(it));
    rows.appendChild(r);
  });
  시각칠하기();
}
function 층칠하기(){ C.items.forEach(칸칠하기); 층판그리기(); 기억(); }
function 맨위로(it){
  if(!it) return;
  it.z=Infinity; it.hide=false; 층정리();
  if(C.sel!==it){ C.sel=it; 머리그리기(); 줄그리기(); }
  층칠하기();
}
function 층옮기기(it,d){
  const l=층(), i=l.indexOf(it), j=i+d;
  if(i<0 || j<0 || j>=l.length) return;
  [l[i].z,l[j].z]=[l[j].z,l[i].z];
  층칠하기();
}
function 보이기(it){ if(!it) return; it.hide=!it.hide; 층칠하기(); }
function 비침(a){ C.alpha=a>=1?1:0.5; 층칠하기(); toast("겹쳐 보기 · 위 영상 "+Math.round(C.alpha*100)+"%"); }
function 칸칠하기(it){
  const i=C.items.indexOf(it), p=it.pane;
  if(i<0) return;
  p.style.setProperty("--c",색[i]); p.style.setProperty("--i",i);
  p.className="cmpPane"+(it.state==="busy"?" busy":"")+(it.state==="err"?" err":"")
    +(C.sel===it?" sel":"")+(C.solo===it?" solo":"")+(it.snd?" aud":"")
    +(C.z.s>1?" zoomed":"");
  p.querySelector(".cmpChip").textContent=글자[i];
  const nm=p.querySelector(".cmpTag .nm"); nm.textContent=it.name;
  p.querySelector(".cmpInfo span").textContent=
    it.w ? `${it.w}×${it.h} · ${+(+it.fps).toFixed(3)}fps` : "";
  p.querySelector(".cmpMsg .t").textContent=it.msg||"";
  const bar=p.querySelector(".cmpMsgBar");
  bar.style.visibility=it.pct==null?"hidden":"visible";
  bar.firstChild.style.width=(it.pct||0)+"%";
  const au=p.querySelector(".au");
  const 난다=it.snd && !C.muted;
  au.classList.toggle("on",난다);
  au.textContent=(겹침()?글자[i]+" ":"")+(난다 ? "🔊 소리 켜짐" : it.snd ? "🔇 전체 소리 꺼짐" : "🔇 소리 꺼짐");
  p.querySelector(".so").textContent=C.solo===it?"◫ 나란히":"⛶ 크게";
  /* 겹쳐 보기 — [겹친 순서] 대로 쌓는다. 맨 아래 보이는 영상은 그대로, 그 위에 얹는 영상은
     50% (아래가 비쳐 보인다) 또는 100% (맨 위 영상만 보인다). 숨긴 영상은 빠진다.
     차이 — 아래 그림과 다른 만큼만 밝게 남긴다. */
  const 겹=겹침(), 쌓임=겹?층():null, 바닥=겹?쌓임.find(x=>!x.hide):null;
  it.v.style.zIndex = 겹 ? String(쌓임.indexOf(it)+1) : "";
  it.v.style.opacity = !겹 ? "" : it.hide ? "0" : (C.view==="mix" && it!==바닥 && C.alpha<1) ? String(C.alpha) : "";
  it.v.style.mixBlendMode = 겹 && C.view==="diff" && it!==바닥 && !it.hide ? "difference" : "";
  확대놓기(it);
  정보칠하기(it);
}
/* ★ 12/28 확대해서 보는 법 — 영상을 통째로 키우지 않고, 칸에 보이는 부분만 잘라서 그린다.
   예전에는 영상을 그대로 16배까지 키웠다(transform: scale). 칸이 큰 화면에서 8~10배를 넘기면 키운 영상이
   그래픽카드가 한 번에 그릴 수 있는 크기를 넘어 그래픽 쪽이 통째로 죽었고, 틀어 둔 영상이 모두
   "이 형식은 재생하지 못했습니다" 로 까맣게 떨어졌다. 이제 영상은 늘 칸보다 크지 않다 —
   보일 자리(left · top · width · height)와 그 자리에 올 영상의 부분(object-view-box)만 정한다.
   보이는 모습은 예전과 같다: 칸 한가운데를 기준으로 s 배, (x · y) 칸만큼 옮긴다.
   ★ 그것만으로는 모자랐다 — 잘라 그려도 크롬은 속으로 큰 그림을 화면에 곧장 그려서, 10배쯤부터 똑같이 죽었다.
     확대한 동안에는 영상에 아무 일도 안 하는 필터(brightness(1))를 걸어, 칸 크기의 중간 면에 먼저 그린 뒤
     화면에 올리게 한다. 여러 방법을 따로따로 켜서 재 보니 이것과 '칸을 반투명으로' 만 죽지 않았고
     (영상 opacity · isolation 은 죽는다), 칸을 반투명으로 하면 '차이' 보기가 깨진다. 지우지 말 것. */
function 확대놓기(it){
  const v=it.v, z=C.z, st=v.style;
  const vw=v.videoWidth, vh=v.videoHeight, pw=it.pane.clientWidth, ph=it.pane.clientHeight;
  if(z.s<=1 || !vw || !vh || !pw || !ph){
    st.inset=st.width=st.height=st.objectFit=st.objectViewBox=st.visibility=st.filter=""; return; }
  const k=Math.min(pw/vw,ph/vh), cw=vw*k*z.s, ch=vh*k*z.s;      // 키운 그림의 크기
  const L=pw/2-cw/2+z.x*pw, T=ph/2-ch/2+z.y*ph;                  // 키운 그림의 왼쪽 위 (칸 기준)
  const a0=Math.max(0,L), a1=Math.min(pw,L+cw), b0=Math.max(0,T), b1=Math.min(ph,T+ch);
  if(a1-a0<0.5 || b1-b0<0.5){ st.visibility="hidden"; return; }  // 그림이 칸 밖으로 다 나갔다 (위아래 검은 띠만 보이는 자리)
  const n=x=>Math.max(0,x).toFixed(3);
  st.visibility="";
  st.inset="auto"; st.left=a0+"px"; st.top=b0+"px"; st.width=(a1-a0)+"px"; st.height=(b1-b0)+"px";
  st.objectFit="fill"; st.filter="brightness(1)";
  st.objectViewBox=`inset(${n((b0-T)/ch*vh)}px ${n((L+cw-a1)/cw*vw)}px ${n((T+ch-b1)/ch*vh)}px ${n((a0-L)/cw*vw)}px)`;
}
/* 칸의 크기가 바뀌면 (창 크기 · 칸 늘어놓기 · 한 칸만 크게) 잘라 그릴 자리도 다시 잰다 */
const 칸크기=new ResizeObserver(es=>{ if(C.z.s<=1) return;
  for(const e of es){ const it=C.items.find(x=>x.pane===e.target); if(it) 확대놓기(it); } });
/* ------------------------------ 영상 정보 (Tab) ------------------------------
   해상도 · 길이 · 초당 장수는 넣을 때 이미 재 두었다. 코덱 · 색 형식 · 소리는
   정보를 처음 켤 때 한 번만 읽어 둔다 (본 화면의 정보창과 같은 것을 읽는다). */
async function 속읽기(it){
  if(it.meta || it.metaBusy || !IS_EL || !CG.probeFull) return;
  const src=it.path||(it.blob?null:it.url); if(!src) return;
  it.metaBusy=true;
  let r=null; try{ r=await CG.probeFull(src); }catch(e){}
  it.metaBusy=false; it.meta=(r&&r.ok)?r:{ok:false};
  if(!it.dead) 정보칠하기(it);
}
function 정보칠하기(it){
  const box=it.pane.querySelector(".cmpDetail");
  const 보임=C.info && it.state==="ready";
  box.style.display=보임?"":"none";
  if(!보임) return;
  const m=it.meta, v=(m&&m.video)||{}, a=m&&m.audio, f=(m&&m.format)||{};
  const 속도=x=>{ x=+x; return (!x||!isFinite(x)) ? "" : x>=1e6 ? (x/1e6).toFixed(2)+" Mbps" : Math.round(x/1000)+" kbps"; };
  const 나눔=(x,y)=>y?나눔(y,x%y):x, g=it.w&&it.h?나눔(it.w,it.h):1;
  const 줄=[["파일",it.name],
    ["해상도", it.w?`${it.w}×${it.h}  (${it.w/g}:${it.h/g})`:"-"],
    ["길이", `${tc(it.dur,it.fps)}  ·  ${it.dur.toFixed(2)}초`],
    ["프레임", `${+(+it.fps).toFixed(3)} fps`]];
  if(!m){
    const 읽을수있다=IS_EL && CG.probeFull && (it.path||(it.url&&!it.blob));
    줄.push(["코덱", 읽을수있다?"읽는 중...":"이 영상은 읽을 수 없습니다"]);
    if(읽을수있다) 속읽기(it);
  }else if(m.ok){
    if(+f.size) 줄.push(["용량",(f.size/1048576).toFixed(1)+" MB"]);
    줄.push(["그릇", f.format_long_name||f.format_name||"-"]);
    줄.push(["영상 코덱",[v.codec_name, v.profile].filter(Boolean).join(" · ")||"-"]);
    줄.push(["색 형식",[v.pix_fmt, v.bits_per_raw_sample?v.bits_per_raw_sample+"bit":""].filter(Boolean).join(" · ")||"-"]);
    줄.push(["영상 속도", 속도(v.bit_rate)||(속도(f.bit_rate)?"≈ "+속도(f.bit_rate):"-")]);
    줄.push(["소리", a ? [a.codec_name, a.channels?a.channels+"ch":"",
      a.sample_rate?Math.round(a.sample_rate/1000)+"kHz":"", 속도(a.bit_rate)].filter(Boolean).join("  ") : "없음"]);
  }else 줄.push(["코덱","읽지 못했습니다"]);
  box.innerHTML=줄.map(([k,val])=>`<span>${k}</span><b>${escHtml(String(val))}</b>`).join("");
}
function 정보(on){
  C.info = typeof on==="boolean" ? on : !C.info;
  $("cmpInfoBtn").classList.toggle("on",C.info);
  C.items.forEach(정보칠하기);
}
/* 타임라인 왼쪽 — 영상마다 이름 · 밀어둔 만큼 · 소리 · 빼기 */
function 머리그리기(){
  const box=$("cmpTLHead");
  box.innerHTML=`<div class="cmpCorner"><span>타임라인</span>
    <button class="mini" data-z="-1" title="타임라인 좁게 (-)">−</button>
    <button class="mini" data-z="0" title="전체가 한눈에 보이게 (\\)">맞춤</button>
    <button class="mini" data-z="1" title="타임라인 넓게 (+) · Ctrl+휠">＋</button></div>`;
  box.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{
    const z=+b.dataset.z; z?줄확대(z>0?1.5:1/1.5):줄맞춤(); });
  C.items.forEach((it,i)=>{
    const d=document.createElement("div");
    d.className="cmpTH"+(C.sel===it?" sel":""); d.style.setProperty("--c",색[i]);
    d.innerHTML=`<span class="cmpChip">${글자[i]}</span><span class="nm"></span>
      <button class="l" title="한 장 앞당기기 ( , )  Shift = 10장">◀</button>
      <span class="off${it.off?" moved":""}" title="시작 시점을 민 만큼 — 더블클릭하면 0 으로">${밀림글(it)}</span>
      <button class="r" title="한 장 늦추기 ( . )  Shift = 10장">▶</button>
      <button class="a${it.snd&&!C.muted?" on":""}" title="이 영상의 소리 켜기 / 끄기 — 여러 개를 함께 켤 수 있습니다">${it.snd&&!C.muted?"🔊":"🔇"}</button>
      <button class="x" title="빼기">✕</button>`;
    d.querySelector(".nm").textContent=it.name; d.querySelector(".nm").title=it.name;
    d.onclick=()=>고름(it);
    d.querySelector(".l").onclick=e=>{ e.stopPropagation(); 밀기(it,e.shiftKey?-10:-1); };
    d.querySelector(".r").onclick=e=>{ e.stopPropagation(); 밀기(it,e.shiftKey?10:1); };
    d.querySelector(".off").ondblclick=e=>{ e.stopPropagation(); 밀어두기(it,0); };
    d.querySelector(".a").onclick=e=>{ e.stopPropagation(); 소리고르기(it); };
    d.querySelector(".x").onclick=e=>{ e.stopPropagation(); 빼기(it); };
    box.appendChild(d);
  });
}
function 줄그리기(){
  const 폭=Math.max(scr.clientWidth, Math.ceil((total()+1)*C.pxs)+60);
  inner.style.width=폭+"px";
  const 있는=[...tracks.children];
  C.items.forEach((it,i)=>{
    let tr=있는.find(x=>x._it===it);
    if(!tr){
      tr=document.createElement("div"); tr._it=it;
      tr.innerHTML=`<div class="cmpClip"><span class="nm"></span></div>`;
      tr.querySelector(".cmpClip").addEventListener("mousedown",e=>막대끌기(e,it));
      tr.addEventListener("mousedown",e=>{ if(!e.target.closest(".cmpClip")) 훑기(e); });
    }
    tr.className="cmpTrack"+(C.sel===it?" sel":""); tr.style.setProperty("--c",색[i]);
    const cl=tr.firstChild;
    cl.classList.toggle("wait",it.state!=="ready");
    cl.style.left=(it.off*C.pxs)+"px";
    cl.style.width=Math.max(24,(it.dur||1)*C.pxs)+"px";
    cl.querySelector(".nm").textContent=`${글자[i]} · ${it.name}`;
    if(tracks.children[i]!==tr) tracks.insertBefore(tr,tracks.children[i]||null);
  });
  [...tracks.children].forEach(tr=>{ if(!C.items.includes(tr._it)) tr.remove(); });
  const rg=$("cmpRange");
  if(C.inP!=null || C.outP!=null){
    rg.style.display="block";
    rg.style.left=(시작점()*C.pxs)+"px";
    rg.style.width=Math.max(1,(끝점()-시작점())*C.pxs)+"px";
  }else rg.style.display="none";
  $("cmpRangeTxt").textContent=(C.inP!=null||C.outP!=null)
    ? `구간 ${tc(시작점())} ~ ${tc(끝점())}` : "";
  눈금그리기();
}
/* 눈금 — 보이는 만큼만 그린다 (길게 늘여도 느려지지 않는다) */
function 눈금그리기(){
  const W=scr.clientWidth, H=눈금높이, d=window.devicePixelRatio||1;
  if(!W) return;
  if(ruler.width!==Math.round(W*d)){ ruler.width=Math.round(W*d); ruler.height=Math.round(H*d); }
  ruler.style.width=W+"px";
  const g=ruler.getContext("2d");
  g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H);
  g.fillStyle="#161514"; g.fillRect(0,0,W,H);
  const f=fpsM(), x0=scr.scrollLeft, px=C.pxs;
  const 단=[1/f,2/f,5/f,10/f,1,2,5,10,15,30,60,120,300,600,1800,3600];
  let 큰=단[단.length-1];
  for(const s of 단){ if(s*px>=92){ 큰=s; break; } }
  let 작은=0;
  for(const s of 단){ if(s>=큰) break; if(s*px>=7 && Math.abs(큰/s-Math.round(큰/s))<1e-6){ 작은=s; break; } }
  if(C.inP!=null || C.outP!=null){
    g.fillStyle="rgba(94,184,255,.22)";
    g.fillRect(시작점()*px-x0,0,(끝점()-시작점())*px,H);
  }
  g.font="10.5px 'Malgun Gothic',system-ui,sans-serif"; g.textBaseline="top";
  const 긋기=(step,h,글씨)=>{
    const a=Math.floor(x0/px/step), b=Math.ceil((x0+W)/px/step);
    for(let k=a;k<=b;k++){
      const t=k*step, x=Math.round(t*px-x0)+.5;
      g.fillStyle=글씨?"#656463":"#323130"; g.fillRect(x,H-h,1,h);
      if(글씨){ g.fillStyle="#a3a2a1";
        g.fillText(step<1 ? tc(t+1e-6,f).slice(3) : tc(t+1e-6,f).slice(0,8).replace(/^00:/,""), x+4, 3); }
    }
  };
  if(작은) 긋기(작은,5,false);
  긋기(큰,11,true);
}
/* 매 화면마다 바뀌는 것 — 재생 머리 · 시각 · '이 시점에는 영상이 없다' */
function 시각칠하기(){
  const f=fpsM();
  headLine.style.left=(C.T*C.pxs)+"px";
  $("cmpTC").textContent=tc(C.T,f);
  $("cmpTotal").textContent=total()?"/ "+tc(total(),f):"";
  $("cmpPlay").textContent=C.playing?"⏸":"▶";
  for(const it of C.items){
    if(it.state!=="ready") continue;
    const local=C.T-it.off, out=local<-1e-4 || local>it.dur+1e-4;
    it.pane.classList.toggle("out",out);
    const 시=tc(clamp(local,0,it.dur),it.fps);
    it.pane.querySelector(".cmpInfo b").textContent=시;
    if(it._lyT && 겹침()) it._lyT.textContent=out?"—":시;
  }
}
/* 재생 머리가 화면 밖으로 나가면 따라간다 */
function 따라가기(){
  const x=C.T*C.pxs, a=scr.scrollLeft, w=scr.clientWidth;
  if(x<a || x>a+w-30) scr.scrollLeft=Math.max(0,x-60);
}

/* ------------------------------ 재생 맞추기 ------------------------------ */
/* 멈춰 있을 때 영상을 옮길 자리 — 그 장의 한가운데 (경계에 놓으면 앞 장이 보이기도 한다) */
const 장가운데=(it,local)=>{
  const f=it.fps||30;
  return clamp((Math.floor(local*f+1e-4)+.5)/f, 0, Math.max(0,it.dur-0.01));
};
/* 옮기는 중에 또 옮기라고 하면 마지막 것만 기억해 두었다가 옮긴다 (훑을 때 버벅이지 않게) */
function 옮기기(it,t){
  const v=it.v;
  if(v.seeking){ it.pend=t; return; }
  it.pend=null;
  if(Math.abs(v.currentTime-t)>0.0005) v.currentTime=t;
}
function 소리맞추기(){
  for(const it of C.items){
    it.v.muted=C.muted || !it.snd;
    it.v.volume=C.vol;
  }
  $("cmpMute").textContent=C.muted?"🔇 전체 소리 꺼짐":"🔊 소리 켜짐";
  $("cmpMute").classList.toggle("off",C.muted);
}
function seek(T){
  C.T=clamp(T,0,Math.max(0,total()));
  for(const it of 준비된()){
    const local=clamp(C.T-it.off,0,it.dur);
    옮기기(it, C.playing ? Math.min(local,Math.max(0,it.dur-0.01)) : 장가운데(it,local));
    it.lastJump=performance.now();
  }
  시각칠하기();
}
/* 기준 영상 — 소리 나는 영상이 지금 돌고 있으면 그것(여럿이면 앞의 것), 아니면 돌고 있는 아무 영상 */
function 기준(){
  const 도는=it=>it && it.state==="ready" && !it.v.paused && !it.v.seeking && it.v.readyState>=3
    && C.T-it.off>=0 && C.T-it.off<it.dur-0.06;
  return C.items.find(it=>it.snd && 도는(it)) || 준비된().find(도는) || null;
}
function 맞추기(L,now){
  for(const it of 준비된()){
    const v=it.v, local=C.T-it.off, 안=local>=0 && local<it.dur-0.03;
    if(!안){
      if(!v.paused) v.pause();
      const 가=local<0?0:Math.max(0,it.dur-0.01);
      if(!v.seeking && Math.abs(v.currentTime-가)>0.05) v.currentTime=가;
      continue;
    }
    if(v.paused){
      if(!v.seeking) v.currentTime=local;
      v.playbackRate=C.rate; v.play().catch(()=>{});
      it.lastJump=now; continue;
    }
    if(it===L || v.seeking){ v.playbackRate=C.rate; continue; }
    const 차=v.currentTime-local;
    /* 많이 벌어졌으면 건너뛴다. 연달아 건너뛰면 영영 못 따라오므로 사이를 둔다. */
    if(Math.abs(차)>0.12 && now-it.lastJump>700){ v.currentTime=local+0.03; it.lastJump=now; }
    else if(Math.abs(차)>0.012) v.playbackRate=clamp(C.rate*(1-차*1.6), C.rate*0.85, C.rate*1.15);
    else v.playbackRate=C.rate;
  }
}
function play(){
  if(!준비된().length || C.playing) return;
  if(C.T>=끝점()-0.02 || C.T<시작점()-1e-3) seek(시작점());
  C.playing=true; 소리맞추기();
  맞추기(null,performance.now());
  시각칠하기();
}
function pause(){
  if(!C.playing) return;
  C.playing=false;
  for(const it of C.items){ try{ it.v.pause(); }catch(e){} }
  seek(snap(C.T));                       // 모든 영상을 같은 장에 세운다
}
const toggle=()=>C.playing?pause():play();
let _전=0;
function 돌기(now){
  if(!켜짐()) return;
  const dt=Math.min(0.1,(now-_전)/1000); _전=now;
  if(C.playing){
    const L=기준();
    C.T = L ? L.v.currentTime+L.off : C.T+dt*C.rate;
    const 끝=끝점();
    if(C.T>=끝-0.001){
      if(C.loop && 끝-시작점()>0.1){ seek(시작점()); }
      else{ C.T=끝; pause(); }
    }else 맞추기(L,now);
    따라가기();
  }
  시각칠하기();
  requestAnimationFrame(돌기);
}
function 걸음(n){ if(C.playing) pause(); seek(snap(C.T)+n/fpsM()); 따라가기(); }
/* ← → — 1초씩. 재생 중이면 그대로 이어서 돈다 (본 화면과 같다) */
function 초걸음(s){ seek(C.playing ? C.T+s : snap(C.T+s)); 따라가기(); }
/* 앞뒤의 '이음매' 로 — 영상의 시작 · 끝 · 구간 */
function 이음매로(dir){
  const 점=[0,total()];
  for(const it of 준비된()) 점.push(it.off,it.off+it.dur);
  if(C.inP!=null) 점.push(C.inP); if(C.outP!=null) 점.push(C.outP);
  점.sort((a,b)=>a-b);
  const e=0.5/fpsM();
  const 갈=dir>0 ? 점.find(p=>p>C.T+e) : [...점].reverse().find(p=>p<C.T-e);
  if(갈!=null){ if(C.playing) pause(); seek(갈); 따라가기(); }
}
function 속도(r){
  C.rate=r; $("cmpRate").value=String(r);
  for(const it of C.items) it.v.playbackRate=r;
}
function 속도옮기기(d){
  const i=clamp(속도들.indexOf(C.rate)+d,0,속도들.length-1);
  속도(속도들[i]); toast("재생 속도 "+속도들[i]+"×");
}

/* ------------------------------ 고르기 · 소리 · 크게 ------------------------------ */
function 고름(it){ if(C.sel===it) return; C.sel=it; C.items.forEach(칸칠하기); 머리그리기(); 줄그리기(); }
function 소리고르기(it){
  /* 칸마다 따로 켜고 끈다. 전체 소리를 꺼 둔 채로 누르면 '이 칸을 듣겠다' 는 뜻이다. */
  if(C.muted){ C.muted=false; it.snd=true; } else it.snd=!it.snd;
  소리맞추기(); C.items.forEach(칸칠하기); 머리그리기(); 층판그리기(); 기억();
}
function 보기바꿈(v){
  const 순=["side","mix","diff"];
  C.view = 보기이름[v] ? v : 순[(순.indexOf(C.view)+1)%순.length];
  그리기(); 기억();
  toast("보기 · "+보기이름[C.view]);
}
function 크게(it){
  C.solo=(C.solo===it)?null:it;
  if(C.solo) C.sel=it;
  그리기();
}
function 밀어두기(it,off){
  it.off=Math.max(0,off);
  머리그리기(); 줄그리기(); seek(C.T); 기억();
}
function 밀기(it,장){
  if(!it) return;
  const f=it.fps||30;
  밀어두기(it, Math.max(0,Math.round(it.off*f)+장)/f);
}

/* ------------------------------ 타임라인 다루기 ------------------------------ */
const 줄시각=e=>(e.clientX-inner.getBoundingClientRect().left)/C.pxs;
/* 눈금이나 빈 줄을 누르고 끌면 그 시점을 훑어본다 */
function 훑기(e){
  if(e.button!==0) return;
  e.preventDefault();
  const 돌던=C.playing; if(돌던) pause();
  const go=ev=>seek(snap(줄시각(ev)));
  go(e);
  const up=()=>{ window.removeEventListener("mousemove",go); window.removeEventListener("mouseup",up);
    if(돌던) play(); };
  window.addEventListener("mousemove",go); window.addEventListener("mouseup",up);
}
ruler.addEventListener("mousedown",훑기);
/* 영상 막대를 좌우로 끌어 시작 시점을 민다 */
function 막대끌기(e,it){
  if(e.button!==0) return;
  e.preventDefault(); e.stopPropagation();
  고름(it);
  if(C.playing) pause();
  const x0=e.clientX, off0=it.off, f=it.fps||30;
  let 움직임=false;
  const mv=ev=>{
    if(!움직임 && Math.abs(ev.clientX-x0)<3) return;
    움직임=true;
    let off=Math.max(0,Math.round((off0+(ev.clientX-x0)/C.pxs)*f)/f);
    if(!ev.altKey){
      /* 달라붙기 — 맨 앞 · 재생 머리 · 다른 영상의 앞뒤 (막대의 앞으로도, 뒤로도) */
      const 점=[0,C.T];
      for(const o of 준비된()) if(o!==it) 점.push(o.off,o.off+o.dur);
      let 가까이=7/C.pxs, 붙=null;
      for(const p of 점){
        for(const 후보 of [p,p-it.dur]){
          if(후보<0) continue;
          const d=Math.abs(후보-off);
          if(d<가까이){ 가까이=d; 붙=후보; }
        }
      }
      if(붙!=null) off=붙;
    }
    it.off=off;
    줄그리기(); seek(C.T);
    const o=$("cmpTLHead").children[C.items.indexOf(it)+1];
    if(o){ const s=o.querySelector(".off"); s.textContent=밀림글(it); s.classList.toggle("moved",!!it.off); }
  };
  const up=()=>{ window.removeEventListener("mousemove",mv); window.removeEventListener("mouseup",up);
    if(움직임){ 머리그리기(); 기억(); } };
  window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up);
}
/* 한 장이 24px 가 될 때까지 넓힐 수 있다 — 장 단위로 맞출 때 쓴다 */
function 줄확대(k,가운데x){
  const 전=C.pxs, 새=clamp(전*k, 2, fpsM()*24);
  if(새===전) return;
  const x=가운데x==null ? (C.T*전-scr.scrollLeft) : 가운데x;
  const t=(scr.scrollLeft+x)/전;
  C.pxs=새; 줄그리기();
  scr.scrollLeft=Math.max(0,t*새-x);
  눈금그리기(); 시각칠하기(); 기억();
}
function 줄맞춤(){
  const L=total(); if(!L) return;
  C.pxs=clamp((scr.clientWidth-50)/L, 2, fpsM()*24);
  줄그리기(); scr.scrollLeft=0; 눈금그리기(); 시각칠하기(); 기억();
}
scr.addEventListener("wheel",e=>{
  e.preventDefault();
  if(e.ctrlKey || e.altKey) 줄확대(e.deltaY<0?1.25:0.8, e.clientX-scr.getBoundingClientRect().left);
  else scr.scrollLeft+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY);
},{passive:false});
scr.addEventListener("scroll",눈금그리기);
window.addEventListener("resize",()=>{ if(켜짐()) 줄그리기(); });

/* ------------------------------ 화면 확대 (모든 칸이 함께) ------------------------------ */
function 확대칠하기(){ C.items.forEach(칸칠하기); $("cmpZoom").textContent="화면 "+Math.round(C.z.s*100)+"%"; }
function 확대풀기(){ C.z={s:1,x:0,y:0}; 확대칠하기(); }
stage.addEventListener("wheel",e=>{
  const p=e.target.closest(".cmpPane"); if(!p) return;
  e.preventDefault();
  const r=p.getBoundingClientRect(), z=C.z;
  const px=(e.clientX-r.left)/r.width-.5, py=(e.clientY-r.top)/r.height-.5;
  const s=clamp(z.s*(e.deltaY<0?1.2:1/1.2),1,16);
  /* 마우스가 가리키는 자리가 그대로 있도록 */
  const qx=(px-z.x)/z.s, qy=(py-z.y)/z.s, 한=(s-1)/2;
  C.z= s<=1.001 ? {s:1,x:0,y:0} : {s, x:clamp(px-s*qx,-한,한), y:clamp(py-s*qy,-한,한)};
  확대칠하기();
},{passive:false});
stage.addEventListener("mousedown",e=>{
  const p=e.target.closest(".cmpPane"); if(!p || e.button!==0 || e.target.closest("button")) return;
  /* 겹쳐 놓았을 때는 늘 맨 위 칸이 눌린다 — 고르는 것은 타임라인에서 한다 */
  const it=C.items.find(x=>x.pane===p); if(it && !겹침()) 고름(it);
  if(C.z.s<=1) return;
  e.preventDefault();
  const r=p.getBoundingClientRect(), x0=e.clientX, y0=e.clientY, z0={...C.z}, 한=(z0.s-1)/2;
  const mv=ev=>{
    C.z={s:z0.s, x:clamp(z0.x+(ev.clientX-x0)/r.width,-한,한), y:clamp(z0.y+(ev.clientY-y0)/r.height,-한,한)};
    확대칠하기();
  };
  const up=()=>{ window.removeEventListener("mousemove",mv); window.removeEventListener("mouseup",up); };
  window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up);
});
/* 더블클릭 — 확대해 뒀으면 풀고, 아니면 그 칸만 크게 */
stage.addEventListener("dblclick",e=>{
  const p=e.target.closest(".cmpPane"); if(!p || e.target.closest("button")) return;
  if(C.z.s>1) return 확대풀기();
  const it=겹침() ? C.sel : C.items.find(x=>x.pane===p); if(it) 크게(it);
});

/* ------------------------------ 단추 ------------------------------ */
$("cmpPlay").onclick=toggle;
$("cmpPrev").onclick=e=>걸음(e.shiftKey?-10:-1);
$("cmpNext").onclick=e=>걸음(e.shiftKey?10:1);
$("cmpHome").onclick=()=>{ if(C.playing) pause(); seek(0); 따라가기(); };
$("cmpEnd").onclick=()=>{ if(C.playing) pause(); seek(total()); 따라가기(); };
$("cmpRate").onchange=()=>속도(parseFloat($("cmpRate").value)||1);
function 반복(){ C.loop=!C.loop; $("cmpLoop").classList.toggle("on",C.loop); }
$("cmpLoop").onclick=반복;
function 구간(어느){
  if(어느==="in"){ C.inP=snap(C.T); if(C.outP!=null && C.outP<=C.inP) C.outP=null; }
  else if(어느==="out"){ C.outP=snap(C.T); if(C.inP!=null && C.inP>=C.outP) C.inP=null; }
  else{ C.inP=C.outP=null; }
  줄그리기();
}
$("cmpIn").onclick=()=>구간("in");
$("cmpOut").onclick=()=>구간("out");
$("cmpClr").onclick=()=>구간("clr");
$("cmpMute").onclick=()=>{ C.muted=!C.muted; 소리맞추기(); C.items.forEach(칸칠하기); 머리그리기(); 층판그리기(); };
$("cmpView").querySelectorAll("button").forEach(b=>b.onclick=()=>보기바꿈(b.dataset.v));
$("cmpInfoBtn").onclick=()=>정보();

/* ------------------------------ 내보내기 ------------------------------
   지금 보는 모습(나란히 · 겹쳐 보기 · 차이)과 밀어둔 시점 그대로 영상 한 편으로 뽑는다.
   이름과 폴더를 먼저 정하고, 전체를 뽑을지 잡아둔 구간(I · O)만 뽑을지 고른다.
   화면 확대와 '한 칸만 크게' 는 보는 동안만 쓰는 것이라 내보낼 때는 따르지 않는다. */
const 이름다듬기=x=>String(x||"").replace(/[\\/:*?"<>|]+/g,"_").replace(/\s+/g," ").trim().replace(/[. ]+$/,"");
const 줄기=nm=>String(nm||"").replace(/\.[a-z0-9]{2,5}$/i,"");
async function 내보낼폴더(){
  let d=""; try{ d=localStorage.getItem("cg_cmp_out")||""; }catch(e){}
  if(!d && CG.getRoot){ try{ d=String(await CG.getRoot()).replace(/[\\/]+$/,"")+"/비교 재생"; }catch(e){} }
  return d;
}
let _내보냄=null;
function 내보냄표시(p){
  $("cmpExBar").classList.toggle("on",p!=null);
  if(p==null) return;
  $("cmpExTxt").textContent=`⬇ 내보내는 중  ${p.toFixed(0)}%`;
  $("cmpExFill").style.width=p+"%";
}
$("cmpExStop").onclick=()=>{ if(_내보냄) CG.clipCancel(_내보냄); };
/* ★ 12/28 이름표 — 내보낸 영상만 봐서는 어느 칸이 어느 영상인지 알 수 없었다.
   화면의 이름표(칸 글자 + 파일 이름)와 같은 것을 그림으로 그려 보내고, 본체가 칸마다 왼쪽 위에 박는다.
   가로비 = 이름표가 차지해도 되는 너비 ÷ 높이 — 넘치면 이름 끝을 … 으로 줄인다. */
function 이름표그림(it,가로비){
  const i=C.items.indexOf(it), H=72, 띄움=10, 칩=52, 사이=14, 끝=20;
  const c=document.createElement("canvas"), g=c.getContext("2d");
  const 글꼴='600 34px "Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif';
  g.font=글꼴;
  const 여유=Math.max(H*2.5,H*가로비)-(띄움+칩+사이+끝);
  let nm=줄기(it.name)||"영상";
  if(g.measureText(nm).width>여유){ while(nm.length>1 && g.measureText(nm+"…").width>여유) nm=nm.slice(0,-1); nm+="…"; }
  c.width=Math.ceil(띄움+칩+사이+g.measureText(nm).width+끝); c.height=H;
  g.fillStyle="rgba(1,0,0,.66)"; g.beginPath(); g.roundRect(0,0,c.width,H,16); g.fill();
  g.fillStyle=색[i]||"#d8d2c6"; g.beginPath(); g.roundRect(띄움,(H-칩)/2,칩,칩,12); g.fill();
  g.textBaseline="middle"; g.textAlign="center";
  g.fillStyle="#111"; g.font='800 34px "Malgun Gothic",system-ui,sans-serif'; g.fillText(글자[i]||"",띄움+칩/2,H/2+2);
  g.textAlign="left"; g.fillStyle="#f2f1f0"; g.font=글꼴; g.fillText(nm,띄움+칩+사이,H/2+2);
  return c.toDataURL("image/png");
}
/* o = {name, dir, range(잡아둔 구간만), view, label(이름표 — 기본은 넣는다)} */
async function 내보내기실행(o){
  if(_내보냄) return {ok:false, error:"이미 내보내는 중입니다"};
  const 보기=보기이름[o.view]?o.view:C.view, 겹=보기!=="side";
  /* 겹쳐 내보낼 때는 [겹친 순서] 그대로 아래 → 위로 쌓는다. 숨긴 영상은 그림이 빠진다 (소리는 켜 둔 대로) */
  const 목=겹 ? 층().filter(it=>it.state==="ready") : 준비된();
  if(!목.length) return {ok:false, error:"내보낼 영상이 없습니다"};
  if(겹 && !목.some(it=>!it.hide)) return {ok:false, error:"보이는 영상이 없습니다 — 겹친 순서에서 👁 를 하나 이상 켜 주세요"};
  if(목.some(it=>!it.path && (it.blob || !it.url)))
    return {ok:false, error:"위치를 알 수 없는 영상이 섞여 있어 내보낼 수 없습니다 — 그 영상을 파일로 다시 넣어주세요"};
  const 처음=o.range?시작점():0, 끝=o.range?끝점():total();
  if(!(끝-처음>0.05)) return {ok:false, error:"내보낼 구간이 너무 짧습니다"};
  pause();
  /* 칸 크기는 보이는 영상 가운데 가장 큰 것, 초당 장수는 가장 촘촘한 것 — 어느 영상도 줄이거나 장을 빼지 않는다 */
  const 보이는=목.filter(it=>!(겹 && it.hide));
  const 큰=보이는.reduce((a,b)=>(b.w*b.h>a.w*a.h?b:a),보이는[0]);
  const 장수=Math.max(...목.map(it=>+it.fps||0))||fpsM();
  const 표=o.label!==false, 가로비=0.62*(큰.w||16)/(0.05*(큰.h||9));
  _내보냄="cx"+Date.now(); 내보냄표시(0);
  let r=null;
  try{
    r=await CG.cmpExport({ jobId:_내보냄, view:보기, alpha:C.alpha,
      cols:격자(목.length,true)[0], start:처음, dur:끝-처음, fps:장수, cw:큰.w||0, ch:큰.h||0,
      dest:`${o.dir}/${이름다듬기(o.name)||"비교"}.mp4`,
      items:목.map(it=>({src:it.path||it.url, off:it.off, dur:it.dur, w:it.w, h:it.h,
        snd:it.snd && !C.muted, hide:겹 && !!it.hide,
        label:표 && !(겹 && it.hide) ? 이름표그림(it,가로비) : ""})) },
      m=>{ if(typeof m.percent==="number") 내보냄표시(m.percent); });
  }catch(e){ r={ok:false, error:String(e&&e.message||e)}; }
  _내보냄=null; 내보냄표시(null);
  return r;
}
async function 내보내기(){
  if(!IS_EL || !CG.cmpExport) return toast("내보내기는 설치한 프로그램에서만 됩니다");
  if(_내보냄) return toast("이미 내보내는 중입니다 — 끝나면 다시 눌러주세요");
  const 목=준비된();
  if(!목.length) return toast("먼저 비교할 영상을 넣어주세요");
  if(C.playing) pause();
  const 구간있음=C.inP!=null || C.outP!=null;
  const 고른={ name:("비교_"+목.map(it=>줄기(it.name)).join("_vs_")).slice(0,90),
    dir:await 내보낼폴더(), range:구간있음, view:C.view, label:true };
  try{ 고른.label=localStorage.getItem("cg_cmp_label")!=="0"; }catch(e){}
  const 소리=목.filter(it=>it.snd && !C.muted).map(it=>글자[C.items.indexOf(it)]);
  const 고름=(nm,값,글,끔)=>`<label${끔?' class="dim"':""}><input type="radio" name="${nm}" value="${값}"`+
    `${String(고른[nm.slice(5)])===값?" checked":""}${끔?" disabled":""}> ${글}</label>`;
  const 기다림=appDlg("⬇ 비교 영상 내보내기",
    `<div class="cmpExForm">`+
    `<span>이름</span><div class="row nw"><input type="text" id="cmpExName" spellcheck="false"><span style="color:var(--muted)">.mp4</span></div>`+
    `<span>저장할 곳</span><div class="row nw"><span class="dir" id="cmpExDir"></span><button class="mini" id="cmpExPick">📂 폴더 바꾸기</button></div>`+
    `<span>범위</span><div class="row">`+
      고름("cmpExrange","false",`전체  <i style="font-style:normal;color:#747372">${tc(total())}</i>`)+
      고름("cmpExrange","true",`잡아둔 구간  <i style="font-style:normal;color:#747372">${구간있음?tc(시작점())+" ~ "+tc(끝점()):"없음"}</i>`,!구간있음)+`</div>`+
    (구간있음?"":`<small>구간만 뽑으려면 닫고 I(시작) · O(끝) 로 구간을 먼저 잡아주세요</small>`)+
    `<span>모습</span><div class="row">`+
      고름("cmpExview","side","◫ 나란히")+고름("cmpExview","mix","◩ 겹쳐 보기")+고름("cmpExview","diff","◪ 차이")+`</div>`+
    `<small>겹쳐 보기 · 차이는 겹친 순서 · 숨긴 영상 · ${Math.round(C.alpha*100)}% 를 그대로 따릅니다</small>`+
    `<span>이름표</span><div class="row"><label><input type="checkbox" id="cmpExLabel"${고른.label?" checked":""}> 영상마다 왼쪽 위에 이름 넣기 <i style="font-style:normal;color:#747372">(${목.slice(0,2).map(it=>글자[C.items.indexOf(it)]+" "+escHtml(줄기(it.name).slice(0,14))).join(" · ")}${목.length>2?" …":""})</i></label></div>`+
    `<span>화질</span><div class="row" style="color:#d0cfce">원본 해상도 · 초당 장수 그대로 — 용량은 원본들을 합친 것의 1.5배쯤을 넘지 않게 묶습니다</div>`+
    `<span>소리</span><div class="row" style="color:#d0cfce">`+
      (소리.length?`🔊 ${소리.join(" · ")} 칸의 소리가 들어갑니다`:`🔇 소리 없이 내보냅니다 (켜 둔 칸이 없습니다)`)+`</div>`+
    `</div>`,
    {ok:"내보내기", cancel:"취소"});
  const 이름칸=$("cmpExName"), 폴더칸=$("cmpExDir");
  이름칸.value=고른.name; 이름칸.oninput=()=>{ 고른.name=이름칸.value; };
  /* 긴 경로는 앞이 잘리고 끝(폴더 이름)이 보이게 한다 */
  const 폴더적기=()=>{ 폴더칸.textContent="\u200e"+(고른.dir||"(폴더를 골라주세요)"); 폴더칸.title=고른.dir; };
  폴더적기();
  $("cmpExPick").onclick=async()=>{ const d=await CG.pickFolder(); if(d){ 고른.dir=d; 폴더적기(); } };
  document.querySelectorAll('input[name="cmpExrange"]').forEach(el=>el.onchange=()=>{ 고른.range=el.value==="true"; });
  document.querySelectorAll('input[name="cmpExview"]').forEach(el=>el.onchange=()=>{ 고른.view=el.value; });
  $("cmpExLabel").onchange=e=>{ 고른.label=e.target.checked; };
  setTimeout(()=>{ try{ 이름칸.focus(); 이름칸.select(); }catch(e){} },60);
  if(!await 기다림) return;
  if(!고른.dir) return toast("저장할 폴더를 골라주세요");
  const r=await 내보내기실행(고른);
  if(r && r.aborted) return toast("내보내기를 그만두었습니다");
  if(!r || !r.ok)
    return appAlert("내보내지 못했습니다.<br><br>"+escHtml((r&&r.error)||""),"비교 영상 내보내기");
  try{ localStorage.setItem("cg_cmp_out",고른.dir); localStorage.setItem("cg_cmp_label",고른.label?"1":"0"); }catch(e){}
  const 파일=String(r.path).split(/[\\/]/).pop();
  if(await appDlg("내보내기 완료",
      `<b>${escHtml(파일)}</b><br>${r.width}×${r.height} · ${((r.size||0)/1048576).toFixed(1)} MB`,
      {ok:"📂 파일 위치 열기", cancel:"닫기"}))
    CG.revealFile(String(r.path).replace(/\//g,"\\"));
}
$("cmpExport").onclick=내보내기;
$("cmpVol").oninput=()=>{ C.vol=parseFloat($("cmpVol").value); if(C.vol>0) C.muted=false;
  소리맞추기(); C.items.forEach(칸칠하기); };
$("cmpAdd").onclick=고르기;
$("cmpLayout").onclick=()=>{
  const 순=["auto","row","col","grid"];
  C.layout=순[(순.indexOf(C.layout)+1)%순.length]; 그리기(); 기억();
};
$("cmpZoom").onclick=확대풀기;
function 전체화면(){
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen().catch(()=>{});
}
$("cmpFull").onclick=전체화면;
$("cmpClose").onclick=close;
$("cmpHelp").onclick=()=>{
  const k=(a,b)=>`<span>${a.split(" ").map(x=>/^[·~/]$/.test(x)?x:`<kbd>${x}</kbd>`).join(" ")}</span><i>${b}</i>`;
  appAlert(`<div class="cmpKeys">
    ${k("Space","재생 / 멈춤 (누른 채 끌면 화면 옮기기)")}${k("D · F","한 장씩 (Shift 10장)")}
    ${k("← · →","1초씩 (Shift 5초)")}${k("Enter","전체화면")}
    ${k("↑ · ↓","앞 · 뒤 이음매로")}${k("Home · End","맨 앞 · 맨 뒤")}
    ${k("J · L","느리게 · 빠르게")}${k("R","반복 재생")}
    ${k("I · O · X","구간 시작 · 끝 · 해제")}${k("1 ~ 4","그 칸만 크게 · 겹쳐 볼 때는 맨 위로")}
    ${k("Shift 1 ~ 4","겹쳐 볼 때 그 영상 끄고 켜기")}${k("H","고른 영상 끄고 켜기 (겹쳐 볼 때)")}
    ${k(", · .","고른 영상을 한 장 앞당기기 · 늦추기")}${k("Q","다음 영상 고르기 · 겹쳐 볼 때는 맨 위로")}
    ${k("Tab","칸마다 영상 정보 보기 / 닫기")}${k("E","영상으로 내보내기")}
    ${k("V","나란히 → 겹쳐 보기 → 차이")}${k("S","고른 영상의 소리 켜기 / 끄기")}
    ${k("M","전체 소리 끄기 / 켜기")}${k("Ctrl V","복사한 파일 · 영상 주소 넣기")}
    ${k("+ · - · \\","타임라인 넓게 · 좁게 · 맞춤")}${k("Z","화면 확대 풀기")}
    ${k("Delete","고른 영상 빼기")}
    </div>
    <div style="margin-top:14px; font-size:12px; color:var(--muted); line-height:1.8; text-align:left">
    · <b>겹쳐 보기</b>는 오른쪽 위 <b>[겹친 순서]</b> 대로 쌓습니다 — 위 영상을 <b>50%</b> 로 비쳐 보거나, <b>100%</b> 로 덮고 순서를 바꿔 가며 봅니다<br>
    · <b>차이</b>는 같은 곳을 까맣게 지우고 달라진 곳만 보여줍니다<br>
    · 소리는 칸마다 <b>🔊 / 🔇</b> 단추로 따로 켜고 끕니다 — 여러 칸을 함께 켜 둘 수 있습니다<br>
    · 영상 화면에서 <b>휠</b>을 돌리면 모든 칸이 같은 자리를 함께 확대합니다 (끌어서 옮기기 · 더블클릭으로 풀기)<br>
    · 타임라인의 <b>영상 막대를 끌면</b> 시작 시점이 밀립니다 — 다른 막대와 재생 머리에 달라붙고, Alt 를 누르면 붙지 않습니다<br>
    · 타임라인에서 <b>Ctrl+휠</b> 로 넓히고 좁힙니다</div>`,"비교 재생 단축키");
};

/* ------------------------------ 글쇠 · 붙여넣기 · 끌어다 놓기 ------------------------------
   ★ 창(window)에서 가장 먼저 받아 뒤쪽 화면으로 새지 않게 막는다.
     안 그러면 여기서 누른 Space 가 뒤의 재생기를 돌리고, Ctrl+V 가 대기열에 링크를 넣는다.
   ★ 글쇠는 e.key 가 아니라 e.code 로 본다 — 한글 입력 상태에서는 J 가 'ㅓ' 로 들어온다. */
/* 자리(code)를 알려주지 않는 입력(화상 키보드 · 원격 조작)은 글자(key)로 짐작한다 */
function 글쇠자리(e){
  if(e.code) return e.code;
  const k=String(e.key||"");
  if(k===" ") return "Space";
  if(/^[a-z]$/i.test(k)) return "Key"+k.toUpperCase();
  if(/^[0-9]$/.test(k)) return "Digit"+k;
  return ({",":"Comma",".":"Period","+":"Equal","=":"Equal","-":"Minus","\\":"Backslash","`":"Backquote"})[k]||k;
}
const 딴창=()=>["dlg","guide","twinDlg"].some(id=>{ const el=$(id); return el && el.classList.contains("on"); });
window.addEventListener("keydown",e=>{
  if(!켜짐() || 딴창()) return;
  e.stopPropagation();
  const tag=(e.target&&e.target.tagName)||"";
  if(tag==="INPUT"&&e.target.type!=="range" || tag==="TEXTAREA") return;
  const c=글쇠자리(e), sh=e.shiftKey, ct=e.ctrlKey||e.metaKey;
  if(ct) return;                                              // Ctrl+V 등은 그대로 둔다
  /* ★ 12/28 글쇠를 본 화면과 맞췄다 — D · F 한 장씩, ← → 1초씩 (예전에는 ← → 가 한 장, F 가 전체화면이었다).
     Space 는 뗄 때 재생한다: 확대한 화면을 Space 를 누른 채 끌어 옮기려다 재생이 자꾸 걸렸다.
     누른 채 마우스를 눌렀거나 오래(0.35초) 누르고 있었으면 '옮기려던 것' 으로 보고 재생하지 않는다. */
  if(c==="Space"){ e.preventDefault(); if(!e.repeat && !_띄움){ _띄움={t:performance.now(), 끌음:false}; root.classList.add("hand"); } return; }
  const 장=sh?10:1, 초=sh?5:1;
  const 일={
    KeyK:toggle,
    KeyD:()=>걸음(-장), KeyF:()=>걸음(장),
    ArrowLeft:()=>초걸음(-초), ArrowRight:()=>초걸음(초),
    ArrowUp:()=>이음매로(-1), ArrowDown:()=>이음매로(1),
    Home:()=>$("cmpHome").onclick(), End:()=>$("cmpEnd").onclick(),
    KeyJ:()=>속도옮기기(-1), KeyL:()=>{ 속도옮기기(C.playing?1:0); play(); },
    KeyR:반복, KeyI:()=>구간("in"), KeyO:()=>구간("out"), KeyX:()=>구간("clr"),
    Comma:()=>밀기(C.sel,sh?-10:-1), Period:()=>밀기(C.sel,sh?10:1),
    KeyS:()=>C.sel&&소리고르기(C.sel), KeyM:()=>$("cmpMute").onclick(),
    KeyV:()=>보기바꿈(), KeyZ:확대풀기, Enter:전체화면, NumpadEnter:전체화면,
    Equal:()=>줄확대(1.5), NumpadAdd:()=>줄확대(1.5), Minus:()=>줄확대(1/1.5), NumpadSubtract:()=>줄확대(1/1.5),
    Backslash:줄맞춤,
    Tab:()=>정보(), KeyE:내보내기,
    KeyQ:()=>{
      /* 겹쳐 볼 때는 보이는 영상을 차례로 맨 위에 올린다 — 100% 로 놓고 A · B 를 번갈아 볼 때 */
      if(겹침()){
        const l=C.items.filter(x=>!x.hide); if(!l.length) return;
        return 맨위로(l[(l.indexOf(맨위())+(sh?l.length-1:1))%l.length]);
      }
      if(C.items.length) 고름(C.items[(C.items.indexOf(C.sel)+(sh?C.items.length-1:1))%C.items.length]);
    },
    KeyH:()=>{ if(겹침()) 보이기(C.sel); },
    Delete:()=>C.sel&&빼기(C.sel),
    Digit0:()=>{ C.solo=null; 그리기(); }, Backquote:()=>{ C.solo=null; 그리기(); },
    Escape:()=>{
      if(document.fullscreenElement) return void document.exitFullscreen().catch(()=>{});
      if(C.solo){ C.solo=null; return 그리기(); }
      close();
    },
  };
  const m=c.match(/^(?:Digit|Numpad)([1-4])$/);
  if(m){
    e.preventDefault(); const it=C.items[+m[1]-1]; if(!it) return;
    if(겹침()) return void(sh ? 보이기(it) : 맨위로(it));
    크게(it); return;
  }
  if(일[c]){ e.preventDefault(); 일[c](); }
},true);
let _띄움=null;
const 띄움끝=()=>{ _띄움=null; root.classList.remove("hand"); };
window.addEventListener("keyup",e=>{
  if(!켜짐() || 딴창()){ if(_띄움) 띄움끝(); return; }
  e.stopPropagation();
  if(글쇠자리(e)!=="Space" || !_띄움) return;
  const 재생=!_띄움.끌음 && performance.now()-_띄움.t<350;
  띄움끝(); if(재생) toggle();
},true);
window.addEventListener("mousedown",()=>{ if(_띄움) _띄움.끌음=true; },true);
window.addEventListener("blur",()=>{ if(_띄움) 띄움끝(); });
window.addEventListener("paste",e=>{
  if(!켜짐() || 딴창()) return;
  const tag=(document.activeElement||{}).tagName;
  if(tag==="INPUT"||tag==="TEXTAREA") return;
  e.preventDefault(); e.stopPropagation();
  붙여넣기(e);
},true);
let _hot=0;
["dragenter","dragover"].forEach(ev=>window.addEventListener(ev,e=>{
  if(!켜짐() || 딴창()) return;
  e.preventDefault(); e.stopPropagation();
  if(e.dataTransfer) e.dataTransfer.dropEffect="copy";
  root.classList.add("hot"); clearTimeout(_hot);
  _hot=setTimeout(()=>root.classList.remove("hot"),180);
},true));
window.addEventListener("drop",e=>{
  if(!켜짐() || 딴창()) return;
  e.preventDefault(); e.stopPropagation();
  root.classList.remove("hot");
  const dt=e.dataTransfer; if(!dt) return;
  const fs_=파일들(dt.files);
  if(fs_.length){ addFiles(fs_); return; }
  const 글=dt.getData("text/uri-list")||dt.getData("text/plain")||"";
  if(!addText(글)) toast("영상 파일이나 영상 주소를 놓아주세요");
},true);

/* ------------------------------ 열고 닫기 · 기억 ------------------------------ */
/* 넣어둔 영상과 밀어둔 시점을 기억해 둔다 — 다음에 열면 보던 그대로 이어진다.
   (컴퓨터에 있는 파일만이다. 주소 그대로 튼 영상은 다시 넣어야 한다) */
function 기억(){
  try{
    localStorage.setItem("cg_cmp",JSON.stringify({ pxs:C.pxs, layout:C.layout, view:C.view,
      alpha:C.alpha, lyMin:C.lyMin,
      items:C.items.filter(it=>it.path && it.state==="ready")
        .map(it=>({path:it.path, name:it.name, off:it.off, snd:it.snd, z:it.z, hide:it.hide})) }));
  }catch(e){}
}
async function 되살리기(){
  if(C.restored) return; C.restored=true;
  if(!IS_EL) return;
  let s=null; try{ s=JSON.parse(localStorage.getItem("cg_cmp")||"null"); }catch(e){}
  if(!s) return;
  if(s.pxs>0) C.pxs=s.pxs;
  if(배치이름[s.layout]) C.layout=s.layout;
  if(보기이름[s.view]) C.view=s.view;
  if(s.alpha) C.alpha=s.alpha>=1?1:0.5;
  C.lyMin=!!s.lyMin;
  const list=(s.items||[]).slice(0,MAX);
  let 있다=[]; try{ 있다=await CG.filesExist(list.map(x=>x.path)); }catch(e){}
  list.forEach((x,i)=>{ if(있다[i]) addPath(x.path,{name:x.name, off:x.off||0, snd:x.snd,
    z:typeof x.z==="number"?x.z:undefined, hide:!!x.hide}); });
  줄그리기();
}
function open(){
  if(켜짐()) return;
  /* 뒤쪽 재생기가 돌고 있으면 소리가 겹친다 */
  try{ if(typeof pv!=="undefined" && pv && !pv.paused) pv.pause(); }catch(e){}
  root.classList.add("on");
  그리기(); 소리맞추기();
  되살리기();
  _전=performance.now(); requestAnimationFrame(돌기);
}
function close(){
  pause();
  root.classList.remove("on");
}
$("openCmp").onclick=open;
그리기();

/* 시험과 다른 칸에서 쓸 수 있게 */
window.CMP={ C, open, close, addPath, addUrl, addText, play, pause, seek, total, tc,
  step:걸음, nudge:밀기, setOff:밀어두기, remove:빼기, solo:크게, fit:줄맞춤,
  view:보기바꿈, sound:소리고르기, info:정보, exportNow:내보내기실행,
  toTop:맨위로, eye:보이기, layer:층옮기기, alpha:비침, layers:층 };
})();
