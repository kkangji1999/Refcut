/* Reftown(레프타운) — Electron 메인 프로세스
   =========================================================================
   브라우저판과 가장 크게 다른 점 두 가지:

   1) 프레임 읽기를 ffmpeg 가 한다
      브라우저판은 <video> 를 '실제로 재생'하면서 프레임을 긁는다.
      그래서 아무리 빨라도 영상 길이만큼 걸린다 (배속을 올리면 프레임을
      건너뛰고, 되짚어 채우느라 오히려 더 느려진다).
      ffmpeg 는 재생이 아니라 순차 디코드라서 원리적으로 프레임을 흘리지 않고
      보통 10~20배 빠르다. 15초 영상이면 1~3초.

   2) 저장 공간 제한이 없다
      IndexedDB 대신 디스크에 그대로 쓴다. 전체 경로도 그대로 보여줄 수 있다.
   ========================================================================= */
const { app, BrowserWindow, ipcMain, dialog, shell, net,
        clipboard, nativeImage } = require("electron");

/* ★ 영상을 그래픽카드의 따로 된 층(DirectComposition 오버레이)으로 그리지 않게 한다 (12/21).
   Windows 에서 크롬은 재생 중인 영상을 창 '밑' 층에 깔고 창에는 그 자리만큼 구멍을 뚫는다.
   확대(Ctrl +) · 작은 창처럼 크기가 픽셀에 딱 떨어지지 않으면 구멍과 영상이 한두 줄 어긋나,
   그 틈으로 이 창 뒤에 띄워 둔 웹페이지 영상이 반짝반짝 비쳤다 (영상 맨 밑 줄). 앱 안에서 그리게 하면 틈이 없다. */
app.commandLine.appendSwitch("disable-direct-composition-video-overlays");
app.commandLine.appendSwitch("disable-features", "DirectCompositionVideoSwapChainFormat,DirectCompositionUnderlays");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn: 원래spawn, spawnSync, execFile } = require("child_process");

/* =========================================================================
   띄운 자식 프로그램은 꺼질 때 데리고 나간다
   -------------------------------------------------------------------------
   ★ 왜 필요한가 — 동료 컴퓨터에서 설치가 통째로 실패하던 진짜 이유다.

     ffmpeg 는 설치 폴더 안(resourcesinfmpeg.exe)에서 돌아간다.
     그런데 앱이 꺼져도 그것들은 그대로 살아남았다 — 끌 때 아무도 죽이지
     않았기 때문이다. 윈도우는 '돌고 있는 프로그램의 파일' 을 지우지 못하므로,
     설치 프로그램이 옛 버전 폴더를 지우려다 실패한다:
         Reftown cannot be closed. please close it manually and click retry
         Failed to uninstall old application files ... :2
     그러면 옛 버전은 지워지고 새 버전은 안 들어와, 아예 켜지지 않는다.

     백신(V3) 깔린 컴퓨터에서만 유난히 잘 났다. 실시간 검사가 그 파일들을
     붙잡고 있는 시간이 겹쳐, 살아남은 자식이 잡히는 창이 훨씬 넓어진다.

   그래서 띄운 것을 하나도 빠짐없이 적어두고, 꺼질 때 모두 데리고 나간다.
   ========================================================================= */
const 자식들 = new Set();
function spawn(...args) {
  const c = 원래spawn(...args);
  자식들.add(c);
  const 지우기 = () => 자식들.delete(c);
  c.on("close", 지우기);
  c.on("error", 지우기);
  return c;
}
/* ★ 반드시 동기로 끝낸다. 꺼지는 길목에서 부르는 것이라,
     비동기로 맡기면 앱이 먼저 사라져 아무도 죽이지 못한다. */
function 자식모두정리() {
  for (const c of 자식들) {
    /* ★ 윈도우의 kill 은 손자까지 못 잡는다.
       yt-dlp 는 소리와 영상을 합치려고 ffmpeg 를 따로 띄운다 —
       그 손자가 설치 폴더의 ffmpeg.exe 를 붙잡고 남으면 헛일이다.
       taskkill /T 로 딸린 것까지 한 번에 정리한다. */
    if (process.platform === "win32" && c.pid) {
      try { spawnSync("taskkill", ["/pid", String(c.pid), "/f", "/t"],
                      { windowsHide: true, stdio: "ignore" }); } catch (e) {}
    }
    try { c.kill("SIGKILL"); } catch (e) {}
  }
  자식들.clear();
}
app.on("before-quit", 자식모두정리);
app.on("will-quit", 자식모두정리);
process.on("exit", 자식모두정리);

const isDev = !app.isPackaged;

/* ---------- ffmpeg 실행 파일 찾기 ----------
   순서: 동봉본 → ffmpeg-static → 시스템 PATH
   동봉하지 않아도 시스템에 설치되어 있으면 그대로 쓴다.

   ★ 설치 파일에는 ffmpeg 만 들어간다 (ffprobe 는 없다).
     그래서 ffprobe 가 없는 컴퓨터에서는 영상 정보 읽기가 통째로 실패했다.
     — 만든 사람 컴퓨터에는 ffmpeg 가 따로 깔려 있어서 이 구멍이 보이지 않았다.
     이제 ffprobe 가 없으면 ffmpeg 가 대신 읽는다 (probeViaFfmpeg). */
function binIn(dir, name) {
  const exe = process.platform === "win32" ? name + ".exe" : name;
  const p = path.join(dir, exe);
  return fs.existsSync(p) ? p : null;
}
function bundledBin(name) {
  return binIn(isDev ? path.join(__dirname, "bin")
                     : path.join(process.resourcesPath, "bin"), name);
}
function ffmpegPath() {
  const b = bundledBin("ffmpeg");
  if (b) return b;
  try {
    const p = require("ffmpeg-static");
    if (p && fs.existsSync(p)) return p;
  } catch (e) {}
  return process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";  // PATH 에 있기를 기대
}
function ffprobePath() {
  const b = bundledBin("ffprobe");
  if (b) return b;
  return process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
}
/* yt-dlp 에게 "ffmpeg 은 여기 있다" 고 알려주는 옵션.
   ★ 이걸 안 주면 yt-dlp 는 시스템 PATH 에서만 ffmpeg 를 찾는다.
     없으면 영상과 소리를 합치지 못해 (특히 HLS·유튜브) 받기 자체가 실패한다.
     이것이 "대기열에는 들어가는데 추출이 안 되던" 진짜 원인이었다. */
function ffmpegLocArgs() {
  const p = ffmpegPath();
  return path.isAbsolute(p) && fs.existsSync(p)
    ? ["--ffmpeg-location", path.dirname(p)] : [];
}

let win = null;

function createWindow() {
  /* 화면 작업 영역(배율 적용 뒤)이 기본 창보다 작으면 창이 화면 밖으로 잘린다.
     그럴 때는 작업 영역 크기에 맞추고 최대화로 연다. */
  const wa = require("electron").screen.getPrimaryDisplay().workAreaSize;
  const fitW = Math.min(1560, wa.width), fitH = Math.min(940, wa.height);
  const tooSmall = wa.width < 1560 || wa.height < 940;
  win = new BrowserWindow({
    width: fitW,
    height: fitH,
    /* ★ 최소 크기는 윈도우 화면 4분할(작업 영역의 가로 절반 × 세로 절반)이다 (12/21).
       예전에는 1500 × 900 아래로 못 줄여서, 화면을 넷으로 나눠 붙이면 칸을 넘쳤다.
       화면 쪽(index.html)은 이 크기에서도 스크롤 없이 모든 단추가 보이게 짜여 있다. */
    minWidth: Math.floor(wa.width / 2),
    minHeight: Math.floor(wa.height / 2),
    show: false,                    // 준비되면 페이드로 띄운다
    backgroundColor: "#0d0d0e",
    autoHideMenuBar: true,
    title: "Reftown",
    icon: path.join(__dirname, "build", process.platform === "win32" ? "icon.ico" : "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadFile(path.join(__dirname, "app", "index.html"));

  /* ★ 창이 뜨고 닫힐 때의 흐려짐(setOpacity) 효과는 뺐다 (12/21).
     setOpacity 를 한 번이라도 부르면 Windows 가 창을 '반투명 창(layered window)'으로 바꾸고, 효과가 끝나도 되돌리지 않는다.
     그 상태에서는 뒤에 띄워 둔 웹페이지의 영상(그래픽카드가 따로 그리는 층)이 이 창을 뚫고 비쳐 보였다. */
  win.once("ready-to-show", () => {
    if (tooSmall) win.maximize();
    win.show();
  });

  /* 화면 확대·축소 — Ctrl + = / Ctrl + + / 숫자패드 + 로 확대, Ctrl + - 로 축소, Ctrl + 0 으로 원래대로.
     (메뉴를 숨겨 둬서 기본 단축키가 Ctrl+- 만 먹고 Ctrl++ 는 안 먹던 문제) 고른 크기는 다음에 켤 때도 유지 */
  const 확대파일 = path.join(app.getPath("userData"), "zoom.json");
  let 확대 = 0;
  try { 확대 = Number(JSON.parse(fs.readFileSync(확대파일, "utf8")).level) || 0; } catch (_) {}
  const 확대적용 = (l) => {
    확대 = Math.max(-4, Math.min(6, Math.round(l * 2) / 2));
    try { win.webContents.setZoomLevel(확대); } catch (_) {}
    try { fs.writeFileSync(확대파일, JSON.stringify({ level: 확대 })); } catch (_) {}
  };
  win.webContents.on("did-finish-load", () => { try { win.webContents.setZoomLevel(확대); } catch (_) {} });
  win.webContents.on("zoom-changed", (_e, dir) => 확대적용(확대 + (dir === "in" ? 0.5 : -0.5)));   // Ctrl + 휠

  /* 개발자 도구는 필요할 때만 F12 로 연다 (켤 때마다 뜨면 방해된다) */
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && (input.key === "F12" ||
        (input.control && input.shift && input.key.toLowerCase() === "i"))) {
      win.webContents.toggleDevTools();
      e.preventDefault();
      return;
    }
    if (input.type === "keyDown" && input.control && !input.alt) {
      const k = input.key, c = input.code;
      if (k === "=" || k === "+" || c === "Equal" || c === "NumpadAdd") { 확대적용(확대 + 0.5); e.preventDefault(); }
      else if (k === "-" || k === "_" || c === "Minus" || c === "NumpadSubtract") { 확대적용(확대 - 0.5); e.preventDefault(); }
      else if ((k === "0" || c === "Digit0" || c === "Numpad0") && !input.shift) { 확대적용(0); e.preventDefault(); }
    }
  });
}

/* =========================================================================
   reftown:// 링크 — 다른 프로그램(루페 등)에서 레타로 영상 주소 넘기기
   =========================================================================
   ★ 웹에서 "Zoom 열기" 를 누르면 앱이 뜨는 것과 같은 방식이다.
     루페에서 버튼을 누르면 레타가 켜지고(켜져 있으면 앞으로 나오고),
     주소를 대기열에 넣고, 추출까지 바로 시작한다.
   모양 (url 은 encodeURIComponent 로 감싼다):
     reftown://extract?url=<주소>            넣고 바로 추출 (기본)
     reftown://add?url=<주소>                대기열에만 넣는다
     reftown://extract?url=<주소1>&url=<주소2>  여러 개
   ★ 설치된 앱에서만 등록한다. 시험(electron test/...)이나 npm start 가
     등록해 버리면 윈도우가 reftown:// 을 설치본이 아닌 개발용 electron 으로
     보내게 되고, 앱이 켜져 있을 때 시험이 스스로 꺼져 버린다. */
const 링크받기 = app.isPackaged || process.env.REFTOWN_PROTOCOL === "1";
const 받은링크 = [];          // 화면이 준비되기 전에 들어온 것
let 화면준비 = false;
let 둘째로뜸 = false;         // 이미 켜진 레타에 주소만 넘기고 꺼질 쪽

function 레타링크풀기(raw) {
  let u;
  try { u = new URL(String(raw || "")); } catch (e) { return null; }
  if (u.protocol !== "reftown:") return null;
  const 할일 = (u.hostname || u.pathname.replace(/^\/+/, "").split("/")[0] || "extract").toLowerCase();
  let urls = u.searchParams.getAll("url");
  /* reftown://https://... 처럼 감싸지 않고 붙여 보낸 것도 받아 준다 */
  if (!urls.length) {
    const m = String(raw).match(/^reftown:\/\/(?:[a-z]+\/?\?)?(https?:\/\/.+)$/i)
           || String(raw).match(/^reftown:\/\/(https?)\/{0,2}(.+)$/i);
    if (m) urls = [m[2] ? `${m[1]}://${m[2]}` : m[1]];
  }
  urls = urls.map(s => s.trim()).filter(s => /^https?:\/\//i.test(s));
  if (!urls.length) return null;
  return { urls, start: 할일 !== "add" };
}

function 레타링크받기(argv) {
  const raw = (argv || []).find(a => /^reftown:/i.test(String(a)));
  const job = raw && 레타링크풀기(raw);
  if (!job) return;
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
  }
  if (화면준비 && win && !win.isDestroyed()) win.webContents.send("deepLink", job);
  else 받은링크.push(job);
}

if (링크받기) {
  /* 설치된 exe 경로로 HKCU\Software\Classes\reftown 을 적는다 (관리자 권한 불필요) */
  if (app.isPackaged) app.setAsDefaultProtocolClient("reftown");
  /* 레타가 이미 켜져 있으면 윈도우는 레타를 '하나 더' 띄운다.
     그 둘째는 주소만 첫째에게 넘기고 바로 꺼진다. */
  if (!app.requestSingleInstanceLock()) {
    둘째로뜸 = true;
    app.quit();
  } else {
    app.on("second-instance", (_e, argv) => 레타링크받기(argv));
    레타링크받기(process.argv);   // 꺼져 있다가 링크로 켜진 경우
  }
}
/* 화면이 손잡이를 걸고 나서 부른다 — 그 전에 들어온 링크를 넘겨준다 */
ipcMain.handle("deepLinkReady", () => { 화면준비 = true; return 받은링크.splice(0); });

app.whenReady().then(() => {
  if (둘째로뜸) return;
  createWindow();
  /* 영상 받기 도구 갱신은 여기서 시작한다 — 사용자가 아직 링크를 넣기 전이다.
     (받기 직전에 하면 그 기다림이 고스란히 사용자 몫이 된다) */
  갱신예약(20000);
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

/* =========================================================================
   영상 정보 읽기
   ========================================================================= */
/* ffmpeg 이 찍어주는 초당 장수는 소수 둘째 자리까지다 (23.98).
   실제로 쓰는 값은 24000/1001 = 23.976... 이므로, 아주 가까우면
   정확한 값으로 되돌려 놓는다. 긴 영상에서 시각이 조금씩 밀리는 것을 막는다. */
function snapFps(v) {
  if (!v || !isFinite(v)) return 24;
  for (const b of [24, 30, 60, 120]) {
    const ntsc = b * 1000 / 1001;
    if (Math.abs(v - ntsc) < 0.02) return ntsc;
    if (Math.abs(v - b) < 0.02) return b;
  }
  return v;
}
/* ffmpeg 가 남긴 글에서 '왜 못 읽었는지' 한 줄을 골라낸다.
   그냥 "읽지 못했습니다" 만 띄우면 사용자가 다음에 무엇을 할지 알 수 없다. */
function readErr(txt, err) {
  const t = String(txt || "");
  if (/ENOENT|not recognized|찾을 수 없습니다/i.test(String((err && err.message) || "")))
    return "ffmpeg 를 찾지 못했습니다";
  const m = t.match(/^.*(Invalid data found|No such file|Permission denied|moov atom not found|Unknown format|Decoder .* not found|does not contain any stream)[^\n]*/mi);
  if (m) return m[0].trim().slice(0, 160);
  const last = t.trim().split("\n").filter(Boolean).pop();
  return (last || "영상 정보를 읽지 못했습니다").slice(0, 160);
}

/* ffprobe 가 없을 때의 대체 경로.
   ffmpeg 는 출력 파일을 안 주면 오류로 끝나지만, 그 전에 영상 정보를
   먼저 찍어준다. 그 글을 읽어 길이·크기·초당 장수를 뽑아낸다. */
function probeViaFfmpeg(filePath) {
  return new Promise((resolve) => {
    execFile(ffmpegPath(), ["-hide_banner", "-i", filePath],
      { maxBuffer: 1 << 22, windowsHide: true, timeout: 30000 }, (err, stdout, stderr) => {
        const txt = String(stderr || "") + String(stdout || "");
        const dm = txt.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        /* ★ MPEG-TS 계열은 첫 장의 시각이 0 이 아니라 1.4초쯤에서 시작한다.
           이 값을 알아야 프레임을 어떻게 뽑을지 정할 수 있다 (grabPNGs 참고). */
        const sm = txt.match(/Duration:[^\n]*?start:\s*(-?[\d.]+)/);
        const vm = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Video:\s*([^\s,(]+)([^\n]*)/);
        const rest = vm ? vm[2] : "";
        const rm = rest.match(/[,\s](\d{2,5})x(\d{2,5})/);
        const fm = rest.match(/,\s*([\d.]+)\s*fps/);
        if (!dm && !vm)
          return resolve({ ok: false, error: readErr(txt, err) });
        let size = 0;
        try { size = fs.statSync(filePath).size; } catch (e) {}
        resolve({
          ok: true,
          hasVideo: !!vm,               /* 화면이 들어 있는가 (소리뿐인 파일 가려내기) */
          start: sm ? parseFloat(sm[1]) : 0,
          width: rm ? parseInt(rm[1], 10) : 0,
          height: rm ? parseInt(rm[2], 10) : 0,
          codec: vm ? vm[1] : "",
          fps: snapFps(fm ? parseFloat(fm[1]) : 24),
          duration: dm ? (+dm[1]) * 3600 + (+dm[2]) * 60 + parseFloat(dm[3]) : 0,
          size,
        });
      });
  });
}

ipcMain.handle("probe", async (_e, filePath) => {
  const byProbe = await new Promise((resolve) => {
    execFile(ffprobePath(), [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height,r_frame_rate,nb_frames,codec_name",
      "-show_entries", "stream_disposition=attached_pic",
      "-show_entries", "format=duration,size",
      "-of", "json", filePath,
    ], { maxBuffer: 1 << 22, timeout: 30000 }, (err, stdout) => {
      if (err) return resolve({ ok: false, error: String(err.message || err) });
      try {
        const j = JSON.parse(stdout);
        const s = (j.streams && j.streams[0]) || {};
        const [n, d] = String(s.r_frame_rate || "24/1").split("/").map(Number);
        resolve({
          ok: true,
          /* 앨범 표지 한 장(attached_pic)은 '영상'이 아니다 — 소리 파일이다 */
          hasVideo: !!(s.width && s.height &&
                       !((s.disposition || {}).attached_pic)),
          width: s.width, height: s.height,
          codec: s.codec_name,
          fps: snapFps(d ? n / d : 24),
          duration: parseFloat((j.format || {}).duration || 0),
          size: parseInt((j.format || {}).size || 0, 10),
        });
      } catch (e) { resolve({ ok: false, error: String(e) }); }
    });
  });
  if (byProbe.ok && byProbe.hasVideo) return byProbe;
  /* ffprobe 가 없거나 실패하면 ffmpeg 가 읽는다.
     ★ ffprobe 가 '화면이 없다' 고 했을 때도 한 번 더 물어본다 —
       MXF·MPEG-TS 처럼 스트림을 늦게 찾는 그릇은 ffprobe 가 놓치는 일이 있다.
       ffmpeg 도 못 찾으면 그때야 소리뿐인 파일로 본다. */
  const byFf = await probeViaFfmpeg(filePath);
  if (byFf.ok && byFf.hasVideo) return byFf;
  return byProbe.ok ? byProbe : byFf;
});

/* =========================================================================
   미리보기 그림 한 장 뽑기
   -------------------------------------------------------------------------
   대기열에 뜨는 작은 그림이다. 파일이든 스트림 주소든 상관없이
   ffmpeg 로 한 장만 떠서 곧바로 돌려준다.
   ★ TVCF 처럼 주소로 넣은 영상은 그림이 없어 "🔗" 만 떠 있었다.
     이제는 아직 내려받기 전이어도 그림이 뜬다.
   ========================================================================= */
ipcMain.handle("thumbAt", async (_e, { src, time, referer }) => {
  const tmp = path.join(os.tmpdir(),
    "reftown_th_" + Date.now() + Math.random().toString(36).slice(2, 7) + ".jpg");
  const head = referer
    ? ["-headers", "Referer: " + referer + "\r\nUser-Agent: " + UA + "\r\n"]
    : [];
  const once = (at) => new Promise((resolve) => {
    const args = ["-v", "error", ...head];
    if (at > 0) args.push("-ss", String(at));
    args.push("-i", src, "-frames:v", "1",
      "-vf", "scale=480:-2", "-q:v", "5", "-y", tmp);
    const ff = spawn(ffmpegPath(), args, { windowsHide: true });
    let over = false;
    const t = setTimeout(() => {
      over = true; try { ff.kill("SIGKILL"); } catch (x) {} resolve(false);
    }, 25000);
    ff.on("error", () => { if (!over) { clearTimeout(t); resolve(false); } });
    ff.on("close", () => {
      if (over) return;
      clearTimeout(t);
      resolve(fs.existsSync(tmp) && fs.statSync(tmp).size > 0);
    });
  });
  try {
    let ok = await once(Math.max(0, Number(time) || 0));
    if (!ok && (Number(time) || 0) > 0) ok = await once(0);   // 그 지점이 없으면 맨 앞으로
    if (!ok) return { ok: false };
    const data = "data:image/jpeg;base64," + fs.readFileSync(tmp).toString("base64");
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally {
    try { fs.unlinkSync(tmp); } catch (e) {}
  }
});

/* =========================================================================
   ★ 핵심: ffmpeg 로 분석용 축소 프레임을 한 번에 뽑는다

   브라우저판의 measure() 는 320x180 으로 줄인 화면을 읽는다.
   여기서도 똑같이 320x180 rawvideo(rgba)를 통째로 받아
   렌더러가 기존 알고리즘 그대로 계산하게 한다.
   → 검출 결과는 브라우저판과 동일하고, 읽는 속도만 10~20배 빨라진다.

   프레임 한 장 = 320*180*4 = 230,400 바이트. 정확히 그 크기로 잘라 보낸다.
   ========================================================================= */
const AW = 320, AH = 180, FRAME_BYTES = AW * AH * 4;

/* ★ 프레임이 '몇 초 지점의 것인가' 는 계산하면 안 된다.
   예전에는 화면 쪽에서 (프레임 번호 ÷ 초당 장수) 로 시각을 지어냈다.
   초당 장수가 일정한 영상은 그래도 맞지만, 내려받은 영상은 초당 장수가
   들쭉날쭉한 경우가 흔하다 (같은 24fps 라고 적혀 있어도 실제 간격이 다르다).
   그러면 뒤로 갈수록 시각이 밀려서,
     · 컷을 눌렀는데 다른 장면이 뜨고
     · 재생하는 동안 눈금과 실제 컷이 어긋난다.
   그래서 ffmpeg 에게 각 프레임의 진짜 시각(pts_time)을 직접 물어본다.
   showinfo 는 프레임 한 장마다 한 줄씩, 내보내는 순서 그대로 찍어준다. */
ipcMain.handle("scanFrames", async (e, { filePath, jobId }) => {
  return new Promise((resolve) => {
    const args = [
      "-v", "info", "-hide_banner",   // showinfo 의 글은 info 수준이라 error 로는 안 보인다
      "-i", filePath,
      "-map", "0:v:0",
      "-vf", `scale=${AW}:${AH}:flags=fast_bilinear,showinfo`,
      /* ★ 이것이 없으면 ffmpeg 가 '초당 장수를 고르게 맞추려고' 프레임을 복사해
         끼워 넣는다. 그러면 showinfo 가 찍어준 시각의 개수와 실제로 받는 장수가
         어긋나서, 진짜 시각을 쓰지 못하고 예전처럼 계산한 값으로 돌아가 버린다.
         복사하지 말고 디코드된 그대로 달라고 한다 (덤으로 조금 더 빠르다). */
      "-vsync", "0",
      "-pix_fmt", "rgba",
      "-f", "rawvideo",
      "-",
    ];
    const ff = spawn(ffmpegPath(), args, { windowsHide: true });
    const chunks = [];
    let buffered = 0, sent = 0, killed = false;
    const times = [];        // 프레임마다의 진짜 시각(초)
    let tail = "";           // 줄이 중간에서 잘려 오는 것을 이어붙이는 자리

    CANCEL.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });

    ff.stdout.on("data", (buf) => {
      chunks.push(buf); buffered += buf.length;
      /* 프레임 단위로 잘라 렌더러에 흘려보낸다 (메모리에 다 쌓지 않는다) */
      while (buffered >= FRAME_BYTES) {
        const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, buffered);
        const frame = all.subarray(0, FRAME_BYTES);
        const rest = all.subarray(FRAME_BYTES);
        chunks.length = 0;
        if (rest.length) chunks.push(rest);
        buffered = rest.length;
        e.sender.send("frame", { jobId, index: sent++, data: frame });
      }
    });

    /* stderr 에는 showinfo 의 줄과 진짜 오류가 섞여 온다.
       시각은 뽑아서 모으고, 오류로 보여줄 글은 앞부분만 조금 남긴다
       (info 수준이라 그냥 다 쌓으면 긴 영상에서 메모리를 크게 먹는다). */
    let errTxt = "";
    ff.stderr.on("data", (d) => {
      const s = tail + d.toString();
      const lines = s.split("\n");
      tail = lines.pop();                    // 마지막 조각은 다음 번에 이어붙인다
      for (const ln of lines) {
        const m = ln.match(/pts_time:\s*([\d.]+)/);
        if (m) { times.push(parseFloat(m[1])); continue; }
        if (errTxt.length < 4000) errTxt += ln + "\n";
      }
    });
    ff.on("error", (err) => {
      CANCEL.delete(jobId);
      resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + err.message });
    });
    ff.on("close", (code) => {
      CANCEL.delete(jobId);
      if (killed) return resolve({ ok: false, aborted: true });
      if (code !== 0) return resolve({ ok: false, error: errTxt.slice(0, 400) || ("ffmpeg 종료 코드 " + code) });
      /* 장수와 시각의 수가 맞을 때만 쓴다. 어긋나면 화면 쪽이 예전 방식으로 돌아간다. */
      resolve({ ok: true, count: sent, times: times.length === sent ? times : null });
    });
  });
});

