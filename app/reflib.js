/* ---------- REF 라이브러리 ----------
   E:\REF 에 정리해 둔 레퍼런스(전체 · 톤 · 그래픽 · 트랜지션 · 원테이크 · 광고 구조)를
   Reftown 안에서 바로 보고, 컷 추출 · 비교 재생으로 넘긴다.

   ★ 데이터 파일(00_REF 라이브러리 데이터.json)이 있는 컴퓨터에서만 단추가 보인다.
     팀원 컴퓨터처럼 그 파일이 없으면 아무것도 나타나지 않고, 앱의 다른 기능은 그대로다.
   ★ index.html 은 이 파일을 부르는 한 줄만 더했다. 화면 · 단축키 · 저장은 전부 여기서 따로 한다. */
(()=>{
if(!window.CG || !window.CG.isElectron) return;

const DATA_NAMES=["00_REF 전체 INDEX.html","00_REF 라이브러리 데이터.json"];
const DEF_PATHS=DATA_NAMES.map(n=>"E:\\REF\\"+n);
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},
          set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const tc=x=>{x=+x||0;const m=Math.floor(x/60);return m+":"+(x-m*60).toFixed(1).padStart(4,"0")};
const tcs=x=>tc(x).replace(/\.\d$/,"");
const GC={"일렉트로닉":"#7fb3d9","힙합·R&B":"#b98ad6","록·밴드":"#e2735e","팝":"#e99bbd","어쿠스틱·포크":"#d9a25f","클래식·오케스트라":"#e8c27a","앰비언트·시네마틱":"#6fc2b6","재즈·블루스":"#a0a7f0"};
const RC={"훅":"#efeeec","설정":"#c7c6c4","전개":"#a5a4a2","전환":"#dad9d7","클라이맥스":"#f9f8f6","해결":"#b6b5b3","브랜드":"#d1d0ce","엔드카드":"#8c8b89"};

let JSONPATH=null, ROOT="", D=null, A=null, AK={}, FN={}, FIDS=[];
let sec="ref", seg=0, sel={}, q="", list=[], shown=0, cur=-1, msort="st";
let sound=LS.get("reflib_snd")!=="0";
const basket=[];                       // 비교 재생에 함께 올릴 영상 (최대 4)

/* ---------- 경로 ---------- */
const SEP=()=>(JSONPATH&&JSONPATH.includes("\\"))?"\\":"/";
const absPath=rel=>{ if(!rel) return ""; if(/^([A-Za-z]:[\\/]|\\\\)/.test(rel)) return rel; let r=rel; try{ r=decodeURIComponent(rel) }catch(e){}
  return ROOT+SEP()+r.replace(/\//g,SEP()); };
/* ---------- 재생용 사본 (12/28 "작업실에 까만 화면으로 안 보이는 영상이 있다") ----------
   분석 · 컷 추출은 ffmpeg 가 해서 ProRes · DNxHD 같은 편집용 mov 도 잘 된다. 그런데 화면에 트는 것은 크롬이라 그런 형식은 그리지 못한다
   (소리만 읽혀서 오류도 없이 까맣게 나온다). 본 화면은 그때 mp4 사본을 만들어 끼웠는데 작업실에는 그 길이 없었다.
   여기에 「원본 경로 → 사본 경로」를 적어 두고, 영상을 틀 때는 늘 playPath 를 거친다. 원본은 건드리지 않는다. */
let PREV={}; try{ PREV=JSON.parse(LS.get("reflib_prev")||"{}")||{} }catch(e){ PREV={} }
const savePrev=()=>{ try{ localStorage.setItem("reflib_prev",JSON.stringify(PREV)) }catch(e){} };
const playPath=abs=>PREV[String(abs).toLowerCase()]||abs;
const fileUrl=abs=>"file:///"+String(abs).replace(/\\/g,"/").replace(/^\/+/,"").split("/")
  .map((s,i)=>i===0?s:encodeURIComponent(s)).join("/");

/* ---------- 화면 뼈대 ---------- */
const css=`
#reflib{display:none;position:fixed;inset:0;z-index:430;background:#12110f;color:var(--fg);flex-direction:column;font-size:13.5px}
#reflib.on{display:flex}
#reflib button{font-family:inherit}
#reflib .rl-top{display:flex;align-items:center;gap:10px;padding:12px 18px;border-bottom:1px solid var(--border);background:#151412;flex:none}
#reflib .rl-ttl{font-weight:800;font-size:16px;margin-right:6px;white-space:nowrap}
#reflib .rl-tabs{display:flex;gap:4px}
#reflib .rl-tab{background:var(--panel);border:1px solid var(--border);color:var(--muted);border-radius:8px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
#reflib .rl-tab b{font-weight:500;opacity:.7;margin-left:3px}
#reflib .rl-tab.on{background:var(--accent);border-color:var(--accent);color:#111}
#reflib .rl-q{flex:1;min-width:160px;max-width:420px;background:var(--panel);border:1px solid var(--border);color:var(--fg);border-radius:8px;padding:8px 11px;font:inherit}
#reflib .rl-btn{background:var(--panel2);border:1px solid var(--border);color:var(--fg);border-radius:8px;padding:7px 11px;font-size:12.5px;cursor:pointer;white-space:nowrap}
#reflib .rl-btn:hover{border-color:var(--accent)}
#reflib .rl-btn.on{background:#302f2d;border-color:var(--ok);color:var(--ok)}
#reflib .rl-btn.blue{border-color:#2d5a80;color:#9fd0ff}
#reflib .rl-btn.main{background:var(--accent);border-color:var(--accent);color:#111;font-weight:700}
#reflib .rl-btn[disabled]{opacity:.4;cursor:default}
#reflib .rl-sp{flex:1}
#reflib .rl-body{flex:1;display:flex;min-height:0}
#reflib .rl-side{width:250px;flex:none;border-right:1px solid var(--border);overflow:auto;padding:14px 14px 30px;background:#151412}
#reflib .rl-side h5{margin:14px 0 6px;font-size:11.5px;color:var(--muted);font-weight:700}
#reflib .rl-side h5:first-child{margin-top:0}
#reflib .rl-fl{display:flex;flex-wrap:wrap;gap:4px}
#reflib .rl-f{background:transparent;border:1px solid var(--border);color:var(--fg);border-radius:99px;padding:4px 9px;font-size:12px;cursor:pointer}
#reflib .rl-f i{font-style:normal;color:var(--muted);margin-left:3px;font-size:11px}
#reflib .rl-f.on{background:var(--fg);border-color:var(--fg);color:#111}#reflib .rl-f.on i{color:#444}
#reflib .rl-sel{width:100%;background:var(--panel);border:1px solid var(--border);color:var(--fg);border-radius:7px;padding:6px 8px;font:inherit;font-size:12.5px}
#reflib .rl-segs{display:flex;flex-direction:column;gap:4px}
#reflib .rl-seg{text-align:left;background:var(--panel);border:1px solid var(--border);color:var(--fg);border-radius:8px;padding:8px 10px;font-size:13px;cursor:pointer}
#reflib .rl-seg.on{border-color:var(--accent);color:var(--accent);font-weight:700}
#reflib .rl-desc{color:var(--muted);font-size:12px;line-height:1.6;margin-top:14px}
#reflib .rl-cnt{color:var(--muted);font-size:12px;margin-top:10px}
#reflib .rl-main{flex:1;overflow:auto;padding:16px 18px 60px;min-width:0}
#reflib .rl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
#reflib .rl-card{background:var(--panel);border:1px solid var(--border);border-radius:10px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column}
#reflib .rl-card:hover{border-color:#52514f}
#reflib .rl-card.cur{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
#reflib .rl-th{position:relative;aspect-ratio:16/9;background:#000;overflow:hidden}
#reflib .rl-th img,#reflib .rl-th video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
#reflib .rl-th .rl-badge{position:absolute;left:6px;top:6px;font-size:10.5px;font-weight:700;background:rgba(0,0,0,.7);color:var(--accent);padding:2px 6px;border-radius:4px}
#reflib .rl-th .rl-tm{position:absolute;right:6px;bottom:6px;font-size:10.5px;background:rgba(0,0,0,.7);color:#fff;padding:2px 6px;border-radius:4px}
#reflib .rl-th .rl-del{position:absolute;right:6px;top:6px;z-index:3;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.72);color:#fff;font-size:12px;cursor:pointer;opacity:0;transition:opacity .12s}
#reflib .rl-card:hover .rl-del{opacity:1}#reflib .rl-th .rl-del:hover{background:#b9473a}
#reflib .rl-th .rl-in{position:absolute;right:6px;top:6px;font-size:10.5px;font-weight:700;background:#5eb8ff;color:#111;padding:2px 6px;border-radius:4px}
#reflib .rl-cb{padding:8px 10px 10px;display:flex;flex-direction:column;gap:5px;min-width:0}
#reflib .rl-t{font-weight:700;font-size:13px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#reflib .rl-s{font-size:12px;color:#c9c8c6;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#reflib .rl-og{font-size:12.5px;color:var(--accent);font-weight:700;line-height:1.45}
#reflib .rl-chips{display:flex;flex-wrap:wrap;gap:3px}
#reflib .rl-chip{background:var(--panel2);border-radius:5px;padding:1px 6px;font-size:11px;color:#9fd0ff}
#reflib .rl-chip.h{color:var(--accent)}#reflib .rl-chip.g{color:var(--ok)}
#reflib .rl-more{height:40px}
#reflib .rl-empty{color:var(--muted);padding:40px 6px;font-size:14px;line-height:1.7}
#reflib .rl-btn.add{background:var(--accent);color:#141414;border-color:transparent;font-weight:700}
#reflib .rl-btn.add.big{font-size:14px;padding:10px 22px;margin-top:10px}
#reflib .rl-empty-big p.sm{font-size:12px;opacity:.8}
#reflib.dropping::after{content:"여기에 놓으면 작업실에 담깁니다";position:absolute;inset:10px;z-index:50;border:2px dashed var(--accent);border-radius:14px;
  display:flex;align-items:center;justify-content:center;font-size:16px;color:var(--accent);background:rgba(13,13,14,.82);pointer-events:none}
#reflib .rl-where{font-size:11px;font-weight:500;color:var(--muted);margin-left:8px;border:1px solid var(--border);border-radius:99px;padding:2px 8px;vertical-align:2px}
#reflib .rl-empty-big{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:60%;gap:8px;padding:40px 24px}
#reflib .rl-empty-big b{font-size:17px;color:var(--fg);font-weight:600}
#reflib .rl-empty-big p{margin:0;max-width:460px;font-size:13.5px;line-height:1.75}
#reflib .rl-top{flex-wrap:wrap;row-gap:8px}
#reflib .rl-tabs{align-items:center}
#reflib .rl-tab.flow{display:inline-flex;align-items:center;gap:6px;color:var(--fg)}
#reflib .rl-tab.flow.on{color:#111}
#reflib .rl-where{cursor:pointer;background:none;font-family:inherit}
#reflib .rl-where:hover{border-color:var(--accent);color:var(--fg)}
#reflib .rl-tab .no{font-style:normal;font-size:10.5px;font-weight:800;width:17px;height:17px;border-radius:50%;display:inline-grid;place-items:center;background:var(--panel2);border:1px solid var(--border);color:var(--muted)}
#reflib .rl-tab.on .no{background:#111;border-color:#111;color:var(--accent)}
#reflib .rl-tab.flow b{margin-left:0}
#reflib .rl-tabs .ar{font-style:normal;color:var(--muted);opacity:.55;font-size:14px;margin:0 -1px}
#reflib .rl-tabs .gap{width:1px;height:18px;background:var(--border);margin:0 8px}
#reflib .rl-tab.sub{background:transparent;border-color:transparent;font-weight:500;padding:7px 8px}
#reflib .rl-tab.sub:hover{border-color:var(--border)}
#reflib .rl-tab.sub.on{background:var(--panel2);border-color:var(--border);color:var(--fg)}
#reflib .rl-btn.ai{display:inline-flex;align-items:center;gap:7px}
#reflib .rl-btn.ai .dot{width:7px;height:7px;border-radius:50%;background:#6b6862}
#reflib .rl-btn.ai.ok .dot{background:var(--ok)}
/* 처음 쓰는 사람에게: 무엇을 하는 곳이고 다음에 무엇을 누르면 되는지 */
#reflib .rl-guide{border:1px solid var(--border);border-radius:14px;background:var(--panel);padding:16px 18px 18px;margin:0 0 18px}
#reflib .rl-guide .hd{font-size:13.5px;color:var(--muted);margin-bottom:14px;line-height:1.6}
#reflib .rl-guide .hd b{color:var(--fg);font-size:15px;margin-right:8px;letter-spacing:.02em}
#reflib .rl-gss{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#reflib .rl-gs{display:flex;gap:11px;border:1px solid var(--border);border-radius:11px;padding:13px 14px;background:var(--bg);min-width:0}
#reflib .rl-gs .no{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;border:1px solid var(--border);color:var(--muted)}
#reflib .rl-gs b{display:block;font-size:14px;margin-bottom:3px}
#reflib .rl-gs p{margin:0 0 9px;font-size:12.5px;line-height:1.6;color:var(--muted)}
#reflib .rl-gs.next{border-color:var(--accent)}
#reflib .rl-gs.next .no{background:var(--accent);border-color:var(--accent);color:#111}
#reflib .rl-gs.done .no{background:transparent;border-color:var(--ok);color:var(--ok)}
#reflib .rl-gs.done b{color:var(--muted)}
#reflib .rl-gs .state{font-size:12px;color:var(--ok)}
@media (max-width:900px){#reflib .rl-gss{grid-template-columns:1fr}}
#reflib .rl-abar{display:flex;align-items:center;gap:12px;margin:0 0 14px;font-size:12.5px;color:var(--muted)}
/* 위에 뜨는 창 (AI 연결 · 영상 고르기 · 분석 진행) */
#reflib .rl-pop{position:absolute;inset:0;z-index:60;background:rgba(0,0,0,.62);display:grid;place-items:center;padding:24px}
#reflib .rl-box{width:min(640px,100%);max-height:100%;overflow:auto;background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:22px 24px 24px}
#reflib .rl-box h3{margin:0 0 6px;font-size:17px;display:flex;align-items:center;gap:10px}
#reflib .rl-box h3 .rl-btn{margin-left:auto}
#reflib .rl-box h4{margin:22px 0 6px;font-size:13.5px}
#reflib .rl-box p{margin:0 0 12px;font-size:13px;line-height:1.7;color:var(--muted)}
#reflib .rl-box p.warn{color:#e2b866}
#reflib .rl-box ol.how{margin:0 0 14px;padding-left:20px;font-size:13px;line-height:1.8;color:var(--muted)}
#reflib .rl-aic{border:1px solid var(--border);border-radius:12px;padding:13px 14px;margin-bottom:10px;background:var(--bg)}
#reflib .rl-aic.ok{border-color:#2f5a38}
#reflib .rl-prog{position:absolute;left:18px;bottom:18px;width:340px;z-index:60;background:#1b1a18;border:1px solid #3a3936;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.55);font-size:13px}
#reflib .rl-prog .hd{display:flex;align-items:center;gap:8px;padding:11px 12px 9px 14px}
#reflib .rl-prog .hd b{font-size:13.5px}
#reflib .rl-prog .hd .tm{margin-left:auto;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
#reflib .rl-prog .dot{width:8px;height:8px;border-radius:50%;background:var(--accent);animation:rlBlink 1.2s infinite}
#reflib .rl-prog .bd{padding:0 14px 13px}
#reflib .rl-prog .nm{margin:0 0 8px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-prog .bar{height:5px;border-radius:9px;background:#2b2a28;overflow:hidden}
#reflib .rl-prog .bar i{display:block;height:100%;width:0;background:var(--accent);transition:width 1s linear}
#reflib .rl-prog .et{margin:7px 0 10px;font-size:12px;color:var(--muted)}
#reflib .rl-ansteps{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:4px}
#reflib .rl-ansteps li{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#7d7c79}
#reflib .rl-ansteps li:before{content:"";width:7px;height:7px;border-radius:50%;border:1px solid #55544f;flex:none}
#reflib .rl-ansteps li i{margin-left:auto;font-style:normal;font-size:11.5px}
#reflib .rl-ansteps li.on{color:var(--fg)}#reflib .rl-ansteps li.on:before{background:var(--accent);border-color:var(--accent)}
#reflib .rl-ansteps li.done{color:#a9a8a4}#reflib .rl-ansteps li.done:before{background:var(--ok);border-color:var(--ok)}
#reflib .rl-prog .cute{margin:0 0 10px;padding:9px 11px;border-radius:9px;background:#24231f;color:#e9e3d3;font-size:12.5px;line-height:1.5;min-height:19px}
#reflib .rl-prog .cute.in{animation:rlCute .5s ease}
@keyframes rlCute{from{opacity:0;transform:translateY(4px)}}
#reflib .rl-prog .bt{display:flex;justify-content:flex-end}
#reflib .rl-prog.mini{width:auto}#reflib .rl-prog.mini .bd{display:none}#reflib .rl-prog.mini .hd{padding:9px 10px 9px 13px}
#reflib .rl-andone{position:absolute;left:18px;bottom:18px;z-index:61;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;background:#1b1a18;border:1px solid #2f5a38;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.55);animation:rlCute .4s ease}
#reflib .rl-andone .ck{width:30px;height:30px;border-radius:50%;background:#24402a;color:var(--ok);display:grid;place-items:center;font-weight:800}
#reflib .rl-andone b{font-size:13.5px}#reflib .rl-andone p{margin:2px 0 0;font-size:12px;color:var(--muted);max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-aic.sub{border-left:4px solid var(--brand);padding-left:14px}
#reflib .rl-aic.sub .hd{align-items:center;gap:12px}
#reflib .rl-aic .lg{width:38px;height:38px;flex:none;border-radius:10px;display:grid;place-items:center;background:var(--brand)}
#reflib .rl-aic .lg svg{width:24px;height:24px;display:block}
#reflib .rl-aic .nm{display:flex;flex-direction:column;gap:2px}
#reflib .rl-aic .nm b{font-size:16px;color:#fff}
#reflib .rl-aic .nm b i{font-style:normal;font-weight:500;font-size:12px;color:var(--brand);margin-left:6px;letter-spacing:.02em}
#reflib .rl-aic .step{display:grid;grid-template-columns:22px 1fr;gap:4px 8px;margin:10px 0 0;font-size:13px;line-height:1.6;color:#d6d5d2}
#reflib .rl-aic .step>em{font-style:normal;width:20px;height:20px;border-radius:50%;background:#2b2a28;color:var(--brand);font-size:11.5px;font-weight:800;display:grid;place-items:center;margin-top:2px}
#reflib .rl-aic .step.done>em{background:#24402a;color:var(--ok)}
#reflib .rl-aic .step small{display:block;color:var(--muted);font-size:12px}
#reflib .rl-aic .cmd{display:flex;gap:6px;align-items:center;margin:6px 0 2px}
#reflib .rl-aic .cmd code{flex:1;min-width:0;background:#0d0c0b;border:1px solid var(--border);border-radius:7px;padding:7px 10px;font-size:12.5px;color:#f1efe9;white-space:nowrap;overflow:auto}
#reflib .rl-aic .mdl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}
#reflib .rl-aic .mdl .lb{grid-column:1/-1;font-size:12px;color:var(--muted)}
#reflib .rl-aic .mdb{all:unset;cursor:pointer;border:1px solid var(--border);border-radius:9px;padding:8px 10px;display:flex;flex-direction:column;gap:3px}
#reflib .rl-aic .mdb b{font-size:13px}#reflib .rl-aic .mdb i{font-style:normal;font-size:11.5px;color:var(--muted);line-height:1.4}
#reflib .rl-aic .mdb:hover{border-color:#5a5955}#reflib .rl-aic .mdb.on{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 12%,transparent)}
#reflib .rl-aic .mcpr{margin-top:10px;border-top:1px solid var(--border);padding-top:10px;font-size:12.5px;color:var(--muted);line-height:1.55}
#reflib .rl-aic .mcpr .t{display:flex;align-items:center;gap:10px;margin-bottom:3px}#reflib .rl-aic .mcpr .t b{color:var(--text);font-weight:600;font-size:13px}
#reflib .rl-aic .mcpr.on .t b{color:var(--brand)}#reflib .rl-aic .mcpr span b{color:var(--text);font-weight:500}
#reflib .rl-det button.lk.sec{all:unset;cursor:pointer;color:var(--accent,#e7d9b0);border-bottom:1px dotted currentColor;font-variant-numeric:tabular-nums}
#reflib .rl-det button.lk.sec:hover{color:#fff}
#reflib .rl-aic .help{margin-top:12px;padding:10px 12px;border-radius:9px;background:#1c1b19;font-size:12.5px;color:var(--muted);line-height:1.6}
#reflib .rl-aic .wait{font-size:12px;color:var(--muted);margin-top:10px}
#reflib .rl-aic .wait:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--brand);margin-right:7px;animation:rlBlink 1.4s infinite}
@keyframes rlBlink{50%{opacity:.25}}
#reflib .rl-aic .hd{display:flex;align-items:baseline;gap:8px;margin-bottom:9px}
#reflib .rl-aic .hd b{font-size:14.5px}
#reflib .rl-aic .by{font-size:11.5px;color:var(--muted)}
#reflib .rl-aic .stt{margin-left:auto;font-size:12px;color:var(--muted)}
#reflib .rl-aic.ok .stt{color:var(--ok)}
#reflib .rl-aic .row{display:flex;gap:8px;align-items:center}
#reflib .rl-aic .row.sm{margin-top:8px;font-size:12px;color:var(--muted);gap:14px;flex-wrap:wrap}
#reflib .rl-aic input{flex:1;min-width:0;background:var(--panel);border:1px solid var(--border);color:var(--fg);border-radius:8px;padding:8px 10px;font:inherit;font-size:13px}
#reflib .rl-aic input.rl-model{flex:none;width:150px;padding:4px 8px;font-size:12px;margin-left:6px}
#reflib .rl-aic .msg{margin-left:auto}
#reflib .rl-aic .msg.ok{color:var(--ok)}
#reflib .rl-aic .msg.bad{color:#e08a7a}
#reflib .rl-lk{background:none;border:0;padding:0;color:var(--accent);font-size:12px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
/* 모션 ON / OFF (12/28 "모두 재생 버튼은 모션 on/off 로 껐다 켜는 버튼으로") — 누르는 단추가 아니라 스위치로 보이게 */
#reflib .rl-btn.play{display:inline-flex;align-items:center;gap:7px}
#reflib .rl-btn.play .sw{position:relative;width:26px;height:14px;flex:none;border-radius:99px;background:#3a3836;transition:background .18s}
#reflib .rl-btn.play .sw:after{content:"";position:absolute;left:2px;top:2px;width:10px;height:10px;border-radius:50%;background:#8a867f;transition:transform .18s,background .18s}
#reflib .rl-btn.play.on .sw{background:#d8d2c6}
#reflib .rl-btn.play.on .sw:after{transform:translateX(12px);background:#161514}
/* 분석에 쓸 AI 고르기 (12/28 "밑에 조그맣게 있어서 잘 안 보인다") — 창 맨 위에 크게, 지금 고른 쪽이 한눈에 */
#reflib .rl-pick{border:1px solid #d8d2c6;border-radius:12px;padding:13px 14px 14px;margin:0 0 14px;background:var(--bg)}
#reflib .rl-pick h5{margin:0 0 3px;font-size:14.5px;font-weight:700;color:var(--text)}
#reflib .rl-pick h5 em{font-style:normal;color:#d8d2c6}
#reflib .rl-pick>span{display:block;font-size:12.5px;color:var(--muted);margin-bottom:10px}
#reflib .rl-pick .opts{display:flex;gap:8px;flex-wrap:wrap}
#reflib .rl-pk{flex:1 1 200px;display:flex!important;flex-direction:row!important;flex-wrap:nowrap;align-items:center!important;gap:11px;padding:11px 13px;border:1px solid var(--border);border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}
#reflib .rl-pk:hover{border-color:#6b6862}
#reflib .rl-pk.on{border-color:#d8d2c6;background:rgba(216,210,198,.09)}
#reflib .rl-pk .lg{width:30px;height:30px;flex:none;border-radius:8px;background:var(--brand,#55524d);display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff}
#reflib .rl-pk .lg svg{width:18px;height:18px}
#reflib .rl-pk .tx{flex:1;min-width:0}
#reflib .rl-pk .tx b{display:block;font-size:14px}
#reflib .rl-pk .tx i{display:block;font-style:normal;font-size:11.5px;color:var(--muted);margin-top:1px}
#reflib .rl-pk .rd{flex:none;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:99px;border:1px solid var(--border);color:var(--muted);white-space:nowrap}
#reflib .rl-pk.on .rd{background:#d8d2c6;border-color:#d8d2c6;color:#161514}
#reflib .rl-aic .use{font-size:11.5px;font-weight:700;padding:2px 9px;border-radius:99px;background:#d8d2c6;color:#161514;white-space:nowrap}
#reflib .rl-mcp{display:grid;grid-template-columns:auto 1fr auto;gap:8px 12px;align-items:center;font-size:12.5px}
#reflib .rl-mcp code{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
#reflib .rl-pk{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
#reflib .rl-pki{display:flex;flex-direction:column;gap:0;padding:0;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--fg);overflow:hidden;cursor:pointer;text-align:left}
#reflib .rl-pki:hover{border-color:var(--accent)}
#reflib .rl-pki img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#000}
#reflib .rl-pki span{display:flex;gap:8px;align-items:baseline;padding:8px 10px;font-size:12.5px}
#reflib .rl-pki b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
#reflib .rl-pki i{font-style:normal;color:var(--muted);font-size:11.5px}
#reflib .rl-steps{list-style:none;margin:14px 0;padding:0;display:grid;gap:8px}
#reflib .rl-steps li{display:flex;align-items:center;gap:10px;font-size:13.5px;color:var(--muted);padding:9px 12px;border:1px solid var(--border);border-radius:9px}
#reflib .rl-steps li::before{content:"";width:9px;height:9px;border-radius:50%;border:1px solid var(--border);flex:none}
#reflib .rl-steps li i{margin-left:auto;font-style:normal;font-size:12px}
#reflib .rl-steps li.on{color:var(--fg);border-color:var(--accent)}
#reflib .rl-steps li.on::before{background:var(--accent);border-color:var(--accent);animation:rlpulse 1s ease-in-out infinite alternate}
#reflib .rl-steps li.done::before{background:var(--ok);border-color:var(--ok)}
@keyframes rlpulse{from{opacity:.35}to{opacity:1}}
#reflib .rl-box .bt{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
/* 오른쪽 상세 */
#reflib .rl-det{width:min(42%,720px);flex:none;border-left:1px solid var(--border);overflow:auto;background:#161513;display:none}
#reflib.det .rl-det{display:block}
#reflib .rl-dv{position:sticky;top:0;z-index:2;background:#000}
#reflib .rl-dv video{width:100%;aspect-ratio:16/9;display:block;background:#000}
#reflib .rl-dmiss{aspect-ratio:16/9;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--muted);text-align:center;padding:20px;line-height:1.7}
#reflib .rl-acts{display:flex;gap:6px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--border);background:#161513;position:sticky;top:0}
#reflib .rl-db{padding:14px 16px 40px;display:flex;flex-direction:column;gap:12px}
#reflib .rl-det h3{margin:0;font-size:17px;line-height:1.4}
#reflib .rl-det h3 small{display:block;font-size:12px;font-weight:400;color:var(--muted);margin-top:3px;word-break:break-all}
#reflib .rl-pts{display:flex;flex-wrap:wrap;gap:5px}
#reflib .rl-pt{background:#221e14;border:1px solid #4a3f22;color:var(--accent);border-radius:6px;padding:5px 9px;font-size:12.5px;cursor:pointer;text-align:left}
#reflib .rl-pt i{font-style:normal;color:#d9cfb6;margin-left:5px}
#reflib .rl-pt.g{background:#1e1d1b;border-color:#24502f;color:var(--ok)}
#reflib .rl-p{margin:0;font-size:13.5px;line-height:1.65;color:#dad9d7}
#reflib .rl-lab{font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:3px}
#reflib .rl-pr{display:flex;gap:8px;align-items:flex-start;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:9px 10px;font:12px/1.55 Consolas,ui-monospace,monospace;color:#c9c8c6}
#reflib .rl-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#reflib .rl-kv{display:grid;grid-template-columns:84px 1fr;gap:7px 12px;font-size:13px;line-height:1.6}
#reflib .rl-kv>b{color:var(--muted);font-size:12px}#reflib .rl-kv>div{color:#dad9d7}#reflib .rl-kv ul{margin:0;padding-left:18px}
#reflib .rl-bts{display:flex;flex-direction:column;gap:8px}
#reflib .rl-bt{display:grid;grid-template-columns:128px 1fr;gap:10px;align-items:start;cursor:pointer;border-radius:6px;padding:3px}
#reflib .rl-bt:hover{background:#1f1e1c}
#reflib .rl-bt img{width:128px;border-radius:5px;display:block}
#reflib .rl-bt p{margin:3px 0 0;font-size:12.5px;line-height:1.5;color:#dad9d7}
#reflib .rl-rl{font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;color:#111;margin-right:6px}
#reflib .rl-time{color:var(--accent);font-size:12px;font-variant-numeric:tabular-nums}
/* 장면 띠 */
#reflib .rl-tlw{position:relative;padding-bottom:18px}
#reflib .rl-tl{display:flex;height:26px;border-radius:5px;overflow:hidden;gap:2px}
#reflib .rl-sg{min-width:3px;border:0;padding:0 4px;color:#111;font:700 10.5px/26px inherit;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-align:left;cursor:pointer}
#reflib .rl-sg:hover{filter:brightness(1.2)}
#reflib .rl-card .rl-tl{height:8px;gap:1px;border-radius:3px}#reflib .rl-card .rl-sg{font-size:0;line-height:8px;pointer-events:none}
#reflib .rl-mk{position:absolute;bottom:-1px;transform:translateX(-50%);font:700 10.5px/1 inherit;color:var(--fg);white-space:nowrap;font-style:normal}
#reflib .rl-mk:before{content:"";position:absolute;left:50%;top:-5px;width:1px;height:4px;background:var(--fg)}
#reflib .rl-mk.b{color:var(--ok)}#reflib .rl-mk.b:before{background:var(--ok)}
#reflib .rl-fx{display:flex;gap:8px;align-items:baseline;font-size:13px;line-height:1.5}
#reflib .rl-fx b{flex:none;font-size:11px;background:#2f2a1c;color:var(--accent);padding:3px 6px;border-radius:5px;cursor:pointer}
#reflib .rl-fx span{flex:none;font-weight:700}#reflib .rl-fx i{font-style:normal;color:#bdbcba}
#reflib .rl-leg{display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--muted)}#reflib .rl-leg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px;vertical-align:-1px}
/* 광고 · 한눈에 */
#reflib .rl-ov{display:flex;flex-direction:column;gap:12px;max-width:1500px}
#reflib .rl-ov h2,#reflib .rl-kt h2{font-size:17px;margin:22px 0 0}#reflib .rl-ov h2 small,#reflib .rl-kt h2 small{font-size:12px;color:var(--muted);font-weight:400;margin-left:8px}
#reflib .rl-lead{margin:0;font-size:14px;line-height:1.7;color:#dad9d7;max-width:100ch}
#reflib .rl-stt{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px}
#reflib .rl-st{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:11px 13px}#reflib .rl-st b{font-size:11.5px;color:var(--muted);font-weight:600}
#reflib .rl-st .v{font-size:20px;font-weight:800;margin-top:3px}#reflib .rl-st .v span{font-size:12px;color:var(--muted);font-weight:500;margin-left:6px}
#reflib .rl-fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}
#reflib .rl-ft{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:13px;display:flex;flex-direction:column;gap:7px}
#reflib .rl-fh{display:flex;gap:8px;align-items:baseline}#reflib .rl-fh b{color:var(--accent);font-weight:800}#reflib .rl-fh .n{font-weight:700;font-size:14.5px}#reflib .rl-fh .c{margin-left:auto;color:var(--muted);font-size:12px;flex:none}
#reflib .rl-fbar{height:4px;background:var(--panel2);border-radius:3px;overflow:hidden}#reflib .rl-fbar i{display:block;height:100%;background:var(--accent)}
#reflib .rl-ft p{margin:0;font-size:12.5px;line-height:1.6;color:#dad9d7}#reflib .rl-ft ol{margin:0;padding-left:19px;font-size:12px;line-height:1.55;color:#bdbcba}
#reflib .rl-ft details summary{cursor:pointer;color:#9fd0ff;font-size:12px}#reflib .rl-ft details p{margin-top:6px}
#reflib .rl-exs{display:flex;flex-direction:column;gap:3px;margin-top:8px}
#reflib .rl-ex{all:unset;cursor:pointer;font-size:12px;color:#bdbcba;line-height:1.5}#reflib .rl-ex b{color:var(--fg);margin-right:6px}#reflib .rl-ex.m b{color:var(--accent)}#reflib .rl-ex:hover{color:#fff}
#reflib .rl-mapw{overflow:auto;max-height:72vh;border:1px solid var(--border);border-radius:10px}
#reflib table.rl-map{border-collapse:collapse;width:100%;min-width:780px;font-size:12.5px;table-layout:fixed}
#reflib .rl-map th{position:sticky;top:0;z-index:2;background:#181715;color:var(--muted);font-size:11.5px;padding:7px 4px;border-bottom:1px solid var(--border)}
#reflib .rl-map td{padding:3px 4px;border-bottom:1px solid #21201e;vertical-align:middle}
#reflib .rl-map tr.r{cursor:pointer}#reflib .rl-map tr.r:hover td{background:#1f1e1c}#reflib .rl-map tr.cur td{background:#26231a}
#reflib .rl-map td.nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#reflib .rl-map td.nm small{color:var(--muted);margin-left:6px}
#reflib .rl-map td.ln{color:var(--muted);text-align:right;font-variant-numeric:tabular-nums}
#reflib .rl-map .rl-tl{height:14px;gap:1px;border-radius:3px}#reflib .rl-map .rl-sg{font-size:0;line-height:14px;pointer-events:none}
#reflib .rl-map td.d{text-align:center}#reflib .rl-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#81807e}#reflib .rl-dot.m{width:12px;height:12px;background:var(--accent)}
#reflib .rl-map tr.gh td{background:#181715;color:var(--accent);font-weight:700;padding:9px 6px 5px}
#reflib .rl-bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
#reflib .rl-bx{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:12px}#reflib .rl-bx h4{margin:0 0 8px;font-size:13.5px}
#reflib .rl-br{display:grid;grid-template-columns:120px 1fr auto;gap:8px;align-items:center;font-size:12px;margin:3px 0}
#reflib .rl-br .t{height:11px;background:var(--panel2);border-radius:3px;overflow:hidden;display:flex}#reflib .rl-br .t i{display:block;height:100%}#reflib .rl-br .n{color:var(--muted);text-align:right;white-space:nowrap;min-width:30px}
#reflib .rl-cg{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:11px}#reflib .rl-cg b{font-size:13.5px}#reflib .rl-cg p{margin:4px 0;font-size:12.5px;color:#dad9d7}#reflib .rl-cg ul{margin:0;padding-left:18px;font-size:12px;color:#bdbcba}
/* KT */
#reflib .rl-kt{display:flex;flex-direction:column;gap:12px;max-width:1300px}
#reflib .rl-rules{background:#1d1a12;border:1px solid #4a3f22;border-radius:12px;padding:13px 17px}#reflib .rl-rules ol{margin:6px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:13.5px;line-height:1.6}
#reflib .rl-ktv{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#reflib .rl-ktc{background:var(--panel);border:1px solid var(--border);border-radius:10px;overflow:hidden}
#reflib .rl-ktc video{width:100%;aspect-ratio:16/9;display:block;background:#000}#reflib .rl-ktc .cb{padding:10px 12px;display:flex;flex-direction:column;gap:6px}#reflib .rl-ktc h4{margin:0;font-size:13.5px}
#reflib .rl-cmp{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:13px 15px;display:flex;flex-direction:column;gap:6px}
#reflib .rl-cmp .lab{font-size:12px;color:var(--muted)}
#reflib .rl-cbar{position:relative;height:32px;background:#100f0d;border-radius:6px;border:1px solid var(--border)}
#reflib .rl-blk{position:absolute;top:3px;bottom:3px;border-radius:3px;border:0;padding:0;font:700 10.5px/26px inherit;color:#111;cursor:pointer;overflow:hidden}
#reflib .rl-blk.x{background:repeating-linear-gradient(45deg,#5a2620 0 5px,#3a1a16 5px 10px);color:#f0b0a6}
#reflib .rl-ruler{position:relative;height:13px;font-size:10.5px;color:var(--muted)}#reflib .rl-ruler span{position:absolute;transform:translateX(-50%)}
#reflib .rl-chain{margin:0;font-size:12.5px;line-height:1.7;color:#dad9d7}#reflib .rl-chain b{color:var(--muted);margin-right:6px}
#reflib .rl-lst{display:flex;flex-direction:column;gap:5px}
#reflib .rl-li{display:grid;grid-template-columns:220px 1fr;gap:10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:8px 11px;font-size:13px}
#reflib .rl-li .tt{color:var(--accent);font-size:12px}#reflib .rl-li p{margin:0;color:#dad9d7;line-height:1.55}#reflib .rl-li p.y{color:var(--muted);font-size:12px;margin-top:3px}
#reflib .rl-nar{display:grid;grid-template-columns:1fr 1fr;gap:10px}#reflib .rl-nar div{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:11px 13px;font-size:13px;line-height:1.75;color:#dad9d7}#reflib .rl-nar b{display:block;color:var(--muted);font-size:11.5px;margin-bottom:4px}
#reflib .rl-split{width:6px;flex:none;cursor:col-resize;background:transparent;display:none;position:relative}
#reflib .rl-split:after{content:"";position:absolute;left:2px;top:0;bottom:0;width:2px;background:var(--border)}
#reflib .rl-split:hover:after,#reflib.drag .rl-split:after{background:var(--accent)}
#reflib.det .rl-split{display:block}#reflib.det .rl-det{border-left:0}
#reflib.drag,#reflib.drag *{user-select:none;cursor:col-resize!important}
#reflib.drag video{pointer-events:none}
#reflib .rl-fl.col{flex-direction:column;gap:3px}
#reflib .rl-f.rl-fr{display:grid;grid-template-columns:30px 1fr auto;gap:6px;text-align:left;border-radius:7px;padding:6px 8px;align-items:center;width:100%}
#reflib .rl-f.rl-fr b{color:var(--accent);font-size:11.5px}#reflib .rl-f.rl-fr span{font-size:12px;line-height:1.35}
#reflib .rl-f.rl-fr.on b{color:#7a5d00}
#reflib .rl-pal{display:flex;height:5px}
#reflib .rl-dtabs{display:flex;gap:2px;border-bottom:1px solid var(--border);position:sticky;top:0;background:#161513;z-index:1;margin:0 -16px;padding:0 16px}
#reflib .rl-dtab{background:none;border:0;border-bottom:2px solid transparent;color:var(--muted);padding:9px 11px;font-size:13px;font-weight:700;cursor:pointer}
#reflib .rl-dtab.on{color:var(--accent);border-bottom-color:var(--accent)}
#reflib .rl-dpane{display:flex;flex-direction:column;gap:12px}
#reflib .rl-ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;font-size:13px;line-height:1.6;color:#dad9d7}
#reflib .rl-bgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
#reflib .rl-bc{background:var(--panel);border:1px solid var(--border);border-radius:8px;overflow:hidden;cursor:pointer}
#reflib .rl-bc:hover{border-color:var(--accent)}#reflib .rl-bc img{width:100%;display:block;aspect-ratio:16/9;object-fit:cover}
#reflib .rl-bh{display:flex;align-items:center;gap:4px;padding:7px 9px 0}#reflib .rl-bc p{margin:4px 9px 9px;font-size:12.5px;line-height:1.5;color:#dad9d7}
#reflib .rl-lead2{font-size:14.5px;font-weight:800;line-height:1.5}
#reflib .rl-chartw{background:#100f0d;border:1px solid var(--border);border-radius:8px;padding:8px 8px 4px;cursor:pointer}
#reflib .rl-chart{width:100%;height:150px;display:block}
#reflib .rl-ax{display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:2px}
#reflib .rl-note{margin:0;font-size:11.5px;color:var(--muted);line-height:1.6}
#reflib .rl-palbig{display:flex;height:44px;border-radius:7px;overflow:hidden}
#reflib .rl-palbig i{display:flex;align-items:flex-end;padding:3px 5px;font-style:normal;font-size:10px;color:#fff;text-shadow:0 0 3px #000;overflow:hidden;white-space:nowrap}
#reflib .rl-tstrip{display:flex;height:22px;border-radius:5px;overflow:hidden;gap:2px}#reflib .rl-tstrip button{border:0;padding:0;min-width:3px;cursor:pointer}
#reflib .rl-tts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#reflib .rl-tt{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:8px 10px}#reflib .rl-tt b{font-size:11px;color:var(--muted)}#reflib .rl-tt div{font-weight:800;font-size:14px;margin-top:2px}#reflib .rl-tt small{color:var(--muted);font-size:11px}
#reflib .rl-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#reflib .rl-wc{background:var(--panel);border:1px solid var(--border);border-radius:7px;padding:6px;cursor:pointer;font-size:11.5px}#reflib .rl-wc:hover{border-color:var(--accent)}
#reflib .rl-wc .p{display:flex;height:26px;border-radius:4px;overflow:hidden;margin-bottom:5px}#reflib .rl-wc small{color:var(--muted);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

#reflib .rl-mus{display:flex;gap:14px;align-items:flex-start;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:12px 14px}
#reflib .rl-mus-l{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
#reflib .rl-quad{width:110px;height:110px;flex:none}
#reflib .rl-genres{display:flex;gap:6px;flex-wrap:wrap}#reflib .rl-genres span{color:#111;font-weight:800;font-size:13.5px;padding:4px 10px;border-radius:6px}
#reflib .rl-feel{font-size:15px;font-weight:800;color:var(--fg)}
#reflib .rl-conf{font-weight:500;color:var(--muted);margin-left:6px}
#reflib .rl-msec{display:flex;height:44px;gap:2px;align-items:flex-end;background:#100f0d;border-radius:6px;padding:3px}
#reflib .rl-msec i{display:flex;align-items:flex-end;height:100%;min-width:3px}#reflib .rl-msec i b{display:block;width:100%;border-radius:2px}
#reflib .rl-gk{margin-left:8px;font-weight:500}#reflib .rl-gk i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:3px}
#reflib .rl-det{width:min(46%,760px);background:#151412;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;overflow-anchor:none}
#reflib.det .rl-det{display:block}
#reflib .rl-dbar{display:flex;align-items:center;gap:6px;padding:8px 12px;background:#151412;border-bottom:1px solid #272624;position:sticky;top:0;z-index:5;height:46px}
#reflib .rl-dname{flex:1;min-width:0;font-weight:800;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-btn.ic{width:30px;padding:6px 0;text-align:center}
#reflib .rl-btn.sm{padding:2px 8px;font-size:11.5px;margin-left:6px;font-weight:500}
#reflib .rl-stage{position:sticky;top:46px;z-index:4;background:#0d0c0a;border-bottom:1px solid #272624}
#reflib .rl-dv{position:static}
#reflib .rl-dv video{width:100%;display:block;aspect-ratio:16/9;max-height:calc(100vh - 420px);min-height:160px;object-fit:contain;background:#000;transition:max-height .22s ease}
#reflib .rl-det.compact .rl-dv video{max-height:30vh}
#reflib .rl-det .rl-db{min-height:calc(100vh - 120px)}
@media (prefers-reduced-motion:reduce){#reflib .rl-dv video{transition:none}}
#reflib .rl-now{display:flex;align-items:center;gap:8px;padding:8px 12px 2px;font-size:12.5px;height:30px}
#reflib .rl-now .t{font-variant-numeric:tabular-nums;color:var(--accent);font-weight:800;min-width:48px}
#reflib .rl-now .r{color:#111;font-weight:800;font-size:11px;padding:2px 7px;border-radius:4px}
#reflib .rl-now .r:empty{display:none}
#reflib .rl-now .w{color:#cfcecc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
#reflib .rl-tracks{position:relative;padding:0 12px 10px;cursor:default;user-select:none;touch-action:none}
#reflib .rl-tr{display:flex;height:22px;margin-top:4px}
#reflib .rl-tr.tall{height:40px}
#reflib .rl-tr.flags{height:13px;margin-top:3px}
#reflib .rl-tr .lab{width:40px;flex:none;font-size:11px;color:var(--muted);display:flex;align-items:center}
#reflib .rl-tr .lane{position:relative;flex:1;background:#1a1917;border-radius:3px;overflow:hidden}
#reflib .rl-tr.flags .lane{background:none;overflow:visible}
#reflib .rl-tr .lane svg{position:absolute;inset:0;width:100%;height:100%}
#reflib .rl-sb{position:absolute;top:0;bottom:0;background:var(--c);opacity:.42;border-right:1px solid #0d0c0a;display:flex;align-items:center;padding:0 5px;overflow:hidden;transition:opacity .15s}
#reflib .rl-sb.on{opacity:1}
#reflib .rl-sb em{font-style:normal;font-size:11px;font-weight:800;color:#111;white-space:nowrap}
#reflib .rl-sb.tight em{visibility:hidden}
#reflib .lane.mus span,#reflib .lane.di span{position:absolute;top:0;bottom:0;display:flex;align-items:flex-end;border-right:1px solid #0d0c0a;overflow:hidden}
#reflib .lane.mus b{display:block;width:100%;opacity:.8}
#reflib .lane.di span{align-items:stretch}#reflib .lane.di i{display:block}
#reflib .rl-flag{position:absolute;top:0;transform:translateX(-50%);font-style:normal;font-size:10px;line-height:13px;color:#fff;white-space:nowrap}
#reflib .rl-flag.b{color:var(--ok)}
#reflib .rl-pm{position:absolute;top:3px;bottom:3px;width:6px;margin-left:-3px;border-radius:2px;background:var(--accent)}
#reflib .rl-pm.g{background:var(--ok)}#reflib .rl-pm.t{background:#7fb3d9}
#reflib .rl-ph{position:absolute;top:-4px;bottom:8px;width:2px;margin-left:-1px;background:var(--accent);pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.55)}
#reflib .rl-ph:before{content:"";position:absolute;top:-2px;left:-4px;border:5px solid transparent;border-top-color:var(--accent)}
#reflib .rl-tracks.scrub .rl-ph{width:3px}
#reflib .rl-dtabs{display:flex;gap:2px;padding:0 12px;border-bottom:1px solid #272624;margin:0}
#reflib .rl-db{padding:16px 16px 70px;display:flex;flex-direction:column;gap:20px;container-type:inline-size}
#reflib .rl-db section{display:block}
#reflib .rl-og2{font-size:16px;font-weight:800;line-height:1.55}
#reflib .rl-meta{font-size:12px;color:var(--muted);margin-top:4px}
#reflib .rl-h4{margin:0 0 8px;font-size:13px;color:var(--accent);font-weight:800}
#reflib .rl-h{margin:0;font-size:16px;line-height:1.4}#reflib .rl-h small{display:block;font-size:12px;font-weight:400;color:var(--muted);margin-top:3px;word-break:break-all}
#reflib .rl-np{margin:0 0 10px;font-size:14px;line-height:1.65}
#reflib .rl-pps{display:flex;flex-direction:column;gap:1px}
#reflib .rl-pp{all:unset;display:grid;grid-template-columns:48px 1fr;gap:10px;padding:7px 8px;border-radius:6px;cursor:pointer;font-size:13px;line-height:1.55;color:#c0bfbd}
#reflib .rl-pp:hover,#reflib .rl-pp:focus-visible{background:#1f1e1c}
#reflib .rl-pp .tt{color:var(--accent);font-variant-numeric:tabular-nums;font-weight:800}
#reflib .rl-pp b{display:block;color:var(--fg)}
#reflib .rl-fxs{display:flex;flex-direction:column;gap:6px}
#reflib .rl-fx2{all:unset;display:grid;grid-template-columns:30px 1fr;gap:10px;align-items:center;padding:9px 11px;border:1px solid #2b2a28;border-radius:8px;cursor:pointer;font-size:12.5px;color:#b0afad;line-height:1.5}
#reflib .rl-fx2:hover,#reflib .rl-fx2:focus-visible{border-color:var(--accent)}
#reflib .rl-fx2 b{display:block;color:var(--fg);font-size:13.5px}
#reflib .rl-fi{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;color:var(--accent);flex:none;display:block}
#reflib .rl-film{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}
#reflib .rl-kc{all:unset;flex:0 0 136px;cursor:pointer;border-radius:6px;overflow:hidden;background:#1e1d1b;border:1.5px solid #2b2a28}
#reflib .rl-kc.on,#reflib .rl-kc:focus-visible{border-color:var(--accent)}
#reflib .rl-kc .im{display:block}#reflib .rl-kc .im img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}
#reflib .rl-kc .cap{display:flex;align-items:center;gap:5px;padding:6px 7px 0;font-size:11.5px;font-weight:800}
#reflib .rl-kc .cap i{width:8px;height:8px;border-radius:2px}#reflib .rl-kc .cap em{font-style:normal;color:var(--muted);font-weight:500;margin-left:auto}
#reflib .rl-kc .lk{display:block;padding:2px 7px 8px;font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-dic{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:16px}
#reflib .rl-dic-im img{width:100%;border-radius:6px;display:block}
#reflib .rl-pal2{display:flex;height:12px;border-radius:3px;overflow:hidden;margin-top:6px}#reflib .rl-pal2.big{height:22px;margin:0 0 8px}
#reflib .rl-dic-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}#reflib .rl-dic-h b{font-size:13.5px}
#reflib button.rl-time{all:unset;cursor:pointer;color:var(--accent);font-variant-numeric:tabular-nums;font-size:12.5px;font-weight:700}
#reflib table.rl-dit{border-collapse:collapse;width:100%;font-size:12.5px;margin-top:8px}
#reflib .rl-dit th{text-align:left;color:var(--muted);font-weight:600;padding:4px 10px 4px 0;white-space:nowrap;width:1%;border-bottom:1px solid #22211f}
#reflib .rl-dit td{padding:4px 0;border-bottom:1px solid #22211f}
#reflib .rl-dit td.m{color:var(--muted);text-align:right;font-variant-numeric:tabular-nums;font-size:11.5px;padding-left:8px;white-space:nowrap}
#reflib .rl-ag{margin-top:12px}
#reflib .rl-ag code{display:block;background:#100f0d;border:1px solid #2b2a28;border-radius:6px;padding:9px 11px;font:12px/1.65 Consolas,"D2Coding",monospace;color:#cfcecc;white-space:pre-wrap;word-break:break-word}
#reflib .rl-looks{display:flex;flex-direction:column;gap:6px}
#reflib .rl-looks span{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--muted)}
#reflib .rl-looks i{width:14px;height:14px;border-radius:3px;flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.15)}#reflib .rl-looks b{color:var(--fg)}
#reflib .rl-whole{border-top:1px solid #272624;padding-top:16px}
#reflib .rl-mus{display:flex;gap:16px;align-items:flex-start;background:none;border:0;padding:0}
#reflib .rl-genres{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
#reflib .rl-genres span{border:1.5px solid var(--g);color:var(--g);background:none;font-weight:800;font-size:13.5px;padding:3px 11px;border-radius:999px}
#reflib .rl-genres em{font-style:normal;font-size:11.5px;color:var(--muted);margin-left:4px}
#reflib .rl-feel{font-size:17px;font-weight:800;margin:8px 0 6px}
@container (max-width:560px){#reflib .rl-dic,#reflib .rl-two{grid-template-columns:1fr}#reflib .rl-quad{width:84px;height:84px}}
#reflib .rl-tks{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
#reflib .rl-tk{background:#1b1a18;border:1px solid #2b2a28;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px}
#reflib .rl-tk header{display:flex;gap:12px;align-items:center}
#reflib .rl-tk header .rl-fi{width:40px;height:40px;stroke-width:1.4}
#reflib .rl-tk h3{margin:0;font-size:15.5px;line-height:1.35}#reflib .rl-tk header span{font-size:12px;color:var(--muted)}
#reflib .rl-tk .one{margin:0;font-size:13px;line-height:1.6;color:#cfcecc}
#reflib .rl-tk-ex{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#reflib .rl-tk-ex button{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:4px;min-width:0}
#reflib .rl-tk-ex img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:5px;display:block;outline:1px solid #2b2a28}
#reflib .rl-tk-ex button:hover img,#reflib .rl-tk-ex button:focus-visible img{outline:2px solid var(--accent)}
#reflib .rl-tk-ex span{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-tk-steps{margin:0;padding:0 0 0 18px;font-size:12px;line-height:1.55;color:#b0afad;display:flex;flex-direction:column;gap:3px}
#reflib .rl-tk-steps li::marker{color:var(--accent);font-weight:800}
#reflib .rl-tk details summary{cursor:pointer;color:#9fd0ff;font-size:12px}#reflib .rl-tk details p{font-size:12.5px;line-height:1.6;margin:6px 0 0;color:#cfcecc}
#reflib .rl-tk .rl-btn{align-self:flex-start;margin-top:auto}
#reflib .rl-map th .rl-fi{margin:0 auto}
#reflib .rl-f.rl-fr{grid-template-columns:22px 1fr auto}
#reflib .rl-tr.core{height:16px}
#reflib .rl-tr.core .lane{background:#1a1917}
#reflib .rl-cr{position:absolute;height:50%;background:#dad9d7;border-radius:2px;opacity:.9;box-shadow:inset 0 0 0 1px #0d0c0a}
#reflib .rl-cores{display:flex;flex-direction:column;gap:10px}
#reflib .rl-core{border-left:3px solid var(--accent);background:#1b1a18;border-radius:0 8px 8px 0;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
#reflib .rl-core header{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
#reflib .rl-core header b{font-size:14.5px}#reflib .rl-core header span{font-size:11.5px;color:var(--muted)}
#reflib .rl-core p{margin:0;font-size:13px;line-height:1.65;color:#dad9d7}#reflib .rl-core p.why{color:#b0afad;font-size:12.5px}
#reflib .rl-steps{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px}
#reflib .rl-steps li{display:flex;align-items:center}
#reflib .rl-steps li+li:before{content:"";width:10px;height:1px;background:#403f3d;margin-right:4px}
#reflib .rl-steps button{all:unset;cursor:pointer;font-size:12px;padding:3px 8px;border-radius:999px;background:#252422;color:#dad9d7}
#reflib .rl-steps button:hover,#reflib .rl-steps button:focus-visible{background:#32312f}
#reflib .rl-steps em{font-style:normal;color:var(--accent);font-variant-numeric:tabular-nums;margin-right:5px;font-weight:700}
#reflib .rl-segbar{display:inline-flex;border:1px solid #302f2d;border-radius:8px;overflow:hidden;align-self:flex-start}
#reflib .rl-segbar button{all:unset;cursor:pointer;padding:6px 12px;font-size:12.5px;color:var(--muted)}
#reflib .rl-segbar button.on{background:#e9e8e6;color:#111;font-weight:700}
#reflib .rl-hv{position:absolute;top:-4px;bottom:8px;width:1px;margin-left:-.5px;background:#fff;opacity:0;pointer-events:none}
#reflib .rl-tracks.hover .rl-hv{opacity:.9}
#reflib .rl-tip{position:absolute;bottom:calc(100% + 8px);left:0;width:200px;background:#0d0c0a;border:1px solid #403f3d;border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.6);opacity:0;pointer-events:none;transition:opacity .08s;z-index:6}
#reflib .rl-tracks.hover .rl-tip{opacity:1}
#reflib .rl-tip canvas{display:block;width:192px;height:108px;border-radius:5px;background:#000}
#reflib .rl-tip .tx{padding:6px 4px 3px;display:flex;flex-direction:column;gap:3px;font-size:11.5px;line-height:1.45;color:#cfcecc}
#reflib .rl-tip .tt{color:var(--accent);font-variant-numeric:tabular-nums;font-size:13px}
#reflib .rl-tip .rr{align-self:flex-start;color:#111;font-weight:800;font-size:11px;padding:1px 6px;border-radius:4px}
#reflib .rl-tracks.scrub .rl-hv{opacity:0}
#reflib .rl-now{display:flex;align-items:center;gap:10px;padding:8px 12px 6px;height:70px;font-size:12.5px}
#reflib .rl-now .pv{width:96px;height:54px;flex:none;border-radius:4px;overflow:hidden;background:#000;position:relative;box-shadow:0 0 0 1px #2b2a28}
#reflib .rl-now .pv img,#reflib .rl-now .pv canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#reflib .rl-now .pv canvas{display:none}#reflib .rl-now.hov .pv canvas{display:block}#reflib .rl-now.hov .pv img{display:none}
#reflib .rl-now .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
#reflib .rl-now .l1{display:flex;align-items:center;gap:8px}
#reflib .rl-now .t{font-variant-numeric:tabular-nums;color:#e9e8e6;font-weight:800;min-width:46px}
#reflib .rl-now .h{display:none;font-size:11px;color:var(--muted)}#reflib .rl-now.hov .h{display:inline}
#reflib .rl-now.hov .t{color:#fff}
#reflib .rl-now .w{color:#c0bfbd;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal}
#reflib .rl-h4{margin:0 0 10px;font-size:12.5px;color:#a1a09e;font-weight:700;letter-spacing:.01em}
#reflib .rl-og2{color:#f2f1ef}
#reflib .rl-np{color:#e9e8e6}
#reflib .rl-fi{color:#dad9d7}
#reflib .rl-tk header .rl-fi{color:var(--accent)}
#reflib .rl-fx2:hover .rl-fi{color:var(--accent)}
#reflib canvas.rl-st{display:block;contain:size;min-width:0;padding:0;border:0;box-sizing:border-box;width:100%;aspect-ratio:16/9;height:auto;background:#000 center/cover no-repeat;border-radius:5px}
#reflib .rl-tm{all:unset;cursor:pointer;font-size:11.5px;font-variant-numeric:tabular-nums;color:#cfcecc;background:#252422;padding:2px 8px;border-radius:999px}
#reflib .rl-tm:hover,#reflib .rl-tm:focus-visible{background:#32312f}
#reflib .rl-core{border-left:2px solid #403f3d;background:#191816;border-radius:0 10px 10px 0;padding:14px 14px 12px;gap:10px}
#reflib .rl-core header{align-items:center}
#reflib .rl-core header b{font-size:14.5px;color:#f2f1ef}
#reflib .rl-chain{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
#reflib .rl-cs{all:unset;cursor:pointer;flex:0 0 150px;display:flex;flex-direction:column;gap:5px}
#reflib .rl-cs span{font-size:11.5px;line-height:1.45;color:#cfcecc}
#reflib .rl-cs em,#reflib .rl-mo em,#reflib .rl-kc .cap em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--muted);font-weight:500}
#reflib .rl-cs em{margin-right:5px}
#reflib .rl-cs:hover canvas,#reflib .rl-cs:focus-visible canvas,#reflib .rl-mo:hover canvas,#reflib .rl-mo:focus-visible canvas{outline:2px solid #e9e8e6}
#reflib .rl-moments{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
#reflib .rl-moments.one{grid-template-columns:minmax(0,320px)}
#reflib .rl-mo{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:5px;min-width:0}
#reflib .rl-mo .c{display:flex;align-items:baseline;gap:6px;font-size:12.5px}#reflib .rl-mo .c b{color:#f2f1ef}
#reflib .rl-mo .w{font-size:12px;line-height:1.5;color:#b0afad;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
#reflib .rl-kc .im canvas{border-radius:0}
#reflib .rl-kc.on{border-color:#e9e8e6}
#reflib .rl-kc .lk .gd{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}
#reflib .rl-dic-im canvas.hq{border-radius:6px}
#reflib .rl-rhythm{display:flex;height:22px;gap:1px;border-radius:4px;overflow:hidden}
#reflib .rl-rhythm button{all:unset;cursor:pointer;background:#403f3d;min-width:2px}
#reflib .rl-rhythm button:nth-child(2n){background:#2f2e2c}
#reflib .rl-rhythm button:hover{background:#e9e8e6}
#reflib .rl-copy{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
#reflib .rl-copy li{font-size:14px;line-height:1.55;color:#f2f1ef;padding-left:12px;border-left:2px solid #403f3d}
#reflib .rl-segbar button.on{background:#e9e8e6}
#reflib .rl-looks i{width:16px;height:16px}
/* ---- 오른쪽 창 v7: 영상칸 / 가로 경계선 / 설명칸 ---- */
#reflib.det .rl-det{display:flex;flex-direction:column;overflow:hidden}
#reflib .rl-dbar{position:relative;flex:none;display:block;height:auto;padding:9px 12px 8px}
#reflib .rl-dtop{display:flex;align-items:center;gap:6px}
#reflib .rl-dtop .rl-dname{font-size:15px}
#reflib .rl-dacts{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
#reflib .rl-stage{position:relative;top:auto;flex:none;display:flex;flex-direction:column;min-height:0;height:40%;border-bottom:0;overflow:hidden}
#reflib .rl-dv{flex:1;min-height:90px;display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden;position:relative}
/* 영상 왼쪽 아래 귀퉁이 — 끌면 영상이 커지고 작아진다 (창 크기 조절하듯) */
#reflib .rl-grip{position:absolute;left:0;bottom:0;width:26px;height:26px;cursor:nesw-resize;z-index:3;opacity:.55;transition:opacity .15s}
#reflib .rl-grip:before{content:"";position:absolute;left:6px;bottom:6px;width:11px;height:11px;border-left:3px solid #d8d2c6;border-bottom:3px solid #d8d2c6;border-radius:0 0 0 3px}
#reflib .rl-dv:hover .rl-grip,#reflib.gdrag .rl-grip{opacity:1}
#reflib.gdrag,#reflib.gdrag *{cursor:nesw-resize!important;user-select:none}
#reflib.gdrag .rl-dv video{pointer-events:none}
#reflib .rl-dv video{width:100%;height:100%;max-height:none;min-height:0;aspect-ratio:auto;object-fit:contain;transition:none}
#reflib .rl-now,#reflib .rl-tracks{flex:none}
#reflib .rl-hsplit{flex:none;height:13px;cursor:row-resize;position:relative;background:#0d0c0a}
#reflib .rl-hsplit:after{content:"";position:absolute;left:50%;top:4px;width:64px;height:5px;margin-left:-32px;border-radius:3px;background:#4a4945}
#reflib .rl-hsplit:hover:after,#reflib.vdrag .rl-hsplit:after{background:var(--accent)}
#reflib.vdrag,#reflib.vdrag *{cursor:row-resize!important;user-select:none}
#reflib.vdrag video{pointer-events:none}
#reflib .rl-lower{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain}
#reflib .rl-lower .rl-dtabs{position:sticky;top:0;z-index:3;background:#151412}
#reflib .rl-det .rl-db{min-height:0}
/* 핵심 줄 */
#reflib .rl-tr.core .lane{background:#181715;overflow:hidden}
#reflib .rl-tr.core .lane .rl-cr:hover{z-index:2}
#reflib .rl-cr.rt em{left:auto;right:0}
#reflib .rl-cr{position:absolute;height:16px;background:var(--k);opacity:.92;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.35);display:flex;align-items:center;overflow:visible;min-width:4px}
#reflib .rl-cr em{position:absolute;left:0;top:0;height:16px;line-height:16px;background:var(--k);border-radius:3px}
#reflib .rl-cr em{font-style:normal;font-size:10.5px;font-weight:800;color:#0d0c0a;padding:0 5px;white-space:nowrap}
/* 색: 섹션마다 작은 색 표시만, 글자는 밝은 회색 */
#reflib .rl-h4{display:flex;align-items:center;gap:7px;color:#d4d3d1;font-size:13px}
#reflib .rl-h4 i{width:8px;height:8px;border-radius:2px;flex:none}
#reflib .rl-sec{border-top:1px solid #252422;padding-top:16px}
/* 요약: 세 칸 */
#reflib .rl-trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#reflib .rl-trio>div{background:#191816;border-radius:8px;padding:11px 12px}
#reflib .rl-trio h5{margin:0 0 6px;font-size:11.5px;color:#8fb3d9;font-weight:700}
#reflib .rl-trio p{margin:0;font-size:12.5px;line-height:1.6;color:#dad9d7}
/* 요약: 흐름 (장면 하나 = 한 줄) */
#reflib .rl-spine{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
#reflib .rl-row{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:40px 4px 112px 1fr;gap:10px;align-items:start;padding:6px;border-radius:7px;cursor:pointer}
#reflib .rl-row:hover,#reflib .rl-row:focus-visible{background:#1e1d1b}
#reflib .rl-row .tm{font-size:11.5px;color:#92918f;font-variant-numeric:tabular-nums;padding-top:2px}
#reflib .rl-row .bar{align-self:stretch;border-radius:2px}
#reflib .rl-row .tx{font-size:12.5px;line-height:1.55;color:#cfcecc}
#reflib .rl-row .tx b{display:block;color:#f1f0ee;font-size:13px;margin-bottom:1px}
#reflib .rl-row .ck{display:inline-block;margin-top:5px;margin-right:4px;font-style:normal;font-size:11px;font-weight:700;color:#0d0c0a;background:var(--k);padding:1px 7px;border-radius:999px}
/* 요약: 핵심 연출 */
#reflib .rl-core{border-left:3px solid var(--k);background:#191816;border-radius:0 10px 10px 0;padding:13px 14px;gap:9px}
#reflib .rl-core .no{color:var(--k);font-weight:800;font-size:15px}
#reflib .rl-tri{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#reflib .rl-tri button{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:4px;min-width:0}
#reflib .rl-tri span{font-size:11.5px;line-height:1.45;color:#cfcecc}
#reflib .rl-tri em{font-style:normal;color:#92918f;margin-right:5px;font-variant-numeric:tabular-nums}
#reflib .rl-tri button:hover canvas{outline:2px solid var(--k)}
#reflib .rl-core p.steps{font-size:12px;line-height:1.9;color:#b0afad}
#reflib .rl-core p.steps .lk{all:unset;cursor:pointer;color:var(--k);font-variant-numeric:tabular-nums;font-weight:700}
#reflib .rl-core p.steps .ar{color:#51504e}
#reflib .rl-fx3{display:grid;grid-template-columns:28px 1fr;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;background:#191816;font-size:12.5px;color:#b0afad;line-height:1.5}
#reflib .rl-fx3 b{display:block;color:#f1f0ee;font-size:13px}
#reflib .rl-fx3 .rl-fi{color:#b9a3e3}
/* DI */
#reflib .rl-film.rl-fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));overflow:visible;align-items:start}
#reflib .rl-film.rl-fgrid .rl-kc{flex:none}
#reflib .rl-hold{all:unset;display:block;cursor:pointer;width:100%}
#reflib .rl-dic .lk2{display:block;font-size:14px;margin:2px 0 4px;color:#f1f0ee}
#reflib .rl-p.sm{font-size:12px;color:#b0afad;margin:0 0 8px}
#reflib .rl-dig{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#reflib .rl-dig div{background:#191816;border-radius:6px;padding:6px 8px;display:flex;flex-direction:column;gap:1px}
#reflib .rl-dig span{font-size:10.5px;color:#92918f}#reflib .rl-dig b{font-size:12.5px;color:#f1f0ee}
#reflib .rl-dline{margin:8px 0 0;font-size:11.5px;line-height:1.8;color:#cfcecc}
#reflib .rl-dline span{margin-right:10px;white-space:nowrap}#reflib .rl-dline em{font-style:normal;color:#92918f}
#reflib details.rl-more{margin-top:8px;height:auto}#reflib details.rl-more summary{cursor:pointer;font-size:12px;color:#8fb3d9}
@container (max-width:620px){#reflib .rl-trio{grid-template-columns:1fr}#reflib .rl-row{grid-template-columns:36px 4px 88px 1fr}#reflib .rl-dig{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* v8 카피 */
#reflib .rl-tr.cpy .lane{background:#181715}
#reflib .rl-cl{position:absolute;top:2px;bottom:2px;background:var(--k);opacity:.88;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.35);overflow:hidden;display:flex;align-items:center}
#reflib .rl-cl em{font-style:normal;font-size:10.5px;font-weight:800;color:#0d0c0a;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-cpg{font-size:14px;line-height:1.65;color:#e6e5e3;margin:0 0 12px}
#reflib .rl-cpstat{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}
#reflib .rl-cpstat span{background:#181715;border:1px solid #282725;border-radius:8px;padding:9px 11px;font-size:11.5px;color:var(--muted);line-height:1.5}
#reflib .rl-cpstat b{display:block;color:#e9e8e6;font-size:13px;margin-bottom:2px}
#reflib .rl-cpp{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
#reflib .rl-cpp article{background:#181715;border:1px solid #282725;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:7px}
#reflib .rl-cpp header{display:flex;align-items:center;gap:7px}#reflib .rl-cpp header b{font-size:13px}
#reflib .rl-cpp .no{width:19px;height:19px;border-radius:50%;background:#e0b25c;color:#0d0c0a;font-size:11px;font-weight:800;display:grid;place-items:center;flex:none}
#reflib .rl-cpp .im{all:unset;cursor:pointer;display:block}#reflib .rl-cpp .im:hover canvas{outline:2px solid #e0b25c}
#reflib .rl-cpp p{margin:0;font-size:12.5px;line-height:1.6;color:#cecdcb}
#reflib .rl-cpp .ts{display:flex;gap:5px;flex-wrap:wrap;margin-top:auto}
#reflib .rl-cpp .ts .lk{all:unset;cursor:pointer;font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;color:#e0b25c;background:#252422;border-radius:999px;padding:2px 8px}
#reflib .rl-cpf{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
#reflib .rl-cpf>li{border-left:3px solid var(--k);padding:2px 0 2px 13px}
#reflib .rl-cpf>li.gap{border-left-style:dashed;border-left-color:#51504e}
#reflib .rl-cpf .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px}#reflib .rl-cpf .hd b{font-size:14px;color:var(--k)}
#reflib .rl-cpf li.gap .hd b{color:#a2a19f}
#reflib .rl-cpf .ls{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-bottom:8px}
#reflib .rl-cpf .ln{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:3px;min-width:0}
#reflib .rl-cpf .ln:hover canvas,#reflib .rl-cpf .ln:focus-visible canvas{outline:2px solid var(--k)}
#reflib .rl-cpf .q{font-size:13.5px;font-weight:800;color:#f4f3f1;line-height:1.35;margin-top:3px}
#reflib .rl-cpf .m{font-size:11px;color:#b1b0ae;line-height:1.4}#reflib .rl-cpf .m em{font-style:normal;color:var(--k);font-weight:700;font-variant-numeric:tabular-nums;margin-right:5px}
#reflib .rl-cpf .m2{font-size:11px;color:var(--muted);line-height:1.4}
#reflib .rl-cpf .gapb{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:start;margin-bottom:6px}
#reflib .rl-cpf .gapb button{all:unset;cursor:pointer;display:block}#reflib .rl-cpf .gapb canvas{opacity:.75}
#reflib .rl-cpf .why,#reflib .rl-cpf .snd{margin:5px 0 0;font-size:12.5px;line-height:1.6;color:#cecdcb}
#reflib .rl-cpf .why i,#reflib .rl-cpf .snd i{font-style:normal;font-size:10.5px;font-weight:800;border-radius:4px;padding:1px 6px;margin-right:7px;vertical-align:1px}
#reflib .rl-cpf .why i{background:#302f2d;color:#e9e8e6}#reflib .rl-cpf .snd i{background:#2a2927;color:#7fc4d9}
@container (max-width:620px){#reflib .rl-cpf .gapb{grid-template-columns:1fr}}
/* v10 핵심 카드 */
#reflib .rl-core .tg{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 8px}
#reflib .rl-core .tg span{font-size:10.5px;font-weight:700;color:#cecdcb;background:#252422;border:1px solid #32312f;border-radius:999px;padding:1px 8px}
#reflib .rl-core p.snd,#reflib .rl-core p.lrn{font-size:12.5px;line-height:1.6;margin:6px 0 0;color:#cecdcb}
#reflib .rl-core p.snd i,#reflib .rl-core p.lrn i{font-style:normal;font-size:10.5px;font-weight:800;border-radius:4px;padding:1px 6px;margin-right:7px;vertical-align:1px}
#reflib .rl-core p.snd i{background:#2a2927;color:#7fc4d9}
#reflib .rl-core p.lrn{background:#1e1d1b;border:1px solid #302f2d;border-radius:8px;padding:8px 10px;color:#d8e6d6}
#reflib .rl-core p.lrn i{background:#2b4a30;color:#b9e6b0}
#reflib .rl-core details.rl-more{margin-top:6px}
/* ---------- 톤 사전 · 연출 패턴 ---------- */
#reflib .rl-lx,#reflib .rl-px{display:flex;flex-direction:column;gap:18px;max-width:1500px}
#reflib .rl-lx h2,#reflib .rl-px h2{font-size:17px;margin:8px 0 0}#reflib .rl-lx h2 small,#reflib .rl-px h2 small{font-size:12px;color:var(--muted);font-weight:400;margin-left:8px}
#reflib .rl-lx-head{font-size:16px;font-weight:800;line-height:1.55;margin:0;max-width:80ch}
#reflib .rl-lx-warn{border:1px solid #6b5a2a;background:#221d10;border-radius:10px;padding:12px 14px;font-size:13.5px;line-height:1.7;color:#ecdcae;max-width:110ch}
#reflib .rl-lx-warn b{color:#ffd877}
#reflib .rl-lx-2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media (max-width:1100px){#reflib .rl-lx-2{grid-template-columns:1fr}}
#reflib .rl-lx-col{background:#181715;border:1px solid var(--border);border-radius:12px;padding:12px 14px}
#reflib .rl-lx-col h4{margin:0 0 8px;font-size:14px}#reflib .rl-lx-col.y h4{color:#9ed99a}#reflib .rl-lx-col.n h4{color:#f0a08f}
#reflib .rl-lx-col ul{margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.65;color:#dad9d7}
#reflib .rl-lx-col ul ul{margin:2px 0 4px;color:#b0afad;font-size:12.5px}
#reflib .rl-lx-col li.live{color:#ffd877}
#reflib .rl-lx-th{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
#reflib .rl-lx-st{all:unset;cursor:pointer;position:relative;display:block;aspect-ratio:16/9;background:#000 center/cover no-repeat;border-radius:5px;overflow:hidden;outline:1px solid #2b2a28}
#reflib .rl-lx-st:hover{outline:2px solid var(--accent)}
#reflib .rl-lx-st b{position:absolute;left:4px;top:4px;font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:999px;background:rgba(0,0,0,.65)}
#reflib .rl-lx-st b.y{color:#9ed99a}#reflib .rl-lx-st b.n{color:#f0a08f}#reflib .rl-lx-st b.h{color:#cdccca}
#reflib .rl-lx-st i{position:absolute;left:0;right:0;bottom:0;font-style:normal;font-size:10.5px;padding:10px 6px 3px;background:linear-gradient(transparent,rgba(0,0,0,.8));color:#e3e2e0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-lx-tb{border-collapse:collapse;font-size:12.5px;width:100%;max-width:1100px}
#reflib .rl-lx-tb th,#reflib .rl-lx-tb td{border-bottom:1px solid #272624;padding:7px 10px;text-align:left;vertical-align:top;line-height:1.55}
#reflib .rl-lx-tb th{color:var(--muted);font-weight:700;font-size:11.5px}
#reflib .rl-lx-tb td:first-child{color:#e9e8e6;font-weight:700;white-space:nowrap}
#reflib .rl-lx-look{background:#181715;border:1px solid var(--border);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
#reflib .rl-lx-look header{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#reflib .rl-lx-look header .no{font-size:12px;font-weight:800;color:#111;background:var(--accent);border-radius:6px;padding:2px 8px}
#reflib .rl-lx-look header h3{margin:0;font-size:16px}
#reflib .rl-lx-rate{display:flex;align-items:center;gap:8px;margin-left:auto;font-size:12.5px;color:var(--muted)}
#reflib .rl-lx-rate span{width:120px;height:6px;background:#2f2e2c;border-radius:4px;overflow:hidden}#reflib .rl-lx-rate span i{display:block;height:100%;background:#9ed99a}
#reflib .rl-lx-rate b{color:#e9e8e6}
#reflib .rl-lx-desc{margin:0;font-size:13.5px;line-height:1.65;color:#dad9d7}
#reflib .rl-lx-memo{font-size:12.5px;color:#ffd877}
#reflib .rl-lx-num{font-size:12px;color:#b0afad;font-variant-numeric:tabular-nums}
#reflib .rl-lx-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:5px}
#reflib .rl-lx-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px;font-size:12.5px;color:#c9c8c6;line-height:1.6}
#reflib .rl-lx-cols h5{margin:0 0 4px;font-size:11.5px;color:var(--muted)}
#reflib .rl-lx-chips{display:flex;flex-wrap:wrap;gap:4px}#reflib .rl-lx-chips span{background:#252422;border-radius:5px;padding:2px 7px;font-size:11.5px}
#reflib .rl-lx-chips.n span{color:#f0a08f}
#reflib .rl-lx-pr{background:#12110f;border:1px solid #2b2a28;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.6;color:#d4d3d1}
#reflib .rl-lx-pr .hd{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11.5px;font-weight:800;color:var(--accent)}
#reflib .rl-lx-pr code{font-family:inherit;display:block;white-space:pre-wrap}
#reflib .rl-lx-fl{display:flex;flex-wrap:wrap;gap:4px}
#reflib .rl-lx-nav{all:unset;cursor:pointer;display:flex;justify-content:space-between;gap:6px;padding:6px 9px;border-radius:7px;font-size:12.5px;color:#dad9d7}
#reflib .rl-lx-nav:hover{background:var(--panel)}
#reflib .rl-lx-nav .rl-trdel{opacity:0;padding:0 4px;border-radius:5px}#reflib .rl-lx-nav:hover .rl-trdel,#reflib .rl-lx-nav.on .rl-trdel{opacity:.75}#reflib .rl-lx-nav .rl-trdel:hover{opacity:1;color:#e07a6a;background:rgba(224,122,106,.14)}#reflib .rl-lx-nav i{font-style:normal;color:var(--muted);font-size:11.5px}
#reflib .rl-px-grp{display:flex;flex-direction:column;gap:8px}
#reflib .rl-px-grp>h3{margin:6px 0 0;font-size:14px}#reflib .rl-px-grp>h3 small{font-weight:400;color:var(--muted);font-size:12px;margin-left:8px}
#reflib .rl-px-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
#reflib .rl-px-tile{all:unset;cursor:pointer;background:#181715;border:1px solid var(--border);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:7px}
#reflib .rl-px-tile:hover{border-color:var(--accent)}
#reflib .rl-px-tile b{font-size:14px}#reflib .rl-px-tile b em{font-style:normal;color:var(--muted);font-weight:500;font-size:12px;margin-left:6px}
#reflib .rl-px-tile p{margin:0;font-size:12.5px;color:#c9c8c6;line-height:1.55}
#reflib .rl-px-imgs{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}#reflib .rl-px-imgs img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:4px;background:#000;display:block}
#reflib .rl-px-rec{background:#181715;border:1px solid var(--border);border-radius:14px;padding:14px 16px;display:grid;grid-template-columns:1.2fr 1fr;gap:16px}
@media (max-width:1100px){#reflib .rl-px-rec{grid-template-columns:1fr}}
#reflib .rl-px-rec h3{margin:0 0 4px;font-size:18px}
#reflib .rl-px-rec .one{font-size:14px;font-weight:700;color:#ffd877;margin:0 0 8px;line-height:1.55}
#reflib .rl-px-rec ol{margin:4px 0 0;padding-left:20px;font-size:13px;line-height:1.7;color:#dad9d7}
#reflib .rl-px-rec h5{margin:10px 0 2px;font-size:11.5px;color:var(--muted)}#reflib .rl-px-rec h5:first-child{margin-top:0}
#reflib .rl-px-rec p{margin:0;font-size:13px;line-height:1.65;color:#c9c8c6}
#reflib .rl-px-rec p.trap{color:#f0a08f}
#reflib .rl-px-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:10px}
#reflib .rl-px-card{all:unset;cursor:pointer;background:#181715;border:1px solid var(--border);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
#reflib .rl-px-card:hover{border-color:var(--accent)}
#reflib .rl-px-card .im{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;background:#000}#reflib .rl-px-card .im img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}
#reflib .rl-px-card .bd{padding:9px 11px 11px;display:flex;flex-direction:column;gap:4px}
#reflib .rl-px-card .br{font-size:11.5px;color:var(--muted);display:flex;gap:6px}#reflib .rl-px-card .br em{font-style:normal;color:var(--accent);font-variant-numeric:tabular-nums;margin-left:auto}
#reflib .rl-px-card b{font-size:14px}
#reflib .rl-px-card .tg{display:flex;flex-wrap:wrap;gap:3px}#reflib .rl-px-card .tg span{font-size:10.5px;background:#252422;border-radius:4px;padding:1px 6px;color:#b0afad}#reflib .rl-px-card .tg span.on{color:#111;background:var(--accent)}
#reflib .rl-px-card p{margin:0;font-size:12.5px;line-height:1.55;color:#c9c8c6}
#reflib .rl-px-card p.lrn{color:#b9e6b0}
#reflib .rl-px-side{display:flex;flex-direction:column;gap:2px}
#reflib .rl-px-side .g{font-size:11.5px;color:var(--muted);font-weight:700;margin:10px 0 2px}
#reflib .rl-lx-nav.on{background:var(--accent);color:#111}#reflib .rl-lx-nav.on i{color:#111}
#reflib .rl-px-card p.w{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
/* ---------- 톤 보드 ---------- */
#reflib .rl-bd{display:flex;flex-direction:column;gap:16px;max-width:1600px}
#reflib .rl-bd-head{display:flex;flex-direction:column;gap:10px}
#reflib .rl-bd-title{all:unset;font-size:22px;font-weight:800;border-bottom:1px dashed transparent;padding:2px 0}#reflib .rl-bd-title:hover,#reflib .rl-bd-title:focus{border-bottom-color:#4b4a48}
#reflib .rl-bd-brief{background:#181715;border:1px solid var(--border);border-radius:10px;color:#dad9d7;font:inherit;font-size:13.5px;line-height:1.6;padding:9px 12px;resize:vertical;max-width:110ch}
#reflib .rl-bd-info{display:grid;grid-template-columns:1.3fr 1fr;gap:12px}@media (max-width:1100px){#reflib .rl-bd-info{grid-template-columns:1fr}}
#reflib .rl-bd-ref,#reflib .rl-bd-q{background:#181715;border:1px solid var(--border);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
#reflib .rl-bd-info h5{margin:0;font-size:12px;color:#d4d3d1}#reflib .rl-bd-info h5 small{color:var(--muted);font-weight:400;margin-left:6px}
#reflib .rl-bd-q ul{margin:0;padding-left:18px;font-size:12px;line-height:1.6;color:#b0afad}
#reflib .rl-bd-path{font-size:11.5px;color:var(--muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap}#reflib .rl-bd-path code{font-family:inherit;color:#b0afad}
#reflib .rl-bd-m{display:inline-block;font-size:11px;background:#252422;border-radius:5px;padding:1px 6px;margin:0 3px 3px 0;color:#c9c8c6;font-variant-numeric:tabular-nums}
#reflib .rl-bd-m i{font-style:normal;color:var(--muted)}#reflib .rl-bd-m.off{background:#4a2420;color:#ffb4a6}#reflib .rl-bd-m.off i{color:#ffb4a6}
#reflib .rl-bd-sec{border:1px solid var(--border);border-radius:14px;padding:10px 12px 12px;background:#151412}
#reflib .rl-bd-sec.on{border-color:#605f5d}#reflib .rl-bd-sec.drop{border-color:var(--accent);background:#1b1d14}
#reflib .rl-bd-sec h3{margin:0 0 8px;font-size:15px;display:flex;align-items:baseline;gap:8px;cursor:pointer}#reflib .rl-bd-sec h3 small{font-size:12px;color:var(--muted);font-weight:400}#reflib .rl-bd-sec h3 em{margin-left:auto;font-style:normal;font-size:12px;color:var(--muted)}
#reflib .rl-bd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}
#reflib .rl-bd-it{background:#1c1b19;border:1px solid #2b2a28;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
#reflib .rl-bd-it img{width:100%;aspect-ratio:16/10;object-fit:cover;background:#000;display:block;cursor:zoom-in}
#reflib .rl-bd-it .ms{padding:6px 7px 0}
#reflib .rl-bd-note{all:unset;margin:2px 7px;font-size:12px;color:#dad9d7;border-bottom:1px dashed #393836;padding:3px 0}
#reflib .rl-bd-it .ft{display:flex;align-items:center;gap:4px;padding:5px 7px 7px;font-size:11px}
#reflib .rl-bd-src{all:unset;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:11px}#reflib button.rl-bd-src{cursor:pointer;color:#9fd0ff}
#reflib .rl-bd-it select{background:#252422;color:#c9c8c6;border:0;border-radius:5px;font-size:11px;padding:2px}
#reflib .rl-bd-x{all:unset;cursor:pointer;color:var(--muted);padding:0 4px}#reflib .rl-bd-x:hover{color:#ffb4a6}#reflib .rl-bd-x.sure{color:#111;background:#ffb4a6;border-radius:4px}
#reflib .rl-bd-add{border:1px dashed #403f3d;border-radius:10px;min-height:120px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px;line-height:1.6;color:var(--muted);padding:10px;cursor:pointer}
#reflib .rl-bd-sec.on .rl-bd-add{border-color:var(--accent);color:#dad9d7}
#reflib .rl-bd-foot{display:flex;align-items:center;gap:8px}
#reflib .rl-bd-new{display:flex;flex-direction:column;gap:6px;margin-top:12px}#reflib .rl-bd-new .rl-q{width:100%;box-sizing:border-box}
#reflib .rl-bpop{position:absolute;z-index:20;background:#1f1e1c;border:1px solid #403f3d;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);width:260px}
#reflib .rl-bpop .hd{font-size:12px;font-weight:800}#reflib .rl-bpop .bs{display:flex;flex-wrap:wrap;gap:4px}#reflib .rl-bpop .bs .rl-btn{margin:0}
#reflib .rl-bz{position:absolute;inset:0;z-index:50;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;cursor:zoom-out}
#reflib .rl-bz img{max-width:92%;max-height:84%;object-fit:contain}#reflib .rl-bz div{font-size:12.5px;color:#dad9d7}
#reflib .rl-det{position:relative}
/* ---------- 기획 ---------- */
#reflib .rl-pl{display:flex;flex-direction:column;gap:16px;max-width:1500px}
#reflib .rl-pl-head h1{margin:0;font-size:22px;font-weight:800}
#reflib .rl-pl-head .one,#reflib .rl-pl-box .one{margin:6px 0 0;font-size:15px;font-weight:700;color:#ffd877;line-height:1.55}
#reflib .rl-pl-meta{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0}
#reflib .rl-pl-meta span{font-size:11.5px;background:#252422;border-radius:99px;padding:3px 10px;color:#c9c8c6}
#reflib .rl-pl-meta span.pk{background:#302f2d;color:var(--ok)}#reflib .rl-pl-meta span.np{background:#3a2a1f;color:#f0b08f}
#reflib .rl-pl-box{background:#181715;border:1px solid var(--border);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;scroll-margin-top:10px}
#reflib .rl-pl-box.warn{border-color:#5a4426}#reflib .rl-pl-box.opt.on{border-color:var(--ok);box-shadow:0 0 0 1px var(--ok)}
#reflib .rl-pl-box h2{margin:0;font-size:17px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#reflib .rl-pl-box h2 small{font-size:12px;color:var(--muted);font-weight:400}
#reflib .rl-pl-box h2 .rl-btn{margin-left:auto}
#reflib .rl-pl-box h2 .tagc{font-size:11.5px;font-weight:700;background:var(--accent);color:#111;border-radius:5px;padding:1px 7px}
#reflib .rl-pl-box h2 .tagc.ex{background:#2d5a80;color:#cfe8ff}
#reflib .rl-pl-box ul,#reflib .rl-pl-box ol{margin:0;padding-left:20px;font-size:13.5px;line-height:1.75;color:#dad9d7}
#reflib .rl-pl-box p{margin:0;font-size:13.5px;line-height:1.7;color:#dad9d7}
#reflib .rl-pl-box p.trap{color:#f0a08f}#reflib .rl-pl-box p.good{color:#b9e6b0}
#reflib .rl-pl-lab{font-style:normal;font-size:11px;font-weight:700;color:var(--muted);border:1px solid var(--border);border-radius:4px;padding:0 5px;margin-right:5px}
#reflib table.rl-pl-t{border-collapse:collapse;width:100%;font-size:13.5px}
#reflib .rl-pl-t th{text-align:left;color:var(--muted);font-size:11.5px;font-weight:700;padding:7px 8px;border-bottom:1px solid var(--border);white-space:nowrap}
#reflib .rl-pl-t td{padding:8px;border-bottom:1px solid #21201e;vertical-align:top;line-height:1.65;color:#dad9d7}
#reflib .rl-pl-t.kv th{width:110px;border-bottom:1px solid #21201e;vertical-align:top}
#reflib .rl-pl-t.bt td.r{white-space:nowrap}#reflib .rl-pl-t.bt td.r span{border-left:3px solid;padding-left:7px;font-weight:700}
#reflib .rl-pl-t.bt td.cp{color:#ffd877;font-weight:700;min-width:150px}#reflib .rl-pl-t td.sn{color:#b0afad;font-size:12.5px}
#reflib .rl-pl-ref{all:unset;cursor:pointer;display:inline-flex;gap:6px;align-items:baseline;font-size:12px;border:1px solid var(--border);border-radius:6px;padding:2px 8px;margin:0 4px 4px 0;color:#dad9d7;background:#1e1d1b}
#reflib .rl-pl-ref:hover{border-color:var(--accent)}#reflib .rl-pl-ref em{font-style:normal;color:var(--accent);font-variant-numeric:tabular-nums}
#reflib .rl-pl-ref.off{cursor:default;opacity:.5}
#reflib .rl-pl-devs{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
#reflib .rl-pl-devs .dv{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
#reflib .rl-pl-goals{counter-reset:g;list-style:none;padding:0!important;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}
#reflib .rl-pl-goals li{background:#1e1d1b;border:1px solid var(--border);border-radius:10px;padding:10px 12px}
#reflib .rl-pl-goals li b{display:block;color:#ffd877;margin-bottom:3px}
#reflib .rl-pl-st{display:flex;flex-direction:column;gap:14px;margin-top:4px}
#reflib .rl-pl-cut{border-top:1px solid #21201e;padding-top:12px;display:flex;flex-direction:column;gap:8px}
#reflib .rl-pl-cut h4{margin:0;font-size:14px}#reflib .rl-pl-cut h4 small{font-weight:400;color:var(--muted);margin-left:8px;font-size:12.5px}
#reflib .rl-pl-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media (max-width:1000px){#reflib .rl-pl-pair{grid-template-columns:1fr}}
#reflib .rl-pl-im{display:flex;flex-direction:column;gap:5px;min-width:0}
#reflib .rl-pl-im img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#000;display:block;cursor:zoom-in;border:1px solid var(--border)}
#reflib .rl-pl-im.best img{border-color:var(--ok);box-shadow:0 0 0 1px var(--ok)}
#reflib .rl-pl-im .cap{display:flex;gap:8px;align-items:baseline;font-size:12px;color:var(--muted)}
#reflib .rl-pl-im .cap b{color:#dad9d7;font-size:12.5px}#reflib .rl-pl-im .cap i{font-style:normal;color:var(--ok);font-weight:700}
#reflib .rl-pl-im .cap code{margin-left:auto;font-size:11px;color:#91908e}
#reflib .rl-pl-im p{font-size:12.5px!important;color:#c9c8c6!important;line-height:1.55!important}
#reflib .rl-pl-cut details summary{cursor:pointer;font-size:12.5px;color:var(--muted)}
#reflib .rl-pl-pr{display:flex;flex-direction:column;gap:8px;margin-top:8px}
#reflib .rl-pl-pr .ko{font-size:13px;line-height:1.7;color:#b9e6b0;margin:0}
#reflib .rl-pl-pr code{display:block;white-space:pre-wrap;font-size:12px;line-height:1.6;color:#c9c8c6;background:#131210;border:1px solid var(--border);border-radius:8px;padding:9px 11px}
#reflib .rl-pl-pr .hd{display:flex;gap:8px;align-items:center;font-size:11.5px;color:var(--muted);font-weight:700}
#reflib .rl-pl-zoom{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;cursor:zoom-out}
#reflib .rl-pl-zoom img{max-width:96%;max-height:90%;object-fit:contain}#reflib .rl-pl-zoom div{font-size:13px;color:#dad9d7}
#reflib .rl-ppm{background:#fff;color:#111;border-radius:6px;padding:34px 44px 40px;display:flex;flex-direction:column;gap:22px;scroll-margin-top:10px;font-family:"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif}
#reflib .rl-ppm-hd{display:flex;align-items:flex-start;font-weight:800;font-size:30px;letter-spacing:-.5px;line-height:1}
#reflib .rl-ppm-hd b{flex:0 0 46%}#reflib .rl-ppm-hd span{display:flex;flex-direction:column;gap:4px}#reflib .rl-ppm-hd span small{font-size:12px;font-weight:500;letter-spacing:0}
#reflib .rl-ppm-strip{display:flex;margin:0 -44px;background:#000;overflow:hidden}
#reflib .rl-ppm-strip .ti{position:relative;flex:var(--ar,1.78) 1 0%;min-width:0;cursor:zoom-in;overflow:hidden}
#reflib .rl-ppm-strip .ti img{width:100%;height:100%;object-fit:cover;display:block}
#reflib .rl-ppm-strip .ti em{position:absolute;left:18px;top:50%;transform:translateY(-50%);font-style:normal;color:#fff;font-weight:700;font-size:17px;line-height:1.5;text-shadow:0 1px 10px rgba(0,0,0,.7);white-space:pre-line;pointer-events:none}
#reflib .rl-ppm-strip .ti i{position:absolute;left:8px;bottom:6px;font-style:normal;font-size:10.5px;color:#fff;opacity:.75;text-shadow:0 1px 4px #000;pointer-events:none}
#reflib .rl-ppm-note{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;font-size:12.5px;line-height:1.65;color:#222}
#reflib .rl-ppm-note b{display:block;font-size:11px;letter-spacing:.3px;color:#777;margin-bottom:2px}
#reflib .rl-ppm-sec{display:flex;flex-direction:column;gap:8px}
#reflib .rl-ppm-sec>h4{margin:0;font-size:13px;font-weight:600;display:flex;align-items:center;gap:10px}
#reflib .rl-ppm-sec>h4 s{flex:1;height:2px;background:#111}
#reflib .rl-ppm-sec>h4 u{text-decoration:none;font-size:13px;margin-left:-13px;line-height:1}
#reflib .rl-ppm-row{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 10px}
#reflib .rl-ppm-cut{display:flex;flex-direction:column;gap:4px;min-width:0}
#reflib .rl-ppm-cut .lb{font-size:11px;display:flex;gap:6px;align-items:baseline;white-space:nowrap;overflow:hidden}#reflib .rl-ppm-cut .lb b{font-weight:700}#reflib .rl-ppm-cut .lb i{font-style:normal;margin-left:auto;font-size:10px;color:#888}
#reflib .rl-ppm-cut .mn{aspect-ratio:16/9;border:1px solid #111;background:#000;overflow:hidden;cursor:zoom-in}
#reflib .rl-ppm-cut .mn img{width:100%;height:100%;object-fit:cover;display:block}
#reflib .rl-ppm-cut .mn.card{display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:20px;cursor:default}
#reflib .rl-ppm-cut .cp{font-size:12.5px;text-align:center;line-height:1.5;min-height:38px;white-space:pre-line}
#reflib .rl-ppm-cut .cp small{display:block;font-size:10.5px;color:#777}
#reflib .rl-ppm-cut .sub{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#reflib .rl-ppm-cut .sub div{display:flex;flex-direction:column;gap:2px;min-width:0}
#reflib .rl-ppm-cut .sub img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;border:1px solid #bbb;cursor:pointer}
#reflib .rl-ppm-cut .sub span{font-size:9.5px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#reflib .rl-ppm-all{display:grid;grid-template-columns:repeat(9,1fr);gap:10px 0}
#reflib .rl-ppm-all div{display:flex;flex-direction:column;gap:2px;min-width:0;border-left:1px solid transparent}
#reflib .rl-ppm-all div.st{border-left:1px solid #111;padding-left:0}
#reflib .rl-ppm-all img,#reflib .rl-ppm-all .card{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#000;cursor:zoom-in}
#reflib .rl-ppm-all b{font-size:9.5px;font-weight:600;padding-left:3px}#reflib .rl-ppm-all span{font-size:9.5px;text-align:center;color:#333;line-height:1.35;padding:0 3px;white-space:pre-line}
#reflib .rl-ppm details{font-size:12.5px;color:#333}#reflib .rl-ppm details summary{cursor:pointer;color:#666}
#reflib .rl-ppm .rl-pl-pr .ko{color:#1d6b2f}#reflib .rl-ppm .rl-pl-pr code{background:#f3f3f1;color:#222;border-color:#ddd}#reflib .rl-ppm .rl-pl-pr .hd{color:#555}
#reflib .rl-ppm .rl-btn{background:#eee;color:#111;border-color:#ccc}
#reflib .rl-pl-memo{max-width:none;width:100%;box-sizing:border-box}
#openRef{background:var(--panel2);border:1px solid var(--border);color:var(--fg);border-radius:10px;padding:8px 14px;font-size:13px;font-family:inherit;cursor:pointer;display:flex;align-items:center;gap:7px}
#openRef:hover{border-color:var(--accent)}
`;
/* 12/22 — 작은 창에서 작업 화면이 너무 좁았다: 왼쪽 목록 접기 · 오른쪽 창 손잡이 · 윗줄 한 줄 유지 */
const css2=`
#reflib .rl-top{flex-wrap:nowrap}
#reflib .rl-tabs{min-width:0;overflow-x:auto;scrollbar-width:none;flex:0 .02 auto}#reflib .rl-tabs::-webkit-scrollbar{display:none}
#reflib .rl-q{flex:1 1 160px;min-width:80px}
#reflib .rl-sidebtn{all:unset;cursor:pointer;width:30px;height:30px;border-radius:8px;display:grid;place-items:center;color:var(--muted);border:1px solid var(--border);flex:none}
#reflib .rl-sidebtn:hover{color:var(--fg);border-color:#5a5955}
#reflib .rl-sidebtn svg{width:16px;height:16px}
#reflib.noside .rl-side{display:none}
/* 12/24 트리트에서 오른쪽 보기 창이 열리면 왼쪽 목록은 자리를 내주려 접힐 뿐(autoside) — 숨겨 못 박지 않는다. 단추로 언제든 다시 편다 */
#reflib .rl-btn.play.on{background:#2b2a26;border-color:var(--accent);color:var(--accent)}
#reflib .rl-split{width:12px;margin:0 -3px;z-index:5}
#reflib .rl-split:after{left:5px}
#reflib .rl-split:before{content:"";position:absolute;left:2px;top:50%;width:8px;height:44px;margin-top:-22px;border-radius:6px;background:#3a3936;border:1px solid #4a4945;z-index:1}
#reflib .rl-split:hover:before,#reflib.drag .rl-split:before{background:var(--accent);border-color:var(--accent)}
@media (max-width:1500px){
 #reflib .rl-top{gap:6px;padding:10px 12px}
 #reflib .rl-tab{padding:6px 8px;font-size:12.5px}
 #reflib .rl-side{width:205px;padding:12px 10px 30px}
 #reflib .rl-main{padding:12px 12px 60px}
 #reflib .rl-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
 #reflib .rl-btn{padding:6px 9px}
}
@media (max-width:1700px){ #reflib .rl-tab span em{display:none} }
@media (max-width:1550px){ #reflib .rl-tab.sub b{display:none} #reflib .rl-where{max-width:90px;overflow:hidden;text-overflow:ellipsis} }
@media (max-width:1150px){ #reflib .rl-btn .lbl{display:none} }
`;
const st=document.createElement("style"); st.textContent=css+css2; document.head.appendChild(st);
const CQ=!(window.CSS&&CSS.supports&&CSS.supports("width","1cqw"));
const cqFix=x=>CQ?x.replace(/(-?[\d.]+)cqw/g,"calc(var(--cq,10px)*$1)"):x;
let plRO=null;
const st2=document.createElement("style"); st2.textContent=cqFix(ppmCSS().split("\n").map(l=>l.replace(/^([^{}@]+)\{/,(m,a)=>a.split(",").map(x=>"#reflib "+x.trim()).join(",")+"{")).join("\n"))+`
#reflib .pl-bar{position:sticky;top:0;z-index:30;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:var(--panel2,#1f1e1c);border:1px solid var(--border,#333);border-radius:10px}
#reflib .pl-bar .rl-btn b{font-weight:800;margin-right:6px}
#reflib .pl-bar .sp{flex:1}
#reflib .pl-old>summary{cursor:pointer;padding:10px 2px;font-size:13px;opacity:.75}
#reflib .pl-oldin{display:flex;flex-direction:column;gap:16px;margin-top:8px}
#reflib .rl-ppm.pp-pr{border-radius:0;padding:14px 24px;gap:10px;margin:0 0 1.6cqw}
#reflib .pp-rf.miss{display:none}
#reflib .ppw img[src=""]{visibility:hidden} #reflib .pp-wait{background:#ececec !important;outline-color:#d8d8d8 !important} #reflib .pp-f.pp-wait::after{content:"생성 대기";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#a8a8a8;font-size:11px;letter-spacing:.04em}
`; document.head.appendChild(st2);

const root=document.createElement("div"); root.id="reflib";
root.innerHTML=`<div class="rl-top"><button class="rl-sidebtn" data-act="side" title="왼쪽 목록 접기 · 펴기"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2.5" width="13" height="11" rx="2"/><line x1="6" y1="2.5" x2="6" y2="13.5"/></svg></button><div class="rl-ttl">작업실<button class="rl-where" data-act="folder" title="다른 작업실로 바꿉니다 — 내 작업실 · 예전 라이브러리 · 다른 폴더"></button></div><div class="rl-tabs"></div>
<input class="rl-q" type="search" placeholder="검색: 브랜드, 내용, 태그, 파일명…  ( / )">
<span class="rl-sp"></span>
<button class="rl-btn add" data-act="add" title="영상 파일을 작업실에 넣습니다 — 창에 끌어다 놓아도 됩니다">＋ 영상 넣기</button>
<button class="rl-btn ai" data-act="ai" title="구조 분석에 쓸 내 AI(Claude · ChatGPT 구독 계정)를 연결합니다"></button>
<button class="rl-btn play" data-act="allplay" title="모션 ON: 보이는 카드가 전부 영상으로 움직입니다 · OFF: 멈춘 그림으로 봅니다 (마우스를 올리면 그 카드만 재생) — 탭마다 따로 기억해요"></button>
<button class="rl-btn" data-act="snd"></button>
<button class="rl-btn blue" data-act="basket" title="담아 둔 영상을 비교 재생에 한꺼번에 올립니다"></button>
<button class="rl-btn ic" data-act="close" title="작업실 닫기 (Esc)">✕</button></div>
<div class="rl-body"><div class="rl-side"></div><div class="rl-main"></div><div class="rl-split" title="끌어서 크기 조절 · 두 번 누르면 넓게 / 원래대로"></div><div class="rl-det"></div></div>`;
document.body.appendChild(root);
const $r=s=>root.querySelector(s);
const side=$r(".rl-side"), main=$r(".rl-main"), det=$r(".rl-det"), qi=$r(".rl-q");

/* 머리 줄에 단추 — 데이터 파일이 있을 때만 보인다 */
const btn=document.createElement("button"); btn.id="openRef"; btn.hidden=true;
btn.title="작업실 — 모은 레퍼런스를 보고, 구조를 뜯어보고, 기획 · 콘티까지 이어서 합니다";
btn.innerHTML=`<span class="hIcon"><svg class="hi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M3 11h18"/></svg></span> <span class="lbl">작업실</span>`;
const head=document.querySelector("main .head");
if(head){ const c=document.getElementById("openCmp"); c&&c.nextSibling ? head.insertBefore(btn,c.nextSibling) : head.appendChild(btn); }
btn.onclick=()=>open();

/* ★ 작업실은 누구에게나 열린다 (12/21).
   예전에는 E:\REF 의 데이터 파일이 있는 컴퓨터에서만 단추가 보였다. 이제는
   ① 골라 둔 폴더 → ② E:\REF(있으면) → ③ 없으면 '내 작업실'(저장 폴더\작업실) 순서로 찾고,
   ③ 에 아직 아무것도 없으면 빈 작업실로 연다. 데이터는 각자 넣은 것만 쌓인다. */
const OWN_DIR="작업실", OWN_FILE="작업실 데이터.json";
let OWN=false;                                   // 내 작업실(저장 폴더 안)을 쓰는 중인가
const emptyData=()=>({ref:[],tc:[],nc:[],ot:[],meta:{tags:[],folders:[]},ad:{ads:[],F:[],COPY:[],st:{},kt:null},ver:""});
async function ownPath(){ let d=""; try{ d=await currentOutDir() }catch(e){} if(!d) return null;
  return d.replace(/[\\/]+$/,"")+"\\"+OWN_DIR+"\\"+OWN_FILE; }
async function detect(){
  const cands=[LS.get("reflib_path"),...(LS.get("reflib_own")==="1"?[]:DEF_PATHS)].filter(Boolean);
  let ex=[]; try{ ex=await CG.filesExist(cands) }catch(e){}
  const i=ex.findIndex(Boolean);
  JSONPATH=i>=0?cands[i]:null; OWN=i<0;
  btn.hidden=false;
}
async function load(){
  if(D) return true;
  if(OWN){                                       // 내 작업실 — 파일이 아직 없으면 빈 채로 시작한다
    const p=await ownPath(); if(!p){ say("저장 폴더를 찾지 못했습니다"); return false; }
    JSONPATH=p; ROOT=p.replace(/[\\/][^\\/]*$/,"");
    let has=false; try{ has=(await CG.filesExist([p]))[0] }catch(e){}
    if(!has){ D=emptyData(); A=D.ad; AK={}; FN={}; FIDS=[]; return true; }
  }
  if(!JSONPATH) return false;
  try{
    const buf=await CG.readFile(JSONPATH);
    let txt=new TextDecoder("utf-8").decode(buf);
    if(/\.html?$/i.test(JSONPATH)){            // 정리본 HTML 안에 든 데이터를 그대로 읽는다
      const a=txt.indexOf('id="refdata">'); const b=txt.indexOf("</script>",a);
      if(a<0||b<0) throw new Error("no data"); txt=txt.slice(a+13,b);
    }
    D=JSON.parse(txt); txt=null;
  }catch(e){ D=null; say("작업실 데이터를 읽지 못했습니다"); return false; }
  for(const k of ["ref","tc","nc","ot"]) if(!Array.isArray(D[k])) D[k]=[];        // 비어 있는 칸이 있어도 열리게
  D.meta=D.meta||{}; D.meta.tags=D.meta.tags||[]; D.meta.folders=D.meta.folders||[];
  D.ad=D.ad||{}; D.ad.ads=D.ad.ads||[]; D.ad.F=D.ad.F||[]; D.ad.COPY=D.ad.COPY||[]; D.ad.st=D.ad.st||{};
  ROOT=JSONPATH.replace(/[\\/][^\\/]*$/,"");
  try{ const xb=await CG.readFile(ROOT+"\\00_REF 광고 구조 추가.json"); const X=JSON.parse(new TextDecoder("utf-8").decode(xb)); (X.ads||[]).slice().reverse().forEach(a=>{ if(a&&a.k&&a.beats&&!D.ad.ads.some(o=>o.k===a.k)) D.ad.ads.unshift(a); }); }catch(e){}   // 광고 구조 추가분(INDEX는 그대로 두고 여기서 합친다)
  A=D.ad; AK={}; A.ads.forEach(a=>AK[a.k]=a); FN={}; A.F.forEach(f=>FN[f.id]=f); FIDS=A.F.map(f=>f.id);
  return true;
}
const say=m=>{ try{ toast(m) }catch(e){} };

/* ---------- 칸마다 같은 꼴로 ---------- */
const P=(r,k)=>r[k]||"";
const SEC={
 ref:{name:"REF 보관함",n:()=>D.ref.length,items:()=>D.ref,
  desc:"모아 둔 레퍼런스 전부입니다.",
  filters:()=>[{k:"folder",label:"폴더",type:"select",opts:D.meta.folders,get:r=>[r.folder]},
   {k:"kind",label:"구분",opts:["광고","브랜드필름","뮤직비디오","예고편·영화","크리에이터 작업","기타"],get:r=>[r.kind]},
   {k:"tag",label:"태그 (여러 개 고르면 모두 가진 것)",opts:D.meta.tags,get:r=>r.tags,multi:1}]},
 tone:{name:"톤",n:()=>D.ref.filter(r=>r.tone>=2).length,seg:()=>["톤 영상","추린 톤 클립 "+D.nc.length],
  items:s=>s?D.nc:D.ref.filter(r=>r.tone>=2).sort((a,b)=>b.tone-a.tone),
  desc:"조명과 색이 분명해서 톤 기준으로 쓸 만한 것들입니다. 추린 톤 클립에는 씨드림용 프롬프트가 붙어 있어요.",
  filters:()=>[{k:"key",label:"밝기",opts:["로우키","미드키","하이키"],get:r=>[r.key]},
   {k:"light",label:"조명",opts:["단일하드라이트","소프트확산","프랙티컬","역광실루엣","색온도충돌","자연광","스튜디오클린","네온","톱라이트"],get:r=>r.light},
   {k:"pal",label:"팔레트",opts:["모노톤","어스톤","듀오톤","파스텔","고대비컬러","저채도","웜톤","쿨톤","블랙앤골드","틸오렌지"],get:r=>r.pal}]},
 gfx:{name:"그래픽",n:()=>D.ref.filter(r=>r.g).length,items:()=>D.ref.filter(r=>r.g).sort((a,b)=>(b.g.kinds||[]).length-(a.g.kinds||[]).length),
  desc:"2D 모션 · 3D · 타이포 · UI · 실사+CG 합성처럼 그래픽이 비중 있게 나오는 영상입니다. 초록 단추가 그래픽이 가장 잘 보이는 지점이에요.",
  filters:()=>[{k:"gk",label:"종류",opts:["3D그래픽","2D모션","타이포","UI","실사+CG합성","일러스트·애니","인포그래픽"],get:r=>r.g?r.g.kinds:[]},
   {k:"kind",label:"구분",opts:["광고","브랜드필름","뮤직비디오","크리에이터 작업","기타"],get:r=>[r.kind]}]},
 tc:{name:"트랜지션 클립",n:()=>D.tc.length,items:()=>D.tc,
  desc:"장면이 넘어가는 순간만 짧게 잘라 모아 둔 트랜지션 클립입니다.",
  filters:()=>[{k:"type",label:"유형",opts:["매치컷-형태","매치컷-동작","오브젝트와이프","통과","화면속으로","휩팬","줌","마스크·그래픽","모프","라이트","회전","기타"],get:r=>[r.type]},
   {k:"st",label:"표시",opts:["★","NEW"],get:r=>[r.star?"★":"",r.new?"NEW":""]}]},
 ot:{name:"원테이크 클립",n:()=>D.ot.length+(D.ota?D.ota.length:0),seg:()=>D.ota?["추림 85","전체 "+D.ota.length]:null,items:s=>s?D.ota:D.ot,
  desc:"카메라가 장소를 끊김 없이 넘어가는 원테이크 공간이동 클립입니다. 추림 85는 고른 것, 전체는 폴더별로 전부예요.",
  filters:()=>[{k:"st",label:"표시",opts:["★"],get:r=>[r.star?"★":""]},{k:"cat",label:"폴더",type:"select",opts:D.ota?[...new Set(D.ota.map(r=>r.cat))]:[],get:r=>[r.cat||""]}]},
 ad:{name:"광고 구조 분석",n:()=>A.ads.length,seg:()=>hasStats()?["한눈에 보기","광고별 구조 "+A.ads.length,"연출 장치별로 "+(D.pat?Object.keys(D.pat.p).length:"")]:null,items:()=>A.ads,
  desc:"영상을 장면 단위로 뜯어 본 것입니다. 장면마다 맡은 역할과 컷 리듬 · 소리 · 톤이 정리돼 있어요.",
  filters:()=>[{k:"st",label:"구조",type:"select",opts:[...new Set(A.ads.map(a=>a.st))],get:a=>[a.st]},
   {k:"f",label:"생각의 틀",opts:FIDS,list:1,lab:id=>id+" "+FN[id].name,get:a=>a.f.map(x=>x[0])},
   {k:"lang",label:"구분",opts:["한국어","외국어"],get:a=>[a.kr?"한국어":"외국어"]},
   {k:"gn",label:"음악 장르",opts:Object.keys(GC),get:a=>a.bgm&&a.bgm.music?a.bgm.music.genre:[]},
   {k:"fe",label:"음악 느낌",opts:["신나는","힘 있는","강렬한","웅장한","산뜻한","공간감 있는","따뜻한","잔잔한","담담한","진지한","차분한"],get:a=>a.bgm&&a.bgm.music?[a.bgm.music.feel[0]]:[]},
   {k:"bg",label:"소리",opts:["음악 주도","말 주도","반반","컷=악센트","빌드업","정적 활용","브랜드 앞 정적","브랜드=타격"],get:a=>a.bgm?a.bgm.tags:[]},
   {k:"tk",label:"톤",opts:["로우키","미드키","하이키"],get:a=>a.tone?[a.tone.m.key]:[]},
   {k:"tl",label:"룩",opts:["매트 블랙","틸·오렌지","하이라이트 롤오프","장면별 톤 전환","저채도","고채도","따뜻한 색","차가운 색"],get:a=>a.tone?a.tone.look.split(" · "):[]}]},
 plan:{name:"트리트",n:()=>TLL.length+PLL.length,items:()=>[],filters:()=>[],
  desc:"모아 둔 레퍼런스를 근거로 잡은 기획안을 프로젝트마다 한 장으로 모아요. 브리프 · REF 근거 · 연출 장치 · 구조안 · 톤 순서이고, 근거 카드를 누르면 그 영상이 그 순간으로 열려요."},
 board:{name:"톤 보드",n:()=>BL.length,items:()=>[],filters:()=>[],
  desc:"프로젝트마다 PPM처럼 레퍼런스를 모아 톤을 정하는 판입니다. 톤 · 빛 · 이미지 · 장소·미술 · 의상 · 결과물 칸에 그림을 모으면 기준 수치를 재고, 결과물을 같은 자로 비교해요. Claude에게 '○○ 보드로 프롬프트 짜 줘'라고 하면 이 보드를 읽어요."},
};
/* 항목 하나를 화면에 쓸 꼴로 */
/* 카드 그림 — 내 작업실은 「_그림」 폴더의 파일, 예전 것은 데이터 안의 그림을 그대로 */
function psrc(p,v){ if(!p||/^(data:|file:|https?:|blob:)/i.test(p)) return p||""; return fileUrl(ROOT+SEP()+p.replace(/[\\/]/g,SEP()))+(v?"?v="+v:""); }
async function keepPoster(r,u){ if(!u||!u.startsWith("data:")||!OWN||!ROOT) return u;
  try{ const b=atob(u.split(",")[1]), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i);
    await CG.writeFile(ROOT+SEP()+"_그림"+SEP()+r.id+".jpg",a); r.poster="_그림/"+r.id+".jpg"; r.pv=Date.now(); return r.poster; }catch(e){ r.poster=u; return u; } }
function view(r){
  const lp=sec==="look"||sec==="board"||sec==="plan";
  if(sec==="ad"||r.beats) return {kind:"ad",title:adName(r),sub:r.og||r.fl,src:r.src,alt:r.alt,poster:r.beats[0]?.th||"",t:0,dur:r.len,file:r.file};
  if(sec==="tc"||sec==="ot"||(sec==="tone"&&seg===1)||(lp&&!r.pts))
    return {kind:(sec==="tone"||lp)?"nc":sec,title:r.note,sub:"",src:r.src,alt:"",poster:psrc(r.poster,r.pv),t:0,dur:r.b-r.a,file:r.file,no:r.no};
  const t=sec==="gfx"&&r.g?r.g.t:(sec==="tone"?r.tt:(r.pts[0]?.t||0));
  const poster=sec==="gfx"?r.gposter:(sec==="tone"?r.tposter:r.poster);
  return {kind:"ref",title:r.name,sub:sec==="tone"?(r.tnote||r.sum):(sec==="gfx"&&r.g?r.g.note:r.sum),src:r.src,alt:r.alt,poster:psrc(poster||r.poster,r.pv),t,dur:r.dur,file:r.file};
}

/* ---------- 왼쪽: 고르기 ---------- */
/* 앞의 셋은 일의 순서(모으기 → 뜯어보기 → 기획), 뒤의 셋은 모은 것을 골라 보는 모음 */
function drawTabs(){
  const tab=(k,no)=>{ const s=SEC[k]; return `<button class="rl-tab ${no?"flow":"sub"} ${k===sec?"on":""}" data-sec="${k}">${no?`<i class="no">${no}</i>`:""}<span>${s.name.replace(/ 클립$/,"<em> 클립</em>").replace(/^광고 /,"<em>광고 </em>")}</span><b>${s.n()}</b></button>`; };
  $r(".rl-tabs").innerHTML=tab("ref",1)+`<i class="ar">›</i>`+tab("ad",2)+`<i class="ar">›</i>`+tab("plan",3)+`<i class="gap"></i>`+tab("tone")+tab("gfx")+tab("tc")+tab("ot");
}
const hasStats=()=>!!(A&&A.st&&A.st.all);          // 여러 편을 묶은 통계(한눈에 보기)는 예전 라이브러리에만 있다
function drawSide(){
  if(sec==="ad"&&!hasStats()) seg=1;
  const S=SEC[sec]; let h="";
  const segs=S.seg&&S.seg();                    // 나눠 볼 것이 없는 칸은 null 을 준다 (예: 전체 목록이 없는 원테이크)
  if(segs&&segs.length) h+=`<h5>보기</h5><div class="rl-segs">${segs.map((s,i)=>`<button class="rl-seg ${i===seg?"on":""}" data-seg="${i}">${E(s)}</button>`).join("")}</div>`;
  if(sec==="ad"&&seg===2) h+=patSide();
  if(sec==="board") h+=boardSide();
  if(sec==="plan") h+=planSide();
  if(sec==="ad"&&OWN) h+=`<button class="rl-btn add" data-act="pickan" style="width:100%;margin-bottom:6px">＋ 영상 분석하기</button>`;
  const showF=!(sec==="ad"&&seg!==1)&&sec!=="board"&&sec!=="plan";
  if(showF){
    const base=S.items(seg);
    for(const f of S.filters()){
      if(sec==="tone"&&seg===1&&!["key","light","pal"].includes(f.k)) continue;
      if(f.type==="select"){
        h+=`<h5>${f.label}</h5><select class="rl-sel" data-k="${f.k}"><option value="">전체</option>${f.opts.map(o=>`<option ${sel[f.k]===o?"selected":""}>${E(o)}</option>`).join("")}</select>`;
      }else{
        const cnt={}; base.forEach(r=>(f.get(r)||[]).forEach(v=>cnt[v]=(cnt[v]||0)+1));
        const opts=f.opts.filter(o=>cnt[o]);
        if(!opts.length) continue;
        h+=`<h5>${f.label}</h5><div class="rl-fl ${f.list?"col":""}">${opts.map(o=>{const on=f.multi?(sel[f.k]||[]).includes(o):sel[f.k]===o;
          return f.list?`<button class="rl-f rl-fr ${on?"on":""}" data-k="${f.k}" data-v="${E(o)}">${ficon(o,18)}<span>${E(FN[o].name)}</span><i>${cnt[o]}</i></button>`
            :`<button class="rl-f ${on?"on":""}" data-k="${f.k}" data-v="${E(o)}">${E(o)}<i>${cnt[o]}</i></button>`}).join("")}</div>`;
      }
    }
    h+=`<div class="rl-cnt" id="rlCnt"></div>`;
  }
  if(sec==="plan"&&(OWN||TMODE)) h+=`<div class="rl-desc">트리트 — 흰 쪽(CONCEPT · TONE · TREATMENT) 위에 막마다 컷을 놓는 콘티입니다. 끌어 옮기고, 두 번 눌러 고쳐 쓰세요.<br><br>오른쪽 [내 REF]에서 모아 둔 영상의 장면을 컷 위에 올리고, 누르면 그 구간만 재생돼요.<br><br>내 Claude · Codex 에서 이야기하며 짜면 reftown MCP 로 이 화면에 바로 반영됩니다 — [Claude · Codex] 단추에 연결하는 법이 있어요.</div>`;
  else h+=`<div class="rl-desc">${E(S.desc)}<br><br>${sec==="board"||sec==="plan"||(sec==="ad"&&seg===2)?"열린 영상은 ← → 로 앞뒤, Esc 로 닫기.":"카드에 마우스를 올리면 재생되고, 누르면 오른쪽에 크게 열려요. ← → 로 앞뒤 영상, Esc 로 닫기."}</div>`;
  if(D.ver) h+=`<div class="rl-desc" style="opacity:.6">데이터 ${E(D.ver)}</div>`;
  side.innerHTML=h;
}
function filtered(){
  const S=SEC[sec]; const qq=q.trim().toLowerCase();
  return S.items(seg).filter(r=>{
    if(!(sec==="ad"&&seg!==1)) for(const f of S.filters()){ const v=sel[f.k]; if(!v||(Array.isArray(v)&&!v.length)) continue;
      const have=f.get(r)||[]; if(f.multi){ if(!v.every(x=>have.includes(x))) return false } else if(!have.includes(v)) return false }
    if(qq){ const s=JSON.stringify(sec==="ad"?[r.brand,r.title,r.orig,r.msg,r.con,r.copy,r.og,r.fl,r.f,r.file,r.beats.map(b=>b.w)]
      :[r.name,r.file,r.sum,r.tags,r.note,r.type,r.folder,r.pts,r.tnote,r.g,r.prompt,r.use]).toLowerCase(); if(!s.includes(qq)) return false }
    return true });
}

/* ---------- 가운데 ---------- */
/* 아직 아무것도 없는 칸 — 무엇을 하면 채워지는지 알려 준다 */
const EMPTY={
 ref:["아직 모은 영상이 없어요","레퍼런스로 삼을 영상을 넣으면 여기에 카드로 쌓입니다."],
 tone:["톤 기준으로 삼을 영상이 아직 없어요","조명과 색이 분명한 영상에 톤 표시를 해 두면 여기에 모입니다."],
 gfx:["그래픽 레퍼런스가 아직 없어요","2D 모션 · 3D · 타이포처럼 그래픽이 돋보이는 영상을 표시해 두면 여기에 모입니다."],
 tc:["트랜지션 클립이 아직 없어요","영상에서 장면이 넘어가는 순간만 짧게 잘라 모아 두는 칸입니다."],
 ot:["원테이크 클립이 아직 없어요","카메라가 끊김 없이 이어지는 구간을 잘라 모아 두는 칸입니다."],
 ad:["구조를 뜯어본 영상이 아직 없어요","모은 영상을 고르면 AI가 장면 단위로 뜯어서, 장면마다 맡은 역할(훅 · 설정 · 전개 · 클라이맥스 …)과 메시지 · 컷 리듬 · 카피 · 가져다 쓸 점을 여기에 정리합니다."]
};
function emptyView(k){ const e=EMPTY[k];
  const add=k==="ref"&&OWN?`<p class="sm">영상 파일을 이 창에 끌어다 놓아도 됩니다 · 추출 기록에서는 오른쪽 클릭 → 작업실에 담기</p>`:"";
  return `<div class="rl-empty rl-empty-big"><b>${e[0]}</b><p>${e[1]}</p>${add}</div>`; }
function apply(keepDet){
  if(sec==="ad"&&!hasStats()) seg=1;
  apply0(keepDet);
  if(sec==="ad"&&OWN&&A.ads.length&&!main.querySelector(".rl-abar")) main.insertAdjacentHTML("afterbegin",`<div class="rl-abar"><span>AI가 장면 단위로 뜯어 본 영상입니다. 카드를 누르면 구조가 열려요.</span></div>`);
  guideIn(); allScan(); drawTop(); root.classList.toggle("inplan",sec==="plan"); zoomLock();
}
function apply0(keepDet){
  stopHover();
  if(!keepDet) closeDet();
  if(EMPTY[sec] && !SEC[sec].n()){ list=[]; main.innerHTML=emptyView(sec); main.scrollTop=0;
    const c0=document.getElementById("rlCnt"); if(c0) c0.textContent="0개"; return; }
  if(sec==="ad"&&seg===0){ list=A.ads; main.innerHTML=overview(); main.scrollTop=0; return; }
  if(sec==="ad"&&seg===2){ main.innerHTML=patView(); main.scrollTop=0; return; }
  if(sec==="pt"){ list=[]; main.innerHTML=ptView(); main.scrollTop=0; return; }
  if(sec==="board"){ main.innerHTML=boardView(); main.scrollTop=0; bMeasureMissing(); return; }
  if(sec==="plan"&&(OWN||TMODE)&&window.PLANBOARD){ PLANBOARD.mount(main,pbApi()); return; }
  if(sec==="plan"){ main.innerHTML=planView(); main.scrollTop=0; plVideos(); const P0=PLD; plFill(P0).then(ok=>{ if(ok&&PLD===P0&&sec==="plan"){ const y=main.scrollTop; main.innerHTML=planView(); main.scrollTop=y; plVideos(); } plCache(); }); return; }
  list=filtered(); if(sec==="ad"&&sel.f) list.sort((x,y)=>(x.f[0]?.[0]===sel.f?0:1)-(y.f[0]?.[0]===sel.f?0:1));
  const c=document.getElementById("rlCnt"); if(c) c.textContent=list.length+"개";
  main.innerHTML=list.length?`<div class="rl-grid"></div><div class="rl-more"></div>`:`<div class="rl-empty">조건에 맞는 영상이 없어요.</div>`;
  main.scrollTop=0; shown=0; more();
  const m=main.querySelector(".rl-more"); if(m) io.observe(m);
}
const io=new IntersectionObserver(es=>{ if(es[0].isIntersecting && shown<list.length) more(); },{root:null,rootMargin:"900px"});
function more(){
  const g=main.querySelector(".rl-grid"); if(!g) return;
  const n=Math.min(list.length,shown+60); let h="";
  for(let i=shown;i<n;i++) h+=card(list[i],i);
  g.insertAdjacentHTML("beforeend",h); shown=n; if(allOn()) allScan();
}
function tlbar(a,mk){
  const L=a.len||1; let h=`<div class="rl-tl">`;
  for(const b of a.beats){ const d=Math.max(.3,b.e-b.s);
    h+=`<button class="rl-sg" data-t="${b.s}" style="flex:${d} 1 0;background:${RC[b.r]||"#555"}" title="${E(tc(b.s)+" "+b.r+" — "+b.w)}">${E(b.r)}</button>` }
  h+="</div>"; if(!mk) return h;
  let m=""; if(a.pa!=null&&a.pa<=L) m+=`<i class="rl-mk" style="left:${Math.min(96,Math.max(4,a.pa/L*100))}%">제품 ${tcs(a.pa)}</i>`;
  if(a.ba!=null&&a.ba<=L&&Math.abs((a.ba-(a.pa??-99))/L)>.12) m+=`<i class="rl-mk b" style="left:${Math.min(96,Math.max(4,a.ba/L*100))}%">브랜드 ${tcs(a.ba)}</i>`;
  return `<div class="rl-tlw">${h}${m}</div>`;
}
function card(r,i){
  const v=view(r); const inB=basket.some(b=>b.src===v.src);
  let chips="";
  if(v.kind==="ref") chips=(sec==="gfx"&&r.g?r.g.kinds.map(x=>`<span class="rl-chip g">${E(x)}</span>`).join(""):"")+
    (sec==="tone"?[r.key,...r.light,...r.pal].filter(Boolean).slice(0,5).map(x=>`<span class="rl-chip h">${E(x)}</span>`).join(""):r.tags.slice(0,4).map(x=>`<span class="rl-chip">${E(x)}</span>`).join(""))+(OWN&&sec==="ref"&&AK[r.id]?`<span class="rl-chip h">구조 분석됨</span>`:"");
  if(v.kind==="tc") chips=`<span class="rl-chip">${E(r.type)}</span>`;
  if(v.kind==="nc") chips=[r.key,...r.light,...r.pal].filter(Boolean).slice(0,5).map(x=>`<span class="rl-chip h">${E(x)}</span>`).join("");

  const badge=v.kind==="ref"&&v.t?`<span class="rl-badge">${tcs(v.t)}</span>`:(r.star?`<span class="rl-badge">★</span>`:"");
  const body=v.kind==="ad"
    ?`<div class="rl-t">${E(v.title)}</div><div class="rl-og">${E(v.sub)}</div>`
    :`<div class="rl-t">${E(v.title)}</div>${v.sub?`<div class="rl-s">${E(v.sub)}</div>`:""}<div class="rl-chips">${chips}</div>`;
  const strip=v.kind==="ad"&&r.tone?`<div class="rl-pal">${r.tone.pal.map(p=>`<i style="flex:${p[1]};background:${p[0]}"></i>`).join("")}</div>`:"";
  return `<div class="rl-card ${i===cur?"cur":""}" data-i="${i}"><div class="rl-th">${v.poster?`<img loading="lazy" src="${v.poster}">`:""}${badge}${inB?`<span class="rl-in">◫ 담김</span>`:""}${v.dur?`<span class="rl-tm">${tcs(v.dur)}</span>`:""}${OWN?`<button class="rl-del" data-del="${i}" title="${v.kind==="ad"?"이 구조 분석 지우기":"작업실에서 빼기"}">✕</button>`:""}</div>${strip}<div class="rl-cb">${body}</div></div>`;
}


/* ---------- 소리는 한 번에 하나만 ----------
   소리가 나는 영상이 재생을 시작하면, 라이브러리 안팎의 다른 영상(앱 본 화면 포함)을 멈춘다. 미리보기·스틸용 숨은 영상은 원래 무음. */
document.addEventListener("play",e=>{
  const v=e.target; if(!(v instanceof HTMLVideoElement)||v.muted||!root.contains(v)) return;
  document.querySelectorAll("video").forEach(o=>{ if(o!==v&&!o.paused&&!o.muted){ try{o.pause()}catch(x){} } });
  if(hov&&hov!==v) stopHover();
},true);
/* ---------- 마우스를 올리면 재생 ---------- */
let hov=null;
function vidEl(v,t,ctrl){
  const el=document.createElement("video");
  el.playsInline=true; el.preload="auto"; if(ctrl) el.controls=true;
  el.muted=!sound; el.dataset.alt=v.alt?absPath(v.alt):"";
  const a0=absPath(v.src), k0=a0.toLowerCase();
  el.src=fileUrl(playPath(a0))+(t?"#t="+t:"");
  el.addEventListener("loadedmetadata",()=>{ if(!el.videoWidth) el.dispatchEvent(new CustomEvent("rl-black")); });      // 열리긴 했는데 그림이 없다 (소리만 읽힌 것)
  el.addEventListener("error",()=>{
    if(PREV[k0]&&!el.dataset.pvx){ el.dataset.pvx=1; delete PREV[k0]; savePrev(); el.src=fileUrl(a0)+(t?"#t="+t:""); return; }      // 사본이 지워졌다 — 원본으로 돌아가 다시 본다
    if(el.dataset.alt&&!el.dataset.tried){ el.dataset.tried=1; el.src=fileUrl(el.dataset.alt)+(t?"#t="+t:""); return; }
    el.dispatchEvent(new CustomEvent("rl-miss"));
  });
  return el;
}
function stopHover(){ if(hov){ try{hov.pause()}catch(e){} hov.remove(); hov=null; } }
main.addEventListener("mouseover",e=>{
  const th=e.target.closest(".rl-th"); if(!th||th.querySelector("video")) return;
  const c=th.closest(".rl-card"); const r=list[+c.dataset.i]; if(!r) return;
  stopHover(); const v=view(r); const el=vidEl(v,v.t); el.muted=true; el.dataset.prev="1"; el.autoplay=true; th.appendChild(el); hov=el;
  el.play().catch(()=>{});
});
main.addEventListener("mouseout",e=>{
  const th=e.target.closest(".rl-th"); if(!th||th.contains(e.relatedTarget)) return;
  if(hov&&th.contains(hov)) stopHover();
});

/* ---------- 오른쪽: 크게 보기 — 편집실 모니터 ----------
   위: 영상 (창을 넓히면 같이 커진다)
   그 아래: 구조 · 음악 · 음량 · DI 트랙이 노란 재생헤드 하나를 같이 쓴다. 어디든 누르거나 끌면 그 지점으로 간다.
   맨 아래: 요약 · 장면·DI · 소리 · 카피·편집 */
let dvid=null, dtab="sum", kcSel=0, phRaf=0, entView=false, entSel=0;
const KC=["#5fb8a8","#a98bd8","#d9a05b","#e08aa8","#7fa8d9","#9cc56a"], CN=["①","②","③","④","⑤","⑥","⑦","⑧"];
const FI={
 F1:'<rect x="3" y="5" width="12" height="8" rx="2"/><path d="M6 13v3l3-3"/><rect x="13" y="12" width="12" height="8" rx="2"/><path d="M22 20v3l-3-3"/>',
 F2:'<rect x="3" y="17" width="5" height="5"/><rect x="12" y="5" width="13" height="17"/><path d="M8.5 16.5l3-3"/>',
 F3:'<rect x="2" y="12" width="5" height="5"/><rect x="8.5" y="12" width="5" height="5"/><rect x="15" y="12" width="5" height="5"/><rect x="21" y="11" width="5" height="5" transform="rotate(35 23.5 13.5)"/>',
 F4:'<path d="M3 7v14M6.5 7v14M8.5 7v14M10 7v14M11.2 7v14M15 7v14M22 7v14"/>',
 F5:'<rect x="2" y="9" width="6" height="10" rx="1"/><rect x="11" y="9" width="6" height="10" rx="1"/><rect x="20" y="9" width="6" height="10" rx="1"/><path d="M1 14h26"/>',
 F6:'<rect x="3" y="6" width="22" height="16" rx="1"/><path d="M14 6v16"/><path d="M3.8 6.8h9.4v14.4H3.8z" fill="currentColor" stroke="none" opacity=".4"/>',
 F7:'<path d="M3 14h6"/><path d="M11 14h5m-2-2.5l2.5 2.5-2.5 2.5"/><path d="M19 14h7M22.5 10.5v7"/>',
 F8:'<rect x="4" y="5" width="20" height="18" rx="2"/><path d="M9 14l3.5 3.5L19 11"/>',
 F9:'<path d="M2 8h8M6 8v11"/><path d="M12 13.5h3m-1.5-2l2 2-2 2"/><rect x="18" y="8" width="8" height="11" rx="1"/><path d="M18 17l3-3 2 2 3-3"/>',
 F10:'<rect x="8" y="3" width="12" height="22" rx="2.5"/><path d="M10.5 8h7M10.5 12h7M10.5 16h4.5"/>',
 F11:'<path d="M3 6l10 8M3 14h10M3 22l10-8"/><circle cx="19" cy="14" r="4.5"/>',
 F12:'<path d="M2 14h22"/><path d="M21 11l3 3-3 3"/><circle cx="6" cy="14" r="1.8"/><circle cx="11" cy="14" r="1.8"/><circle cx="16" cy="14" r="1.8"/>',
};
const ficon=(id,s=22)=>`<svg class="rl-fi" viewBox="0 0 28 28" width="${s}" height="${s}" aria-hidden="true">${FI[id]||""}</svg>`;
function closeDet(){ DR=null; cancelAnimationFrame(phRaf); if(dvid){ try{dvid.pause()}catch(e){} } dvid=null; det.innerHTML=""; root.classList.remove("det"); cur=-1; if(root.classList.contains("autoside")) root.classList.remove("noside","autoside");
  main.querySelectorAll(".rl-card.cur,.rl-map tr.cur").forEach(x=>x.classList.remove("cur")); }
function li(arr){ return arr&&arr.length?`<ul class="rl-ul">${arr.map(x=>`<li>${E(x)}</li>`).join("")}</ul>`:""; }
/* 보기 창에 띄운 것 — REF 보관함 에서 구조 분석이 끝난 영상을 누르면 분석 내용을 그대로 띄운다 (12/22) */
let DR=null; function cR(){ return DR||list[cur]; }
function openDet(i){
  const r0=list[i]; if(!r0) return; const r=(OWN&&sec!=="ad"&&!r0.beats&&AK[r0.id])?AK[r0.id]:r0; DR=r; cur=i; stopHover(); cancelAnimationFrame(phRaf);
  main.querySelectorAll(".rl-card.cur,.rl-map tr.cur").forEach(x=>x.classList.remove("cur"));
  const ce=main.querySelector(`.rl-card[data-i="${i}"]`); if(ce){ ce.classList.add("cur"); ce.scrollIntoView({block:"nearest"}); }
  const tr=main.querySelector(`.rl-map tr[data-k="${r.k}"]`); if(tr) tr.classList.add("cur");
  const v=view(r), isAd=v.kind==="ad"; root.classList.add("det"); kcSel=0; entSel=0;
  if(sec==="plan"&&!root.classList.contains("noside")) root.classList.add("noside","autoside");      // 좁아지니 왼쪽 목록을 잠깐 접는다 — 닫으면 되돌린다
  const inB=basket.some(b=>b.src===v.src);
  if(dvid){ try{dvid.pause(); dvid.removeAttribute("src"); dvid.load();}catch(e){} dvid=null; } stopHover(); det.innerHTML=`<div class="rl-dbar"><div class="rl-dtop"><div class="rl-dname" title="${E(isAd?adName(r):v.title)}">${E(isAd?adName(r):v.title)}</div>
      <button class="rl-btn ic" data-act="prev" title="이전 영상 (←)">‹</button><button class="rl-btn ic" data-act="next" title="다음 영상 (→)">›</button>
      <button class="rl-btn ic" data-act="x" title="닫기 (Esc)">✕</button></div><div class="rl-dacts">
      ${OWN&&!isAd?`<button class="rl-btn main" data-act="${AK[r.id]?"toad":"analyze"}" title="${AK[r.id]?"이 영상의 구조 분석을 엽니다":"AI가 이 영상을 장면 단위로 뜯어 구조를 정리합니다"}">${AK[r.id]?"구조 보기":"구조 분석"}</button>`:""}
      <button class="rl-btn ${OWN&&!isAd?"":"main"}" data-act="grab" title="이 영상을 추출 대기열에 넣습니다">컷 추출</button>
      ${OWN?(isAd?`<button class="rl-btn" data-act="reanalyze" title="AI에게 이 영상을 다시 읽힙니다 (지금 분석을 덮어씁니다)">다시 분석</button>`:""):`<button class="rl-btn" data-act="toboard" title="지금 보이는 장면을 톤 보드에 담습니다">보드에 담기</button>`}
      <button class="rl-btn ${inB?"on":""}" data-act="add" title="비교 재생에 함께 올릴 영상으로 담습니다 (최대 4개)">${inB?"비교에 담김":"비교에 담기"}</button>
      <button class="rl-btn" data-act="reveal" title="탐색기에서 파일 위치를 엽니다">위치</button>
      ${OWN?`<button class="rl-btn" data-act="drop" title="${isAd?"이 구조 분석을 지웁니다 (영상은 남습니다)":"작업실에서 뺍니다 (원본 영상 파일은 지우지 않습니다)"}">${isAd?"분석 지우기":"빼기"}</button>`:""}
      </div></div>
    <div class="rl-stage"><div class="rl-dv"><i class="rl-grip" title="끌어서 영상 크기 조절 · 두 번 누르면 기본 크기로"></i></div>${tracks(r,v)}</div>
    <div class="rl-hsplit" title="끌어서 영상과 설명 크기 조절 · 두 번 누르면 2:3으로"></div>
    <div class="rl-lower">${isAd?`<div class="rl-dtabs">${[["sum","요약"],["scene","장면 · DI"],["sound","소리 · 편집"],["copy","카피"]].map(([k,l])=>`<button class="rl-dtab ${k===dtab?"on":""}" data-dtab="${k}">${l}</button>`).join("")}</div>`:""}
    <div class="rl-db">${isAd?adPane(r,dtab):refBody(r,v)}</div></div>`;
  applyStage();
  const box=det.querySelector(".rl-dv");
  const mount=()=>{ const el=dvid=vidEl(v,v.t,true); el.autoplay=true; box.appendChild(el);
    el.addEventListener("rl-miss",()=>makePrev(v,box,el,mount)); el.addEventListener("rl-black",()=>makePrev(v,box,el,mount));
    el.addEventListener("loadedmetadata",()=>fitLabels());
    el.play().catch(x=>{ if(dvid===el&&x&&x.name==="NotAllowedError"){ el.muted=true; el.play().catch(()=>{}); } }); };
  mount();
  requestAnimationFrame(fitLabels); tick();
}
/* 크롬이 못 그리는 영상 — 재생용 mp4 사본을 한 번 만들어 그 자리에 끼운다. 파일이 정말 없을 때만 "찾지 못했어요" 라 한다 */
const prevTried=new Set();
async function makePrev(v,box,el,mount){
  const src=absPath(v.src), key=src.toLowerCase();
  const msg=h=>{ if(!box.isConnected) return; let m=box.querySelector(".rl-dmiss"); if(!m){ m=document.createElement("div"); m.className="rl-dmiss"; box.appendChild(m); } m.innerHTML=h; };
  const no="이 영상은 여기서 재생되지 않아요.<br><small>구조 분석 · 컷 추출 · 내보내기는 그대로 됩니다</small>";
  try{ el.pause() }catch(e){} if(dvid===el) dvid=null; el.remove();
  let q=null; try{ q=await CG.probe(src) }catch(e){}
  if(!q||!q.ok) return msg(`영상 파일을 찾지 못했어요.<br>옮기거나 이름을 바꾸셨다면 데이터를 다시 만들어야 이어져요.<br><small>${E(v.file||"")}</small>`);
  if(prevTried.has(key)||!CG.makePreview) return msg(no);
  prevTried.add(key);
  let dir=""; try{ dir=((await ownPath())||"").replace(/[\\/][^\\/]*$/,"") }catch(e){}
  if(!dir) return msg(no);
  let h=0; for(let i=0;i<key.length;i++) h=(h*31+key.charCodeAt(i))>>>0;
  const dest=dir+"\\_미리보기\\"+src.replace(/^.*[\\/]/,"").replace(/\.[^.]+$/,"").replace(/[^\w가-힣 .\-]/g,"_").slice(0,60)+"_"+h.toString(36)+".mp4";
  const sub="<br><small>원본은 그대로 둡니다 · 한 번 만들면 다음부터는 바로 열려요</small>";
  msg("이 형식은 바로 재생되지 않아 <b>재생용 사본</b>을 만드는 중입니다…"+sub);
  let res=null; try{ res=await CG.makePreview(src,dest,"rp"+Date.now(),m=>{ if(typeof m.percent==="number") msg("재생용 사본을 만드는 중입니다 · <b>"+m.percent.toFixed(0)+"%</b>"+sub); }) }catch(e){}
  if(!res||!res.ok) return msg(no);
  PREV[key]=res.path; savePrev();
  if(box.isConnected){ const m=box.querySelector(".rl-dmiss"); if(m) m.remove(); mount(); }
}
/* 분석 글 속 「1.1초」 「77.2초」를 누르면 그 시점으로 — AI 가 시점을 글로만 적어 둔 분석이 많다 (12/22) */
const SECRE=/(\d{1,3}(?:\.\d)?)초(에는|에|부터|까지|쯤|께|,|\s|$)/g;
function secLinks(txt,len){ return E(txt||"").replace(SECRE,(m,n,tail)=>{ const t=+n; return (len&&t>len+0.5)?m:`<button class="lk sec" data-seek="${t}">${n}초</button>${tail}`; }); }
function secSteps(txt,len){ const out=[]; String(txt||"").replace(/(\d{1,3}(?:\.\d)?)초(?:에는|에|부터)\s*([^.。]*?)(?=[,.。]|\d{1,3}(?:\.\d)?초|$)/g,(m,n,l)=>{ const t=+n; if(!(len&&t>len+0.5)&&!out.some(x=>Math.abs(x[0]-t)<0.3)) out.push([t,String(l).trim().slice(0,60)]); return m; }); return out; }
function seekDet(t,hold){ if(!dvid) return; try{ dvid.currentTime=Math.max(0,+t||0) }catch(e){} if(hold) dvid.pause(); else if(dvid.paused) dvid.play().catch(()=>{}); }
/* 영상칸 : 설명칸 = 2 : 3 이 기본. 경계선을 끌어 바꾸고, 정한 비율은 기억한다 */
const STAGE_MIN=260, LOWER_MIN=96;            // 설명칸은 탭 줄만 남을 만큼까지 줄일 수 있다 (12/27 — 영상을 원하는 만큼 크게)
function stageFrac(){ const f=parseFloat(LS.get("reflib_stage")); return f>0.15&&f<0.9?f:0.4; }
function applyStage(px){ const st=det.querySelector(".rl-stage"); if(!st) return; const bar=det.querySelector(".rl-dbar"), hs=det.querySelector(".rl-hsplit"), H=det.clientHeight-(bar?bar.offsetHeight:46)-(hs?hs.offsetHeight:9);
  const fixed=[...st.children].filter(x=>!x.classList.contains("rl-dv")).reduce((s,x)=>s+x.offsetHeight,0);
  const minH=Math.max(STAGE_MIN,fixed+190);          // 영상이 최소 130px은 보이게
  let h=px!=null?px:Math.round(H*stageFrac()); h=Math.max(minH,Math.min(H-LOWER_MIN,h)); st.style.height=h+"px"; return h/H; }
new ResizeObserver(()=>{ if(root.classList.contains("det")) applyStage(); }).observe(det);
det.addEventListener("mousedown",e=>{ const s=e.target.closest(".rl-hsplit"); if(!s) return; e.preventDefault();
  const st=det.querySelector(".rl-stage"), y0=e.clientY, h0=st.offsetHeight; root.classList.add("vdrag");
  const mv=ev=>{ const f=applyStage(h0+(ev.clientY-y0)); if(f) LS.set("reflib_stage",String(f.toFixed(3))); };
  const up=()=>{ root.classList.remove("vdrag"); window.removeEventListener("mousemove",mv); window.removeEventListener("mouseup",up); fitLabels(); };
  window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up); });
det.addEventListener("dblclick",e=>{ if(e.target.closest(".rl-hsplit")){ LS.set("reflib_stage","0.4"); applyStage(); } });
/* 영상 귀퉁이를 끌면 영상이 커지고 작아진다 (12/27 — 휠 말고 "창을 늘렸다 줄이듯 마우스로 직접").
   왼쪽으로 끌면 오른쪽 창이 넓어지고, 아래로 끌면 영상칸이 높아진다. 경계선을 끄는 것과 같은 값을 쓰므로 정한 크기는 그대로 기억된다. */
det.addEventListener("mousedown",e=>{ const g=e.target.closest(".rl-grip"); if(!g||e.button) return; e.preventDefault(); e.stopPropagation();
  const st=det.querySelector(".rl-stage"), x0=e.clientX, y0=e.clientY, w0=det.offsetWidth, h0=st.offsetHeight; root.classList.add("gdrag");
  const mv=ev=>{ setDetW(w0+(x0-ev.clientX)); const f=applyStage(h0+(ev.clientY-y0)); if(f) LS.set("reflib_stage",String(f.toFixed(3))); };
  const up=()=>{ root.classList.remove("gdrag"); window.removeEventListener("mousemove",mv); window.removeEventListener("mouseup",up); fitLabels(); };
  window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up); });
det.addEventListener("dblclick",e=>{ if(e.target.closest(".rl-grip")){ e.preventDefault(); LS.set("reflib_stage","0.4"); setDetW(Math.round(root.clientWidth*0.42)); applyStage(); fitLabels(); } });
det.addEventListener("click",e=>{ if(e.target.closest(".rl-grip")) e.stopPropagation(); },true);
function lenOf(r,v){ return (v.kind==="ad"?r.len:(v.dur||0))||(dvid&&dvid.duration)||1; }

/* 트랙: 한 재생헤드를 같이 쓰는 줄들 */
function tracks(r,v){
  const L=lenOf(r,v), pc=t=>(Math.max(0,Math.min(L,t))/L*100).toFixed(3)+"%";
  let rows="";
  if(v.kind==="ad"){
    rows+=`<div class="rl-tr"><span class="lab">구조</span><div class="lane seg">${r.beats.map((b,i)=>`<span class="rl-sb" data-bi="${i}" style="left:${pc(b.s)};width:calc(${pc(b.e)} - ${pc(b.s)});--c:${RC[b.r]||"#555"}"><em>${E(b.r)}</em></span>`).join("")}</div></div>`;
    const Y=r.copyd;
    if(Y) rows+=`<div class="rl-tr cpy"><span class="lab">카피</span><div class="lane">${Y.lines.map(l=>{const ac=(Y.acts||[]).filter(a=>!a.gap&&l.s>=a.s-.3&&l.s<a.e).pop()||{}; return `<span class="rl-cl" style="left:${pc(l.s)};width:calc(${pc(Math.min(l.e,L))} - ${pc(l.s)});--k:${ac.c||"#888"}" title="${E(l.text)}"><em>${E(l.text)}</em></span>`}).join("")}</div></div>`;
    const c=r.bgm&&r.bgm.chart;
    if(c){ const X=t=>(t/L*1000).toFixed(1), Y=d=>(4+(Math.min(0,Math.max(-40,d))/-40)*40).toFixed(1);
      const pts=c.curve.map((d,i)=>`${X(i*c.step)},${Y(d)}`).join(" ");
      let s=`<svg viewBox="0 0 1000 52" preserveAspectRatio="none">`;
      for(const [a,b] of c.speech) s+=`<rect x="${X(a)}" y="46" width="${Math.max(1,(b-a)/L*1000).toFixed(1)}" height="6" fill="#7fb3d9" opacity=".7"/>`;
      for(const d of c.drops) s+=`<rect x="${X(d[0])}" y="0" width="${Math.max(2,d[1]/L*1000).toFixed(1)}" height="46" fill="#f87171" opacity=".25"/>`;
      s+=`<polygon points="0,44 ${pts} 1000,44" fill="#e8c27a" opacity=".2"/><polyline points="${pts}" fill="none" stroke="#e8c27a" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`;
      for(const t of c.cuts) s+=`<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="5" stroke="#a3a2a0" vector-effect="non-scaling-stroke"/>`;
      rows+=`<div class="rl-tr tall"><span class="lab">음량</span><div class="lane">${s}</svg></div></div>`; }
    if(r.kc) rows+=`<div class="rl-tr"><span class="lab">DI</span><div class="lane di">${r.beats.map((b,i)=>{const k=r.kc[i]; if(!k) return "";
      return `<span style="left:${pc(b.s)};width:calc(${pc(b.e)} - ${pc(b.s)})" title="${E(b.r+" · "+k.look)}">${k.pal.slice(0,3).map(p=>`<i style="flex:${p[1]};background:${p[0]}"></i>`).join("")}</span>`}).join("")}</div></div>`;
    if(r.core&&r.core.length){ const lanes=[], LW=Math.max(300,(det.clientWidth||900)-90), L=r.len||r.core.reduce((m,c)=>Math.max(m,c.e),1); const pos=r.core.map((c,i)=>{ const lab=((CN[i]||'').length+c.name.length)*10.5+16, rt=c.s+lab/LW*L>L, st=rt?Math.min(c.s,c.e-lab/LW*L):c.s, end=(rt?c.e:Math.max(c.e,c.s+lab/LW*L))+L*0.004; let k=lanes.findIndex(e=>e<=st); if(k<0){ k=lanes.length; lanes.push(0); } lanes[k]=end; return k; });
      const n=lanes.length; rows=`<div class="rl-tr core" style="height:${n*17+1}px"><span class="lab">핵심</span><div class="lane">${r.core.map((c,i)=>`<span class="rl-cr${c.s+(((CN[i]||"").length+c.name.length)*10.5+16)/LW*L>L?" rt":""}" style="left:${pc(c.s)};width:calc(${pc(c.e)} - ${pc(c.s)});top:${pos[i]*17}px;--k:${KC[i%KC.length]}" title="${E(c.name)}"><em>${CN[i]||i+1} ${E(c.name)}</em></span>`).join("")}</div></div>`+rows; }
    let fl=""; if(r.pa!=null&&r.pa<L) fl+=`<i class="rl-flag" style="left:${pc(r.pa)}">제품</i>`; if(r.ba!=null&&r.ba<L) fl+=`<i class="rl-flag b" style="left:${pc(r.ba)}">브랜드</i>`;
    if(fl) rows+=`<div class="rl-tr flags"><span class="lab"></span><div class="lane">${fl}</div></div>`;
  }else if(v.kind==="ref"){
    const mk=[...r.pts.map(p=>[p.t,p.l||"포인트",""]),...(r.g?[[r.g.t,"그래픽: "+r.g.note,"g"]]:[]),...(r.tt?[[r.tt,"톤이 잘 보이는 지점","t"]]:[])];
    rows+=`<div class="rl-tr"><span class="lab">포인트</span><div class="lane pts">${mk.map(([t,l,c])=>`<span class="rl-pm ${c}" style="left:${pc(t)}" title="${E(tc(t)+" "+l)}"></span>`).join("")}</div></div>`;
  }else{
    rows+=`<div class="rl-tr"><span class="lab">클립</span><div class="lane"></div></div>`;
  }
  return `<div class="rl-now"><div class="pv"><img alt=""><canvas width="256" height="144"></canvas></div>
      <div class="tx"><div class="l1"><span class="t">0:00.0</span><span class="r"></span><span class="h">미리보기</span></div><div class="w"></div></div></div>
    <div class="rl-tracks" data-len="${L}">${rows}<div class="rl-ph"></div><div class="rl-hv"></div></div>`;
}
function nowText(r,b,t){ const co=(r.core||[]).find(c=>t>=c.s&&t<=c.e); return co?co.name+" — "+b.w:b.w; }
function setNow(now,role,text,img){ const rr=now.querySelector(".r"); rr.textContent=role; rr.style.background=role?(RC[role]||"#555"):"transparent";
  now.querySelector(".w").textContent=text; const im=now.querySelector("img"); if(img){ im.src=img; im.style.display=""; } else im.style.display="none"; }
/* 구간이 좁으면 글자를 숨기고, 재생헤드 줄(rl-now)에서 이름을 보여 준다 */
function fitLabels(){ det.querySelectorAll(".rl-sb").forEach(s=>{ const em=s.firstElementChild; s.classList.toggle("tight",s.clientWidth<(em?em.scrollWidth+10:30)); }); }
new ResizeObserver(()=>{ if(root.classList.contains("det")) fitLabels(); }).observe(det);
function tick(){
  cancelAnimationFrame(phRaf);
  const step=()=>{
    const tr=det.querySelector(".rl-tracks"), ph=det.querySelector(".rl-ph"), now=det.querySelector(".rl-now");
    if(!tr||!root.classList.contains("det")) return;
    const r=cR(); if(!r) return;
    const t=dvid?dvid.currentTime:0, L=+tr.dataset.len||1, lane=tr.querySelector(".lane");
    if(lane&&ph){ const x0=lane.offsetLeft, w=lane.clientWidth; ph.style.left=(x0+Math.min(1,t/L)*w)+"px"; }
    if(now&&!tr.classList.contains("hover")){ now.classList.remove("hov"); now.querySelector(".t").textContent=tc(t);
      if(r.beats){ const bi=r.beats.findIndex(b=>t>=b.s&&t<b.e); const b=r.beats[bi];
        if(now.dataset.bi!==String(bi)){ now.dataset.bi=bi; setNow(now,b?b.r:"",b?nowText(r,b,t):"",b?b.th:"");
          det.querySelectorAll(".rl-sb").forEach((s,i)=>s.classList.toggle("on",i===bi)); } }
      else{ const p=(r.pts||[]).filter(x=>Math.abs(x.t-t)<1.5)[0]; const key=p?String(p.t):"-"; if(now.dataset.bi!==key){ now.dataset.bi=key; setNow(now,"",p&&p.l?p.l:"",""); } } }
    phRaf=requestAnimationFrame(step);
  };
  phRaf=requestAnimationFrame(step);
}
/* 트랙 위에 마우스를 올리면: 흰 세로선 + 그 순간의 미리보기 화면·시각·장면·음악·음량·말소리·DI
   (재생 중인 영상은 건드리지 않고, 보이지 않는 두 번째 영상으로 미리보기만 찾아온다) */
let pv=null, pvWant=null, pvSrc="";
function pvFor(){ const r=cR(); if(!r) return null; const v=view(r); const src=fileUrl(playPath(absPath(v.src)));
  if(!pv){ pv=document.createElement("video"); pv.muted=true; pv.preload="auto"; pv.playsInline=true;
    pv.addEventListener("seeked",()=>{ const c=det.querySelector(".rl-now canvas"); if(c){ try{ c.getContext("2d").drawImage(pv,0,0,c.width,c.height) }catch(e){} }
      if(pvWant!=null){ const w=pvWant; pvWant=null; try{ pv.currentTime=w }catch(e){} } });
    pv.addEventListener("error",()=>{ const r2=cR(); if(r2&&r2.alt&&!pv.dataset.tried){ pv.dataset.tried=1; pv.src=fileUrl(absPath(r2.alt)); } }); }
  if(pvSrc!==src){ pvSrc=src; delete pv.dataset.tried; pv.src=src; }
  return pv; }
let hvLast=0;
det.addEventListener("pointermove",e=>{
  const tr=e.target.closest(".rl-tracks"); if(!tr) return;
  const lane=tr.querySelector(".lane"), hv=tr.querySelector(".rl-hv"), now=det.querySelector(".rl-now"); if(!lane||!hv||!now) return;
  const b=lane.getBoundingClientRect(), x=Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)), L=+tr.dataset.len||1, t=x*L, r=cR(); if(!r) return;
  hv.style.left=(lane.offsetLeft+x*lane.clientWidth)+"px"; tr.classList.add("hover"); now.classList.add("hov"); now.dataset.bi="";
  now.querySelector(".t").textContent=tc(t);
  if(r.beats){ const bb=r.beats.find(z=>t>=z.s&&t<z.e); setNow(now,bb?bb.r:"",bb?nowText(r,bb,t):"",""); }
  else{ const p=(r.pts||[]).find(z=>Math.abs(z.t-t)<1.2); setNow(now,"",p&&p.l?p.l:"",""); }
  const ts=performance.now(); if(ts-hvLast>40){ hvLast=ts; const p=pvFor(); if(p){ if(p.seeking) pvWant=t; else { try{ p.currentTime=t }catch(z){} } } }
});
det.addEventListener("pointerout",e=>{ const tr=e.target.closest(".rl-tracks"); if(tr&&!tr.contains(e.relatedTarget)){ tr.classList.remove("hover"); const n=det.querySelector(".rl-now"); if(n){ n.classList.remove("hov"); n.dataset.bi=""; } } });
/* 트랙 위 어디든 누르거나 끌면 그 지점으로 */
det.addEventListener("pointerdown",e=>{
  const tr=e.target.closest(".rl-tracks"); if(!tr||!dvid) return;
  const lane=tr.querySelector(".lane"); if(!lane) return;
  e.preventDefault(); const L=+tr.dataset.len||1, wasPlaying=!dvid.paused; dvid.pause(); tr.classList.add("scrub");
  const go=ev=>{ const b=lane.getBoundingClientRect(); const x=Math.max(0,Math.min(1,(ev.clientX-b.left)/b.width)); try{ dvid.currentTime=x*L }catch(z){} };
  go(e); tr.setPointerCapture(e.pointerId);
  const mv=ev=>go(ev), up=()=>{ tr.classList.remove("scrub"); tr.removeEventListener("pointermove",mv); tr.removeEventListener("pointerup",up); tr.removeEventListener("pointercancel",up); if(wasPlaying||true) dvid.play().catch(()=>{}); };
  tr.addEventListener("pointermove",mv); tr.addEventListener("pointerup",up); tr.addEventListener("pointercancel",up);
});
det.addEventListener("click",e=>{
  const ev=e.target.closest("[data-entview]"); if(ev){ entView=ev.dataset.entview==="1"; const pn=det.querySelector(".rl-db"); if(pn&&cR()) pn.innerHTML=adPane(cR(),dtab); return; }
  const en=e.target.closest("[data-ent]"); if(en){ const r=cR(); entSel=+en.dataset.ent; seekDet(r.ents[entSel].t); const pn=det.querySelector(".rl-db"); if(pn) pn.innerHTML=adPane(r,dtab); return; }
  const k=e.target.closest("[data-kc]"); if(k){ const r=cR(); kcSel=+k.dataset.kc; const c=r.kc&&r.kc[kcSel]; seekDet(c?c.t:r.beats[kcSel].s,true);
    const pn=det.querySelector(".rl-db"); if(pn) pn.innerHTML=adPane(r,dtab); return; }
  const s=e.target.closest("[data-seek]"); if(s){ seekDet(+s.dataset.seek,s.hasAttribute("data-hold")); return; }
});
function refBody(r,v){
  let h=`<h3 class="rl-h">${E(v.title)}<small>${E(r.folder?r.folder+" / ":"")}${E(v.file||"")}</small></h3>`;
  if(v.kind==="ref"){
    if(r.sum) h+=`<p class="rl-p">${E(r.sum)}</p>`;
    if(r.pts.length) h+=`<div><div class="rl-lab">저장해 둔 포인트</div><div class="rl-pts">${r.pts.map(p=>`<button class="rl-pt" data-seek="${p.t}">${tc(p.t)}${p.l?`<i>${E(p.l)}</i>`:""}</button>`).join("")}</div></div>`;
    if(r.g) h+=`<div><div class="rl-lab">그래픽</div><div class="rl-pts"><button class="rl-pt g" data-seek="${r.g.t}">${tc(r.g.t)}<i>${E(r.g.note)}</i></button></div><div class="rl-chips" style="margin-top:6px">${(r.g.kinds||[]).map(x=>`<span class="rl-chip g">${E(x)}</span>`).join("")}</div></div>`;
    if(r.tone>=2||r.key||r.light.length) h+=`<div><div class="rl-lab">톤${r.tone>=3?" — 기준으로 쓸 만함":""}</div><div class="rl-chips">${[r.key,...r.light,...r.pal].filter(Boolean).map(x=>`<span class="rl-chip h">${E(x)}</span>`).join("")}</div>${r.tnote?`<p class="rl-p" style="margin-top:6px">${E(r.tnote)}</p>`:""}${r.tt?`<div class="rl-pts" style="margin-top:6px"><button class="rl-pt" data-seek="${r.tt}">${tc(r.tt)}<i>톤이 잘 보이는 지점</i></button></div>`:""}</div>`;
    if(r.tags.length) h+=`<div><div class="rl-lab">태그</div><div class="rl-chips">${r.tags.map(x=>`<span class="rl-chip">${E(x)}</span>`).join("")}</div></div>`;
  }else{
    h+=`<div><div class="rl-lab">원본에서 잘라 온 구간</div><span class="rl-time">${tc(r.a)} – ${tc(r.b)}</span>${r.star?' <span class="rl-chip h">★</span>':""}</div>`;
    if(v.kind==="tc") h+=`<div class="rl-chips"><span class="rl-chip">${E(r.type)}</span></div>${r.use?`<div><div class="rl-lab">어디에 쓰나</div><p class="rl-p">${E(r.use)}</p></div>`:""}`;
    if(v.kind==="nc"){ h+=`<div class="rl-chips">${[r.key,...r.light,...r.pal].filter(Boolean).map(x=>`<span class="rl-chip h">${E(x)}</span>`).join("")}</div>`;
      if(r.prompt) h+=`<div><div class="rl-lab">씨드림 프롬프트</div><div class="rl-pr"><button class="rl-btn" data-act="copy" data-txt="${E(r.prompt)}">복사</button><span>${E(r.prompt)}</span></div></div>`; }
  }
  return h;
}
/* ---------- 스틸: 영상에서 그 순간을 원본 해상도로 바로 떠 온다 ----------
   <canvas data-st="초"> 를 그려 두면 보이지 않는 영상으로 차례차례 찾아가 그린다. (저장된 작은 썸네일보다 선명하다) */
let sv=null, svSrc="", svQ=[], svBusy=false, svTok=0;
function stillsLoad(){
  const r=cR(); if(!r) return; const v=view(r); const src=fileUrl(playPath(absPath(v.src)));
  if(!sv){ sv=document.createElement("video"); sv.muted=true; sv.preload="auto"; sv.playsInline=true;
    sv.addEventListener("seeked",()=>{ const c=svQ.shift(); if(c&&c.isConnected){ try{ const w=sv.videoWidth||1280,h=sv.videoHeight||720; const cw=Math.min(1920,Math.max(320,Math.round(c.clientWidth*2.2)||640)), ch=Math.round(cw*9/16);
        c.width=cw; c.height=ch; const g=c.getContext("2d"); g.fillStyle="#000"; g.fillRect(0,0,cw,ch); const s=Math.min(cw/w,ch/h), dw=w*s, dh=h*s; g.drawImage(sv,(cw-dw)/2,(ch-dh)/2,dw,dh);
        c.style.backgroundImage="none"; c.classList.add("ok"); }catch(e){} }
      svBusy=false; svNext(); });
    sv.addEventListener("loadedmetadata",()=>{ svBusy=false; svNext(); });
    sv.addEventListener("error",()=>{ const r2=cR(); if(r2&&r2.alt&&!sv.dataset.tried){ sv.dataset.tried=1; sv.src=fileUrl(absPath(r2.alt)); } }); }
  svQ=[...det.querySelectorAll("canvas[data-st]:not(.ok)")];
  if(svSrc!==src){ svSrc=src; delete sv.dataset.tried; svBusy=true; sv.src=src; return; }
  svBusy=false; svNext();
}
function svNext(){ if(svBusy||!sv||sv.readyState<1) return; const c=svQ[0]; if(!c) return; svBusy=true; try{ sv.currentTime=Math.max(0,+c.dataset.st+0.04) }catch(e){ svBusy=false; } }
const ST=(t,cls="",img="")=>`<canvas class="rl-st ${cls}" data-st="${(+t).toFixed(2)}" ${img?`style="background-image:url('${img}')"`:""}></canvas>`;
function beatAt(a,t){ return a.beats.find(b=>t>=b.s&&t<b.e)||a.beats[a.beats.length-1]; }
function paneDone(){ requestAnimationFrame(stillsLoad); }

function adPane(a,k){
  const head=`<div class="rl-ahead"><div class="rl-og2">${E(a.og||a.fl)}</div><div class="rl-meta">${a.kr?"한국어 광고":"외국어 광고"} / ${E(a.fmt)} / ${E(a.st)}${a.st2?" + "+E(a.st2):""} / ${tc(a.len)}${a.cuts?` / ${a.cuts}컷, 평균 ${a.asl}초`:""}</div></div>`;
  paneDone();
  if(k==="sum"){
    const core=a.core||[];
    const coreAt=(s,e)=>core.map((c,i)=>[c,i]).filter(([c])=>c.s<e&&c.e>s);
    const flow=`<section class="rl-sec"><h4 class="rl-h4"><i style="background:#7fb3d9"></i>흐름</h4><ol class="rl-spine">${a.beats.map((b,i)=>{const kc=a.kc&&a.kc[i]; const t=kc?kc.t:(b.s+b.e)/2;
        return `<li><button class="rl-row" data-seek="${t}"><span class="tm">${tcs(b.s)}</span><span class="bar" style="background:${RC[b.r]||"#555"}"></span>
          <span class="st">${ST(t,"",b.th)}</span><span class="tx"><b>${E(b.r)}</b>${E(b.w)}${coreAt(b.s,b.e).map(([c,ci])=>`<em class="ck" style="--k:${KC[ci%KC.length]}">${CN[ci]||ci+1} ${E(c.name)}</em>`).join("")}</span></button></li>`}).join("")}</ol></section>`;
    const coreH=core.length?`<section class="rl-sec"><h4 class="rl-h4"><i style="background:${KC[0]}"></i>핵심 연출</h4><div class="rl-cores">${core.map((c,ci)=>{
        const st=(c.steps&&c.steps.length)?c.steps:secSteps(c.what,a.len||0), pick=st.length>3?[st[0],st[Math.floor(st.length/2)],st[st.length-1]]:st;
        return `<article class="rl-core" style="--k:${KC[ci%KC.length]}"><header><span class="no">${CN[ci]||ci+1}</span><b>${E(c.name)}</b><button class="rl-tm" data-seek="${c.s}">${tcs(c.s)}–${tcs(c.e)}</button></header>${(c.tags||[]).length?`<div class="tg">${c.tags.map(t=>`<span>${E(t)}</span>`).join("")}</div>`:""}
          <div class="rl-tri">${pick.map(([t,l])=>`<button data-seek="${t}">${ST(t)}<span><em>${tcs(t)}</em>${E(l)}</span></button>`).join("")}</div>
          <p>${secLinks(c.what,a.len)}</p>${st.length>3&&c.steps&&c.steps.length?`<p class="steps">${st.map(([t,l])=>`<button class="lk" data-seek="${t}">${tcs(t)}</button> ${E(l)}`).join(" <span class='ar'>→</span> ")}</p>`:""}
          <p class="why">${secLinks(c.why,a.len)}</p>${c.snd?`<p class="snd"><i>소리</i>${secLinks(c.snd,a.len)}</p>`:""}
          ${c.learn?`<p class="lrn"><i>내 작업에</i>${E(c.learn)}</p>`:""}
          ${c.agent?`<details class="rl-more"><summary>에이전트용 정의</summary><div class="rl-ag"><div class="rl-lab"><button class="rl-btn sm" data-act="copy" data-txt="${E(c.agent)}">복사</button></div><code>${E(c.agent)}</code></div></details>`:""}</article>`}).join("")}</div></section>`
      :`<section class="rl-sec"><h4 class="rl-h4"><i style="background:${KC[0]}"></i>핵심 연출</h4><p class="rl-note">이 광고는 아직 핵심 연출(셋업과 회수, 컷 없이 이어지는 트랜지션)을 따로 뽑지 않았어요.</p></section>`;
    return `${head}
      <section class="rl-trio"><div><h5>무엇을 말하나</h5><p>${E(a.msg)}</p></div><div><h5>어떻게 보여 주나</h5><p>${E(a.con)}</p></div><div><h5>왜 먹히나</h5><p>${E(a.why)}</p></div></section>
      ${coreH}${flow}
      ${a.f.length?`<section class="rl-sec"><h4 class="rl-h4"><i style="background:#a98bd8"></i>생각의 틀</h4><div class="rl-fxs">${a.f.map(([id,w])=>`<div class="rl-fx3">${ficon(id,24)}<span><b>${E(FN[id].name)}</b>${E(w)}</span></div>`).join("")}</div></section>`:""}
      ${a.learn.length?`<section class="rl-sec"><h4 class="rl-h4"><i style="background:#9cc56a"></i>가져갈 점</h4>${li(a.learn)}</section>`:""}`;
  }
  if(k==="scene"){
    const kc=a.kc||[], i=Math.min(kcSel,a.beats.length-1), b=a.beats[i], c=kc[i], T=a.tone, F=a.diflow;
    const strip=`<div class="rl-film rl-fgrid">${a.beats.map((x,j)=>{const y=kc[j]; return `<button class="rl-kc ${j===i?"on":""}" data-kc="${j}"><span class="im">${ST(y?y.t:(x.s+x.e)/2,"",x.th)}</span><span class="cap"><i style="background:${RC[x.r]||"#555"}"></i>${E(x.r)} <em>${tcs(y?y.t:x.s)}</em></span>${y?`<span class="lk">${E(y.look)}</span>`:""}</button>`}).join("")}</div>`;
    return `${head}
      ${F?`<section class="rl-sec"><h4 class="rl-h4"><i style="background:#d9a05b"></i>컷마다 DI가 어떻게 바뀌나</h4><div class="rl-looks">${F.looks.map(l=>`<span><i style="background:${l.hex}"></i><b>${E(l.look)}</b>${E(l.roles.join(", "))}</span>`).join("")}</div></section>`:""}
      <section class="rl-sec"><h4 class="rl-h4"><i style="background:#7fb3d9"></i>장면별 키컷 — 누르면 그 컷에서 멈춰요</h4>${strip}</section>
      ${c?diCard(c.t,b.th,`<span class="rl-rl" style="background:${RC[b.r]||"#555"}">${E(b.r)}</span>`,c.look,b.w,c):""}
      ${T?`<section class="rl-sec rl-whole"><h4 class="rl-h4"><i style="background:#888"></i>영상 전체로 보면</h4><div class="rl-pal2 big">${T.pal.map(p=>`<i style="flex:${Math.max(p[1],.04)};background:${p[0]}"></i>`).join("")}</div><p class="rl-p"><b>${E(T.look)}</b></p>
        <details class="rl-more"><summary>자세히</summary>${li(T.facts)}<div class="rl-ag"><div class="rl-lab">영상 전체 톤 프롬프트 <button class="rl-btn sm" data-act="copy" data-txt="${E(T.prompt)}">복사</button></div><code>${E(T.prompt)}</code></div></details></section>`:""}`;
  }
  if(k==="sound"){
    const g=a.bgm; if(!g) return head+`<div class="rl-empty">소리를 재지 못한 영상이에요.</div>`+editBlock(a);
    const m=g.music, c=g.chart;
    const lvOf=e=>e>.3?"세게":e<-.1?"여리게":"보통";
    const secs=!m&&g.sec?`<section><h4 class="rl-h4">장면별 음량</h4><div class="rl-film">${a.beats.map((b,i)=>{const s=g.sec[i]; if(!s) return "";
        return `<button class="rl-kc" data-seek="${(b.s+b.e)/2}"><span class="im">${ST((b.s+b.e)/2,"",b.th)}</span><span class="cap"><i style="background:${RC[b.r]||"#555"}"></i>${E(b.r)} <em>${tcs(b.s)}</em></span><span class="lk"><i class="gd" style="background:${s.e>.3?"#e8c27a":s.e<-.1?"#5b6270":"#a3a2a0"}"></i>${lvOf(s.e)} · ${s.db}dB</span></button>`}).join("")}</div></section>`:m?`<section><h4 class="rl-h4">장면별 음악</h4><div class="rl-film">${a.beats.map((b,i)=>{const s=m.sec[i]; if(!s) return "";
        const lv=s.e>.3?"세게":s.e<-.1?"여리게":"보통"; return `<button class="rl-kc" data-seek="${(b.s+b.e)/2}"><span class="im">${ST((b.s+b.e)/2,"",b.th)}</span><span class="cap"><i style="background:${RC[b.r]||"#555"}"></i>${E(b.r)} <em>${tcs(b.s)}</em></span><span class="lk"><i class="gd" style="background:${GC[s.f]||"#555"}"></i>${E(s.f)}, ${lv}</span></button>`}).join("")}</div>${m.flow?`<p class="rl-p" style="margin-top:8px">${E(m.flow)}</p>`:""}</section>`:"";
    const mo=[];
    if(c){ const pk=c.curve.indexOf(Math.max(...c.curve)); mo.push([Math.max(0,pk*c.step),"가장 큰 순간"]);
      (c.drops||[]).slice(0,2).forEach(d=>mo.push([d[0],`소리가 ${d[1]}초 끊김`])); }
    if(a.ba!=null) mo.push([a.ba+0.2,"브랜드가 뜨는 순간"]);
    mo.sort((x,y)=>x[0]-y[0]);
    return `${head}${musicBlock(a)}${secs}
      ${mo.length?`<section><h4 class="rl-h4">소리로 짚는 순간</h4><div class="rl-moments">${mo.map(([t,l])=>`<button class="rl-mo" data-seek="${t}">${ST(t)}<span class="c"><b>${E(l)}</b><em>${tcs(t)}</em></span><span class="w">${E(beatAt(a,t).r)}</span></button>`).join("")}</div></section>`:""}
      <section><h4 class="rl-h4">${E(g.lead)}</h4>${li(g.facts.slice(1))}</section>
      ${a.snd?`<section><h4 class="rl-h4">${g.measured?"소리와 구조가 맞물리는 방식":"받아쓰기·장면으로 본 소리 메모"}</h4><p class="rl-p">${E(a.snd)}</p></section>`:""}
      ${editBlock(a)}
      <p class="rl-note">${g.measured?"음량 · 박자 · 끊김 · 악센트는 이 컴퓨터에서 실제로 잰 값이에요. AI는 소리를 듣지 못해서, 말소리 받아쓰기와 음악 장르 · 악기는 아직 들어 있지 않아요.":"박자·음량·말소리 구간은 실제로 잰 값이고, 장르·악기·느낌은 음악 태깅 모델(musicnn)로 3초마다 들어 본 추정이에요. 확신이 낮은 건 직접 들어 보고 판단해 주세요."}</p>`;
  }
  // 카피 — 연출 관점: 언제, 어떻게 뜨고, 어떤 그림·소리와 짝을 이루나
  const Y=a.copyd;
  if(!Y) return `${head}
    <section class="rl-sec"><h4 class="rl-h4"><i style="background:#e0b25c"></i>첫 3초</h4><div class="rl-moments one"><button class="rl-mo" data-seek="0.6">${ST(0.6)}<span class="c"><b>${E(a.ht)}</b><em>0:00</em></span><span class="w">${E(a.hook)}</span></button></div></section>
    ${a.copy.length?`<section class="rl-sec"><h4 class="rl-h4"><i style="background:#7fa8d9"></i>카피</h4><ol class="rl-copy">${a.copy.map(c=>`<li>${E(c)}</li>`).join("")}</ol></section>`:""}
    <p class="rl-note">${OWN?"이 분석에는 카피 흐름이 들어 있지 않아요. [다시 분석]을 누르면 카피가 언제 · 어떻게 뜨는지까지 읽어 와요.":"이 광고는 아직 카피를 시간 순서로 받아 적지 않았어요."}</p>`;
  const ACT=Y.acts.map(()=>[]), real=Y.acts.map((ac,i)=>[ac,i]).filter(([ac])=>!ac.gap);
  Y.lines.forEach(l=>{ let best=null; real.forEach(([ac,i])=>{ if(l.s>=ac.s-.3&&l.s<ac.e) best=i; });
    if(best==null&&real.length) best=real.reduce((b,[ac,i])=>Math.abs(ac.s-l.s)<Math.abs(Y.acts[b].s-l.s)?i:b,real[0][1]);
    if(best!=null) ACT[best].push(l); });
  const inAct=ac=>ACT[Y.acts.indexOf(ac)]||[];
  const stat=`<div class="rl-cpstat"><span><b>${E(Y.mode)}</b>${E(Y.voice)}</span><span><b>${Math.round(Y.stats.onscreen*100)}%</b>화면에 글이 있는 시간</span><span><b>${Y.stats.gaps.length?Y.stats.gaps.map(([s,e])=>Math.round(e-s)+"초").join(" · "):"없음"}</b>글을 비운 구간${Y.stats.gaps.length?"":"(5초 이상)"}</span><span><b>언어 흐름</b>${E(Y.lang)}</span></div>`;
  const flow=`<ol class="rl-cpf">${Y.acts.map(ac=>{ const ls=ac.gap?[]:inAct(ac);
      return `<li class="${ac.gap?"gap":""}" style="--k:${ac.c}"><div class="hd"><button class="rl-tm" data-seek="${ac.s}">${tcs(ac.s)}–${tcs(ac.e)}</button><b>${E(ac.name)}</b></div>
        ${ac.gap?`<div class="gapb"><button data-seek="${(ac.s+ac.e)/2}">${ST((ac.s+ac.e)/2)}</button><div><p class="rl-p">${E(ac.what)}</p></div></div>`:
        `<div class="ls">${ls.map(l=>`<button class="ln" data-seek="${l.s+0.15}">${ST(Math.min(l.e-0.1,l.s+Math.min(0.8,(l.e-l.s)/2)))}<span class="q">${E(l.text)}</span><span class="m"><em>${tcs(l.s)}</em>${E(l.how)}</span><span class="m2">${E(l.with)}</span></button>`).join("")}</div><p class="rl-p">${E(ac.what)}</p>`}
        <p class="why"><i>왜</i>${E(ac.why)}</p>${ac.snd?`<p class="snd"><i>소리</i>${E(ac.snd)}</p>`:""}</li>`}).join("")}</ol>`;
  const pts=`<div class="rl-cpp">${Y.points.map((p,i)=>`<article><header><span class="no">${i+1}</span><b>${E(p.name)}</b></header><button class="im" data-seek="${p.t[0]+0.15}">${ST(p.t[0]+0.4)}</button><p>${E(p.text)}</p><div class="ts">${p.t.map(t=>`<button class="lk" data-seek="${t}">${tcs(t)}</button>`).join("")}</div></article>`).join("")}</div>`;
  return `${head}
    <section class="rl-sec"><p class="rl-cpg">${E(Y.gist)}</p>${stat}</section>
    <section class="rl-sec"><h4 class="rl-h4"><i style="background:#e0b25c"></i>카피 연출 포인트</h4>${pts}</section>
    <section class="rl-sec"><h4 class="rl-h4"><i style="background:#7fa8d9"></i>카피 흐름 — 언제, 어떻게, 어떤 그림 위에</h4>${flow}</section>
    <details class="rl-more"><summary>에이전트가 읽는 카피 구조</summary><div class="rl-ag"><div class="rl-lab"><button class="rl-btn sm" data-act="copy" data-txt="${E(Y.agent)}">복사</button></div><code>${E(Y.agent)}</code></div></details>`;
}
function editBlock(a){
  const cuts=(a.bgm&&a.bgm.chart&&a.bgm.chart.cuts)||[], L=a.len||1, bounds=[0,...cuts,L];
  const shots=bounds.slice(0,-1).map((s,i)=>[s,bounds[i+1]]);
  if(shots.length<2&&!a.rhy) return "";
  const rhythm=shots.length>1?`<div class="rl-rhythm" title="막대 하나가 숏 하나예요. 넓을수록 긴 숏">${shots.map(([s,e])=>`<button data-seek="${s+0.05}" style="flex:${Math.max(.15,e-s)} 1 0" title="${tcs(s)} · ${(e-s).toFixed(1)}초"></button>`).join("")}</div>`:"";
  const longest=[...shots].sort((x,y)=>(y[1]-y[0])-(x[1]-x[0])).slice(0,3).sort((x,y)=>x[0]-y[0]);
  return `<section class="rl-sec"><h4 class="rl-h4"><i style="background:#7fa8d9"></i>편집 리듬${a.cuts?` — ${a.cuts}컷, 평균 ${a.asl}초`:""}</h4>${rhythm}${a.rhy?`<p class="rl-p" style="margin-top:8px">${E(a.rhy)}</p>`:""}
      ${longest.length>1?`<div class="rl-lab" style="margin-top:10px">가장 길게 끈 숏</div><div class="rl-moments">${longest.map(([s,e])=>`<button class="rl-mo" data-seek="${s+0.05}">${ST((s+e)/2)}<span class="c"><b>${(e-s).toFixed(1)}초</b><em>${tcs(s)}</em></span><span class="w">${E(beatAt(a,(s+e)/2).r)}</span></button>`).join("")}</div>`:""}</section>`;
}
function diCard(t,img,chip,title,desc,c){
  const main=["키","블랙","하이라이트","대비","채도","색온도"], R=Object.fromEntries(c.rows.map(r=>[r[0],r]));
  const rest=c.rows.filter(r=>!main.includes(r[0]));
  return `<section class="rl-sec"><div class="rl-dic"><div class="rl-dic-im"><button class="rl-hold" data-seek="${t}" data-hold title="이 컷에서 멈추기">${ST(t,"hq",img)}</button><div class="rl-pal2">${c.pal.map(p=>`<i style="flex:${p[1]};background:${p[0]}" title="${p[0]}"></i>`).join("")}</div></div>
      <div class="rl-dic-tx"><div class="rl-dic-h">${chip}<button class="rl-tm" data-seek="${t}" data-hold>${tc(t)}</button></div><b class="lk2">${E(title)}</b>${desc?`<p class="rl-p sm">${E(desc)}</p>`:""}
      <div class="rl-dig">${main.filter(k=>R[k]).map(k=>`<div><span>${k}</span><b>${E(R[k][1])}</b></div>`).join("")}</div>
      <p class="rl-dline">${rest.map(r=>`<span><em>${r[0]}</em> ${E(r[1])}</span>`).join("")}</p></div></div>
    <div class="rl-ag"><div class="rl-lab">이 컷의 DI를 프롬프트로 <button class="rl-btn sm" data-act="copy" data-txt="${E(c.prompt)}">복사</button></div><code>${E(c.prompt)}</code></div>
    <details class="rl-more"><summary>에이전트가 읽는 DI 정의 · 잰 값</summary><div class="rl-ag"><div class="rl-lab"><button class="rl-btn sm" data-act="copy" data-txt="${E(c.agent)}">복사</button></div><code>${E(c.agent)}</code></div>
      <table class="rl-dit">${c.rows.map(([a,v,m])=>`<tr><th>${a}</th><td>${E(v)}</td><td class="m">${E(m)}</td></tr>`).join("")}</table></details></section>`;
}
function musicBlock(a){
  const m=a.bgm&&a.bgm.music; if(!m) return "";
  const X=Math.max(8,Math.min(82,8+(m.Vpct??.5)*74)), Y=Math.max(8,Math.min(82,82-(m.Epct??.5)*74));
  const quad=`<svg viewBox="0 0 90 90" class="rl-quad" aria-label="에너지와 밝기"><rect x=".5" y=".5" width="89" height="89" rx="6" fill="#100f0d" stroke="#302f2d"/><line x1="45" y1="6" x2="45" y2="84" stroke="#302f2d"/><line x1="6" y1="45" x2="84" y2="45" stroke="#302f2d"/>
    <text x="48" y="12" font-size="7" fill="#92918f">세게</text><text x="48" y="83" font-size="7" fill="#92918f">여리게</text><text x="6" y="42" font-size="7" fill="#92918f">어두움</text><text x="69" y="42" font-size="7" fill="#92918f">밝음</text>
    <circle cx="${X}" cy="${Y}" r="5" fill="#ffd400"/></svg>`;
  return `<section class="rl-mus"><div class="rl-mus-l">
      <div class="rl-genres">${m.genre.map(g=>`<span style="--g:${GC[g]||"#555"}">${E(g)}</span>`).join("")}<em>확신 ${m.conf}</em></div>
      <div class="rl-feel">${m.feel.map(E).join(", ")}</div>
      <div class="rl-kv" style="grid-template-columns:56px 1fr"><b>악기</b><div>${m.inst.length?m.inst.map(E).join(", "):"뚜렷하지 않음"} / ${E(m.vocal)}</div><b>조성</b><div>${E(m.key)} <small style="color:var(--muted)">${m.kconf>=.7?"뚜렷":"참고용"}</small></div><b>흐름</b><div>${E(m.flow||"-")}</div></div>
    </div>${quad}</section>`;
}

/* ---------- 광고 · 한눈에 보기 ---------- */
function overview(){
  const S=A.st, mx=Math.max(...A.F.map(f=>f.n)), pc=v=>v==null?"–":Math.round(v)+"%";
  const two=(lab,k,f)=>`<div class="rl-st"><b>${lab}</b><div class="v">${f(S.kr[k])}<span>한국어</span></div><div class="v">${f(S.gl[k])}<span>외국어</span></div></div>`;
  let h=`<section class="rl-ov"><p class="rl-lead">광고 <b>${S.all.n}편</b>을 장면 단위로 뜯어서, 여러 광고에서 되풀이되는 <b>생각의 틀 ${A.F.length}가지</b>로 묶었어요. 그림이나 광고 이름을 누르면 오른쪽에 그 광고가 열려요.</p>
  <div class="rl-stt">${two("중간 길이","len",v=>v+"초")}${two("평균 컷 길이 (중간값)","asl",v=>v+"초")}${two("제품이 처음 보이는 지점","pa",pc)}${two("브랜드가 처음 보이는 지점","ba",pc)}${two("장면 단계 수 (중간값)","beats",v=>v)}</div>
  <h2>생각의 틀 12가지<small>많이 쓰인 순서</small></h2><div class="rl-tks">`;
  for(const f of [...A.F].sort((x,y)=>y.n-x.n)){
    const ex=[...f.ex].sort((x,y)=>(y.main?1:0)-(x.main?1:0)).slice(0,3);
    h+=`<article class="rl-tk"><header>${ficon(f.id,40)}<div><h3>${E(f.name)}</h3><span>${f.n}편</span></div></header>
    <p class="one">${E(f.one)}</p>
    <div class="rl-tk-ex">${ex.map(x=>{const a=AK[x.k];const th=a&&a.beats[Math.min(2,a.beats.length-1)]?.th;return `<button data-goto="${x.k}" title="${E(x.w)}">${th?`<img loading="lazy" src="${th}" alt="">`:""}<span>${E(x.b.replace(/\s*\(.*$/,""))}</span></button>`}).join("")}</div>
    <ol class="rl-tk-steps">${f.slots.map(s=>`<li>${E(s)}</li>`).join("")}</ol>
    <details><summary>왜 먹히나, 쓰는 법, 예시 ${f.n}편</summary><p><b>왜 먹히나</b> ${E(f.why)}</p><p><b>쓰는 법</b> ${E(f.use)}</p><div class="rl-exs">${f.ex.map(x=>`<button class="rl-ex ${x.main?"m":""}" data-goto="${x.k}"><b>${E(x.b.replace(/\s*\(.*$/,""))}</b>${E(x.w)}</button>`).join("")}</div></details>
    <button class="rl-btn" data-ff="${f.id}">이 틀을 쓴 광고 모아 보기</button></article>`;
  }
  h+=`</div><h2>광고 지도<small>한 줄이 광고 한 편이고, 띠는 처음부터 끝까지의 장면 흐름이에요. 오른쪽 그림은 그 광고가 쓴 생각의 틀이에요.</small></h2>
  <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="rl-fl">${[["st","구조 유형별"],["f","생각의 틀별"],["len","길이순"]].map(([k,l])=>`<button class="rl-f ${msort===k?"on":""}" data-ms="${k}">${l}</button>`).join("")}</div><div class="rl-leg">${Object.entries(RC).map(([k,c])=>`<span><i style="background:${c}"></i>${k}</span>`).join("")}</div></div>
  <div class="rl-mapw">${mapTable()}</div>`;
  const both=key=>{const ks=[...new Set([...S.kr[key],...S.gl[key]].map(x=>x[0]))];const g=(o,k)=>(o.find(x=>x[0]===k)||[0,0])[1];
    ks.sort((a,b)=>g(S.all[key],b)-g(S.all[key],a));const m=Math.max(...ks.map(k=>g(S.kr[key],k)+g(S.gl[key],k)));
    return ks.map(k=>`<div class="rl-br"><span>${E(key==="fm"?FN[k].name:k)}</span><span class="t"><i style="width:${g(S.kr[key],k)/m*100}%;background:var(--accent)"></i><i style="width:${g(S.gl[key],k)/m*100}%;background:#7fb3d9"></i></span><span class="n">${g(S.kr[key],k)+g(S.gl[key],k)}</span></div>`).join("")};
  h+=`<h2>구조 유형 · 훅 유형<small><span style="color:var(--accent)">■ 한국어 광고</span> <span style="color:#7fb3d9">■ 외국어 광고</span></small></h2><div class="rl-bars"><div class="rl-bx"><h4>전체 구조</h4>${both("st")}</div><div class="rl-bx"><h4>첫 3초 훅</h4>${both("hook")}</div><div class="rl-bx"><h4>가장 많이 기댄 생각의 틀</h4>${both("fm")}</div></div>
  ${soundTone()}
  <h2>카피·타이포 기법</h2><div class="rl-fgrid">${A.COPY.map(c=>`<div class="rl-cg"><b>${E(c.n)}</b><p>${E(c.d)}</p><ul>${c.ex.map(x=>`<li>${E(x)}</li>`).join("")}</ul></div>`).join("")}</div></section>`;
  return h;
}

function soundTone(){
  const SB=A.st.bgm, ST=A.st.tone; if(!SB||!ST) return "";
  const pc=(n,d)=>d?Math.round(n/d*100)+"%":"–";
  const row=(lab,k,tip)=>`<div class="rl-br" title="${E(tip||"")}"><span>${lab}</span><span class="t"><i style="width:${SB.kr.n?SB.kr[k]/SB.kr.n*100/2:0}%;background:var(--accent)"></i><i style="width:${SB.gl.n?SB.gl[k]/SB.gl.n*100/2:0}%;background:#7fb3d9"></i></span><span class="n">${pc(SB.kr[k],SB.kr.n)} / ${pc(SB.gl[k],SB.gl.n)}</span></div>`;
  const trow=(lab,k)=>`<div class="rl-br"><span>${lab}</span><span class="t"><i style="width:${ST.kr.n?ST.kr[k]/ST.kr.n*50:0}%;background:var(--accent)"></i><i style="width:${ST.gl.n?ST.gl[k]/ST.gl.n*50:0}%;background:#7fb3d9"></i></span><span class="n">${pc(ST.kr[k],ST.kr.n)} / ${pc(ST.gl[k],ST.gl.n)}</span></div>`;
  const keys=g=>Object.fromEntries(ST[g].key||[]);
  const dist=(k,lab)=>{const ks=[...new Set([...(SB.kr[k]||[]),...(SB.gl[k]||[])].map(x=>x[0]))];const g=(o,x)=>((o[k]||[]).find(y=>y[0]===x)||[0,0])[1];
    ks.sort((x,y)=>(g(SB.kr,y)+g(SB.gl,y))-(g(SB.kr,x)+g(SB.gl,x)));const mx=Math.max(1,...ks.map(x=>g(SB.kr,x)+g(SB.gl,x)));
    return ks.map(x=>`<div class="rl-br"><span>${lab(x)}</span><span class="t"><i style="width:${g(SB.kr,x)/mx*100}%;background:var(--accent)"></i><i style="width:${g(SB.gl,x)/mx*100}%;background:#7fb3d9"></i></span><span class="n">${g(SB.kr,x)+g(SB.gl,x)}</span></div>`).join("")};
  const kr=keys("kr"), gl=keys("gl");
  const wall=[...A.ads].filter(a=>a.tone).sort((x,y)=>x.tone.m.med-y.tone.m.med);
  return `<h2>소리·BGM 패턴<small>한국어 / 외국어 광고 중 비율 · 104편을 실제로 재서 낸 값</small></h2>
  <div class="rl-bars"><div class="rl-bx"><h4>소리를 쓰는 방식</h4>${row("음악이 이끎","music","말 없이 음악만 나오는 구간이 절반 이상")}${row("말이 이끎","talk","말소리·노래가 55% 이상")}${row("컷 = 소리 악센트","acc","컷의 절반 이상이 타격·박 위에서 넘어감")}${row("빌드업","build","시작보다 6dB 이상 커지며 정점")}${row("브랜드 앞 정적","bdrop","브랜드 직전 소리를 비움")}${row("브랜드 = 타격","bhit","브랜드가 뜨는 순간 강한 타격음")}</div>
  <div class="rl-bx"><h4>음악 장르 (한 광고에 1~2개)</h4>${dist("genre",g=>`<i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${GC[g]};margin-right:5px"></i>${E(g)}`)}</div>
  <div class="rl-bx"><h4>음악 느낌</h4>${dist("feel",E)}</div>
  <div class="rl-bx"><h4>숫자로</h4><div class="rl-kv" style="grid-template-columns:120px 1fr"><b>박자 중간값</b><div>한국어 ${SB.kr.tempo} BPM · 외국어 ${SB.gl.tempo} BPM</div><b>읽는 법</b><div>"컷 = 소리 악센트"가 높을수록 음악에 맞춰 자른 편집이에요. 우연히 맞는 비율은 25% 정도예요.</div></div></div></div>
  <h2>톤·DI 패턴<small>밝기·대비·채도·색 분리를 프레임마다 잰 값</small></h2>
  <div class="rl-bars"><div class="rl-bx"><h4>룩</h4>${trow("매트 블랙 (블랙 들뜸)","matte")}${trow("틸·오렌지 스플릿","teal")}${trow("2.39:1 레터박스","scope")}</div>
  <div class="rl-bx"><h4>밝기 · 채도 · 대비</h4><div class="rl-kv" style="grid-template-columns:90px 1fr"><b>밝기</b><div>한국어 로우 ${kr["로우키"]||0} · 미드 ${kr["미드키"]||0} · 하이 ${kr["하이키"]||0}<br>외국어 로우 ${gl["로우키"]||0} · 미드 ${gl["미드키"]||0} · 하이 ${gl["하이키"]||0}</div><b>채도 중간값</b><div>한국어 ${ST.kr.sat} · 외국어 ${ST.gl.sat}</div><b>대비 중간값</b><div>한국어 ${ST.kr.con} · 외국어 ${ST.gl.con}</div></div></div></div>
  <h2>팔레트 벽<small>어두운 광고 → 밝은 광고 순 · 누르면 그 광고가 열려요</small></h2>
  <div class="rl-wall">${wall.map(a=>`<div class="rl-wc" data-goto="${a.k}"><div class="p">${a.tone.pal.map(p=>`<i style="flex:${p[1]};background:${p[0]}"></i>`).join("")}</div>${E(a.brand.replace(/\s*\(.*$/,""))}<small>${E(a.tone.look)}</small></div>`).join("")}</div>`;
}
function mapTable(){
  let L=[...A.ads]; const fi=id=>FIDS.indexOf(id);
  if(msort==="len") L.sort((a,b)=>a.len-b.len);
  else if(msort==="f") L.sort((a,b)=>(a.f[0]?fi(a.f[0][0]):99)-(b.f[0]?fi(b.f[0][0]):99)||a.len-b.len);
  else{ const c={}; L.forEach(a=>c[a.st]=(c[a.st]||0)+1); L.sort((a,b)=>c[b.st]-c[a.st]||a.st.localeCompare(b.st)||a.len-b.len); }
  let h=`<table class="rl-map"><thead><tr><th style="text-align:left;width:150px">광고</th><th style="width:44px">길이</th><th style="text-align:left">장면 띠</th>${A.F.map(f=>`<th style="width:30px" title="${E(f.name)}">${ficon(f.id,18)}</th>`).join("")}</tr></thead><tbody>`; let gk=null;
  for(const a of L){
    const g=msort==="st"?a.st:msort==="f"?(a.f[0]?FN[a.f[0][0]].name:"뚜렷한 틀 없음"):null;
    if(g!==null&&g!==gk){ gk=g; h+=`<tr class="gh"><td colspan="${3+FIDS.length}">${E(g)}</td></tr>`; }
    const fs={}; a.f.forEach(([id,w],i)=>fs[id]={m:i===0,w});
    h+=`<tr class="r" data-goto="${a.k}" data-k="${a.k}"><td class="nm" title="${E(a.title)}">${E(a.brand.replace(/\s*\(.*$/,""))}<small>${a.kr?"한국어":"외국어"}</small></td><td class="ln">${Math.round(a.len)}s</td><td>${tlbar(a,0)}</td>${FIDS.map(id=>`<td class="d">${fs[id]?`<span class="rl-dot ${fs[id].m?"m":""}" title="${E(FN[id].name+": "+fs[id].w)}"></span>`:""}</td>`).join("")}</tr>`;
  }
  return h+"</tbody></table>";
}
/* ---------- KT 컷다운 ---------- */
const rng=s=>{const m=[...String(s).matchAll(/(\d+):(\d+(?:\.\d+)?)/g)].map(x=>(+x[1])*60+(+x[2]));return m.length?[m[0],m[1]??m[0]+1]:null};
function ktView(){
  const K=A.kt, LA=AK[K.long_key], SA=AK[K.short_key], W=K.long_len;
  if(!LA||!SA) return `<div class="rl-empty">KT 영상을 찾지 못했어요.</div>`;
  const pal=["#e8c27a","#7fb3d9","#e2735e","#7cc47c","#b98ad6","#e99bbd","#d9a25f","#6fc2b6","#c4c46a","#a0a7f0","#f09a73","#8fd18f","#f0d58f","#9ec4e0","#d48fb0","#c9a0f0"];
  const blk=(r,i,v,x,lab,t,Wd)=>{ if(!r) return ""; return `<button class="rl-blk ${x}" data-kv="${v}" data-t="${r[0]}" style="left:${r[0]/Wd*100}%;width:${Math.max(.6,(r[1]-r[0])/Wd*100)}%;${x?"":"background:"+pal[i%pal.length]}" title="${E(t)}">${lab}</button>`};
  let LB="",SB=""; K.kept.forEach((x,i)=>{ LB+=blk(rng(x.long_t),i,"L","",i+1,x.what,W); SB+=blk(rng(x.short_t),i,"S","",i+1,x.what,K.short_len); });
  K.dropped.forEach((x,i)=>{ LB+=blk(rng(x.long_t),i,"L","x","✕",x.what+" — "+x.why,W); });
  const ruler=n=>{ let r=""; for(let s=0;s<=n;s+=10) r+=`<span style="left:${s/n*100}%">${s}s</span>`; return `<div class="rl-ruler" style="width:${n/W*100}%">${r}</div>`; };
  const nar=K.narration.split(/\s*→\s*짧은 버전:\s*/), nl=nar[0].replace(/^긴 버전:\s*/,""), ns=nar[1]||"";
  const vc=(a,lab)=>`<div class="rl-ktc"><div class="rl-ktvid" data-kv="${lab}"></div><div class="cb"><h4>${lab==="L"?"긴 버전":"짧은 버전"} · ${tc(a.len)} · ${a.cuts||"?"}컷 평균 ${a.asl||"?"}초</h4>${tlbar(a,1)}</div></div>`;
  setTimeout(()=>{ main.querySelectorAll(".rl-ktvid").forEach(box=>{ const a=box.dataset.kv==="L"?LA:SA; const el=vidEl({src:a.src,alt:a.alt},0,true); el.preload="metadata"; el.poster=a.beats[0]?.th||""; box.appendChild(el); }); },0);
  return `<section class="rl-kt"><h2 style="margin-top:0">KT 통신 140년 — ${Math.round(K.long_len)}초를 ${Math.round(K.short_len)}초로 어떻게 줄였나</h2>
  <div class="rl-rules"><b style="color:var(--accent)">컷다운 규칙 ${K.rules.length}개</b><ol>${K.rules.map(r=>`<li>${E(r)}</li>`).join("")}</ol></div>
  <div class="rl-ktv">${vc(LA,"L")}${vc(SA,"S")}</div>
  <div class="rl-cmp"><div class="lab">같은 시간 눈금으로 겹쳐 보기 — 같은 번호 = 같은 장면, 빗금 = 뺀 장면. 블록을 누르면 그 지점부터 재생돼요.</div>
  <div class="lab">긴 버전 ${tc(K.long_len)}</div><div class="rl-cbar">${LB}</div>${ruler(W)}
  <div class="lab">짧은 버전 ${tc(K.short_len)}</div><div class="rl-cbar" style="width:${K.short_len/W*100}%">${SB}</div>${ruler(K.short_len)}
  <p class="rl-chain"><b>긴 버전 흐름</b>${E(K.structure_long)}</p><p class="rl-chain"><b>짧은 버전 흐름</b>${E(K.structure_short)}</p>
  <div><button class="rl-btn blue" data-act="ktcmp">◫ 두 버전을 비교 재생으로 열기</button></div></div>
  <h2>남긴 장면<small>${K.kept.length}개</small></h2><div class="rl-lst">${K.kept.map((x,i)=>`<div class="rl-li"><span class="tt"><span class="rl-rl" style="background:${pal[i%pal.length]}">${i+1}</span>${E(x.long_t)} → ${E(x.short_t)}</span><p>${E(x.what)}</p></div>`).join("")}</div>
  <h2>뺀 장면과 이유<small>${K.dropped.length}개</small></h2><div class="rl-lst">${K.dropped.map(x=>`<div class="rl-li"><span class="tt">${E(x.long_t)}</span><div><p>${E(x.what)}</p><p class="y">→ ${E(x.why)}</p></div></div>`).join("")}</div>
  <h2>바뀐 것<small>${K.changed.length}개</small></h2><div class="rl-lst">${K.changed.map(x=>`<div class="rl-li" style="grid-template-columns:1fr"><p>${E(x.what)}</p></div>`).join("")}</div>
  <h2>내레이션 비교</h2><div class="rl-nar"><div><b>긴 버전</b>${E(nl)}</div><div><b>짧은 버전</b>${E(ns)}</div></div></section>`;
}


/* ---------- 오른쪽 창 크기: 경계선을 끌어서 ---------- */
const split=$r(".rl-split");
function setDetW(w){ const max=Math.max(340,root.clientWidth-(side.offsetWidth+120)); w=Math.round(Math.min(max,Math.max(300,w))); det.style.width=w+"px"; LS.set("reflib_detw",String(w)); }
function toggleWide(){ const now=det.offsetWidth, wide=Math.round(root.clientWidth*0.68); setDetW(now<wide-40?wide:Math.round(root.clientWidth*0.42)); }
(()=>{ const w=+LS.get("reflib_detw"); if(w>0) det.style.width=w+"px"; })();
split.addEventListener("mousedown",e=>{ e.preventDefault(); const x0=e.clientX, w0=det.offsetWidth; root.classList.add("drag");
  const mv=ev=>setDetW(w0+(x0-ev.clientX)); const up=()=>{ root.classList.remove("drag"); window.removeEventListener("mousemove",mv); window.removeEventListener("mouseup",up); };
  window.addEventListener("mousemove",mv); window.addEventListener("mouseup",up); });
split.addEventListener("dblclick",toggleWide);

/* ---------- 뷰티 파티클 후보 (웹 링크) ---------- */
function ptView(){
  const P=D.pt; if(!P) return `<div class="rl-empty">후보 목록이 없어요.</div>`;
  return `<section class="rl-kt"><h2 style="margin-top:0">뷰티 파티클 후보 ${P.rows.length}편</h2><p class="rl-lead">${P.note.map(E).join("<br>")}</p>
  <div class="rl-lst">${P.rows.map(r=>`<div class="rl-li" style="grid-template-columns:34px 1fr auto;align-items:center"><span class="tt">${r.no}</span><div><p><b>${E(r.title)}</b></p><p class="y">${E(r.credit)} · ${E(r.why)}</p></div><button class="rl-btn blue" data-url="${E(r.url)}">브라우저로 열기 ↗</button></div>`).join("")}</div></section>`;
}
/* ---------- 비교 재생 · 추출로 넘기기 ---------- */
function drawTop(){
  { const ab=$r('.rl-top [data-act="add"]'); if(ab) ab.style.display=sec==="ref"?"":"none"; }      // [＋ 영상 넣기] 는 영상을 모으는 「REF 보관함」 탭에서만 (12/24)
  $r('[data-act="snd"]').textContent=sound?"🔊 소리":"🔇 소리";
  $r('[data-act="snd"]').title=sound?"소리 켜짐 — 누르면 끕니다":"소리 꺼짐 — 누르면 켭니다";
  const ab=$r('[data-act="ai"]'); ab.innerHTML=`<i class="dot"></i>${aiOn()?"AI · "+aiName(AIST.prefer):"AI 연결"}`; ab.classList.toggle("ok",aiOn());
  $r('[data-act="snd"]').classList.toggle("on",sound);
  const b=$r('[data-act="basket"]'); b.innerHTML=`◫<span class="lbl"> 비교 재생</span> ${basket.length}/4`; b.disabled=!basket.length;
  const ap=$r('[data-act="allplay"]'); if(ap){ const can=!!main.querySelector(".rl-grid"); ap.style.display=can?"":"none"; ap.classList.toggle("on",allOn()); ap.innerHTML="<i class=\"sw\"></i><span class=\"lbl\">모션 "+(allOn()?"ON":"OFF")+"</span>"; ap.setAttribute("aria-pressed",allOn()?"true":"false"); }
}
/* ---------- 모두 재생 (12/22) — 보이는 카드는 전부 영상으로 되풀이. 트랜지션 · 원테이크는 처음부터 켜 둔다 ---------- */
function allOn(){ const v=LS.get("reflib_allplay_"+sec); return v?v==="1":(sec==="tc"||sec==="ot"); }
let ioP=null; const VIS=new Set();
/* 화면에 보이는 카드는 모두 튼다 (12/22 — 12개로 줄였더니 "화면 가득은 다 돌아야" 하셨다). 화면 밖은 바로 멈추고 풀어 둔다.
   ALLMAX 는 창을 아주 크게 키웠을 때를 막는 마지막 울타리 */
const ALLMAX=80;
const killV=el=>{ try{el.pause()}catch(x){} el.removeAttribute("src"); el.load(); el.remove(); };
function fillPlay(){ const on=[...VIS].filter(th=>th.isConnected).sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  on.forEach((th,n)=>{ const el=th.querySelector('video[data-all]');
    if(n>=ALLMAX){ if(el) killV(el); return; }
    if(el||th.querySelector("video")) return; const c=th.closest(".rl-card"), r=c&&list[+c.dataset.i]; if(!r) return;
    const v=view(r), nv=vidEl(v,v.t); nv.muted=true; nv.loop=true; nv.autoplay=true; nv.preload="auto"; nv.dataset.all="1"; th.appendChild(nv); nv.play().catch(()=>{}); }); }
function mkIoP(){ return new IntersectionObserver(es=>{ for(const e of es){ const th=e.target;
  if(e.isIntersecting) VIS.add(th); else { VIS.delete(th); const el=th.querySelector('video[data-all]'); if(el) killV(el); } } fillPlay(); },{root:null,rootMargin:"60px",threshold:0.3}); }
function allScan(){ if(!ioP) ioP=mkIoP(); ioP.disconnect(); VIS.clear();
  if(!allOn()||!root.classList.contains("on")) { main.querySelectorAll('video[data-all]').forEach(killV); return; }
  main.querySelectorAll(".rl-grid .rl-th").forEach(th=>ioP.observe(th)); }
function toggleBasket(v){
  const i=basket.findIndex(b=>b.src===v.src);
  if(i>=0) basket.splice(i,1);
  else{ if(basket.length>=4) return say("비교 재생은 4개까지예요"); basket.push({src:v.src,alt:v.alt,name:v.title}); }
  drawTop(); refreshCards();
}
function refreshCards(){ main.querySelectorAll(".rl-card").forEach(c=>{ const r=list[+c.dataset.i]; if(!r) return;
  const v=view(r), th=c.querySelector(".rl-th"), on=basket.some(b=>b.src===v.src), tag=th.querySelector(".rl-in");
  if(on&&!tag) th.insertAdjacentHTML("beforeend",`<span class="rl-in">◫ 담김</span>`); if(!on&&tag) tag.remove(); });
  const ab=det.querySelector('[data-act="add"]'); if(ab&&cur>=0){ const on=basket.some(b=>b.src===view(cR()).src); ab.classList.toggle("on",on); ab.textContent=on?"◫ 담김":"◫ 비교에 담기"; } }
async function realPath(v){
  const a=absPath(v.src), b=v.alt?absPath(v.alt):null;
  let ex=[]; try{ ex=await CG.filesExist(b?[a,b]:[a]) }catch(e){}
  return ex[0]?a:(ex[1]?b:null);
}
async function toCompare(items){
  const L=[]; for(const v of items){ const p=await realPath(v); if(p) L.push({path:p,name:v.name||v.title}); }
  if(!L.length) return say("원본 영상 파일을 찾지 못했어요");
  close(); sendToCompare(L);
}
async function toGrab(v){
  const p=await realPath(v); if(!p) return say("원본 영상 파일을 찾지 못했어요");
  close();
  await addFiles([{file:{name:p.split(/[\\/]/).pop(),size:0,type:""},path:p}]);
  say("🎬 추출 대기열에 넣었어요 — [추출 시작]을 누르면 컷을 뽑아요");
}

/* ---------- 톤 사전 — 지원님 판정에서 나온 톤 기준 ----------
   데이터: D.tl (jiwon-ref-brain 스킬과 같은 내용). 스틸을 누르면 그 영상이 그 순간으로 열린다. */
let LX=[], PX=[], NCN=null;
const ncBy=no=>{ if(!NCN){ NCN={}; (D.nc||[]).forEach(r=>NCN[r.no]=r); } return NCN["N"+String(no).padStart(3,"0")]; };
const VL={y:"좋아",n:"아님",h:"보류"};
function lxTile(s){ LX.push(s); const i=LX.length-1;
  return `<button class="rl-lx-st" data-lxi="${i}" style="background-image:url('${s.th}')" title="${E(s.src)} · ${tcs(s.t)} — 누르면 이 순간이 열려요"><b class="${s.v}">${VL[s.v]}</b><i>${E(s.src)}</i></button>`; }
const lxTable=(head,rows)=>`<table class="rl-lx-tb"><tr>${head.map(x=>`<th>${E(x)}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${E(x)}</td>`).join("")}</tr>`).join("")}</table>`;
const lxCopy=(lab,txt)=>`<div class="rl-lx-pr"><div class="hd">${E(lab)}<button class="rl-btn sm" data-act="copy" data-txt="${E(txt)}">복사</button></div><code>${E(txt)}</code></div>`;
function lxSpread(arr,n){ if(arr.length<=n) return arr; const out=[]; for(let i=0;i<n;i++) out.push(arr[Math.floor(i*arr.length/n)]); return out; }
function lookView(){
  const T=D.tl; LX=[];
  if(!T){ list=[]; return `<div class="rl-empty">이 데이터 파일에는 아직 톤 사전이 없어요.</div>`; }
  let h=`<section class="rl-lx">`;
  if(seg===0){
    const yes=T.stills.filter(s=>s.v==="y"), no=T.stills.filter(s=>s.v==="n");
    h+=`<p class="rl-lead">지원님이 직접 고른 톤 판정 <b>${T.n.all}장</b>(좋아 ${T.n.y}장)에서 나온 기준이에요. 그림을 누르면 그 영상의 그 순간이 열려요. 같은 내용이 jiwon-ref-brain 스킬에 있어서, 제가 프롬프트를 쓰기 전에 먼저 읽어요.</p>
      <p class="rl-lx-head">${E(T.head)}</p><div class="rl-lx-warn">${E(T.live).replace(/^(.+?아니다\.)/,"<b>$1</b>")}</div>
      <div class="rl-lx-2"><div class="rl-lx-col y"><h4>좋아 — ${yes.length}장</h4><div class="rl-lx-th">${lxSpread(yes,8).map(lxTile).join("")}</div>
        <ul>${T.yes.map(([a,b])=>`<li>${E(a)}${b.length?`<ul>${b.map(x=>`<li>${E(x)}</li>`).join("")}</ul>`:""}</li>`).join("")}</ul></div>
      <div class="rl-lx-col n"><h4>아님 — ${no.length}장</h4><div class="rl-lx-th">${lxSpread(no,8).map(lxTile).join("")}</div>
        <ul>${T.no.map(([a,b])=>`<li class="${/라이브/.test(a)?"live":""}">${E(a)}${b.length?`<ul>${b.map(x=>`<li>${E(x)}</li>`).join("")}</ul>`:""}</li>`).join("")}</ul></div></div>
      <h2>숫자로 본 차이<small>좋아 ${T.n.y}장 vs 아님 ${no.length}장, 중앙값</small></h2>${lxTable(["항목","좋아","아님","읽는 법"],T.nums)}
      <h2>AI 모델의 기본 "시네마틱"과 다른 점<small>프롬프트에서 오른쪽으로 끌어와야 해요</small></h2>${lxTable(["모델이 \"cinematic\"에 끌려가는 쪽","지원님 쪽"],T.model)}
      ${T.model_note?`<div class="rl-lx-warn">${E(T.model_note)}</div>`:""}
      <h2>결과가 벗어났을 때<small>가장 크게 벗어난 하나만 고친다</small></h2>${lxTable(["벗어난 항목","고치는 방향"],T.fix)}`;
  }else if(seg===1){
    h+=`<p class="rl-lead">룩은 빛과 색의 <b>출발점</b>이에요. 어느 룩이든 '판정 기준'의 좋아 조건을 먼저 지켜요. 막대는 지원님이 그 룩에서 좋아를 누른 비율, 프롬프트 문장은 복사해서 바로 쓸 수 있어요.</p>`;
    for(const L of T.looks){
      const ss=T.stills.filter(s=>s.look===L.id).sort((a,b)=>"ynh".indexOf(a.v)-"ynh".indexOf(b.v));
      const pct=L.tot?Math.round(L.y/L.tot*100):0;
      h+=`<article class="rl-lx-look" id="lx-${L.id}"><header><span class="no">룩 ${L.no}</span><h3>${E(L.title)}</h3>
        <div class="rl-lx-rate"><span><i style="width:${pct}%"></i></span><b>${L.y??"-"}/${L.tot??"-"}</b>좋아</div></header>
        <p class="rl-lx-desc">${E(L.desc)}</p>${L.memo?`<div class="rl-lx-memo">${E(L.memo)}</div>`:""}
        <div class="rl-lx-num">${E(L.num)}${L.num?" · ":""}이 룩으로 묶인 프레임 ${L.n}장</div>
        <div class="rl-lx-strip">${ss.map(lxTile).join("")}</div>
        <div class="rl-lx-cols"><div>${L.picks.length?`<h5>지원님이 고른 컷</h5><div class="rl-lx-chips">${L.picks.map(x=>`<span>${E(x)}</span>`).join("")}</div>`:""}</div>
          <div>${L.rule?`<h5>쓰는 조건</h5><p style="margin:0">${E(L.rule)}</p>`:""}${L.nope.length?`<h5 style="margin-top:8px">이 룩에서 아님</h5><div class="rl-lx-chips n">${L.nope.map(x=>`<span>${E(x)}</span>`).join("")}</div>`:""}</div></div>
        ${L.soul?lxCopy("소울 시네마",L.soul):""}${L.sd.length?lxCopy("씨드림 5.0 (LIGHTING · STYLE 블록)",L.sd.join("\n")):""}</article>`;
    }
  }else{
    const qq=q.trim().toLowerCase();
    const ss=T.stills.filter(s=>(!sel.v||s.v===sel.v)&&(!sel.lk||s.look===sel.lk)&&(!qq||s.src.toLowerCase().includes(qq)));
    const c=document.getElementById("rlCnt"); if(c) c.textContent=ss.length+"장";
    h+=`<p class="rl-lead">1·2회차에 보여 드린 스틸 전부예요. 왼쪽에서 판정이나 룩으로 거를 수 있어요.</p>
      ${ss.length?`<div class="rl-lx-strip">${ss.map(lxTile).join("")}</div>`:`<div class="rl-empty">조건에 맞는 스틸이 없어요.</div>`}`;
  }
  list=LX.map(s=>s.k?AK[s.k]:ncBy(s.nc));
  return h+`</section>`;
}
function lookSide(){
  const T=D.tl; if(!T) return "";
  if(seg===1) return `<h5>룩으로 가기</h5><div class="rl-px-side">${T.looks.map(L=>`<button class="rl-lx-nav" data-lxgo="${L.id}">룩 ${L.no} ${E(L.name)}<i>${L.y??""}/${L.tot??""}</i></button>`).join("")}</div>`;
  if(seg===2){
    const b=(k,v,lab,n)=>`<button class="rl-f ${sel[k]===v?"on":""}" data-lxf="${k}" data-v="${v}">${E(lab)}<i>${n}</i></button>`;
    return `<h5>판정</h5><div class="rl-fl">${["y","n","h"].map(v=>b("v",v,VL[v],T.stills.filter(s=>s.v===v).length)).join("")}</div>
      <h5>룩</h5><div class="rl-fl col">${T.looks.map(L=>b("lk",L.id,"룩 "+L.no+" "+L.name,T.stills.filter(s=>s.look===L.id).length)).join("")}</div><div class="rl-cnt" id="rlCnt"></div>`;
  }
  return "";
}

/* ---------- 연출 패턴 — 104편 핵심 연출 카드를 태그로 모은 사전 ---------- */
let PC=null;
function patCards(){ if(PC) return PC; PC={};
  A.ads.forEach(a=>(a.core||[]).forEach(c=>(c.tags||[]).forEach((t,ti)=>{ (PC[t]=PC[t]||[]).push([a,c,ti]); })));
  for(const t in PC) PC[t].sort((x,y)=>x[2]-y[2]); return PC; }
const brandOf=a=>String(a.brand||"").replace(/\s*\(.*$/,"");
/* 분석한 영상의 이름 — 브랜드만 남기면 같은 브랜드의 다른 캠페인이 쌓였을 때 사람도 에이전트도 못 가른다 (12/22).
   「브랜드 — 캠페인」, AI 가 브랜드만 적었으면 원래 영상 이름(파일 · 영상 제목)으로 */
function adTitle(a){ const b=brandOf(a); let t=String(a.title||"").trim(); if(!t||t.toLowerCase()===b.toLowerCase()) t=String(a.orig||a.file||"").replace(/\.[a-z0-9]{2,4}$/i,"").trim(); return t; }
function adName(a){ const b=brandOf(a), t=adTitle(a); if(!t) return b; if(!b||t.toLowerCase().includes(b.toLowerCase())) return t; return b+" — "+t; }
function patView(){
  const P=D.pat; PX=[];
  if(!P){ list=[]; return `<div class="rl-empty">이 데이터 파일에는 아직 연출 패턴 사전이 없어요.</div>`; }
  const C=patCards(), tag=sel.pt;
  let h=`<section class="rl-px">`;
  if(!tag){
    const n=Object.values(C).reduce((m,x)=>m+x.length,0);
    h+=`<p class="rl-lead"><b>광고별 구조</b>가 광고 한 편을 처음부터 끝까지 보는 거라면, 여기는 같은 장치를 여러 광고에 걸쳐 모아 봐요. 카드는 같은 것이고 보는 방향만 달라요.<br>광고 ${A.ads.length}편에서 뽑은 핵심 연출 카드를 <b>17가지 장치</b>로 모았어요(카드 하나가 장치 여러 개를 가질 수 있어요). 장치를 누르면 레시피와 실제 카드가 나오고, 카드를 누르면 그 광고가 그 순간으로 열려요.<br>연출안을 짤 때는 장치 2~3개를 골라 <b>셋업 · 변주 · 회수가 서로 맞물리게</b> 설계하세요. 하나만 쓴 안은 약해요.</p>`;
    for(const [g,gd,tags] of P.groups){
      h+=`<div class="rl-px-grp"><h3>${E(g)}<small>${E(gd)}</small></h3><div class="rl-px-tiles">${tags.map(t=>{ const cs=C[t]||[], p=P.p[t]||{};
        const ims=cs.filter(x=>x[1].th&&x[1].th.length).slice(0,4).map(x=>{ const th=x[1].th; return `<img loading="lazy" src="${th[Math.floor(th.length/2)][1]}">`; }).join("");
        return `<button class="rl-px-tile" data-ptag="${E(t)}"><b>${E(t)}<em>${cs.length}장</em></b><p>${E(p.one||"")}</p><div class="rl-px-imgs">${ims}</div></button>`; }).join("")}</div></div>`;
    }
  }else{
    const p=P.p[tag]||{}, qq=q.trim().toLowerCase();
    const cs=(C[tag]||[]).filter(([a,c])=>!qq||JSON.stringify([a.brand,c.name,c.what,c.learn]).toLowerCase().includes(qq));
    PX=cs;
    h+=`<div class="rl-px-rec"><div><h3>${E(tag)}</h3><p class="one">${E(p.one||"")}</p><h5>언제 쓰나</h5><p>${E(p.when||"")}</p><h5>함정</h5><p class="trap">${E(p.trap||"")}</p></div>
      <div><h5>레시피</h5><ol>${(p.recipe||[]).map(x=>`<li>${E(x)}</li>`).join("")}</ol>${p.agent?`<h5>에이전트용 정의</h5>${lxCopy("영문 한 줄",p.agent)}`:""}</div></div>
      <h2>실제 카드<small>${cs.length}장 · 이 장치가 주 장치인 카드부터</small></h2>
      ${cs.length?`<div class="rl-px-cards">${cs.map(([a,c],i)=>`<button class="rl-px-card" data-pxi="${i}"><div class="im">${(c.th||[]).map(([t,u])=>`<img loading="lazy" src="${u}">`).join("")}</div>
        <div class="bd"><div class="br">${E(brandOf(a))}<em>${tcs(c.s)}–${tcs(c.e)}</em></div><b>${E(c.name)}</b>
        <div class="tg">${(c.tags||[]).map(t=>`<span class="${t===tag?"on":""}">${E(t)}</span>`).join("")}</div>
        <p class="w">${E(c.what)}</p>${c.learn?`<p class="lrn">${E(c.learn)}</p>`:""}</div></button>`).join("")}</div>`:`<div class="rl-empty">검색어에 맞는 카드가 없어요.</div>`}`;
  }
  list=PX.map(x=>x[0]);
  return h+`</section>`;
}
function patSide(){
  const P=D.pat; if(!P) return ""; const C=patCards();
  return `<h5>장치</h5><div class="rl-px-side"><button class="rl-lx-nav ${!sel.pt?"on":""}" data-ptag="">한눈에 보기<i>17</i></button>${P.groups.map(([g,gd,tags])=>`<div class="g">${E(g)}</div>${tags.map(t=>`<button class="rl-lx-nav ${sel.pt===t?"on":""}" data-ptag="${E(t)}">${E(t)}<i>${(C[t]||[]).length}</i></button>`).join("")}`).join("")}</div>`;
}
/* 열면서 그 시각으로 — 메타데이터가 오기 전이면 온 뒤에 */
function openAt(i,t,cn){
  if(!list[i]) return say("이 영상을 라이브러리에서 찾지 못했어요");
  if(cn) dtab="sum"; openDet(i);
  if(dvid&&t){ const go=()=>{ try{ dvid.currentTime=+t }catch(e){} }; dvid.readyState>=1?go():dvid.addEventListener("loadedmetadata",go,{once:true}); }
  if(cn) setTimeout(()=>{ const ar=[...det.querySelectorAll(".rl-core")].find(x=>{ const b=x.querySelector("header b"); return b&&b.textContent===cn; });
    if(ar){ ar.scrollIntoView({block:"start",behavior:"smooth"}); ar.style.outline="2px solid var(--accent)"; } },120);
}

/* ---------- 톤 보드 — 프로젝트마다 PPM처럼 레퍼런스를 모아 톤을 정한다 ----------
   저장: E:\REF\_톤 보드\보드 목록.json, <id>.json, <id>\001.jpg …  (지원님이 "○○ 보드로 프롬프트 짜 줘" 하면 Claude가 이 파일을 읽는다)
   칸은 PPM 장 순서를 따른다: 톤 · 빛 · 이미지 · 장소·미술 · 의상 · 결과물 */
const BSEC=[
 ["tone","톤","PPM의 TONE 장. 이 광고 전체 공기를 정하는 대표 한두 장"],
 ["light","빛","키가 어느 쪽·어느 높이에서 오는지, 그림자 쪽과 시간대가 보이는 컷"],
 ["img","이미지","PPM의 IMAGES 장. 무드·질감·소재·색"],
 ["art","장소·미술","로케이션, 미술, 소품 (PPM의 ARTWORK)"],
 ["ward","의상·인물","의상과 인물 (PPM의 WARDROBE · MODEL)"],
 ["out","결과물","뽑아 본 이미지나 완성본. 위 칸들의 기준 수치와 나란히 재요"]];
const QCHK=["빛에 이유가 있다 — 방향·높이·시간대를 말할 수 있다","라이브 톤이 아니다 — 정면 뻥조명, 스냅 구도, 층 없는 화면이 아니다","하이라이트가 클리핑 전에 멈춘다","피부색이 무너지지 않는다","인물·제품이 배경에서 분리된다","색이 베이스와 액센트로 정리돼 있다"];
let BL=[], BD=null, bSec="img", bBusy=false;
const BDIR=()=>ROOT+SEP()+"_톤 보드";
const bPath=rel=>BDIR()+SEP()+String(rel).replace(/\//g,SEP());
async function rJSON(p){ try{ return JSON.parse(new TextDecoder("utf-8").decode(await CG.readFile(p))); }catch(e){ return null; } }
async function wJSON(p,o){ const r=await CG.writeFile(p,new TextEncoder().encode(JSON.stringify(o,null,1))); if(r&&r.ok===false) throw new Error(r.error||"저장 실패"); }
async function loadBoards(){ BL=(await rJSON(bPath("보드 목록.json")))||[]; const last=LS.get("reflib_board"); if(!BD&&BL.length){ await openBoard(BL.some(b=>b.id===last)?last:BL[0].id); } }
async function openBoard(id){ const b=await rJSON(bPath(id+".json")); if(b){ BD=b; LS.set("reflib_board",id); } return b; }
async function saveBoard(b=BD){
  b.updated=Date.now(); await wJSON(bPath(b.id+".json"),b);
  const e={id:b.id,name:b.name,n:b.items.length,updated:b.updated,cover:(b.items.find(x=>x.sec==="tone")||b.items[0]||{}).img||""};
  const i=BL.findIndex(x=>x.id===b.id); if(i>=0) BL[i]=e; else BL.unshift(e);
  await wJSON(bPath("보드 목록.json"),BL);
}
async function newBoard(name){ const b={id:"b"+Date.now().toString(36),name:name||"새 보드",brief:"",made:Date.now(),seq:0,items:[]}; BD=b; LS.set("reflib_board",b.id); await saveBoard(b); return b; }

/* 톤 측정 — jiwon-ref-brain 스킬의 측정기와 같은 식(sRGB → Lab, 폭 200px, 위아래 검은 띠 제외) */
const LIN=(()=>{ const t=new Float32Array(256); for(let i=0;i<256;i++){ const v=i/255; t[i]=v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4); } return t; })();
function toneOf(src){
  const w0=src.naturalWidth||src.videoWidth||src.width, h0=src.naturalHeight||src.videoHeight||src.height; if(!w0||!h0) return null;
  const W=200, H=Math.max(2,Math.round(W*h0/w0)), c=document.createElement("canvas"); c.width=W; c.height=H;
  const g=c.getContext("2d"); g.drawImage(src,0,0,W,H); let d; try{ d=g.getImageData(0,0,W,H).data; }catch(e){ return null; }
  const bar=y=>{ let n=0; for(let x=0;x<W;x++){ const i=(y*W+x)*4; if(Math.max(d[i],d[i+1],d[i+2])>=20) n++; } return n<W*0.01; };
  let t=0,b=H; while(t<H/3&&bar(t)) t++; while(b>H*2/3&&bar(b-1)) b--;
  const f=v=>v>0.008856?Math.cbrt(v):7.787*v+16/116, Ls=[]; let sC=0,sB=0;
  for(let y=t;y<b;y++) for(let x=0;x<W;x++){ const i=(y*W+x)*4, r=LIN[d[i]], gg=LIN[d[i+1]], bb=LIN[d[i+2]];
    const X=0.4124*r+0.3576*gg+0.1805*bb, Y=0.2126*r+0.7152*gg+0.0722*bb, Z=0.0193*r+0.1192*gg+0.9505*bb;
    const fx=f(X/0.95047), fy=f(Y), fz=f(Z/1.08883), A=500*(fx-fy), B=200*(fy-fz); Ls.push(116*fy-16); sC+=Math.hypot(A,B); sB+=B; }
  Ls.sort((p,q)=>p-q); const n=Ls.length, p=q=>Ls[Math.min(n-1,Math.floor(q/100*(n-1)))], r1=v=>Math.round(v*10)/10;
  return {L50:r1(p(50)),p2:r1(p(2)),p995:r1(p(99.5)),con:r1(p(95)-p(5)),C:r1(sC/n),b:r1(sB/n)};
}
const loadImg=src=>new Promise((ok,no)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=no; im.src=src; });
/* 그림 하나를 보드에 넣는다: 긴 변 1600px JPEG로 저장 + 측정 */
async function bAdd(dataUrl,sec,from){
  if(!BD) return say("왼쪽에서 보드를 먼저 만들어 주세요");
  const im=await loadImg(dataUrl), s=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));
  const c=document.createElement("canvas"); c.width=Math.round(im.naturalWidth*s); c.height=Math.round(im.naturalHeight*s); c.getContext("2d").drawImage(im,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",0.9)); const bytes=new Uint8Array(await blob.arrayBuffer());
  BD.seq=(BD.seq||0)+1; const rel=`${BD.id}/${String(BD.seq).padStart(3,"0")}.jpg`;
  const r=await CG.writeFile(bPath(rel),bytes); if(r&&r.ok===false) return say("그림을 저장하지 못했어요");
  BD.items.push({id:BD.seq,sec,img:rel,from:from||{kind:"file"},note:"",m:toneOf(c)}); await saveBoard();
}
const med=a=>{ if(!a.length) return null; const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; };
function bRef(b){ const ms=b.items.filter(x=>x.m&&["tone","light","img"].includes(x.sec)).map(x=>x.m); if(!ms.length) return null;
  const o={}; ["L50","con","C","b"].forEach(k=>o[k]=Math.round(med(ms.map(m=>m[k]))*10)/10); o.n=ms.length; return o; }
const MK=[["L50","밝기"],["con","콘트라스트"],["C","채도"],["b","색온도"]], MTOL={L50:12,con:8,C:4,b:5};
function mChips(m,ref){ if(!m) return `<span class="rl-bd-m">측정 전</span>`;
  return MK.map(([k,l])=>{ const d=ref?m[k]-ref[k]:0, off=ref&&Math.abs(d)>MTOL[k];
    return `<span class="rl-bd-m ${off?"off":""}" title="${l}${ref?` · 보드 기준 ${ref[k]}`:""}">${l} ${m[k]}${ref?` <i>${d>0?"+":""}${Math.round(d)}</i>`:""}</span>`; }).join(""); }
function fromLab(f){ if(!f) return ""; if(f.kind==="paste") return "붙여넣기"; if(f.kind==="file") return f.name||"파일"; if(f.kind==="ppm") return f.name||"PPM"; return (f.name||"")+(f.t!=null?" · "+tcs(f.t):""); }
function boardView(){
  list=[];
  if(!BD) return `<section class="rl-bd"><p class="rl-lead">톤 보드는 프로젝트마다 하나씩 만드는 PPM 같은 판이에요. 왼쪽에서 <b>＋ 새 보드</b>를 누르고 이름을 적으세요.<br>그다음 라이브러리에서 영상을 열어 <b>보드에 담기</b>를 누르거나, 그림 파일을 끌어다 놓거나, 복사한 그림을 Ctrl+V로 붙여넣어요.</p></section>`;
  const ref=bRef(BD), path=bPath(BD.id+".json");
  let h=`<section class="rl-bd"><div class="rl-bd-head"><input class="rl-bd-title" data-bf="name" value="${E(BD.name)}" spellcheck="false">
    <textarea class="rl-bd-brief" data-bf="brief" rows="2" placeholder="무엇을 말하는 광고인지, 톤을 한 줄로 (예: 새학기 선물을 고르는 일주일, 오후 창빛의 따뜻하고 부드러운 필름 톤)">${E(BD.brief||"")}</textarea>
    <div class="rl-bd-info"><div class="rl-bd-ref"><h5>이 보드의 기준 수치 <small>톤·빛·이미지 칸 ${ref?ref.n:0}장의 중앙값</small></h5><div>${ref?mChips(ref):`<span class="rl-bd-m">톤·빛·이미지 칸에 그림을 넣으면 계산돼요</span>`}</div>
      <p class="rl-note">결과물 칸의 그림은 이 수치와 차이를 같이 보여 줘요. 빨간 칸이 크게 벗어난 항목이에요.</p></div>
      <div class="rl-bd-q"><h5>모든 보드 공통 품질 체크</h5><ul>${QCHK.map(x=>`<li>${E(x)}</li>`).join("")}</ul></div></div>
    <div class="rl-bd-path">저장 위치 <code>${E(path)}</code><button class="rl-btn sm" data-act="copy" data-txt="${E(BD.name+" 보드로 프롬프트 짜 줘 — "+path)}">Claude에게 보낼 말 복사</button></div></div>`;
  list=[]; const order={}; BD.items.forEach((x,i)=>order[x.id]=i);
  for(const [k,nm,hint] of BSEC){
    const its=BD.items.filter(x=>x.sec===k);
    h+=`<div class="rl-bd-sec ${bSec===k?"on":""}" data-bsec="${k}"><h3>${E(nm)}<small>${E(hint)}</small><em>${its.length}장</em></h3><div class="rl-bd-grid">`;
    for(const x of its){ const src=x.from&&(x.from.k||x.from.src)?bFind(x.from):null; let li=-1; if(src){ list.push(src); li=list.length-1; }
      h+=`<div class="rl-bd-it" data-bid="${x.id}"><img loading="lazy" src="${fileUrl(bPath(x.img))}" data-bzoom="${x.id}">
        <div class="ms">${mChips(x.m,k==="out"?ref:null)}</div>
        <input class="rl-bd-note" data-bnote="${x.id}" value="${E(x.note||"")}" placeholder="메모 (왜 골랐나)">
        <div class="ft">${li>=0?`<button class="rl-bd-src" data-bsrc="${li}" data-t="${x.from.t||0}" title="원본 영상을 이 시각으로 열어요">${E(fromLab(x.from))}</button>`:`<span class="rl-bd-src">${E(fromLab(x.from))}</span>`}
        <select data-bmv="${x.id}">${BSEC.map(([kk,nn])=>`<option value="${kk}" ${kk===k?"selected":""}>${nn}</option>`).join("")}</select><button class="rl-bd-x" data-bdel="${x.id}" title="빼기">✕</button></div></div>`; }
    h+=`<div class="rl-bd-add" data-bsec="${k}"><span>여기에 그림을 끌어다 놓거나<br>이 칸을 누른 뒤 <b>Ctrl+V</b>로 붙여넣기<br><small>영상은 열어서 '보드에 담기'</small></span></div></div></div>`;
  }
  return h+`<div class="rl-bd-foot"><button class="rl-btn sm" data-bdrop="1">이 보드를 목록에서 빼기</button><span class="rl-note">파일은 지우지 않고 목록에서만 빼요.</span></div></section>`;
}
function boardSide(){
  return `<h5>보드</h5><div class="rl-px-side">${BL.map(b=>`<button class="rl-lx-nav ${BD&&BD.id===b.id?"on":""}" data-bopen="${b.id}">${E(b.name)}<i>${b.n||0}</i></button>`).join("")||`<p class="rl-note">아직 보드가 없어요.</p>`}</div>
    <div class="rl-bd-new"><input class="rl-q" id="rlNewB" placeholder="새 보드 이름 (예: 갤럭시 탭 S9 FE)"><button class="rl-btn" data-bnew="1">＋ 새 보드</button></div>`;
}
/* 라이브러리 안의 원본 찾기 */
function bFind(f){ if(f.k&&AK[f.k]) return AK[f.k]; if(!f.src) return null;
  for(const arr of [D.ref,D.nc,D.tc,D.ot,D.ota||[]]){ const r=arr.find(x=>x.src===f.src); if(r) return r; } return null; }
/* 열린 영상의 지금 장면을 그림으로 — 캔버스가 막히면 ffmpeg로 */
async function grabNow(){
  const r=cR(); if(!r||!dvid) return null; const v=view(r), t=dvid.currentTime||0;
  let data=null; try{ const c=document.createElement("canvas"); c.width=dvid.videoWidth; c.height=dvid.videoHeight; c.getContext("2d").drawImage(dvid,0,0); data=c.toDataURL("image/jpeg",0.92); }catch(e){ data=null; }
  if(!data){ const p=await realPath(v); if(p){ try{ const x=await CG.thumbAt(p,t,null); if(x&&x.ok) data=x.data; }catch(e){} } }
  return data?{data,from:{kind:v.kind,k:r.k||undefined,src:v.src,name:v.kind==="ad"?adName(r):v.title,t:Math.round(t*100)/100}}:null;
}
function bPop(btn){
  det.querySelectorAll(".rl-bpop").forEach(x=>x.remove());
  const p=document.createElement("div"); p.className="rl-bpop";
  p.innerHTML=`<div class="hd">보드에 담기 — 지금 장면 ${dvid?tcs(dvid.currentTime||0):""}</div>
    ${BL.length?`<select class="rl-sel" id="rlPopB">${BL.map(b=>`<option value="${b.id}" ${BD&&BD.id===b.id?"selected":""}>${E(b.name)}</option>`).join("")}</select>`:`<input class="rl-q" id="rlPopN" placeholder="새 보드 이름">`}
    <div class="bs">${BSEC.map(([k,n])=>`<button class="rl-btn sm" data-bput="${k}">${n}</button>`).join("")}</div>`;
  const b=btn.getBoundingClientRect(), d=det.getBoundingClientRect(); p.style.top=(b.bottom-d.top+6)+"px"; p.style.right=Math.max(8,d.right-b.right)+"px"; det.appendChild(p);
}
async function bPut(sec){
  if(bBusy) return; bBusy=true;
  try{
    const sel=det.querySelector("#rlPopB"), nm=det.querySelector("#rlPopN");
    if(sel&&(!BD||BD.id!==sel.value)) await openBoard(sel.value);
    if(!sel) await newBoard((nm&&nm.value.trim())||"새 보드");
    const g=await grabNow(); if(!g) return say("이 장면을 잡지 못했어요");
    await bAdd(g.data,sec,g.from); det.querySelectorAll(".rl-bpop").forEach(x=>x.remove());
    say(`'${BD.name}' 보드 · ${BSEC.find(x=>x[0]===sec)[1]} 칸에 담았어요`); drawTabs();
  }catch(e){ say("담지 못했어요: "+(e.message||e)); } finally{ bBusy=false; }
}
function bRedraw(){ const y=main.scrollTop; main.innerHTML=boardView(); main.scrollTop=y; drawSide(); drawTabs(); }
async function bFiles(files,sec){
  const ims=[...files].filter(f=>/^image\//.test(f.type)); if(!ims.length) return;
  for(const f of ims){ const data=await new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(f); }); await bAdd(data,sec,{kind:"file",name:f.name}); }
  say(`${ims.length}장 넣었어요`); bRedraw();
}
function bZoom(id){ const x=BD&&BD.items.find(i=>i.id===id); if(!x) return; const o=document.createElement("div"); o.className="rl-bz"; o.innerHTML=`<img src="${fileUrl(bPath(x.img))}"><div>${mChips(x.m)} <span>${E(x.note||"")}</span></div>`; root.appendChild(o); }
root.addEventListener("dragover",e=>{ if(sec==="board"&&root.classList.contains("on")){ e.preventDefault(); const s=e.target.closest&&e.target.closest(".rl-bd-sec"); main.querySelectorAll(".rl-bd-sec.drop").forEach(x=>x!==s&&x.classList.remove("drop")); if(s) s.classList.add("drop"); } });
root.addEventListener("drop",e=>{ if(!(sec==="board"&&root.classList.contains("on"))) return; e.preventDefault(); e.stopPropagation();
  const s=e.target.closest&&e.target.closest(".rl-bd-sec"); main.querySelectorAll(".rl-bd-sec.drop").forEach(x=>x.classList.remove("drop"));
  if(s&&BD){ bSec=s.dataset.bsec; bFiles(e.dataTransfer.files,bSec); } else if(!BD) say("왼쪽에서 보드를 먼저 만들어 주세요"); });
function bPaste(e){ if(!(sec==="board"&&BD)) return false; const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA")) return false;
  const fs=[...(e.clipboardData?.items||[])].filter(i=>i.kind==="file"&&/^image\//.test(i.type)).map(i=>i.getAsFile()).filter(Boolean);
  if(!fs.length) return false; e.preventDefault(); bFiles(fs,bSec); return true; }
main.addEventListener("change",async e=>{
  if(sec!=="board"||!BD) return; const t=e.target;
  if(t.dataset.bf){ BD[t.dataset.bf]=t.value.trim()||(t.dataset.bf==="name"?"새 보드":""); await saveBoard(); drawSide(); return; }
  if(t.dataset.bnote){ const x=BD.items.find(i=>i.id===+t.dataset.bnote); if(x){ x.note=t.value; await saveBoard(); } return; }
  if(t.dataset.bmv){ const x=BD.items.find(i=>i.id===+t.dataset.bmv); if(x){ x.sec=t.value; await saveBoard(); bRedraw(); } return; }
});
/* 측정 전인 그림(Claude가 넣은 보드 등)은 처음 볼 때 재서 저장한다 */
async function bMeasureMissing(){ if(!BD) return; const miss=BD.items.filter(x=>!x.m); if(!miss.length) return;
  for(const x of miss){ try{ const u=URL.createObjectURL(new Blob([await CG.readFile(bPath(x.img))],{type:"image/jpeg"})); x.m=toneOf(await loadImg(u)); URL.revokeObjectURL(u); }catch(e){} } await saveBoard(); if(sec==="board") bRedraw(); }

/* ---------- 기획 — REF를 근거로 잡은 기획안을 프로젝트마다 한 장으로 ----------
   E:\REF\_기획\기획 목록.json  : [{id,name,updated,pick}]
   E:\REF\_기획\<id>.json       : 기획 한 건 (브리프 · REF 근거 · 연출 장치 · 구조안 · 톤 · 메모)
   기획안은 Claude가 ref-ad-planning 스킬로 써서 이 폴더에 넣는다. 여기서는 읽고, 근거 카드를 그 순간으로 열고,
   어느 안으로 갈지 고르고, 메모를 남긴다. */
let PLL=[], PLD=null, PLI=[];
const PDIR=()=>ROOT+SEP()+"_기획";
let TLL=[], TLD=null, TMODE=true;            // 트리트 목록 · 지금 연 트리트 · 트리트를 보는 중인가(예전 기획을 보는 중이면 false)
const TDIR=()=>ROOT+SEP()+(OWN?"_기획":"_트리트"), TLIST=()=>OWN?"기획 목록.json":"트리트 목록.json";
const tPath=rel=>TDIR()+SEP()+String(rel).replace(/\//g,SEP());
/* reftown MCP(각자의 Claude · Codex)와 주고받기 — 앱 데이터 폴더의 「트리트 연결.json」에 지금 작업실 · 트리트 · REF 목록을 적고,
   MCP 가 트리트 파일을 고치면 1초 안에 알아채 다시 그린다. MCP 가 「_지금 열기.json」을 쓰면 그 트리트를 연다 */
let MCPSRV="", TW={l:-1,o:-1,q:-1}, liveT=0, liveRefsAt=null;
function live(){ clearTimeout(liveT); liveT=setTimeout(async()=>{ if(!ROOT||!D) return;
  const o={root:ROOT, own:OWN, data:JSONPATH||"", dir:TDIR(), list:TLIST(), open:TLD?TLD.id:"", openName:TLD?TLD.name:""};
  if(liveRefsAt!==libSig()){ liveRefsAt=libSig(); o.refs=libAll().map(x=>({k:x.k, kind:x.ad?"ad":"ref", name:x.name, about:String(x.sub||"").slice(0,160), tags:String(x.tags||"").slice(0,120),
    src:absPath(x.r?x.r.src:(x.ad.src||x.ad.alt||"")), dur:+(x.dur||0), moments:libMoments(x.k).map(m=>[m.s,m.e,String(m.l||"").slice(0,80)])})); }
  try{ const r=await CG.treatLive(o); if(r&&r.mcp) MCPSRV=r.mcp; }catch(e){} },300); }
async function treatPoll(){
  if(!root.classList.contains("on")||!D) return;
  if(liveRefsAt!==libSig()) live();                // 영상을 넣거나 분석이 늘면 MCP 에 알리는 REF 목록도 새로
  const L=tPath(TLIST()), O=TLD?tPath(TLD.id+".json"):"", Q=tPath("_지금 열기.json");
  let t=[]; try{ t=await CG.fileTimes([L,O||L,Q]); }catch(e){ return; }
  if(t[2]!==TW.q){ const first=TW.q===-1; TW.q=t[2]; const r=await rJSON(Q);
    if(t[2]&&r&&r.id&&!first&&Date.now()-(+r.at||0)<120000){ TLL=(await rJSON(tPath(TLIST())))||TLL; await openTreat(r.id); TMODE=true; TW.o=-1; sec="plan"; seg=0; drawSide(); apply(); drawTabs(); return; } }
  if(t[0]!==TW.l){ const first=TW.l===-1; TW.l=t[0]; if(!first){ const n=(await rJSON(L))||TLL; const ch=JSON.stringify(n)!==JSON.stringify(TLL); TLL=n; if(ch){ if(TLD&&!TLL.some(p=>p.id===TLD.id)){ TLD=null; await loadTreats(); if(sec==="plan") apply(); }      // 보던 트리트를 MCP 가 지웠다 — 남은 것으로 넘어간다
      drawTabs(); if(sec==="plan") drawSide(); } } }
  if(O&&t[1]!==TW.o){ const first=TW.o===-1; TW.o=t[1]; if(first) return; const p=await rJSON(O); if(!p||!TLD||p.id!==TLD.id||p.updated===TLD.updated) return;
    if(sec==="plan"&&window.PLANBOARD&&PLANBOARD.id===p.id){ PLANBOARD.external(p); TLD.updated=p.updated; delete TLD.touched; say(`${p.by==="mcp"?"Claude · Codex 가":"밖에서"} 트리트를 고쳤어요 — 되돌리려면 Ctrl+Z`); }
    else TLD=p; }
}
setInterval(()=>{ treatPoll().catch(()=>{}); },1000);
async function loadTreats(){ TW={l:-1,o:-1,q:-1}; live(); TLL=(await rJSON(tPath(TLIST())))||[]; const last=LS.get("reflib_treat");
  if(TLL.length&&(!TLD||!TLL.some(p=>p.id===TLD.id))) await openTreat(TLL.some(p=>p.id===last)?last:TLL[0].id);
  if(!TLL.length) TLD=null; }
async function openTreat(id){ const p=await rJSON(tPath(id+".json")); if(p){ if(!TLD||TLD.id!==p.id) TW.o=-1; TLD=p; LS.set("reflib_treat",id); live(); } return p; }
async function saveTreat(p=TLD){ if(!p) return; p.updated=Date.now(); delete p.touched; await wJSON(tPath(p.id+".json"),p); try{ TW.o=(await CG.fileTimes([tPath(p.id+".json")]))[0]; }catch(e){}
  const e={id:p.id,name:p.name,updated:p.updated}; const i=TLL.findIndex(x=>x.id===p.id); if(i>=0) TLL[i]=e; else TLL.unshift(e);
  await wJSON(tPath(TLIST()),TLL); }
const pPath=rel=>PDIR()+SEP()+String(rel).replace(/\//g,SEP());
async function loadPlans(){ await loadTreats(); if(OWN){ PLL=[]; PLD=null; return; }       // 내 작업실의 _기획 은 트리트가 쓴다
  PLL=(await rJSON(pPath("기획 목록.json")))||[]; const last=LS.get("reflib_plan");
  if(PLL.length&&(!PLD||!PLL.some(p=>p.id===PLD.id))) await openPlan(PLL.some(p=>p.id===last)?last:PLL[0].id);
  if(!PLL.length) PLD=null; }
async function openPlan(id){ const p=await rJSON(pPath(id+".json")); if(p){ PLD=p; LS.set("reflib_plan",id); } return p; }
async function savePlan(p=PLD){
  p.updated=Date.now(); await wJSON(pPath(p.id+".json"),p);
  const e={id:p.id,name:p.name,updated:p.updated,pick:p.pick||""};
  const i=PLL.findIndex(x=>x.id===p.id); if(i>=0) PLL[i]=e; else PLL.unshift(e);
  await wJSON(pPath("기획 목록.json"),PLL);
}
/* 근거로 든 광고·카드를 라이브러리에서 찾아, 누르면 그 순간으로 열리는 단추로 */
function plRef(k,card,t,label){
  const a=AK[k]; if(!a) return `<span class="rl-pl-ref off">${E(label||card||"")}</span>`;
  const c=card?(a.core||[]).find(x=>x.name===card):null;
  const at=t!=null?+t:(c?c.s:0);
  list.push(a); const li=list.length-1;
  return `<button class="rl-pl-ref" data-pli="${li}" data-t="${at}" data-cn="${E(c?c.name:"")}" title="이 광고를 이 순간으로 열어요">${E(label||(brandOf(a)+(c?" · "+c.name:"")))}<em>${tcs(at)}</em></button>`;
}
/* ---------- A~E 안 문서 (PPM 페이지) ---------- */
/* PPM pages: shared by Reftown (reflib.js) and the layout test page */
function ppmCSS(){return `
.ppw{container-type:inline-size;width:100%;font-family:"Pretendard","Helvetica Neue",Helvetica,Arial,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif;color:#111;-webkit-font-smoothing:antialiased}
.ppw *{box-sizing:border-box}
.pp{position:relative;background:#fff;min-height:56.25cqw;margin:0 0 1.6cqw;overflow:hidden;padding-bottom:3.2cqw}
.pp-h{display:flex;justify-content:space-between;align-items:flex-start;padding:4.4cqw 15cqw 0 17.5cqw;min-height:9.6cqw}
.pp-h b,.pp-h span{font-size:2.5cqw;font-weight:800;letter-spacing:-.01em;line-height:1}
.pp-h span small{display:block;font-size:.8cqw;font-weight:500;margin-top:.4cqw;letter-spacing:0}
.pp-strip{display:flex;width:100%}
.pp-strip.low{margin-top:15cqw}
.pp-t{position:relative;overflow:hidden;display:flex;flex-direction:column;min-width:0}
.pp-t img{display:block;width:100%;flex:1 1 0;min-height:0;object-fit:cover;cursor:zoom-in}
.pp-t p{position:absolute;left:7%;top:50%;transform:translateY(-50%);margin:0;color:#fff;font-size:2.3cqw;font-weight:800;letter-spacing:-.02em;line-height:1.22;white-space:pre-line;text-shadow:0 0 1.4cqw rgba(0,0,0,.55);pointer-events:none}
.pp-cap{display:flex;font-size:.56cqw;color:#888;padding:.5cqw 0 0}
.pp-cap span{padding-left:.4cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-row{position:relative;margin-top:1.4cqw}
.pp-sh{display:flex;align-items:center;gap:.7cqw;font-size:.7cqw;font-weight:600;height:1.3cqw;padding-left:.5cqw;border-left:1px solid #111}
.pp-sh i{flex:1;height:1px;background:#111;position:relative;margin-right:.5cqw}
.pp-sh i:after{content:"";position:absolute;right:-.5cqw;top:-.27cqw;border-left:.62cqw solid #111;border-top:.28cqw solid transparent;border-bottom:.28cqw solid transparent}
.pp-cs{display:flex;align-items:flex-start;gap:.3cqw;padding-top:3.9cqw;border-left:1px solid #111}
.pp-c{position:relative;flex:0 0 auto}
.pp-lb{font-size:.6cqw;line-height:1;height:.95cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:.15cqw;color:#222}
.pp-c.hasref .pp-lb{max-width:calc(100% - 5.8cqw)}
.pp-lb b{font-weight:800;margin-right:.4cqw}
.pp-f{position:relative;aspect-ratio:16/9;background:#0b0b0b;outline:1px solid #151515;outline-offset:-1px;overflow:hidden}
.pp-f img{width:100%;height:100%;object-fit:cover;display:block;cursor:zoom-in}
.pp-f.card{display:flex;align-items:center;justify-content:center;color:#fff;font-size:.9cqw;font-weight:700;text-align:center;white-space:pre-line;line-height:1.55;letter-spacing:.02em}
.pp-ty{position:absolute;left:6%;top:50%;transform:translateY(-50%);margin:0;color:#fff;font-weight:800;line-height:1.2;letter-spacing:-.02em;white-space:pre-line;text-shadow:0 0 1cqw rgba(0,0,0,.5);pointer-events:none}
.pp-ty.c{left:50%;transform:translate(-50%,-50%);text-align:center}
.pp-rf{position:absolute;right:0;top:.95cqw;transform:translateY(-100%);width:5.4cqw;aspect-ratio:16/9;background:#1b1b1b;border:.14cqw solid #111;z-index:3;cursor:pointer;transition:width .15s}
.pp-rf video,.pp-rf img{width:100%;height:100%;object-fit:cover;display:block}
.pp-rf span{position:absolute;right:0;bottom:calc(100% + .1cqw);font-size:.48cqw;line-height:1.3;white-space:nowrap;color:#666}
.pp-rf:hover{width:16cqw;z-index:9}
.pp-cp{font-size:.78cqw;line-height:1.4;text-align:center;margin-top:.55cqw;padding:0 .5cqw;white-space:pre-line;font-weight:500;min-height:1.1cqw}
.pp-se{font-size:.54cqw;line-height:1.4;text-align:center;color:#888;padding:0 .5cqw;margin-top:.2cqw}
.pp-al{display:flex;align-items:flex-end;gap:.3cqw;margin-top:.5cqw;padding-left:.15cqw}
.pp-al img{width:4.6cqw;aspect-ratio:16/9;object-fit:cover;cursor:zoom-in}
.pp-al span{font-size:.46cqw;color:#aaa;letter-spacing:.08em}
.ppw.noalt .pp-al,.ppw.noref .pp-rf{display:none}
.pp-all{display:flex;flex-wrap:wrap;padding:.6cqw 6cqw 0;row-gap:1.8cqw}
.pp-all .pp-c{width:8.8cqw}
.pp-all .pp-f.card{font-size:.5cqw}
.pp-k{display:grid;grid-template-columns:29cqw 25cqw 1fr;gap:3.2cqw;padding:.6cqw 7cqw 9cqw 17.5cqw}
.pp-k h2{font-size:3.3cqw;font-weight:800;line-height:1.12;margin:0 0 1.1cqw;letter-spacing:-.02em}
.pp-k h2 em{font-style:normal;display:block;font-size:.8cqw;font-weight:600;letter-spacing:.16em;margin-bottom:.7cqw;color:#888}
.pp-k .one{font-size:1.02cqw;line-height:1.65;font-weight:500;margin:0}
.pp-k h5{font-size:.6cqw;letter-spacing:.16em;color:#999;font-weight:700;margin:0 0 .7cqw}
.pp-k .na{font-size:.92cqw;line-height:1.95;font-weight:600;white-space:pre-line;margin:0}
.pp-k .sm{font-size:.7cqw;line-height:1.7;color:#333;margin:0 0 1.1cqw}
.pp-k .sm b{color:#111}
.pp-k audio{width:100%;height:2.2cqw;margin:.2cqw 0 .5cqw}
.pp-ov{display:grid;grid-template-columns:3.2cqw 19cqw 1fr;gap:1.4cqw;align-items:center;padding:0 6cqw 0 8cqw;margin-top:1.5cqw;cursor:pointer}
.pp-ov:hover{background:#f6f6f6}
.pp-ov>b{font-size:2.6cqw;font-weight:800}
.pp-ov h3{font-size:1.15cqw;font-weight:800;margin:0 0 .3cqw}
.pp-ov p{font-size:.68cqw;line-height:1.55;margin:0;color:#444}
.pp-ov .fr{display:flex}
.pp-fi{flex:1 1 0;min-width:0;aspect-ratio:16/9;overflow:hidden}
.pp-fi img{width:100%;height:100%;object-fit:cover;display:block}
.pp-kf{display:flex;position:absolute;left:0;right:0;bottom:3.2cqw}
.pp-mh{display:flex;align-items:baseline;gap:1cqw;margin:-3.1cqw 2cqw .9cqw;height:2.2cqw}
.pp-mh i{font-style:normal;font-size:.95cqw;font-weight:800;letter-spacing:.14em;color:#1f3f8f}
.pp-mh b{font-size:1.5cqw;font-weight:800;letter-spacing:-.02em;line-height:1}
.pp-mh span{font-size:.82cqw;color:#666;font-weight:500}
.pp-mg{display:grid;gap:0;width:100cqw}
.pp-mg div{min-width:0;min-height:0;overflow:hidden}
.pp-mg img{display:block;width:100%;height:100%;object-fit:cover;cursor:zoom-in}
.pp-mg .hero{grid-row:1/-1;grid-column:1}
.pp-mg.flip .hero{grid-column:2}
.pp-mg.n5 div{grid-column:span 2}
.pp-mg.n5 div:nth-child(-n+2){grid-column:span 3}
.pp-mg.n5.flip div{grid-column:span 3}
.pp-mg.n5.flip div:nth-child(-n+3){grid-column:span 2}
.pp-mc{padding:3cqw 6cqw 0}
.pp-mc h2{font-size:4.6cqw;font-weight:800;line-height:1.08;letter-spacing:-.03em;margin:0 0 1.4cqw}
.pp-mc .lead{font-size:1.15cqw;line-height:1.65;font-weight:500;max-width:46cqw;margin:0 0 2.4cqw}
.pp-mc .ru{display:grid;grid-template-columns:repeat(5,1fr);gap:.8cqw}
.pp-mc .ru div{border-top:.18cqw solid #111;padding-top:.8cqw}
.pp-mc .ru b{display:block;font-size:.95cqw;font-weight:800;margin-bottom:.35cqw}
.pp-mc .ru span{font-size:.82cqw;line-height:1.6;color:#444}
.pp-mc .pa{display:flex;gap:.8cqw;margin-top:2.4cqw}
.pp-mc .pa div{font-size:.72cqw;color:#666;text-align:center}
.pp-mc .pa i{display:block;width:8.8cqw;height:4.95cqw;border:.06cqw solid #ddd;margin-bottom:.4cqw}
`}
function ppmHead(P,sec,sub){return `<div class="pp-h"><b>${P.proj||"TOWNHALL OPENING"}</b><span>; ${sec}${sub?`<small>(${sub})</small>`:""}</span></div>`}
function ppmStrip(strip,h,low,cap){
  const tar=t=>t.imgs.length>1?1/t.imgs.reduce((a,s)=>a+1/s.ar,0):t.imgs[0].ar;
  const sum=strip.reduce((a,t)=>a+tar(t),0), H=Math.min(36,100/sum);
  return `<div class="pp-strip${low?" low":""}" style="height:${H.toFixed(2)}cqw">`+strip.map(t=>`<div class="pp-t" style="flex:${tar(t).toFixed(3)} 1 0">${t.imgs.map(s=>`<img loading="lazy" src="${h.E(h.src(s))}" ${h.z(s)}>`).join("")}${t.over?`<p>${h.E(t.over)}</p>`:""}</div>`).join("")+`</div>`
   +(cap?`<div class="pp-cap">`+strip.map(t=>`<span style="flex:${tar(t).toFixed(3)} 1 0">${h.E(t.cap||"")}</span>`).join("")+`</div>`:"");
}
/* 톤앤무드 페이지 레이아웃: 묶음 제목 + 첫 장 크게, 나머지는 옆에 (3~5장). D.tone.pages[i] 가 있을 때만 쓴다 */
function ppmMood(strip,M,h){
  /* 빈 곳 없이 화면 폭을 꽉 채우는 모자이크. 장수에 따라 조합이 달라지고 M.flip 이면 좌우(또는 위아래)를 뒤집는다 */
  const im=strip.flatMap(t=>t.imgs), n=im.length, f=!!M.flip;
  const G={1:["1fr","1fr",50],2:["1fr 1fr","1fr",28],3:[f?"33.3fr 66.3fr":"66.3fr 33.3fr","1fr 1fr",41],4:[f?"24.6fr 75fr":"75fr 24.6fr","1fr 1fr 1fr",42.2],5:["repeat(6,1fr)",f?"17fr 26fr":"26fr 17fr",43.4]}[n];
  if(!G) return ppmStrip(strip,h,false);
  const hero=n===3||n===4;
  return `<div class="pp-mg n${n}${f?" flip":""}" style="grid-template-columns:${G[0]};grid-template-rows:${G[1]};height:${G[2]}cqw">`+im.map((s,i)=>`<div${hero&&!i?' class="hero"':""}><img loading="lazy" src="${h.E(h.src(s))}" ${h.z(s)}></div>`).join("")+`</div>`;
}
function ppmMoodCover(C,h){
  return `<div class="pp-mc"><h2>${h.E(C.title||"톤앤무드")}</h2><p class="lead">${h.E(C.lead||"")}</p><div class="ru">${(C.rules||[]).map(r=>`<div><b>${h.E(r[0])}</b><span>${h.E(r[1]||"")}</span></div>`).join("")}</div><div class="pa">${(C.pal||[]).map(p=>`<div><i style="background:${h.E(p[0])}"></i>${h.E(p[1]||"")}</div>`).join("")}</div></div>`;
}
function ppmTy(c,h,fw){ if(!c.ty) return ""; const tw=Math.max(...String(c.ty).split("\n").map(l=>[...l].reduce((a,ch)=>a+(ch.charCodeAt(0)>0x2e80?1:.62),0))); return `<p class="pp-ty${c.tyc?" c":""}" style="font-size:.5cqw">${h.E(c.ty)}</p>`; }
function ppmCut(c,h,wcss,fw){
  const f=c.kind==="card"?`<div class="pp-f card">${h.E(c.card||"")}</div>`:`<div class="pp-f"><img loading="lazy" src="${h.E(h.src(c.main))}" ${h.z(c.main)}>${ppmTy(c,h,fw||16.5)}</div>`;
  return `<div class="pp-c${c.ref?" hasref":""}" style="${wcss}"><div class="pp-lb"><b>${h.E(c.n)}</b>${h.E(c.name)}</div>${f}${c.ref?h.ref(c):""}`;
}
function ppmDoc(P,D,h){
  const E=h.E, sub=D.id+" · "+D.title; let o="";
  const K=D.k||{};
  o+=`<div class="pp" id="pp-${D.id}-concept">${ppmHead(P,"CONCEPT",D.id+"안")}<div class="pp-k"><div><h2><em>${E(K.tag||"")}</em>${E(D.title)}</h2><p class="one">${E(K.one||"")}</p></div>
   <div><h5>NARRATION</h5><p class="na">${E(D.conti.sections.flatMap(s=>s.cuts).map(c=>c.copy||c.card||"").filter(Boolean).join("\n"))}</p></div>
   <div>${K.bgm?`<h5>BGM · ${E(K.bgm.len||"")}</h5>${h.audio(K.bgm)}<p class="sm">${E(K.bgm.note||"")}</p>`:""}${(K.blocks||[]).map(([t,b])=>`<h5>${E(t)}</h5><p class="sm">${b}</p>`).join("")}</div></div><div class="pp-kf">${D.conti.sections.flatMap(s=>s.cuts).filter(c=>c.main).map(c=>`<span class="pp-fi"><img loading="lazy" src="${E(h.src(c.main))}" ${h.z(c.main)}></span>`).join("")}</div></div>`;
  const TP=D.tone.pages||[], TC=D.tone.cover;
  if(TC) o+=`<div class="pp" id="pp-${D.id}-tone">${ppmHead(P,"TONE",sub)}${ppmMoodCover(TC,h)}</div>`;
  D.tone.strips.forEach((s,i)=>{ const id=`pp-${D.id}-tone${(i||TC)?i+1:""}`;
    if(TP[i]) o+=`<div class="pp" id="${id}">${ppmHead(P,"TONE",h.E([TP[i].no,TP[i].title].filter(Boolean).join(" · ")))}${ppmMood(s,TP[i],h)}</div>`;
    else o+=`<div class="pp" id="${id}">${(i||TC)?"":ppmHead(P,"TONE",sub)}${ppmStrip(s,h,i>0||!!TC)}</div>`; });
  if(D.assets&&D.assets.length){ o+=`<div class="pp" id="pp-${D.id}-asset">${ppmHead(P,"ASSET",sub)}`+D.assets.map(r=>ppmStrip(r.map(s=>({imgs:[s],cap:s.title})),h,false,true)).join(`<div style="height:1.2cqw"></div>`)+`</div>`; }
  const secs=D.conti.sections, U=16.5;
  for(let p=0;p<secs.length;p+=2){
    o+=`<div class="pp" id="pp-${D.id}-conti${p?p/2+1:""}">${ppmHead(P,"TREATMENT","MAIN")}`;
    secs.slice(p,p+2).forEach((S,ri)=>{
      const sw=S.cuts.reduce((a,c)=>a+(c.w||1),0), u=Math.min(U,88/sw), W=sw*u+.3*(S.cuts.length-1), left=(100-W)/2+(((p/2+ri)%2)?2.2:-2.2);
      o+=`<div class="pp-row" style="width:${W.toFixed(2)}cqw;margin-left:${left.toFixed(2)}cqw"><div class="pp-sh"># ${E(S.name)}<i></i></div><div class="pp-cs" style="height:auto">`+
        S.cuts.map(c=>{ const mh=Math.max(...S.cuts.map(x=>x.w||1)); const pad=((mh-(c.w||1))*u*9/16).toFixed(2);
          return ppmCut(c,h,`width:${((c.w||1)*u).toFixed(2)}cqw;margin-top:${pad}cqw`,(c.w||1)*u)+`<div class="pp-cp">${E(c.copy||"")}</div>${c.snd?`<div class="pp-se">${E(c.snd)}</div>`:""}${c.alt?`<div class="pp-al"><img loading="lazy" src="${E(h.src(c.alt))}" ${h.z(c.alt)}><span>ALT</span></div>`:""}</div>`; }).join("")+`</div></div>`;
    });
    o+=`</div>`;
  }
  o+=`<div class="pp" id="pp-${D.id}-all">${ppmHead(P,"TREATMENT","ALL")}<div class="pp-all">`+secs.flatMap(s=>s.cuts).map(c=>ppmCut(Object.assign({},c,{ref:null}),h,"",8.8)+`</div>`).join("")+`</div></div>`;
  return o;
}
function plVis(P){ const fo=typeof LS!=="undefined"&&LS.get("pl_fold")==="1", v=(P.docs||[]).filter(D=>!D.fold||fo); return v.length?v:(P.docs||[]); }
function ppmOverview(P,h){ const V=plVis(P);
  return `<div class="pp" id="pp-overview">${ppmHead(P,V[0].id+" – "+V[V.length-1].id,"한눈에")}`+V.map(D=>`<div class="pp-ov" data-pldoc="${D.id}"><b>${D.id}</b><div><h3>${h.E(D.title)}</h3><p>${h.E((D.k||{}).short||"")}</p></div><div class="fr">${D.conti.sections.flatMap(s=>s.cuts).filter(c=>c.main).map(c=>`<span class="pp-fi"><img loading="lazy" src="${h.E(h.src(c.main))}"></span>`).join("")}</div></div>`).join("")+`</div>`;
}
function plDocCur(P){ const v=LS.get("pl_doc_"+P.id); return v&&(v==="*"||plVis(P).some(D=>D.id===v))?v:"*"; }
function plH(P){ return {E, src:s=>plSrc(P,s), z:s=>`data-plzoom="${E(s.name)}"`,
  ref:c=>{ const a=AK[c.ref.k]; if(!a) return ""; list.push(a); const li=list.length-1;
    return `<div class="pp-rf" data-pli="${li}" data-t="${+c.ref.t}" data-cn="${E(c.ref.label||"")}" data-plv="${li}" title="${E(brandOf(a)+" · "+(c.ref.label||""))} — 올리면 재생, 누르면 이 순간으로 열려요"><span>${E(brandOf(a))} ${tcs(+c.ref.t)}</span></div>`; },
  audio:b=>`<audio controls preload="none" src="${E(b.img?fileUrl(pPath(b.img)):(b.url||""))}"></audio>`}; }
function plDocStills(D){ const a=[], t=D.id+"안 · ";
  (D.assets||[]).forEach(r=>r.forEach(s=>a.push([t+"시트 · "+(s.title||""),s])));
  ((D.tone||{}).strips||[]).forEach(st=>st.forEach(x=>x.imgs.forEach(s=>a.push([t+"톤앤무드",s]))));
  ((D.conti||{}).sections||[]).forEach(S=>S.cuts.forEach(c=>{ if(c.main) a.push([t+c.n+" "+c.name,c.main]); if(c.alt) a.push([t+c.n+" "+c.name+" · 얼터",c.alt]); }));
  return a; }
function planDocs(P){
  if(!(P.docs||[]).length) return "";
  const cur=plDocCur(P), h=plH(P), na=LS.get("pl_noalt")==="1", nr=LS.get("pl_noref")==="1";
  let o=`<div class="pl-bar"><button class="rl-btn ${cur==="*"?"on":""}" data-pldoc="*">전체 한눈에</button>${plVis(P).map(D=>`<button class="rl-btn ${cur===D.id?"on":""}" data-pldoc="${E(D.id)}"><b>${E(D.id)}</b>${E(D.title)}</button>`).join("")}${P.docs.some(D=>D.fold)?`<button class="rl-btn ${LS.get("pl_fold")==="1"?"on":""}" data-plfold="1" title="접어 둔 안을 펼치거나 다시 접어요">접어 둔 안 ${P.docs.filter(D=>D.fold).length}</button>`:""}<span class="sp"></span>${P.docs.some(D=>D.conti.sections.some(S=>S.cuts.some(c=>c.alt)))?`<button class="rl-btn ${na?"":"on"}" data-pltog="noalt" title="컷 아래 작은 얼터 스틸을 보이거나 숨겨요">얼터</button>`:""}<button class="rl-btn ${nr?"":"on"}" data-pltog="noref" title="콘티 위 오른쪽의 작은 REF 영상을 보이거나 숨겨요">REF 영상</button></div>`;
  o+=`<div class="ppw${na?" noalt":""}${nr?" noref":""}">`;
  if(cur==="*") o+=ppmOverview(P,h);
  else{ const D=P.docs.find(x=>x.id===cur); o+=ppmDoc(P,D,h);
    const B=(D.k||{}).bgm;
    o+=`<div class="rl-ppm pp-pr">${plPrompts(plDocStills(D).map(([t,s])=>[t,s,s.ko||""]))}${B&&B.prompt?`<details><summary>BGM 프롬프트와 해석</summary><div class="rl-pl-pr"><div class="hd">${E(B.name||"BGM")} · ElevenLabs Music v2.5 <button class="rl-btn sm" data-act="copy" data-txt="${E(B.prompt)}">복사</button></div><p class="ko">${E(B.ko||"")}</p><code>${E(B.prompt)}</code></div></details>`:""}</div>`; }
  return cqFix(o+`</div>`);
}
/* 생성 주소와 프롬프트 전문은 fill 파일(키 → {u,p})에서 한 번 받아 기획 파일에 채워 둔다 */
async function plFill(P){
  if(!P||!P.fill||P.filled) return false;
  try{ const r=await fetch(P.fill); if(!r.ok) return false; const F=await r.json();
    plAll(P).forEach(x=>{ const s=x[1], f=s&&s.key&&F[s.key]; if(f){ if(!s.url&&f.u) s.url=f.u; if(!s.prompt&&f.p) s.prompt=f.p; } });
    (P.docs||[]).forEach(D=>{ const b=(D.k||{}).bgm, f=b&&b.key&&F[b.key]; if(f){ if(!b.url&&f.u) b.url=f.u; if(!b.prompt&&f.p) b.prompt=f.p; } });
    P.filled=1; try{ await savePlan(P); }catch(e){} return true;
  }catch(e){ return false; }
}
function plVideos(){
  main.querySelectorAll(".ppw img").forEach(im=>{ if(im.dataset.eh) return; im.dataset.eh="1"; const bad=()=>{ im.style.visibility="hidden"; const b=im.closest(".pp-f")||im.parentElement; if(b) b.classList.add("pp-wait"); }; im.addEventListener("error",bad); if(im.complete&&im.naturalWidth===0&&im.getAttribute("src")) bad(); });
  if(CQ){ const pw=main.querySelector(".ppw"); if(pw){ const f=()=>pw.style.setProperty("--cq",(pw.clientWidth/100)+"px"); f(); if(window.ResizeObserver){ if(plRO) plRO.disconnect(); plRO=new ResizeObserver(f); plRO.observe(pw); } } }
  main.querySelectorAll(".pp-rf[data-plv]").forEach(box=>{ if(box.querySelector("video")) return; const a=list[+box.dataset.plv]; if(!a) return; const t=+box.dataset.t||0;
    const el=vidEl({src:a.src,alt:a.alt},t,false); el.preload="metadata"; el.muted=true; el.controls=false; el.loop=false;
    el.addEventListener("rl-miss",()=>{ el.remove(); box.classList.add("miss"); });
    box.addEventListener("mouseenter",()=>{ try{ el.currentTime=t; const p=el.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} });
    box.addEventListener("mouseleave",()=>{ try{ el.pause(); el.currentTime=t; }catch(e){} });
    el.addEventListener("timeupdate",()=>{ if(el.currentTime>t+6) el.currentTime=t; });
    box.insertBefore(el,box.firstChild); });
}
function planView(){
  list=[];
  if(!PLD) return `<div class="rl-empty rl-empty-big"><b>아직 기획이 없어요</b><p>기획을 만들면 브리프 · REF 근거 · 연출 장치 · 구조안 · 콘티가 프로젝트마다 한 장으로 정리되고, 근거 카드를 누르면 그 영상이 그 순간으로 열려요.</p></div>`;
  const P=PLD, path=pPath(P.id+".json");
  let h=`<section class="rl-pl"><div class="rl-pl-head"><h1>${E(P.name)}</h1>${P.one?`<p class="one">${E(P.one)}</p>`:""}
    <div class="rl-pl-meta">${(P.meta||[]).map(x=>`<span>${E(x)}</span>`).join("")}${P.pick?`<span class="pk">고른 안 · ${E(((P.opts||[]).find(o=>o.id===P.pick)||{}).title||P.pick)}</span>`:`<span class="np">아직 안을 고르지 않았어요</span>`}</div>
    <div class="rl-bd-path">저장 위치 <code>${E(path)}</code><button class="rl-btn sm" data-act="copy" data-txt="${E(P.name+" 기획 이어서 해 줘 — "+path)}">Claude에게 보낼 말 복사</button></div></div>`;
  h+=planDocs(P);
  const OLD=(P.docs||[]).length>0;
  if((P.warn||[]).length) h+=`<div class="rl-pl-box warn" id="pl-warn"><h2>먼저 짚을 것</h2><ul>${P.warn.map(w=>`<li><b>${E(w[0])}</b> ${E(w[1]||"")}</li>`).join("")}</ul></div>`;
  if(OLD) h+=`<details class="pl-old"><summary>이전 기획 기록 · 목표 · 브리프 · 앞서 낸 안 ${(P.opts||[]).length}개</summary><div class="pl-oldin">`;
  if((P.goals||[]).length) h+=`<div class="rl-pl-box" id="pl-goals"><h2>이 프로젝트의 목표</h2><ol class="rl-pl-goals">${P.goals.map(g=>`<li><b>${E(g[0])}</b>${E(g[1]||"")}</li>`).join("")}</ol></div>`;
  if((P.brief||[]).length) h+=`<div class="rl-pl-box" id="pl-brief"><h2>브리프<small>모르는 칸은 가정으로 적었어요</small></h2><table class="rl-pl-t kv">${P.brief.map(b=>`<tr><th>${E(b[0])}</th><td>${E(b[1])}</td></tr>`).join("")}</table></div>`;
  if((P.refs||[]).length){
    h+=`<div class="rl-pl-box" id="pl-refs"><h2>REF 근거<small>카드를 누르면 그 광고가 그 순간으로 열려요</small></h2><div class="rl-px-cards">`;
    for(const r of P.refs){ const a=AK[r.k]; if(!a){ h+=`<div class="rl-px-card"><div class="bd"><b>${E(r.name||r.k)}</b><p>라이브러리에서 찾지 못했어요</p></div></div>`; continue; }
      const c=(a.core||[]).find(x=>x.name===r.card)||null; list.push(a); const li=list.length-1;
      h+=`<button class="rl-px-card" data-pli="${li}" data-t="${c?c.s:0}" data-cn="${E(c?c.name:"")}"><div class="im">${((c&&c.th)||[]).map(([t,u])=>`<img loading="lazy" src="${u}">`).join("")}</div>
        <div class="bd"><div class="br">${E(brandOf(a))}<em>${c?tcs(c.s)+"–"+tcs(c.e):""}</em></div><b>${E(c?c.name:a.title)}</b>
        <div class="tg">${((c&&c.tags)||[]).map(t=>`<span>${E(t)}</span>`).join("")}</div>
        <p><i class="rl-pl-lab">왜 비슷한가</i> ${E(r.why||"")}</p>${r.take?`<p class="lrn"><i class="rl-pl-lab">가져올 것</i> ${E(r.take)}</p>`:""}</div></button>`; }
    h+=`</div></div>`; }
  if((P.devs||[]).length) h+=`<div class="rl-pl-box" id="pl-devs"><h2>연출 장치<small>이름을 누르면 '연출 장치별로'에서 레시피와 실제 카드가 열려요</small></h2><div class="rl-pl-devs">${P.devs.map(d=>`<div class="dv"><button class="rl-btn sm" data-plpat="${E(d.tag)}">${E(d.tag)} ›</button><p>${E(d.how||"")}</p>${d.trap?`<p class="trap">함정 — ${E(d.trap)}</p>`:""}</div>`).join("")}</div></div>`;
  for(const o of (P.opts||[])){
    const on=P.pick===o.id;
    h+=`<div class="rl-pl-box opt ${on?"on":""}" id="pl-opt-${E(o.id)}"><h2>${E(o.title)}${o.tag?`<span class="tagc ${o.tag==="탐색"?"ex":""}">${E(o.tag)}</span>`:""}
      <button class="rl-btn sm ${on?"on":""}" data-plpick="${E(o.id)}">${on?"✓ 이 안으로 정함":"이 안으로 정하기"}</button></h2>
      ${o.one?`<p class="one">${E(o.one)}</p>`:""}
      <table class="rl-pl-t kv">${o.insight?`<tr><th>인사이트</th><td>${E(o.insight)}</td></tr>`:""}${o.frame?`<tr><th>생각의 틀</th><td>${E(o.frame)}</td></tr>`:""}${(o.devs||[]).length?`<tr><th>장치</th><td>${o.devs.map(t=>`<button class="rl-btn sm" data-plpat="${E(t)}">${E(t)} ›</button>`).join(" ")}</td></tr>`:""}</table>
      ${(o.beats||[]).length?`<table class="rl-pl-t bt"><thead><tr><th>역할</th><th>장면</th><th>카피</th><th>소리</th><th>근거 REF</th></tr></thead><tbody>${o.beats.map(b=>`<tr><td class="r"><span style="border-color:${RC[b.r]||"#8c8b89"}">${E(b.r)}</span></td><td>${E(b.scene||"")}</td><td class="cp">${E(b.copy||"")}</td><td class="sn">${E(b.snd||"")}</td><td>${(b.refs||[]).map(x=>plRef(x.k,x.card,x.t)).join("")}</td></tr>`).join("")}</tbody></table>`:""}
      ${o.body?`<p class="bd">${E(o.body)}</p>`:""}
      ${(o.fit||[]).length?`<table class="rl-pl-t kv">${o.fit.map(f=>`<tr><th>${E(f[0])}</th><td>${E(f[1])}</td></tr>`).join("")}</table>`:""}
      ${plStills(P,o)}
      ${(o.refs||[]).length?`<p class="rf"><i class="rl-pl-lab">근거</i> ${o.refs.map(x=>plRef(x.k,x.card,x.t)).join("")}</p>`:""}
      ${o.good?`<p class="good"><i class="rl-pl-lab">장점</i> ${E(o.good)}</p>`:""}${o.trap?`<p class="trap"><i class="rl-pl-lab">함정</i> ${E(o.trap)}</p>`:""}${o.risk?`<p class="trap"><i class="rl-pl-lab">위험</i> ${E(o.risk)}</p>`:""}</div>`; }
  if(P.tone){ const T=P.tone;
    h+=`<div class="rl-pl-box" id="pl-tone"><h2>톤<small>이 기획용 톤 보드가 생기면 그 보드가 기준이에요</small></h2>${T.look?`<p class="bd">${E(T.look)}</p>`:""}
      ${(T.cands||[]).length?`<table class="rl-pl-t"><thead><tr><th>보드 후보</th><th>잰 값</th><th>왜</th></tr></thead><tbody>${T.cands.map(c=>`<tr><td>${plRef(c.k,null,c.t,c.name)}</td><td class="sn">${E(c.m||"")}</td><td>${E(c.why||"")}</td></tr>`).join("")}</tbody></table>`:""}
      ${(T.avoid||[]).length?`<p class="trap"><i class="rl-pl-lab">피할 것</i> ${T.avoid.map(E).join(" · ")}</p>`:""}</div>`; }
  if((P.next||[]).length) h+=`<div class="rl-pl-box" id="pl-next"><h2>다음에 정할 것</h2><ol>${P.next.map(x=>`<li>${E(x)}</li>`).join("")}</ol></div>`;
  if(OLD) h+=`</div></details>`;
  h+=`<div class="rl-pl-box" id="pl-memo"><h2>내 메모<small>적고 다른 곳을 누르면 저장돼요. Claude가 이 기획을 이어 갈 때 같이 읽어요</small></h2><textarea class="rl-bd-brief rl-pl-memo" data-plf="memo" rows="5" placeholder="보면서 든 생각, 바꾸고 싶은 것, 상무님 반응 등">${E(P.memo||"")}</textarea></div>`;
  return h+`<div class="rl-bd-foot"><button class="rl-btn sm" data-pldrop="1">이 기획을 목록에서 빼기</button><span class="rl-note">파일은 지우지 않고 목록에서만 빼요.</span></div></section>`;
}
const plSrc=(P,s)=>s.img?fileUrl(pPath(s.img)):(s.url||"");
/* 기획 안의 모든 생성 스틸(안별 스틸 + 톤앤무드 + 콘티)을 한 줄로 */
function plAll(P){ const a=[]; (P.cuts||[]).forEach(c=>(c.stills||[]).forEach(s=>a.push([c.title,s])));
  const G=P.pages; if(G){ ((G.tone||{}).items||[]).forEach(s=>a.push(["톤앤무드 · "+(s.title||""),s]));
    ((G.conti||{}).sections||[]).forEach(S=>(S.cuts||[]).forEach(c=>{ if(c.main) a.push([c.n+" "+c.name,c.main]); if(c.alt) a.push([c.n+" "+c.name+" · 얼터",c.alt]); })); }
  (P.docs||[]).forEach(D=>plDocStills(D).forEach(x=>a.push(x)));
  return a; }
function plPrompts(arr){ return `<details><summary>프롬프트 전문과 해석</summary><div class="rl-pl-pr">${arr.map(([t,s,ko])=>s&&s.prompt?`<div class="hd">${E(t)} · ${E(s.model||"")} · ${E(s.name)} <button class="rl-btn sm" data-act="copy" data-txt="${E(s.prompt)}">복사</button></div>${ko?`<p class="ko">${E(ko)}</p>`:""}${s.verdict?`<p class="ko" style="color:#555">판정 — ${E(s.verdict)}</p>`:""}<code>${E(s.prompt)}</code>`:"").join("")}</div></details>`; }
function planPages(P){
  const G=P.pages; if(!G) return ""; const pj=E(G.proj||P.name); let h="";
  const hd=(sec,sub)=>`<div class="rl-ppm-hd"><b>${pj}</b><span>; ${E(sec)}${sub?`<small>( ${E(sub)} )</small>`:""}</span></div>`;
  const T=G.tone;
  if(T&&(T.items||[]).length){
    h+=`<div class="rl-ppm" id="pl-tone-page">${hd("TONE")}`;
    for(const row of (T.rows||[T.items.map(x=>x.name)])){
      h+=`<div class="rl-ppm-strip">${row.map(nm=>{ const s=T.items.find(x=>x.name===nm); if(!s) return ""; return `<div class="ti" style="--ar:${+s.ar||1.78};aspect-ratio:${+s.ar||1.78}" data-plzoom="${E(s.name)}"><img loading="lazy" src="${E(plSrc(P,s))}">${s.over?`<em>${E(s.over)}</em>`:""}<i>${E(s.title||"")} · ${E(s.model||"")}</i></div>`; }).join("")}</div>`; }
    if((T.notes||[]).length) h+=`<div class="rl-ppm-note">${T.notes.map(n=>`<div><b>${E(n[0])}</b>${E(n[1])}</div>`).join("")}</div>`;
    h+=plPrompts(T.items.map(s=>[s.title||"",s,s.ko]))+`</div>`; }
  const C=G.conti;
  if(C&&(C.sections||[]).length){
    const cell=c=>{ const m=c.main; let r="";
      if(c.ref&&AK[c.ref.k]){ list.push(AK[c.ref.k]); r=`<div><img loading="lazy" src="${E(c.ref.img?fileUrl(pPath(c.ref.img)):"")}" data-pli="${list.length-1}" data-t="${+c.ref.t||0}" title="이 광고를 이 순간으로 열어요"><span>REF · ${E(c.ref.label||brandOf(AK[c.ref.k]))} ${tcs(+c.ref.t||0)}</span></div>`; }
      const a=c.alt?`<div><img loading="lazy" src="${E(plSrc(P,c.alt))}" data-plzoom="${E(c.alt.name)}" style="cursor:zoom-in"><span>얼터 · ${E(c.alt.model||"")}</span></div>`:"";
      return `<div class="rl-ppm-cut"><div class="lb"><b>${E(c.n)}</b>${E(c.name)}<i>${c.kind==="sketch"?"콘티":c.kind==="card"?"카드":""}</i></div>
        ${c.kind==="card"?`<div class="mn card">${E(c.card||"")}</div>`:`<div class="mn" data-plzoom="${E(m?m.name:"")}">${m?`<img loading="lazy" src="${E(plSrc(P,m))}">`:""}</div>`}
        <div class="cp">${E(c.copy||"")}${c.snd?`<small>Se) ${E(c.snd)}</small>`:""}</div>${(a||r)?`<div class="sub">${a}${r}</div>`:""}</div>`; };
    h+=`<div class="rl-ppm" id="pl-conti-page">${hd("TREATMENT",C.sub||"MAIN")}`;
    for(const S of C.sections) h+=`<div class="rl-ppm-sec"><h4># ${E(S.name)}<s></s><u>▶</u></h4><div class="rl-ppm-row">${S.cuts.map(cell).join("")}</div></div>`;
    const flat=[]; C.sections.forEach(S=>S.cuts.forEach(c=>flat.push([S.name,c,c.main,c.ko]))); 
    h+=plPrompts(flat.filter(x=>x[2]).map(([sn,c,m,ko])=>[c.n+" "+c.name,m,ko]).concat(flat.filter(x=>x[1].alt).map(([sn,c])=>[c.n+" "+c.name+" · 얼터",c.alt,""])))+`</div>`;
    h+=`<div class="rl-ppm" id="pl-conti-all">${hd("TREATMENT","ALL")}<div class="rl-ppm-all">${C.sections.map(S=>S.cuts.map((c,i)=>`<div class="${i===0?"st":""}"><b>${E(c.n)}</b>${c.kind==="card"?`<div class="card"></div>`:`<img loading="lazy" src="${E(c.main?plSrc(P,c.main):"")}" data-plzoom="${E(c.main?c.main.name:"")}">`}<span>${E(c.copy||"")}</span></div>`).join("")).join("")}</div></div>`; }
  return h;
}
function plStills(P,o){
  const cs=(P.cuts||[]).filter(c=>c.opt===o.id); if(!cs.length) return "";
  return `<div class="rl-pl-st">${cs.map(c=>`<div class="rl-pl-cut"><h4>${E(c.title)}<small>${E(c.cap||"")}</small></h4>
    <div class="rl-pl-pair">${(c.stills||[]).map(s=>`<div class="rl-pl-im ${s.best?"best":""}"><img loading="lazy" src="${E(plSrc(P,s))}" data-plzoom="${E(s.name)}">
      <div class="cap"><b>${E(s.model)}</b>${s.best?"<i>★ 이 컷은 이쪽</i>":""}<code>${E(s.name)}</code></div>${s.verdict?`<p>${E(s.verdict)}</p>`:""}</div>`).join("")}</div>
    <details><summary>프롬프트 전문과 해석</summary><div class="rl-pl-pr">${c.ko?`<p class="ko">${E(c.ko)}</p>`:""}
      ${(c.stills||[]).map(s=>s.prompt?`<div class="hd">${E(s.model)} · ${E(s.name)} <button class="rl-btn sm" data-act="copy" data-txt="${E(s.prompt)}">복사</button></div><code>${E(s.prompt)}</code>`:"").join("")}</div></details></div>`).join("")}</div>`;
}
/* 스틸은 처음엔 생성 서버 주소로 보이고, 볼 수 있을 때 기획 폴더에 내려받아 둔다(주소가 만료돼도 남게). 안 되면 조용히 넘어간다 */
let plCaching=false;
async function plCache(){
  if(plCaching||!PLD) return; const P=PLD; let todo;
  if((P.docs||[]).length){ const D=P.docs.find(x=>x.id===plDocCur(P)); todo=D?plDocStills(D).map(x=>x[1]):[]; if(D&&D.k&&D.k.bgm) todo.push(D.k.bgm); }
  else todo=plAll(P).map(x=>x[1]);
  todo=todo.filter(s=>!s.img&&s.url);
  if(!todo.length) return; plCaching=true; let n=0;
  try{ for(const s of todo){ const r=await fetch(s.url); if(!r.ok) break; const buf=new Uint8Array(await r.arrayBuffer()); if(buf.length<1000) break;
      const rel=P.id+"/"+s.name+(s.ext||".png"); if(PLD!==P) break; const w=await CG.writeFile(pPath(rel),buf); if(w&&w.ok===false) break; s.img=rel; n++; if(PLD!==P) break; }
  }catch(e){}
  if(n){ try{ await savePlan(P); }catch(e){} }
  plCaching=false;
}
function plZoom(name){ const P=PLD; if(!P||!name) return; const f=plAll(P).find(x=>x[1].name===name); if(!f) return; const hit=[{title:f[0]},f[1]];
  const d=document.createElement("div"); d.className="rl-pl-zoom"; d.innerHTML=`<img src="${E(plSrc(P,hit[1]))}"><div>${E(hit[0].title)} · ${E(hit[1].model)} · ${E(hit[1].name)}</div>`; d.addEventListener("click",()=>d.remove()); root.appendChild(d); }
/* 내 작업실의 기획 = 끌어 옮기는 보드 (planboard.js). 여기서는 그 보드가 쓰는 길만 내준다 */
function closeDetSafe(){ try{ if(typeof closeDet==="function"&&cur>=0) closeDet(); }catch(e){} }
/* 트리트가 쓰는 내 REF — 모아 둔 영상(REF 보관함)과 분석한 광고. k 로 가리킨다 */
let LIBC=null;
const libSig=()=>D?D.ref.length+":"+A.ads.length+":"+(D.ref[0]||{}).id+":"+(A.ads[0]||{}).k:"";
function libAll(){ if(LIBC&&LIBC.d===D&&LIBC.s===libSig()) return LIBC.l; const l=[], seen=new Set();
  for(const r of D.ref){ const a=AK[r.id]||A.ads.find(x=>x.src&&x.src===r.src); if(a) seen.add(a.k);
    l.push({k:r.id, name:r.name||r.file||"", sub:r.sum||"", th:psrc(r.poster,r.pv), tags:(Array.isArray(r.tags)?r.tags:[]).join(" "), ad:a||null, r, dur:+r.dur||0}); }
  for(const a of A.ads) if(!seen.has(a.k)) l.push({k:a.k, name:adName(a), sub:a.og||a.fl||"", th:(a.beats[0]||{}).th||"", tags:(a.tags||[]).join(" "), ad:a, r:null, dur:+a.len||0});
  LIBC={d:D,s:libSig(),l}; return l; }
const libFind=k=>libAll().find(x=>x.k===k);
function libQ(q){ const L=libAll(); q=String(q||"").trim().toLowerCase(); if(!q) return L; const ws=q.split(/\s+/);
  return L.filter(x=>{ const h=(x.name+" "+x.sub+" "+x.tags+" "+(x.ad?adName(x.ad)+" "+(x.ad.orig||"")+" "+(x.ad.og||"")+" "+x.ad.beats.map(b=>b.w).join(" "):"")).toLowerCase(); return ws.every(w=>h.includes(w)); }); }
function libMoments(k){ const x=libFind(k); if(!x) return []; if(x.mo) return x.mo; const m=[], D0=x.dur||0, cap=t=>D0>0?Math.min(D0,t):t;
  if(x.ad) x.ad.beats.forEach(b=>m.push({t:+((b.s+b.e)/2).toFixed(1), s:+(+b.s).toFixed(1), e:+(+b.e).toFixed(1), l:`${b.r} · ${b.w||""}`.slice(0,90), th:b.th||""}));
  if(x.r){ const P=(Array.isArray(x.r.pts)?x.r.pts:[]).map(p=>({t:+p.t||0,l:p.l||""})).sort((a,b)=>a.t-b.t);
    P.forEach((p,i)=>{ const nx=P[i+1]?P[i+1].t:Infinity, e=cap(Math.max(p.t+1.5,Math.min(nx,p.t+4))); m.push({t:p.t, s:p.t, e:+e.toFixed(1), l:p.l||"장면", th:""}); });
    if(m.length<4&&D0>0) [0.15,0.4,0.65,0.88].forEach(f=>{ const t=+(D0*f).toFixed(1); if(!m.some(y=>Math.abs(y.t-t)<1.5)) m.push({t, s:+Math.max(0,t-1.5).toFixed(1), e:+cap(t+1.5).toFixed(1), l:"장면", th:""}); }); }
  m.sort((a,b)=>a.t-b.t); x.mo=m; return m; }
const libSrc=k=>{ const x=libFind(k)||(AK[k]?{ad:AK[k]}:null); const r=x&&(x.r?x.r.src:x.ad&&(x.ad.src||x.ad.alt)); return r?fileUrl(absPath(r)):""; };
function libFor(text){ const ws=[...new Set(String(text||"").toLowerCase().split(/[^0-9a-z가-힣]+/).filter(w=>w.length>=2))].slice(0,80);
  const sc=libAll().map(x=>{ const h=(x.name+" "+x.sub+" "+x.tags+" "+(x.ad?adName(x.ad)+" "+(x.ad.orig||"")+" "+(x.ad.og||"")+" "+(x.ad.why||"")+" "+x.ad.beats.map(b=>b.w).join(" "):"")+" "+(x.r&&Array.isArray(x.r.pts)?x.r.pts.map(p=>p.l).join(" "):"")).toLowerCase();
    return [ws.reduce((n,w)=>n+(h.includes(w)?1:0),0)+(x.ad?0.5:0), x]; }).sort((a,b)=>b[0]-a[0]).slice(0,45);
  return sc.map(([,x])=>({k:x.k, name:x.name.slice(0,70), about:x.sub.slice(0,120), tags:x.tags.slice(0,80), flow:x.ad?(x.ad.og||x.ad.fl||"").slice(0,120):"", moments:libMoments(x.k).slice(0,10).map(m=>[m.t,m.l.slice(0,70)])})); }
const FRC={};
function libFrame(k,t){ const key=k+"|"+t; if(FRC[key]) return FRC[key]; const x=libFind(k); const src=x&&(x.r?x.r.src:x.ad.src); if(!src) return Promise.resolve(x?x.th:"");
  return FRC[key]=grabPoster(absPath(src), x.dur, t, 640).then(u=>u||x.th||""); }
function openRefAt(k,t){ const x=libFind(k)||(AK[k]?{ad:AK[k]}:null); if(!x) return say("그 영상을 작업실에서 찾지 못했습니다"); list=[x.ad||x.r]; openAt(0,t); }
function pbApi(){ return {
  plan:()=>TLD, ads:()=>A.ads, say,
  lib:q=>libQ(q), moments:k=>libMoments(k), frame:(k,t)=>libFrame(k,t), src:k=>libSrc(k),
  mcp:()=>MCPSRV?{ok:true, claude:`claude mcp add reftown --scope user -- node "${MCPSRV}"`, codex:`codex mcp add reftown -- node "${MCPSRV}"`}:{ok:false},
  save:()=>saveTreat(), renamed:()=>{ drawSide(); },
  create:async p=>{ TLD=p; TMODE=true; await saveTreat(); LS.set("reflib_treat",p.id); drawTabs(); drawSide(); apply(); live(); },
  drop:()=>TLD&&dropTreat(TLD.id),
  openAd:(k,t)=>openRefAt(k,t),
  sampleRefs:(refs,base,F,rev)=>sampleRefs(refs,base,F,rev),
}; }
/* 예시 트리트의 REF (12/24) — 예시 컷 위에 올라가는 광고 영상(작게 줄인 것)과 그 구조 분석을 내 작업실에 담는다.
   그래야 컷 위에서 구간이 재생되고, 누르면 오른쪽에 원본과 분석이 열린다. 한 번 담은 것은 다시 담지 않는다.
   예전 라이브러리를 쓰는 중이면 그 안에 같은 광고가 이미 있으니 그것을 가리킨다. 돌려주는 것: {원래 k: 작업실의 k} */
async function sampleRefs(refs,base,F,rev){ const map={}; rev=+rev||1; if(!refs||!refs.length||!(await load())) return map;      // rev — 예시 자료의 판. 전에 담은 것이 옛 판(낮은 화질 등)이면 새로 바꿔 담는다
  if(!OWN){ refs.forEach(r=>{ if(AK[r.k]) map[r.k]=r.k; }); return map; }
  let n=0;
  for(const f of F||[]) if(f&&f.id&&!FN[f.id]){ A.F.push(f); FN[f.id]=f; FIDS=A.F.map(x=>x.id); n++; }        // 분석이 가리키는 「생각의 틀」 풀이도 같이
  for(const r of refs){ const id="ex"+r.k; map[r.k]=id; const old=D.ref.find(x=>x.id===id); if(old&&(+old.exv||1)>=rev) continue;
    try{ say(`예시 REF 를 작업실에 담는 중 — ${r.name}`);
      const file=r.name.replace(/[\\/:*?"<>|]/g," ").replace(/\s+/g," ").trim()+".mp4", path=ROOT+SEP()+"_예시 REF"+SEP()+file;
      const w=await CG.writeFile(path,new Uint8Array(await CG.readFile(base+"ref/"+r.k+".mp4"))); if(w&&w.ok===false) throw new Error(w.error||"저장 실패");
      let info=null; try{ info=await CG.probe(path) }catch(e){}
      const c=r.card||{}, ad=Object.assign({},r.ad,{k:id,g:"mine",src:path,alt:"",file,f:(r.ad.f||[]).filter(x=>FN[x[0]])}), ref=Object.assign({id, src:path, alt:"", name:r.name, file, folder:"", pts:[], sum:"", kind:"광고", tone:0, key:"", light:[], pal:[]}, c, {tags:["예시",...(c.tags||[])],
        dur:+(+(info&&info.duration||ad.len||0)).toFixed(2), w:info&&info.width||0, h:info&&info.height||0, fps:info&&info.fps||0, poster:"", pq:2, added:new Date().toISOString()});
      let p0=""; try{ p0=await grabPoster(path,ref.dur) }catch(e){} ref.poster=p0||(ad.beats[0]||{}).th||"";
      if(old){ D.ref.splice(D.ref.indexOf(old),1); const i=A.ads.findIndex(a=>a.k===id); if(i>=0) A.ads.splice(i,1); }
      ref.exv=rev; D.ref.push(ref); await keepPoster(ref,ref.poster); A.ads.push(ad); AK[id]=ad; n++;
    }catch(e){ delete map[r.k]; say("예시 REF 를 담지 못했습니다 — "+(e.message||e)); } }
  if(n){ LIBC=null; await saveData(); drawTabs(); live(); }
  return map; }
/* 트리트 지우기 — 목록에서 빼고 파일은 _지운 트리트 로 옮겨 둔다(실수로 지워도 되찾을 수 있게) */
async function dropTreat(id){ const e=TLL.find(p=>p.id===id); if(!e) return;
  const r=await appChoice("이 트리트를 지울까요?",`「${E(e.name)}」 트리트가 목록에서 빠집니다. 파일은 트리트 폴더의 「_지운 트리트」에 남겨 둡니다.`,[{k:"y",icon:"🗑",t:"지우기",d:"목록에서 뺍니다"},{k:"n",icon:"↩",t:"그대로 두기",d:""}]); if(r!=="y") return;
  try{ const buf=await CG.readFile(tPath(id+".json")); await CG.writeFile(tPath("_지운 트리트/"+id+".json"),buf); }catch(x){}
  TLL=TLL.filter(p=>p.id!==id); await wJSON(tPath(TLIST()),TLL); if(TLD&&TLD.id===id) TLD=null; await loadTreats(); drawSide(); drawTabs(); apply(); say("트리트를 지웠어요"); }
function planSide(){
  const tr=`<button class="rl-btn rl-addv" data-pbnew style="width:100%;margin:0 0 14px">＋ 새 트리트</button><h5>내 트리트</h5><div class="rl-px-side">${TLL.map(p=>`<button class="rl-lx-nav ${TMODE&&TLD&&TLD.id===p.id?"on":""}" data-tropen="${E(p.id)}"><span>${E(p.name)}</span><i class="rl-trdel" data-trdel="${E(p.id)}" title="이 트리트 지우기">✕</i></button>`).join("")||`<p class="rl-note">아직 트리트가 없어요.</p>`}</div>`;
  if(OWN||!PLL.length) return tr;
  if(TMODE) return tr+`<h5 style="margin-top:18px">예전 기획</h5><div class="rl-px-side">${PLL.map(p=>`<button class="rl-lx-nav" data-plopen="${E(p.id)}">${E(p.name)}</button>`).join("")}</div>`;
  return tr+`<div style="height:14px"></div>`+planSideOld(); }
function planSideOld(){
  const P=PLD, nav=[]; if(P){
    if((P.docs||[]).length){ const c=plDocCur(P); if(c==="*") nav.push(["pp-overview","전체 한눈에",""]); else nav.push(["pp-"+c+"-concept",c+"안 · 컨셉",""],["pp-"+c+"-tone","톤앤무드",""],["pp-"+c+"-asset","시트",""],["pp-"+c+"-conti","콘티",""],["pp-"+c+"-all","전체 콘티",""]); }
    if(P.pages){ if(P.pages.tone) nav.push(["tone-page","톤앤무드",""]); if(P.pages.conti){ nav.push(["conti-page","콘티",""]); nav.push(["conti-all","전체 콘티",""]); } }
    if((P.warn||[]).length) nav.push(["warn","먼저 짚을 것",""]); if((P.goals||[]).length) nav.push(["goals","목표",""]); if((P.brief||[]).length) nav.push(["brief","브리프",""]);
    if((P.refs||[]).length) nav.push(["refs","REF 근거",P.refs.length]); if((P.devs||[]).length) nav.push(["devs","연출 장치",P.devs.length]);
    for(const o of (P.opts||[])) nav.push(["opt-"+o.id,(P.pick===o.id?"✓ ":"")+o.title,o.tag||""]);
    if(P.tone) nav.push(["tone","톤",""]); if((P.next||[]).length) nav.push(["next","다음에 정할 것",""]); nav.push(["memo","내 메모",""]); }
  return `<h5>기획</h5><div class="rl-px-side">${PLL.map(p=>`<button class="rl-lx-nav ${P&&P.id===p.id?"on":""}" data-plopen="${E(p.id)}">${E(p.name)}<i>${p.pick?"✓":""}</i></button>`).join("")||`<p class="rl-note">아직 기획이 없어요.</p>`}</div>
    ${nav.length?`<h5>이 기획 안에서</h5><div class="rl-px-side">${nav.map(([id,nm,n])=>`<button class="rl-lx-nav" data-plgo="${E(id)}">${E(nm)}<i>${E(n)}</i></button>`).join("")}</div>`:""}`;
}
main.addEventListener("change",async e=>{
  if(sec!=="plan"||!PLD) return; const t=e.target;
  if(t.dataset.plf){ PLD[t.dataset.plf]=t.value; try{ await savePlan(); say("메모를 저장했어요"); }catch(err){ say("저장하지 못했어요"); } }
});

/* ---------- 누르기 ---------- */
root.addEventListener("click",async e=>{
  const t=e.target;
  if(await ovClick(t)) return;
  const tab=t.closest("[data-sec]"); if(tab){ sec=tab.dataset.sec; seg=sec==="ad"?1:0; sel={}; drawTabs(); drawSide(); apply(); return; }
  const bz=t.closest(".rl-bz"); if(bz){ bz.remove(); return; }
  const plTg=t.closest("[data-pltog]"); if(plTg){ const k=plTg.dataset.pltog, off=LS.get("pl_"+k)==="1"; LS.set("pl_"+k,off?"":"1"); plTg.classList.toggle("on",off); const pw=main.querySelector(".ppw"); if(pw) pw.classList.toggle(k,!off); return; }
  const plFd=t.closest("[data-plfold]"); if(plFd&&PLD){ LS.set("pl_fold",LS.get("pl_fold")==="1"?"":"1"); drawSide(); apply(); return; }
  const plDc=t.closest("[data-pldoc]"); if(plDc&&PLD&&!t.closest("[data-plzoom]")){ LS.set("pl_doc_"+PLD.id,plDc.dataset.pldoc); drawSide(); apply(); return; }
  if(t.closest("[data-pbnew]")){ TMODE=true; TLD=null; drawSide(); apply(); return; }
  const trd=t.closest("[data-trdel]"); if(trd){ e.stopPropagation(); await dropTreat(trd.dataset.trdel); return; }
  const tro=t.closest("[data-tropen]"); if(tro){ TMODE=true; await openTreat(tro.dataset.tropen); drawSide(); apply(); return; }
  const plo=t.closest("[data-plopen]"); if(plo){ TMODE=false; await openPlan(plo.dataset.plopen); drawSide(); apply(); return; }
  const plz=t.closest("[data-plzoom]"); if(plz){ plZoom(plz.dataset.plzoom); return; }
  const plg=t.closest("[data-plgo]"); if(plg){ const el=main.querySelector((plg.dataset.plgo.indexOf("pp-")===0?"#":"#pl-")+CSS.escape(plg.dataset.plgo)); const dz=el&&el.closest("details"); if(dz) dz.open=true; if(el) el.scrollIntoView({block:"start",behavior:"smooth"}); return; }
  const pli=t.closest("[data-pli]"); if(pli){ openAt(+pli.dataset.pli,+pli.dataset.t,pli.dataset.cn||undefined); return; }
  const plt=t.closest("[data-plpat]"); if(plt){ sec="ad"; seg=2; sel={pt:plt.dataset.plpat}; drawTabs(); drawSide(); apply(); return; }
  const plk=t.closest("[data-plpick]"); if(plk&&PLD){ const y=main.scrollTop; PLD.pick=PLD.pick===plk.dataset.plpick?"":plk.dataset.plpick; try{ await savePlan(); }catch(err){ say("저장하지 못했어요"); } drawSide(); apply(true); main.scrollTop=y; return; }
  const pld=t.closest("[data-pldrop]"); if(pld&&PLD){ if(!pld.classList.contains("sure")){ pld.classList.add("sure"); pld.textContent="한 번 더 누르면 목록에서 빠져요"; return; }
    PLL=PLL.filter(p=>p.id!==PLD.id); await wJSON(pPath("기획 목록.json"),PLL); PLD=null; await loadPlans(); drawSide(); drawTabs(); apply(); return; }
  const bput=t.closest("[data-bput]"); if(bput){ bPut(bput.dataset.bput); return; }
  if(!t.closest(".rl-bpop")) det.querySelectorAll(".rl-bpop").forEach(x=>x.remove());
  const bop=t.closest("[data-bopen]"); if(bop){ await openBoard(bop.dataset.bopen); drawSide(); apply(); return; }
  const bnw=t.closest("[data-bnew]"); if(bnw){ const i=root.querySelector("#rlNewB"); await newBoard(i&&i.value.trim()); drawSide(); drawTabs(); apply(); return; }
  const bzm=t.closest("[data-bzoom]"); if(bzm){ bZoom(+bzm.dataset.bzoom); return; }
  const bsr=t.closest("[data-bsrc]"); if(bsr){ openAt(+bsr.dataset.bsrc,+bsr.dataset.t); return; }
  const bdl=t.closest("[data-bdel]"); if(bdl){ if(!bdl.classList.contains("sure")){ bdl.classList.add("sure"); bdl.textContent="빼기?"; setTimeout(()=>{ if(bdl.isConnected){ bdl.classList.remove("sure"); bdl.textContent="✕"; } },2500); return; }
    BD.items=BD.items.filter(x=>x.id!==+bdl.dataset.bdel); await saveBoard(); bRedraw(); return; }
  const bdr=t.closest("[data-bdrop]"); if(bdr){ if(!bdr.classList.contains("sure")){ bdr.classList.add("sure"); bdr.textContent="한 번 더 누르면 목록에서 빠져요"; return; }
    BL=BL.filter(b=>b.id!==BD.id); await wJSON(bPath("보드 목록.json"),BL); BD=null; if(BL.length) await openBoard(BL[0].id); drawSide(); drawTabs(); apply(); return; }
  if(sec==="board"&&BD&&!t.closest("input,textarea,select,button")){ const bs=t.closest(".rl-bd-sec"); if(bs){ bSec=bs.dataset.bsec; main.querySelectorAll(".rl-bd-sec").forEach(x=>x.classList.toggle("on",x===bs)); } }
  const lxi=t.closest("[data-lxi]"); if(lxi){ const s=LX[+lxi.dataset.lxi]; if(s) openAt(+lxi.dataset.lxi,s.t); return; }
  const pxi=t.closest("[data-pxi]"); if(pxi){ const x=PX[+pxi.dataset.pxi]; if(x) openAt(+pxi.dataset.pxi,x[1].s,x[1].name); return; }
  const ptg=t.closest("[data-ptag]"); if(ptg){ sel.pt=ptg.dataset.ptag||null; drawSide(); apply(); return; }
  const lxf=t.closest("[data-lxf]"); if(lxf){ const k=lxf.dataset.lxf, v=lxf.dataset.v; sel[k]=sel[k]===v?null:v; drawSide(); apply(); return; }
  const lxg=t.closest("[data-lxgo]"); if(lxg){ const el=main.querySelector("#lx-"+lxg.dataset.lxgo); if(el) el.scrollIntoView({block:"start",behavior:"smooth"}); return; }
  const sg=t.closest(".rl-seg"); if(sg){ seg=+sg.dataset.seg; sel={}; drawSide(); apply(); return; }
  const f=t.closest(".rl-f[data-k]"); if(f){ const F=SEC[sec].filters().find(x=>x.k===f.dataset.k), v=f.dataset.v;
    if(F.multi){ const a=sel[F.k]||[]; sel[F.k]=a.includes(v)?a.filter(x=>x!==v):[...a,v]; } else sel[F.k]=sel[F.k]===v?null:v;
    drawSide(); apply(); return; }
  const ff=t.closest("[data-ff]"); if(ff){ sec="ad"; seg=1; sel={f:ff.dataset.ff}; drawTabs(); drawSide(); apply(); return; }
  const ms=t.closest("[data-ms]"); if(ms){ msort=ms.dataset.ms; const w=main.querySelector(".rl-mapw"); if(w) w.innerHTML=mapTable();
    main.querySelectorAll("[data-ms]").forEach(b=>b.classList.toggle("on",b.dataset.ms===msort)); return; }
  const go=t.closest("[data-goto]"); if(go){ const i=list.findIndex(a=>a.k===go.dataset.goto); if(i>=0) openDet(i); return; }
  const blk=t.closest(".rl-blk"); if(blk){ const el=main.querySelector(`.rl-ktvid[data-kv="${blk.dataset.kv}"] video`);
    if(el){ try{el.currentTime=+blk.dataset.t}catch(x){} el.muted=!sound; el.play().catch(()=>{}); el.scrollIntoView({block:"nearest"}); } return; }
  const dt=t.closest("[data-dtab]"); if(dt){ dtab=dt.dataset.dtab; det.querySelectorAll(".rl-dtab").forEach(b=>b.classList.toggle("on",b===dt));
    const pn=det.querySelector(".rl-db"); if(pn&&cR()){ pn.innerHTML=adPane(cR(),dtab); const lw=det.querySelector(".rl-lower"); if(lw) lw.scrollTop=0; } return; }
  const ch=t.closest(".rl-chart"); if(ch){ const b=ch.getBoundingClientRect(); seekDet((e.clientX-b.left)/b.width*(+ch.dataset.len)); return; }
  const url=t.closest("[data-url]"); if(url){ try{ CG.openExternal(url.dataset.url) }catch(x){} return; }
  const dl=t.closest("[data-del]"); if(dl){ e.stopPropagation(); await dropItem(list[+dl.dataset.del]); return; }
  const card=t.closest(".rl-card"); if(card){ openDet(+card.dataset.i); return; }
  const pt=t.closest(".rl-pt,.rl-bt,.rl-bc,.rl-tstrip button,.rl-det .rl-sg"); if(pt){ seekDet(pt.dataset.t); return; }
  const sgm=t.closest(".rl-ktc .rl-sg"); if(sgm){ const el=sgm.closest(".rl-ktc").querySelector("video"); if(el){ try{el.currentTime=+sgm.dataset.t}catch(x){} el.muted=!sound; el.play().catch(()=>{}); } return; }
  const act=t.closest("[data-act]"); if(!act) return;
  const a=act.dataset.act, r=cur>=0?cR():null, v=r?view(r):null;
  if(a==="wide"){ toggleWide(); return; }
  if(a==="toboard"){ bPop(act); return; }
  if(a==="close") close();
  else if(a==="x") closeDet();
  else if(a==="allplay"){ LS.set("reflib_allplay_"+sec,allOn()?"0":"1"); allScan(); drawTop(); }
  else if(a==="side"){ root.classList.remove("autoside"); root.classList.toggle("noside"); LS.set("reflib_noside",root.classList.contains("noside")?"1":"0"); }
  else if(a==="snd"){ sound=!sound; LS.set("reflib_snd",sound?"1":"0"); drawTop(); root.querySelectorAll("video").forEach(x=>x.muted=!sound); }
  else if(a==="basket") toCompare(basket.slice());
  else if(a==="folder") switchRoom();
  else if(a==="add") pickAndAdd();
  else if(a==="ai") openAI();
  else if(a==="pickan") pickAnalyze();
  else if(a==="ktcmp"){ const K=A.kt; toCompare([AK[K.long_key],AK[K.short_key]].map(x=>({src:x.src,alt:x.alt,name:x.brand+" "+tc(x.len)}))); }
  else if(a==="copy"){ try{ await navigator.clipboard.writeText(act.dataset.txt); act.textContent="복사됨"; setTimeout(()=>act.textContent="복사",1200);}catch(x){} }
  else if(!v) return;
  else if(a==="analyze") analyze(r);
  else if(a==="toad"){ const ad=AK[r.id]; sec="ad"; seg=1; sel={}; q=""; qi.value=""; drawTabs(); drawSide(); apply(); const i=list.indexOf(ad); if(i>=0) openDet(i); }
  else if(a==="reanalyze"){ const rf=D.ref.find(x=>x.id===r.k); rf?analyze(rf):say("이 분석의 원본 영상이 작업실에 없어요"); }
  else if(a==="grab") toGrab(v);
  else if(a==="add") toggleBasket(v);
  else if(a==="drop") dropItem(r);
  else if(a==="reveal"){ const p=await realPath(v); p?CG.revealFile(p):say("원본 영상 파일을 찾지 못했어요"); }
  else if(a==="prev"&&cur>0) openDet(cur-1);
  else if(a==="next"&&cur<list.length-1){ if(cur+1>=shown) more(); openDet(cur+1); }
});
side.addEventListener("change",e=>{ const s=e.target.closest(".rl-sel"); if(s){ sel[s.dataset.k]=s.value||null; apply(); } });
let qT=0; qi.addEventListener("input",()=>{ clearTimeout(qT); qT=setTimeout(()=>{ q=qi.value;
  if(sec==="ad"&&seg===0){ seg=1; drawSide(); } apply(); },160); });

/* 열려 있는 동안 단축키는 여기서만 받는다 — 뒤쪽 화면(추출 · 보관함)으로 새지 않게 */
window.addEventListener("keydown",e=>{
  if(!root.classList.contains("on")) return;
  const typing=e.target&&(e.target.tagName==="INPUT"||e.target.tagName==="SELECT"||e.target.tagName==="TEXTAREA");
  e.stopImmediatePropagation();
  if(sec==="plan"&&window.PLANBOARD&&PLANBOARD.on&&!root.querySelector(".rl-pop")&&!(root.classList.contains("det")&&e.key==="Escape")&&!(typing&&!e.target.closest(".pb"))){ PLANBOARD.key(e); return; }   // 기획 보드가 떠 있으면 키는 보드가 받는다
  if(e.key==="Escape"){ e.preventDefault(); if(typing){ e.target.blur(); return; } const pz=root.querySelector(".rl-pl-zoom"); if(pz){ pz.remove(); return; }
    const z=root.querySelector(".rl-bz,.rl-bpop,.rl-pop:not(.lock)"); if(z){ z.remove(); return; } if(root.classList.contains("det")) closeDet(); else close(); return; }
  if(typing||root.querySelector(".rl-pop")) return;
  if(e.key==="/"){ e.preventDefault(); qi.focus(); qi.select(); return; }
  if(cur>=0&&(e.key==="ArrowRight"||e.key==="ArrowDown")){ e.preventDefault(); if(cur<list.length-1){ if(cur+1>=shown) more(); openDet(cur+1); } return; }
  if(cur>=0&&(e.key==="ArrowLeft"||e.key==="ArrowUp")){ e.preventDefault(); if(cur>0) openDet(cur-1); return; }
  if(e.key===" "&&dvid){ e.preventDefault(); dvid.paused?dvid.play().catch(()=>{}):dvid.pause(); return; }
},true);
["keyup","keypress"].forEach(k=>window.addEventListener(k,e=>{ if(root.classList.contains("on")){ e.stopImmediatePropagation(); if(k==="keyup"&&sec==="plan"&&window.PLANBOARD&&PLANBOARD.on) PLANBOARD.keyup(e); } },true));
/* 끌어다 놓기 · 붙여넣기도 열려 있는 동안은 뒤쪽으로 보내지 않는다 */
["paste"].forEach(k=>window.addEventListener(k,e=>{ if(!root.classList.contains("on")) return; if(sec==="plan"&&window.PLANBOARD&&PLANBOARD.on){ PLANBOARD.paste(e); e.stopImmediatePropagation(); return; } if(bPaste(e)){ e.stopImmediatePropagation(); return; } if(!(e.target&&(e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA"))) e.stopImmediatePropagation(); },true));

/* ---------- 작업실에서 빼기 (12/22) ----------
   "삭제하고픈 건 어떻게 지우는지 모르겠다" — 카드 오른쪽 위 ✕ 와 보기 창의 [빼기]. 원본 영상 파일은 건드리지 않는다. */
async function dropItem(r){
  if(!OWN||!D||!r) return false;
  const isAd=A.ads.includes(r), arr=isAd?null:[D.ref,D.tc,D.ot,D.nc,D.ota||[]].find(a=>a.includes(r)); if(!isAd&&!arr) return false;
  const v=view(r), name=isAd?adName(r):v.title, an=!isAd&&arr===D.ref&&AK[r.id];
  let k="n"; try{ k=await appChoice(isAd?"이 구조 분석을 지울까요?":"작업실에서 뺄까요?",
    isAd?`「${E(name)}」의 구조 분석을 지웁니다. 영상은 「REF 보관함」에 그대로 남아서, 다시 분석할 수 있어요.`
        :`「${E(name)}」을(를) 작업실 목록에서 뺍니다.${an?" 이 영상의 구조 분석도 함께 지워집니다.":""}<br>컴퓨터에 있는 원본 영상 파일은 지우지 않아요.`,
    [{k:"y",icon:"🗑",t:isAd?"분석 지우기":"작업실에서 빼기",d:"",warn:true},{k:"n",icon:"↩",t:"그대로 두기",d:""}]) }catch(e){}
  if(k!=="y") return false;
  const kill=a=>{ const i=A.ads.indexOf(a); if(i>=0) A.ads.splice(i,1); if(a&&a.k) delete AK[a.k]; };
  if(isAd) kill(r); else { if(an) kill(AK[r.id]); arr.splice(arr.indexOf(r),1); }
  for(let i=basket.length-1;i>=0;i--) if(basket[i].src===v.src) basket.splice(i,1);
  await saveData(); closeDet(); drawTabs(); drawSide(); apply(); say(isAd?"구조 분석을 지웠어요":"작업실에서 뺐어요");
  return true;
}
/* ---------- 영상 넣기 (12/21) ----------
   내 작업실에만 넣는다. 영상은 옮기거나 복사하지 않고 지금 있는 자리를 가리키기만 한다.
   넣을 때 길이를 재고, 카드에 쓸 작은 그림 한 장을 떠서 데이터 파일에 함께 적는다. */
const VID_RE=/\.(mp4|mov|m4v|webm|mkv|avi|wmv|mxf|mpg|mpeg|ts|flv)$/i;
const baseName=p=>String(p).replace(/^.*[\\/]/,"");
async function saveData(){ if(!OWN||!D) return false;
  D.ver=new Date().toLocaleString("sv").slice(0,16);
  try{ await wJSON(JSONPATH,D); return true; }catch(e){ say("작업실 데이터를 저장하지 못했습니다 — "+(e.message||e)); return false; } }
/* ★ 12/22 "미리보기가 화질이 안 좋다" — 480px · 0.72 로 떠서 큰 카드에서 뭉개졌다. 960px · 0.86 으로 뜬다 */
function grabPoster(path, dur, at, W=960){
  return new Promise(done=>{
    const v=document.createElement("video"); v.muted=true; v.preload="auto"; v.playsInline=true;
    let fin=false; const end=x=>{ if(fin) return; fin=true; try{ v.removeAttribute("src"); v.load() }catch(e){} done(x); };
    const t=setTimeout(()=>end(""),12000);
    v.onerror=()=>{ clearTimeout(t); end(""); };
    v.onloadedmetadata=()=>{ const d=v.duration||dur||0; try{ v.currentTime=at!=null?Math.min(Math.max(0,+at||0),Math.max(0,d-0.05)):Math.min(Math.max(0.5,d*0.12),Math.max(0,d-0.1)) }catch(e){ clearTimeout(t); end(""); } };
    v.onseeked=()=>{ clearTimeout(t);
      try{ const w=Math.min(W,v.videoWidth||W), h=Math.round(w*(v.videoHeight||9)/(v.videoWidth||16)); const c=document.createElement("canvas"); c.width=w; c.height=h;
        const g=c.getContext("2d"); g.imageSmoothingQuality="high"; g.drawImage(v,0,0,w,h); end(c.toDataURL("image/jpeg",0.86)); }catch(e){ end(""); } };
    v.src=fileUrl(playPath(path));
  });
}
/* 예전에 흐리게 떠 둔 카드 그림을 천천히 다시 뜬다 (한 편씩, 작업실이 열려 있을 때만) */
let upBusy=false;
async function upPosters(){ if(upBusy||!OWN||!D) return; upBusy=true; let n=0;
  try{ for(const r of D.ref){ if(r.pq===2) continue; if(!root.classList.contains("on")) break;
      const u0=await grabPoster(absPath(r.src), r.dur); r.pq=2; if(u0){ await keepPoster(r,u0); const u=psrc(r.poster,r.pv); n++; const c=[...main.querySelectorAll(".rl-card")].find(c=>list[+c.dataset.i]===r); const im=c&&c.querySelector(".rl-th img"); if(im) im.src=u; }
      if(n&&n%6===0) await saveData(); }
    if(n) await saveData(); }catch(e){} upBusy=false; }
async function addVideos(items){            // items: [{path, name?, pts?}]
  if(!(await load())) return 0;
  if(!OWN){ say("예전 라이브러리에는 넣을 수 없어요 — 위의 작업실 이름을 눌러 내 작업실로 바꿔 주세요"); return 0; }
  const have=new Set(D.ref.map(r=>String(r.src).toLowerCase())); let n=0, dup=0, bad=0;
  for(const it of items){
    const path=it&&it.path; if(!path) continue;
    if(have.has(path.toLowerCase())){ dup++; continue; }
    let info=null; try{ info=await CG.probe(path) }catch(e){}
    if(!info||!(info.duration>0)){ bad++; continue; }
    say(`작업실에 담는 중 — ${baseName(path)}`);
    const poster0=await grabPoster(path, info.duration);
    const file=baseName(path), name=(it.name||file).replace(/\.[^.]+$/,"");
    D.ref.unshift({id:"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,6), src:path, alt:"", name, file, folder:"",
      tags:[], pts:it.pts||[], sum:"", kind:"기타", tone:0, key:"", light:[], pal:[], dur:+(+info.duration).toFixed(2),
      w:info.width||0, h:info.height||0, fps:info.fps||0, poster:poster0, pq:2, added:new Date().toISOString()});
    await keepPoster(D.ref[0],poster0);
    have.add(path.toLowerCase()); n++;
  }
  if(n){ await saveData(); if(root.classList.contains("on")){ sec="ref"; seg=0; drawTabs(); drawSide(); apply(); } }
  say(n?`작업실에 ${n}편 담았습니다`+(dup?` · 이미 있는 ${dup}편은 건너뜀`:"")+(bad?` · 읽지 못한 ${bad}편`:"")
       :dup?"이미 작업실에 있는 영상입니다":bad?"영상을 읽지 못했습니다":"담을 영상이 없습니다");
  return n;
}
async function pickAndAdd(){
  if(!OWN){ say("예전 라이브러리에는 넣을 수 없어요 — 위의 작업실 이름을 눌러 내 작업실로 바꿔 주세요"); return; }
  let ps=[]; try{ ps=await CG.pickVideos() }catch(e){}
  if(ps&&ps.length) await addVideos(ps.map(p=>({path:p})));
}
/* 창에 영상 파일을 끌어다 놓으면 담는다 (톤 보드 칸은 제 일을 한다) */
let dropN=0;
const hasFiles=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].includes("Files");
root.addEventListener("dragenter",e=>{ if(sec==="board"||!hasFiles(e)) return; dropN++; root.classList.add("dropping"); });
root.addEventListener("dragleave",e=>{ if(sec==="board"||!hasFiles(e)) return; if(--dropN<=0){ dropN=0; root.classList.remove("dropping"); } });
root.addEventListener("dragover",e=>{ if(sec==="board"||!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); });
root.addEventListener("drop",e=>{ if(sec==="board"||!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); dropN=0; root.classList.remove("dropping");
  const ps=[...e.dataTransfer.files].map(f=>CG.pathOf(f)).filter(p=>p&&VID_RE.test(p));
  if(ps.length) addVideos(ps.map(p=>({path:p}))); else say("영상 파일만 담을 수 있어요"); });

/* ---------- 작업실 바꾸기 ----------
   내 작업실(저장 폴더 안 · 처음엔 비어 있다) ↔ 예전 라이브러리(E:\REF) ↔ 다른 폴더.
   바꿔도 어느 쪽 데이터도 지우거나 옮기지 않는다 — 어디를 볼지만 바뀐다. */
function showWhere(){ const w=$r(".rl-where"); if(w) w.textContent=(OWN?"내 작업실":(ROOT||""))+" ▾"; }
async function reopen(){
  D=null; A=null; sec="ref"; seg=0; sel={}; q=""; qi.value=""; closeDet();
  await detect();
  if(await load()){ BL=[]; BD=null; await loadBoards(); PLL=[]; PLD=null; TLL=[]; TLD=null; TMODE=true; LIBC=null; await loadPlans(); drawTabs(); drawSide(); apply(); drawTop(); }
  showWhere();
}
/* ---------- AI 연결 · 구조 분석 (12/21) ----------
   각자 자기 Claude · ChatGPT 키를 넣어 두면, 넣은 영상을 AI가 장면 단위로 뜯어 준다.
   키와 분석은 본체(ai.js)가 맡고, 여기는 안내와 화면만 맡는다. */
let AIST=null;
const aiOn=()=>!!(AIST&&AIST.prefer);
const aiName=w=>({"claude-sub":"Claude 구독","codex-sub":"ChatGPT 구독",claude:"Claude API",openai:"ChatGPT API"})[w]||"AI";
const aiIsSub=w=>w==="claude-sub"||w==="codex-sub";
async function refreshAI(fresh){ try{ AIST=CG.aiStatus?await CG.aiStatus(!!fresh):null }catch(e){ AIST=null } drawTop(); guideIn(); return AIST; }
/* 처음 쓰는 사람에게 보이는 세 걸음 — 다 하고 나면 사라진다 */
function guideHTML(){
  if(!OWN||!D||!(sec==="ref"||sec==="ad")) return "";
  const done=[aiOn(), D.ref.length>0, A.ads.length>0];
  if(done.every(Boolean)) return "";
  const nx=done.indexOf(false);
  const step=(i,t,d,state,btn)=>`<div class="rl-gs ${done[i]?"done":i===nx?"next":""}"><span class="no">${done[i]?"✓":i+1}</span><div><b>${t}</b><p>${d}</p>${done[i]?`<span class="state">${state}</span>`:btn(i===nx?"rl-btn add":"rl-btn")}</div></div>`;
  return `<section class="rl-guide"><div class="hd"><b>작업실</b>레퍼런스 영상을 모으고, AI로 구조를 뜯어보고, 그걸 근거로 기획하는 곳입니다. 아래 순서대로 하면 됩니다.</div><div class="rl-gss">`+
    step(0,"내 AI 연결","내가 쓰는 Claude 또는 ChatGPT 구독 계정을 연결합니다. 구조 분석을 이 AI가 하고, 사용량은 내 구독에서 차감됩니다.",aiOn()?aiName(AIST.prefer)+" 연결됨":"",c=>`<button class="${c}" data-act="ai">AI 연결하기</button>`)+
    step(1,"영상 넣기","레퍼런스로 삼을 영상을 넣습니다. 파일을 끌어다 놓아도 됩니다.",D.ref.length+"편 모음",c=>`<button class="${c}" data-act="add">＋ 영상 넣기</button>`)+
    step(2,"구조 분석","영상을 고르면 AI가 장면 단위로 뜯어 훅 · 전개 · 클라이맥스와 메시지 · 리듬 · 가져다 쓸 점을 정리합니다.",A.ads.length+"편 분석",c=>`<button class="${c}" data-act="pickan">분석할 영상 고르기</button>`)+
    `</div></section>`;
}
function guideIn(){ if(!main) return; const old=main.querySelector(".rl-guide"); if(old) old.remove(); const h=guideHTML(); if(h) main.insertAdjacentHTML("afterbegin",h); }

function ovOpen(cls,html){ root.querySelectorAll(".rl-pop."+cls.split(" ")[0]).forEach(x=>x.remove()); const o=document.createElement("div"); o.className="rl-pop "+cls; o.innerHTML=`<div class="rl-box">${html}</div>`; root.appendChild(o); return o; }
/* 위에 뜬 창 안에서 누른 것. 여기서 처리했으면 true */
async function ovClick(t){
  const o=t.closest(".rl-pop"); if(!o) return false;
  if(t.closest("[data-ovx]")||(t===o&&!o.classList.contains("lock"))){ o.remove(); return true; }
  const an=t.closest("[data-an]"); if(an){ const r=D.ref.find(x=>x.id===an.dataset.an); o.remove(); if(r) analyze(r); return true; }
  if(t.closest("[data-ancancel]")){ if(anJob){ t.closest("[data-ancancel]").disabled=true; CG.aiCancel(anJob); } return true; }
  const url=t.closest("[data-url]"); if(url){ CG.openExternal(url.dataset.url); return true; }
  const cp=t.closest("[data-cp]"); if(cp){ try{ await navigator.clipboard.writeText(cp.dataset.cp); const old=cp.textContent; cp.textContent="복사됨"; setTimeout(()=>cp.textContent=old,1200);}catch(e){} return true; }
  const sv=t.closest("[data-aisave]"); if(sv){ const w=sv.dataset.aisave, card=sv.closest(".rl-aic"), key=card.querySelector(".rl-key").value.trim(), mi=card.querySelector(".rl-model");
    if(!key&&!(AIST&&AIST[w].set)){ card.querySelector(".msg").className="msg bad"; card.querySelector(".msg").textContent="키를 붙여 넣어 주세요"; return true; }
    sv.disabled=true; sv.textContent="확인하는 중…";
    await CG.aiSetKey({who:w, key:key||null, model:mi?mi.value:null});
    const r=await CG.aiCheck(w); if(r.ok&&!(AIST&&AIST.prefer)) await CG.aiPrefer(w);
    await openAI(null,{who:w,ok:r.ok,msg:r.msg}); return true; }
  const dl=t.closest("[data-aidel]"); if(dl){ await CG.aiSetKey({who:dl.dataset.aidel,key:""}); await openAI(); return true; }
  if(t.closest("[data-airecheck]")){ const b=t.closest("[data-airecheck]"); b.disabled=true; b.textContent="확인하는 중…"; await openAI(null,null,null,true); return true; }
  const amc=t.closest("[data-aimcp]"); if(amc){ amc.disabled=true; const r=await CG.aiMcp({who:amc.dataset.aimcp,on:amc.dataset.on==="1"}); if(r&&r.err) say(r.err); await openAI(); return true; }
  const smb=t.closest("[data-aisubmodel]"); if(smb){ await CG.aiSubModel(smb.dataset.aisubmodel); await openAI(); return true; }
  const pf=t.closest("[data-aiprefer]"); if(pf){ await CG.aiPrefer(pf.dataset.aiprefer); await openAI(); return true; }
  const mc=t.closest("[data-mcp]"); if(mc){ const r=await CG.mcpConnect({root:roomDir(), off:mc.dataset.mcp==="off"}); await openAI(null,null,r.msg); return true; }
  const act=t.closest("[data-act]"); if(act&&act.dataset.act==="add"){ o.remove(); pickAndAdd(); return true; }
  return true;                                   // 창 안의 다른 곳을 눌러도 뒤쪽으로 새지 않게
}
const roomDir=()=>JSONPATH?JSONPATH.replace(/[\\/][^\\/]*$/,""):"";
/* AI 연결 창 */
async function openAI(note,flash,mcpMsg,fresh){
  if(!CG.aiStatus) return say("이 판에서는 AI 연결을 쓸 수 없습니다");
  setTimeout(()=>{ const st=AIST; if(st&&st.sub&&!(st.sub.claude.ready&&st.sub.codex.ready)) aiPoll(); },0);
  const st=await refreshAI(fresh); if(!st) return say("AI 연결 상태를 읽지 못했습니다");
  const wasOpen=!!(root.querySelector(".rl-ai details")||{}).open;
  /* 구독 계정 칸 — 이 컴퓨터에 깔린 Claude Code · Codex 의 로그인을 그대로 쓴다 */
  /* 구독 계정 칸 — 이 컴퓨터에 깔린 Claude Code · Codex 의 로그인을 그대로 쓴다.
     ★ 12/22 동료 컴퓨터: [설치 안내 열기]가 홈페이지만 덩그러니 띄워서 혼자서는 못 깔았다 — 할 일을 이 창 안에 한 줄씩 적는다 */
  const LOGO={
    gemini:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2.5c.7 4.9 4.6 8.8 9.5 9.5-4.9.7-8.8 4.6-9.5 9.5-.7-4.9-4.6-8.8-9.5-9.5 4.9-.7 8.8-4.6 9.5-9.5z"/></svg>`,
    "claude-sub":`<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#fff" stroke-width="2.6" stroke-linecap="round">${[0,45,90,135].map(d=>`<line x1="12" y1="3.2" x2="12" y2="20.8" transform="rotate(${d} 12 12)"/>`).join("")}</g></svg>`,
    "codex-sub":`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff" stroke-width="1.9">${[0,60,120].map(d=>`<rect x="8" y="2.6" width="8" height="18.8" rx="4" transform="rotate(${d} 12 12)"/>`).join("")}</svg>`};
  /* 분석에 쓸 Claude 모델 — 깊이와 사용량을 고른다 */
  /* 「최신 Opus」 「최신 Sonnet」은 Claude Code 가 아는 가장 새 모델로 저절로 바뀐다 (새 모델이 나와도 고칠 것 없음) */
  const MD={opus:["최신 Opus","추천 · 최상위 바로 아래 · 새 Opus 가 나오면 저절로 그걸로"],"claude-fable-5-2":["Fable 5.2","최상위 · 가장 깊게 읽지만 사용량이 훨씬 많이 들어요"],sonnet:["최신 Sonnet","빠르고 가볍게 · 사용량이 가장 적어요"]};
  const modelRow=()=>`<div class="mdl"><span class="lb">분석에 쓸 모델</span>${Object.keys(MD).map(m=>`<button class="mdb ${st.subModel===m?"on":""}" data-aisubmodel="${m}"><b>${MD[m][0]}</b><i>${MD[m][1]}</i></button>`).join("")}</div>`;
  /* 각자의 Claude Code · Codex 에 Reftown 도구(MCP)도 같이 — 구독이 연결되면 저절로 들어간다 */
  const mcpRow=(k,app)=>{ const g=(st.mcp||{})[k]; if(!g) return "";
    const say=g.on?(g.ours?`● Reftown 도구도 연결됨${g.just?" — 방금 넣었어요":""}`:"● Reftown 도구 연결됨 (직접 넣어 둔 것)"):g.off?"Reftown 도구를 뺐어요":g.err?"Reftown 도구를 넣지 못했어요":"Reftown 도구는 아직이에요";
    const btn=g.on?(g.ours?`<button class="rl-lk" data-aimcp="${k}" data-on="0">빼기</button>`:""):g.can?`<button class="rl-btn sm" data-aimcp="${k}" data-on="1">연결하기</button>`:"";
    return `<div class="mcpr ${g.on?"on":""}"><div class="t"><b>${say}</b>${btn}</div>
      <span>${g.on?`${app} 에서 <b>「레퍼런스타운」 「내 REF」 「레퍼런스 구조분석」 「트리트」</b> 같은 말을 하면 내 작업실을 찾아보고, 트리트도 같이 짜요. 영상 링크를 주면 Reftown 이 받아서 컷 추출 · 작업실 담기 · 구조 분석까지 해요.${g.ours?` ${app} 를 새로 열면 바로 써요.`:""}`
        :g.err?E(g.err):`넣으면 ${app} 에서 「레퍼런스타운」이라고 말해 내 작업실 · 구조 분석 · 트리트를 쓸 수 있어요.`}</span></div>`; };
  const subCard=(w,name,app,s,how)=>{ const st1=s.found, st2=s.ready;
    const step=(n,done,html)=>`<div class="step ${done?"done":""}"><em>${done?"✓":n}</em><div>${html}</div></div>`;
    const cmd=c=>`<div class="cmd"><code>${E(c)}</code><button class="rl-btn sm" data-cp="${E(c)}">복사</button></div>`;
    return `<div class="rl-aic sub ${st2?"ok":""}" data-who="${w}" style="--brand:${how.color}">
      <div class="hd"><span class="lg">${LOGO[w]}</span><span class="nm"><b>${name}<i>${how.plan}</i></b><span class="by">${app} 로 연결합니다</span></span>${st2&&st.prefer===w?`<span class="use">✓ 구조 분석에 사용 중</span>`:""}<span class="stt">${st2?"● 연결됨"+(s.plan?" · "+E(s.plan):""):st1?"● 로그인만 남았어요":"설치가 필요해요"}</span></div>
      ${st2?`<div class="row sm"><span>따로 할 일이 없습니다. 분석하면 이 구독의 사용량에서 차감됩니다.</span></div>${w==="claude-sub"?modelRow():`<div class="row sm"><span>모델은 Codex 에 정해 둔 기본 모델을 그대로 씁니다.</span></div>`}${mcpRow(w==="claude-sub"?"claude":"codex",app)}`
        :step(1,st1,st1?`${app} 가 깔려 있어요.`:`${app} 를 설치합니다. <small>${how.where}</small>${how.install.map(cmd).join("")}${how.pre?`<small>${how.pre}</small>`:""}`)+
         step(2,false,s.note==="api"?`${app} 가 구독이 아닌 API 계정으로 로그인돼 있어요. 아래를 실행해 <b>${how.acct}</b> 계정으로 다시 로그인해 주세요.${cmd(how.login)}`
           :`터미널에서 아래를 실행하고, 열리는 브라우저에서 내 <b>${how.acct}</b> 계정으로 로그인합니다.${cmd(how.login)}`)+
         step(3,false,`끝! 여기로 돌아오면 저절로 알아챕니다. Reftown 을 다시 켤 필요 없어요.`)+
         `<div class="wait">확인하는 중… 설치 · 로그인을 마치면 몇 초 안에 「연결됨」으로 바뀌어요 <button class="rl-lk" data-airecheck>지금 확인</button></div>
         <div class="help">막히면 — 쓰고 있는 ChatGPT · Claude 에게 이 창을 캡처해 보여 주거나, 아래 문장을 붙여 넣고 물어보세요. <button class="rl-lk" data-cp="${E(how.ask)}">물어볼 문장 복사</button> · <button class="rl-lk" data-url="${how.url}">공식 설치 안내 ↗</button></div>`}</div>`; };
  const nReady=Object.values(st.ready).filter(Boolean).length;
  let m=null; try{ m=roomDir()?await CG.mcpStatus(roomDir()):null }catch(e){}
  const card=(w,name,by,url,ph,sub)=>{ const s=st[w], f=flash&&flash.who===w?flash:null;
    return `<div class="rl-aic ${s.set&&s.ok?"ok":""}" data-who="${w}">
      <div class="hd"><b>${name}</b><span class="by">${by}</span><span class="stt">${s.set?(s.ok?"● 연결됨":"● 확인 필요")+" · 키 끝자리 "+E(s.tail):"아직 넣지 않음"}</span></div>
      <div class="row"><input type="password" class="rl-key" placeholder="${s.set?"새 키로 바꾸려면 여기에 붙여 넣기":ph}" autocomplete="off" spellcheck="false"><button class="rl-btn main" data-aisave="${w}">${s.set?"다시 확인":"저장하고 연결 확인"}</button></div>
      ${w==="openai"?`<div class="row sm"><label>쓸 모델<input class="rl-model" value="${E(s.model)}" spellcheck="false"></label><span>그림을 읽을 수 있는 모델이어야 합니다</span></div>`:""}
      <div class="row sm"><button class="rl-lk" data-url="${url}">키 만드는 곳 열기 ↗</button>${s.set?`<button class="rl-lk" data-aidel="${w}">이 키 지우기</button>`:""}<span class="msg ${f?(f.ok?"ok":"bad"):""}">${f?E(f.msg):E(sub)}</span></div></div>`; };
  ovOpen("rl-ai",`<h3>내 AI 연결<button class="rl-btn ic" data-ovx title="닫기 (Esc)">✕</button></h3>
    ${note?`<p class="warn">${E(note)}</p>`:""}
    <p>구조 분석은 AI가 영상의 장면을 보고 합니다. <b>내가 이미 쓰는 구독 계정</b>을 그대로 연결하면 따로 결제되지 않고 그 구독의 사용량에서 차감됩니다. 둘 중 하나만 있어도 됩니다.</p>
    ${nReady?`<div class="rl-pick"><h5>구조 분석에 쓸 AI — <em>${aiName(st.prefer)}</em></h5><span>${nReady>1?"연결된 AI 가 여러 개예요. 분석을 맡길 쪽을 눌러서 고르세요 — 언제든 바꿀 수 있어요.":"지금 연결된 AI 가 하나라 이걸로 분석합니다. 다른 구독도 연결하면 여기서 고를 수 있어요."}</span>
      <div class="opts">${Object.keys(st.ready).filter(w=>st.ready[w]).map(w=>`<button class="rl-pk ${st.prefer===w?"on":""}" data-aiprefer="${w}" style="--brand:${({"claude-sub":"#d97757","codex-sub":"#10a37f"})[w]||"#55524d"}"><span class="lg">${LOGO[w]||"API"}</span><span class="tx"><b>${aiName(w)}</b><i>${aiIsSub(w)?"내 구독 사용량에서 차감":"쓴 만큼 따로 결제"}</i></span><span class="rd">${st.prefer===w?"✓ 사용 중":"이걸로 바꾸기"}</span></button>`).join("")}</div></div>`:""}
    ${subCard("claude-sub","Claude","Claude Code",st.sub.claude,{color:"#d97757",plan:"Pro · Max 구독",acct:"Claude",url:"https://code.claude.com/docs/ko/setup",
        where:"시작 메뉴에서 「PowerShell」을 열고 아래 한 줄을 붙여 넣어 실행합니다 (Enter).",install:["irm https://claude.ai/install.ps1 | iex"],
        pre:"「Git 이 필요하다」고 나오면 git-scm.com 에서 Git for Windows 를 먼저 깔고 다시 실행하세요.",login:"claude",
        ask:"윈도우 컴퓨터에 Claude Code 를 설치하고 내 Claude 구독(Pro · Max) 계정으로 로그인하려고 해. 터미널은 처음이야. PowerShell 에서 할 일을 한 단계씩 알려 줘. 끝나면 터미널에서 claude auth status 로 로그인됐는지 확인하는 것까지."})}
    ${subCard("codex-sub","ChatGPT","Codex",st.sub.codex,{color:"#10a37f",plan:"Plus · Pro 구독",acct:"ChatGPT",url:"https://developers.openai.com/codex/cli",
        where:"Node.js 가 필요해요 — nodejs.org 에서 LTS 판을 먼저 깐 뒤, 「PowerShell」을 새로 열고 아래 한 줄을 실행합니다.",install:["npm install -g @openai/codex"],
        login:"codex login",
        ask:"윈도우 컴퓨터에 OpenAI Codex CLI 를 설치하고 내 ChatGPT 구독(Plus · Pro) 계정으로 로그인하려고 해. 터미널은 처음이야. Node.js 설치부터 npm install -g @openai/codex, codex login 까지 한 단계씩 알려 줘. 끝나면 codex login status 로 확인하는 것까지."})}
    ${(st.mcp&&st.mcp.gemini)?`<div class="rl-aic sub gem ${st.mcp.gemini.on?"ok":""}" data-who="gemini" style="--brand:#4c8df6">
      <div class="hd"><span class="lg">${LOGO.gemini}</span><span class="nm"><b>Gemini<i>Google AI Pro · Ultra</i></b><span class="by">Gemini CLI 에서 Reftown 도구 쓰기</span></span><span class="stt">${st.mcp.gemini.here?(st.mcp.gemini.on?"● 연결됨":"깔려 있어요"):"Gemini CLI 가 없어요"}</span></div>
      ${st.mcp.gemini.here||st.mcp.gemini.on?mcpRow("gemini","Gemini CLI"):`<div class="row sm"><span>Gemini CLI 를 깔고 내 Google 계정으로 로그인하면, 여기서 Reftown 도구를 같이 넣어 드려요. <button class="rl-lk" data-cp="npm install -g @google/gemini-cli">설치 명령 복사</button> · 터미널에서 <code>gemini</code> 를 한 번 실행해 로그인</span></div>`}
      <div class="row sm"><span>구조 분석은 Claude · ChatGPT 로 합니다. Gemini 웹 · 앱은 내 컴퓨터의 도구를 못 써서, Gemini CLI 에서만 돼요.</span></div></div>`:""}
    <p style="margin-top:14px">· 분석할 때 AI에 보이는 것은 컷마다 뜬 그림(최대 48장)과 파일 이름뿐입니다. 영상 파일과 소리는 보내지 않습니다.<br>· 구독 사용량 한도는 평소 Claude · ChatGPT 를 쓸 때와 같은 한도를 함께 씁니다.</p>
    <details ${wasOpen||flash||st.ready.claude||st.ready.openai?"open":""}><summary style="cursor:pointer;font-size:13px;color:var(--muted);margin:4px 0 10px">구독 대신 API 키로 쓰기 (쓴 만큼 따로 결제)</summary>
    <ol class="how"><li>[키 만드는 곳 열기]를 눌러 로그인하고, 새 키를 만들어 복사합니다.</li><li>아래 칸에 붙여 넣고 [저장하고 연결 확인]을 누릅니다.</li></ol>
    ${card("claude","Claude API","Anthropic · 키는 sk-ant- 로 시작","https://platform.claude.com/settings/keys","sk-ant-…","모델: "+st.claude.model)}
    ${card("openai","ChatGPT API","OpenAI · 키는 sk- 로 시작","https://platform.openai.com/api-keys","sk-…","")}
    <p>· 키는 이 컴퓨터에만 ${st.safe?"암호화해서 ":""}저장됩니다. API 는 구독과 따로 계산되어 쓴 만큼 결제됩니다 (한 편에 보통 몇백 원 안쪽 · 영상과 모델에 따라 다름).</p></details>
    ${m&&m.has?`<h4>Claude 데스크톱 앱에서 내 작업실 쓰기 <span style="font-weight:400;color:var(--muted)">(선택)</span></h4>
    <p>연결해 두면 Claude 데스크톱 · Claude Code · Codex 에서 "작업실에서 타이포 잘 쓴 광고 찾아 줘", "이 구조를 근거로 기획 잡아 줘"처럼 내 작업실을 읽고 기획을 써 넣게 할 수 있습니다 (MCP).</p>
    <div class="rl-mcp">
      <b>Claude 데스크톱</b><span>${m.desktop?(m.connected?(m.same?"● 연결됨":"● 다른 작업실에 연결돼 있음"):"아직 연결 안 됨"):"이 컴퓨터에 깔려 있지 않습니다"}${mcpMsg?" — "+E(mcpMsg):""}</span>${m.desktop?`<span><button class="rl-btn sm" data-mcp="on">${m.connected&&m.same?"다시 연결":"연결"}</button>${m.connected?`<button class="rl-btn sm" data-mcp="off">끊기</button>`:""}</span>`:"<span></span>"}
    </div><p style="margin-top:10px">Claude Code · Codex 는 위 구독 칸에서 저절로 연결됩니다.</p>`:""}`);
}
/* 연결 창이 떠 있는 동안, 아직 안 된 쪽을 몇 초마다 다시 본다 — 깔고 로그인하면 저절로 「연결됨」 */
let aiPollT=0;
function aiPoll(){ clearTimeout(aiPollT); aiPollT=setTimeout(async()=>{ const o=root.querySelector(".rl-pop.rl-ai"); if(!o||!root.classList.contains("on")) return;
  const before=JSON.stringify(AIST&&AIST.sub); let st=null; try{ st=CG.aiStatus?await CG.aiStatus(true):null }catch(e){}
  if(!root.querySelector(".rl-pop.rl-ai")) return;
  if(st&&JSON.stringify(st.sub)!==before){ const y=(root.querySelector(".rl-pop.rl-ai .rl-box")||{}).scrollTop||0; await openAI(); const b=root.querySelector(".rl-pop.rl-ai .rl-box"); if(b) b.scrollTop=y;
    const now=["claude","codex"].find(k=>st.sub[k].ready&&!(JSON.parse(before||"{}")[k]||{}).ready); if(now) say((now==="claude"?"Claude":"ChatGPT")+" 구독이 연결됐어요!"); }
  else aiPoll(); },5000); }
/* 분석할 영상 고르기 */
function pickAnalyze(){
  if(!OWN) return say("구조 분석은 내 작업실에서 할 수 있어요 — 위의 작업실 이름을 눌러 내 작업실로 바꿔 주세요");
  const todo=D.ref.filter(r=>!AK[r.id]);
  ovOpen("rl-pick",`<h3>구조를 분석할 영상 고르기<button class="rl-btn ic" data-ovx title="닫기 (Esc)">✕</button></h3>`+
    (todo.length?`<p>고른 영상을 AI가 장면 단위로 뜯어 줍니다. 한 편에 보통 ${anEta(30).txt} 걸려요 — 그동안 작업실에서 다른 일을 해도 됩니다.</p><div class="rl-pk">${todo.map(r=>`<button class="rl-pki" data-an="${E(r.id)}">${r.poster?`<img src="${psrc(r.poster,r.pv)}">`:""}<span><b>${E(r.name)}</b><i>${tcs(r.dur)}</i></span></button>`).join("")}</div>`
      :D.ref.length?`<p>모은 영상은 모두 분석했습니다. 새 영상을 넣으면 여기에 나옵니다.</p><div class="bt"><button class="rl-btn add" data-act="add">＋ 영상 넣기</button></div>`
      :`<p>아직 모은 영상이 없습니다. 먼저 영상을 넣어 주세요.</p><div class="bt"><button class="rl-btn add" data-act="add">＋ 영상 넣기</button></div>`));
}
/* 걸리는 시간 — 이 컴퓨터에서 지난번에 걸린 시간을 기억해 두고 맞춘다 (처음엔 길이로 어림) */
function anEta(dur){ dur=+dur||30; let h=[]; try{ h=JSON.parse(LS.get("rl_an_hist")||"[]") }catch(e){}
  let sec; if(h.length){ const r=h.map(x=>x.s/Math.max(10,x.d)).sort((a,b)=>a-b)[Math.floor(h.length/2)]; sec=Math.max(60,Math.min(1500,r*Math.max(10,dur))); } else sec=Math.max(180,120+dur*6);
  const m=Math.round(sec/60); return {sec, txt:m<=1?"1분":m<4?`${m}~${m+1}분`:`${m-1}~${m+1}분`}; }
function anEtaSave(s,d){ let h=[]; try{ h=JSON.parse(LS.get("rl_an_hist")||"[]") }catch(e){} h.push({s:Math.round(s),d:+d||30}); LS.set("rl_an_hist",JSON.stringify(h.slice(-8))); }
/* 영상 한 편 구조 분석 */
let anJob=null;
let lastAnErr="";
async function analyze(r,opt={}){      // opt.auto — MCP(Claude · Codex)가 맡긴 것: 묻지 않고, 실패해도 창으로 막지 않는다
  lastAnErr="";
  if(!OWN||!r) return false;
  if(anJob){ lastAnErr="지금 다른 영상을 분석하는 중입니다"; say(lastAnErr); return false; }
  const st=await refreshAI();
  if(!st||!st.prefer){ lastAnErr="Reftown 에 연결된 AI 가 없어요 — Reftown 의 [내 AI 연결]에서 Claude · ChatGPT 구독을 연결해 주세요"; openAI("구조 분석은 AI가 합니다. 먼저 내 AI를 연결해 주세요."); return false; }
  const who=st.prefer, path=absPath(r.src);
  if(LS.get("rl_an_ok")!=="1"&&!opt.auto){
    let k="x"; try{ k=await appChoice("구조 분석을 시작할까요?",`이 영상에서 컷마다 그림을 떠서(최대 48장) ${aiName(who)}에 보여 주고 구조를 읽습니다.<br>영상 파일과 소리는 보내지 않습니다. `+(aiIsSub(who)?"따로 결제되지 않고, 내 구독의 사용량에서 차감됩니다.":"사용료는 내 API 계정에서 나가고, 한 편에 보통 몇백 원 안쪽입니다."),
      [{k:"go",icon:"▶",t:"분석 시작",d:"다음부터는 묻지 않고 바로 시작합니다"},{k:"x",t:"취소",d:""}]) }catch(e){}
    if(k!=="go") return false; LS.set("rl_an_ok","1");
  }
  const jobId="an"+Date.now().toString(36); anJob=jobId;
  const ORD=["cuts","sound","frames","ask","tidy"];
  /* ★ 12/22 — 5분 넘게 걸리는데 창이 작업실을 통째로 막아서 그동안 아무것도 못 했다.
     오른쪽 아래 작은 창으로 띄우고, 얼마나 걸릴지와 기다리는 동안 할 일을 알려 준다. */
  const eta=anEta(r.dur), t0=Date.now();
  root.querySelectorAll(".rl-prog,.rl-andone").forEach(x=>x.remove());
  const o=document.createElement("div"); o.className="rl-prog"; o.innerHTML=`<div class="hd"><span class="dot"></span><b>구조 분석 중</b><span class="tm"></span><button class="rl-btn ic" data-anmin title="작게 · 크게">–</button></div>
    <div class="bd"><p class="nm">${E(r.name)}</p><div class="bar"><i></i></div><p class="et"></p>
    <ol class="rl-ansteps"><li data-s="cuts">컷이 바뀌는 곳 찾기<i></i></li><li data-s="sound">소리 재기<i></i></li><li data-s="frames">컷마다 그림 뜨고 색 재기<i></i></li><li data-s="ask">${aiName(who)}${who==="claude-sub"&&st.subModels?" · "+st.subModels[st.subModel]:""} 가 영상을 읽는 중<i></i></li><li data-s="tidy">정리<i></i></li></ol>
    <p class="cute"></p><div class="bt"><button class="rl-btn sm" data-ancancel>분석 취소</button></div></div>`;
  root.appendChild(o);
  o.addEventListener("click",e=>{ if(e.target.closest("[data-anmin]")){ o.classList.toggle("mini"); LS.set("rl_an_mini",o.classList.contains("mini")?"1":""); }
    const c=e.target.closest("[data-ancancel]"); if(c&&anJob){ c.disabled=true; c.textContent="멈추는 중…"; CG.aiCancel(anJob); } });
  if(LS.get("rl_an_mini")==="1") o.classList.add("mini");
  const CUTE=["커피 한 잔 내려 오셔도 돼요 ☕","그동안 다른 영상을 둘러보세요 — 끝나면 여기서 알려 드릴게요 🔔","AI가 컷을 한 장 한 장 넘겨 보고 있어요 👀","어깨 한 번 쭉 펴 볼까요? 🙆","트리트를 먼저 짜 두셔도 좋아요 ✏️","작업실을 닫아도 분석은 계속돼요 🌙","좋은 광고는 뜯어보는 데도 시간이 걸리죠 🔍","물 한 잔 마시고 오세요 💧"];
  let ci=Math.floor(Math.random()*CUTE.length);
  const mmss=x=>Math.floor(x/60)+":"+String(Math.floor(x%60)).padStart(2,"0");
  const tickA=()=>{ const el=(Date.now()-t0)/1000, f=Math.min(.97,el/eta.sec);
    o.querySelector(".tm").textContent=mmss(el)+" / 약 "+eta.txt; o.querySelector(".bar i").style.width=(f*100).toFixed(1)+"%";
    o.querySelector(".et").textContent=el<eta.sec?`보통 ${eta.txt} 걸려요 · 남은 시간 약 ${Math.max(1,Math.round((eta.sec-el)/60))}분`:"생각보다 오래 걸리고 있어요 — 거의 다 왔어요"; };
  const cute=()=>{ const c=o.querySelector(".cute"); c.classList.remove("in"); void c.offsetWidth; c.textContent=CUTE[ci++%CUTE.length]; c.classList.add("in"); };
  tickA(); cute(); const tA=setInterval(tickA,1000), tC=setInterval(cute,9000);
  const prog=m=>{ const i=ORD.indexOf(m.step); o.querySelectorAll(".rl-ansteps li").forEach((li,k)=>{ li.classList.toggle("done",k<i); li.classList.toggle("on",k===i); });
    const cur=o.querySelector(`.rl-ansteps li[data-s="${m.step}"] i`); if(cur) cur.textContent=m.step==="cuts"?Math.round((m.pct||0)*100)+"%":m.step==="frames"?`${m.done}/${m.total}`:m.step==="ask"?`그림 ${m.frames}장`:""; };
  let res=null; try{ res=await CG.aiAnalyze({path, name:r.file||r.name, who, jobId}, prog) }catch(e){ res={ok:false,msg:String(e.message||e)}; }
  anJob=null; clearInterval(tA); clearInterval(tC); o.remove();
  if(res&&res.ok) anEtaSave((Date.now()-t0)/1000, r.dur);
  if(!res||!res.ok){
    lastAnErr=res&&res.cancelled?"분석을 취소했어요":res&&res.need==="key"?"Reftown 에 연결된 AI 가 없어요":"구조 분석을 마치지 못했어요 — "+((res&&res.msg)||"알 수 없는 까닭");
    if(res&&res.cancelled){ say("분석을 취소했습니다"); return false; }
    if(res&&res.need==="key"){ openAI("구조 분석은 AI가 합니다. 먼저 내 AI를 연결해 주세요."); return false; }
    if(opt.auto){ say(lastAnErr); return false; }
    try{ await appAlert(E((res&&res.msg)||"알 수 없는 까닭"),"구조 분석을 마치지 못했습니다") }catch(e){ say("구조 분석 실패 — "+((res&&res.msg)||"")) }
    return false;
  }
  const ad=res.ad; ad.k=r.id; ad.g="mine"; ad.src=r.src; ad.alt=r.alt||""; ad.file=r.file;
  const old=A.ads.findIndex(a=>a.k===ad.k); if(old>=0) A.ads.splice(old,1);
  A.ads.unshift(ad); AK[ad.k]=ad;
  if(!r.sum) r.sum=ad.og||ad.msg||"";
  if(["광고","브랜드필름","뮤직비디오"].includes(ad.fmt)) r.kind=ad.fmt;
  await saveData();
  drawTabs(); if(sec==="ad"||sec==="ref") apply(true);
  const dn=document.createElement("div"); dn.className="rl-andone"; dn.innerHTML=`<span class="ck">✓</span><div><b>구조 분석이 끝났어요!</b><p>${E(ad.brand||r.name)}</p></div><button class="rl-btn main sm" data-anopen>열어 보기</button><button class="rl-btn ic" data-anx title="닫기">✕</button>`;
  root.appendChild(dn); const dnT=setTimeout(()=>dn.remove(),60000);
  dn.addEventListener("click",e=>{ if(e.target.closest("[data-anx]")){ clearTimeout(dnT); dn.remove(); }
    if(e.target.closest("[data-anopen]")){ clearTimeout(dnT); dn.remove(); sec="ad"; seg=1; sel={}; q=""; qi.value=""; drawTabs(); drawSide(); apply(); const i=list.indexOf(ad); if(i>=0) openDet(i); } });
  say(`구조 분석을 마쳤습니다 — ${ad.brand}`);
  return true;
}

async function switchRoom(){
  let hasDef=false; try{ hasDef=(await CG.filesExist(DEF_PATHS)).some(Boolean) }catch(e){}
  const mine=await ownPath();
  const opts=[{k:"own",icon:"🗂",t:"내 작업실"+(OWN?" (지금)":""),d:"내가 넣은 것만 쌓이는 작업실 — 처음엔 비어 있습니다"+(mine?"<br>"+E(mine.replace(/[\\/][^\\/]*$/,"")):"")}];
  if(hasDef) opts.push({k:"def",icon:"📚",t:"예전 라이브러리"+(!OWN&&/^E:\\REF/i.test(ROOT)?" (지금)":""),d:"E:\\REF 에 정리해 둔 레퍼런스"});
  opts.push({k:"pick",icon:"📁",t:"다른 폴더 고르기",d:"작업실 데이터가 들어 있는 폴더를 직접 고릅니다"},{k:"x",t:"닫기",d:""});
  let k="x"; try{ k=await appChoice("작업실 바꾸기","어느 작업실을 볼지 고릅니다. 바꿔도 데이터는 지워지거나 옮겨지지 않습니다.",opts) }catch(e){}
  if(k==="own"){ LS.set("reflib_own","1"); try{ localStorage.removeItem("reflib_path") }catch(e){} await reopen(); }
  else if(k==="def"){ try{ localStorage.removeItem("reflib_own"); localStorage.removeItem("reflib_path") }catch(e){} await reopen(); }
  else if(k==="pick") await pickFolder();
}
async function pickFolder(){
  let d=null; try{ d=await CG.pickFolder() }catch(e){}
  if(!d) return;
  const ps=DATA_NAMES.map(n=>d.replace(/[\\/]+$/,"")+"\\"+n);
  let ex=[]; try{ ex=await CG.filesExist(ps) }catch(e){}
  const i=ex.findIndex(Boolean);
  if(i<0) return say(`그 폴더에 "${DATA_NAMES[0]}" 파일이 없어요`);
  const p=ps[i];
  LS.set("reflib_path",p); JSONPATH=p; OWN=false; D=null; btn.hidden=false;
  if(await load()){ sel={}; q=""; qi.value=""; BL=[]; BD=null; await loadBoards(); PLL=[]; PLD=null; TLL=[]; TLD=null; TMODE=true; LIBC=null; await loadPlans(); drawTabs(); drawSide(); apply(); drawTop(); }
  showWhere();
}
async function open(){
  if(!(await load())) return;
  try{ if(typeof pv!=="undefined"&&pv&&!pv.paused) pv.pause(); }catch(e){}
  root.classList.add("on");
  { const ns=LS.get("reflib_noside"); root.classList.toggle("noside",ns?ns==="1":window.innerWidth<1200); }
  if(!main.innerHTML){ await loadBoards(); await loadPlans(); drawTabs(); drawSide(); apply(); }
  else{ const n=PLL.length+TLL.length, u=PLD&&PLD.updated, tu=TLD&&TLD.updated; await loadPlans(); if(n!==PLL.length+TLL.length){ drawTabs(); }
    if(sec==="plan"){ let ch=n!==PLL.length+TLL.length;
      if(TMODE&&TLD){ const p=await rJSON(tPath(TLD.id+".json")); if(p&&p.updated!==tu){ TLD=p; ch=true; } }
      if(!TMODE&&PLD){ const p=await rJSON(pPath(PLD.id+".json")); if(p&&p.updated!==u){ PLD=p; ch=true; } }
      if(ch){ drawSide(); apply(); } } }
  drawTop(); showWhere(); refreshAI(); allScan(); setTimeout(upPosters,2500);
}
/* 12/24 트리트 탭에서는 Ctrl + ＋ / － · Ctrl + 휠이 앱 전체 글자 크기를 바꾸지 않는다 — 보드만 확대 · 축소한다 (보드 밖에서는 아무 일도 없다) */
function zoomLock(){ try{ CG.zoomLock&&CG.zoomLock(root.classList.contains("on")&&sec==="plan") }catch(e){} }
try{ CG.onZoomKey&&CG.onZoomKey(d=>{ if(root.classList.contains("on")&&sec==="plan"&&window.PLANBOARD&&PLANBOARD.zoomKey) PLANBOARD.zoomKey(d); }) }catch(e){}
function close(){ stopHover(); if(dvid){ try{dvid.pause()}catch(e){} } root.querySelectorAll("video").forEach(v=>{ try{v.pause()}catch(e){} }); root.classList.remove("on"); allScan(); zoomLock(); }

window.REFLIB={ open, close, detect, addVideos, analyze, openAI, refreshAI, ensure:()=>load(), get busy(){ return !!anJob }, get lastAnError(){ return lastAnErr }, get own(){ return OWN }, get data(){ return D }, get list(){ return list }, openDet, go:(s,g)=>{ sec=s; seg=g||0; sel={}; drawTabs(); drawSide(); apply(); } };
detect();
})();
