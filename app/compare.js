/* =========================================================================
   비교 재생 — 내 영상 A · B 버전을 나란히 놓고 함께 재생한다 (최대 4개)
   -------------------------------------------------------------------------
   레퍼런스를 모으는 칸이 아니라 '내가 만든 영상을 검수하는' 칸이다.
   그래서 컷을 뽑지도, 기록에 남기지도 않는다 — 넣으면 곧바로 재생된다.

     넣는 법     · 파일을 끌어다 놓는다 (칸 위에 놓으면 그 칸만 바꾼다)
                 · Ctrl+V — 복사한 파일 · 영상 주소 · 웹페이지 주소
     맞추는 법   · 아래 타임라인에서 영상 막대를 좌우로 끌면 시작 시점이 밀린다
                   (다른 막대의 앞뒤 · 재생 머리에 달라붙는다, Alt 를 누르면 안 붙는다)
     보는 법     · 한 칸에서 휠로 확대하면 모든 칸이 같은 자리를 함께 확대한다
                 · 1~4 로 한 칸만 크게 — 같은 자리에서 A/B 를 번갈아 볼 때 쓴다

   ★ 재생을 어떻게 맞추는가.
     영상마다 따로 재생시키면 몇 초 만에 한두 장씩 어긋난다. 그래서 소리가
     나는 영상 하나를 '기준' 으로 삼아 그 시각을 타임라인의 시각으로 쓰고,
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
const 색=["#ffd400","#5eb8ff","#f871a0","#4ade80"];
const 글자=["A","B","C","D"];
const 속도들=[0.25,0.5,1,1.5,2,4];
const 머리칸=320, 눈금높이=26, 줄높이=38;

/* ------------------------------ 모양 ------------------------------ */
const css=`
#cmp{display:none; position:fixed; inset:0; z-index:445; background:#0c0e12;
  flex-direction:column; overflow:hidden; user-select:none}
#cmp.on{display:flex}
.cmpTop{display:flex; align-items:baseline; gap:12px; padding:13px 20px 11px;
  border-bottom:1px solid var(--border); flex-shrink:0}
.cmpTitle{font-size:17px; font-weight:700}
.cmpTitle::first-letter{color:#5eb8ff}
.cmpSub{font-size:12px; color:var(--muted)}
.cmpTopBtns{margin-left:auto; display:flex; gap:6px}
.cmpStage{flex:1; min-height:0; display:grid; gap:3px; padding:3px; background:#000; position:relative}
.cmpPane{position:relative; overflow:hidden; background:#07080a; min-width:0; min-height:0;
  outline:1px solid #1d2129; cursor:default}
.cmpPane.sel{outline:2px solid var(--c); outline-offset:-2px}
.cmpPane.zoomed{cursor:grab}
.cmpPane.zoomed:active{cursor:grabbing}
.cmpPane video{position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
  transform-origin:50% 50%; pointer-events:none; background:#000}
.cmpPane.out video{opacity:.18}
.cmpStage.solo .cmpPane:not(.solo){display:none}
.cmpTag{position:absolute; left:8px; top:8px; display:flex; align-items:center; gap:7px;
  max-width:60%; background:rgba(0,0,0,.62); border-radius:7px; padding:4px 9px 4px 4px;
  font-size:11.5px; color:#dfe3ec; pointer-events:none; z-index:2}
.cmpChip{flex-shrink:0; width:20px; height:20px; border-radius:5px; background:var(--c);
  color:#111; font-weight:800; font-size:12px; display:flex; align-items:center; justify-content:center}
.cmpTag .nm{white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.cmpInfo{position:absolute; right:8px; top:8px; text-align:right; pointer-events:none; z-index:2;
  background:rgba(0,0,0,.62); border-radius:7px; padding:4px 9px; font-size:11px; color:#aeb5c4;
  font-variant-numeric:tabular-nums; line-height:1.5}
.cmpInfo b{color:#fff; font-size:12.5px; font-weight:600}
.cmpPaneBtns{position:absolute; left:8px; bottom:8px; display:flex; gap:5px; z-index:3; opacity:0;
  transition:opacity .12s}
.cmpPane:hover .cmpPaneBtns,.cmpPane.aud .cmpPaneBtns{opacity:1}
.cmpPaneBtns button{background:rgba(0,0,0,.66); border:1px solid #3a4150; color:#c9cfdb;
  border-radius:6px; padding:4px 8px; font-size:11px; font-family:inherit; cursor:pointer}
.cmpPaneBtns button:hover{color:#fff; border-color:#5c6478}
.cmpPane:not(:hover) .cmpPaneBtns button:not(.on){display:none}
.cmpPaneBtns button.on{color:var(--c); border-color:var(--c)}
.cmpMsg{position:absolute; inset:0; display:none; flex-direction:column; align-items:center;
  justify-content:center; gap:10px; text-align:center; padding:20px; z-index:1;
  font-size:13px; color:#c9cfdb; background:rgba(7,8,10,.86); line-height:1.6; white-space:pre-line}
.cmpPane.busy .cmpMsg,.cmpPane.err .cmpMsg{display:flex}
.cmpPane.err .cmpMsg{color:#f2a8a8}
.cmpMsgBar{width:min(260px,60%); height:5px; border-radius:99px; background:#262b35; overflow:hidden}
.cmpMsgBar i{display:block; height:100%; width:0; background:var(--c)}
.cmpPane.err .cmpMsgBar{display:none}
.cmpOutNote{position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); display:none;
  font-size:12px; color:#7c8496; pointer-events:none; z-index:1}
.cmpPane.out .cmpOutNote{display:block}
.cmpEmpty{grid-column:1/-1; grid-row:1/-1; display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:14px; border:2px dashed #2f3541; border-radius:14px; margin:26px;
  color:var(--muted); font-size:13.5px; line-height:1.9; text-align:center; background:#0c0e12}
.cmpEmpty b{color:var(--fg)}
.cmpEmpty .big{font-size:19px; font-weight:700; color:var(--fg)}
.cmpEmpty kbd,.cmpKeys kbd{background:#262b35; border:1px solid #3a4150; border-radius:5px;
  padding:1px 6px; font-family:inherit; font-size:11.5px; color:#dfe3ec}
#cmp.hot .cmpStage::after{content:"여기에 놓으세요 — 칸 위에 놓으면 그 칸만 바꿉니다";
  position:absolute; inset:8px; border:2px dashed #5eb8ff; border-radius:12px; z-index:9;
  display:flex; align-items:flex-end; justify-content:center; padding-bottom:18px;
  font-size:13px; color:#5eb8ff; background:rgba(94,184,255,.07); pointer-events:none}

.cmpBar{display:flex; align-items:center; gap:7px; padding:8px 14px; flex-shrink:0;
  background:var(--panel); border-top:1px solid var(--border); border-bottom:1px solid var(--border)}
.cmpBar .cb{background:var(--panel2); border:1px solid var(--border); color:var(--fg);
  border-radius:7px; height:30px; min-width:32px; padding:0 9px; font-size:12.5px;
  font-family:inherit; cursor:pointer; white-space:nowrap}
.cmpBar .cb:hover{border-color:#5c6478}
.cmpBar .cb.on{border-color:var(--accent); color:var(--accent)}
.cmpBar .cb.play{min-width:46px; background:var(--accent); color:#111; border-color:var(--accent); font-weight:700}
.cmpBar select.cb{padding:0 5px}
.cmpBar .gap{width:1px; height:20px; background:var(--border); margin:0 5px}
#cmpTC{font-variant-numeric:tabular-nums; font-size:17px; font-weight:700; letter-spacing:.4px;
  margin:0 4px 0 8px; min-width:118px}
#cmpTotal{font-variant-numeric:tabular-nums; font-size:12px; color:var(--muted); min-width:96px}
#cmpRangeTxt{font-size:11.5px; color:#5eb8ff; font-variant-numeric:tabular-nums}
.cmpBar .sp{flex:1}
#cmpVol{width:90px; accent-color:var(--accent)}

.cmpTL{display:flex; flex-shrink:0; background:#101318; position:relative}
.cmpTLHead{width:${머리칸}px; flex-shrink:0; border-right:1px solid var(--border)}
.cmpCorner{height:${눈금높이}px; display:flex; align-items:center; gap:4px; padding:0 8px;
  border-bottom:1px solid var(--border); font-size:11px; color:var(--muted)}
.cmpCorner .mini{padding:2px 8px; font-size:11px}
.cmpCorner span{flex:1}
.cmpTH{height:${줄높이}px; display:flex; align-items:center; gap:6px; padding:0 8px;
  border-bottom:1px solid #1b1f27; font-size:11.5px; cursor:pointer}
.cmpTH.sel{background:#181c24}
.cmpTH .nm{flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#c9cfdb}
.cmpTH .off{font-variant-numeric:tabular-nums; color:var(--muted); min-width:52px; text-align:center;
  font-size:11px}
.cmpTH .off.moved{color:var(--c)}
.cmpTH button{background:none; border:1px solid transparent; color:var(--muted); border-radius:5px;
  padding:2px 5px; font-size:11px; font-family:inherit; cursor:pointer; line-height:1.2}
.cmpTH button:hover{border-color:#3a4150; color:var(--fg)}
.cmpTH button.on{color:var(--c)}
.cmpTLScroll{flex:1; min-width:0; overflow-x:auto; overflow-y:hidden; position:relative}
.cmpTLInner{position:relative; min-width:100%}
#cmpRuler{position:sticky; left:0; display:block; height:${눈금높이}px; cursor:ew-resize;
  border-bottom:1px solid var(--border)}
.cmpTrack{height:${줄높이}px; position:relative; border-bottom:1px solid #1b1f27; cursor:ew-resize}
.cmpTrack.sel{background:#141820}
.cmpClip{position:absolute; top:4px; bottom:4px; border-radius:6px; cursor:grab; overflow:hidden;
  background:color-mix(in srgb, var(--c) 26%, #14171d); border:1px solid var(--c);
  display:flex; align-items:center; padding:0 9px; font-size:11px; color:#eef1f6; white-space:nowrap}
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
      <button class="mini" id="cmpLayout" title="칸을 어떻게 늘어놓을지"></button>
      <button class="mini" id="cmpZoom" title="확대해 둔 화면을 원래 크기로 (Z)">화면 100%</button>
      <button class="mini" id="cmpHelp" title="단축키 보기">⌨ 단축키</button>
      <button class="mini" id="cmpFull" title="전체화면 (F)">⛶ 전체화면</button>
      <button class="mini" id="cmpClose" title="닫기 (Esc)">✕ 닫기 <span style="opacity:.6">Esc</span></button>
    </span>
  </div>
  <div class="cmpStage" id="cmpStage"></div>
  <div class="cmpBar">
    <button class="cb" id="cmpHome" title="맨 앞으로 (Home)">⏮</button>
    <button class="cb" id="cmpPrev" title="한 장 뒤로 (←)">◀</button>
    <button class="cb play" id="cmpPlay" title="재생 / 멈춤 (Space)">▶</button>
    <button class="cb" id="cmpNext" title="한 장 앞으로 (→)">▶</button>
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
    <button class="cb" id="cmpMute" title="소리 끄기 / 켜기 (M)">🔊</button>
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
  pxs:60, sel:null, audio:null, solo:null, muted:false, vol:1,
  layout:"auto", z:{s:1,x:0,y:0}, seq:0, restored:false };
const 켜짐=()=>root.classList.contains("on");
const 준비된=()=>C.items.filter(it=>it.state==="ready");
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
    w:0, h:0, state:"busy", msg:"여는 중...", pct:null, dead:false, tried:false, pend:null, lastJump:0 };
  const pane=document.createElement("div"); pane.className="cmpPane busy";
  pane.innerHTML=`<video playsinline preload="auto"></video>
    <div class="cmpTag"><span class="cmpChip"></span><span class="nm"></span></div>
    <div class="cmpInfo"><b></b><br><span></span></div>
    <div class="cmpOutNote">— 이 시점에는 영상이 없습니다 —</div>
    <div class="cmpMsg"><div class="t"></div><div class="cmpMsgBar"><i></i></div></div>
    <div class="cmpPaneBtns">
      <button class="au" title="이 영상의 소리를 듣기 (S)">🔊 소리</button>
      <button class="so" title="이 칸만 크게 보기 (숫자 글쇠)">⛶ 크게</button>
      <button class="rm" title="이 영상 빼기 (Delete)">✕ 빼기</button>
    </div>`;
  it.pane=pane; it.v=pane.querySelector("video");
  const v=it.v;
  v.addEventListener("loadedmetadata",()=>{
    if(it.dead) return;
    /* 소리는 나는데 그림이 없다 — 크롬이 풀지 못하는 형식이다 (HEVC · ProRes 등) */
    if(!v.videoWidth && it.path && IS_EL && !it.tried){ 사본만들기(it); return; }
    if(isFinite(v.duration) && v.duration>0) it.dur=v.duration;
    if(!it.w){ it.w=v.videoWidth; it.h=v.videoHeight; }
    it.state="ready"; it.msg="";
    그리기(); seek(C.T); 기억();
  });
  v.addEventListener("error",()=>{
    if(it.dead || it.state==="err") return;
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
  return it;
}
/* at 이 있으면 그 칸을 바꾼다 (밀어둔 시점은 물려받는다 — 새로 뽑은 B 버전을 갈아 끼울 때) */
function 놓기(it,at){
  if(at && C.items.includes(at)){
    it.off=at.off;
    const i=C.items.indexOf(at);
    if(C.sel===at) C.sel=it; if(C.audio===at) C.audio=it; if(C.solo===at) C.solo=it;
    치우기(at); C.items[i]=it;
  }else C.items.push(it);
  if(!C.sel) C.sel=it;
  if(!C.audio) C.audio=it;
  그리기();
}
function 치우기(it){
  it.dead=true;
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
  if(C.audio===it) C.audio=C.items[0]||null;
  if(C.solo===it) C.solo=null;
  그리기(); seek(Math.min(C.T,total())); 기억();
}
function 일하는중(it,msg,pct){
  if(it.dead) return;
  it.state="busy"; it.msg=msg; it.pct=(typeof pct==="number")?pct:null; 칸칠하기(it);
}
function 실패(it,msg){
  if(it.dead) return;
  it.state="err"; it.msg=msg; 그리기();
}
function 틀기(it,src){
  if(it.dead) return;
  일하는중(it,"여는 중...");
  it.v.src=src; it.v.load();
}
const 꽉참=()=>{ toast(`한 번에 ${MAX}개까지 비교할 수 있습니다 — 바꿀 칸 위에 놓아주세요`); return true; };

/* 컴퓨터에 있는 파일 */
async function addPath(p,opt){
  opt=opt||{};
  if(!opt.at && C.items.length>=MAX) return 꽉참();
  const it=새칸(opt.name||String(p).split(/[\\/]/).pop());
  it.path=p; if(opt.off) it.off=opt.off;
  놓기(it,opt.at);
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
/* 파일 여러 개 — 하나만 칸 위에 놓았으면 그 칸을 바꾸고, 아니면 빈자리에 채운다 */
function addFiles(list,at){
  let 넣음=0, 거름=0;
  const 하나=list.length===1 ? at : null;
  for(const x of list){
    if(영상아님(x.name)){ 거름++; continue; }
    if(!하나 && C.items.length>=MAX){ 꽉참(); break; }
    if(x.path && IS_EL) addPath(x.path,{at:하나});
    else if(x.file && x.file.size) addBlob(x.file,{at:하나});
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
function addText(t,at){
  const 줄=String(t||"").split(/[\r\n]+/).map(s=>s.trim().replace(/^"|"$/g,"")).filter(Boolean);
  let n=0;
  for(const s of 줄){
    const 하나=줄.length===1?at:null;
    if(/^(https?|blob):/i.test(s)){ addUrl(s,{at:하나}); n++; }
    else if(IS_EL && /^([a-z]:[\\/]|\\\\)/i.test(s) && !영상아님(s)){ addPath(s,{at:하나}); n++; }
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
  const at=C.items.length>=MAX ? C.sel : null;      // 꽉 찼으면 고른 칸을 바꾼다
  if(fs_.some(x=>x.path || (x.file.type||"").startsWith("video"))) return addFiles(fs_,at);
  if(addText(글,at)) return;
  const u=꼬리표속주소(꼬리);
  if(u && addText(u,at)) return;
  /* 탐색기에서 복사한 파일 — 화면 쪽이 위치를 못 받았으면 프로그램 쪽에 물어본다 */
  if(IS_EL && CG.clipFile){
    let p=""; try{ p=await CG.clipFile(); }catch(x){}
    if(p){ if(영상아님(p)) return toast("영상 파일이 아닙니다"); return addPath(p,{at}); }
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
function 격자(n){
  if(C.solo) return [1,1];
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
        한 번에 <b>${MAX}개</b>까지 나란히 놓고 함께 재생합니다</div>
        <button class="mini" style="padding:9px 18px; font-size:13px">📂 영상 파일 고르기</button>`;
      em.querySelector("button").onclick=고르기;
      stage.replaceChildren(em);
    }
  }
  C.items.forEach(칸칠하기);
  $("cmpLayout").textContent="배치 · "+배치이름[C.layout];
  $("cmpAdd").style.display=n>=MAX?"none":"";
  머리그리기(); 줄그리기(); 시각칠하기();
}
function 칸칠하기(it){
  const i=C.items.indexOf(it), p=it.pane;
  if(i<0) return;
  p.style.setProperty("--c",색[i]);
  p.className="cmpPane"+(it.state==="busy"?" busy":"")+(it.state==="err"?" err":"")
    +(C.sel===it?" sel":"")+(C.solo===it?" solo":"")+(C.audio===it?" aud":"")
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
  au.classList.toggle("on",C.audio===it);
  au.textContent=C.audio===it ? (C.muted?"🔇 소리 꺼짐":"🔊 소리 나는 중") : "🔈 이 소리 듣기";
  p.querySelector(".so").textContent=C.solo===it?"◫ 나란히":"⛶ 크게";
  it.v.style.transform=C.z.s>1?`translate(${C.z.x*100}%,${C.z.y*100}%) scale(${C.z.s})`:"";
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
      <button class="a${C.audio===it?" on":""}" title="이 영상의 소리 듣기">${C.audio===it?"🔊":"🔈"}</button>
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
  g.fillStyle="#12151b"; g.fillRect(0,0,W,H);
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
      g.fillStyle=글씨?"#5c6478":"#2c323d"; g.fillRect(x,H-h,1,h);
      if(글씨){ g.fillStyle="#9aa3b5";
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
    it.pane.querySelector(".cmpInfo b").textContent=tc(clamp(local,0,it.dur),it.fps);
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
    it.v.muted=C.muted || C.audio!==it;
    it.v.volume=C.vol;
  }
  $("cmpMute").textContent=C.muted?"🔇":"🔊";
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
/* 기준 영상 — 소리 나는 영상이 지금 돌고 있으면 그것, 아니면 돌고 있는 아무 영상 */
function 기준(){
  const 도는=it=>it && it.state==="ready" && !it.v.paused && !it.v.seeking && it.v.readyState>=3
    && C.T-it.off>=0 && C.T-it.off<it.dur-0.06;
  return 도는(C.audio) ? C.audio : 준비된().find(도는)||null;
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
  if(C.audio===it) C.muted=!C.muted; else{ C.audio=it; C.muted=false; }
  소리맞추기(); C.items.forEach(칸칠하기); 머리그리기();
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
  const it=C.items.find(x=>x.pane===p); if(it) 고름(it);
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
  const it=C.items.find(x=>x.pane===p); if(it) 크게(it);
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
$("cmpMute").onclick=()=>{ C.muted=!C.muted; 소리맞추기(); C.items.forEach(칸칠하기); };
$("cmpVol").oninput=()=>{ C.vol=parseFloat($("cmpVol").value); if(C.vol>0) C.muted=false; 소리맞추기(); };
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
    ${k("Space","재생 / 멈춤")}${k("← · →","한 장씩 (Shift 10장 · Ctrl 1초)")}
    ${k("↑ · ↓","앞 · 뒤 이음매로")}${k("Home · End","맨 앞 · 맨 뒤")}
    ${k("J · L","느리게 · 빠르게")}${k("R","반복 재생")}
    ${k("I · O · X","구간 시작 · 끝 · 해제")}${k("1 ~ 4","그 칸만 크게 (다시 누르면 나란히)")}
    ${k(", · .","고른 영상을 한 장 앞당기기 · 늦추기")}${k("Tab","다음 영상 고르기")}
    ${k("S","고른 영상의 소리 듣기")}${k("M","소리 끄기")}
    ${k("+ · - · \\","타임라인 넓게 · 좁게 · 맞춤")}${k("Z","화면 확대 풀기")}
    ${k("F","전체화면")}${k("Delete","고른 영상 빼기")}
    </div>
    <div style="margin-top:14px; font-size:12px; color:var(--muted); line-height:1.8; text-align:left">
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
  if(ct && c!=="ArrowLeft" && c!=="ArrowRight") return;      // Ctrl+V 등은 그대로 둔다
  const 장=sh?10:ct?Math.round(fpsM()):1;
  const 일={
    Space:toggle, KeyK:toggle,
    ArrowLeft:()=>걸음(-장), ArrowRight:()=>걸음(장),
    ArrowUp:()=>이음매로(-1), ArrowDown:()=>이음매로(1),
    Home:()=>$("cmpHome").onclick(), End:()=>$("cmpEnd").onclick(),
    KeyJ:()=>속도옮기기(-1), KeyL:()=>{ 속도옮기기(C.playing?1:0); play(); },
    KeyR:반복, KeyI:()=>구간("in"), KeyO:()=>구간("out"), KeyX:()=>구간("clr"),
    Comma:()=>밀기(C.sel,sh?-10:-1), Period:()=>밀기(C.sel,sh?10:1),
    KeyS:()=>C.sel&&소리고르기(C.sel), KeyM:()=>$("cmpMute").onclick(),
    KeyZ:확대풀기, KeyF:전체화면,
    Equal:()=>줄확대(1.5), NumpadAdd:()=>줄확대(1.5), Minus:()=>줄확대(1/1.5), NumpadSubtract:()=>줄확대(1/1.5),
    Backslash:줄맞춤,
    Tab:()=>{ if(C.items.length) 고름(C.items[(C.items.indexOf(C.sel)+(sh?C.items.length-1:1))%C.items.length]); },
    Delete:()=>C.sel&&빼기(C.sel),
    Digit0:()=>{ C.solo=null; 그리기(); }, Backquote:()=>{ C.solo=null; 그리기(); },
    Escape:()=>{
      if(document.fullscreenElement) return void document.exitFullscreen().catch(()=>{});
      if(C.solo){ C.solo=null; return 그리기(); }
      close();
    },
  };
  const m=c.match(/^(?:Digit|Numpad)([1-4])$/);
  if(m){ e.preventDefault(); const it=C.items[+m[1]-1]; if(it) 크게(it); return; }
  if(일[c]){ e.preventDefault(); 일[c](); }
},true);
window.addEventListener("keyup",e=>{ if(켜짐() && !딴창()) e.stopPropagation(); },true);
window.addEventListener("paste",e=>{
  if(!켜짐() || 딴창()) return;
  const tag=(document.activeElement||{}).tagName;
  if(tag==="INPUT"||tag==="TEXTAREA") return;
  e.preventDefault(); e.stopPropagation();
  붙여넣기(e);
},true);
let _hot=0;
const 놓을칸=e=>{ const p=e.target&&e.target.closest&&e.target.closest(".cmpPane");
  return p ? C.items.find(x=>x.pane===p)||null : null; };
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
  /* 꽉 찼을 때 칸 밖에 놓으면 고른 칸을 바꾼다 */
  const at=놓을칸(e) || (C.items.length>=MAX ? C.sel : null);
  const fs_=파일들(dt.files);
  if(fs_.length){ addFiles(fs_,at); return; }
  const 글=dt.getData("text/uri-list")||dt.getData("text/plain")||"";
  if(!addText(글,at)) toast("영상 파일이나 영상 주소를 놓아주세요");
},true);