/* 한 장이 제대로 나왔는지 (빈 파일이 아닌지) 본다 */
function madeOk(f) {
  try { return fs.existsSync(f) && fs.statSync(f).size > 0; } catch (e) { return false; }
}

/* ---------- 한 장씩 뽑는 길의 공통 틀 ----------
   ★ 예전에는 한 장씩 차례로 뽑았고, 그동안 화면에는 아무 소식이 없었다.
     4K 영상에서는 한 장에 1초 남짓 걸려서, 컷이 176개면 3분 가까이
     진행바가 66% 에 선 채로 멈춰 있었다 — "추출이 안 되는구나" 하고
     포기하기 딱 좋은 모습이었다.
   이제 몇 장을 한꺼번에 뽑고(재어 보니 4개일 때 2.3배 빠르다),
   한 장 끝날 때마다 몇 장째인지 알린다.
   ★ 한꺼번에 몇 개를 띄울지는 메모리를 보고 정한다.
     4K AV1 은 ffmpeg 하나가 900 MB 가까이 쓴다 — 동료 컴퓨터에서 4개를
     그냥 띄우면 오히려 느려지거나 멈출 수 있다. */
function grabWorkers() {
  const cpu = Math.max(1, Math.floor((os.cpus() || []).length / 2));
  const mem = Math.max(1, Math.floor(os.freemem() / (1.2 * 1024 * 1024 * 1024)));
  return Math.max(1, Math.min(4, cpu, mem));
}
function grabEach(times, argsOf, ctl) {
  let next = 0;
  const one = async () => {
    while (next < times.length && !ctl.killed) {
      const i = next++;
      await new Promise((res) => {
        const ff = spawn(ffmpegPath(), argsOf(i), { windowsHide: true });
        ctl.procs.add(ff);
        const fin = () => { ctl.procs.delete(ff); res(); };
        ff.on("close", fin);
        ff.on("error", fin);
      });
      ctl.tick();
    }
  };
  return Promise.all(Array.from({ length: Math.min(grabWorkers(), times.length) }, one));
}

/* 빠른 길: 시각마다 -ss 를 입력 앞에 두어 키프레임 단위로 건너뛴 뒤 정확히 맞춘다.
   긴 영상에서 가장 빠르다 — mp4·mov·mkv·avi 는 이 길로 간다. */
function grabBySeek(filePath, times, out, ctl) {
  return grabEach(times, (i) => [
    "-v", "error",
    "-ss", String(times[i]),
    "-i", filePath,
    "-frames:v", "1",
    "-y", out[i],
  ], ctl);
}

/* 한 번에 훑는 길.
   ★ MPEG-TS 계열(.ts·.m2ts·.mts)은 첫 장의 시각이 0 이 아니라 1.4초쯤에서
     시작한다. 그런 그릇에서 -ss 를 입력 앞에 두면 ffmpeg 가 엉뚱한 자리로
     건너뛴다 — 다른 장면이 나오거나, 뒤쪽 시각은 아예 한 장도 안 나온다.
     (한 장도 안 나오면 예전에는 샷리스트를 만들다 영영 멈춰 있었다)
   그래서 그런 그릇은 처음부터 한 번 훑으면서 원하는 시각의 장만 골라낸다.
   훑기는 한 번뿐이므로 컷이 많을수록 오히려 이쪽이 빠르다. */
function grabByScan(filePath, times, out, fps, ctl) {
  return new Promise((resolve) => {
    const w = 0.9 / (fps > 1 && isFinite(fps) ? fps : 24);   // 한 장 만큼의 창
    const tmp = path.join(os.tmpdir(),
      "reftown_cut_" + Date.now() + Math.random().toString(36).slice(2, 7));
    fs.mkdirSync(tmp, { recursive: true });
    /* 필터 안에서는 쉼표가 칸막이라, 글자로 쓰려면 앞에 역슬래시를 붙여야 한다.
       역슬래시는 글 속에서 한 겹씩 벗겨지기 쉬워 문자표(92)로 직접 만든다. */
    const 쉼표 = String.fromCharCode(92) + ",";
    const expr = times.map((t) =>
      "between(t" + 쉼표 + (+t).toFixed(6) + 쉼표 + (+t + w).toFixed(6) + ")"
    ).join("+");
    const ff = spawn(ffmpegPath(), [
      "-v", "error", "-i", filePath,
      "-map", "0:v:0",
      "-vf", "select=" + expr,
      "-vsync", "0", "-y", path.join(tmp, "%d.png"),
    ], { windowsHide: true });
    ctl.procs.add(ff);
    /* 한 번에 훑는 길은 ffmpeg 하나가 전부 쓰므로, 몇 장이 생겼는지 폴더를 들여다본다 */
    let 본수 = 0;
    const 엿보기 = setInterval(() => {
      let n = 0;
      try { n = fs.readdirSync(tmp).length; } catch (e) {}
      for (; 본수 < Math.min(n, times.length); 본수++) ctl.tick();
    }, 500);
    const done = () => {
      clearInterval(엿보기);
      ctl.procs.delete(ff);
      for (; 본수 < times.length; 본수++) ctl.tick();
      /* ★ 뽑힌 개수가 요청한 개수와 같을 때만 자리를 맞춘다.
         하나라도 더 뽑혔으면 그 뒤가 통째로 한 칸씩 밀려 엉뚱한 장이 된다 —
         그럴 때는 아무것도 옮기지 않고, 부르는 쪽이 느리지만 확실한 길로 간다. */
      let 개수 = 0;
      try { 개수 = fs.readdirSync(tmp).length; } catch (e) {}
      if (개수 === times.length) {
        for (let i = 0; i < times.length; i++) {
          const from = path.join(tmp, (i + 1) + ".png");
          try { if (madeOk(from)) { fs.rmSync(out[i], { force: true }); fs.renameSync(from, out[i]); } }
          catch (e) {}
        }
      }
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
      resolve();
    };
    ff.on("close", done);
    ff.on("error", done);
  });
}

/* 느리지만 언제나 맞는 길: -ss 를 입력 뒤에 두면 처음부터 풀어가며 정확히 맞춘다.
   앞의 두 길이 모두 실패한 자리에만 쓴다 (한 장마다 처음부터 풀므로 느리다). */
function grabByDecode(filePath, times, out, ctl) {
  return grabEach(times, (i) => [
    "-v", "error", "-i", filePath,
    "-ss", String(times[i]), "-frames:v", "1", "-y", out[i],
  ], ctl);
}

/* 지정한 시각들의 원본 해상도 프레임을 PNG 로 저장한다.
   jobId 를 주면 한 장마다 grabProgress 로 알리고, cancelScan 으로 멈출 수 있다. */
ipcMain.handle("grabPNGs", async (e, { filePath, times, outDir, prefix, jobId }) => {
  fs.mkdirSync(outDir, { recursive: true });
  const out = times.map((_, i) => path.join(outDir, `${prefix}_CUT${i + 1}.png`));
  for (const f of out) { try { fs.rmSync(f, { force: true }); } catch (e) {} }

  /* 진행 알림 — 다시 뽑기(retry)는 '빠진 것 채우는 중' 으로 따로 센다 */
  let 단계 = "", 몇째 = 0, 전체 = 0, 알린때 = 0;
  const ctl = { killed: false, procs: new Set(), tick: () => {
    몇째++;
    const now = Date.now();
    if (!jobId || (now - 알린때 < 150 && 몇째 < 전체)) return;
    알린때 = now;
    try { e.sender.send("grabProgress", { jobId, stage: 단계, done: 몇째, total: 전체 }); }
    catch (x) {}
  } };
  const 시작 = (s, n) => { 단계 = s; 몇째 = 0; 전체 = n; 알린때 = 0; };
  if (jobId) CANCEL.set(jobId, () => {
    ctl.killed = true;
    for (const p of ctl.procs) { try { p.kill("SIGKILL"); } catch (x) {} }
  });

  try {
    const info = await probeViaFfmpeg(filePath);
    const fps = (info && info.fps) || 24;
    const 늦게시작 = !!(info && Math.abs(info.start || 0) > 0.001);

    시작("save", times.length);
    if (늦게시작) await grabByScan(filePath, times, out, fps, ctl);
    else await grabBySeek(filePath, times, out, ctl);

    /* 빠진 자리가 있으면 다음 길로 넘어간다.
       ★ 늦게 시작하는 그릇에서 앞쪽 -ss 로 되돌아가면 '다른 장' 이 나온다.
         없는 것보다 나쁘므로, 그쪽은 느리지만 확실한 길로만 다시 시도한다. */
    const 빠진자리 = () => out.map((f, i) => (madeOk(f) ? -1 : i)).filter((i) => i >= 0);
    let missing = 빠진자리();
    if (missing.length && !늦게시작 && !ctl.killed) {
      시작("retry", missing.length);
      await grabByScan(filePath, missing.map((i) => times[i]),
                       missing.map((i) => out[i]), fps, ctl);
      missing = 빠진자리();
    }
    if (missing.length && !ctl.killed) {
      시작("retry", missing.length);
      await grabByDecode(filePath, missing.map((i) => times[i]),
                         missing.map((i) => out[i]), ctl);
      missing = 빠진자리();
    }
    if (ctl.killed) return { ok: false, aborted: true };
    /* 끝내 못 뽑은 자리는 숨기지 않고 알려준다 — 화면 쪽이 그 컷을 건너뛴다 */
    return { ok: missing.length < out.length, files: out, missing };
  } finally {
    if (jobId) CANCEL.delete(jobId);
  }
});

/* 취소 */
const CANCEL = new Map();
ipcMain.handle("cancelScan", (_e, jobId) => {
  const fn = CANCEL.get(jobId);
  if (fn) fn();
  return { ok: true };
});

/* =========================================================================
   미리보기용 사본 만들기
   -------------------------------------------------------------------------
   ★ 추출은 ffmpeg 가 하므로 ProRes·DNxHD·AVI·WMV·MPEG-TS 도 문제없이 된다.
     그런데 결과 화면의 재생기는 크롬이 돌린다. 크롬은 저런 형식을 열지 못해서,
     추출은 멀쩡히 끝났는데 재생 칸만 까맣게 죽어 있었다 — 안내도 없었다.
   그래서 크롬이 못 여는 영상일 때만, 결과 폴더에 작은 mp4 사본을 하나 만든다.
   한 번 만들어두면 다음부터는 그대로 다시 쓴다 (원본은 건드리지 않는다).
   ========================================================================= */
const PREVIEW = new Map();
ipcMain.handle("makePreview", async (e, { src, dest, jobId }) => {
  const info = await probeViaFfmpeg(src);
  const iw = (info && info.width) || 0;
  const 길이 = (info && info.duration) || 0;
  /* ★ 화질을 어디까지 지킬 것인가.
     처음에는 1280 · crf28 로 만들었다. 그런데 4K 마스터를 올려놓고 보면
     "원본 화질이 아닌 느낌" 이 그대로 드러난다 — 이 칸으로 레퍼런스를
     들여다보는 사람에게는 그것이 곧 화질이다.
     재어 보니 4K 를 그대로 만들어도 걸리는 시간이 같았다. 오래 걸리는 쪽은
     인코딩이 아니라 '원본을 읽어 오는 것' 이기 때문이다 (1.3GB 를 네트워크
     드라이브에서 읽는 데 12초, 4K 로 만들든 720p 로 만들든 12초).
     그래서 줄이지 않는다 — 원본 해상도 그대로 만든다.
     아주 긴 영상만 파일이 지나치게 커지지 않게 1920 으로 낮춘다. */
  const 긴영상 = 길이 > 600;                      // 10분이 넘으면
  const W = (긴영상 && iw > 1920) ? (1920 & ~1) : 0;   // 0 = 줄이지 않는다
  const 목표폭 = W || iw;
  /* 이미 만들어 둔 사본이 있어도, 그때보다 지금 기준이 높아졌으면 다시 만든다.
     ★ 예전에는 '파일이 있으면 무조건 다시 쓴다' 였다. 그래서 화질 기준을
       올려도 옛날에 만든 흐린 사본이 계속 나왔다 — 고친 것이 안 고쳐진 것처럼
       보이던 원인이다. */
  try {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 4096) {
      const 옛것 = await probeViaFfmpeg(dest);
      if (옛것 && 옛것.ok && 옛것.width && (!목표폭 || 옛것.width >= 목표폭 - 2))
        return { ok: true, path: dest, reused: true };
    }
  } catch (x) {}
  return new Promise((resolve) => {
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (x) {}
    const tmp = dest + ".만드는중";
    const ff = spawn(ffmpegPath(), [
      "-v", "info", "-hide_banner", "-y",
      "-i", src,
      "-map", "0:v:0", "-map", "0:a:0?",       // 소리는 있으면 넣는다
      /* W 가 0 이면 줄이지 않는다 (원본 해상도 그대로) */
      ...(W ? ["-vf", "scale=" + W + ":-2"] : []),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      /* 되감기를 자주 하는 칸이라 열쇠장(키프레임)을 촘촘히 둔다 */
      "-g", "48",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      "-c:a", "aac", "-b:a", "128k",
      "-f", "mp4", tmp,
    ], { windowsHide: true });

    let dur = 0, err = "", killed = false;
    PREVIEW.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
    ff.stderr.on("data", (d) => {
      const t = d.toString();
      if (!dur) {
        const m = t.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        if (m) dur = (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
      }
      const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
      if (ts && dur > 0) {
        const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
        e.sender.send("prevProgress",
          { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)) });
      }
      if (err.length < 4000) err += t;
    });
    ff.on("error", (x) => {
      PREVIEW.delete(jobId);
      resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message });
    });
    ff.on("close", (code) => {
      PREVIEW.delete(jobId);
      if (killed || code !== 0) {
        try { fs.unlinkSync(tmp); } catch (x) {}
        return resolve(killed ? { ok: false, aborted: true }
                              : { ok: false, error: readErr(err, null) });
      }
      /* 다 만든 뒤에야 제 이름을 붙인다 — 중간에 끊긴 반쪽짜리를 다음에 쓰면 안 된다 */
      try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
      catch (x) { return resolve({ ok: false, error: String(x.message || x) }); }
      resolve({ ok: true, path: dest });
    });
  });
});
ipcMain.handle("cancelPreview", (_e, jobId) => {
  const fn = PREVIEW.get(jobId);
  if (fn) fn();
  return { ok: true };
});

/* =========================================================================
   파일 자리 맞추기
   -------------------------------------------------------------------------
   컷을 손으로 정리하면(병합·분할·교체) 저장 폴더의 CUT 번호가 목록과 어긋난다.
   그림을 다시 뽑아 쓰면 확실하지만, 컷이 많은 작업에서는 그때마다 몇 십 초가
   걸린다 — 그림 내용은 그대로이고 '번호'만 밀린 것이 대부분이기 때문이다.
   그래서 화면 쪽이 "무엇을 무엇으로" 만 정해서 보내고, 여기서는 이름만 바꾼다.
   ★ 서로 자리를 맞바꾸는 경우가 있으므로 반드시 두 걸음으로 옮긴다.
     한 번에 옮기면 아직 옮기지 않은 파일을 덮어써 버린다.
   ========================================================================= */
ipcMain.handle("arrangeFiles", (_e, { moves, remove, copy }) => {
  const 옮김 = [], 없음 = [];
  const 목록 = (moves || []).filter((m) => m && m.from && m.to && m.from !== m.to);
  try {
    for (const m of 목록) {
      if (!fs.existsSync(m.from)) { 없음.push(m.from); continue; }
      m.tmp = m.to + ".자리옮기는중";
      try { fs.mkdirSync(path.dirname(m.to), { recursive: true }); } catch (x) {}
      fs.renameSync(m.from, m.tmp);
      옮김.push(m);
    }
    for (const m of 옮김) {
      try { fs.rmSync(m.to, { force: true }); } catch (x) {}
      fs.renameSync(m.tmp, m.to);
    }
  } catch (e) {
    /* 도중에 멈췄으면 임시 이름으로 남은 것을 되돌려 놓는다 — 반쪽으로 두지 않는다 */
    for (const m of 옮김) {
      try { if (fs.existsSync(m.tmp)) fs.renameSync(m.tmp, m.from); } catch (x) {}
    }
    return { ok: false, error: String(e.message || e) };
  }
  /* 복사 — 즐겨찾기처럼 '원래 자리는 그대로 두고 사본을 따로 두는' 경우에 쓴다 */
  let 베낌 = 0;
  for (const c of (copy || [])) {
    try {
      if (!c || !c.from || !c.to || !fs.existsSync(c.from)) { 없음.push(c && c.from); continue; }
      fs.mkdirSync(path.dirname(c.to), { recursive: true });
      fs.copyFileSync(c.from, c.to);
      베낌++;
    } catch (x) {}
  }
  let 지움 = 0;
  for (const p of (remove || [])) {
    try { if (p && fs.existsSync(p) && fs.statSync(p).isFile()) { fs.rmSync(p, { force: true }); 지움++; } }
    catch (x) {}
  }
  return { ok: true, moved: 옮김.length, copied: 베낌, removed: 지움, missing: 없음 };
});

/* =========================================================================
   구간을 영상으로 잘라내기
   -------------------------------------------------------------------------
   프레임을 연속으로 뽑는 길은 이미 있지만, 소리가 없고 파일이 수백 장이 된다.
   레퍼런스로 "이 구간" 을 통째로 남기고 싶을 때가 있어서 영상으로도 뽑는다.
     · 그대로   — 다시 만들지 않고 잘라내기만 한다. 화질·소리 100% 원본.
                  다만 잘리는 자리가 열쇠장(키프레임)까지 밀릴 수 있다.
     · 정확히   — 딱 그 구간으로 다시 만든다. 해상도는 원본 그대로 두고
                  화질을 아주 높게(crf 16) 잡아 눈으로는 차이가 없게 한다.
   ========================================================================= */
const CLIP = new Map();

/* 원본이 '편집용 그릇' 인지 본다.
   ProRes·DNxHD 처럼 편집실에서 쓰는 것, 10bit·4:2:2·4:4:4 처럼 색을 넉넉히 담은 것은
   H.264(8bit 4:2:0)로 옮기면 색이 깎인다. 그런 원본만 ProRes 로 뽑는다.
   그 밖의 보통 영상(대개 8bit 4:2:0 H.264)은 H.264 로 뽑는 것이 원본과 같은 자리다. */
function 편집용원본(codec, pix) {
  if (/prores|dnxhd|dnxhr|cfhd|v210|v410|ffv1|huffyuv|utvideo|rawvideo|qtrle/i.test(codec || "")) return true;
  if (/p10|p12|p14|p16|422|444/i.test(pix || "")) return true;
  return false;
}
function 영상속내용(file) {
  return new Promise((resolve) => {
    execFile(ffprobePath(), [
      "-v", "error", "-select_streams", "v:0",
      "-show_entries", "stream=codec_name,pix_fmt", "-of", "json", file,
    ], { maxBuffer: 1 << 20, timeout: 20000 }, (err, stdout) => {
      let s = null;
      if (!err) try { s = (JSON.parse(stdout).streams || [])[0] || null; } catch (e) {}
      if (s && s.codec_name) return resolve({ codec: s.codec_name, pix: s.pix_fmt });
      /* ★ ffprobe 는 설치 파일에 없다 — ffmpeg 가 읽은 것으로 대신한다.
         이것이 없으면 사용자 컴퓨터에서는 ProRes 원본도 늘 H.264 로 뽑혔다. */
      매체속내용(file).then((m) => resolve(m ? { codec: m.vcodec, pix: m.pix } : {}));
    });
  });
}

/* =========================================================================
   구간을 영상으로 뽑기
   -------------------------------------------------------------------------
   ★ 왜 '다시 만들기' 인가.
     자르기만 하고 다시 만들지 않으면(-c copy) 훨씬 빠르지만, 시작 자리가
     반드시 열쇠장(키프레임)이어야 한다. 영상은 대부분의 장을 '앞 장과 무엇이
     다른가' 로만 적어 두기 때문에, 열쇠장이 아닌 자리에서는 그림을 세울 수가 없다.
     그래서 인점보다 앞선 열쇠장까지 되돌아가 시작한다 — 열쇠장 간격이 2초면
     앞이 최대 2초 더 붙는다. 잡은 구간과 다른 영상이 나오는 셈이다.
   그래서 여기서는 언제나 딱 그 구간으로 다시 만든다.
   해상도·초당 장수는 손대지 않고(원본 그대로), 화질만 아주 높게 잡는다.
   ========================================================================= */
ipcMain.handle("clipRange", async (e, { src, destNoExt, start, dur, jobId }) => {
  if (!(dur > 0)) return { ok: false, error: "구간이 너무 짧습니다" };
  const 속 = await 영상속내용(src);
  const 편집용 = 편집용원본(속.codec, 속.pix);

  const 계획 = 편집용
    ? [{ 이름: "prores", ext: ".mov",
         args: ["-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0",
                "-pix_fmt", "yuv422p10le", "-c:a", "pcm_s16le"] },
       /* ProRes 로 못 만들면 H.264 로라도 남긴다 — 빈손으로 끝내지 않는다 */
       { 이름: "h264", ext: ".mp4",
         args: ["-c:v", "libx264", "-preset", "fast", "-crf", "15",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k",
                "-movflags", "+faststart"] }]
    : [{ 이름: "h264", ext: ".mp4",
         args: ["-c:v", "libx264", "-preset", "fast", "-crf", "15",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k",
                "-movflags", "+faststart"] }];

  let 마지막오류 = "만들지 못했습니다";
  for (const p of 계획) {
    const dest = 빈자리(destNoExt + p.ext);
    const tmp = dest.slice(0, dest.length - p.ext.length) + ".만드는중" + p.ext;
    const r = await new Promise((resolve) => {
      const ff = spawn(ffmpegPath(), [
        "-v", "info", "-hide_banner", "-y",
        "-ss", String(start), "-i", src, "-t", String(dur),
        "-map", "0:v:0", "-map", "0:a?",
        ...p.args, tmp,
      ], { windowsHide: true });
      let err = "", killed = false;
      CLIP.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
      ff.stderr.on("data", (d) => {
        const t = d.toString();
        const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
        if (ts) {
          const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
          const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
          e.sender.send("clipProgress",
            { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)) });
        }
        if (err.length < 4000) err += t;
      });
      ff.on("error", (x) => {
        CLIP.delete(jobId);
        resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message });
      });
      ff.on("close", (code) => {
        CLIP.delete(jobId);
        if (killed) { try { fs.rmSync(tmp, { force: true }); } catch (x) {}
                      return resolve({ ok: false, aborted: true }); }
        if (code !== 0) { try { fs.rmSync(tmp, { force: true }); } catch (x) {}
                          return resolve({ ok: false, error: readErr(err, null) }); }
        try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
        catch (x) { return resolve({ ok: false, error: String(x.message || x) }); }
        let size = 0;
        try { size = fs.statSync(dest).size; } catch (x) {}
        resolve({ ok: true, path: dest, size, kind: p.이름,
                  codec: 속.codec || "", pix: 속.pix || "" });
      });
    });
    if (r.ok || r.aborted) return r;
    마지막오류 = r.error || 마지막오류;
  }
  return { ok: false, error: 마지막오류 };
});
ipcMain.handle("clipCancel", (_e, jobId) => {
  const fn = CLIP.get(jobId);
  if (fn) fn();
  return { ok: true };
});

