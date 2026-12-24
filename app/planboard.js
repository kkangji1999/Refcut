/* 트리트 — 작업실의 [트리트] 탭. 콘티 컷 · 메모 · REF 그림을 넓은 판 위에 놓고 끌어 옮기며 정리한다.
   AI 는 앱 안에 없다: 각자 Claude · Codex 에서 reftown MCP(mcp/lib/treat.js)로 같은 파일을 고치면, 작업실이 알아채 external() 로 다시 그린다.
   짜임(쪽 · 막 · 컷 놓기, 고칠 것 반영)은 treatcore.js 를 MCP 와 같이 쓴다.
   =========================================================================
   · 저장: <작업실>\_기획\<id>.json (예전 E:\REF 같은 라이브러리에서는 \_트리트\) 의 board = { items[], view{x,y,z} }
   · 놓는 것(item): cut(콘티 컷) · note(메모) · text(제목 글) · img(그림) · sec(구역)
   · 시작하는 법 넷: 예시 보기 / 분석한 광고의 구조 옮겨 오기 / Claude · Codex 에서 짜기 / 빈 보드
   reflib.js 가 mount(main, api) 로 부른다.
   ========================================================================= */
(function () {
  const E = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ROLES = ["훅", "설정", "전개", "전환", "클라이맥스", "해결", "브랜드", "엔드카드"];
  const uid = () => "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const CW = 300, GAP = 28;
  let mounts = 0, host = null, api = null, P = null, B = null, stage = null, sel = new Set(), undo = [], redo = [], saveT = 0, clip = [], space = false;

  /* ---------- 모양 ---------- */
  const CSS = `
#reflib .pb{position:relative;height:100%;display:flex;flex-direction:column;background:#0d0d0c;outline:none}
#reflib .pb-bar{display:flex;gap:6px;align-items:center;padding:8px 12px;border-bottom:1px solid #262523;background:#141413;flex-wrap:nowrap;position:relative;z-index:30;container-type:inline-size;min-width:0}
#reflib .pb-bar .wide{display:none}#reflib .pb-bar .narrow{display:inline-block}
#reflib .pb-bar .pb-b.ic{padding:6px 9px}
@container (max-width:1080px){ #reflib .pb-bar .wide{display:none} #reflib .pb-bar .narrow{display:inline-block} #reflib .pb-bar .pb-sum{display:none} }
@container (max-width:760px){ #reflib .pb-bar .wide2{display:none} #reflib .pb-bar .sv{display:none} }
#reflib .pb-menu{position:absolute;top:calc(100% + 4px);z-index:40;background:#1c1b1a;border:1px solid #3a3937;border-radius:10px;padding:5px;display:flex;flex-direction:column;min-width:170px;box-shadow:0 12px 30px rgba(0,0,0,.5)}
#reflib .pb-menu[hidden]{display:none}
#reflib .pb-menu button{all:unset;cursor:pointer;padding:8px 11px;border-radius:7px;font-size:13px;color:#dad9d7}
#reflib .pb-menu button:hover{background:#2a2927}#reflib .pb-menu button.dg{color:#e8897a}#reflib .pb-menu hr{border:0;border-top:1px solid #302f2d;margin:4px 2px}
#reflib .pb-help{position:absolute;left:12px;bottom:10px;z-index:6;font:inherit;font-size:12.5px;color:#d6d5d2;background:#1c1b1a;border:1px solid #3a3937;border-radius:99px;padding:6px 12px;cursor:pointer}
#reflib .pb-help:hover{border-color:#6a6965;color:#fff}
#reflib .pb-keys{display:grid;grid-template-columns:auto 1fr;gap:9px 16px;font-size:13px;margin:6px 0 4px;align-items:center}
#reflib .pb-keys kbd{font:inherit;font-size:12px;background:#262523;border:1px solid #3a3937;border-bottom-width:2px;border-radius:6px;padding:2px 7px;white-space:nowrap;color:#efeeec}
#reflib .pb-keys span{color:#c9c8c5}
#reflib .pb-rfbar{position:absolute;z-index:30;display:flex;gap:4px;padding:4px;background:#1c1b1a;border:1px solid #3a3937;border-radius:9px;box-shadow:0 8px 22px rgba(0,0,0,.5)}
#reflib .pb-rfbar[hidden]{display:none}
#reflib .pb-rfbar button{all:unset;cursor:pointer;font-size:12px;padding:5px 9px;border-radius:6px;color:#e6e4df;white-space:nowrap}
#reflib .pb-rfbar button:hover{background:#2c2b28}#reflib .pb-rfbar button.dg{color:#e8897a}
#reflib .pb-seg{position:absolute;inset:0;z-index:45;background:rgba(8,8,7,.72);display:grid;place-items:center}
#reflib .pb-seg .bx{width:min(860px,92%);background:#171615;border:1px solid #3a3937;border-radius:14px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#reflib .pb-seg video{width:100%;display:block;background:#000;aspect-ratio:16/9;max-height:52vh}
#reflib .pb-seg .in{padding:14px 16px 16px}
#reflib .pb-seg h4{margin:0 0 10px;font-size:14px;display:flex;gap:10px;align-items:baseline}#reflib .pb-seg h4 small{font-weight:400;color:#8c8b89;font-size:12px}
#reflib .pb-seg .tl{position:relative;height:34px;border-radius:7px;background:#252422;cursor:pointer;margin:4px 0 8px;touch-action:none}
#reflib .pb-seg .tl .rg{position:absolute;top:0;bottom:0;background:rgba(239,206,120,.28);border:2px solid #efce78;border-radius:6px;box-sizing:border-box}
#reflib .pb-seg .tl .hd{position:absolute;top:-3px;bottom:-3px;width:12px;margin-left:-6px;background:#efce78;border-radius:4px;cursor:ew-resize}
#reflib .pb-seg .tl .ph{position:absolute;top:-4px;bottom:-4px;width:2px;background:#fff;pointer-events:none}
#reflib .pb-seg .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12.5px;color:#b8b6b2}
#reflib .pb-seg .row b{color:#efeeec;font-variant-numeric:tabular-nums}#reflib .pb-seg .row .gr{flex:1}
#reflib .pb-bar .nm{font-size:15px;font-weight:700;background:transparent;border:1px solid transparent;color:#efeeec;border-radius:7px;padding:5px 8px;min-width:120px;width:230px}
#reflib .pb-bar .nm:hover,#reflib .pb-bar .nm:focus{border-color:#3a3937;background:#0f0f0e;outline:none}
#reflib .pb-bar .sp{width:1px;height:20px;background:#302f2d;margin:0 4px}
#reflib .pb-bar .gr{flex:1}
#reflib .pb-bar .st{font-size:12px;color:#8c8b89;min-width:52px;text-align:right}
#reflib .pb-b{font:inherit;font-size:13px;color:#dad9d7;background:#1c1b1a;border:1px solid #302f2d;border-radius:8px;padding:6px 10px;cursor:pointer;white-space:nowrap}
#reflib .pb-b:hover{background:#262523;color:#fff}#reflib .pb-b.pri{background:#dcd6ca;color:#141413;border-color:#dcd6ca;font-weight:700}
#reflib .pb-b:disabled{opacity:.4;cursor:default}
#reflib .pb-view{position:relative;flex:1;overflow:hidden;cursor:grab;background-color:#0d0d0c;background-image:radial-gradient(#2a2927 1px,transparent 1px);touch-action:none}
#reflib .pb-view.pan{cursor:grabbing}#reflib .pb-view.mq{cursor:crosshair}
#reflib .pb-stage{position:absolute;left:0;top:0;transform-origin:0 0}
#reflib .pb-it{position:absolute;box-sizing:border-box;cursor:default;user-select:none}
#reflib .pb-it.on{outline:2px solid #e8c27a;outline-offset:2px}
#reflib .pb-it .pb-rs{position:absolute;right:-7px;bottom:-7px;width:14px;height:14px;border-radius:4px;background:#e8c27a;border:2px solid #141413;cursor:nwse-resize;display:none}
#reflib .pb-it.on .pb-rs{display:block}
#reflib .pb-it [data-f]{outline:none;white-space:pre-wrap;word-break:break-word;cursor:inherit}
#reflib .pb-it [data-f][contenteditable="true"]{cursor:text;user-select:text;background:rgba(232,194,122,.18);border-radius:4px}
#reflib .pb-it [data-f]:empty:before{content:attr(data-ph);color:#a9a69f}
#reflib .pb-it{font-family:"Pretendard","Helvetica Neue",Helvetica,Arial,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif}
#reflib .pb-it:not(.on) .cp:empty:before,#reflib .pb-it:not(.on) .se:empty:before,#reflib .pb-it:not(.on) .lb span:empty:before,#reflib .pb-it:not(.on) small:empty:before{content:""}
#reflib .pb-page{background:#fff;color:#111;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#reflib .pb-page .ph{position:relative;display:flex;align-items:flex-start;gap:44px;padding:70px 0 0 90px;height:150px;box-sizing:border-box;cursor:move;text-align:left}
#reflib .pb-page .ph>span{text-align:left}
#reflib .pb-page .ph b,#reflib .pb-page .ph em{font-size:40px;font-weight:800;font-style:normal;letter-spacing:-.01em;line-height:1}
#reflib .pb-page .ph em:before{content:"; "}
#reflib .pb-page .ph small{display:block;font-size:13px;font-weight:500;margin-top:6px}
#reflib .pb-page .ph small:not(:empty):before{content:"("}#reflib .pb-page .ph small:not(:empty):after{content:")"}
#reflib .pb-page .pt{position:absolute;left:0;top:-24px;font-size:13px;color:#8c8b89;cursor:move;white-space:nowrap}
#reflib .pb-page .pe{position:absolute;left:0;right:0;top:47%;text-align:center;font-size:19px;color:#b6b5b1;pointer-events:none;line-height:1.7}
#reflib .pb-sec{border-left:1px solid currentColor;border-right:1px solid currentColor;color:#efeeec}
#reflib .pb-sec .sh{position:relative;height:31px;cursor:move;white-space:nowrap}
#reflib .pb-sec .sh .nm{position:absolute;left:10px;bottom:8px;font-size:15px;font-weight:500;display:flex;gap:7px}
#reflib .pb-sec .sh i{position:absolute;left:0;right:12px;bottom:0;height:3px;background:currentColor}
#reflib .pb-sec .sh i:after{content:"";position:absolute;right:-13px;top:-5.5px;border-left:14px solid currentColor;border-top:7px solid transparent;border-bottom:7px solid transparent}
#reflib .pb-cut{color:#efeeec}
#reflib .pb-it.in{color:#111}
#reflib .pb-cut .lb{display:flex;gap:8px;font-size:12.5px;line-height:18px;height:18px;white-space:nowrap;overflow:hidden;padding-left:1px}
#reflib .pb-cut.hasref .lb{max-width:calc(60% - 6px)}
#reflib .pb-cut .lb b{font-weight:500;min-width:14px}#reflib .pb-cut .lb span{min-width:30px;white-space:nowrap}
#reflib .pb-cut .fr{position:relative;aspect-ratio:16/9;background:#ecebe8;border:2px solid #111;box-sizing:border-box;overflow:hidden;display:flex;align-items:center;justify-content:center}
#reflib .pb-cut .fr img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
#reflib .pb-cut .fr .sc{color:#3a3936;font-size:12px;font-weight:500;text-align:center;line-height:1.55;padding:0 9%;max-height:100%;overflow:hidden;width:100%;box-sizing:border-box}
#reflib .pb-cut .fr .sc:empty:before{color:#9a988f}
#reflib .pb-cut .rf{position:absolute;right:0;top:18px;transform:translateY(-100%);width:40%;aspect-ratio:16/9;background:#d6d5d1;border:1px solid #111;z-index:3;cursor:pointer;transition:width .15s;box-sizing:border-box}
#reflib .pb-cut .rf img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
#reflib .pb-cut .rf video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;background:#000}
#reflib .pb-cut .rf span{position:absolute;left:0;right:0;bottom:calc(100% + 2px);font-size:10px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#666}
#reflib .pb-cut .rf:hover,#reflib .pb-cut .rf.hold{width:100%;z-index:9}
#reflib .pb-cut .cp{font-size:17px;line-height:1.4;text-align:center;margin-top:10px;padding:0 6px;font-weight:400;min-height:22px}
#reflib .pb-cut .se{font-size:13px;line-height:1.4;text-align:center;color:#555;padding:0 6px;margin-top:2px;min-height:16px}
#reflib .pb-cut .mt{display:none;position:absolute;left:0;top:calc(100% + 10px);width:max(100%,300px);box-sizing:border-box;background:#1c1b1a;border:1px solid #3a3937;border-radius:8px;padding:8px 9px;color:#dad9d7;font-size:12px;line-height:1.55;z-index:8;box-shadow:0 8px 20px rgba(0,0,0,.5)}
#reflib .pb-cut.solo .mt{display:block}
#reflib .pb-cut .mt .r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#reflib .pb-cut .mt .r .gr{flex:1}
#reflib .pb-cut .mt select,#reflib .pb-cut .mt input{font:inherit;font-size:12px;border:1px solid #3a3937;background:#0f0f0e;color:#efeeec;border-radius:6px;padding:2px 4px}
#reflib .pb-cut .mt input{width:40px;text-align:right}#reflib .pb-cut .mt .pb-b{font-size:11.5px;padding:3px 7px}
#reflib .pb-cut .mt [data-f]{margin-top:7px}#reflib .pb-cut .mt p{margin:7px 0 0;color:#8c8b89;font-size:11px}
#reflib .pb-cut .mt h6{margin:9px 0 0;font-size:10.5px;color:#8c8b89;font-weight:600}#reflib .pb-cut .mt h6+[data-f]{margin-top:3px;color:#b8b6b2;font-size:11.5px}
#reflib .pb-nar{color:#efeeec}
#reflib .pb-nar h5{font-size:10px;letter-spacing:.16em;color:#999;font-weight:700;margin:0 0 11px}
#reflib .pb-nar p{font-size:14.5px;line-height:1.95;font-weight:600;white-space:pre-line;margin:0}#reflib .pb-nar p.no{color:#aaa;font-weight:500}
#reflib .pb-nar p.c2{columns:2;column-gap:22px;font-size:12px;line-height:1.72}#reflib .pb-nar p.c3{font-size:10.5px;line-height:1.6}
#reflib .pb-film{display:flex}
#reflib .pb-film span{flex:1 1 0;min-width:0;aspect-ratio:16/9;overflow:hidden;background:#0b0b0b;outline:1px solid #151515;outline-offset:-1px}
#reflib .pb-film span.e{background:#efefed;outline-color:#dcdcd8;color:#b3b2ad;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}
#reflib .pb-text [data-f],#reflib .pb-cut .cp,#reflib .pb-cut .sc,#reflib .pb-nar p{word-break:keep-all;overflow-wrap:anywhere}
#reflib .pb-film img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
#reflib .pb-body{flex:1;display:flex;min-height:0}
#reflib .pb-side{width:340px;flex:none;border-left:1px solid #262523;background:#141413;display:none;flex-direction:column;min-height:0}
#reflib .pb.side .pb-side{display:flex}
#reflib .pb-st{display:flex;border-bottom:1px solid #262523;flex:none}
#reflib .pb-st>b{flex:1;font-size:13px;color:#efeeec;padding:11px 14px;font-weight:600}
#reflib .pb-st button{flex:1;font:inherit;font-size:13px;background:none;border:0;border-bottom:2px solid transparent;color:#a3a2a0;padding:10px 6px;cursor:pointer}
#reflib .pb-st button.on{color:#efeeec;border-bottom-color:#dcd6ca}#reflib .pb-st button.x{flex:none;width:38px}
#reflib .pb-sb{flex:1;overflow:auto;padding:12px;min-height:0}
#reflib .pb-sb .q{width:100%;box-sizing:border-box;font:inherit;font-size:13px;background:#0f0f0e;color:#efeeec;border:1px solid #3a3937;border-radius:8px;padding:7px 10px;margin-bottom:10px}
#reflib .pb-tip{font-size:12px;color:#8c8b89;line-height:1.6;margin:0 0 10px}
#reflib .pb-own{width:100%;margin:0 0 12px;padding:8px}
#reflib .pb-lib{display:grid;grid-template-columns:1fr 1fr;gap:8px}#reflib .pb-mo{display:grid;grid-template-columns:1fr;gap:10px}
#reflib .pb-mo .tv{position:relative;aspect-ratio:16/9;background:#222;overflow:hidden}#reflib .pb-mo .tv img,#reflib .pb-mo .tv video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
#reflib .pb-mo .tv em{position:absolute;left:6px;bottom:5px;z-index:2;font-style:normal;font-size:11px;background:rgba(0,0,0,.66);color:#fff;border-radius:4px;padding:1px 5px}
#reflib .pb-mo .ac{display:flex;gap:6px;padding:0 7px 8px}#reflib .pb-mo .ac .pb-b{font-size:12px;padding:4px 9px}
#reflib .pb.picking .pb-view,#reflib .pb.picking .pb-cut{cursor:copy}
#reflib .pb-pick{display:none;position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:20;background:#e8c27a;color:#141413;border-radius:10px;padding:8px 10px 8px 14px;font-size:13px;box-shadow:0 6px 20px rgba(0,0,0,.5);white-space:nowrap;align-items:center;gap:10px}
#reflib .pb.picking .pb-pick{display:flex}#reflib .pb-pick .pb-b{font-size:12px;padding:4px 9px}
#reflib .pb-it.flash{animation:pbfl 1.2s ease-out}@keyframes pbfl{0%,40%{box-shadow:0 0 0 6px #e8c27a}100%{box-shadow:0 0 0 0 rgba(232,194,122,0)}}
#reflib .pb-play{position:absolute;right:16px;bottom:16px;width:min(560px,60%);background:#0f0f0e;border:1px solid #3a3937;border-radius:10px;overflow:hidden;z-index:25;box-shadow:0 12px 34px rgba(0,0,0,.6)}
#reflib .pb.side .pb-play{right:356px}
#reflib .pb-play video{width:100%;display:block;background:#000;aspect-ratio:16/9}
#reflib .pb-play .pi{display:flex;align-items:center;gap:8px;padding:7px 9px;font-size:12px;color:#b8b6b2}#reflib .pb-play .pi b{color:#efeeec;font-weight:600}#reflib .pb-play .gr{flex:1}#reflib .pb-play .pb-b{font-size:12px;padding:4px 8px}
#reflib .pb-body{position:relative}
#reflib .pb-lib button,#reflib .pb-mo>div{font:inherit;text-align:left;background:#0f0f0e;border:1px solid #302f2d;border-radius:8px;padding:0;overflow:hidden;color:#dad9d7;cursor:pointer}
#reflib .pb-mo>div{cursor:grab}#reflib .pb-lib button:hover,#reflib .pb-mo>div:hover{border-color:#e8c27a}
#reflib .pb-lib img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#222;pointer-events:none}#reflib .pb-mo img{pointer-events:none}
#reflib .pb-lib span,#reflib .pb-mo span{display:block;font-size:11.5px;padding:5px 7px;line-height:1.38;max-height:4.2em;overflow:hidden}
#reflib .pb-lib i{font-style:normal;font-size:10px;color:#e8c27a;margin-right:4px}
#reflib .pb-back{font:inherit;font-size:12.5px;background:none;border:0;color:#a3a2a0;cursor:pointer;padding:0 0 8px}
#reflib .pb-ex{display:flex;flex-direction:column;gap:6px;margin-top:4px}
#reflib .pb-ex button{font:inherit;font-size:12px;text-align:left;background:#0f0f0e;border:1px solid #302f2d;border-radius:8px;color:#b8b6b2;padding:7px 9px;cursor:pointer}
#reflib .pb-ex button:hover{border-color:#dcd6ca;color:#efeeec}
#reflib .pb-note{background:#e9d48a;color:#2a2618;border-radius:6px;box-shadow:0 5px 14px rgba(0,0,0,.35);padding:12px;font-size:13.5px;line-height:1.55;overflow:hidden}
#reflib .pb-note.c1{background:#b9d3e6}#reflib .pb-note.c2{background:#c9dfb0}#reflib .pb-note.c3{background:#e6bfc9}#reflib .pb-note.c4{background:#e4e1d9}
#reflib .pb-text{color:#efeeec;line-height:1.25;padding:2px 0}
#reflib .pb-text.mut,#reflib .pb-text.mut.in{color:#888}
#reflib .pb-img{border-radius:6px;overflow:hidden;box-shadow:0 5px 14px rgba(0,0,0,.4);background:#000}
#reflib .pb-img img{display:block;width:100%;pointer-events:none}
#reflib .pb-img.cv{border-radius:0;box-shadow:none}#reflib .pb-img.cv img{height:100%;object-fit:cover}
#reflib .pb-img em{position:absolute;left:6px;bottom:6px;font-style:normal;font-size:11px;background:rgba(0,0,0,.65);color:#fff;padding:2px 6px;border-radius:5px}
#reflib .pb-mq{position:absolute;border:1px solid #e8c27a;background:rgba(232,194,122,.12);pointer-events:none}

#reflib .pb-zoom{position:absolute;right:12px;bottom:10px;display:flex;gap:4px;align-items:center}
#reflib .pb-zoom span{font-size:12px;color:#a3a2a0;min-width:42px;text-align:center}
#reflib .pb-start{max-width:860px;margin:0 auto;padding:44px 24px}
#reflib .pb-start h2{font-size:22px;margin:0 0 8px}#reflib .pb-start>p{color:#a3a2a0;font-size:14px;line-height:1.7;margin:0 0 22px}
#reflib .pb-start{max-width:980px;padding:38px 28px 60px}#reflib .pb-start h2{font-size:26px;margin:0 0 6px;letter-spacing:-.01em}
#reflib .pb-start>p.ld{color:#c9c8c5;font-size:15px;line-height:1.65;margin:0 0 24px}
#reflib .pb-hero{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0;background:#171716;border:1px solid #3a3937;border-radius:14px;overflow:hidden;margin:0 0 30px;cursor:pointer;text-align:left;font:inherit;color:#efeeec;padding:0;width:100%}
#reflib .pb-hero:hover{border-color:#dcd6ca}#reflib .pb-hero:disabled{opacity:.7;cursor:progress}
#reflib .pb-hero .pv{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;gap:2px;background:#0b0b0a;aspect-ratio:16/8.2}
#reflib .pb-hero .pv i{display:block;min-width:0;min-height:0;background:#000 center/cover no-repeat}#reflib .pb-hero .pv i:first-child{grid-row:1/-1}
#reflib .pb-hero .tx{padding:24px 26px;display:flex;flex-direction:column;justify-content:center;gap:10px}
#reflib .pb-hero .tx em{font-style:normal;font-size:11px;font-weight:800;letter-spacing:.14em;color:#dcd6ca}
#reflib .pb-hero .tx b{font-size:21px;line-height:1.3;letter-spacing:-.01em}#reflib .pb-hero .tx span{font-size:13.5px;color:#a3a2a0;line-height:1.65}
#reflib .pb-hero .tx u{text-decoration:none;align-self:flex-start;margin-top:6px;background:#dcd6ca;color:#141413;font-weight:800;font-size:15px;border-radius:9px;padding:11px 22px}
#reflib .pb-start>p.ld{margin-bottom:12px}#reflib .pb-not{font-size:13.5px;line-height:1.6;color:#b8b6b2;border-left:3px solid #dcd6ca;background:#1a1816;border-radius:0 8px 8px 0;padding:10px 14px;margin:0 0 22px}#reflib .pb-not b{color:#efeeec}
#reflib .pb-h3{font-size:12px;font-weight:800;letter-spacing:.12em;color:#8c8b89;margin:0 0 12px}
#reflib .pb-steps{list-style:none;margin:0 0 30px;padding:0;counter-reset:st;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#reflib .pb-steps li{counter-increment:st;background:#171716;border:1px solid #302f2d;border-radius:12px;padding:18px 18px 16px;display:flex;flex-direction:column;gap:6px}
#reflib .pb-steps li:before{content:counter(st);width:24px;height:24px;border-radius:99px;background:#dcd6ca;color:#141413;font-size:13px;font-weight:800;display:grid;place-items:center;margin-bottom:4px}
#reflib .pb-steps b{font-size:15.5px}#reflib .pb-steps b small{font-size:12px;font-weight:500;color:#8c8b89;margin-left:6px}#reflib .pb-steps span{font-size:13px;color:#a3a2a0;line-height:1.6}
#reflib .pb-steps .pb-ex{margin-top:8px}#reflib .pb-steps .pb-ex button{font-size:12.5px;line-height:1.5}
#reflib .pb-does{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0 0 26px}
#reflib .pb-does div{border:1px solid #302f2d;border-radius:12px;padding:16px 18px}#reflib .pb-does div.no{border-color:#57504a;background:#1a1816}
#reflib .pb-does h4{font-size:14px;margin:0 0 8px}#reflib .pb-does ul{margin:0;padding:0;list-style:none;display:grid;gap:5px}
#reflib .pb-does li{font-size:13px;color:#b8b6b2;line-height:1.55;padding-left:18px;position:relative}#reflib .pb-does li:before{content:"·";position:absolute;left:6px;color:#8c8b89}
#reflib .pb-does li b{color:#efeeec;font-weight:700}
#reflib .pb-alt{font-size:12.5px;color:#8c8b89;margin:0}#reflib .pb-alt button{all:unset;cursor:pointer;color:#c9c8c5;text-decoration:underline;text-underline-offset:3px}#reflib .pb-alt button:hover{color:#fff}
@container (max-width:760px){#reflib .pb-hero,#reflib .pb-steps,#reflib .pb-does{grid-template-columns:1fr}}
#reflib .pb-ways{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
#reflib .pb-way{text-align:left;font:inherit;color:#efeeec;background:#171716;border:1px solid #302f2d;border-radius:12px;padding:16px 18px;cursor:pointer}
#reflib .pb-way:hover{border-color:#dcd6ca;background:#1c1b1a}#reflib .pb-way b{display:block;font-size:15.5px;margin-bottom:5px}
#reflib .pb-way span{font-size:13px;color:#a3a2a0;line-height:1.6}#reflib .pb-way em{font-style:normal;font-size:11px;color:#141413;background:#dcd6ca;border-radius:5px;padding:1px 6px;margin-left:6px;vertical-align:2px}
#reflib .pb-modal{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:5}
#reflib .pb-box{width:min(620px,92%);max-height:88%;overflow:auto;background:#171716;border:1px solid #3a3937;border-radius:14px;padding:22px 24px}
#reflib .pb-box h3{margin:0 0 6px;font-size:18px}#reflib .pb-box p{font-size:13px;color:#a3a2a0;line-height:1.65;margin:0 0 14px}
#reflib .pb-box label{display:block;font-size:12.5px;color:#b8b6b2;margin:10px 0 4px}
#reflib .pb-box input,#reflib .pb-box textarea,#reflib .pb-box select{width:100%;box-sizing:border-box;font:inherit;font-size:14px;background:#0f0f0e;color:#efeeec;border:1px solid #3a3937;border-radius:8px;padding:8px 10px}
#reflib .pb-box .bt{display:flex;gap:8px;justify-content:flex-end;margin-top:18px}
#reflib .pb-ads{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;max-height:300px;overflow:auto}
#reflib .pb-ad{font:inherit;text-align:left;background:#0f0f0e;border:1px solid #302f2d;border-radius:9px;padding:0;overflow:hidden;color:#dad9d7;cursor:pointer}
#reflib .pb-ad.on{border-color:#e8c27a}#reflib .pb-ad img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}#reflib .pb-ad span{display:block;font-size:12px;padding:6px 8px;line-height:1.4}`;
  function css() { if (document.getElementById("pb-css")) return; const s = document.createElement("style"); s.id = "pb-css"; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- 콘티 그림체 (예시용) — conti 폴더의 콘티처럼: 거친 종이 결 · 회색 마커 음영 · 굵은 먹선 · 주요한 것에만 쨍한 색 하나 ---------- */
  const ACC = { y: "#e9df3f", c: "#7fe6ee", o: "#f2782c", p: "#f5a3c7", v: "#a58be6" };
  function sketch(parts, seed = 3) {
    const o = [], f = (v, d) => (v ? ACC[v] || v : d);
    for (const p of parts) {
      const [k, a, b, c, d, e] = p;
      if (k === "floor") o.push(`<line x1="-10" y1="${a}" x2="650" y2="${a}"/>`);
      else if (k === "rect") o.push(`<rect x="${a}" y="${b}" width="${c}" height="${d}" fill="${f(e, "rgba(60,60,60,.26)")}"/>`);
      else if (k === "line") o.push(`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`);
      else if (k === "circ") o.push(`<circle cx="${a}" cy="${b}" r="${c}" fill="${f(d, "rgba(60,60,60,.2)")}"/>`);
      else if (k === "path") o.push(`<path d="${a}" fill="${f(b, "none")}"/>`);
      else if (k === "man") { const h = c, r = h * 0.13; o.push(`<path d="M${a - h * 0.2} ${b} L${a - h * 0.17} ${b - h * 0.62} Q${a} ${b - h * 0.76} ${a + h * 0.17} ${b - h * 0.62} L${a + h * 0.2} ${b}" fill="rgba(40,40,40,.45)"/><circle cx="${a}" cy="${b - h + r}" r="${r}" fill="#ddd"/>`); }
      else if (k === "face") { o.push(`<path d="M${a - c * 1.5} ${b + c * 2.3} Q${a - c * 1.3} ${b + c * 1.15} ${a} ${b + c * 1.1} Q${a + c * 1.3} ${b + c * 1.15} ${a + c * 1.5} ${b + c * 2.3}" fill="rgba(40,40,40,.4)"/><ellipse cx="${a}" cy="${b}" rx="${c * 0.72}" ry="${c}" fill="#e8e8e8"/><path d="M${a - c * 0.72} ${b - c * 0.2} Q${a - c * 0.6} ${b - c * 1.2} ${a + c * 0.1} ${b - c * 1.02} Q${a + c * 0.8} ${b - c * 0.9} ${a + c * 0.72} ${b - c * 0.1}" fill="#333"/><path d="M${a - c * 0.36} ${b + c * 0.02} h${c * 0.2} M${a + c * 0.16} ${b + c * 0.02} h${c * 0.2} M${a - c * 0.2} ${b + c * 0.5} q${c * 0.2} ${c * 0.16} ${c * 0.4} 0"/>`); }
      else if (k === "cup") o.push(`<path d="M${a - c * 0.5} ${b - c} h${c} l${-c * 0.12} ${c} h${-c * 0.76} z" fill="#e6e6e6"/><path d="M${a + c * 0.47} ${b - c * 0.8} q${c * 0.42} ${c * 0.3} ${c * 0.06} ${c * 0.55}"/><path d="M${a - c * 0.38} ${b - c * 0.7} v${c * 0.6}" stroke="rgba(40,40,40,.35)" stroke-width="${c * 0.16}"/>`);
      else if (k === "steam") o.push(`<path d="M${a} ${b} q-10 -14 0 -28 q10 -14 0 -28 M${a + 16} ${b} q-10 -14 0 -28 q10 -14 0 -28" stroke-width="2"/>`);
      else if (k === "arrow") o.push(`<g stroke="${ACC.o}" stroke-width="5"><line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/><path d="M${c} ${d} l${(a - c) * 0.18 + (b - d) * 0.1} ${(b - d) * 0.18 - (a - c) * 0.1} M${c} ${d} l${(a - c) * 0.18 - (b - d) * 0.1} ${(b - d) * 0.18 + (a - c) * 0.1}" fill="none"/></g>`);
      else if (k === "txt") o.push(`<text x="${a}" y="${b}" font-size="${d || 26}" font-family="Georgia,serif" font-weight="700" fill="${f(e, "#111")}" stroke="none" text-anchor="middle">${E(c)}</text>`);
      else if (k === "hatch") { let s = ""; for (let x = a; x < a + c; x += 22) s += `M${x} ${b} l-30 ${d} `; o.push(`<path d="${s}" stroke="#2a2a2a" stroke-width="16" opacity=".22"/>`); }
      else if (k === "blob") o.push(`<path d="M${a} ${b + d / 2} q${c / 4} ${-d / 2} ${c / 2} 0 t${c / 2} 0" stroke="${f(e, ACC.o)}" stroke-width="${d}" opacity=".9"/>`);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs>
<filter id="w"><feTurbulence type="turbulence" baseFrequency=".03" numOctaves="2" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed}"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .55"/></feComponentTransfer></filter>
<linearGradient id="g" x1="${seed % 2}" y1="0" x2="${1 - (seed % 2)}" y2="1"><stop offset="0" stop-color="#a9a9a9"/><stop offset=".5" stop-color="#dcdcdc"/><stop offset="1" stop-color="#f3f3f3"/></linearGradient>
<radialGradient id="v" cx=".5" cy=".46" r=".78"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient></defs>
<rect width="640" height="360" fill="url(#g)"/><g fill="none" stroke="#111" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" filter="url(#w)">${o.join("")}</g>
<rect width="640" height="360" fill="url(#v)"/><rect width="640" height="360" filter="url(#n)" opacity=".6"/></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  /* ---------- 보드를 채우는 법 — 짜임은 treatcore.js (MCP 와 같이 쓴다) ---------- */
  const K = window.TREATCORE, { PW, PH, PG, U, CG, TOP, cut, T, projOf, build, fromAd, blank, mid, within } = K;
  /* 예시 — 실제로 만든 1분 필름(타운홀 becoming 클로징 필름 E안)의 콘티 38컷과 고른 톤 이미지 (12/24).
     글과 그림은 app/sample/ 에 들어 있다(scripts/make-sample.js 가 만든다). 트리트 파일은 그림을 품고 다니므로 여기서 읽어 넣는다. */
  async function sample() {
    const base = decodeURIComponent(new URL("sample/", location.href).pathname).replace(/^\/([A-Za-z]:)/, "$1");
    const rd = async (f) => new Uint8Array(await window.CG.readFile(base + f));
    const b64 = (u) => { let r = ""; for (let i = 0; i < u.length; i += 0x8000) r += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(r); };
    const pic = async (f) => (f ? "data:image/jpeg;base64," + b64(await rd("becoming/" + f)) : "");
    const S = JSON.parse(new TextDecoder().decode(await rd("becoming.json")));
    const rk = await api.sampleRefs(S.refs, base, S.F, 3), rn = Object.fromEntries((S.refs || []).map((r) => [r.k, r.name]));      // 컷 위 REF — 광고 영상과 분석을 작업실에 담고 그것을 가리킨다
    const secs = [];
    for (const g of S.acts) { const cs = []; for (const c of g.cuts) { const x = cut({ nl: c.nl, name: c.name, role: c.role, dur: c.dur, scene: c.scene, copy: c.copy, snd: c.snd, draw: c.draw, img: await pic(c.img) });
      if (c.ref && rk[c.ref.k]) x.ref = { k: rk[c.ref.k], t: c.ref.t, s: +Math.max(0, c.ref.t - 1.5).toFixed(1), e: +(c.ref.t + 1.5).toFixed(1), th: c.ref.th || "", name: rn[c.ref.k] || "", w: c.ref.label || "", r: "" };
      cs.push(x); } secs.push({ name: g.name, cuts: cs }); }
    const R = build({ name: S.name, proj: S.proj, title: S.title, tag: S.tag, one: S.one, secs, blocks: S.blocks,
      side: [{ c: 4, h: 290, text: "예시 트리트입니다\n· 실제로 만든 1분 필름의 콘티예요 — 이런 판을 내 Claude · Codex 와 이야기하면서 만듭니다\n· 컷 오른쪽 위 작은 영상이 REF 입니다. 올리면 그 구간이 재생되고, 누르면 원본과 구조 분석이 열려요\n· 컷을 끌어 옮기고, 글을 두 번 눌러 고쳐 보세요\n· 다 봤으면 왼쪽 목록의 ✕ 로 지워도 됩니다" },
        { c: 2, h: 210, text: "에이전트에게 이렇게 말해 보세요\n· 이 트리트를 읽고 30초 판으로 줄여 줘\n· 내 REF 에서 컷마다 어울리는 장면을 찾아 올려 줘\n· 그림이 없는 컷에 콘티 그림을 만들어 넣어 줘" }] });
    /* 톤 — 예전 기획처럼 쪽마다 빈틈없는 모자이크(쪽 폭 가득, 쪽 바닥까지). 3장: 큰 그림 + 둘 / 4장: 큰 그림 + 셋 / 5장: 위 둘 + 아래 셋.
       마지막 쪽은 키 비주얼 띠(쪽 폭 가득)와 그 위의 한 줄. */
    const it = R.board.items, step = PH + PG, nar = it.find((x) => x.t === "nar"); if (nar) { nar.x = 786; nar.w = 440; }
    const t1 = it.find((x) => x.t === "page" && x.text === "TONE"), extra = S.tone.length;                       // 톤 쪽이 모두 extra+1 장 (모자이크 extra + 키 비주얼 1)
    it.forEach((x) => { if (x.x < PW && x.y >= t1.y + step) x.y += step * extra; });                 // TREATMENT 쪽들을 그만큼 아래로
    const box = async (x0, y0, x1, y1, f) => it.push({ id: K.uid(), t: "img", x: Math.round(x0), y: Math.round(y0), w: Math.round(x1) - Math.round(x0), h: Math.round(y1) - Math.round(y0), img: await pic(f), cap: "" });
    const pages = [t1]; for (let i = 1; i <= extra; i++) { const p = { id: K.uid(), t: "page", x: 0, y: t1.y + step * i, w: PW, h: PH, head: t1.head, text: "TONE", sub: "" }; it.splice(it.indexOf(pages[i - 1]) + 1, 0, p); pages.push(p); }
    for (let i = 0; i < S.tone.length; i++) { const g = S.tone[i], p = pages[i], im = g.imgs, n = im.length, f = !!g.flip; p.sub = g.sub;
      const H = { 3: 656, 4: 675, 5: 694 }[n] || 640, y0 = p.y + PH - H, y1 = p.y + PH;
      if (n === 3 || n === 4) { const hw = PW * (n === 3 ? 66.3 / 99.6 : 75 / 99.6), hx0 = f ? PW - hw : 0, sx0 = f ? 0 : hw, sx1 = f ? PW - hw : PW, m = n - 1;
        await box(hx0, y0, hx0 + hw, y1, im[0]); for (let j = 0; j < m; j++) await box(sx0, y0 + H * j / m, sx1, y0 + H * (j + 1) / m, im[j + 1]); }
      else if (n === 5) { const ym = y0 + H * 26 / 43; for (let j = 0; j < 2; j++) await box(PW * j / 2, y0, PW * (j + 1) / 2, ym, im[j]); for (let j = 0; j < 3; j++) await box(PW * j / 3, ym, PW * (j + 1) / 3, y1, im[j + 2]); }
      else for (let j = 0; j < n; j++) await box(PW * j / n, y0, PW * (j + 1) / n, y1, im[j]); }
    { const p = pages[extra]; p.sub = "키 비주얼"; const ar = S.key.cells.map((c) => (c.length > 1 ? 16 / 9 / c.length : 16 / 9)), sum = ar.reduce((a, b) => a + b, 0), H = PW / sum, y0 = p.y + 330; let x = 0;
      for (let i = 0; i < S.key.cells.length; i++) { const c = S.key.cells[i], w = H * ar[i]; for (let j = 0; j < c.length; j++) await box(x, y0 + H * j / c.length, x + w, y0 + H * (j + 1) / c.length, c[j]); x += w; }
      it.push(T({ x: Math.round(H * ar[0] * 0.07), y: Math.round(y0 + H / 2 - 48), w: 520, fs: 37, lh: 1.22, col: "#fff", text: S.key.text })); }
    return R;
  }

  /* ---------- 그리기 ---------- */
  const it = (id) => B.items.find((x) => x.id === id);
  const no2 = (n) => String(n).padStart(2, "0"), tc = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const BOX = (x) => x.t === "page" || x.t === "sec";            // 안에 든 것을 데리고 다니는 것
  let PGS = [], PE = new Set();
  const onPage = (x) => x.t !== "page" && x.t !== "note" && x.t !== "img" && PGS.some((p) => x.x + x.w / 2 > p.x && x.x + x.w / 2 < p.x + p.w && x.y + 8 > p.y && x.y + 8 < p.y + p.h);
  const cutsNow = () => B.items.filter((x) => x.t === "cut").sort((a, b) => a.no - b.no);
  const narHTML = () => { const c = cutsNow().map((x) => x.copy).filter(Boolean), n = c.join("\n").split("\n").length;      // 줄이 많으면 두 단으로 — 쪽 밖으로 넘치지 않게 (12/24)
    return `<h5>NARRATION</h5>` + (c.length ? `<p${n > 46 ? ' class="c2 c3"' : n > 18 ? ' class="c2"' : ""}>${E(c.join("\n"))}</p>` : `<p class="no">컷에 카피를 적으면 여기에 순서대로 모입니다</p>`); };
  const filmHTML = () => cutsNow().map((x) => x.img ? `<span><img src="${x.img}"></span>` : `<span class="e">${no2(x.no)}</span>`).join("");      // 그림이 아직 없는 컷은 번호만
  function itemHTML(x) {
    const cls = (sel.has(x.id) ? " on" + (sel.size === 1 ? " solo" : "") : "") + (onPage(x) ? " in" : ""), pos = `left:${x.x}px;top:${x.y}px;width:${x.w}px;`;
    const rs = `<i class="pb-rs" data-rs></i>`;
    if (x.t === "cut") return `<div class="pb-it pb-cut${x.ref ? " hasref" : ""}${cls}" data-id="${x.id}" style="${pos}">
      <div class="lb"><b data-f="nl" data-ph="번호">${E(x.nl || no2(x.no))}</b><span data-f="name" data-ph="컷 이름">${E(x.name || "")}</span></div>
      <div class="fr" data-pic>${x.img ? `<img src="${x.img}">` : `<div class="sc" data-f="scene" data-ph="두 번 눌러 장면을 적거나, 콘티 그림을 붙여 넣으세요 (Ctrl+V)">${E(x.scene)}</div>`}</div>
      ${x.ref ? `<div class="rf" data-ref title="${E(x.ref.name)} — 올리면 그 구간이 재생되고, 누르면 오른쪽 창에 원본이 열려요">${x.ref.th ? `<img src="${x.ref.th}">` : ""}<span>${E(x.ref.w || x.ref.name)}</span></div>` : ""}
      <div class="cp" data-f="copy" data-ph="카피 · 내레이션">${E(x.copy)}</div><div class="se" data-f="snd" data-ph="Se) 음악 · 효과음">${E(x.snd)}</div>
      <div class="mt"><div class="r"><select data-k="role" title="이 컷이 맡은 역할">${ROLES.map((r) => `<option${r === x.role ? " selected" : ""}>${r}</option>`).join("")}</select><input data-k="dur" value="${x.dur}" title="길이(초)"><span>초</span><span class="gr"></span>${x.img ? `<button class="pb-b" data-noimg title="그림을 빼고 장면 글을 보입니다">그림 빼기</button>` : ""}${x.ref ? `<button class="pb-b" data-noref title="컷 위의 REF 를 뗍니다">REF 떼기</button>` : ""}</div>${x.img ? `<div data-f="scene" data-ph="장면 설명 — 두 번 눌러 적기">${E(x.scene)}</div>` : ""}<h6>그림 설명 (영어 · 그림을 만들 때 씀 · 두 번 눌러 고치기)</h6><div data-f="draw" data-ph="what is in the frame, composition, camera">${E(x.draw || "")}</div>${x.ref ? `<p>REF · ${E(x.ref.name)} ${tc(x.ref.s != null ? +x.ref.s : +x.ref.t || 0)}${x.ref.w ? " — " + E(x.ref.w) : ""}</p>` : ""}</div>${rs}</div>`;
    if (x.t === "page") return `<div class="pb-it pb-page${cls}" data-id="${x.id}" style="${pos}height:${x.h}px"><div class="pt" data-grab>${E(x.text || "쪽")}${x.sub ? " · " + E(x.sub) : ""}</div><div class="ph" data-grab><b data-f="head" data-ph="프로젝트 이름">${E(x.head || "")}</b><span><em data-f="text" data-ph="쪽 이름">${E(x.text || "")}</em><small data-f="sub" data-ph="덧붙임">${E(x.sub || "")}</small></span></div>${PE.has(x.id) ? `<div class="pe">${x.text === "TONE" ? "톤앤무드 — 분위기 그림을 끌어 놓거나 붙여 넣으세요 (Ctrl+V)<br>오른쪽 [내 REF] 에서 장면을 눌러 가져와도 됩니다" : "빈 쪽 — 컷 · 글 · 그림을 끌어다 놓으세요"}</div>` : ""}${rs}</div>`;
    if (x.t === "sec") return `<div class="pb-it pb-sec${cls}" data-id="${x.id}" style="${pos}height:${x.h}px"><div class="sh" data-grab><span class="nm"><b>#</b><span data-f="text" data-ph="막 이름">${E(x.text)}</span></span><i></i></div>${rs}</div>`;
    if (x.t === "nar") return `<div class="pb-it pb-nar${cls}" data-id="${x.id}" style="${pos}">${narHTML()}${rs}</div>`;
    if (x.t === "film") return `<div class="pb-it pb-film${cls}" data-id="${x.id}" style="${pos}">${filmHTML()}${rs}</div>`;
    if (x.t === "note") return `<div class="pb-it pb-note c${x.c || 0}${cls}" data-id="${x.id}" style="${pos}height:${x.h}px"><div data-f="text" data-ph="메모">${E(x.text)}</div>${rs}</div>`;
    if (x.t === "text") return `<div class="pb-it pb-text${x.mut || x.sub ? " mut" : ""}${cls}" data-id="${x.id}" style="${pos}font-size:${x.fs || 28}px;font-weight:${x.wt || (x.sub ? 500 : 800)};${x.col ? `color:${E(x.col)};text-shadow:0 0 22px rgba(0,0,0,.55);` : ""}${x.lh ? `line-height:${x.lh};` : ""}${x.ls ? "letter-spacing:.14em;" : ""}"><div data-f="text" data-ph="글">${E(x.text)}</div>${rs}</div>`;
    return `<div class="pb-it pb-img${x.h ? " cv" : ""}${cls}" data-id="${x.id}" style="${pos}${x.h ? `height:${x.h}px` : ""}"><img src="${x.img}">${x.cap ? `<em>${E(x.cap)}</em>` : ""}${rs}</div>`;
  }
  const order = (x) => x.t === "page" ? 0 : x.t === "sec" ? 1 : 2;
  function draw() { PGS = B.items.filter((x) => x.t === "page");
    PE = new Set(PGS.filter((p) => !B.items.some((i) => i.t !== "page" && i.x + (i.w || 0) / 2 > p.x && i.x + (i.w || 0) / 2 < p.x + p.w && i.y + 20 > p.y && i.y + 20 < p.y + p.h)).map((p) => p.id));
    stage.innerHTML = [...B.items].sort((a, b) => order(a) - order(b)).map(itemHTML).join(""); applyView(); bar(); }
  function markSel() { stage.querySelectorAll(".pb-it").forEach((d) => { const on = sel.has(d.dataset.id); d.classList.toggle("on", on); d.classList.toggle("solo", on && sel.size === 1); }); }
  function tone() { PGS = B.items.filter((x) => x.t === "page"); stage.querySelectorAll(".pb-it").forEach((d) => { const i = it(d.dataset.id); if (i) d.classList.toggle("in", onPage(i)); }); }
  function derive() { for (const x of B.items) { if (x.t !== "nar" && x.t !== "film") continue; const d = stage.querySelector(`[data-id="${x.id}"]`); if (d) d.innerHTML = (x.t === "nar" ? narHTML() : filmHTML()) + `<i class="pb-rs" data-rs></i>`; } }
  function applyView() { const v = B.view; stage.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
    const vw = host.querySelector(".pb-view"); vw.style.backgroundSize = `${24 * v.z}px ${24 * v.z}px`; vw.style.backgroundPosition = `${v.x}px ${v.y}px`;
    const z = host.querySelector(".pb-zoom span"); if (z) z.textContent = Math.round(v.z * 100) + "%"; }
  function bar() { const q = (s) => host.querySelector(s); q("[data-pb=undo]").disabled = !undo.length; q("[data-pb=redo]").disabled = !redo.length;
    const cuts = B.items.filter((x) => x.t === "cut"), sec = cuts.reduce((s, c) => s + (+c.dur || 0), 0);
    q(".pb-sum").textContent = cuts.length ? `컷 ${cuts.length}개 · ${Math.round(sec * 10) / 10}초` : ""; }
  function fit() { const vw = host.querySelector(".pb-view"), W = vw.clientWidth, H = vw.clientHeight; if (!B.items.length || !W) { B.view = { x: 60, y: 80, z: 1 }; return applyView(); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const el of stage.children) { const x = it(el.dataset.id); if (!x) continue; x0 = Math.min(x0, x.x); y0 = Math.min(y0, x.y - (x.t === "page" ? 28 : 0)); x1 = Math.max(x1, x.x + el.offsetWidth); y1 = Math.max(y1, x.y + el.offsetHeight); }
    const z = Math.max(0.15, Math.min(1.2, Math.min((W - 80) / (x1 - x0), (H - 80) / (y1 - y0))));
    B.view = { z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: Math.max(40, (H - (y1 - y0) * z) / 2) - y0 * z }; applyView(); }

  function fitTo(id) { const p = it(id), vw = host && host.querySelector(".pb-view"); if (!p || !vw) return;          // 한 쪽을 화면에 꽉 차게
    const z = Math.min(vw.clientWidth / (p.w + 80), vw.clientHeight / ((p.h || p.w * 9 / 16) + 70)); B.view = { z, x: (vw.clientWidth - p.w * z) / 2 - p.x * z, y: 36 - p.y * z }; applyView(); }
  function fitW() { const vw = host.querySelector(".pb-view"), W = vw.clientWidth, pg = B.items.filter((x) => x.t === "page"); if (!pg.length || !W) return fit();       // 처음엔 쪽 폭에 맞춰 맨 위 쪽부터
    const x0 = Math.min(...pg.map((p) => p.x)), x1 = Math.max(...pg.map((p) => p.x + p.w)), y0 = Math.min(...pg.map((p) => p.y)) - 28, z = Math.max(0.15, Math.min(1.4, (W - 64) / (x1 - x0)));
    B.view = { z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: 34 - y0 * z }; applyView(); }

  /* ---------- 바꾸고 · 되돌리고 · 저장 ---------- */
  const snap = () => JSON.stringify(B.items);
  function mark() { undo.push(snap()); if (undo.length > 80) undo.shift(); redo = []; }
  function changed() { clearTimeout(saveT); const st = host && host.querySelector(".pb-bar .sv"); if (st) st.textContent = "저장 중…";
    saveT = setTimeout(async () => { saveT = 0; try { await api.save(); if (st) st.textContent = "저장됨"; } catch (e) { if (st) st.textContent = "저장 실패"; } }, 500); bar(); }
  function back(from, to) { if (!from.length) return; to.push(snap()); B.items = JSON.parse(from.pop()); sel.clear(); draw(); changed(); }
  const world = (e) => { const r = host.querySelector(".pb-view").getBoundingClientRect(), v = B.view; return { x: (e.clientX - r.left - v.x) / v.z, y: (e.clientY - r.top - v.y) / v.z }; };
  const center = () => { const vw = host.querySelector(".pb-view"), v = B.view; return { x: (vw.clientWidth / 2 - v.x) / v.z, y: (vw.clientHeight / 2 - v.y) / v.z }; };
  function add(x, at) { mark(); const c = at || center(); x.x = Math.round(c.x - (x.w || 200) / 2); x.y = Math.round(c.y - 80); B.items.push(x); sel = new Set([x.id]); draw(); changed(); return x; }
  function shrink(src, max = 1100) { return new Promise((res) => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.86)); }; im.onerror = () => res(""); im.src = src; }); }
  const readBlob = (b) => new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => res(""); f.readAsDataURL(b); });
  async function putImage(blob, at, onto) {
    const url = await shrink(await readBlob(blob)); if (!url) return api.say("그림을 읽지 못했습니다");
    const tgt = onto || (sel.size === 1 && it([...sel][0]));
    if (tgt && tgt.t === "cut") { mark(); tgt.img = url; draw(); changed(); }
    else add({ id: uid(), t: "img", w: 360, img: url }, at);
  }
  function arrange() {                              // 막 안의 컷을 놓인 순서(왼쪽 → 오른쪽)대로 가지런히 붙인다. 막 밖의 컷은 번호 순서로 다섯 장씩
    const cuts = B.items.filter((x) => x.t === "cut"); if (!cuts.length) return; mark(); const used = new Set();
    for (const s of B.items.filter((x) => x.t === "sec")) { const cs = cuts.filter((c) => !used.has(c.id) && within(c, s)).sort((a, b) => a.x - b.x || a.no - b.no); if (!cs.length) continue;
      let x = s.x; for (const c of cs) { c.x = x; c.y = s.y + TOP; x += c.w + CG; used.add(c.id); } s.w = x - CG - s.x; s.h = Math.max(...cs.map((c) => TOP + Math.round(c.w * 9 / 16) + 76)); }
    const rest = cuts.filter((c) => !used.has(c.id)).sort((a, b) => a.no - b.no);
    if (rest.length) { const x0 = Math.min(...rest.map((c) => c.x)), y0 = Math.min(...rest.map((c) => c.y)); rest.forEach((c, i) => { c.w = U; c.x = x0 + (i % 5) * (U + CG); c.y = y0 + Math.floor(i / 5) * (Math.round(U * 9 / 16) + 110); }); }
    draw(); changed();
  }
  function renumber() {                             // 놓인 자리(위 → 아래, 왼쪽 → 오른쪽) 순서로 번호를 다시 매긴다. 같은 막 안의 컷은 같은 줄로 본다
    if (!B.items.some((x) => x.t === "cut")) return; mark(); renumberRaw(); draw(); changed();
  }
  const renumberRaw = () => K.renumber(B.items);

  /* ---------- 손으로 다루기 ---------- */
  function editing() { const a = document.activeElement; return a && host.contains(a) && (a.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(a.tagName)); }
  function down(e) {
    const vw = e.currentTarget, t = e.target;
    if (t.closest(".pb-modal")) return;
    if (t.closest("select,input,[contenteditable=true],.pb-zoom,.pb-pick,.pb-help,.pb-rfbar,.pb-seg,[data-noimg],[data-noref]")) return;
    if (PICK) { const c = t.closest(".pb-cut"), x = c && it(c.dataset.id); if (x) { const p = PICK; unpick(); attach(p.k, p.m, x); } else unpick(); e.preventDefault(); return; }
    host.focus({ preventScroll: true });
    let el = t.closest(".pb-it");
    if (el && /pb-(page|sec)/.test(el.className) && !t.closest("[data-grab],[data-rs]")) el = null;      // 쪽 · 막은 머리글만 잡힌다 — 흰 바닥은 빈 곳처럼 끌어 이동
    if (e.button === 1 || e.button === 2 || space || (!el && !e.shiftKey)) {          // 빈 곳을 끌면 판이 움직인다
      if (!el && e.button === 0 && !space && sel.size) { sel.clear(); draw(); }
      const v0 = { ...B.view }, sx = e.clientX, sy = e.clientY; vw.classList.add("pan"); vw.setPointerCapture(e.pointerId);
      const mv = (m) => { B.view.x = v0.x + m.clientX - sx; B.view.y = v0.y + m.clientY - sy; applyView(); };
      const up = () => { vw.classList.remove("pan"); vw.removeEventListener("pointermove", mv); vw.removeEventListener("pointerup", up); changed(); };
      vw.addEventListener("pointermove", mv); vw.addEventListener("pointerup", up); e.preventDefault(); return;
    }
    if (!el) {                                        // Shift 를 누르고 빈 곳을 끌면 여러 개를 고른다
      const a = world(e), box = document.createElement("div"); box.className = "pb-mq"; stage.appendChild(box); vw.setPointerCapture(e.pointerId);
      const mv = (m) => { const b = world(m), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y); Object.assign(box.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
        sel = new Set(B.items.filter((i) => { const d = stage.querySelector(`[data-id="${i.id}"]`); if (!d) return false; const W = d.offsetWidth, H = d.offsetHeight;
          return BOX(i) ? i.x >= x && i.x + W <= x + w && i.y >= y && i.y + H <= y + h : i.x < x + w && i.x + W > x && i.y < y + h && i.y + H > y; }).map((i) => i.id));
        markSel(); };
      const up = () => { box.remove(); vw.removeEventListener("pointermove", mv); vw.removeEventListener("pointerup", up); };
      vw.addEventListener("pointermove", mv); vw.addEventListener("pointerup", up); return;
    }
    const id = el.dataset.id, x = it(id);
    if (e.shiftKey) { sel.has(id) ? sel.delete(id) : sel.add(id); } else if (!sel.has(id)) sel = new Set([id]);
    markSel();
    const a = world(e), before = snap(); let moved = false; vw.setPointerCapture(e.pointerId);
    if (t.closest("[data-rs]")) {                     // 귀퉁이를 끌어 크기를 바꾼다
      const w0 = x.w, h0 = x.h || el.offsetHeight, f0 = x.fs || 28;
      const mv = (m) => { const b = world(m); moved = true; x.w = Math.max(x.t === "cut" ? 110 : 80, Math.round(w0 + b.x - a.x));
        if (x.t === "note" || BOX(x)) x.h = Math.max(60, Math.round(h0 + b.y - a.y)); if (x.t === "text") x.fs = Math.max(12, Math.round(f0 * x.w / w0)); if (x.t === "img" && x.h) x.h = Math.round(h0 * x.w / w0);
        el.style.width = x.w + "px"; if (x.h) el.style.height = x.h + "px"; if (x.t === "text") el.style.fontSize = x.fs + "px"; };
      const up = () => { vw.removeEventListener("pointermove", mv); vw.removeEventListener("pointerup", up); if (moved) { undo.push(before); redo = []; tone(); changed(); } };
      vw.addEventListener("pointermove", mv); vw.addEventListener("pointerup", up); e.preventDefault(); return;
    }
    let ids = [...sel];                               // 쪽 · 막을 옮기면 그 안에 든 것도 같이 간다
    for (const s of ids.map(it).filter((i) => i && BOX(i))) for (const i of B.items) { if (i.t === "page" || ids.includes(i.id) || (s.t === "sec" && i.t === "sec")) continue; const d = stage.querySelector(`[data-id="${i.id}"]`), cx = i.x + (d ? d.offsetWidth : i.w) / 2, cy = i.y + (d ? d.offsetHeight : 100) / 2; if (cx > s.x && cx < s.x + s.w && cy > s.y && cy < s.y + s.h) ids.push(i.id); }
    const start = ids.map((i) => { const o = it(i); return [o, o.x, o.y, stage.querySelector(`[data-id="${i}"]`)]; });
    const mv = (m) => { const b = world(m), dx = b.x - a.x, dy = b.y - a.y; if (!moved && Math.hypot(dx, dy) * B.view.z < 3) return; moved = true;
      for (const [o, x0, y0, d] of start) { o.x = Math.round(x0 + dx); o.y = Math.round(y0 + dy); if (d) { d.style.left = o.x + "px"; d.style.top = o.y + "px"; } } };
    const up = () => { vw.removeEventListener("pointermove", mv); vw.removeEventListener("pointerup", up);
      if (moved) { undo.push(before); redo = []; tone(); changed(); }
      else if ((t.closest("[data-ref]") || x.t === "img") && x.ref) openRef(x.ref); };
    vw.addEventListener("pointermove", mv); vw.addEventListener("pointerup", up);
  }
  function dbl(e) { const f = e.target.closest("[data-f]"); if (!f) return; f.contentEditable = "true"; f.focus();
    const r = document.createRange(); r.selectNodeContents(f); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  function blur(e) { const f = e.target; if (!f.dataset || !f.dataset.f || f.contentEditable !== "true") return; f.contentEditable = "false";
    const x = it(f.closest(".pb-it").dataset.id), v = f.innerText.replace(/\n+$/, ""); if (x && f.dataset.f === "nl" && (v === no2(x.no) || !v)) { if (x.nl) { mark(); x.nl = ""; changed(); } f.textContent = no2(x.no); return; }
    if (x && (x[f.dataset.f] || "") !== v) { mark(); x[f.dataset.f] = v; changed(); if (x.t === "cut") derive(); if (x.t === "page") { const pt = f.closest(".pb-it").querySelector(".pt"); if (pt) pt.textContent = (x.text || "쪽") + (x.sub ? " · " + x.sub : ""); } } if (!v) f.textContent = ""; }
  function change(e) { const k = e.target.dataset.k; if (!k) return; const x = it(e.target.closest(".pb-it").dataset.id); if (!x) return; mark();
    x[k] = k === "dur" ? Math.max(0, parseFloat(e.target.value) || 0) : e.target.value; if (k === "dur") e.target.value = x.dur; changed(); }
  function wheel(e) { if (e.target.closest(".pb-modal")) return; e.preventDefault(); const v = B.view;      // 휠 = 위아래로 넘기기, Ctrl+휠(터치패드 벌리기) = 확대
    if (!(e.ctrlKey || e.metaKey)) { if (e.shiftKey) v.x -= e.deltaY || e.deltaX; else { v.x -= e.deltaX; v.y -= e.deltaY; } applyView(); return changed(); }
    const r = e.currentTarget.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, z = Math.max(0.1, Math.min(3, v.z * Math.exp(-e.deltaY * 0.0028)));
    v.x = mx - (mx - v.x) * z / v.z; v.y = my - (my - v.y) * z / v.z; v.z = z; applyView(); changed(); }
  function key(e) {
    if (e.key === "Escape" && (PICK || host.querySelector(".pb-play")) && !editing()) { if (PICK) unpick(); else closePlay(); e.preventDefault(); e.stopPropagation(); return; }
    if (host.querySelector(".pb-seg")) { if (e.key === "Escape") { const sg = host.querySelector(".pb-seg"); const vv = sg.querySelector("video"); try { vv.pause(); } catch (x) {} sg.remove(); e.stopPropagation(); } return; }
    if (host.querySelector(".pb-modal")) { if (e.key === "Escape") { host.querySelector(".pb-modal").remove(); e.stopPropagation(); } return; }
    if (editing()) { if (e.key === "Escape") document.activeElement.blur(); return; }
    if (!host.contains(document.activeElement) && document.activeElement !== document.body) return;
    const c = e.ctrlKey || e.metaKey, k = /^Key[A-Z]$/.test(e.code || "") ? e.code.slice(3).toLowerCase() : String(e.key || "").toLowerCase(); let hit = true;   // 한글 입력 상태에서도 되게 자판 자리로 본다
    if (e.key === " ") space = true;
    else if ((e.key === "Delete" || e.key === "Backspace") && sel.size) { mark(); B.items = B.items.filter((x) => !sel.has(x.id)); sel.clear(); draw(); changed(); }
    else if (c && k === "z") back(e.shiftKey ? redo : undo, e.shiftKey ? undo : redo);
    else if (c && k === "y") back(redo, undo);
    else if (c && k === "a") { sel = new Set(B.items.map((x) => x.id)); draw(); }
    else if (c && k === "c" && sel.size) clip = B.items.filter((x) => sel.has(x.id)).map((x) => JSON.parse(JSON.stringify(x)));
    else if (c && k === "d" && sel.size) dup(B.items.filter((x) => sel.has(x.id)));
    else if (e.key === "Escape") { sel.clear(); draw(); }
    else if (/^Arrow/.test(e.key) && sel.size) { mark(); const d = e.shiftKey ? 10 : 1, dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0, dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0; for (const id of sel) { const x = it(id); x.x += dx; x.y += dy; } draw(); changed(); }
    else hit = false;
    if (hit) { e.preventDefault(); e.stopPropagation(); }
  }
  function dup(arr) { if (!arr.length) return; mark(); const n = arr.map((x) => ({ ...JSON.parse(JSON.stringify(x)), id: uid(), x: x.x + 30, y: x.y + 30 }));
    const mx = Math.max(0, ...B.items.filter((x) => x.t === "cut").map((x) => x.no)); let k = 1; n.forEach((x) => { if (x.t === "cut") x.no = mx + k++; });
    B.items.push(...n); sel = new Set(n.map((x) => x.id)); draw(); changed(); }
  function paste(e) { if (editing() || host.querySelector(".pb-modal")) return; const f = [...(e.clipboardData && e.clipboardData.items || [])].find((i) => i.type.startsWith("image/"));
    if (f) { e.preventDefault(); e.stopPropagation(); putImage(f.getAsFile()); } else if (clip.length) { e.preventDefault(); dup(clip); } }
  function drop(e) { const rj = e.dataTransfer && e.dataTransfer.getData("text/x-pbref");
    if (rj) { e.preventDefault(); e.stopPropagation(); let m = null; try { m = JSON.parse(rj); } catch (x) {} if (!m) return; const el = e.target.closest(".pb-it"), onto = el && it(el.dataset.id);
      unpick(); return attach(m.k, { t: m.t, s: m.s != null ? m.s : Math.max(0, m.t - 1.5), e: m.e != null ? m.e : m.t + 1.5, l: m.l, th: m.th }, onto && onto.t === "cut" ? onto : null, world(e)); }
    const fs = [...(e.dataTransfer && e.dataTransfer.files || [])].filter((f) => /^image\//.test(f.type)); if (!fs.length) return;
    e.preventDefault(); e.stopPropagation(); const el = e.target.closest(".pb-it"), onto = el && it(el.dataset.id), at = world(e); fs.forEach((f, i) => putImage(f, { x: at.x + i * 30, y: at.y + i * 30 }, onto && onto.t === "cut" ? onto : null)); }

  /* ---------- 오른쪽 칸: 내 REF ---------- */
  let SIDE = false, LQ = "", LK = "", PICK = null;
  const libOf = (k) => api.lib("").find((x) => x.k === k);
  const tcs = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  function side(on) { SIDE = on == null ? !SIDE : !!on; try { localStorage.setItem("pb_side", SIDE ? "ref" : ""); } catch (e) {} host.classList.toggle("side", SIDE); if (!SIDE) unpick(); drawSide(); }
  function drawSide() {
    const el = host.querySelector(".pb-side"); if (!el) return; if (!SIDE) { el.innerHTML = ""; return; }
    let h = `<div class="pb-st"><b>내 REF</b><button data-sd="x" class="x" title="닫기">✕</button></div><div class="pb-sb">`;
    if (!LK) { const L = api.lib(LQ);
      h += `<input class="q" placeholder="찾기 — 브랜드 · 내용 · 태그" value="${E(LQ)}"><p class="pb-tip">모아 둔 영상 ${api.lib("").length}편. 하나를 누르면 그 안의 장면이 나와요.</p>` +
        (L.length ? `<div class="pb-lib">${L.slice(0, 150).map((r) => `<button data-lk="${E(r.k)}">${r.th ? `<img loading="lazy" src="${E(r.th)}">` : `<img>`}<span>${r.ad ? "<i>분석</i>" : ""}${E(r.name)}</span></button>`).join("")}</div>` : `<p class="pb-tip">맞는 영상이 없어요.</p>`);
    } else { const r = libOf(LK), M = api.moments(LK);
      h += `<button class="pb-back" data-lk="">← 목록</button><p class="pb-tip"><b style="color:#efeeec">${E(r ? r.name : "")}</b><br>장면에 마우스를 올리면 그 구간만 재생돼요. <b>[컷 위에]</b>를 누르고 콘티의 컷을 누르면 그 컷 위에 REF 로 올라갑니다. 컷 위로 끌어다 놓아도 돼요.</p>` +
        `<button class="pb-b pb-own" data-own title="영상 전체에서 원하는 시작 · 끝을 직접 골라 컷 위에 올립니다">✂ 구간 직접 고르기</button>` +
        `<div class="pb-mo">${M.map((m, i) => `<div draggable="true" data-mo="${i}"><div class="tv">${m.th ? `<img src="${E(m.th)}">` : `<img data-need="${i}">`}<em>${tcs(m.s)}–${tcs(m.e)}</em></div><span>${E(m.l)}</span>
          <div class="ac"><button class="pb-b pri" data-put="${i}">컷 위에</button><button class="pb-b" data-tone="${i}" title="TONE 쪽에 그림으로 놓아요">톤 쪽에</button></div></div>`).join("")}</div>`;
      setTimeout(() => fillThumbs(LK, M), 0);
    }
    el.innerHTML = h + `</div>`;
    const q = el.querySelector(".q"); if (q) q.addEventListener("input", () => { LQ = q.value; const p = q.selectionStart; drawSide(); const n = host.querySelector(".pb-side .q"); if (n) { n.focus(); n.setSelectionRange(p, p); } });
  }
  async function fillThumbs(k, M) { for (let i = 0; i < M.length; i++) { if (M[i].th) continue; const th = await api.frame(k, M[i].t); if (LK !== k || !SIDE) return; M[i].th = th;
      const im = host.querySelector(`.pb-side img[data-need="${i}"]`); if (im && th) im.src = th; } }
  /* 장면 위에 올리면 그 구간만 되풀이 재생 */
  function hoverPlay(tv, k, m) { if (tv.querySelector("video")) return; const src = api.src(k); if (!src) return;
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = src;
    v.addEventListener("loadedmetadata", () => { v.currentTime = m.s; v.play().catch(() => {}); });
    v.addEventListener("timeupdate", () => { if (v.currentTime >= m.e - 0.05 || v.currentTime < m.s - 0.5) v.currentTime = m.s; });
    tv.appendChild(v); }
  function hoverStop(tv) { const v = tv && tv.querySelector("video"); if (v) { try { v.pause(); } catch (e) {} v.removeAttribute("src"); v.load(); v.remove(); } }
  const refOf = (k, m) => ({ k, t: +(+m.t).toFixed(1), s: +(+m.s).toFixed(1), e: +(+m.e).toFixed(1), th: m.th || "", name: (libOf(k) || {}).name || k, w: m.l || "", r: "" });
  async function attach(k, m, onto, at) {        // 한 장면을 컷 위 REF 로, 또는 보드 위 그림으로
    if (!m.th) m.th = await api.frame(k, m.t);
    mark();
    if (onto && onto.t === "cut") { onto.ref = refOf(k, m); sel = new Set([onto.id]); draw(); flash(onto.id); api.say(`${onto.nl || no2(onto.no)} 위에 REF 를 올렸어요`); }
    else { const n = { id: uid(), t: "img", x: Math.round(at.x), y: Math.round(at.y), w: 340, img: m.th, cap: `${refOf(k, m).name} ${tcs(m.s)}`, ref: refOf(k, m) }; B.items.push(n); sel = new Set([n.id]); draw(); }
    changed();
  }
  function toTone(k, m) { PGS = B.items.filter((x) => x.t === "page"); const pg = PGS.find((p) => p.text === "TONE") || PGS[0]; if (!pg) return attach(k, m, null, center());
    const at = K.placeOnPage(B.items, pg, 340); attach(k, m, null, at).then(() => { api.say("TONE 쪽에 놓았어요"); const vw = host.querySelector(".pb-view"); B.view.y = vw.clientHeight / 2 - (pg.y + pg.h / 2) * B.view.z; B.view.x = vw.clientWidth / 2 - (pg.x + pg.w / 2) * B.view.z; applyView(); }); }
  function pick(k, m) {
    const s = sel.size === 1 && it([...sel][0]); if (s && s.t === "cut") return attach(k, m, s);
    PICK = { k, m }; host.classList.add("picking"); const b = host.querySelector(".pb-pick"); if (b) b.innerHTML = `<b>${E((libOf(k) || {}).name || "")} ${tcs(m.s)}–${tcs(m.e)}</b> — 이 REF 를 올릴 컷을 누르세요 <button class="pb-b" data-unpick>그만 (Esc)</button>`;
  }
  function unpick() { PICK = null; if (host) host.classList.remove("picking"); }
  function flash(id) { const d = stage.querySelector(`[data-id="${id}"]`); if (!d) return; d.classList.add("flash"); setTimeout(() => d.classList.remove("flash"), 1300); }
  function sideClick(e) {
    const t = e.target;
    if (t.closest("[data-sd]")) return side(false);
    const lk = t.closest("[data-lk]"); if (lk) { LK = lk.dataset.lk; drawSide(); host.querySelector(".pb-sb").scrollTop = 0; return; }
    const M = LK ? api.moments(LK) : [], grab = (i) => { const m = M[+i], im = host.querySelector(`.pb-side [data-mo="${i}"] img`); if (im && im.src.startsWith("data:")) m.th = im.src; return m; };
    if (t.closest("[data-own]")) { const k = LK, D0 = +((libOf(k) || {}).dur) || 6; return segEdit(k, { s: 0, e: Math.min(3, D0) }, "올릴 구간 고르기", async (s, e2) => { const th = await api.frame(k, s + 0.2); pick(k, { t: s, s, e: e2, l: "직접 고른 구간", th }); }); }
    const tn = t.closest("[data-tone]"); if (tn) return toTone(LK, grab(tn.dataset.tone));
    const mo = t.closest("[data-mo]"); if (mo) return pick(LK, grab(mo.dataset.mo));
  }
  function sideDrag(e) { const mo = e.target.closest("[data-mo]"); if (!mo) return; const m = api.moments(LK)[+mo.dataset.mo], im = mo.querySelector("img");
    e.dataTransfer.setData("text/x-pbref", JSON.stringify({ k: LK, t: m.t, s: m.s, e: m.e, l: m.l, th: im && im.src.startsWith("data:") ? im.src : m.th || "" })); e.dataTransfer.effectAllowed = "copy"; }

  /* ---------- 컷 위 REF — 올리면 그 구간을 그 자리에서 재생, 누르면 오른쪽 보기 창에 원본을 그 순간으로 ---------- */
  const segOf = (r) => { const s = r.s != null && r.e > r.s ? +r.s : Math.max(0, (+r.t || 0) - 1.5); return { s, e: r.s != null && r.e > r.s ? +r.e : s + 3 }; };
  function openRef(r) { hoverStop(host.querySelector(".pb-cut .rf video") && host.querySelector(".pb-cut .rf video").parentNode); api.openAd(r.k, segOf(r).s); }
  let docBound = false, rfT = 0, rfHeld = null;
  function refOver(e) { const rf = e.target.closest(".pb-cut .rf"); if (!rf) return; clearTimeout(rfT); const id = rf.closest(".pb-it").dataset.id, x = it(id); if (!x || !x.ref) return;
    if (rfHeld && rfHeld !== rf) rfEnd();
    if (!rf.querySelector("video")) hoverPlay(rf, x.ref.k, segOf(x.ref)); rfShow(rf, id); }
  function refOut(e) { const rf = e.target.closest(".pb-cut .rf"); if (!rf || rf.contains(e.relatedTarget)) return;
    if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".pb-rfbar")) return;      // 단추 줄로 건너가는 중 — 영상은 그대로 둔다
    clearTimeout(rfT); rfT = setTimeout(rfEnd, 320); }
  /* 컷 위 REF 에 올리면 단추 줄(구간 조절 · 원본 열기 · 떼기)이 뜬다 (보드 크기와 상관없이 같은 크기로).
     ★ REF 는 올리면 컷 폭만큼 위로 커진다. 예전에는 커지기 '전' 자리를 재서 단추 줄을 놓는 바람에, 커진 영상 한가운데를 단추 줄이 가렸다 (12/24).
       이제는 다 커진 뒤의 자리를 셈해서, 영상과 그 위 이름표를 가리지 않게 바로 위 바깥에 놓는다. 위에 자리가 없으면(화면 맨 위) 영상 아래에 놓는다.
       단추 줄에 마우스를 올려 둔 동안에도 영상은 커진 채 계속 재생된다. */
  function rfShow(rf, id) { const bar = host.querySelector(".pb-rfbar"), vw = host.querySelector(".pb-view"), cutEl = rf.closest(".pb-it"); if (!bar || !vw || !cutEl) return;
    bar.dataset.id = id; bar.hidden = false; rfHeld = rf; rf.classList.add("hold");
    const c = cutEl.getBoundingClientRect(), v = vw.getBoundingClientRect(), k = c.width / (cutEl.offsetWidth || c.width || 1);
    const bottom = c.top + 18 * k, top = bottom - c.width * 9 / 16, bw = bar.offsetWidth, bh = bar.offsetHeight;
    let y = top - 16 * k - bh - 2;                                   // 커진 영상 + 이름표 한 줄 위
    if (y - v.top < 4) y = bottom + 6;                               // 위에 자리가 없으면 영상 아래로
    bar.style.left = Math.max(4, Math.min(v.width - bw - 4, c.right - v.left - bw)) + "px"; bar.style.top = Math.max(4, Math.min(v.height - bh - 4, y - v.top)) + "px"; }
  function rfHide() { const bar = host && host.querySelector(".pb-rfbar"); if (bar) bar.hidden = true; if (rfHeld) { rfHeld.classList.remove("hold"); rfHeld = null; } }
  function rfEnd() { clearTimeout(rfT); if (rfHeld) hoverStop(rfHeld); rfHide(); }
  function rfAct(e) { const b = e.target.closest("[data-rf]"), bar = host.querySelector(".pb-rfbar"), x = bar && it(bar.dataset.id); if (!b || !x || !x.ref) return; rfHide();
    host.querySelectorAll(".pb-cut .rf video").forEach((v) => hoverStop(v.parentNode));
    if (b.dataset.rf === "del") { mark(); x.ref = null; draw(); changed(); api.say("REF 를 뗐어요 — 되돌리려면 Ctrl+Z"); }
    else if (b.dataset.rf === "open") openRef(x.ref);
    else segEdit(x.ref.k, segOf(x.ref), `${x.nl || no2(x.no)} 컷 위 REF`, async (s, e2) => { const th = await api.frame(x.ref.k, s + Math.min(0.3, (e2 - s) / 2)); mark();
      x.ref = { ...x.ref, s: +s.toFixed(1), e: +e2.toFixed(1), t: +s.toFixed(1), th: th || x.ref.th }; draw(); flash(x.id); changed(); api.say(`구간을 ${tcs(s)}–${tcs(e2)} 로 바꿨어요`); }); }
  /* ---------- 구간 고르기 — 영상 전체 위에서 시작 · 끝 손잡이를 끈다 ---------- */
  function segEdit(k, seg, title, onSave) {
    const src = api.src(k); if (!src) return api.say("이 REF 의 영상 파일을 찾지 못했어요");
    host.querySelectorAll(".pb-seg").forEach((o) => o.remove());
    const o = document.createElement("div"); o.className = "pb-seg";
    o.innerHTML = `<div class="bx"><video src="${E(src)}" playsinline></video><div class="in"><h4>${E(title)}<small>${E((libOf(k) || {}).name || "")}</small></h4>
      <div class="tl"><div class="rg"></div><div class="hd" data-h="s"></div><div class="hd" data-h="e"></div><div class="ph"></div></div>
      <div class="row"><span>시작 <b class="ts"></b></span><span>끝 <b class="te"></b></span><span>길이 <b class="tn"></b></span><span class="gr"></span>
        <button class="pb-b" data-g="s" title="지금 보이는 곳을 시작으로">지금을 시작으로</button><button class="pb-b" data-g="e" title="지금 보이는 곳을 끝으로">지금을 끝으로</button><button class="pb-b" data-g="snd">소리</button></div>
      <div class="row" style="margin-top:12px"><span>노란 손잡이를 끌거나, 막대를 눌러 그 자리로 간 뒤 [지금을 시작으로 · 끝으로] 를 누르세요. 고른 구간이 되풀이 재생돼요.</span><span class="gr"></span><button class="pb-b" data-g="x">그만</button><button class="pb-b pri" data-g="ok">이 구간으로</button></div></div></div>`;
    host.querySelector(".pb-body").appendChild(o);
    const v = o.querySelector("video"), tl = o.querySelector(".tl"); v.muted = true; let D = +((libOf(k) || {}).dur) || 0, S = +seg.s || 0, Ee = +seg.e || S + 3;
    const fix = () => { if (!D) return; S = Math.max(0, Math.min(S, D - 0.2)); Ee = Math.max(S + 0.2, Math.min(Ee, D)); };
    const paint = () => { if (!D) return; const pc = (t) => (t / D * 100) + "%"; o.querySelector(".rg").style.left = pc(S); o.querySelector(".rg").style.width = ((Ee - S) / D * 100) + "%";
      o.querySelector('[data-h="s"]').style.left = pc(S); o.querySelector('[data-h="e"]').style.left = pc(Ee); o.querySelector(".ph").style.left = pc(v.currentTime || 0);
      o.querySelector(".ts").textContent = tcs(S) + "." + Math.floor((S % 1) * 10); o.querySelector(".te").textContent = tcs(Ee) + "." + Math.floor((Ee % 1) * 10); o.querySelector(".tn").textContent = (Ee - S).toFixed(1) + "초"; };
    v.addEventListener("loadedmetadata", () => { D = v.duration || D; fix(); v.currentTime = S; v.play().catch(() => {}); paint(); });
    v.addEventListener("timeupdate", () => { if (!o.dataset.free && (v.currentTime >= Ee - 0.04 || v.currentTime < S - 0.3)) v.currentTime = S; paint(); });
    const at = (ev) => { const b = tl.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)) * D; };
    tl.addEventListener("pointerdown", (ev) => { if (!D) return; ev.preventDefault(); const h = ev.target.closest("[data-h]"); tl.setPointerCapture(ev.pointerId);
      if (!h) { o.dataset.free = "1"; v.currentTime = at(ev); paint(); const up0 = () => { tl.removeEventListener("pointerup", up0); }; tl.addEventListener("pointerup", up0); return; }
      const mv = (m) => { const t = at(m); if (h.dataset.h === "s") S = Math.min(t, Ee - 0.2); else Ee = Math.max(t, S + 0.2); fix(); v.currentTime = h.dataset.h === "s" ? S : Math.max(S, Ee - 0.5); paint(); };
      const up = () => { tl.removeEventListener("pointermove", mv); tl.removeEventListener("pointerup", up); delete o.dataset.free; v.currentTime = S; v.play().catch(() => {}); };
      tl.addEventListener("pointermove", mv); tl.addEventListener("pointerup", up); });
    const close = () => { try { v.pause(); } catch (e) {} v.removeAttribute("src"); v.load(); o.remove(); };
    o.addEventListener("click", (ev) => { const g = ev.target.closest("[data-g]"); if (ev.target === o) return close(); if (!g) return; const k2 = g.dataset.g, now = v.currentTime || 0;
      if (k2 === "s") { S = Math.min(now, Ee - 0.2); delete o.dataset.free; fix(); paint(); } else if (k2 === "e") { Ee = Math.max(now, S + 0.2); delete o.dataset.free; fix(); v.currentTime = S; paint(); }
      else if (k2 === "snd") { v.muted = !v.muted; g.classList.toggle("pri", !v.muted); } else if (k2 === "x") close(); else if (k2 === "ok") { close(); onSave(S, Ee); } });
    o.tabIndex = -1; o.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); close(); } }); setTimeout(() => o.focus(), 0);
  }
  /* ---------- (예전) REF 구간 재생 창 ---------- */
  function playRef(r) {
    const src = api.src(r.k); if (!src) return api.say("이 REF 의 영상 파일을 찾지 못했어요");
    const s = r.s != null && r.e > r.s ? +r.s : Math.max(0, (+r.t || 0) - 1.5), e = r.s != null && r.e > r.s ? +r.e : s + 3;
    let p = host.querySelector(".pb-play"); if (p) closePlay();
    p = document.createElement("div"); p.className = "pb-play";
    p.innerHTML = `<video src="${E(src)}" playsinline></video><div class="pi"><b>${E(r.name || (libOf(r.k) || {}).name || "")}</b><span>${tcs(s)}–${tcs(e)}${r.w ? " · " + E(r.w) : ""}</span><span class="gr"></span>
      <button class="pb-b" data-snd title="소리 켜기 · 끄기">소리</button><button class="pb-b" data-full title="작업실 보기 창에서 영상 전체를 엽니다">전체 보기</button><button class="pb-b" data-x title="닫기 (Esc)">✕</button></div>`;
    host.querySelector(".pb-body").appendChild(p);
    const v = p.querySelector("video"); v.muted = localStorage.getItem("pb_snd") !== "1";
    p.querySelector("[data-snd]").classList.toggle("pri", !v.muted);
    v.addEventListener("loadedmetadata", () => { v.currentTime = s; v.play().catch(() => {}); });
    v.addEventListener("timeupdate", () => { if (v.currentTime >= e - 0.05 || v.currentTime < s - 0.5) v.currentTime = s; });
    p.addEventListener("click", (x) => { if (x.target.closest("[data-x]")) return closePlay(); if (x.target.closest("[data-full]")) { closePlay(); return api.openAd(r.k, s); }
      if (x.target.closest("[data-snd]")) { v.muted = !v.muted; try { localStorage.setItem("pb_snd", v.muted ? "0" : "1"); } catch (_) {} x.target.closest("[data-snd]").classList.toggle("pri", !v.muted); } });
  }
  function closePlay() { const p = host && host.querySelector(".pb-play"); if (!p) return false; const v = p.querySelector("video"); try { v.pause(); } catch (e) {} v.removeAttribute("src"); v.load(); p.remove(); return true; }

  /* ---------- Claude · Codex 가 MCP 로 고친 것이 들어온다 ---------- */
  function external(p) {
    if (!B || !P || !p || p.id !== P.id || !p.board) return false;
    const a = snap(), b = JSON.stringify(p.board.items || []); if (a === b && P.name === p.name) return false;
    undo.push(a); if (undo.length > 80) undo.shift(); redo = [];
    const keepSel = new Set([...sel].filter((id) => p.board.items.some((x) => x.id === id)));
    B.items = p.board.items; P.name = p.name; P.one = p.one; P.updated = p.updated; sel = keepSel;
    const nm = host.querySelector(".pb-bar .nm"); if (nm && document.activeElement !== nm) nm.value = P.name;
    draw(); bar(); (p.touched || []).forEach(flash);
    const st = host.querySelector(".pb-bar .sv"); if (st) st.textContent = "Claude · Codex 가 고침";
    return true;
  }
  const dirty = () => !!saveT;

  function mcpDialog() {
    const i = api.mcp() || {};
    const m = modal(`<h3>Claude · Codex 와 같이 짜기</h3>
      <p>트리트는 내 Claude 나 Codex(ChatGPT) 에서 이야기하며 짭니다. 그쪽에서 <b>reftown</b> MCP 로 이 트리트를 읽고 고치면, 켜 둔 Reftown 화면에 바로 나타나요. 마음에 안 들면 여기서 Ctrl+Z 로 되돌리면 됩니다. 스킬 · 다른 플러그인(이미지 만들기 등)도 그쪽에서 같이 쓸 수 있어요.</p>
      <label>이렇게 말해 보세요</label>
      <div class="pb-ex">${["Reftown 에 열린 트리트를 읽고, 막 구성을 먼저 제안해 줘", "내 REF 에서 컷마다 어울리는 장면을 찾아 컷 위에 올려 줘", "03 컷 카피를 다른 안 세 개로 메모에 적어 줘", "컷마다 콘티 그림을 만들어서 트리트에 넣어 줘"].map((x) => `<button data-cp="${E(x)}">${E(x)}</button>`).join("")}</div>
      <label>처음 한 번 — 연결하기 (터미널에 붙여 넣기)</label>
      ${i.ok ? `<div class="pb-ex"><button data-cp="${E(i.claude)}"><b>Claude Code</b><br>${E(i.claude)}</button><button data-cp="${E(i.codex)}"><b>Codex</b><br>${E(i.codex)}</button></div><p>누르면 복사돼요. 연결한 뒤에는 Claude · Codex 를 새로 열어야 도구가 보입니다.</p>` : `<p>이 컴퓨터에서 MCP 서버 파일을 찾지 못했어요.</p>`}
      <div class="bt"><button class="pb-b" data-x>닫기</button></div>`);
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) return m.remove(); const c = e.target.closest("[data-cp]"); if (c) copyText(c.dataset.cp); });
  }
  function copyText(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => api.say("복사했어요"), () => { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); api.say("복사했어요"); }); }

  /* ---------- 창 ---------- */
  function modal(html) { const m = document.createElement("div"); m.className = "pb-modal"; m.innerHTML = `<div class="pb-box">${html}</div>`; host.appendChild(m);
    m.addEventListener("pointerdown", (e) => { if (e.target === m) m.remove(); }); return m; }
  const adList = (pick) => `<div class="pb-ads">${api.ads().map((a) => `<button class="pb-ad${a.k === pick ? " on" : ""}" data-k="${E(a.k)}">${a.beats[0] && a.beats[0].th ? `<img src="${a.beats[0].th}">` : ""}<span><b>${E(a.brand || a.title)}</b><br>${E(a.og || a.fl || "")}</span></button>`).join("")}</div>`;
  function pickAd(title, desc, done) {
    if (!api.ads().length) return api.say("먼저 [2 광고 구조 분석]에서 영상을 하나 분석해 주세요");
    const m = modal(`<h3>${title}</h3><p>${desc}</p>${adList("")}<div class="bt"><button class="pb-b" data-x>닫기</button></div>`);
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) return m.remove(); const b = e.target.closest(".pb-ad"); if (b) { m.remove(); done(api.ads().find((a) => a.k === b.dataset.k)); } });
  }
  /* ---------- 화면 ---------- */
  /* 시작 화면 (12/24) — 트리트는 내 Claude · Codex 와 이야기하면서 만드는 것이라, 고를 것을 늘어놓지 않고 그 순서(연결 → 말하기 → 다듬기)만 보여 준다.
     눌러 볼 것은 [예시 먼저 보기] 하나. 빈 트리트 · 구조 옮겨 오기는 아래 작은 글로만 둔다(에이전트에게 말해도 된다). */
  const SAY = ["Reftown 에 새 트리트 만들어 줘 — ○○ 30초 광고야", "이 링크 받아서 구조 분석하고, 그 구조로 트리트 짜 줘", "내 REF 에서 컷마다 어울리는 장면을 찾아 컷 위에 올려 줘"];
  function startHTML() { const i = api.mcp() || {}, pv = ["c05", "t01", "t09"].map((f) => `<i style="background-image:url('sample/becoming/${f}.jpg')"></i>`).join("");
    return `<div class="pb-start"><h2>트리트</h2><p class="ld">내 Claude · Codex 와 이야기하면서 짜는 <b>콘티 보드</b>입니다. 컷마다 내가 모은 REF 영상이 올라가고, 에이전트가 고치면 이 화면에 바로 나타납니다.</p>
      <p class="pb-not"><b>콘티 그림을 그려 주는 앱이 아닙니다.</b> 그림은 내 Claude · Codex 가 이미지 도구로 만들어 넣거나, 내가 만든 것을 붙여 넣습니다. Reftown 은 REF 를 컷 위에 올리고 판을 정리해 보여 줍니다.</p>
      <button class="pb-hero" data-way="sample"><div class="pv">${pv}</div><div class="tx"><em>예시</em><b>먼저 예시부터 보세요</b><span>실제로 만든 1분 필름의 트리트입니다. 콘티 38컷, 톤 20장, 컷 위에 올린 REF 영상 19개 — REF 를 누르면 그 광고의 구조 분석까지 열립니다.</span><u>예시 열기</u></div></button>
      <h3 class="pb-h3">이렇게 씁니다</h3>
      <ol class="pb-steps">
        <li><b>연결하기<small>처음 한 번만</small></b><span>명령을 복사해 터미널에 붙여 넣고, Claude · Codex 를 새로 엽니다.</span>${i.ok ? `<div class="pb-ex"><button data-cp="${E(i.claude)}" title="${E(i.claude)}">Claude Code 용 명령 복사</button><button data-cp="${E(i.codex)}" title="${E(i.codex)}">Codex 용 명령 복사</button></div>` : `<span>이 컴퓨터에서 MCP 서버 파일을 찾지 못했어요.</span>`}</li>
        <li><b>말하기</b><span>내 Claude · Codex 에 이렇게 말해 보세요. 누르면 복사됩니다.</span><div class="pb-ex">${SAY.map((x) => `<button data-cp="${E(x)}">${E(x)}</button>`).join("")}</div></li>
        <li><b>여기서 다듬기</b><span>만들어진 트리트가 이 화면에 열립니다. 컷을 끌어 옮기고 글을 두 번 눌러 고칩니다. 에이전트가 고친 것은 Ctrl+Z 로 되돌립니다.</span></li>
      </ol>
      <div class="pb-does">
        <div><h4>Reftown 이 하는 일</h4><ul><li>내가 모은 <b>REF 영상을 컷 위에 올리고</b>, 그 구간만 재생합니다</li><li>컷 · 카피 · 소리 · 막을 <b>한 판에 정리</b>해 보여 줍니다</li><li>에이전트가 고친 것을 <b>바로 화면에 반영</b>합니다</li></ul></div>
        <div class="no"><h4>Reftown 은 콘티 그림을 그리지 않습니다</h4><ul><li>그림을 만드는 기능은 <b>이 앱에 없습니다</b></li><li>그림은 <b>내 Claude · Codex 가 이미지 도구로 만들어</b> 넣거나, 내가 만든 것을 컷에 붙여 넣습니다 (Ctrl+V)</li><li>그림이 없어도 장면 글과 REF 만으로 트리트가 됩니다</li></ul></div>
      </div>
      <p class="pb-alt">직접 시작하려면 — <button data-way="blank">빈 트리트</button> · <button data-way="ad">분석한 광고의 구조 옮겨 오기</button></p></div>`; }
  function start(el) { el.innerHTML = `<div class="pb" tabindex="0" style="overflow:auto;container-type:inline-size">${startHTML()}</div>`; host = el.firstElementChild;
    const make = async (p) => { p.id = "p" + Date.now().toString(36); await api.create(p); };
    host.addEventListener("click", (e) => { const cp = e.target.closest("[data-cp]"); if (cp) return copyText(cp.dataset.cp);
      const w = e.target.closest("[data-way]"); if (!w) return; const k = w.dataset.way;
      if (k === "sample") { const u = w.querySelector("u"); w.disabled = true; u.textContent = "예시를 여는 중… (REF 영상을 작업실에 담고 있어요)"; sample().then(make).catch((x) => { w.disabled = false; u.textContent = "예시 열기"; api.say("예시를 열지 못했어요 — " + (x && x.message || x)); }); }
      else if (k === "blank") make(blank());
      else if (k === "ad") pickAd("구조를 옮겨 올 광고", "고른 광고의 장면 단계가 컷으로 깔립니다.", (a) => make(fromAd(a))); }); }

  function mount(el, a) {
    mounts++; css(); api = a; P = api.plan(); sel.clear(); undo = []; redo = []; clip = clip || [];
    if (!P || !P.board) return start(el);
    B = P.board; B.items = B.items || [];
    el.innerHTML = `<div class="pb" tabindex="0">
      <div class="pb-bar"><input class="nm" value="${E(P.name)}" title="트리트 이름">
        <span class="sp"></span><button class="pb-b pri" data-pb="cut">＋ 컷</button>
        <span class="wide"><button class="pb-b" data-pb="note">＋ 메모</button><button class="pb-b" data-pb="text">＋ 글</button><button class="pb-b" data-pb="sec" title="# 막 이름 ──▶ 줄. 그 안에 컷을 놓습니다">＋ 막</button><button class="pb-b" data-pb="page" title="흰 16:9 쪽을 맨 아래에 더합니다">＋ 쪽</button></span>
        <button class="pb-b narrow" data-pbm="add" title="메모 · 글 · 막 · 쪽">＋ 더하기 ▾</button>
        <span class="sp"></span><button class="pb-b ic" data-pb="undo" title="되돌리기 (Ctrl+Z)">↶</button><button class="pb-b ic" data-pb="redo" title="다시 하기 (Ctrl+Shift+Z)">↷</button>
        <span class="wide"><button class="pb-b" data-pb="arr" title="막 안의 컷을 놓인 순서대로 가지런히 붙입니다">줄 맞추기</button><button class="pb-b" data-pb="num" title="놓인 자리 순서대로 번호를 다시 매깁니다">번호 다시</button></span>
        <span class="gr"></span><span class="pb-sum st" style="min-width:0"></span><button class="pb-b" data-pb="sref" title="내가 모은 REF 를 컷 위에 올립니다">내 REF</button><button class="pb-b wide2" data-pb="mcp" title="내 Claude · Codex 에서 이 트리트를 같이 짜는 법">Claude · Codex 로 짜는 법</button><span class="st sv">저장됨</span>
        <button class="pb-b ic" data-pbm="more" title="더 보기 — 사용법 · 정리 · 지우기">⋯</button><div class="pb-menu" hidden></div></div>
      <div class="pb-body"><div class="pb-view"><div class="pb-stage"></div>
        <div class="pb-pick"></div><button class="pb-help" data-pb="help" title="마우스 · 키보드로 하는 법">⌨ 사용법</button><div class="pb-rfbar" hidden><button data-rf="seg" title="이 REF 의 시작 · 끝을 다시 고릅니다">✂ 구간 조절</button><button data-rf="open" title="오른쪽 창에 원본을 엽니다">원본 열기</button><button data-rf="del" class="dg" title="컷에서 이 REF 를 뗍니다">떼기</button></div>
        <div class="pb-zoom"><button class="pb-b" data-pb="zo">－</button><span></span><button class="pb-b" data-pb="zi">＋</button><button class="pb-b" data-pb="fit">전체 보기</button></div></div><aside class="pb-side"></aside></div></div>`;
    host = el.firstElementChild; stage = host.querySelector(".pb-stage"); const vw = host.querySelector(".pb-view");
    const first = !B.view; if (first) B.view = { x: 60, y: 80, z: 1 };
    draw(); if (first) requestAnimationFrame(() => { fitW(); });
    vw.addEventListener("click", (e) => { const b = e.target.closest("[data-noimg],[data-noref]"); if (!b) return; const x = it(b.closest(".pb-it").dataset.id); if (!x) return;
      mark(); if (b.dataset.noimg != null) x.img = ""; else x.ref = null; draw(); changed(); });
    const sd = host.querySelector(".pb-side"); sd.addEventListener("click", sideClick); sd.addEventListener("dragstart", sideDrag);
    sd.addEventListener("pointerover", (e) => { const tv = e.target.closest(".pb-mo .tv"); if (!tv) return; const mo = tv.closest("[data-mo]"); hoverPlay(tv, LK, api.moments(LK)[+mo.dataset.mo]); });
    sd.addEventListener("pointerout", (e) => { const tv = e.target.closest(".pb-mo .tv"); if (tv && !tv.contains(e.relatedTarget)) hoverStop(tv); });
    host.querySelector(".pb-pick").addEventListener("click", (e) => { if (e.target.closest("[data-unpick]")) unpick(); });
    SIDE = false; LK = ""; PICK = null; let s0 = ""; try { s0 = localStorage.getItem("pb_side") || ""; } catch (e) {} if (s0) side(true);
    vw.addEventListener("pointerover", refOver); vw.addEventListener("pointerout", refOut);
    vw.addEventListener("pointerdown", down); vw.addEventListener("dblclick", dbl); vw.addEventListener("wheel", wheel, { passive: false });
    vw.addEventListener("contextmenu", (e) => e.preventDefault());
    vw.addEventListener("focusout", blur); vw.addEventListener("change", change);
    vw.addEventListener("dragover", (e) => { const ty = [...(e.dataTransfer.types || [])]; if (ty.includes("Files") || ty.includes("text/x-pbref")) { e.preventDefault(); e.stopPropagation(); } }); vw.addEventListener("drop", drop);
    /* 키 · 붙여 넣기는 작업실(reflib.js)이 먼저 받아 PLANBOARD.key / keyup / paste 로 넘겨준다 */
    host.querySelector(".nm").addEventListener("change", (e) => { P.name = e.target.value.trim() || "새 트리트"; e.target.value = P.name; api.save().then(() => api.renamed()); });
    host.querySelector(".pb-bar").addEventListener("click", click); host.querySelector(".pb-zoom").addEventListener("click", click); host.querySelector(".pb-help").addEventListener("click", click);
    host.querySelector(".pb-rfbar").addEventListener("click", rfAct); host.querySelector(".pb-rfbar").addEventListener("pointerenter", () => clearTimeout(rfT));
    host.querySelector(".pb-rfbar").addEventListener("pointerleave", (e) => { if (rfHeld && e.relatedTarget && rfHeld.contains(e.relatedTarget)) return; clearTimeout(rfT); rfT = setTimeout(rfEnd, 220); });
    if (!docBound) { docBound = true; document.addEventListener("pointerdown", (e) => { const m = host && host.isConnected && host.querySelector(".pb-menu"); if (m && !m.hidden && !e.target.closest(".pb-menu,[data-pbm]")) m.hidden = true; }, true); }
    host.focus({ preventScroll: true });
  }
  function zoomBy(f) { const vw = host.querySelector(".pb-view"), v = B.view, mx = vw.clientWidth / 2, my = vw.clientHeight / 2, z = Math.max(0.1, Math.min(3, v.z * f)); v.x = mx - (mx - v.x) * z / v.z; v.y = my - (my - v.y) * z / v.z; v.z = z; applyView(); changed(); }
  function menu(kind, btn) { const m = host.querySelector(".pb-menu"); if (!m.hidden && m.dataset.k === kind) { m.hidden = true; return; }
    const L = kind === "add" ? [["note", "＋ 메모"], ["text", "＋ 글"], ["sec", "＋ 막 (# 줄)"], ["page", "＋ 쪽 (16:9)"]]
      : [["arr", "줄 맞추기"], ["num", "번호 다시"], ["mcp", "Claude · Codex 로 짜기"], ["help", "⌨ 사용법"], ["-"], ["del", "이 트리트 지우기", "dg"]];
    m.innerHTML = L.map(([k, t, c]) => k === "-" ? "<hr>" : `<button data-pb="${k}" class="${c || ""}">${t}</button>`).join(""); m.dataset.k = kind; m.hidden = false;
    const bb = btn.getBoundingClientRect(), pb = host.querySelector(".pb-bar").getBoundingClientRect(); m.style.left = Math.max(6, Math.min(pb.width - 180, bb.left - pb.left)) + "px"; }
  function help() { const m = modal(`<h3>트리트 — 이렇게 써요</h3><div class="pb-keys">
      <kbd>휠</kbd><span>위아래로 움직이기</span><kbd>Ctrl + 휠</kbd><span>크게 · 작게</span><kbd>바닥을 끌기</kbd><span>보드 옮기기</span>
      <kbd>머리글 끌기</kbd><span>쪽 · 막을 통째로 옮기기 (안에 든 컷도 같이)</span><kbd>두 번 누르기</kbd><span>글 고치기 · 컷 자세히</span>
      <kbd>Shift + 끌기</kbd><span>여러 개 고르기</span><kbd>Delete</kbd><span>고른 것 지우기</span><kbd>Ctrl + D</kbd><span>복제</span>
      <kbd>Ctrl + V</kbd><span>그림 붙여 넣기 (컷을 골라 두면 그 컷 그림으로)</span><kbd>Ctrl + Z</kbd><span>되돌리기 — Claude · Codex 가 고친 것도</span>
      <kbd>컷 위 REF</kbd><span>올리면 그 구간 재생 · 위에 뜨는 단추로 구간 조절 · 원본 열기 · 떼기</span></div>
      <div class="bt"><button class="pb-b pri" data-x>알겠어요</button></div>`); m.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) m.remove(); }); }
  function click(e) {
    const mb = e.target.closest("[data-pbm]"); if (mb) return menu(mb.dataset.pbm, mb);
    const b = e.target.closest("[data-pb]"); if (!b) return; const k = b.dataset.pb;
    const mn = host.querySelector(".pb-menu"); if (mn) mn.hidden = true;
    if (k === "help") return help();
    if (k === "cut") { const mx = Math.max(0, ...B.items.filter((x) => x.t === "cut").map((x) => x.no)), s = sel.size === 1 && it([...sel][0]);       // 컷을 골라 둔 채 누르면 그 오른쪽에 같은 크기로
      if (s && s.t === "cut") { mark(); const n = cut({ no: mx + 1, w: s.w, x: s.x + s.w + CG, y: s.y }); B.items.push(n); sel = new Set([n.id]); draw(); changed(); } else add(cut({ no: mx + 1 })); }
    else if (k === "note") add({ id: uid(), t: "note", w: 240, h: 160, c: Math.floor(Math.random() * 4), text: "" });
    else if (k === "text") add(T({ w: 420, fs: 30, text: "글" }));
    else if (k === "sec") add({ id: uid(), t: "sec", w: 800, h: TOP + Math.round(U * 9 / 16) + 76, text: "막 이름" });
    else if (k === "page") { mark(); const pg = B.items.filter((x) => x.t === "page"), n = { id: uid(), t: "page", x: pg.length ? pg[0].x : 0, y: pg.length ? Math.max(...pg.map((p) => p.y + p.h)) + PG : 0, w: PW, h: PH, head: pg.length ? pg[0].head : projOf(P.name), text: "TREATMENT", sub: "" };
      B.items.push(n); sel = new Set([n.id]); draw(); const vw = host.querySelector(".pb-view"); B.view.y = vw.clientHeight / 2 - (n.y + n.h / 2) * B.view.z; applyView(); changed(); }
    else if (k === "sref") side(); else if (k === "mcp") mcpDialog();
    else if (k === "ref") pickAd("REF 그림 가져오기", "고른 광고의 장면 그림이 보드에 한 줄로 놓입니다. 콘티 옆에 두고 보세요.", (a) => { mark(); const c = center(); const n = a.beats.filter((x) => x.th).map((x, i) => ({ id: uid(), t: "img", x: Math.round(c.x - 300 + i * 250), y: Math.round(c.y - 80), w: 236, img: x.th, cap: `${a.brand || a.title} · ${x.r}` })); B.items.push(...n); sel = new Set(n.map((x) => x.id)); draw(); changed(); });
    else if (k === "arr") arrange(); else if (k === "num") renumber();
    else if (k === "undo") back(undo, redo); else if (k === "redo") back(redo, undo);
    else if (k === "fit") { fit(); changed(); } else if (k === "zi") zoomBy(1.25); else if (k === "zo") zoomBy(0.8);
    else if (k === "del") api.drop();
    host.focus({ preventScroll: true });
  }
  window.PLANBOARD = { mount, sample, fromAd, external, fitTo, zoomKey: (d) => { if (host && host.isConnected && host.querySelector(".pb-view") && B) { zoomBy(d === "in" ? 1.25 : 0.8); changed(); } }, create: async (p) => { p.id = "p" + Date.now().toString(36); await api.create(p); return p.id; }, get dirty() { return dirty(); }, get id() { return P && P.board && host && host.isConnected ? P.id : null; }, get items() { return B && B.items; }, key, paste, keyup: (e) => { if (e.key === " ") space = false; }, get on() { return !!(host && host.isConnected && B && host.querySelector(".pb-view")); },
    get state() { return { undo: undo.length, redo: redo.length, sel: sel.size, mounts }; } };
})();
