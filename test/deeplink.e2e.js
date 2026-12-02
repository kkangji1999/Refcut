/* reftown:// 링크 — 루페의 [레타로 보내기] 가 레타를 켜고 주소를 넘기는가
   =========================================================================
   보는 것:
     · 꺼져 있다가 링크로 켜진 경우 (주소가 실행 인자로 들어온다)
       → 화면이 준비되기 전에 온 주소도 대기열에 올라오는가
     · 이미 켜져 있을 때 (윈도우가 둘째 레타를 띄우면 그쪽이 주소를 넘긴다)
       → second-instance 로 받은 주소가 대기열에 올라오는가
     · add 는 대기열에만 넣고 추출을 시작하지 않는가
   ★ 레지스트리에는 아무것도 적지 않는다 (등록은 설치된 앱만 한다).
   쓰는 법:  npm run test:deeplink
   ========================================================================= */
const { app, BrowserWindow } = require("electron");
const path = require("path");
const ROOT = path.join(__dirname, "..");
require("./_격리")(app, "deeplink");

const 첫주소 = "https://www.youtube.com/watch?v=aqz-KE-bpKQ";
const 둘째주소 = "https://vimeo.com/76979871";
process.env.REFTOWN_PROTOCOL = "1";
process.argv.push("reftown://add?url=" + encodeURIComponent(첫주소));
require(path.join(ROOT, "main.js"));

const 대기열 = (w) => w.webContents.executeJavaScript(
  `({urls:S.queue.map(x=>x.url), running:!!S.running})`);
const 기다리기 = async (w, 조건, 초) => {
  for (let i = 0; i < 초 * 5; i++) {
    const q = await 대기열(w);
    if (조건(q)) return q;
    await new Promise(r => setTimeout(r, 200));
  }
  return 대기열(w);
};

app.whenReady().then(async () => {
  let w;
  while (!(w = BrowserWindow.getAllWindows()[0]) || w.webContents.isLoading())
    await new Promise(r => setTimeout(r, 200));
  let 실패 = 0;
  const 확인 = (ok, 말) => { console.log((ok ? "통과  " : "실패  ") + 말); if (!ok) 실패++; };

  let q = await 기다리기(w, q => q.urls.includes(첫주소), 10);
  확인(q.urls.includes(첫주소), "켜질 때 받은 링크의 주소가 대기열에 올라왔다");
  확인(!q.running, "add 는 추출을 시작하지 않았다");

  app.emit("second-instance", {}, ["Reftown.exe",
    "reftown://add?url=" + encodeURIComponent(둘째주소)]);
  q = await 기다리기(w, q => q.urls.includes(둘째주소), 10);
  확인(q.urls.includes(둘째주소), "켜져 있을 때 받은 링크의 주소가 대기열에 올라왔다");

  app.emit("second-instance", {}, ["Reftown.exe", "reftown://extract?url=javascript:alert(1)"]);
  await new Promise(r => setTimeout(r, 800));
  q = await 대기열(w);
  확인(q.urls.length === 2, "http 주소가 아닌 링크는 무시했다");

  console.log(실패 ? `\n${실패}개 실패` : "\n모두 통과");
  app.exit(실패 ? 1 : 0);
});