/* =========================================================================
   구간을 소리만 뽑기
   -------------------------------------------------------------------------
   ★ 왜 따로 두는가.
     [구간 영상] 은 그림까지 다시 만드느라 무겁다. 그런데 레퍼런스를 모을 때는
     "이 대사" · "이 효과음" 처럼 소리만 필요한 때가 많다. 소리만 뽑으면
     한두 초면 끝나고 파일도 몇 십 분의 일이다.

   화면 쪽은 언제나 "원본 그대로" 로만 부른다 — 다시 만들지 않고 떠내기만 하므로
   소리가 하나도 깎이지 않고, 가장 빠르고, 파일도 가장 작다. 고를 일이 아니다.
     · copy — 담긴 방식(aac·mp3·wav)에 맞는 그릇을 골라 그대로 떠낸다
     · wav  — 그대로 떠내면 아무 데서도 안 열리는 방식일 때 여기가 받아낸다 (무압축)
     · mp3  — 320k. 지금 화면에서는 쓰지 않지만 같은 통로로 열려 있다
   ========================================================================= */
/* 소리가 어떤 방식으로 담겨 있는지 본다 (없으면 null).
   ★ ffprobe 로 먼저 물어보되, 없으면 ffmpeg 가 뱉는 글에서 읽어낸다.
     설치 파일에는 ffmpeg 만 들어가고 ffprobe 는 들어가지 않는다.
     그래서 ffprobe 만 믿으면, 만든 사람 컴퓨터(PATH 에 ffprobe 가 깔려 있다)
     에서는 멀쩡한데 사용자 컴퓨터에서는 어떤 영상이든
     "소리가 들어 있지 않습니다" 라고 답하게 된다 — 있지도 않은 병을 만드는 셈이다.
     probe 가 같은 방식으로 대비하고 있으니 여기도 그렇게 한다. */
function 소리속내용(file) {
  const 프로브 = () => new Promise((resolve) => {
    execFile(ffprobePath(), [
      "-v", "error", "-select_streams", "a:0",
      "-show_entries", "stream=codec_name,channels,sample_rate", "-of", "json", file,
    ], { maxBuffer: 1 << 20, timeout: 20000, windowsHide: true }, (err, stdout) => {
      if (err) return resolve(null);
      try {
        const a = (JSON.parse(stdout).streams || [])[0];
        resolve(a && a.codec_name ? a : null);
      } catch (e) { resolve(null); }
    });
  });
  /* ffmpeg 는 파일을 열어보고 이런 줄을 뱉는다 —
     Stream #0:1(und): Audio: aac (LC) (mp4a / 0x...), 48000 Hz, stereo, fltp, 128 kb/s */
  const 에프엠 = () => new Promise((resolve) => {
    execFile(ffmpegPath(), ["-hide_banner", "-i", file],
      { maxBuffer: 1 << 22, timeout: 30000, windowsHide: true }, (err, stdout, stderr) => {
        const txt = String(stderr || "") + String(stdout || "");
        const m = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Audio:\s*([^\s,(]+)([^\n]*)/);
        if (!m) return resolve(null);
        const 뒤 = m[2] || "";
        const hz = 뒤.match(/(\d+)\s*Hz/);
        const ch = /\bmono\b/.test(뒤) ? 1
                 : /\bstereo\b/.test(뒤) ? 2
                 : (뒤.match(/,\s*(\d+)\s*channels/) || [])[1];
        resolve({ codec_name: m[1], channels: ch ? +ch : 0,
                  sample_rate: hz ? +hz[1] : 0 });
      });
  });
  return 프로브().then((a) => a || 에프엠());
}
/* 담긴 방식마다 '그대로 떠낼 때' 쓸 수 있는 그릇.
   ★ 예전에는 opus → .opus · vorbis → .ogg · flac → .flac 처럼 무엇이든 그대로 떴다.
     그런데 유튜브에서 받은 영상은 소리가 대개 opus 라, 뽑은 .opus 를 윈도우 기본
     재생기도 프리미어도 열지 못했다 — 팟플레이어 같은 것을 깔아야만 들렸다.
     떠내기는 했는데 쓸 수가 없는 파일이었던 셈이다.
   그래서 어디서나 바로 열리는 방식(aac · mp3 · wav)만 그대로 뜨고,
   나머지는 WAV 로 푼다. WAV 는 무압축이라 푸는 동안 소리가 하나도 깎이지 않는다
   (원본에 담긴 소리 그대로이고, 파일만 커진다). */
const 소리그릇 = {
  aac: ".m4a", mp3: ".mp3",
  pcm_s16le: ".wav", pcm_s24le: ".wav", pcm_s32le: ".wav", pcm_f32le: ".wav",
};
/* WAV 로 풀 때의 깊이. 16bit 보다 촘촘하게 담긴 무손실 원본(flac·alac 등)은
   24bit 로 풀어야 깎이지 않는다. 손실 압축(opus·vorbis·ac3...)은 16bit 로 충분하다. */
const 촘촘한소리 = /^(flac|alac|truehd|mlp|pcm_s24|pcm_s32|pcm_f32|pcm_f64|wavpack|tta|ape)/;
const 풀깊이 = (codec) => 촘촘한소리.test(codec) ? "pcm_s24le" : "pcm_s16le";
ipcMain.handle("audioRange", async (e, { src, destNoExt, start, dur, kind, jobId }) => {
  if (!(dur > 0)) return { ok: false, error: "구간이 너무 짧습니다" };
  const 속 = await 소리속내용(src);
  if (!속 || !속.codec_name)
    return { ok: false, error: "이 영상에는 소리가 들어 있지 않습니다." };

  const codec = String(속.codec_name).toLowerCase();
  let 방식 = kind || "copy";
  if (방식 === "copy" && !소리그릇[codec]) 방식 = "wav";   // 그대로는 못 뜨는 방식이다

  const 계획 = {
    copy: { ext: 소리그릇[codec] || ".m4a", args: ["-c:a", "copy"], 이름: "원본 그대로" },
    wav:  { ext: ".wav", args: ["-c:a", 풀깊이(codec)], 이름: "WAV" },
    mp3:  { ext: ".mp3", args: ["-c:a", "libmp3lame", "-b:a", "320k"], 이름: "MP3 320k" },
  }[방식];

  const dest = 빈자리(destNoExt + 계획.ext);
  const tmp = dest.slice(0, dest.length - 계획.ext.length) + ".만드는중" + 계획.ext;
  return await new Promise((resolve) => {
    const ff = spawn(ffmpegPath(), [
      "-v", "info", "-hide_banner", "-y",
      "-ss", String(start), "-i", src, "-t", String(dur),
      "-map", "0:a:0", "-vn",
      ...계획.args, tmp,
    ], { windowsHide: true });
    let err = "", killed = false;
    CLIP.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
    ff.stderr.on("data", (d) => {
      const t = d.toString();
      const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
      if (ts) {
        const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
        e.sender.send("clipProgress",
          { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)) });
      }
      if (err.length < 4000) err += t;
    });
    ff.on("error", (x) => {
      CLIP.delete(jobId);
      resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message });
    });
    ff.on("close", (code) => {
      CLIP.delete(jobId);
      if (killed) { try { fs.rmSync(tmp, { force: true }); } catch (x) {}
                    return resolve({ ok: false, aborted: true }); }
      if (code !== 0) { try { fs.rmSync(tmp, { force: true }); } catch (x) {}
                        return resolve({ ok: false, error: readErr(err, null) }); }
      try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
      catch (x) { return resolve({ ok: false, error: String(x.message || x) }); }
      let size = 0;
      try { size = fs.statSync(dest).size; } catch (x) {}
      resolve({ ok: true, path: dest, size, kind: 방식, 이름: 계획.이름,
                codec, channels: 속.channels || 0, rate: +(속.sample_rate || 0) });
    });
  });
});

/* =========================================================================
   프리미어에 바로 들어가는 사본 만들기
   -------------------------------------------------------------------------
   ★ 왜 필요한가.
     mkv · webm 은 그릇부터 프리미어가 모른다. 그릇이 mp4 여도 속이 VP9 · AV1 ·
     opus 면 역시 못 연다 — 유튜브에서 최고 화질로 받은 영상이 대개 이렇다
     (4K 는 H.264 로는 아예 올라와 있지 않다). 그래서 받은 영상을 프리미어에
     끌어다 놓으면 "지원하지 않는 형식" 이 떴고, 따로 변환 프로그램을 거쳐야 했다.
   ★ 어떻게 옮기는가 — 되도록 다시 만들지 않는다. 그릇은 사용자가 고른다.
     · 그릇만 문제면(mkv 속 H.264 + aac 등) 속은 그대로 두고 그릇만 바꾼다.
       몇 초면 끝나고 화질·소리가 100% 그대로다. (mp4 · mov 어느 쪽이든)
     · 그림을 다시 만들어야 하면
         MOV — ProRes 422 HQ. 편집실에서 가장 흔히 주고받는 중간 형식이다.
               장마다 따로 담겨 있어 타임라인에서 가볍고, 10bit 4:2:2 라 색을
               깎지 않는다. 대신 크다 (1080p 1분에 약 1.3GB, 4K 는 그 네 배).
         MP4 — H.264 아주 높은 화질(crf 15). 눈으로는 차이가 없고 파일이 작다.
               어디서나 열리지만 한 번 더 손실 압축을 거친다.
     · 소리가 모르는 방식(opus 등)이면
         MOV — WAV(PCM)로 푼다. 무압축이라 깎이지 않는다.
         MP4 — mp4 는 PCM 을 담지 못해 AAC 320k 로 만든다.
   ★ ffprobe 는 설치 파일에 들어가지 않는다. 그래서 ffmpeg 가 뱉는 글에서 읽는다.
   ========================================================================= */
function 매체속내용(file) {
  return new Promise((resolve) => {
    execFile(ffmpegPath(), ["-hide_banner", "-i", file],
      { maxBuffer: 1 << 22, timeout: 30000, windowsHide: true }, (err, stdout, stderr) => {
        const txt = String(stderr || "") + String(stdout || "");
        /* Input #0, matroska,webm, from '...':
           Stream #0:0(eng): Video: vp9 (Profile 0), yuv420p(tv, bt709), 3840x2160, ...
           Stream #0:1(eng): Audio: opus, 48000 Hz, stereo, fltp */
        const im = txt.match(/Input #0,\s*(.+?),\s*from\s/);
        const vm = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Video:\s*([^\s,(]+)([^\n]*)/);
        const am = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Audio:\s*([^\s,(]+)/);
        const dm = txt.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        if (!vm && !am) return resolve(null);
        const pm = vm ? vm[2].match(/,\s*((?:yuv|yuvj|rgb|bgr|gbr|gray|nv|p0|ya)[a-z0-9]*)/i) : null;
        const sm = vm ? vm[2].match(/,\s*(\d{2,5})x(\d{2,5})/) : null;
        const fm = vm ? vm[2].match(/([\d.]+)\s*fps/) : null;
        resolve({
          format: im ? im[1] : "",
          vcodec: vm ? vm[1].toLowerCase() : "",
          pix: pm ? pm[1].toLowerCase() : "",
          width: sm ? +sm[1] : 0, height: sm ? +sm[2] : 0, fps: fm ? +fm[1] : 0,
          acodec: am ? am[1].toLowerCase() : "",
          duration: dm ? (+dm[1]) * 3600 + (+dm[2]) * 60 + parseFloat(dm[3]) : 0,
        });
      });
  });
}
/* 프리미어가 그대로 여는 것들 */
const 프리미어그림 = /^(h264|hevc|prores|dnxhd|cfhd|mpeg2video|mpeg1video|mpeg4|mjpeg|dvvideo|wmv3|vc1|v210|qtrle|png)$/;
const 프리미어소리 = /^(aac|mp3|mp2|pcm_[a-z0-9]+|wmav2|wmapro)$/;
const 프리미어못여는그릇 = /\.(mkv|webm|flv|f4v|ogv|ogg|rm|rmvb|divx|y4m|3g2)$/i;

function 프리미어진단(file, 속) {
  const 까닭 = [];
  if (프리미어못여는그릇.test(file))
    까닭.push(path.extname(file).slice(1).toLowerCase() + " 그릇");
  if (속.vcodec && !프리미어그림.test(속.vcodec)) 까닭.push("그림 " + 속.vcodec);
  if (속.acodec && !프리미어소리.test(속.acodec)) 까닭.push("소리 " + 속.acodec);
  return 까닭;
}

/* mp4 그릇에 그대로 담을 수 있는 것 (ProRes · PCM 등은 mov 에만 담긴다) */
const mp4그림 = /^(h264|hevc|mpeg4|mpeg2video|mpeg1video)$/;
const mp4소리 = /^(aac|mp3)$/;
/* 고른 그릇(mp4 · mov)으로 옮길 때 무엇을 그대로 두고 무엇을 다시 만드는가 */
function 변환계획(속, 그릇) {
  const v = 속.vcodec, a = 속.acodec;
  /* PPT 용 — 프리미어는 여는데 파워포인트가 못 올리는 영상이 있다 (HEVC · ProRes ·
     10bit · 4:4:4 등). 무엇이 걸렸는지 가리지 않고 그림을 늘 다시 만든다.
     H.264 8bit 4:2:0 + AAC 가 든 mp4 는 파워포인트가 가장 탈 없이 받는다.
     4:2:0 은 가로·세로가 짝수여야 해서 홀수면 한 줄을 잘라 낸다. */
  if (그릇 === "ppt") {
    const 소리그대로 = !a || a === "aac";
    return {
      ext: ".mp4", 끝: "_PPT용", remux: false,
      그림: ["-c:v", "libx264", "-preset", "fast", "-crf", "15", "-profile:v", "high",
             "-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2"],
      소리: !a ? [] : 소리그대로 ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "320k"],
      video: "H.264 8bit (새로 인코딩)",
      audio: !a ? "" : 소리그대로 ? "그대로" : "AAC 320k",
    };
  }
  if (그릇 === "mp4") {
    const 그림그대로 = mp4그림.test(v), 소리그대로 = !a || mp4소리.test(a);
    return {
      ext: ".mp4", remux: 그림그대로 && 소리그대로,
      그림: 그림그대로
        ? ["-c:v", "copy", ...(v === "hevc" ? ["-tag:v", "hvc1"] : [])]
        : ["-c:v", "libx264", "-preset", "fast", "-crf", "15", "-pix_fmt", "yuv420p"],
      소리: !a ? [] : 소리그대로 ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "320k"],
      video: 그림그대로 ? "그대로" : "H.264 (아주 높은 화질)",
      audio: !a ? "" : 소리그대로 ? "그대로" : "AAC 320k",
    };
  }
  const 그림그대로 = 프리미어그림.test(v), 소리그대로 = !a || 프리미어소리.test(a);
  return {
    ext: ".mov", remux: 그림그대로 && 소리그대로,
    그림: 그림그대로
      ? ["-c:v", "copy", ...(v === "hevc" ? ["-tag:v", "hvc1"] : [])]
      : ["-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0", "-pix_fmt", "yuv422p10le"],
    소리: !a ? [] : 소리그대로 ? ["-c:a", "copy"] : ["-c:a", 풀깊이(a)],
    video: 그림그대로 ? "그대로" : "ProRes 422 HQ",
    audio: !a ? "" : 소리그대로 ? "그대로" : "WAV (무압축)",
  };
}
/* 사본이 놓일 자리 — PPT 용은 [영상_PPT용.mp4] 로, 프리미어용 mp4 와 겹치지 않게 */
const 사본자리 = (destNoExt, 계획) =>
  (계획.끝 ? destNoExt.replace(/_프리미어용$/, "") + 계획.끝 : destNoExt) + 계획.ext;
/* 전에 만들어 둔 사본인가 (원본보다 나중에 만든 것만) */
function 만들어둔것(dest, src) {
  try {
    const d = fs.statSync(dest), s = fs.statSync(src);
    return d.size > 4096 && d.mtimeMs >= s.mtimeMs;
  } catch (x) { return false; }
}

ipcMain.handle("premiereCheck", async (_e, src, destNoExt) => {
  const 속 = await 매체속내용(src);
  if (!속 || !속.vcodec) return { ok: false };
  const 까닭 = 프리미어진단(src, 속);
  /* 그릇마다 무엇이 바뀌는지와, 전에 만들어 둔 것이 있는지 */
  const plans = {};
  for (const 그릇 of ["mp4", "mov", "ppt"]) {
    const p = 변환계획(속, 그릇);
    const 자리 = destNoExt ? 사본자리(destNoExt, p) : "";
    plans[그릇] = { remux: p.remux, video: p.video, audio: p.audio,
                    existing: 자리 && 만들어둔것(자리, src) ? 자리 : "" };
  }
  let size = 0;
  try { size = fs.statSync(src).size; } catch (x) {}
  return { ok: true, need: 까닭.length > 0, reasons: 까닭, plans, size,
           duration: 속.duration, vcodec: 속.vcodec, acodec: 속.acodec };
});

const PREMIERE = new Map();
ipcMain.handle("premiereMake", async (e, { src, destNoExt, jobId, format }) => {
  const 속 = await 매체속내용(src);
  if (!속 || !속.vcodec) return { ok: false, error: "영상 정보를 읽지 못했습니다" };

  const 계획 = 변환계획(속, format === "mp4" || format === "ppt" ? format : "mov");
  const { ext, 그림, 소리 } = 계획;

  /* 이미 만들어 둔 것이 있으면 그대로 쓴다 */
  const dest = 사본자리(destNoExt, 계획);
  if (만들어둔것(dest, src)) {
    let size = 0;
    try { size = fs.statSync(dest).size; } catch (x) {}
    return { ok: true, path: dest, size, reused: true, remux: 계획.remux };
  }

  try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (x) {}
  const tmp = dest.slice(0, -ext.length) + ".만드는중" + ext;
  const dur = 속.duration || 0;
  return await new Promise((resolve) => {
    const ff = spawn(ffmpegPath(), [
      "-v", "info", "-hide_banner", "-y",
      "-i", src,
      "-map", "0:v:0", "-map", "0:a:0?",
      ...그림, ...소리,
      "-map_metadata", "0", "-movflags", "+faststart",
      tmp,
    ], { windowsHide: true });
    let err = "", killed = false;
    PREMIERE.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
    ff.stderr.on("data", (d) => {
      const t = d.toString();
      const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
      if (ts && dur > 0) {
        const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
        e.sender.send("premiereProgress",
          { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)) });
      }
      if (err.length < 4000) err += t;
    });
    ff.on("error", (x) => {
      PREMIERE.delete(jobId);
      resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message });
    });
    ff.on("close", (code) => {
      PREMIERE.delete(jobId);
      if (killed || code !== 0) {
        try { fs.rmSync(tmp, { force: true }); } catch (x) {}
        return resolve(killed ? { ok: false, aborted: true }
                              : { ok: false, error: readErr(err, null) });
      }
      try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
      catch (x) { return resolve({ ok: false, error: String(x.message || x) }); }
      let size = 0;
      try { size = fs.statSync(dest).size; } catch (x) {}
      resolve({ ok: true, path: dest, size, remux: 계획.remux,
                video: 계획.video, audio: 계획.audio });
    });
  });
});
ipcMain.handle("premiereCancel", (_e, jobId) => {
  const fn = PREMIERE.get(jobId);
  if (fn) fn();
  return { ok: true };
});

/* =========================================================================
   용량 줄이기 — "200MB 이하로 올려 주세요" 같은 한도에 맞춰 다시 만든다
   -------------------------------------------------------------------------
   목표 용량을 길이로 나눠 초당 쓸 수 있는 양을 정하고 H.264 + AAC mp4 로 만든다.
   ★ 한 번에 겨누는 방식이라 조금 넘칠 수 있다. 목표의 94% 를 겨누고,
     그래도 넘치면 넘친 만큼 덜어서 한 번 더 만든다.
   ★ 쓸 수 있는 양에 비해 화면이 크면 뭉개진다 — 그때는 1080p · 720p … 로 줄인다
     (한 화소에 쓰는 양이 너무 적어지지 않을 때까지).
   진행률 · 그만두기는 코덱 변환과 같은 통로(premiereProgress · premiereCancel)를 쓴다.
   ========================================================================= */
ipcMain.handle("shrinkMake", async (e, { src, dest, jobId, targetMB }) => {
  const 속 = await 매체속내용(src);
  if (!속 || !속.vcodec) return { ok: false, error: "영상 정보를 읽지 못했습니다" };
  const dur = 속.duration || 0;
  if (!(dur > 0)) return { ok: false, error: "영상 길이를 읽지 못했습니다" };
  const MB = Math.max(0.01, +targetMB || 200), 목표 = MB * 1048576;

  /* 같은 목표로 전에 만들어 둔 것이 있으면 그대로 쓴다 */
  if (만들어둔것(dest, src)) {
    let size = 0;
    try { size = fs.statSync(dest).size; } catch (x) {}
    if (size <= 목표) return { ok: true, path: dest, size, reused: true };
  }

  const 소리k = 속.acodec ? (목표 * 8 / dur < 1.5e6 ? 96 : 128) : 0;
  let 영상b = 목표 * 8 * 0.94 / dur - 소리k * 1000;
  if (영상b < 150e3)
    return { ok: false, error: `${Math.floor(dur / 60)}분 ${Math.round(dur % 60)}초 영상을 ${MB}MB 에 담으면 ` +
      `화면이 알아볼 수 없을 만큼 뭉개집니다 — 목표 용량을 늘려 주세요` };

  /* 화면 크기 — 짧은 변 기준으로 1080 · 720 … 까지 내려 본다 */
  const w = 속.width || 1920, h = 속.height || 1080, fps = Math.min(속.fps || 30, 60);
  const 짧은 = Math.min(w, h);
  let 짧게 = 짧은;
  for (const s of [짧은, ...[1440, 1080, 720, 540, 480, 360].filter((s) => s < 짧은)]) {
    짧게 = s;
    const k = s / 짧은;
    if (영상b / (w * k * h * k * fps) >= 0.045) break;
  }
  const vf = 짧게 < 짧은
    ? (w <= h ? `scale=${짧게}:-2` : `scale=-2:${짧게}`)
    : "scale=trunc(iw/2)*2:trunc(ih/2)*2";

  try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (x) {}
  const tmp = dest.replace(/\.mp4$/i, "") + ".만드는중.mp4";
  let killed = false;
  const 한번 = (vb, 차례) => new Promise((resolve) => {
    const ff = spawn(ffmpegPath(), [
      "-v", "info", "-hide_banner", "-y", "-i", src,
      "-map", "0:v:0", "-map", "0:a:0?",
      "-vf", vf, "-c:v", "libx264", "-preset", "medium",
      "-b:v", String(Math.round(vb)), "-maxrate", String(Math.round(vb * 1.6)),
      "-bufsize", String(Math.round(vb * 2)), "-pix_fmt", "yuv420p",
      ...(소리k ? ["-c:a", "aac", "-b:a", 소리k + "k"] : []),
      "-map_metadata", "0", "-movflags", "+faststart", tmp,
    ], { windowsHide: true });
    let err = "";
    PREMIERE.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
    ff.stderr.on("data", (d) => {
      const t = d.toString();
      const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
      if (ts) {
        const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
        e.sender.send("premiereProgress",
          { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)), retry: 차례 > 1 });
      }
      err = (err + t).slice(-4000);
    });
    ff.on("error", (x) => resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message }));
    ff.on("close", (code) => {
      if (killed) return resolve({ ok: false, aborted: true });
      if (code !== 0) return resolve({ ok: false, error: readErr(err, null) });
      let size = 0;
      try { size = fs.statSync(tmp).size; } catch (x) {}
      resolve({ ok: true, size });
    });
  });

  let r = await 한번(영상b, 1);
  if (r.ok && r.size > 목표) {
    /* 넘쳤다 — 넘친 만큼 덜어서 한 번 더 */
    영상b = 영상b * (목표 * 0.92 / r.size);
    r = await 한번(영상b, 2);
  }
  PREMIERE.delete(jobId);
  if (!r.ok) {
    try { fs.rmSync(tmp, { force: true }); } catch (x) {}
    return r;
  }
  try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
  catch (x) { return { ok: false, error: String(x.message || x) }; }
  return { ok: true, path: dest, size: r.size, over: r.size > 목표,
           height: 짧게 < 짧은 ? 짧게 : 0 };
});

/* =========================================================================
   영상 속내용 자세히 읽기 (Tab 정보창용)
   -------------------------------------------------------------------------
   probe 는 추출에 꼭 필요한 것만 빠르게 읽는다. 여기서는 그 위에
   코덱·프로파일·색 형식·소리까지 더 읽는다 — 정보창을 열 때만 부른다.
   ========================================================================= */
