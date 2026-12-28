/* 영상 바꾸기 — 코덱 변환(프리미어 · PPT용)과 용량 줄이기.
   앱(main.js)과 각자의 Claude · Codex 가 쓰는 Reftown 도구(MCP)가 이 한 파일을 같이 쓴다.
   그래서 어느 쪽에서 하든 설정(화질 · 그릇 · 용량 맞추기)이 똑같다.  (12/22 main.js 에서 옮김)
   ★ ffprobe 는 설치 파일에 들어가지 않는다. 그래서 ffmpeg 가 뱉는 글에서 읽는다. */
const { execFile, spawn } = require("child_process");
const fs = require("fs"), path = require("path");

/* WAV 로 풀 때의 깊이. 16bit 보다 촘촘하게 담긴 무손실 원본(flac·alac 등)은
   24bit 로 풀어야 깎이지 않는다. 손실 압축(opus·vorbis·ac3...)은 16bit 로 충분하다. */
const 촘촘한소리 = /^(flac|alac|truehd|mlp|pcm_s24|pcm_s32|pcm_f32|pcm_f64|wavpack|tta|ape)/;
const 풀깊이 = (codec) => 촘촘한소리.test(codec) ? "pcm_s24le" : "pcm_s16le";
/* 프리미어가 그대로 여는 것들 */
const 프리미어그림 = /^(h264|hevc|prores|dnxhd|cfhd|mpeg2video|mpeg1video|mpeg4|mjpeg|dvvideo|wmv3|vc1|v210|qtrle|png)$/;
const 프리미어소리 = /^(aac|mp3|mp2|pcm_[a-z0-9]+|wmav2|wmapro)$/;
const 프리미어못여는그릇 = /\.(mkv|webm|flv|f4v|ogv|ogg|rm|rmvb|divx|y4m|3g2)$/i;
/* mp4 그릇에 그대로 담을 수 있는 것 (ProRes · PCM 등은 mov 에만 담긴다) */
const mp4그림 = /^(h264|hevc|mpeg4|mpeg2video|mpeg1video)$/;
const mp4소리 = /^(aac|mp3)$/;

function 기본readErr(txt) {
  const t = String(txt || "");
  const m = t.match(/^.*(Invalid data found|No such file|Permission denied|moov atom not found|Unknown format|Decoder .* not found|does not contain any stream)[^\n]*/mi);
  if (m) return m[0].trim().slice(0, 160);
  const last = t.trim().split("\n").filter(Boolean).pop();
  return (last || "영상을 바꾸지 못했습니다").slice(0, 160);
}