/* ------------------------------ 열고 닫기 · 기억 ------------------------------ */
/* 넣어둔 영상과 밀어둔 시점을 기억해 둔다 — 다음에 열면 보던 그대로 이어진다.
   (컴퓨터에 있는 파일만이다. 주소 그대로 튼 영상은 다시 넣어야 한다) */
function 기억(){
  try{
    localStorage.setItem("cg_cmp",JSON.stringify({ pxs:C.pxs, layout:C.layout,
      items:C.items.filter(it=>it.path && it.state==="ready")
        .map(it=>({path:it.path, name:it.name, off:it.off})) }));
  }catch(e){}
}
async function 되살리기(){
  if(C.restored) return; C.restored=true;
  if(!IS_EL) return;
  let s=null; try{ s=JSON.parse(localStorage.getItem("cg_cmp")||"null"); }catch(e){}
  if(!s) return;
  if(s.pxs>0) C.pxs=s.pxs;
  if(배치이름[s.layout]) C.layout=s.layout;
  const list=(s.items||[]).slice(0,MAX);
  let 있다=[]; try{ 있다=await CG.filesExist(list.map(x=>x.path)); }catch(e){}
  list.forEach((x,i)=>{ if(있다[i]) addPath(x.path,{name:x.name, off:x.off||0}); });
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
  step:걸음, nudge:밀기, setOff:밀어두기, remove:빼기, solo:크게, fit:줄맞춤 };
})();