ipcMain.handle("probeFull", async (_e, filePath) => {
  const 한줄 = (args) => new Promise((resolve) => {
    execFile(ffprobePath(), args, { maxBuffer: 1 << 22, timeout: 30000 },
      (err, stdout) => {
        if (err) return resolve(null);
        try { return resolve(JSON.parse(stdout)); } catch (e) { resolve(null); }
      });
  });
  const v = await 한줄([
    "-v", "error", "-select_streams", "v:0",
    "-show_entries",
    "stream=codec_name,codec_long_name,profile,level,pix_fmt,bits_per_raw_sample," +
    "width,height,r_frame_rate,nb_frames,bit_rate,color_primaries,color_transfer,field_order",
    "-show_entries", "format=format_name,format_long_name,duration,size,bit_rate",
    "-of", "json", filePath,
  ]);
  const a = await 한줄([
    "-v", "error", "-select_streams", "a:0",
    "-show_entries", "stream=codec_name,channels,sample_rate,bit_rate,bits_per_raw_sample",
    "-of", "json", filePath,
  ]);
  if (!v) {
    /* ffprobe 가 없으면 ffmpeg 가 읽은 것이라도 돌려준다 */
    const f = await probeViaFfmpeg(filePath);
    return f && f.ok ? { ok: true, video: { codec_name: f.codec, width: f.width,
      height: f.height }, format: { duration: f.duration, size: f.size }, audio: null } : { ok: false };
  }
  return {
    ok: true,
    video: (v.streams && v.streams[0]) || null,
    format: v.format || null,
    audio: (a && a.streams && a.streams[0]) || null,
  };
});


/* =========================================================================
   파일 · 폴더
   ========================================================================= */
/* 파일 고르기 창에 늘어놓을 영상 그릇들.
   ★ 예전에는 여섯 가지뿐이어서 mov 외의 것들은 창에 보이지도 않았다. */
const VIDEO_EXT = ["mp4", "mov", "m4v", "mkv", "avi", "webm", "wmv", "asf",
  "flv", "f4v", "mpg", "mpeg", "mpe", "m2v", "ts", "m2ts", "mts", "m2t",
  "mxf", "3gp", "3g2", "ogv", "vob", "dv", "divx", "qt", "rm", "rmvb", "y4m"];

ipcMain.handle("pickVideos", async () => {
  const r = await dialog.showOpenDialog(win, {
    title: "영상 고르기",
    properties: ["openFile", "multiSelections"],
    filters: [
      { name: "영상", extensions: VIDEO_EXT },
      /* ★ 목록에 없는 그릇도 ffmpeg 는 대개 읽는다.
         고르지도 못하게 막아두면 확인할 길이 없으므로 모든 파일도 열어둔다.
         영상이 아니면 넣는 순간 이유를 알려준다. */
      { name: "모든 파일", extensions: ["*"] },
    ],
  });
  return r.canceled ? [] : r.filePaths;
});

/* ---------- 비교 재생이 쓰는 임시 칸 ----------
   비교 재생은 검수하려고 잠깐 보는 것이라 저장 폴더를 어지럽히지 않는다.
   링크로 받아온 영상과, 그대로는 재생되지 않는 형식의 사본만 여기에 둔다.
   일주일 넘게 묵은 것은 칸을 열 때 치운다. */
ipcMain.handle("cmpDir", () => {
  const d = path.join(app.getPath("temp"), "Reftown_비교재생");
  try {
    fs.mkdirSync(d, { recursive: true });
    const 기한 = Date.now() - 7 * 24 * 3600 * 1000;
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      try { if (fs.statSync(p).mtimeMs < 기한) fs.rmSync(p, { force: true }); } catch (x) {}
    }
  } catch (e) {}
  return d;
});
/* ---------- 비교 재생에서 보던 모습 그대로 영상 한 편으로 내보내기 ----------
   items  [{src, off, dur, w, h, snd, hide}]  — 나란히는 칸 순서, 겹쳐 볼 때는 아래 → 위 순서.
          off 는 타임라인에서 민 만큼(초). hide 는 겹쳐 볼 때 감춘 영상 (그림만 빠지고 소리는 남는다)
   view   side 나란히(cols 칸씩 줄지어) · mix 겹쳐 보기 · diff 차이
   alpha  겹쳐 보기에서 맨 아래 위에 얹는 영상의 불투명도 (0.5 · 1) — 화면과 똑같이 쌓는다
   start · dur  타임라인의 어디서부터 얼마만큼
   ★ 칸 크기는 첫 영상을 따른다. 나머지는 그 칸 안에 비율을 지켜 넣는다 (남는 곳은 검게).
     전체가 4K(3840×2160)를 넘으면 그 안에 들도록 줄인다.
   ★ 영상이 아직 시작하지 않았거나 이미 끝난 시점은 검은 화면으로 채운다.
   ★ 소리는 켜 둔 칸의 것을 모두 섞는다. 깎이지 않게 크기는 그대로 더한다.
   진행률과 그만두기는 구간 영상과 같은 통로를 쓴다 (clipProgress · clipCancel). */