module.exports = function media(ffmpegPath, readErr = 기본readErr) {
  const FF = () => (typeof ffmpegPath === "function" ? ffmpegPath() : ffmpegPath);

  function 매체속내용(file) {
    return new Promise((resolve) => {
      execFile(FF(), ["-hide_banner", "-i", file],
        { maxBuffer: 1 << 22, timeout: 30000, windowsHide: true }, (err, stdout, stderr) => {
          const txt = String(stderr || "") + String(stdout || "");
          const im = txt.match(/Input #0,\s*(.+?),\s*from\s/);
          const vm = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Video:\s*([^\s,(]+)([^\n]*)/);
          const am = txt.match(/Stream #\d+:\d+[^\n]*?:\s*Audio:\s*([^\s,(]+)/);
          const dm = txt.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
          if (!vm && !am) return resolve(null);
          const pm = vm ? vm[2].match(/,\s*((?:yuv|yuvj|rgb|bgr|gbr|gray|nv|p0|ya)[a-z0-9]*)/i) : null;
          const sm = vm ? vm[2].match(/,\s*(\d{2,5})x(\d{2,5})/) : null;
          const fm = vm ? vm[2].match(/([\d.]+)\s*fps/) : null;
          /* 그림 줄의 속도(kb/s) · 색 꼬리표 "yuv420p(tv, bt709, progressive)" — 비교 영상을 내보낼 때 쓴다 */
          const km = vm ? vm[2].match(/,\s*(\d+)\s*kb\/s/) : null;
          const tm = txt.match(/bitrate:\s*(\d+)\s*kb\/s/);
          const cm = vm ? vm[2].match(/,\s*(?:yuv|yuvj|nv|p0)[a-z0-9]*\(([^)]*)\)/i) : null;
          resolve({
            vkbps: km ? +km[1] : 0, kbps: tm ? +tm[1] : 0, color: cm ? cm[1] : "",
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
  function 프리미어진단(file, 속) {
    const 까닭 = [];
    if (프리미어못여는그릇.test(file)) 까닭.push(path.extname(file).slice(1).toLowerCase() + " 그릇");
    if (속.vcodec && !프리미어그림.test(속.vcodec)) 까닭.push("그림 " + 속.vcodec);
    if (속.acodec && !프리미어소리.test(속.acodec)) 까닭.push("소리 " + 속.acodec);
    return 까닭;
  }
  /* 고른 그릇(mp4 · mov · ppt)으로 옮길 때 무엇을 그대로 두고 무엇을 다시 만드는가 */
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
    try { const d = fs.statSync(dest), s = fs.statSync(src); return d.size > 4096 && d.mtimeMs >= s.mtimeMs; }
    catch (x) { return false; }
  }
  const 크기 = (p) => { try { return fs.statSync(p).size; } catch (x) { return 0; } };

  /* ffmpeg 한 번 — 진행률(0~100)과 그만두기를 알린다 */
  function 돌리기(args, dur, { onProgress, onKill } = {}) {
    return new Promise((resolve) => {
      const ff = spawn(FF(), ["-v", "info", "-hide_banner", "-y", ...args], { windowsHide: true });
      let err = "", killed = false;
      if (onKill) onKill(() => { killed = true; try { ff.kill("SIGKILL"); } catch (x) {} });
      ff.stderr.on("data", (d) => {
        const t = d.toString();
        const ts = t.match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/g);
        if (ts && dur > 0 && onProgress) {
          const l = ts[ts.length - 1].match(/time=(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
          const at = (+l[1]) * 3600 + (+l[2]) * 60 + parseFloat(l[3]);
          onProgress(Math.max(0, Math.min(100, at / dur * 100)));
        }
        err = (err + t).slice(-4000);
      });
      ff.on("error", (x) => resolve({ ok: false, error: "ffmpeg 를 실행하지 못했습니다: " + x.message }));
      ff.on("close", (code) => {
        if (killed) return resolve({ ok: false, aborted: true });
        if (code !== 0) return resolve({ ok: false, error: readErr(err, null) });
        resolve({ ok: true });
      });
    });
  }

  /* 코덱 변환 — format: mov(프리미어 · ProRes) · mp4 · ppt(파워포인트) */
  async function 변환(src, destNoExt, format, opt = {}) {
    const 속 = await 매체속내용(src);
    if (!속 || !속.vcodec) return { ok: false, error: "영상 정보를 읽지 못했습니다" };
    const 계획 = 변환계획(속, format === "mp4" || format === "ppt" ? format : "mov");
    const { ext, 그림, 소리 } = 계획;
    const dest = 사본자리(destNoExt, 계획);
    if (만들어둔것(dest, src)) return { ok: true, path: dest, size: 크기(dest), reused: true, remux: 계획.remux };
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (x) {}
    const tmp = dest.slice(0, -ext.length) + ".만드는중" + ext;
    const r = await 돌리기(["-i", src, "-map", "0:v:0", "-map", "0:a:0?", ...그림, ...소리,
      "-map_metadata", "0", "-movflags", "+faststart", tmp], 속.duration || 0, opt);
    if (!r.ok) { try { fs.rmSync(tmp, { force: true }); } catch (x) {} return r; }
    try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
    catch (x) { return { ok: false, error: String(x.message || x) }; }
    return { ok: true, path: dest, size: 크기(dest), remux: 계획.remux, video: 계획.video, audio: 계획.audio };
  }

  /* 용량 줄이기 — "200MB 이하로 올려 주세요" 같은 한도에 맞춰 다시 만든다
     목표 용량을 길이로 나눠 초당 쓸 수 있는 양을 정하고 H.264 + AAC mp4 로 만든다.
     ★ 한 번에 겨누는 방식이라 조금 넘칠 수 있다. 목표의 94% 를 겨누고,
       그래도 넘치면 넘친 만큼 덜어서 한 번 더 만든다.
     ★ 쓸 수 있는 양에 비해 화면이 크면 뭉개진다 — 그때는 1080p · 720p … 로 줄인다
       (한 화소에 쓰는 양이 너무 적어지지 않을 때까지). */
  async function 줄이기(src, dest, targetMB, opt = {}) {
    const 속 = await 매체속내용(src);
    if (!속 || !속.vcodec) return { ok: false, error: "영상 정보를 읽지 못했습니다" };
    const dur = 속.duration || 0;
    if (!(dur > 0)) return { ok: false, error: "영상 길이를 읽지 못했습니다" };
    const MB = Math.max(0.01, +targetMB || 200), 목표 = MB * 1048576;
    if (만들어둔것(dest, src) && 크기(dest) <= 목표) return { ok: true, path: dest, size: 크기(dest), reused: true };
    const 소리k = 속.acodec ? (목표 * 8 / dur < 1.5e6 ? 96 : 128) : 0;
    let 영상b = 목표 * 8 * 0.94 / dur - 소리k * 1000;
    if (영상b < 150e3)
      return { ok: false, error: `${Math.floor(dur / 60)}분 ${Math.round(dur % 60)}초 영상을 ${MB}MB 에 담으면 ` +
        `화면이 알아볼 수 없을 만큼 뭉개집니다 — 목표 용량을 늘려 주세요` };
    const w = 속.width || 1920, h = 속.height || 1080, fps = Math.min(속.fps || 30, 60);
    const 짧은 = Math.min(w, h);
    let 짧게 = 짧은;
    for (const s of [짧은, ...[1440, 1080, 720, 540, 480, 360].filter((s) => s < 짧은)]) {
      짧게 = s; const k = s / 짧은;
      if (영상b / (w * k * h * k * fps) >= 0.045) break;
    }
    const vf = 짧게 < 짧은 ? (w <= h ? `scale=${짧게}:-2` : `scale=-2:${짧게}`) : "scale=trunc(iw/2)*2:trunc(ih/2)*2";
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }); } catch (x) {}
    const tmp = dest.replace(/\.mp4$/i, "") + ".만드는중.mp4";
    const 한번 = async (vb, 차례) => {
      const r = await 돌리기(["-i", src, "-map", "0:v:0", "-map", "0:a:0?",
        "-vf", vf, "-c:v", "libx264", "-preset", "medium",
        "-b:v", String(Math.round(vb)), "-maxrate", String(Math.round(vb * 1.6)),
        "-bufsize", String(Math.round(vb * 2)), "-pix_fmt", "yuv420p",
        ...(소리k ? ["-c:a", "aac", "-b:a", 소리k + "k"] : []),
        "-map_metadata", "0", "-movflags", "+faststart", tmp], dur,
        { onKill: opt.onKill, onProgress: opt.onProgress && ((p) => opt.onProgress(p, 차례 > 1)) });
      return r.ok ? { ok: true, size: 크기(tmp) } : r;
    };
    let r = await 한번(영상b, 1);
    if (r.ok && r.size > 목표) { 영상b = 영상b * (목표 * 0.92 / r.size); r = await 한번(영상b, 2); }
    if (!r.ok) { try { fs.rmSync(tmp, { force: true }); } catch (x) {} return r; }
    try { fs.rmSync(dest, { force: true }); fs.renameSync(tmp, dest); }
    catch (x) { return { ok: false, error: String(x.message || x) }; }
    return { ok: true, path: dest, size: r.size, over: r.size > 목표, height: 짧게 < 짧은 ? 짧게 : 0 };
  }

  return { 매체속내용, 프리미어진단, 변환계획, 사본자리, 만들어둔것, 풀깊이, 변환, 줄이기 };
};