ipcMain.handle("cmpExport", async (e, o) => {
  const { items, view, start, dur, jobId } = o || {};
  if (!items || !items.length) return { ok: false, error: "내보낼 영상이 없습니다" };
  if (!(dur > 0)) return { ok: false, error: "구간이 너무 짧습니다" };
  const n = items.length;
  const 겹 = view === "mix" || view === "diff";
  const 보임 = items.map((it) => !(겹 && it.hide));
  if (!보임.some(Boolean)) return { ok: false, error: "보이는 영상이 없습니다" };
  /* 겹쳐 보기는 투명하게 채워 쌓는다 — 남는 곳 · 아직 시작 전인 곳으로 아래 영상이 비친다 (화면과 같다) */
  const 투명 = view === "mix";
  const A = Math.max(0.05, Math.min(1, +o.alpha || 0.5));
  const 열 = 겹 ? 1 : Math.max(1, Math.min(n, o.cols || n)), 줄 = 겹 ? 1 : Math.ceil(n / 열);
  const 짝수 = (v) => Math.max(2, Math.round(v / 2) * 2);
  const 첫 = items[보임.indexOf(true)];
  let W = 첫.w || 1920, H = 첫.h || 1080;
  const 줄임 = Math.min(1, 3840 / (W * 열), 2160 / (H * 줄));
  W = 짝수(W * 줄임); H = 짝수(H * 줄임);
  const F = o.fps > 0 ? +(+o.fps).toFixed(3) : 30;

  const 입력 = [], 그래프 = [], 소리 = [];
  const 빈색 = 투명 ? "black@0" : "black";
  let 바닥 = -1;
  for (let i = 0; i < n; i++) {
    const it = items[i];
    const 앞 = Math.max(0, start - it.off);        // 이 영상의 어디서부터 쓰는가
    const 늦게 = Math.max(0, it.off - start);       // 몇 초 뒤에 나오는가
    const 있다 = 앞 < it.dur - 0.02 && 늦게 < dur;
    if (있다) 입력.push("-ss", 앞.toFixed(4), "-i", it.src);
    else 입력.push("-f", "lavfi", "-t", String(dur), "-i", `color=c=${빈색}:s=${W}x${H}:r=${F}`);
    if (보임[i]) {
      const 얹음 = 바닥 >= 0;                       // 맨 아래 보이는 영상 위에 얹는 층인가
      if (!얹음) 바닥 = i;
      그래프.push(`[${i}:v:0]fps=${F},scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
        (투명 ? "format=rgba," : "") +
        `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:${빈색},setsar=1,` +
        `tpad=start_duration=${늦게.toFixed(4)}:stop_duration=${Math.ceil(dur) + 1}:color=${빈색}` +
        (투명 && 얹음 && A < 1 ? `,colorchannelmixer=aa=${A}` : "") +
        /* 차이는 색(RGB)끼리 빼야 한다 — YUV 로 빼면 색 성분이 엉뚱하게 뜬다 */
        (view === "diff" ? ",format=gbrp" : "") + `[v${i}]`);
    }
    if (있다 && it.snd) {
      const 속 = await 매체속내용(it.src);
      if (속 && 속.acodec) {
        그래프.push(`[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,` +
          `adelay=${Math.round(늦게 * 1000)}:all=1[a${i}]`);
        소리.push(`[a${i}]`);
      }
    }
  }
  const 칸들 = items.map((_, i) => `[v${i}]`).filter((_, i) => 보임[i]);
  if (view === "mix") {
    /* 검은 바탕 위에 아래 → 위 순서로 얹는다 */
    그래프.push(`color=c=black:s=${W}x${H}:r=${F}:d=${(dur + 1).toFixed(3)}[bg]`);
    let 앞것 = "[bg]";
    칸들.forEach((c, j) => {
      그래프.push(`${앞것}${c}overlay=eof_action=pass[m${j}]`);
      앞것 = `[m${j}]`;
    });
    그래프.push(`${앞것}format=yuv420p[vout]`);
  } else if (칸들.length === 1) 그래프.push(`${칸들[0]}format=yuv420p[vout]`);
  else if (view === "diff") {
    let 앞것 = 칸들[0];
    for (let j = 1; j < 칸들.length; j++) {
      그래프.push(`${앞것}${칸들[j]}blend=all_mode=difference[d${j}]`);
      앞것 = `[d${j}]`;
    }
    그래프.push(`${앞것}format=yuv420p[vout]`);
  } else {
    const 자리 = items.map((_, i) => `${(i % 열) * W}_${Math.floor(i / 열) * H}`).join("|");
    그래프.push(`${칸들.join("")}xstack=inputs=${n}:layout=${자리}:fill=black,format=yuv420p[vout]`);
  }
  if (소리.length > 1)
    그래프.push(`${소리.join("")}amix=inputs=${소리.length}:normalize=0:duration=longest[aout]`);
  const 소리줄 = 소리.length > 1 ? "[aout]" : 소리[0];

  const dest = 빈자리(String(o.dest || ""));
  const ext = path.extname(dest) || ".mp4";
  const tmp = dest.slice(0, dest.length - ext.length) + ".만드는중" + ext;
  return await new Promise((resolve) => {
    const ff = spawn(ffmpegPath(), [
      "-v", "info", "-hide_banner", "-y", ...입력,
      "-filter_complex", 그래프.join(";"),
      "-map", "[vout]", ...(소리줄 ? ["-map", 소리줄] : ["-an"]),
      "-t", String(dur),
      "-c:v", "libx264", "-preset", "fast", "-crf", "15", "-pix_fmt", "yuv420p",
      ...(소리줄 ? ["-c:a", "aac", "-b:a", "256k"] : []),
      "-movflags", "+faststart", tmp,
    ], { windowsHide: true });
    let err = "", killed = false;
    CLIP.set(jobId, () => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
    ff.stderr.on("data", (d) => {
      const t = d.toString();
      const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
      if (ts) {
        const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
        const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
        e.sender.send("clipProgress", { jobId, percent: Math.max(0, Math.min(100, at / dur * 100)) });
      }
      err = (err + t).slice(-4000);
    });
    ff.on("error", (x) => {
      CLIP.delete(jobId);
      resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message });
    });
    ff.on("close", (code) => {
      CLIP.delete(jobId);
      if (killed || code !== 0) {
        try { fs.rmSync(tmp, { force: true }); } catch (x) {}
        return resolve(killed ? { ok: false, aborted: true } : { ok: false, error: readErr(err, null) });
      }
      try { fs.renameSync(tmp, dest); }
      catch (x) { return resolve({ ok: false, error: String(x.message || x) }); }
      let size = 0;
      try { size = fs.statSync(dest).size; } catch (x) {}
      resolve({ ok: true, path: dest, size, width: W * 열, height: H * 줄 });
    });
  });
});
/* 탐색기에서 복사(Ctrl+C)한 파일의 위치.
   화면 쪽 붙여넣기가 파일 위치를 알려주지 않을 때 여기서 읽는다 (윈도우 전용). */
ipcMain.handle("clipFile", () => {
  try {
    if (process.platform !== "win32") return "";
    const p = clipboard.readBuffer("FileNameW").toString("ucs2").replace(/\0+$/, "");
    return p && fs.existsSync(p) ? p : "";
  } catch (e) { return ""; }
});

ipcMain.handle("pickFolder", async () => {
  const r = await dialog.showOpenDialog(win, {
    title: "저장 폴더 고르기",
    properties: ["openDirectory", "createDirectory"],
  });
  return r.canceled ? null : r.filePaths[0];
});

/* 브라우저에서는 절대 못 하던 것 — 탐색기에서 폴더 열기 */
ipcMain.handle("revealFolder", async (_e, p) => {
  try {
    if (fs.existsSync(p)) { shell.openPath(p); return { ok: true }; }
    return { ok: false, error: "폴더를 찾지 못했습니다" };
  } catch (e) { return { ok: false, error: String(e) }; }
});

/* 파일 하나를 탐색기에서 '짚어' 준다 (폴더가 열리고 그 파일이 선택된다).
   ★ 원본 영상은 이미 디스크에 있다. 화면 쪽에서 blob 으로 한 벌 더 내려받으면
     같은 영상이 두 개가 되고(용량 두 배) 큰 파일은 기다리기까지 한다.
     짚어 주기는 복사가 없으므로 즉시 끝나고 공간도 더 쓰지 않는다. */
ipcMain.handle("revealFile", async (_e, p) => {
  try {
    if (!p || !fs.existsSync(p)) return { ok: false, error: "파일을 찾지 못했습니다" };
    shell.showItemInFolder(path.normalize(p));
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e) }; }
});

ipcMain.handle("defaultOutDir", () => rootDir());

/* 화면에 보여줄 지금 버전. 손으로 적어둔 숫자를 쓰면 올리는 것을 잊는 순간
   "이미 최신" 같은 거짓말을 하게 되므로, 설치된 진짜 버전을 그대로 준다. */
ipcMain.on("appVersion", (e) => { e.returnValue = app.getVersion(); });

/* =========================================================================
   업데이트
   -------------------------------------------------------------------------
   깃허브 릴리스에 올려둔 설치 파일을 프로그램이 스스로 받아서 갈아끼운다.
   사람이 할 일은 없다 — 받겠다고 한 번 답하고, 다 받으면 다시 켜기만 하면 된다.

   릴리스에는 설치 파일(.exe)과 목록(latest.yml)이 함께 올라가 있어야 한다.
   `npm run release` 가 둘 다 만들어 올린다.

   릴리스를 찾지 못하는 옛 방식도 남겨뒀다. 그때는 예전처럼 version.json 을
   보고 내려받는 곳을 열어준다 (자동은 아니지만 길은 끊기지 않는다).
   ========================================================================= */
const { autoUpdater } = require("electron-updater");
autoUpdater.autoDownload = false;          // 물어보고 받는다
autoUpdater.autoInstallOnAppQuit = true;   // 받아뒀으면 끌 때 갈아끼운다
autoUpdater.logger = null;

const UPDATE_URL =
  "https://raw.githubusercontent.com/kkangji1999/Refcut/main/version.json";

/* 옛 방식 — 릴리스를 못 쓸 때만 쓰는 뒷길 */
async function checkByFile() {
  try {
    const res = await net.fetch(UPDATE_URL, { cache: "no-store" });
    if (!res.ok) return { ok: false, error: "확인 실패 (" + res.status + ")" };
    const j = await res.json();
    return { ok: true, manual: true, version: j.version, notes: j.notes || "",
             url: j.url || "", current: app.getVersion() };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

ipcMain.handle("checkUpdate", async () => {
  if (isDev) return checkByFile();          // 개발 중에는 릴리스 정보가 없다
  try {
    const r = await autoUpdater.checkForUpdates();
    const v = r && r.updateInfo && r.updateInfo.version;
    if (!v) return checkByFile();
    let notes = r.updateInfo.releaseNotes || "";
    if (Array.isArray(notes)) notes = notes.map((n) => n.note || "").join("\n");
    notes = String(notes).replace(/<[^>]+>/g, "").trim();
    return { ok: true, manual: false, version: v, notes,
             current: app.getVersion() };
  } catch (e) {
    const f = await checkByFile();          // 릴리스가 없거나 못 읽으면 옛 방식으로
    if (f.ok) return f;
    return { ok: false, error: String((e && e.message) || e) };
  }
});

/* 내려받기 — 얼마나 받았는지 화면에 계속 알려준다 */
ipcMain.handle("downloadUpdate", async () => {
  return new Promise((resolve) => {
    const send = (ch, m) => { try { win && win.webContents.send(ch, m); } catch (x) {} };
    const onProg = (p) => send("updProgress", {
      percent: p.percent || 0, transferred: p.transferred || 0,
      total: p.total || 0, speed: p.bytesPerSecond || 0 });
    const done = (r) => {
      autoUpdater.removeListener("download-progress", onProg);
      autoUpdater.removeListener("update-downloaded", onOk);
      autoUpdater.removeListener("error", onErr);
      resolve(r);
    };
    const onOk = () => done({ ok: true });
    const onErr = (e) => done({ ok: false, error: String((e && e.message) || e) });
    autoUpdater.on("download-progress", onProg);
    autoUpdater.once("update-downloaded", onOk);
    autoUpdater.once("error", onErr);
    autoUpdater.downloadUpdate().catch(onErr);
  });
});

/* 다시 켜면서 갈아끼우기 */
ipcMain.handle("installUpdate", () => {
  /* ★ 여기가 제일 중요한 자리다 — 지금부터 설치 프로그램이 옛 폴더를 지운다.
     띄워둔 ffmpeg 가 하나라도 살아 있으면 그 폴더를 못 지우고 설치가 깨진다. */
  자식모두정리();
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return { ok: true };
});
ipcMain.handle("openExternal", (_e, u) => { shell.openExternal(u); return { ok: true }; });

/* =========================================================================
   영상 링크로 받기 (yt-dlp)
   -------------------------------------------------------------------------
   ★ 예전에는 yt-dlp 를 설치 파일에 넣지 않고 '처음 쓸 때 앱이 내려받아' 썼다.
     설치 파일이 작아지고 언제 설치하든 최신본을 받는다는 이점이 있었지만,
     백신(V3·알약·디펜더) 눈에는 그것이
     "정체 모를 프로그램이 인터넷에서 exe 를 받아 몰래 실행한다" 로 보였다.
     그래서 받자마자 조용히 지워지고, 사용자에게는 이유 없이
     '링크로 받기가 안 된다' 로만 보였다 — 앱은 지워진 것을 계속 다시 받았다.

   이제는 설치 파일에 처음부터 담아(scripts/fetch-bin.js) 개인 폴더로 옮겨 심는다.
   · 받아서 실행하는 행동 자체가 없으니 백신이 의심할 거리가 줄었다
   · 처음 링크를 넣을 때 기다리지 않는다 (인터넷도 필요 없다)
   · 개인 폴더에 두는 것은 설치 폴더에는 -U 가 쓸 권한이 없기 때문이다
   유튜브는 구조를 수시로 바꾸므로 하루 한 번 스스로 갱신한다.
   ========================================================================= */
const YTDIR = () => {
  const d = path.join(app.getPath("userData"), "bin");
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const YTEXE = () => path.join(YTDIR(),
  process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
const YT_RELEASE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/" +
  (process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");

/* =========================================================================
   백신이 도구를 지웠는지 알아내기
   -------------------------------------------------------------------------
   yt-dlp 는 파이썬을 exe 로 묶은 프로그램이라 백신(V3·알약·디펜더)이
   실제 위험이 아닌데도 의심해 조용히 격리·삭제하는 일이 잦다.
   그때 사용자에게 보이는 것은 "링크로 받기가 안 된다" 뿐이고,
   앱은 없어진 파일을 다시 받고 → 백신이 또 지우고 를 되풀이한다.

   그래서 '파일이 사라졌다' 는 신호를 붙잡아 그 자리에서 이유를 말해준다.
   오류 글에 이 표시를 달아두면 어디를 거쳐 올라오든 알아볼 수 있다.
   ========================================================================= */
const 백신표시 = "[백신차단]";
const 백신오류인가 = (m) => String(m || "").includes(백신표시);
const 백신오류 = (무엇) => new Error(백신표시 + " " + 무엇);

const YT_최소 = 1000000;          // 이보다 작으면 온전한 yt-dlp 가 아니다 (17 MB 짜리다)

function 파일크기(p) {
  try { return fs.existsSync(p) ? fs.statSync(p).size : 0; } catch (e) { return 0; }
}

/* 도구가 제자리에 멀쩡히 있는가. 없거나 반쪽이면 백신이 손댄 것이다.
   (격리는 파일을 지우거나 0 바이트로 만든다)
   ★ 반쪽짜리는 여기서 치운다. 그대로 두면 다음에도 그것을 쓰려 들지만,
     치워두면 백신 예외를 잡은 뒤 다시 누르기만 해도 저절로 되살아난다. */
function 도구확인(exe, 최소, 이름) {
  if (파일크기(exe) >= 최소) return exe;
  try { fs.rmSync(exe, { force: true }); } catch (e) {}
  throw 백신오류(이름 + "가 준비되자마자 사라졌습니다");
}

/* 실행 자체가 안 될 때 — 파일이 없어졌거나 잠겼으면 백신 짓이다.
   (백신은 실행하려는 순간에 낚아채 지우거나, 0 바이트로 만들어 놓는다) */
function 실행실패(exe, e) {
  if (파일크기(exe) < YT_최소) {
    try { fs.rmSync(exe, { force: true }); } catch (x) {}
    return 백신오류("영상 받기 도구가 사라졌습니다");
  }
  const c = e && e.code;
  if (c === "EACCES" || c === "EPERM")
    return 백신오류("영상 받기 도구를 실행하지 못했습니다");
  return e;
}

/* 설치 파일에 함께 넣어둔 원본을 개인 폴더로 옮겨 심는다.
   ★ 왜 옮겨 심는가 — yt-dlp 는 스스로를 갈아끼우며 최신을 유지하는데(-U),
     설치 폴더(Program Files)에는 쓸 권한이 없어 그 자리에서는 못 한다. */
function 동봉본심기(name, dest) {
  const src = bundledBin(name);
  if (!src) return false;
  try {
    fs.copyFileSync(src, dest);
    try { fs.chmodSync(dest, 0o755); } catch (e) {}
    return fs.existsSync(dest);
  } catch (e) { return false; }
}

/* =========================================================================
   갱신은 사용자를 기다리게 하지 않는다
   -------------------------------------------------------------------------
   ★ 2026-09-11 사용자 보고:
     같은 유튜브 링크인데 어떤 컴퓨터는 5초, 어떤 컴퓨터는 15초가 넘게 걸렸다.

   원인은 네트워크가 아니라 이 갱신이었다. ensureYtdlp 는 링크를 읽기 직전에
   불리는데, 그 안에서 하루 한 번 `yt-dlp -U` 를 기다리고 있었다.
     · 이미 최신인 컴퓨터  — 1.5초 (물어보고 끝)
     · 뒤처진 컴퓨터       — 17MB 를 받아 자기를 갈아끼운다 (십수 초)
   오래 켜둔 컴퓨터는 그 값을 이미 치렀고, 오랜만에 켠 컴퓨터가 첫 링크에서
   덤터기를 썼다. 사용자 눈에는 "이 컴퓨터는 느리다" 로만 보인다.

   게다가 기다리는 시간에 25초 제한이 걸려 있었다. 느린 회선에서는 17MB 를
   25초 안에 못 받아 늘 잘렸는데, 잘려도 ytUpdated 는 이미 찍혀 있어서
   다음 날 또 25초를 치르고 또 잘렸다 — 영영 갱신되지 않으면서 매일 25초씩.

   이제 갱신은 사용자가 아무것도 안 하고 있을 때 뒤에서 한다.
     · 앱을 켜고 20초쯤 뒤 (아직 링크를 넣기 전이다)
     · 받기가 끝난 뒤 잠시 뒤
     · 받는 중에는 하지 않는다 — 쓰고 있는 exe 는 갈아끼울 수 없다
   시간 제한도 넉넉히 둔다. 뒤에서 도는 일이라 오래 걸려도 아무도 기다리지 않는다.
   ========================================================================= */
let yt바쁨 = 0;                       // 지금 yt-dlp 가 돌고 있는가
let yt갱신중 = false;
async function yt갱신조용히() {
  if (yt갱신중 || yt바쁨) return;
  const st = readSettings();
  if (Date.now() - (st.ytUpdated || 0) <= 86400000) return;
  const exe = YTEXE();
  if (파일크기(exe) < YT_최소) return;      // 없거나 반쪽이면 건드리지 않는다
  yt갱신중 = true;
  writeSettings({ ...readSettings(), ytUpdated: Date.now() });
  try {
    await new Promise((r) => {
      const u = spawn(exe, ["-U"], { windowsHide: true });
      const t = setTimeout(() => { try { u.kill(); } catch (e) {} r(); }, 180000);
      u.on("close", () => { clearTimeout(t); r(); });
      u.on("error", () => { clearTimeout(t); r(); });
    });
  } catch (e) {}
  yt갱신중 = false;
}
/* 조용해지면 한 번 들여다본다 (받는 중이면 그냥 물러난다) */
const 갱신예약 = (ms) => setTimeout(() => { yt갱신조용히(); }, ms);

async function ensureYtdlp(send) {
  const exe = YTEXE();
  if (!fs.existsSync(exe)) {
    /* ① 설치 파일에 들어 있으면 그것을 쓴다 — 인터넷도, 기다림도 없다.
       백신이 '인터넷에서 exe 를 받아 실행한다' 고 오해할 일도 사라진다. */
    if (동봉본심기("yt-dlp", exe)) {
      도구확인(exe, YT_최소, "영상 받기 도구");
      /* ★ 심자마자 갱신하지 않는다.
         예전에는 ytUpdated 를 0 으로 두어 바로 아래 '하루 한 번 갱신' 이
         그 자리에서 걸리게 했다. 그런데 yt-dlp -U 는 깃허브에서 새 exe 를
         받아 자기 자신을 덮어쓴다 — 동봉해서 없애려던 바로 그 행동
         ('정체 모를 프로그램이 인터넷에서 exe 를 받아 갈아끼운다')이
         설치 직후 첫 링크에서 되살아나, 백신이 그 자리에서 경고를 띄웠다.
         동봉본은 설치 파일을 만들던 날 받아둔 것이라 이미 최신에 가깝다.
         하루 뒤 조용한 갱신에 맡긴다. */
      writeSettings({ ...readSettings(), ytUpdated: Date.now() });
    } else {
      /* ② 동봉본이 없거나 백신이 설치 폴더에서 지웠다면 예전처럼 받아온다 */
      if (send) send({ stage: "setup", text: "영상 받기 도구를 준비하는 중... (처음 한 번만)" });
      let res;
      try { res = await net.fetch(YT_RELEASE); }
      catch (e) {
        throw new Error("영상 받기 도구를 내려받지 못했습니다.\n"
          + "인터넷 연결이나 백신·방화벽이 막고 있는지 확인해 주세요.");
      }
      if (!res.ok) throw new Error("영상 받기 도구를 내려받지 못했습니다 (" + res.status + ")");
      const buf = Buffer.from(await res.arrayBuffer());
      const tmp = exe + ".part";              // 받다 말면 반쪽짜리가 남지 않게
      fs.writeFileSync(tmp, buf);
      try { fs.chmodSync(tmp, 0o755); } catch (e) {}
      try { fs.renameSync(tmp, exe); } catch (e) { throw 백신오류("영상 받기 도구를 저장하지 못했습니다"); }
      도구확인(exe, YT_최소, "영상 받기 도구");
      writeSettings({ ...readSettings(), ytUpdated: Date.now() });
      return exe;
    }
  }
  /* ★ 여기서 갱신하지 않는다. 갱신은 뒤에서 조용히 한다 (yt갱신조용히 참고) —
     예전에는 이 자리에서 하루 한 번 `-U` 를 기다렸다. 이미 최신이면 1.5초지만,
     갱신할 것이 있으면 17MB 짜리 exe 를 통째로 받아 자기를 갈아끼운다.
     그동안 사용자의 링크는 쳐다보지도 않는다. */
  /* ★ 쓰기 직전에 늘 확인한다.
     백신은 처음 받을 때가 아니라 한참 뒤에 검사하다 지우기도 한다.
     한 번만 확인하고 넘어가면 그때부터는 이유 없는 실패가 된다. */
  return 도구확인(exe, YT_최소, "영상 받기 도구");
}

/* =========================================================================
   자바스크립트 실행기 (quickjs) — 유튜브 때문에 필요하다
   -------------------------------------------------------------------------
   유튜브는 진짜 영상 주소를 자바스크립트로 뒤섞어 내려준다.
   yt-dlp 는 그 뒤섞임을 풀 자바스크립트 실행기가 있어야 원래 주소를 얻는다.
   실행기가 없으면 목록까지는 멀쩡히 보이는데, 막상 받을 때 403(접근 거부)으로
   중간에 끊긴다 — "유튜브 주소만 추출에 실패한다" 던 것이 바로 이것이다.
   (만든 사람 컴퓨터에는 개발용 node 가 깔려 있어 이 구멍이 잘 보이지 않았다)
   그래서 2 MB 짜리 작은 실행기 하나를 처음 한 번만 받아 yt-dlp 옆에 둔다.
   ========================================================================= */
const isYoutube = (u) => /youtube[.]com|youtu[.]be/i.test(String(u || ""));
function qjsAsset() {
  const a = process.arch;
  if (process.platform === "win32")
    return a === "ia32" ? "qjs-windows-x86.exe" : "qjs-windows-x86_64.exe";
  if (process.platform === "darwin")
    return a === "arm64" ? "qjs-darwin-arm64" : "qjs-darwin-x86_64";
  return a === "arm64" ? "qjs-linux-aarch64" : "qjs-linux-x86_64";
}
const QJSEXE = () => path.join(YTDIR(), process.platform === "win32" ? "qjs.exe" : "qjs");
let qjsPending = null;
/* 없으면 받아온다. 실패해도 던지지 않는다 — 다른 사이트는 이것 없이도 된다 */
function ensureQuickjs(send) {
  const exe = QJSEXE();
  if (fs.existsSync(exe)) return Promise.resolve(exe);
  if (qjsPending) return qjsPending;
  /* 설치 파일에 들어 있으면 그대로 옮겨 심는다 — 이쪽도 백신이 잘 의심한다 */
  if (동봉본심기("qjs", exe)) return Promise.resolve(exe);
  qjsPending = (async () => {
    if (send) send({ stage: "setup", text: "유튜브용 도구를 준비하는 중... (처음 한 번만)" });
    const res = await net.fetch(
      "https://github.com/quickjs-ng/quickjs/releases/latest/download/" + qjsAsset());
    if (!res.ok) throw new Error("실행기 내려받기 실패 (" + res.status + ")");
    const tmp = exe + ".part";                 // 받다 말면 반쪽짜리가 남지 않게
    fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
    try { fs.chmodSync(tmp, 0o755); } catch (e) {}
    fs.renameSync(tmp, exe);
    return exe;
  })().catch(() => { qjsPending = null; return ""; });
  return qjsPending;
}
/* yt-dlp 에게 "자바스크립트는 이걸로 돌려라" 고 알려주는 옵션 */
function jsArgs() {
  const p = QJSEXE();
  return fs.existsSync(p) ? ["--js-runtimes", "quickjs:" + p] : [];
}

/* ---------- 사이트별 재시도 조합 ----------
   한 번에 안 되는 사이트가 있다. 특히 비메오는 기본 방식이
   OAuth 토큰을 받아오다 401 로 막히는 일이 잦다.
   그래서 실패하면 다른 방식으로 몇 번 더 시도한다.
   앞에서 성공하면 뒤는 시도하지 않으므로 평소에는 느려지지 않는다. */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
           "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
function originOf(u) {
  try { const x = new URL(u); return x.origin + "/"; } catch (e) { return ""; }
}
function cookiePlans() {
  return [["--cookies-from-browser", "chrome"],
          ["--cookies-from-browser", "edge"],
          ["--cookies-from-browser", "firefox"]];
}
/* ---------- 시도 한 가지 ----------
   ★ 예전에는 '붙일 옵션' 만 늘어놓았다. 그런데 비메오처럼 주소를 바꿔야만
     열리는 곳이 있어서, 시도마다 '대신 쓸 주소' 도 함께 들고 다니게 했다.
   옵션만 있는 예전 모양(배열)도 그대로 받는다. */
const 시도풀기 = (p) => Array.isArray(p) ? { args: p, url: null }
  : { args: (p && p.args) || [], url: (p && p.url) || null };

/* ---------- 비메오: 플레이어 주소로 돌아가기 ----------
   ★ 왜 필요한가.
     vimeo.com/240129599 처럼 평범한 주소인데도 받지 못하는 영상이 있다.
     yt-dlp 가 알려주는 이유는 이렇다.

         The web client only works when logged-in
         The android client is unable to fetch new OAuth tokens

     비메오가 '영상 페이지' 로 들어오는 프로그램에게는 로그인을 요구하도록
     바꿨기 때문이다. 로그인이 필요한 비공개 영상이라서가 아니다 —
     브라우저로는 누구나 볼 수 있는 공개 영상인데도 이렇게 막힌다.

   그런데 같은 영상을 '남의 사이트에 심을 때 쓰는 주소' 로 부르면 그대로 열린다.

         https://player.vimeo.com/video/240129599     ← 1080p 까지 다 나온다

     심어진 영상은 로그인한 사람만 보는 것이 아니므로, 이쪽 통로는 예나
     지금이나 열려 있다. 그래서 영상 페이지가 막히면 이 주소로 한 번 더 간다.
   주소 뒤의 h=... 는 '링크를 아는 사람만 보는' 영상의 열쇠다 — 함께 옮긴다. */
function 비메오플레이어주소(u) {
  try {
    const x = new URL(String(u));
    if (!/(^|\.)vimeo\.com$/i.test(x.hostname)) return "";
    if (/^player\./i.test(x.hostname)) return "";          // 이미 플레이어 주소다
    const 조각 = x.pathname.split("/").filter(Boolean);
    const id = 조각.find((v) => /^\d{6,}$/.test(v));
    if (!id) return "";
    /* /240129599/abcdef0123 처럼 뒤에 붙는 것이 '숨은 영상의 열쇠' 다 */
    const 뒤 = 조각[조각.indexOf(id) + 1] || "";
    const h = x.searchParams.get("h") || (/^[0-9a-f]{6,}$/i.test(뒤) ? 뒤 : "");
    return "https://player.vimeo.com/video/" + id + (h ? "?h=" + h : "");
  } catch (e) { return ""; }
}
function retryPlans(url, useCookies, referer) {
  /* 스트림 주소를 직접 받을 때는 어느 페이지에서 왔는지 알려줘야 통과된다 */
  if (referer) {
    const hdr = ["--referer", referer, "--user-agent", UA];
    return [hdr, [...hdr, "--hls-use-mpegts"], []];
  }
  /* 로그인 정보를 쓰기로 했으면 그것부터 시도한다.
     (회원만 볼 수 있는 사이트는 이게 아니면 아예 안 된다) */
  if (useCookies) return [...cookiePlans(), []];
  /* ★ 유튜브는 순서가 전부다.
     기본 통로는 목록만 잘 읽어주고, 막상 받으려 하면 403 으로 끊긴다.
     '페이지에 심는 플레이어'(web_embedded) 통로는 그대로 열려 있어
     4K 까지 원래 화질로 받아진다. 그것을 맨 앞에 두고,
     그 통로가 막힌 영상(심기 금지)만 차례로 뒤로 물린다.
     맨 뒤의 android 는 360p 뿐이지만 '그래도 하나는 받아진다'는 안전망이다.
     ※ 이 통로들은 자바스크립트 실행기가 있어야 열린다 (ensureQuickjs)
   ★ 2026-12-16 — 유튜브가 또 바꿨다. web_embedded 는 이제 H.264 1080p 까지만
     내주고 4K(VP9·AV1)는 목록에서 빠졌다. 앱은 1080p 가 읽히면 '제 화질' 로 보고
     멈추므로, 4K 영상인데 대기열 화질 목록에 4K 가 아예 뜨지 않았다.
     지금은 기본 통로가 4K 까지 목록도 주고 실제로 받아지기도 한다 (yt-dlp 2026.12.06
     로 확인). 그래서 기본 통로를 맨 앞에 두고, 막히면 예전 순서대로 물러난다. */
  if (isYoutube(url)) {
    const c = (v) => ["--extractor-args", "youtube:player_client=" + v];
    return [[], c("web_embedded"), c("web_safari"), c("android"), ...cookiePlans()];
  }
  const plans = [[]];                                   // ① 기본
  if (/vimeo\.com/i.test(url)) {
    /* ★ 플레이어 주소를 앞쪽에 둔다 — 지금 비메오에서 가장 잘 통하는 길이다.
       (영상 페이지 주소는 로그인을 요구받아 몇 초 뒤 물러난다) */
    const 플레이어 = 비메오플레이어주소(url);
    if (플레이어) {
      plans.push({ args: [], url: 플레이어 });                                    // ② 심는 주소로
      plans.push({ args: ["--referer", "https://vimeo.com/"], url: 플레이어 });   // ③ 출처를 밝히고
    }
    plans.push(["--extractor-args", "vimeo:client=web"]);      // ④ 웹 방식
    plans.push(["--extractor-args", "vimeo:client=android"]);  // ⑤ 안드로이드 방식
    plans.push(["--referer", "https://vimeo.com/"]);           // ⑥ 임베드 전용 영상
  }
  /* ★ yt-dlp 가 모르는 사이트는 '일반 방식'으로 긁는데,
     그때 브라우저인 척하지 않으면 403(접근 거부)으로 막히는 곳이 많다.
     그 사이트 주소를 출처로 달고 브라우저 신원을 붙여 다시 시도한다.
     (TVCF 같은 국내 사이트가 여기 해당한다) */
  const org = originOf(url);
  if (org) {
    plans.push(["--user-agent", UA, "--referer", org]);
    plans.push(["--user-agent", UA, "--referer", org,
                "--add-header", "Origin:" + org.replace(/\/$/, "")]);
    plans.push(["--user-agent", UA, "--referer", org,
                "--force-generic-extractor"]);
  }
  /* ⑤ 마지막 수단: 브라우저에 로그인된 상태를 빌려 쓴다.
     ★ 윈도우에서 크롬이 켜져 있으면 쿠키 파일이 잠겨 실패한다
       ("Could not copy Chrome cookie database").
       그래서 엣지·파이어폭스도 차례로 시도한다. */
  plans.push(["--cookies-from-browser", "chrome"]);
  plans.push(["--cookies-from-browser", "edge"]);
  plans.push(["--cookies-from-browser", "firefox"]);
  return plans;
}
/* 여러 번 시도한 뒤 사용자에게 보여줄 오류를 고른다.
   마지막 오류(대개 "쿠키를 못 읽었다")는 진짜 원인이 아니므로,
   쿠키 관련이 아닌 첫 오류를 우선해서 보여준다. */
function pickError(errs) {
  /* ★ 백신이 도구를 지웠다면 나머지 오류는 모두 그 뒤끝일 뿐이다 */
  const av = errs.find(백신오류인가);
  if (av) return av;
  const real = errs.find((e) => !/cookie/i.test(e));
  return real || errs[0] || "";
}
/* ★ 시간 제한이 없으면 한 번의 시도가 몇 분씩 멈춰 있을 수 있다.
   (지원하지 않는 사이트나, 크롬이 켜진 채 쿠키를 읽으려 할 때 특히 그렇다)
   정해진 시간이 지나면 끊고 다음 방식으로 넘어간다. */
function runYt(exe, args, ms) {
  return new Promise((res, rej) => {
    let buf = "", err = "", done = false;
    /* 도는 동안에는 갱신이 끼어들지 않게 표시해 둔다 (쓰는 exe 는 못 갈아끼운다) */
    yt바쁨++;
    let 놓음 = false;
    const 놓기 = () => { if (!놓음) { 놓음 = true; yt바쁨--; } };
    const p2 = spawn(exe, args, { windowsHide: true });
    const timer = setTimeout(() => {
      if (done) return;
      done = true; 놓기();
      try { p2.kill("SIGKILL"); } catch (e) {}
      rej(new Error("시간 초과"));
    }, ms || 20000);
    p2.stdout.on("data", (d) => (buf += d));
    p2.stderr.on("data", (d) => (err += d));
    p2.on("close", (c) => {
      놓기();
      if (done) return;
      done = true; clearTimeout(timer);
      if (c === 0) return res(buf);
      /* 실패로 끝났어도 그때까지 내놓은 것은 함께 들려 보낸다
         (여러 장짜리 게시물은 일부만 읽히고도 실패로 끝난다 — 묶음에서고르기) */
      const 오류 = new Error(err.slice(0, 400));
      오류.stdout = buf;
      rej(오류);
    });
    p2.on("error", (e) => {
      놓기();
      if (done) return;
      done = true; clearTimeout(timer); rej(실행실패(exe, e));
    });
  });
}

/* ---------- 여러 장짜리 게시물에서 영상 한 편 고르기 ----------
   ★ 인스타그램 게시물 가운데 유독 안 받아지는 것들이 이것이었다.
     사진과 영상을 여러 장 묶어 올린 게시물(/p/XXXX/?img_index=1)은
     yt-dlp 가 '묶음' 으로 읽는다. 그런데
       ① 묶음에는 화질 목록이 없다 — 화질은 그 안의 한 장 한 장에 들어 있다.
       ② 사진인 장마다 "No video formats found" 오류가 나서, 영상인 장을
          멀쩡히 읽고도 전체가 실패로 끝난다.
     그래서 묶음이면 그 안에서 영상인 장을 골라 그것만 읽고 받는다.
   주소의 img_index 가 가리키는 장이 영상이면 그것, 아니면 첫 영상이다.
   돌려주는 '몇째' 는 받을 때 --playlist-items 로 그대로 넘긴다 (묶음이 아니면 0). */
function 묶음에서고르기(j, url) {
  if (!j || j._type !== "playlist" || !Array.isArray(j.entries)) return { j, 몇째: 0 };
  const 영상인가 = (e) => !!e && (e.formats || [])
    .some((f) => f.vcodec && f.vcodec !== "none" && f.height);
  let n = 0;
  try { n = parseInt(new URL(String(url)).searchParams.get("img_index"), 10) || 0; }
  catch (e) {}
  const i = n >= 1 && 영상인가(j.entries[n - 1]) ? n - 1 : j.entries.findIndex(영상인가);
  if (i < 0) return { j: null, 몇째: 0 };
  return { j: j.entries[i], 몇째: i + 1 };
}
/* yt-dlp 가 내놓은 것을 읽는다. 실패로 끝났어도 묶음 속 영상이 읽혔으면 그것을 쓴다. */
async function 정보읽기(exe, args, ms, url) {
  let out, 실패 = null;
  try { out = await runYt(exe, args, ms); }
  catch (e) { if (!e.stdout) throw e; 실패 = e; out = e.stdout; }
  let 읽은;
  try { 읽은 = JSON.parse(out); } catch (e) { throw 실패 || e; }
  const 고른 = 묶음에서고르기(읽은, url);
  if (!고른.j) throw 실패 || new Error("No video formats found");
  if (실패 && !고른.몇째) throw 실패;
  return 고른;
}
const 묶음옵션 = (몇째) => 몇째 ? ["--playlist-items", String(몇째)] : [];

/* 사이트가 알려주는 대표 그림 중 가장 큰 것을 고른다.
   없으면 빈 문자열 — 그때는 화면 쪽이 ffmpeg 로 한 장 떠서 쓴다. */
function pickThumb(j) {
  if (j.thumbnail) return String(j.thumbnail);
  const list = (j.thumbnails || []).filter((t) => t && t.url);
  if (!list.length) return "";
  list.sort((a, b) => (b.width || b.preference || 0) - (a.width || a.preference || 0));
  return String(list[0].url);
}

/* =========================================================================
   짧은 주소 펴기 · 핀터레스트
   -------------------------------------------------------------------------
   ★ 핀터레스트는 두 가지가 걸림돌이다.
     ① 공유 버튼이 주는 주소가 pin.it/XXXX 라는 짧은 주소다.
        yt-dlp 는 이것을 모른다 — 따라가서 진짜 핀 주소로 바꿔줘야 한다.
     ② 핀에 올라온 영상이 핀터레스트에 직접 있는 것도 있고,
        유튜브·비메오로 이어지기만 하는 것도 있다. 뒤엣것은 yt-dlp 의
        핀터레스트 추출기가 "영상이 없다" 며 물러난다.
        그럴 때는 핀 페이지를 읽어 이어지는 영상 주소를 찾아 그쪽으로 간다.
   ========================================================================= */
function 호스트(u) { try { return new URL(String(u)).hostname.replace(/^www\./, ""); }
                    catch (e) { return ""; } }
const 핀터레스트인가 = (u) => /(^|\.)pinterest\.[a-z.]+$/i.test(호스트(u))
                          || /^pin\.it$/i.test(호스트(u));

/* 짧은 주소를 따라가 진짜 주소로 바꾼다. 못 펴면 원래 것을 그대로 돌려준다. */
async function 주소펴기(url) {
  /* ★ 지금 잘 되는 사이트는 건드리지 않는다 — pin.it 하나만 편다 */
  if (!/^pin[.]it$/i.test(호스트(url))) return url;
  try {
    const r = await net.fetch(url, { redirect: "follow",
      headers: { "User-Agent": UA } });
    if (r && r.url && r.url !== url) return r.url;
  } catch (e) {}
  return url;
}

/* 핀 페이지를 읽어 '이어지는 영상 주소' 나 '핀터레스트가 직접 가진 영상' 을 찾는다 */
async function 핀에서영상찾기(pageUrl) {
  let html = "";
  try {
    const r = await net.fetch(pageUrl, { headers: {
      "User-Agent": UA, "Accept-Language": "ko,en;q=0.8" } });
    if (!r.ok) return null;
    html = await r.text();
  } catch (e) { return null; }
  /* 페이지 안의 JSON 은 슬래시를 역슬래시와 함께 적어 둔다 — 먼저 펴 놓는다.
     (역슬래시는 글 속에서 겹쳐 쓰기 쉬워 문자표(92)로 직접 만든다) */
  const 역슬래시 = String.fromCharCode(92);
  const t = html.split(역슬래시 + "/").join("/");
  /* ① 유튜브·비메오로 이어지는 핀이면 그 주소로 넘긴다 (그쪽이 화질도 좋다) */
  const ext = t.match(
    /https?:[/][/](?:www[.])?(?:youtube[.]com[/]watch[?]v=[\w-]{6,}|youtu[.]be[/][\w-]{6,}|vimeo[.]com[/]\d{6,})/i);
  if (ext) return { kind: "link", url: ext[0] };
  /* ② 핀터레스트가 직접 가진 영상 — 전체 목록(m3u8)이 있으면 화질을 고를 수 있다 */
  const m3u8 = t.match(/https?:[/][/][^"'<>\s]+?[.]m3u8/i);
  if (m3u8) return { kind: "stream", url: m3u8[0], referer: pageUrl };
  const mp4 = t.match(/https?:[/][/]v\d*[.]pinimg[.]com[/]videos[/][^"'<>\s]+?[.]mp4/i);
  if (mp4) return { kind: "stream", url: mp4[0], referer: pageUrl };
  return null;
}

/* 받을 파일 이름이 이미 있으면 번호를 붙여 비어 있는 자리를 찾아준다.
   ('영상만 받기' 로 같은 영상을 두 번 받을 때 먼저 것을 덮지 않는다) */
function 빈자리(dest) {
  try {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest)) return dest;
    const ext = path.extname(dest), base = dest.slice(0, dest.length - ext.length);
    for (let n = 2; n < 1000; n++) {
      const p2 = `${base}_${n}${ext}`;
      if (!fs.existsSync(p2)) return p2;
    }
  } catch (e) {}
  return dest;
}
ipcMain.handle("freePath", (_e, dest) => 빈자리(dest));

/* ★ '읽히기는 읽혔다' 를 곧바로 믿으면 안 되는 이유.
   유튜브는 좋은 통로가 막히면 마지막 안전망(android)으로 물러난다.
   그 통로에도 목록은 있다 — 다만 360p 하나뿐이다.
   예전에는 첫 성공을 그대로 받아들여서, 1080p 짜리 영상이 대기열에
   360p 로 올라가 버렸다 (받아보기도 전에 이미 정해져 있었다).
   그래서 읽어낸 화질이 이 기준에 못 미치면 남은 통로도 마저 보고
   그중 가장 좋은 것을 쓴다. 처음부터 제 화질이 나오면 예전과 똑같이
   곧바로 끝나므로 평소에는 느려지지 않는다. */
function 제화질인가(top, want) {
  const w = parseInt(want, 10) || 0;
  if (w && top >= w) return true;    // 바라던 만큼 나왔다 — 더 볼 것이 없다
  /* ★ 기준은 딱 360p 다. 더 올리면 원래 화질이 낮은 영상마다 모든 통로를
     끝까지 돌게 되어 링크 넣기가 느려진다 (핀터레스트 핀이 그렇다 — 428p).
     붙잡으려는 것은 '안전망으로 물러난 자국' 하나뿐이다. */
  return top > 360;
}
/* 링크 정보만 먼저 읽어온다 (제목·길이) — 대기열에 보여주기 위해 */
ipcMain.handle("ytInfo", async (_e, url, useCookies, referer, want) => {
  url = await 주소펴기(url);          // pin.it/XXXX → 진짜 핀 주소
  let exe, last = "";
  try { exe = await ensureYtdlp(null); }
  catch (e) {
    const 원문 = String(e.message || e);
    return { ok: false, error: friendlyYtError(원문),
             blocked: 백신오류인가(원문), toolDir: YTDIR() };
  }
  if (isYoutube(url)) await ensureQuickjs(null);   // 유튜브일 때만, 처음 한 번만

  const errs = [];
  /* 낮게 읽힌 결과를 버리지 않고 들고 다닌다 — 끝까지 더 좋은 것이 없으면 이것을 쓴다 */
  let 최선 = null;
  const deadline = Date.now() + 45000;      // 로그인 시도까지 합쳐 60초를 넘기지 않는다
  /* ★ 시도 하나는 옵션 배열일 수도, {args,url} 일 수도 있다 (비메오는 주소를 바꿔 간다).
     여기서 배열이라고 넘겨짚으면 p.includes 가 없어 ytInfo 가 통째로 죽는다 —
     "비메오 주소를 넣으면 아무 반응이 없다" 가 이것이었다. 풀어서 본다. */
  const plans = useCookies
    ? retryPlans(url, true, referer)
    : retryPlans(url, false, referer)
        .filter((p) => !시도풀기(p).args.includes("--cookies-from-browser"));
  for (const 계획 of plans) {
    const { args: extra, url: 대신 } = 시도풀기(계획);
    if (Date.now() > deadline) { errs.push("시간 초과"); break; }
    /* 지원하지 않는 주소라고 이미 판명됐으면 더 시도하지 않는다
       (주소를 바꿔 가는 시도는 예외다 — 다른 주소는 아직 물어보지도 않았다) */
    if (!대신 && errs.some((e) => /unsupported url|is not a valid url/i.test(e))) break;
    try {
      const { j, 몇째 } = await 정보읽기(exe, ["--dump-single-json", "--no-warnings",
        "--no-playlist", "--socket-timeout", "10", "--retries", "1",
        ...ffmpegLocArgs(), ...jsArgs(), ...extra, 대신 || url], 25000, url);
      /* 이 영상이 실제로 제공하는 화질만 추린다 */
      const heights = [...new Set((j.formats || [])
        .filter((f) => f.vcodec && f.vcodec !== "none" && f.height)
        .map((f) => f.height))].sort((a, b) => b - a);
      const 읽은것 = { ok: true, title: j.title || "영상", duration: j.duration || 0,
        ext: j.ext || "mp4", site: j.extractor_key || "",
        thumb: pickThumb(j),    // 대기열에 띄울 대표 그림 (있으면)
        heights,                // 고를 수 있는 화질
        /* 성공한 방식을 기억해 두었다가 받을 때 그대로 쓴다
           (주소를 바꿔서 통했다면 그 주소까지 함께 들고 간다) */
        plan: { args: [...extra, ...묶음옵션(몇째)], url: 대신 || null } };
      if (제화질인가(heights[0] || 0, want)) return 읽은것;
      /* 낮게 읽혔다 — 지금까지 중 가장 좋은 것만 들고 다음 통로도 본다 */
      if (!최선 || (heights[0] || 0) > (최선.heights[0] || 0)) 최선 = 읽은것;
      errs.push(`${heights[0] || 0}p 까지만 읽혔습니다`);
    } catch (e) { errs.push(String(e.message || e)); }
  }
  /* 로그인이 필요해 보이는 경우에만 브라우저 로그인 정보를 빌려 한 번 시도한다.
     (평소에도 매번 하면 느리고, 크롬이 켜져 있으면 멈추기까지 한다) */
  const needsLogin = errs.some((e) =>
    /private|members-only|login|sign in|403|forbidden|401|unauthorized/i.test(e));
  const loginDeadline = Date.now() + 15000;   // 로그인 시도는 다 합쳐 15초까지만
  if (needsLogin && Date.now() < deadline) {
    for (const br of ["chrome", "edge", "firefox"]) {
      if (Date.now() > loginDeadline) break;
      try {
        const { j, 몇째 } = await 정보읽기(exe, ["--dump-single-json", "--no-warnings",
          "--no-playlist", "--socket-timeout", "10", "--retries", "1",
          ...ffmpegLocArgs(), ...jsArgs(), "--cookies-from-browser", br, url], 9000, url);
        const heights = [...new Set((j.formats || [])
          .filter((f) => f.vcodec && f.vcodec !== "none" && f.height)
          .map((f) => f.height))].sort((a, b) => b - a);
        const 읽은것 = { ok: true, title: j.title || "영상", duration: j.duration || 0,
          ext: j.ext || "mp4", site: j.extractor_key || "", heights,
          thumb: pickThumb(j),
          plan: { args: ["--cookies-from-browser", br, ...묶음옵션(몇째)], url: null } };
        if (제화질인가(heights[0] || 0, want)) return 읽은것;
        if (!최선 || (heights[0] || 0) > (최선.heights[0] || 0)) 최선 = 읽은것;
      } catch (e) { errs.push(String(e.message || e)); }
    }
  }
  /* 어느 통로도 제 화질을 내주지 않았다 — 그래도 읽어낸 것 중 가장 좋은 것은 쓴다.
     (화면 쪽이 "몇 p 까지만 있습니다" 라고 알려준다) */
  if (최선) return 최선;
  /* ★ 핀터레스트는 '핀에 영상이 직접 있는 것' 과 '유튜브·비메오로 이어지기만
     하는 것' 이 섞여 있다. 뒤엣것은 yt-dlp 가 영상이 없다며 물러난다.
     그럴 때만 핀 페이지를 읽어 이어지는 영상 주소를 찾아 알려준다.
     (화면 쪽이 그 주소로 다시 넣는다 — 다른 사이트의 흐름은 그대로다) */
  if (핀터레스트인가(url)) {
    const 대안 = await 핀에서영상찾기(url);
    if (대안) return { ok: false, altUrl: 대안.url, altKind: 대안.kind,
                       altReferer: 대안.referer || null,
                       error: friendlyYtError(pickError(errs)) };
  }
  /* ★ 백신이 도구를 지운 것이라면 화면 쪽이 '브라우저로 우회' 하지 않도록 알려준다.
     우회는 도구가 멀쩡할 때나 뜻이 있고, 여기서는 사용자만 헤매게 만든다. */
  const 최종 = pickError(errs);
  return { ok: false, error: friendlyYtError(최종),
           blocked: 백신오류인가(최종), toolDir: YTDIR() };
});

/* 백신이 도구를 지웠을 때 보여줄 안내.
   ★ "받지 못했습니다" 로만 끝내면 사용자는 영영 이유를 모른다.
     무엇이 지워졌고, 그것이 무엇이며, 어디를 예외로 잡으면 되는지까지 적는다. */
function 백신안내() {
  return "백신 프로그램이 '영상 받기 도구' 를 지웠습니다.\n\n"
    + "이 도구(yt-dlp)는 영상 사이트에서 파일을 받아오는, 널리 쓰이는 공개 프로그램입니다.\n"
    + "실제로 위험한 것은 아닌데 생김새 때문에 백신이 의심하는 일이 잦습니다.\n"
    + "(V3 · 알약 · 윈도우 디펜더 모두 그럴 수 있습니다)\n\n"
    + "백신 설정에서 아래 폴더를 '검사 제외'(예외) 로 추가한 뒤 다시 시도해 주세요.\n\n"
    + YTDIR();
}

function friendlyYtError(msg) {
  /* ★ 백신이 지운 것이라면 다른 어떤 설명보다 이것이 먼저다 */
  if (백신오류인가(msg)) return 백신안내();
  const m = msg.toLowerCase();
  if (m.includes("private") || m.includes("members-only") || m.includes("login"))
    return "비공개이거나 로그인이 필요한 영상입니다.";
  if (m.includes("unavailable") || m.includes("removed"))
    return "영상을 찾을 수 없습니다. 삭제되었거나 지역 제한일 수 있습니다.";
  if (m.includes("unsupported url"))
    return "이 사이트는 지원하지 않습니다.";
  if (m.includes("sign in") || m.includes("bot"))
    return "사이트가 자동 접근을 막고 있습니다. 잠시 후 다시 시도해 주세요.";
  if (m.includes("oauth") || m.includes("401") || m.includes("unauthorized"))
    return "이 영상은 사이트가 프로그램의 접근을 막고 있습니다.\n\n"
         + "비메오는 '특정 사이트에만 심을 수 있게' 설정된 영상이 많습니다.\n"
         + "브라우저로는 보이지만 프로그램으로는 받을 수 없는 종류입니다.\n"
         + "영상 파일을 직접 받아서 끌어다 놓아 주세요.";
  if (m.includes("403") || m.includes("forbidden"))
    return "사이트가 접근을 거부했습니다.\n\n"
         + "이 사이트는 아직 지원 목록에 없어 일반 방식으로 시도했지만 막혔습니다.\n"
         + "영상 파일을 직접 받아서 끌어다 놓아 주세요.";
  if (m.includes("generic") && m.includes("unable"))
    return "이 페이지에서 영상을 찾지 못했습니다.\n\n"
         + "아직 지원하지 않는 사이트일 수 있습니다.\n"
         + "영상 파일을 직접 받아서 끌어다 놓아 주세요.";
  if (m.includes("requested format") || m.includes("format is not available"))
    return "고른 화질로는 받을 수 없는 영상입니다.\n"
         + "대기열에서 다른 화질을 골라 다시 시도해 주세요.";
  if (m.includes("cookie"))
    return "브라우저의 로그인 정보를 읽지 못했습니다.\n"
         + "크롬을 완전히 종료한 뒤 다시 시도해 주세요.\n"
         + "(작업 표시줄에서 크롬을 모두 닫아야 합니다)";
  if (m.includes("[instagram]") && m.includes("no video formats"))
    return "이 게시물에는 영상이 없습니다 (사진만 있는 게시물입니다).";
  if (m.includes("no video formats") || m.includes("no media"))
    return "이 주소에서 영상을 찾지 못했습니다.\n"
         + "영상이 있는 페이지 주소가 맞는지 확인해 주세요.";
  return "영상을 받지 못했습니다.\n" + msg.slice(0, 200);
}

/* 실제 내려받기. 진행률을 렌더러로 흘려보낸다. */
ipcMain.handle("ytDownload", async (e, { url, dest, jobId, height, plan, useCookies, referer }) => {
  try {
    url = await 주소펴기(url);        // 정보를 읽을 때와 같은 주소로 받는다
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const send = (o) => e.sender.send("ytProgress", { jobId, ...o });
    const exe = await ensureYtdlp(send);
    if (isYoutube(url)) await ensureQuickjs(send);
    let killed = false;
    CANCEL.set("yt" + jobId, () => { killed = true; });

    /* 해상도 조건.
       ★ 예전에는 mp4/m4a 라는 확장자까지 못 박아서, 그 형태로 주지 않는 사이트는
         "Requested format is not available" 로 실패했다 (비메오가 그렇다).
         확장자 조건을 빼고, 안 되면 점점 느슨한 조건으로 물러나게 한다.
         마지막 best 는 '무조건 되는' 안전망이다. */
    const cap = height && height > 0 ? `[height<=${height}]` : "";
    const fmt = cap
      ? `bv*${cap}+ba/b${cap}/bv*+ba/b/best`
      : `bv*+ba/b/best`;

    /* ★ 예전에는 한 번의 시도에 시간 제한이 아예 없었다.
       그래서 사이트가 응답을 멈추면 그 자리에서 영영 멈춰 있었다
       ("로딩만 계속 걸리고 끝나지 않는다"는 증상이 이것이다).
       이제는 아무 소식도 없이 조용한 시간이 이어지면 끊고 다음 방식으로 넘어간다. */
    const QUIET_MS = 120000;             // 2분 동안 아무 소식이 없으면 끊는다
    const run = (계획, fmtSel) => new Promise((res, rej) => {
      const { args: extra, url: 대신 } = 시도풀기(계획);
      const args = [
        "--no-warnings", "--no-playlist", "--no-part", "--newline",
        "-f", fmtSel || fmt,
        /* ★ 같은 화질이면 AV1 보다 VP9·H.264 를 고른다.
           yt-dlp 는 기본으로 AV1 을 가장 앞에 두는데, 우리 ffmpeg 는 AV1 을
           느린 방법으로만 풀 수 있다. 4분 40초짜리 4K 에서 분석이 77초 걸렸고,
           같은 영상을 VP9 로 받으면 1분 분량이 14초 → 6초로 줄었다.
           화질(해상도)이 먼저이고 코덱은 그다음이라 낮은 화질로 물러나지는 않는다. */
        "-S", "res,fps,vcodec:vp9",
        "--merge-output-format", "mp4",
        ...ffmpegLocArgs(),              // ffmpeg 위치를 알려준다 (없으면 합치기가 실패한다)
        ...jsArgs(),                     // 유튜브 주소를 푸는 자바스크립트 실행기
        ...extra, "-o", dest, 대신 || url,
      ];
      yt바쁨++;
      const p2 = spawn(exe, args, { windowsHide: true });
      let over = false, err = "", lastAt = Date.now();
      const finish = (fn, v) => {
        if (over) return;
        over = true; yt바쁨--; clearInterval(watch); fn(v);
      };
      const watch = setInterval(() => {
        if (over) return;
        if (Date.now() - lastAt > QUIET_MS) {
          try { p2.kill("SIGKILL"); } catch (x) {}
          finish(rej, new Error("응답이 없어 중단했습니다 (2분)"));
        }
      }, 5000);
      CANCEL.set("yt" + jobId, () => {
        killed = true; try { p2.kill("SIGKILL"); } catch (x) {}
      });
      /* ★ 영상과 소리를 따로 받는 경우 yt-dlp 는 0→100% 를 두 번 알린다.
           그대로 쓰면 영상을 다 받은 순간 진행바가 맨 앞으로 되돌아가서
           '처음부터 다시 받나?' 싶었다. 몇 조각인지 읽어서 하나의 흐름으로 잇는다.
           (소리는 영상보다 훨씬 작으므로 영상 90 · 소리 10 으로 나눈다) */
      let 조각수 = 1, 조각 = -1, 남은줄 = "";
      p2.stdout.on("data", (d) => {
        lastAt = Date.now();
        const lines = (남은줄 + d.toString()).split("\n");
        남은줄 = lines.pop();                // 잘려 온 마지막 줄은 다음 번에 잇는다
        let 알림 = null;
        for (const s2 of lines) {
          const f = s2.match(/Downloading \d+ format\(s\):\s*(\S+)/);
          if (f) 조각수 = f[1].split("+").length;
          if (/\[download\] Destination:/.test(s2)) 조각++;
          const m = s2.match(/\[download\]\s+([\d.]+)%(?:.*?at\s+(\S+\/s))?(?:.*?ETA\s+(\S+))?/);
          if (m) {
            const p = parseFloat(m[1]);
            const k = Math.max(0, 조각);
            const 합 = 조각수 < 2 ? p : k === 0 ? p * 0.9 : 90 + p * 0.1;
            알림 = { percent: Math.min(100, 합), speed: m[2] || "", eta: m[3] || "" };
          }
          if (s2.includes("[Merger]")) {
            if (알림) { send(알림); 알림 = null; }   // 합치기 안내가 숫자에 덮이지 않게
            send({ text: "영상과 소리를 합치는 중..." });
          }
        }
        if (알림) send(알림);                 // 한 번에 여러 줄이 와도 마지막 것만 알린다
      });
      p2.stderr.on("data", (d) => { lastAt = Date.now(); err += d; });
      p2.on("close", (c) => (c === 0 ? finish(res) : finish(rej, new Error(err.slice(0, 400)))));
      p2.on("error", (e) => finish(rej, 실행실패(exe, e)));
    });

    /* 정보를 읽을 때 성공했던 방식을 먼저 쓰고, 안 되면 나머지를 차례로 */
    /* 정보를 읽을 때 통했던 방식이 있으면 그것부터.
       (예전 모양 — 옵션 배열 하나 — 로 넘어와도 그대로 받는다) */
    const 먼저 = 시도풀기(plan);
    /* 여러 장짜리 게시물에서 고른 한 편이면, 다른 방식으로 물러날 때도 그 한 편만 받는다 */
    const 몇째 = 먼저.args.indexOf("--playlist-items");
    const 묶음 = 몇째 >= 0 ? 먼저.args.slice(몇째, 몇째 + 2) : [];
    const 나머지 = retryPlans(url, useCookies, referer).map((p) => {
      const { args, url: 대신 } = 시도풀기(p);
      return { args: [...args, ...묶음], url: 대신 };
    });
    const plans = (먼저.args.length || 먼저.url) ? [먼저, ...나머지] : 나머지;
    const dlDeadline = Date.now() + 30 * 60 * 1000;   // 큰 영상도 받을 수 있게 넉넉히
    const allErrs = [];
    let done = false;
    for (const extra of plans) {
      if (killed || Date.now() > dlDeadline) break;
      try { await run(extra); done = true; break; }
      catch (e) {
        allErrs.push(String(e.message || e));
        if (killed) break;
        send({ text: "다른 방식으로 다시 시도하는 중...", percent: 0 });
      }
    }
    /* 그래도 화질 문제로 실패했다면, 조건을 아예 풀고 마지막으로 한 번 더 */
    if (!done && !killed && allErrs.some((e) => /requested format|format is not available/i.test(e))) {
      send({ text: "화질 조건을 풀고 다시 시도하는 중...", percent: 0 });
      for (const extra of plans) {
        if (killed) break;
        try { await run(extra, "best"); done = true; break; }
        catch (e) { allErrs.push(String(e.message || e)); }
      }
    }
    if (!done && !killed) throw new Error(pickError(allErrs));
    CANCEL.delete("yt" + jobId);
    갱신예약(5000);                 // 이제 조용하다 — 갱신할 것이 있으면 지금 한다
    if (killed) return { ok: false, aborted: true };
    if (!fs.existsSync(dest)) return { ok: false, error: "받은 파일을 찾을 수 없습니다." };
    /* ★ 몇 p 로 받아졌는지 실제 파일을 열어 확인한다.
       유튜브는 좋은 통로가 막히면 마지막 안전망(android)으로 물러나는데,
       그쪽은 360p 뿐이다. 그래도 "받아졌다" 이므로 예전에는 아무 말 없이
       360p 를 건네주었다 — 최고 화질로 맞춰둔 사람이 한참 뒤에야 알아챘다.
       받은 것이 바라던 것에 못 미치면 화면 쪽이 그렇게 말해줄 수 있게 알려준다. */
    let 높이 = 0;
    try { const q = await probeViaFfmpeg(dest); if (q && q.ok) 높이 = q.height || 0; }
    catch (e) {}
    return { ok: true, path: dest, size: fs.statSync(dest).size, height: 높이,
             /* 좋은 통로들이 왜 막혔는지 — 낮은 화질로 물러났을 때 함께 보여준다 */
             fellBack: allErrs.length ? pickError(allErrs).slice(0, 200) : "" };
  } catch (err) {
    CANCEL.delete("yt" + jobId);
    const 원문 = String(err.message || err);
    return { ok: false, error: friendlyYtError(원문),
             blocked: 백신오류인가(원문), toolDir: YTDIR() };
  }
});
/* =========================================================================
   브라우저에서 열어 영상 주소 잡기
   -------------------------------------------------------------------------
   yt-dlp 가 모르는 사이트(TVCF 등)는 페이지를 긁으려다 막힌다.
   그래서 페이지를 '해석'하지 않고, 진짜 브라우저 창을 띄워 사용자가 재생하게 한 뒤
   그때 오가는 통신에서 영상 주소만 주워담는다.
   자바스크립트로 감춰두든 봇을 걸러내든, 실제로 재생되는 것은 반드시 지나가므로
   이 방법은 대부분의 사이트에서 통한다.
   ★ 로그인은 없어도 된다 — 확인해 보니 로그인 없이도 대부분 잡힌다.
     (주소를 찾는 즉시 창이 닫히므로 로그인할 틈도 없다)
     다만 TVCF 는 기업 계정이 아니면 플레이어가 720p 까지만 내주므로,
     여기서 잡히는 주소도 720p 가 한계다 — 화면 쪽에서 미리 알려준다.
   ========================================================================= */
/* ---------- 주소에서 화질 읽기 ----------
   스트림 주소에는 대개 화질이 적혀 있다 (720p · 1280x720 · /1080/ 처럼).
   그 표기를 읽어 "이 주소는 몇 p 짜리인가" 를 짐작한다. */
const TIERS = [2160, 1440, 1080, 900, 720, 576, 540, 480, 360, 240];
const TIER_W = { 2160: 3840, 1440: 2560, 1080: 1920, 900: 1600, 720: 1280,
                 576: 1024, 540: 960, 480: 854, 360: 640, 240: 426 };
function heightFromUrl(u) {
  const s = String(u || "");
  let m = s.match(/(\d{3,4})[pP](?![a-zA-Z0-9])/);          // 720p
  if (m && +m[1] >= 144) return +m[1];
  m = s.match(/(\d{3,4})[xX](\d{3,4})/);                    // 1280x720
  if (m && +m[2] >= 144) return +m[2];
  for (const h of TIERS) {                                  // /1080/ · _1080 · -1080
    if (new RegExp("(?:^|[^0-9])" + h + "(?:[^0-9]|$)").test(s)) return h;
  }
  return 0;
}
/* 전체 목록(master)처럼 보이는가 — 조각 목록보다 이쪽이 낫다 */
function looksMaster(key) {
  return /playlist|master|index|manifest/i.test(key) && !/chunk|seg|frag/i.test(key);
}

/* ---------- 화질 올려잡기 ----------
   재생 창에서 잡히는 주소는 "그때 재생되던 화질" 하나뿐이다.
   플레이어가 720p 로 시작하면, 1080p 가 있는 영상이라도 720p 주소만 잡힌다.
   (TVCF 에서 최고 화질을 골라도 720p 로 나오던 것이 바로 이것이다)
   그래서 잡은 주소에서 더 높은 화질의 형제 주소를 직접 찾아본다.
     · HLS 조각 목록이면 → 전체 목록(master)을 찾아 올린다.
       전체 목록에는 화질이 다 들어 있어서 yt-dlp 가 최고 화질을 고른다.
     · 주소에 화질이 박혀 있으면 → 그 자리를 높은 숫자로 바꿔 보고,
       실제로 응답하는 것만 쓴다.
   확인되지 않은 후보는 버리므로, 못 찾으면 원래 주소 그대로다. */
function peek(url, referer, ms, range) {
  return new Promise((resolve) => {
    let body = "", done = false, req = null;
    const fin = (v) => {
      if (done) return;
      done = true; clearTimeout(t);
      try { if (req) req.abort(); } catch (x) {}
      resolve(v);
    };
    const t = setTimeout(() => fin(null), ms || 6000);
    try {
      const { session } = require("electron");
      req = net.request({ url, session: session.fromPartition("persist:sniff"),
                          useSessionCookies: true });
    } catch (x) { return fin(null); }
    try {
      req.setHeader("User-Agent", UA);
      if (referer) {
        req.setHeader("Referer", referer);
        const o = originOf(referer).replace(/\/$/, "");
        if (o) req.setHeader("Origin", o);
      }
      if (range) req.setHeader("Range", range);
    } catch (x) {}
    req.on("response", (res) => {
      const pick = (k) => {
        const h = res.headers || {};
        const kk = Object.keys(h).find((x) => x.toLowerCase() === k);
        return kk ? String([].concat(h[kk])[0] || "") : "";
      };
      const info = { code: res.statusCode || 0, type: pick("content-type"),
                     len: parseInt(pick("content-length"), 10) || 0, body: "" };
      res.on("data", (c) => { if (body.length < 200000) body += c.toString("utf8"); });
      res.on("end", () => { info.body = body; fin(info); });
      res.on("error", () => { info.body = body; fin(info); });
    });
    req.on("error", () => fin(null));
    try { req.end(); } catch (x) { fin(null); }
  });
}
const isMasterM3U = (t) => /#EXT-X-STREAM-INF/i.test(String(t || ""));
function maxHeightOfMaster(t) {
  let best = 0, m;
  const re = /RESOLUTION=(\d+)[xX](\d+)/g;
  while ((m = re.exec(String(t || "")))) best = Math.max(best, parseInt(m[2], 10));
  return best;
}
/* 같은 폴더와 그 윗 폴더에서, 전체 목록으로 흔히 쓰는 이름들을 찾아본다 */
function masterCandidates(url) {
  const outs = [];
  try {
    const u = new URL(url);
    const segs = u.pathname.split("/");
    const file = segs.pop() || "";
    const names = ["master.m3u8", "playlist.m3u8", "index.m3u8", "manifest.m3u8"];
    for (let up = 0; up <= 2; up++) {
      const dir = segs.slice(0, segs.length - up);
      if (dir.length < 1) break;
      for (const n of names) {
        if (up === 0 && n === file) continue;
        outs.push(u.origin + dir.join("/") + "/" + n + u.search);
      }
    }
  } catch (x) {}
  return outs;
}
/* 주소에 박힌 화질 표기를 더 높은 화질로 바꾼 후보들 */
function qualitySwaps(url, from, to) {
  const outs = new Set();
  const put = (a, b) => { if (a && url.includes(a)) outs.add(url.split(a).join(b)); };
  put(from + "p", to + "p");
  put(from + "P", to + "P");
  put("_" + from, "_" + to);
  put("-" + from, "-" + to);
  put("/" + from + "/", "/" + to + "/");
  put("=" + from, "=" + to);
  put("x" + from, "x" + to);
  if (TIER_W[from] && TIER_W[to])
    put(TIER_W[from] + "x" + from, TIER_W[to] + "x" + to);
  outs.delete(url);
  return [...outs];
}
async function upgradeStream(url, referer, want) {
  const cur = heightFromUrl(url);
  const out = { url, height: cur, from: cur, upgraded: false };
  const isM3U = /\.m3u8(\?|$)/i.test(url);
  const cap = want && want > 0 ? want : 4320;
  let tried = 0;

  if (isM3U) {
    const r = await peek(url, referer, 7000);
    if (r && r.body && isMasterM3U(r.body)) {
      out.height = maxHeightOfMaster(r.body) || cur;
      return out;                    // 이미 전체 목록이다 — 손댈 것이 없다
    }
    for (const c of masterCandidates(url)) {
      if (tried++ > 10) break;
      const g = await peek(c, referer, 5000);
      if (!g || g.code < 200 || g.code >= 300) continue;
      if (!isMasterM3U(g.body)) continue;
      const h = maxHeightOfMaster(g.body);
      if (cur && h && h < cur) continue;          // 오히려 낮아지면 쓰지 않는다
      out.url = c; out.height = h || cur; out.upgraded = true;
      return out;
    }
  }
  if (!cur) return out;              // 화질이 어디에 적혔는지 모르면 손대지 않는다
  for (const t of TIERS) {           // 높은 것부터 — 처음 되는 것이 최선이다
    if (t <= cur || t > cap) continue;
    for (const c of qualitySwaps(url, cur, t)) {
      if (tried++ > 16) return out;
      const g = await peek(c, referer, 5000, isM3U ? null : "bytes=0-1");
      if (!g || g.code < 200 || g.code >= 300) continue;
      if (isM3U) { if (!/#EXTM3U/i.test(g.body || "")) continue; }
      else if (!/video|mp4|octet-stream|mpegurl/i.test(g.type || "")) continue;
      out.url = c; out.height = t; out.upgraded = true;
      return out;
    }
  }
  return out;
}
/* 화면 쪽에서 "이 주소보다 좋은 것이 있나" 하고 물어본다 */
ipcMain.handle("streamUpgrade", async (_e, { url, referer, want }) => {
  try {
    const r = await upgradeStream(String(url || ""), referer || "", want || 0);
    return { ok: true, ...r };
  } catch (err) { return { ok: false, url, height: 0, upgraded: false }; }
});

let sniffWin = null;
ipcMain.handle("sniffOpen", async (e, pageUrl) => {
  if (sniffWin) { try { sniffWin.close(); } catch (x) {} sniffWin = null; }
  const { session } = require("electron");
  const part = session.fromPartition("persist:sniff");   // 로그인 상태를 기억한다
  const found = new Map();

  /* 찾은 주소 하나를 화면 쪽으로 넘긴다 */
  const report = (u, ctype) => {
    const key = u.split("?")[0];
    if (found.has(key) || found.size > 40) return;
    found.set(key, u);
    /* ★ 스트림 주소에는 제목이 없다. 그 영상이 올라와 있던 웹페이지의
       제목을 같이 보내, 사이트에 적힌 제목 그대로 쓸 수 있게 한다. */
    let pageTitle = "";
    try {
      if (sniffWin && !sniffWin.isDestroyed()) pageTitle = sniffWin.webContents.getTitle() || "";
    } catch (x) {}
    const tag = u + " " + (ctype || "");
    e.sender.send("sniffFound", {
      url: u,
      kind: /\.m3u8|mpegurl/i.test(tag) ? "HLS" : /\.mpd|dash\+xml/i.test(tag) ? "DASH" : "MP4",
      /* 주소 안에 720p · 1280x720 · /1080/ 같은 표기가 있으면 화질 힌트로 쓴다.
         playlist(전체 목록)가 chunklist(조각 목록)보다 낫다. */
      height: heightFromUrl(u),
      master: looksMaster(key),
      name: decodeURIComponent(key.split("/").pop() || "").slice(0, 60),
      pageTitle,
    });
  };
  /* 조각 파일은 후보가 아니다 (수십 개가 흘러와 창이 닫히지 않게 된다)
     ★ 비메오는 조각도 끝이 .mp4 다 — 대신 /range/ 길과 range=986-77040 같은
       바이트 구간이 붙는다. 이것을 영상으로 잡아 77KB 짜리 조각 하나를 받았고,
       ffmpeg 가 "could not find corresponding trex" 같은 영어를 뱉으며 넘어졌다. */
  const isSegment = (u) =>
    /\.(ts|m4s)(\?|$)/i.test(u) || /seg[-_]?\d|chunk|frag[-_]?\d/i.test(u) ||
    /\/range\/|[?&](range|bytes)=\d/i.test(u);

  /* ★ 비메오: 영상 페이지도, 심는 주소도 막힌 영상이 있다 (로그인 요구 · 퍼가기 제한).
       그래도 브라우저에서는 재생된다 — 페이지가 먼저 player.vimeo.com/video/번호/config
       로 설정을 받고, 거기 적힌 목록으로 조각을 받아 튼다.
     그래서 페이지가 설정을 부르는 순간, 같은 페이지 안에서 한 번 더 읽어
     온전한 HLS 목록(1080p · 음성 포함)을 넘긴다. 목록 주소에는 서명이 들어 있어
     쿠키 없이도 받아진다. (배경에 깔린 홍보 영상 background=1 은 뺀다) */
  const 비메오설정본것 = new Set();
  const 비메오설정 = async (u, frame) => {
    if (비메오설정본것.has(u) || /[?&]background=1/i.test(u)) return;
    비메오설정본것.add(u);
    try {
      const f = frame || (sniffWin && !sniffWin.isDestroyed() && sniffWin.webContents.mainFrame);
      if (!f) return;
      const t = await f.executeJavaScript(
        "fetch(" + JSON.stringify(u) + ",{credentials:'include'}).then(r=>r.text())", true);
      const j = JSON.parse(t);
      const h = ((j.request || {}).files || {}).hls || {};
      const cdn = (h.cdns || {})[h.default_cdn] || Object.values(h.cdns || {})[0] || {};
      if (!cdn.url || found.has(cdn.url.split("?")[0])) return;
      found.set(cdn.url.split("?")[0], cdn.url);
      e.sender.send("sniffFound", { url: cdn.url, kind: "HLS", height: 0, master: true,
        name: "", pageTitle: String((j.video || {}).title || "") });
    } catch (x) {}
  };

  /* ★ TVCF 해외 광고는 TVCF 가 영상을 내주지 않고 유튜브 영상을 그대로 끼워
       넣어(embed) 저절로 튼다. 유튜브는 잘게 쪼갠 조각으로만 보내서 여기서 잡을
       주소가 없고, 창은 재생만 하다 끝났다. 끼워진 유튜브 창이 열리는 순간
       그 영상의 유튜브 주소를 넘긴다 — 워터마크 없는 원본이다. */
  const 유튜브끼움 = (u) => {
    const m = /^https?:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/i.exec(u);
    return m ? "https://www.youtube.com/watch?v=" + m[1] : "";
  };
  part.webRequest.onBeforeRequest({ urls: ["<all_urls>"] }, (details, cb) => {
    const u = details.url;
    const yt = details.resourceType === "subFrame" ? 유튜브끼움(u) : "";
    if (yt && !found.has(yt)) {
      found.set(yt, yt);
      e.sender.send("sniffFound", { url: yt, kind: "YT", height: 0, master: false,
        name: "", pageTitle: "" });
    }
    if (/^https:\/\/player\.vimeo\.com\/video\/\d+\/config/i.test(u))
      setTimeout(() => 비메오설정(u, details.frame), 0);   // 응답을 막지 않게 한 박자 뒤에
    if (/\.(m3u8|mpd)(\?|$)/i.test(u) ||
        (/\.mp4(\?|$)/i.test(u) && !/thumb|poster|preview/i.test(u) && !isSegment(u)))
      report(u, "");
    cb({});
  });
  /* ★ 주소 끝이 .mp4 가 아닌 영상도 있다 — 물음표 뒤에 이름을 숨기거나,
     확장자 없이 내려주는 곳이 있다. 그때는 돌아온 응답의 종류를 보고 알아본다.
     (주소만 봐서는 모르는 곳도 이렇게 하면 잡힌다) */
  part.webRequest.onHeadersReceived({ urls: ["<all_urls>"] }, (details, cb) => {
    try {
      const h = details.responseHeaders || {};
      const kk = Object.keys(h).find((k) => k.toLowerCase() === "content-type");
      const ct = kk ? String([].concat(h[kk])[0] || "") : "";
      if (/mpegurl|dash\+xml|video\/(mp4|webm|quicktime|x-m4v)/i.test(ct) &&
          !/thumb|poster|preview/i.test(details.url) && !isSegment(details.url))
        report(details.url, ct);
    } catch (x) {}
    cb({});
  });

  sniffWin = new BrowserWindow({
    width: 1100, height: 780,
    title: "영상을 찾는 중 — 찾으면 창이 저절로 닫힙니다 (재생이 안 되면 재생 버튼을 눌러주세요)",
    autoHideMenuBar: true, backgroundColor: "#101216",
    webPreferences: { session: part, nodeIntegration: false, contextIsolation: true },
  });
  sniffWin.on("closed", () => {
    try { part.webRequest.onBeforeRequest(null); } catch (x) {}
    try { part.webRequest.onHeadersReceived(null); } catch (x) {}
    sniffWin = null;
    try { e.sender.send("sniffClosed"); } catch (x) {}
  });
  try { await sniffWin.loadURL(pageUrl); } catch (err) { /* 로딩 실패해도 창은 유지 */ }
  return { ok: true };
});
ipcMain.handle("sniffClose", () => {
  if (sniffWin) { try { sniffWin.close(); } catch (x) {} sniffWin = null; }
  return { ok: true };
});

/* 진단 — 어디서 막히는지 직접 확인한다 */
ipcMain.handle("ytDiag", async () => {
  const out = { exePath: YTEXE(), toolDir: YTDIR(), exists: false, size: 0,
                version: "", test: "", error: "", blocked: false,
                bundled: !!bundledBin("yt-dlp"),   // 설치 파일 쪽 원본이 살아 있는가
                ffmpeg: ffmpegPath(), ffmpegOk: false, ffprobeOk: false, jsOk: false };
  try { await ensureQuickjs(null); } catch (e) {}
  out.jsOk = fs.existsSync(QJSEXE());
  try {
    const fp = ffmpegPath();
    out.ffmpegOk = await new Promise((r) => {
      const c = spawn(fp, ["-version"], { windowsHide: true });
      c.on("error", () => r(false)); c.on("close", (x) => r(x === 0));
    });
    out.ffprobeOk = await new Promise((r) => {
      const c = spawn(ffprobePath(), ["-version"], { windowsHide: true });
      c.on("error", () => r(false)); c.on("close", (x) => r(x === 0));
    });
  } catch (e) {}
  try {
    out.exists = fs.existsSync(out.exePath);
    if (out.exists) out.size = fs.statSync(out.exePath).size;
    if (!out.exists) {
      try { await ensureYtdlp(null); out.exists = fs.existsSync(out.exePath);
            out.size = out.exists ? fs.statSync(out.exePath).size : 0; }
      catch (e) {
        const 원문 = String(e.message || e);
        out.blocked = 백신오류인가(원문);
        out.error = out.blocked ? "백신이 도구를 지웠습니다" : "준비 실패: " + 원문;
        return out;
      }
    }
    try { out.version = (await runYt(YTEXE(), ["--version"], 10000)).trim(); }
    catch (e) {
      const 원문 = String(e.message || e);
      out.blocked = 백신오류인가(원문);
      out.error = out.blocked ? "백신이 도구를 지웠습니다" : "실행 실패: " + 원문;
      return out;
    }
    try {
      await runYt(YTEXE(), ["--dump-single-json", "--no-warnings", "--simulate",
        "--socket-timeout", "8", "--retries", "1", ...jsArgs(),
        "--extractor-args", "youtube:player_client=web_embedded",
        "https://www.youtube.com/watch?v=aqz-KE-bpKQ"], 25000);
      out.test = "성공";
    } catch (e) { out.test = "실패: " + String(e.message || e).slice(0, 200); }
  } catch (e) { out.error = String(e.message || e); }
  return out;
});
/* =========================================================================
   유튜브에서 같은 영상 찾기
   -------------------------------------------------------------------------
   ★ TVCF 에서 받은 영상에는 TVCF 워터마크가 박혀 있고, 기업 계정이 아니면
     720p 가 한계다. 그런데 광고는 대개 광고주가 유튜브에도 올려 두었다 —
     그쪽은 워터마크가 없고 1080p · 4K 까지 있다.
   페이지 제목으로 유튜브를 찾아 후보를 돌려준다. 고르는 것은 화면 쪽이 한다.
   (--flat-playlist 는 목록만 읽으므로 몇 초면 끝난다)
   ========================================================================= */
async function 유튜브검색(exe, q, n) {
  const out = await runYt(exe, [
    "--no-warnings", "--flat-playlist", "-J",
    /* ★ 이것이 없으면 제목이 영어 자동 번역으로 온다 — "열어보면 전부 내 취향, 노크잇"
       이 "Open it up and it's all to my taste, KNOCK IT" 이 되어 제목 비교가 헛돈다 */
    "--extractor-args", "youtube:lang=ko",
    `ytsearch${n}:${q}`,
  ], 30000);
  const j = JSON.parse(out);
  return (j.entries || [])
    .filter((x) => x && /^[\w-]{11}$/.test(x.id || "") && x.live_status !== "is_live")    // 채널(UC…) 은 영상이 아니다
    .map((x) => ({
      url: "https://www.youtube.com/watch?v=" + x.id,
      id: x.id,
      title: String(x.title || ""),
      channel: String(x.channel || x.uploader || ""),
      duration: +x.duration || 0,
      thumb: `https://i.ytimg.com/vi/${x.id}/mqdefault.jpg`,
    }));
}
ipcMain.handle("ytSearch", async (_e, { query, count }) => {
  const q = String(query || "").trim();
  if (!q) return { ok: false, error: "찾을 제목이 없습니다" };
  let exe;
  try { exe = await ensureYtdlp(null); }
  catch (e) { return { ok: false, error: friendlyYtError(String(e.message || e)) }; }
  try { return { ok: true, list: await 유튜브검색(exe, q, Math.max(1, Math.min(20, count || 10))) }; }
  catch (e) { return { ok: false, error: friendlyYtError(String(e.message || e)) }; }
  finally { 갱신예약(5000); }
});

/* ---------- 화면으로 대조하기 ----------
   ★ 제목과 길이만으로는 모자랐다. 세리안 브랜드필름(30초)을 넣었더니
     같은 광고주가 올린 다른 브랜드필름이 골라졌다. 게다가 유튜브에는
     30초짜리 '다른 편집본' 과 31초짜리 '같은 영상' 이 나란히 올라와 있었다 —
     제목도 같고 길이도 거의 같아서 글자로는 가려낼 수가 없다.
   그래서 두 영상을 실제로 틀어 화면을 맞대 본다.
     · 초당 4장씩, 32×18 흑백으로 아주 작게 줄여 읽는다 (워터마크·화질 차이는 묻힌다)
     · 밝기·대비를 맞춘 뒤 장마다 얼마나 닮았는지 재고, 평균을 낸다
     · 유튜브 쪽은 앞뒤에 로고 화면이 붙어 있을 수 있어서 ±8초 밀어 가며 가장 맞는 자리를 찾는다
   같은 영상이면 0.9 를 넘고, 다른 편집본은 0.4 안팎에 머문다.
   유튜브 쪽은 가장 낮은 화질로 읽으므로 한 후보에 몇 초면 끝난다. */
/* ★ 대조는 앞 150초만 읽는다 (그 이상은 느리기만 하고 판정은 같다).
     그런데 예전에는 읽은 장 수로 길이를 셈해서, 150초가 넘는 영상은 모두
     '150초짜리' 가 되어 버렸다 — 문체부 IT'S THE KOREAN WAY(3분 8초)는
     유튜브 1등에 똑같은 영상이 있었는데도 "길이가 안 맞는다" 고 걸러졌다.
     진짜 길이는 ffmpeg 가 처음에 알려주는 Duration 으로 따로 읽는다. */
const 지문W = 32, 지문H = 18, 지문FPS = 4, 지문초 = 150;
function 영상지문(src, referer) {
  return new Promise((resolve) => {
    const head = referer
      ? ["-headers", "Referer: " + referer + "\r\nUser-Agent: " + UA + "\r\n"]
      : ["-user_agent", UA];
    const ff = spawn(ffmpegPath(), ["-hide_banner", "-nostats", "-v", "info", ...head,
      "-i", src, "-t", String(지문초), "-an",
      "-vf", `fps=${지문FPS},scale=${지문W}:${지문H}:flags=area,format=gray`,
      "-f", "rawvideo", "-"], { windowsHide: true });
    const 조각 = [];
    let 알림 = "";
    const t = setTimeout(() => { try { ff.kill("SIGKILL"); } catch (x) {} }, 60000);
    ff.stdout.on("data", (d) => 조각.push(d));
    ff.stderr.on("data", (d) => { if (알림.length < 20000) 알림 += d; });
    ff.on("error", () => { clearTimeout(t); resolve([]); });
    ff.on("close", () => {
      clearTimeout(t);
      const b = Buffer.concat(조각), N = 지문W * 지문H, n = Math.floor(b.length / N), out = [];
      for (let i = 0; i < n; i++) {
        const v = new Float32Array(N); let m = 0;
        for (let k = 0; k < N; k++) { v[k] = b[i * N + k]; m += v[k]; }
        m /= N; let s = 0;
        for (let k = 0; k < N; k++) { v[k] -= m; s += v[k] * v[k]; }
        s = Math.sqrt(s / N);
        /* 거의 한 빛깔인 장(검은 화면 등)은 무엇과도 닮을 수 있어 빼고 잰다 */
        if (s > 4) { for (let k = 0; k < N; k++) v[k] /= s; out.push(v); }
        else out.push(null);
      }
      const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(알림);
      /* Duration 을 못 읽었는데 끝까지 다 읽지 못했다면 길이는 '모름' (0) */
      out.duration = d ? (+d[1]) * 3600 + (+d[2]) * 60 + (+d[3])
                       : (n < 지문초 * 지문FPS - 지문FPS ? n / 지문FPS : 0);
      resolve(out);
    });
  });
}
function 지문대조(a, b) {
  const N = 지문W * 지문H, 쓸장 = a.filter(Boolean).length;
  let 최선 = { score: 0, offset: 0, cover: 0 };
  if (!쓸장) return 최선;
  for (let off = -8 * 지문FPS; off <= 8 * 지문FPS; off++) {
    let sum = 0, n = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + off;
      if (j < 0 || j >= b.length || !a[i] || !b[j]) continue;
      let c = 0;
      for (let k = 0; k < N; k++) c += a[i][k] * b[j][k];
      sum += c / N; n++;
    }
    const cover = n / 쓸장;
    if (cover >= 0.6 && sum / n > 최선.score)
      최선 = { score: sum / n, offset: off / 지문FPS, cover };
  }
  return 최선;
}
/* ---------- 두 영상이 어떤 사이인가 ----------
   ★ 통째로 같은 영상만 권하면, 조금만 어긋나도(다른 편집본 · 앞뒤가 잘린 판 ·
     장면 순서가 바뀐 판) 아무것도 안 보여주고 넘어간다. 사용자는 "한두 장면만
     겹쳐도 찾아 놓고 고르게 해 달라" 고 했다.
   ★ 그런데 보여주기만 하고 무엇인지 말해주지 않으면 고를 수가 없다.
     GH 경기주택도시공사(TVCF 20초)는 유튜브에 31초 판만 있었다 — 끝에 멈춤 화면을
     붙인 것이 아니라 장면이 더 들어 있는 '긴 판' 이다. 그런 것을 가려 말해준다.
   그래서 자리를 맞추지 않고, 양쪽 장마다 상대 쪽 어느 장이 가장 닮았는지 찾는다.
     · TVCF 장면 중 유튜브에 들어 있는 몫 (A)
     · 유튜브 장면 중 TVCF 에 들어 있는 몫 (B)
     · 유튜브 끝이 멈춘 화면인가 (유튜브가 추천 영상을 띄우는 '최종 화면' 자리)
     · 비교해 볼 장면 자리 — TVCF 앞·가운데·뒤가 유튜브 어디에 있는지,
       그리고 유튜브에만 있는 장면 */
const 같은장기준 = 0.92;
function 닮음(x, y) {
  const N = 지문W * 지문H;
  let c = 0;
  for (let k = 0; k < N; k++) c += x[k] * y[k];
  return c / N;
}
/* a 의 장마다 b 에서 가장 닮은 장의 자리와 닮은 정도 */
function 장면짝(a, b) {
  return a.map((x) => {
    if (!x) return null;
    let s = -1, at = -1;
    for (let j = 0; j < b.length; j++) {
      if (!b[j]) continue;
      const v = 닮음(x, b[j]);
      if (v > s) { s = v; at = j; }
    }
    return at < 0 ? null : { at, s };
  });
}
function 관계재기(원본, 지문, tv, 정렬) {
  const 앞 = 장면짝(원본, 지문), 뒤 = 장면짝(지문, 원본);
  const 몫 = (짝) => {
    const 쓸 = 짝.filter(Boolean);
    return 쓸.length ? 쓸.filter((m) => m.s >= 같은장기준).length / 쓸.length : 0;
  };
  const 장면초 = 앞.filter((m) => m && m.s >= 같은장기준).length / 지문FPS;
  /* TVCF 앞 · 가운데 · 뒤 — 그 장이 유튜브 어디에 있는지 */
  const 자리 = [];
  [0.15, 0.5, 0.85].forEach((p) => {
    const n = 앞.length;
    const i0 = Math.round(p * (n - 1));
    for (let d = 0; d < n; d++) {
      const i = [i0 + d, i0 - d].find((k) => k >= 0 && k < n && 앞[k]);
      if (i === undefined) continue;
      const m = 앞[i];
      자리.push({ tv: i / 지문FPS, yt: m.at / 지문FPS, s: m.s, 같음: m.s >= 같은장기준 });
      return;
    }
  });
  /* 유튜브에만 있는 장면 — TVCF 에 닮은 것이 없는 가장 긴 구간의 가운데 */
  let 긴 = null, 시작 = -1;
  for (let j = 0; j <= 뒤.length; j++) {
    const 없음 = j < 뒤.length && !!뒤[j] && 뒤[j].s < 0.8;
    if (없음 && 시작 < 0) 시작 = j;
    if (!없음 && 시작 >= 0) {
      if (!긴 || j - 시작 > 긴.len) 긴 = { from: 시작, len: j - 시작 };
      시작 = -1;
    }
  }
  const 유튜브만 = 긴 && 긴.len >= 지문FPS
    ? { yt: (긴.from + 긴.len / 2) / 지문FPS, 초: 긴.len / 지문FPS } : null;
  /* 통째로 맞는다면 — TVCF 가 끝난 뒤 유튜브 쪽은 멈춘 화면인가 */
  let 끝멈춤 = 0;
  if (정렬.score >= 0.8 && tv && tv < 지문초 - 1) {
    const j0 = Math.round((tv + 정렬.offset) * 지문FPS);
    if (j0 > 0 && j0 < 지문.length) {
      let 기준 = null;
      for (let j = j0 - 1; j >= 0 && !기준; j--) 기준 = 지문[j];
      const 꼬리 = 지문.slice(j0);
      if (기준 && 꼬리.every((f) => !f || 닮음(기준, f) >= 0.85)) 끝멈춤 = 꼬리.length / 지문FPS;
    }
  }
  return { A: 몫(앞), B: 몫(뒤), 장면초, 자리, 유튜브만, 끝멈춤 };
}
/* 관계 이름 — 화면 쪽이 이것으로 설명을 붙인다 */
function 관계판정(c, tv) {
  if (c.못읽음) return c.겹침 >= 0.5 ? "못봄" : "";
  const d = c.duration && tv ? c.duration - tv : 0;
  if (c.score >= 0.8 && c.cover >= 0.8) {
    if (d <= 2) return "같음";
    return c.끝멈춤 > 0 && c.끝멈춤 >= d - Math.max(0, c.offset) - 2 ? "같음_끝멈춤" : "같음_더";
  }
  if (c.A >= 0.4 && d > 2) return "긴판";        // 문체부 30초 편은 3분 판에 57% 가 들어 있었다 — 그것을 줄인 판이다
  if (c.B >= 0.4 && d < -2) return "짧은판";
  if (c.A >= 0.6) return "다른편집";
  if (c.장면초 >= 1.5) return "시리즈";
  return "";
}
const 관계순서 = { 같음: 0, 같음_끝멈춤: 1, 같음_더: 2, 긴판: 3, 다른편집: 4, 짧은판: 5, 시리즈: 6, 못봄: 7 };
/* 제목이 얼마나 겹치는가 (0~1) — 화면 대조에 넘길 순서를 정하는 데만 쓴다 */
const 낱말모음 = (t) => new Set(String(t || "").toLowerCase()
  .replace(/[^0-9a-z가-힣]+/g, " ").split(" ").filter((w) => w.length >= 2));
function 제목겹침(q, c) {
  const a = 낱말모음(q), b = [...낱말모음(c.title + " " + c.channel)];
  if (!a.size) return 0;
  let hit = 0;
  a.forEach((w) => {
    if (b.includes(w)) hit += 1;
    else if (b.some((x) => x.includes(w) || w.includes(x))) hit += 0.5;
  });
  return hit / a.size;
}
/* ---------- 유튜브 짝 찾기 (한 번에) ----------
   ★ 처음에는 [정보 읽기 → 찾기 → 후보 하나씩 대조] 를 차례로 해서 20초가 걸렸다.
     그 사이 사용자는 알림을 보기도 전에 [추출 시작] 을 눌러 버린다.
   이제는 재생 창이 닫히는 순간 시작하고, 기다릴 것 없는 일은 모두 함께 돌린다.
     · TVCF 영상 읽기(지문 · 길이)  ∥  유튜브 찾기
     · 길이가 맞는 후보 넷까지를 동시에 대조
   (유튜브 쪽 끝에 로고 화면이 붙는 만큼 — 2초 짧거나 22초 길기까지 — 는 봐준다)
   ★ 넷플릭스 10주년(TVCF 47초)이 유튜브에서는 58초였다. 영상은 똑같은데 끝에
     10초 남짓 마지막 장면을 멈춰 둔다 — 유튜브가 그 위에 추천 영상 · 구독 단추를
     띄우는 '최종 화면' 자리다. 최종 화면은 20초까지 둘 수 있고, 목록에 적힌 길이는
     1초쯤 어긋나기도 해서(58초가 59초로 적혔다) 22초까지 본다.
     덧붙은 꼬리는 대조를 흐리지 않는다 — 일치율은 TVCF 쪽 장면을 기준으로 잰다. */
/* 짝 찾기가 무엇을 찾고 왜 뺐는지 남긴다 — "있는데 못 찾았다" 를 다시 따라가 보려고.
   설정 폴더의 유튜브짝찾기.log 에, 너무 커지면 뒤쪽 절반만 남긴다. */
function 짝찾기기록(줄) {
  const 글 = 줄.join("\n") + "\n";
  if (process.env.TWIN_TRACE) console.log(글);
  try {
    const f = path.join(app.getPath("userData"), "유튜브짝찾기.log");
    let 옛 = ""; try { 옛 = fs.readFileSync(f, "utf8"); } catch (e) {}
    if (옛.length > 200000) 옛 = 옛.slice(-100000);
    fs.writeFileSync(f, 옛 + 글, "utf8");
  } catch (e) {}
}
ipcMain.handle("ytTwin", async (_e, { query, src, referer, alts }) => {
  const q = String(query || "").trim();
  if (!q || !src) return { ok: false, error: "찾을 제목이 없습니다" };
  /* 지금 어느 단계인지 화면에 알린다 — 글만 주르륵 흘리지 않고 단계를 짚어 보여주려고 */
  const 알림 = (m) => { try { _e.sender.send("ytTwinStep", { page: referer, ...m }); } catch (x) {} };
  let exe;
  try { exe = await ensureYtdlp(null); await ensureQuickjs(null); }
  catch (e) { return { ok: false, error: friendlyYtError(String(e.message || e)) }; }
  try {
    /* ★ 유튜브 검색은 긴 검색어에 박하다 — 전체 제목으로는 안 나오던 것이
         광고 제목만, 또는 그 한 토막으로 찾으면 1등으로 나왔다.
         그래서 여러 갈래로 함께 찾고 합친다. 갈래가 없으면 광고주 이름(첫 낱말)으로. */
    const 첫말 = q.split(/\s+/)[0];
    const 갈래 = [...new Set([q, ...(Array.isArray(alts) ? alts : []).map((x) => String(x || "").trim())
      .filter((x) => x.length >= 2).slice(0, 5)])];
    if (갈래.length === 1 && 첫말 && 첫말 !== q) 갈래.push(첫말);
    알림({ 단계: "시작", 갈래 });
    const [원본, 결과] = await Promise.all([
      영상지문(src, referer).then((r) => { 알림({ 단계: "읽기끝", 길이: r.duration || 0 }); return r; }),
      Promise.all(갈래.map((x) => 유튜브검색(exe, x, 15).catch(() => []))),
    ]);
    if (원본.filter(Boolean).length < 4) return { ok: false, error: "TVCF 영상을 읽지 못했습니다" };
    /* 합친다 — 여러 갈래에서 나온 것일수록, 앞 순위일수록 먼저 */
    const 모음 = new Map();
    결과.forEach((list) => list.forEach((c, i) => {
      const o = 모음.get(c.id);
      if (o) { o.갈래수 += 1; o.순위 = Math.min(o.순위, i); }
      else 모음.set(c.id, { ...c, 갈래수: 1, 순위: i });
    }));
    const 찾음 = [...모음.values()];
    const 길이 = 원본.duration;
    const 길이맞음 = (c) => !c.duration || (길이
      ? c.duration >= 길이 - 2 && c.duration <= 길이 + 22
      : c.duration >= 지문초 - 2);    // 길이를 모르면 대조한 만큼보다 짧은 것만 뺀다
    /* 화면 대조는 길이가 맞는 것 여섯까지.
       ★ 길이가 다른 판(긴 판 · 짧은 판 · 편집본)도 장면이 겹칠 수 있다 — 제목이 꽤 겹치면
         길이가 안 맞아도 셋까지 함께 본다 (10분 넘는 것은 광고가 아니니 뺀다) */
    const 점수매김 = (c) => ({ ...c, 겹침: 제목겹침(q, c) });
    const 차례 = (x, y) => (y.겹침 - x.겹침) || (y.갈래수 - x.갈래수) || (x.순위 - y.순위);
    const 맞는길이 = 찾음.filter(길이맞음).map(점수매김).sort(차례).slice(0, 6);
    const 다른길이 = 찾음.filter((c) => !길이맞음(c) && c.duration && c.duration <= 600)
      .map(점수매김).filter((c) => c.겹침 >= 0.4).sort(차례).slice(0, 3);
    const 후보 = [...맞는길이, ...다른길이];
    알림({ 단계: "찾기끝", 찾은수: 찾음.length, 대조수: 후보.length });
    const 기록 = ["[" + new Date().toISOString() + "] " + q + " · TVCF " + (길이 ? 길이.toFixed(1) + "초" : "길이 모름"),
      "  찾은 갈래  " + 갈래.join(" | "),
      ...찾음.map((c) => "  검색 " + c.id + " " + c.duration + "초 ×" + c.갈래수 +
        (길이맞음(c) ? "" : " (길이 다름)") + " " + c.title)];
    /* ★ 기본 통로로 받은 주소는 영상에 따라 403 으로 막혀 화면을 한 장도 못 읽었다 —
         그러면 똑같은 영상도 '0점' 으로 떨어진다. 받기(재시도 조합)와 같은 순서로
         통로를 바꿔 가며, 화면이 읽힐 때까지 시도한다. */
    const 통로 = ["web_embedded", "android", ""];
    let 끝난수 = 0;
    const 대조 = await Promise.all(후보.map(async (c) => {
      let r = { ...c, score: 0, cover: 0, 장면초: 0, 못읽음: true };
      for (const v of 통로) {
        try {
          const 주소 = String(await runYt(exe, ["--no-warnings", ...jsArgs(),
            ...(v ? ["--extractor-args", "youtube:player_client=" + v] : []), "-g",
            "-f", "wv*[height>=144]/bv*[height<=360]/worst", c.url], 30000)).trim().split(/\r?\n/)[0];
          const 지문 = await 영상지문(주소, null);
          if (지문.filter(Boolean).length < 4) continue;
          const 정렬 = 지문대조(원본, 지문);
          r = { ...c, 통로: v || "기본", stream: 주소, ...정렬, ...관계재기(원본, 지문, 길이, 정렬) };
          break;
        } catch (e) {}
      }
      알림({ 단계: "대조", 끝난수: ++끝난수, 대조수: 후보.length });
      return r;
    }));
    /* ★ 고르는 것은 사용자가 한다 — 조금이라도 닮은 것은 다 보여주되,
         어떤 사이인지(같은 영상 · 긴 판 · 짧은 판 · 다른 편집본 · 같은 시리즈) 함께 넘긴다 */
    const list = 대조.map((c) => ({ ...c, 관계: 관계판정(c, 길이) })).filter((c) => c.관계)
      .sort((x, y) => (관계순서[x.관계] - 관계순서[y.관계]) || (y.score - x.score) || (y.A - x.A));
    대조.forEach((c) => 기록.push("  대조 " + c.id + (c.못읽음 ? " 화면 못 읽음" :
      " 일치 " + c.score.toFixed(3) + " 덮음 " + c.cover.toFixed(2) + " 밀림 " + c.offset + "초" +
      " · TVCF 장면 중 " + Math.round(c.A * 100) + "% 있음 · 유튜브 장면 중 " + Math.round(c.B * 100) + "% 있음" +
      (c.끝멈춤 ? " · 끝 멈춤 " + c.끝멈춤 + "초" : "") + " · " + c.통로) +
      " → " + (관계판정(c, 길이) || "뺌")));
    짝찾기기록(기록);
    return { ok: true, duration: 길이, found: 찾음.length, checked: 대조.length, list };
  } catch (e) {
    return { ok: false, error: friendlyYtError(String(e.message || e)) };
  } finally { 갱신예약(5000); }
});
/* ---------- 비교할 장면을 그림으로 ----------
   ★ "유튜브에 있으니 이걸로 받을래?" 라고 묻고서 확인할 길을 안 주면 일방적이다.
     같은 자리의 TVCF 장면과 유튜브 장면을 실제 그림으로 나란히 보여준다. */
function 장면한장(src, referer, t) {
  return new Promise((resolve) => {
    const head = referer
      ? ["-headers", "Referer: " + referer + "\r\nUser-Agent: " + UA + "\r\n"]
      : ["-user_agent", UA];
    const ff = spawn(ffmpegPath(), ["-hide_banner", "-v", "error", ...head,
      "-ss", String(Math.max(0, +t || 0)), "-i", src, "-frames:v", "1", "-an",
      "-vf", "scale=320:-2", "-f", "image2pipe", "-c:v", "mjpeg", "-q:v", "4", "-"], { windowsHide: true });
    const 조각 = [];
    const 시계 = setTimeout(() => { try { ff.kill("SIGKILL"); } catch (x) {} }, 20000);
    ff.stdout.on("data", (d) => 조각.push(d));
    ff.on("error", () => { clearTimeout(시계); resolve(""); });
    ff.on("close", () => {
      clearTimeout(시계);
      const b = Buffer.concat(조각);
      resolve(b.length ? "data:image/jpeg;base64," + b.toString("base64") : "");
    });
  });
}
ipcMain.handle("twinFrames", async (_e, items) =>
  Promise.all((Array.isArray(items) ? items : []).slice(0, 12)
    .map((x) => x && x.src ? 장면한장(String(x.src), x.referer || null, x.t) : "")));
/* ---------- 유튜브 영상을 프로그램 안에서 틀어 보기 ---------- */
let 미리보기창 = null;
ipcMain.handle("ytPreview", (_e, u) => {
  const m = /[?&]v=([\w-]{11})/.exec(String(u || ""));
  if (!m) return { ok: false };
  const 주소 = "https://www.youtube.com/watch?v=" + m[1];
  if (!미리보기창 || 미리보기창.isDestroyed()) {
    미리보기창 = new BrowserWindow({
      width: 1000, height: 640, parent: win || undefined, autoHideMenuBar: true,
      title: "유튜브 미리보기", backgroundColor: "#000",
      webPreferences: { contextIsolation: true, nodeIntegration: false },
    });
    미리보기창.on("closed", () => { 미리보기창 = null; });
  }
  미리보기창.loadURL(주소);
  미리보기창.show(); 미리보기창.focus();
  return { ok: true };
});
/* 재생 창에 떠 있는 페이지에서 광고 제목을 읽는다.
   ★ TVCF 는 창 제목이 "세리안 | TVCF" 처럼 광고주 이름뿐이다. 그것으로 찾으면
     그 광고주의 영상이 전부 걸려 나온다. 본문에는 "세리안 / : SERIAN Brand Film / 편"
     처럼 광고 제목이 따로 적혀 있어서 그것을 함께 읽어 둔다. */
ipcMain.handle("sniffPageInfo", async () => {
  if (!sniffWin || sniffWin.isDestroyed()) return { ok: false };
  try {
    const title = sniffWin.webContents.getTitle() || "";
    const txt = String(await sniffWin.webContents.executeJavaScript(
      "document.body ? document.body.innerText.slice(0, 3000) : ''", true) || "");
    const m = txt.match(/(?:^|\n)([^\n]{1,40})\n\s*:\s*([^\n]{1,120})\n\s*편\s*(?:\n|$)/);
    return { ok: true, title, brand: m ? m[1].trim() : "", adTitle: m ? m[2].trim() : "" };
  } catch (e) { return { ok: false }; }
});

ipcMain.handle("ytCancel", (_e, jobId) => {
  const fn = CANCEL.get("yt" + jobId); if (fn) fn(); return { ok: true };
});

/* ---------- 이름이 Refcut 이던 시절의 짐을 옮겨온다 ----------
   프로그램 이름이 바뀌면 윈도우가 잡아주는 개인 폴더 자리도 함께 바뀐다.
   그대로 두면 설정도, 받아둔 영상 받기 도구도 처음부터 다시가 된다.
   켤 때 한 번만, 조용히 옮겨온다. */
function migrateFromRefcut() {
  try {
    const now = app.getPath("userData");
    const old = path.join(path.dirname(now), "Refcut");
    if (path.resolve(now) === path.resolve(old) || !fs.existsSync(old)) return;
    const cfg = path.join(now, "settings.json");
    if (!fs.existsSync(cfg) && fs.existsSync(path.join(old, "settings.json"))) {
      fs.mkdirSync(now, { recursive: true });
      fs.copyFileSync(path.join(old, "settings.json"), cfg);
    }
    /* 영상 받기 도구도 함께 — 다시 내려받지 않아도 되게 */
    const exe = process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
    const from = path.join(old, "bin", exe), to = path.join(now, "bin", exe);
    if (fs.existsSync(from) && !fs.existsSync(to)) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
  } catch (e) {}
}
migrateFromRefcut();     // 창이 뜨기 전에 끝내둔다

/* =========================================================================
   저장소 — IndexedDB 대신 JSON 파일 (요청 1번)
   기록마다 파일 하나. 사람이 직접 열어 확인·수정할 수 있다.
   ========================================================================= */
/* ★ 기록도 '캡쳐 저장 폴더' 안에 함께 둔다.
   예전에는 프로그램 내부(AppData)에 따로 흩어져서
   "폴더를 지정해도 의미가 없다"는 문제가 있었다.
   이제 이미지와 기록이 한 폴더에 모이므로, 그 폴더만 복사하면 통째로 백업된다. */

const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch (e) { return {}; }
}
function writeSettings(o) {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(o, null, 2), "utf8"); } catch (e) {}
}
function rootDir() {
  const s = readSettings();
  if (s.outDir) return s.outDir;
  const now = path.join(os.homedir(), "Documents", "Reftown");
  /* 이름이 Refcut 이던 시절에 쓰던 폴더가 있으면 그것을 계속 쓴다.
     새 폴더를 만들어 버리면 그동안 뽑아둔 기록이 통째로 사라진 것처럼 보인다. */
  const old = path.join(os.homedir(), "Documents", "Refcut");
  if (!fs.existsSync(now) && fs.existsSync(old)) return old;
  return now;
}
const dataDir = () => {
  const d = path.join(rootDir(), "_기록");
  fs.mkdirSync(d, { recursive: true });
  return d;
};
/* 작업실의 AI 연결 · 구조 분석 (ai.js) */
require("./ai")({ ffmpegPath, ffprobePath, getWin: () => win });

ipcMain.handle("getRoot", () => rootDir());
ipcMain.handle("setRoot", (_e, dir) => {
  const old = rootDir();
  const s = readSettings(); s.outDir = dir; writeSettings(s);
  /* 폴더를 바꾸면 기록도 함께 옮긴다 (따로 놀지 않게) */
  try {
    const from = path.join(old, "_기록"), to = path.join(dir, "_기록");
    if (fs.existsSync(from) && path.resolve(from) !== path.resolve(to)) {
      fs.mkdirSync(to, { recursive: true });
      for (const f of fs.readdirSync(from)) {
        if (!f.endsWith(".json")) continue;
        fs.copyFileSync(path.join(from, f), path.join(to, f));
      }
    }
  } catch (e) {}
  return { ok: true, dir };
});
ipcMain.handle("jobList", () => {
  try {
    return fs.readdirSync(dataDir())
      .filter((f) => f.endsWith(".json"))
      .map((f) => {
        try { return JSON.parse(fs.readFileSync(path.join(dataDir(), f), "utf8")); }
        catch (e) { return null; }
      })
      .filter(Boolean);
  } catch (e) { return []; }
});
ipcMain.handle("jobSave", (_e, job) => {
  fs.writeFileSync(path.join(dataDir(), job.id + ".json"), JSON.stringify(job, null, 2), "utf8");
  return { ok: true };
});
ipcMain.handle("jobDelete", (_e, id) => {
  const f = path.join(dataDir(), id + ".json");
  if (fs.existsSync(f)) fs.unlinkSync(f);
  return { ok: true };
});
/* ---------- 적힌 파일이 실제로 있는가 ----------
   ★ 기록에 적힌 경로가 늘 살아 있는 것은 아니다.
     [초기화] 로 옛 목록을 되돌리면, 그 사이 컷 정리가 이름을 바꾸거나 지워버린
     자리를 가리키게 된다. 그래도 경로 글자는 멀쩡해서 화면 쪽은 "그림이 있다"
     고 믿고 그대로 띄운다 — 컷 칸은 뜨는데 그림만 안 보이던 것이 이것이다.
   그래서 쓰기 전에 한 번에 물어본다. 크기가 0 인 것도 없는 것으로 친다. */
ipcMain.handle("filesExist", (_e, paths) =>
  (paths || []).map((p) => {
    try { return !!(p && fs.existsSync(p) && fs.statSync(p).size > 0); }
    catch (e) { return false; }
  }));

/* 렌더러가 디스크의 파일을 직접 읽고 쓸 수 있게 해준다.
   (미리보기 저장, 원본 PNG 다시 읽기) */
ipcMain.handle("readFile", (_e, p) => {
  try { return fs.readFileSync(p); } catch (e) { throw new Error("파일을 읽지 못했습니다: " + p); }
});
/* ---------- MCP 작업 — 각자의 Claude · Codex 가 「이 링크 받아서 추출해 줘」를 맡긴다 (12/22) ----------
   reftown MCP 가 앱 데이터의 「MCP 작업\<id>.req.json」에 일을 적으면 여기서 집어 화면(index.html 의 mcpRun)에 넘기고,
   화면은 진행 상황을 「<id>.json」에 적는다. 앱이 꺼져 있으면 MCP 가 「_켜짐.json」의 실행 파일로 켠다 */
const MCPJ = () => path.join(app.getPath("userData"), "MCP 작업");
const mcpQ = []; let mcpReady = false;
function mcpBeat() { try { fs.mkdirSync(MCPJ(), { recursive: true });
  fs.writeFileSync(path.join(MCPJ(), "_켜짐.json"), JSON.stringify({ pid: process.pid, at: Date.now(), exe: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()] })); } catch (e) {} }
function mcpScan() { let L = []; try { L = fs.readdirSync(MCPJ()).filter((f) => /\.req\.json$/.test(f)); } catch (e) { return; }
  for (const f of L) { const p = path.join(MCPJ(), f); let j = null; try { j = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) {} try { fs.unlinkSync(p); } catch (e) { continue; }
    if (!j || !j.id || Date.now() - (+j.at || 0) > 15 * 60000) continue;
    try { fs.writeFileSync(path.join(MCPJ(), j.id + ".json"), JSON.stringify({ id: j.id, kind: j.kind, url: j.url, k: j.k, state: "received", message: "Reftown 이 받았어요", updated: new Date().toISOString() })); } catch (e) {}
    if (mcpReady && win && !win.isDestroyed()) win.webContents.send("mcpJob", j); else mcpQ.push(j); } }
app.whenReady().then(() => { mcpBeat(); setInterval(mcpBeat, 5000); setInterval(mcpScan, 1200); });
ipcMain.handle("mcpJobReady", () => { mcpReady = true; return mcpQ.splice(0); });
ipcMain.handle("mcpJobWrite", (_e, id, o) => { if (!/^[a-z0-9]+$/i.test(String(id))) return false;
  const f = path.join(MCPJ(), id + ".json"); try { fs.mkdirSync(MCPJ(), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(o)); fs.renameSync(f + ".tmp", f); return true; } catch (e) { return false; } });
/* 트리트: MCP(Claude · Codex)가 파일을 고쳤는지 보려고 고친 시각만 읽는다 */
ipcMain.handle("fileTimes", (_e, paths) => (paths || []).map((p) => { try { return fs.statSync(p).mtimeMs; } catch (e) { return 0; } }));
/* 트리트: reftown MCP 가 지금 열린 작업실 · 트리트와 REF 목록을 알 수 있게 앱 데이터 폴더에 적어 둔다 */
ipcMain.handle("treatLive", (_e, o) => {
  const f = path.join(app.getPath("userData"), "트리트 연결.json");
  try {
    let old = {}; try { old = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
    const v = { ...old, ...o, at: Date.now(), mcp: path.join(app.getAppPath(), "mcp", "server.js") };
    fs.writeFileSync(f + ".tmp", JSON.stringify(v)); fs.renameSync(f + ".tmp", f);
    return { ok: true, mcp: fs.existsSync(v.mcp) ? v.mcp : "" };
  } catch (e) { return { ok: false, error: String(e) }; }
});
ipcMain.handle("writeFile", (_e, { path: p, data }) => {
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, Buffer.from(data));
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e) }; }
});

/* 그림을 윈도우 클립보드에 직접 넣는다.
   화면 쪽(navigator.clipboard)이 막히거나 실패해도 여기로 돌아오면 복사가 된다. */
/* ★ 저장해 둔 PNG 를 '파일 그대로' 클립보드에 넣는다.
   화면 쪽에서 그림을 다시 그려 옮기던 길은 창이 잠깐 초점을 잃거나
   브라우저 보안 규칙에 걸리면 조용히 실패했다 (복사가 됐다 안 됐다 하던 원인).
   경로만 넘기면 이 길은 그런 사정과 무관하게 언제나 된다. */
ipcMain.handle("copyImageFile", (_e, p) => {
  try {
    const img = nativeImage.createFromPath(String(p || ""));
    if (img.isEmpty()) return { ok: false, error: "빈 그림" };
    clipboard.writeImage(img);
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e) }; }
});
ipcMain.handle("copyImage", (_e, data) => {
  try {
    const img = nativeImage.createFromBuffer(Buffer.from(data));
    if (img.isEmpty()) return { ok: false, error: "빈 그림" };
    clipboard.writeImage(img);
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e) }; }
});

/* 파일 묶음마다 실제로 차지하는 공간을 잰다.
   ★ 화면 쪽은 예전에 '브라우저 안에 담긴 blob 크기'만 셌다. 앱은 캡쳐를 파일로
     저장하므로 blob 이 아예 없어서, 저장 공간 목록이 전부 0 MB 로만 보였다. */
ipcMain.handle("pathsSize", (_e, groups) => {
  return (groups || []).map((list) => {
    let n = 0;
    for (const p of list || []) {
      try { n += fs.statSync(p).size; } catch (e) {}
    }
    return n;
  });
});
function dirSizeOf(p) {
  let n = 0;
  const walk = (d) => {
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const it of list) {
      const q = path.join(d, it.name);
      if (it.isDirectory()) walk(q);
      else { try { n += fs.statSync(q).size; } catch (e) {} }
    }
  };
  if (p) walk(p);
  return n;
}
ipcMain.handle("dirSize", (_e, p) => dirSizeOf(p));
/* 기록마다 자기 폴더 하나를 쓴다. 그 폴더 크기가 곧 "지우면 비워지는 만큼" 이다
   (캡쳐한 PNG + 목록용 작은 그림 + 주소로 받은 원본 영상까지 그 안에 있다) */
ipcMain.handle("dirSizes", (_e, dirs) => (dirs || []).map((d) => dirSizeOf(d)));
