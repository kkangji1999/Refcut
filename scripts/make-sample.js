/* 트리트 [예시 보기] 에 들어가는 예시 — 「타운홀 becoming 클로징 필름」 E안 콘티 + 고른 톤 이미지 (12/24).
   E:\REF\_기획 의 기획 파일에서 글과 그림을 뽑아 app/sample/ 에 작은 JPEG 와 becoming.json 으로 만든다.
   이 컴퓨터(E:\REF 가 있는 곳)에서만 돌린다:  node scripts/make-sample.js
   톤 이미지는 「쪽-칸」 번호로 고른다 (3쪽 = 톤 띠 첫 줄). 18쪽(그들의 망상은 과연, 현실이 될까요.)은 통째로. */
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const SRC = process.env.REF_PLAN || "E:\\REF\\_기획", OUT = path.join(__dirname, "..", "app", "sample"), IMG = path.join(OUT, "becoming");
const ff = require("ffmpeg-static");
const PICK = ["3-1", "4-1", "4-2", "5-1", "5-5", "6-2", "6-4", "8-2", "8-4", "10-1", "10-3", "11-1", "11-2", "13-1", "14-4", "16-1"], KEYPAGE = 18;
const P = JSON.parse(fs.readFileSync(path.join(SRC, "townhall-becoming-2026.json"), "utf8")), D = P.docs.find((x) => x.id === "E");
fs.rmSync(IMG, { recursive: true, force: true }); fs.mkdirSync(IMG, { recursive: true });
const jpg = (rel, name, w, q) => { const src = path.join(SRC, rel); if (!fs.existsSync(src)) return "";
  execFileSync(ff, ["-v", "error", "-y", "-i", src, "-vf", `scale=${w}:-2:flags=lanczos`, "-q:v", String(q), path.join(IMG, name)]); return name; };
const plain = (h) => String(h || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").trim();
const ROLE = (si, i, n) => si === 0 ? (i === 0 ? "훅" : "설정") : si === 1 ? "전개" : si === 2 ? (i >= n - 2 ? "클라이맥스" : "전환") : si < 5 ? "전개" : (i === n - 1 ? "엔드카드" : i === n - 2 ? "브랜드" : "해결");
let no = 0; const acts = D.conti.sections.map((s, si) => ({ name: s.name, cuts: s.cuts.map((c, i) => { const m = c.main || {}; no++;
  let rel = m.img || ""; if (rel && !fs.existsSync(path.join(SRC, rel))) rel = rel.replace(/_V010\./, "_V009.");           // V010 이 아직 없는 컷은 앞 판 그림
  const fr = (String(m.prompt || "").match(/FRAME: ([\s\S]*?)(?= Colour:| No panel|$)/) || [])[1] || "";
  return { nl: c.n, name: c.name, role: ROLE(si, i, s.cuts.length), dur: 1.5, scene: String(m.ko || "").split(" → 다음:")[0].trim(), copy: c.copy || "", snd: c.snd || "", draw: fr.trim(), img: rel ? jpg(rel, `c${String(no).padStart(2, "0")}.jpg`, 480, 4) : "" }; }) }));
/* 「쪽-칸」 번호는 화면에 보이는 순서 — 늘 왼쪽부터 1번. 큰 그림이 왼쪽이면 그것이 1번이고 오른쪽 작은 그림들이 위에서부터 2 · 3 · 4번,
   큰 그림이 오른쪽인 쪽(flip · 3~4장)은 왼쪽 작은 그림들이 위에서부터 1 · 2 · 3번이고 큰 그림이 마지막 번호다 (12/24 사용자 확인) */
const cell = (k) => { const [p, i] = k.split("-").map(Number), im = D.tone.strips[p - 3].flatMap((t) => t.imgs), M = (D.tone.pages || [])[p - 3] || {};
  const vis = M.flip && (im.length === 3 || im.length === 4) ? [...im.slice(1), im[0]] : im; if (!vis[i - 1]) throw new Error("없는 칸 " + k); return { imgs: [vis[i - 1]] }; };
/* 톤 쪽 — 예전 기획처럼 쪽마다 빈틈없는 모자이크(3 · 4 · 5장). 고른 것을 장면 흐름대로 네 쪽에 묶는다 */
const GROUP = [["A · 사무실 · 헤드셋", ["3-1", "4-1", "4-2"], false], ["B · 휘는 세계 · 기차", ["5-1", "5-5", "6-2", "6-4"], true], ["D · E · 빛의 섬 · 스케일 뒤집기", ["8-2", "8-4", "10-1", "10-3"], false], ["F · G · I · 격자 · 화면 앞의 사람들 · 불꽃", ["11-1", "11-2", "13-1", "14-4", "16-1"], false]];
if (GROUP.flatMap((g) => g[1]).join() !== PICK.join()) throw new Error("톤 묶음이 고른 목록과 다릅니다");
let tn = 0; const tone = GROUP.map(([sub, ks, flip]) => ({ sub, flip, imgs: ks.flatMap((k) => cell(k).imgs.map((m) => jpg(m.img, `t${String(++tn).padStart(2, "0")}.jpg`, 1280, 4))) }));
const kp = D.tone.strips[KEYPAGE - 3], key = { text: (kp.find((c) => c.over) || {}).over || "", cells: kp.map((c) => c.imgs.map((m) => jpg(m.img, `k${String(++tn).padStart(2, "0")}.jpg`, 960, 4))) };
/* 컷 위에 올라가는 REF — 그 광고 영상(작게 줄인 것)과 구조 분석을 같이 싣는다. 예시를 열 때 각자 작업실에 담긴다 */
/* ★ 분석은 정리본(00_REF 전체 INDEX.html) 안의 것을 쓴다 — 핵심 연출 · 카피 흐름 · 음량 · DI 까지 든 가장 자세한 판이다.
   「라이브러리 데이터.json」은 그보다 덜 자세해서, 그것으로 실었더니 예시의 분석 화면에 구조 줄만 나왔다 (12/24) */
const LIB = (() => { try { const t = fs.readFileSync(path.join(SRC, "..", "00_REF 전체 INDEX.html"), "utf8"), a = t.indexOf('id="refdata">'), b = t.indexOf("</script>", a); if (a < 0 || b < 0) throw 0; return JSON.parse(t.slice(a + 13, b)); }
  catch (e) { return JSON.parse(fs.readFileSync(path.join(SRC, "..", "00_REF 라이브러리 데이터.json"), "utf8")); } })(); let EXT = { ads: [] }; try { EXT = JSON.parse(fs.readFileSync(path.join(SRC, "..", "00_REF 광고 구조 추가.json"), "utf8")); } catch (e) {}
const ADS = [...EXT.ads, ...LIB.ad.ads], REFD = path.join(OUT, "ref"); if (process.env.REF_FORCE) fs.rmSync(REFD, { recursive: true, force: true }); fs.mkdirSync(REFD, { recursive: true });      // 영상은 오래 걸려서, 이미 만든 것은 다시 만들지 않는다 (REF_FORCE=1 이면 새로)
const refs = []; D.conti.sections.forEach((s, si) => s.cuts.forEach((c, i) => { if (!c.ref) return; const a = ADS.find((x) => x.k === c.ref.k); if (!a) throw new Error("REF 없음 " + c.ref.k);
  const b = a.beats.find((b) => c.ref.t >= b.s && c.ref.t < b.e) || a.beats[0]; acts[si].cuts[i].ref = { k: a.k, t: c.ref.t, label: c.ref.label || "", th: b.th || "" };
  if (refs.some((r) => r.k === a.k)) return; const src = [a.src, a.alt].filter(Boolean).map((p) => path.join(SRC, "..", decodeURIComponent(p))).find((p) => fs.existsSync(p)); if (!src) throw new Error("영상 없음 " + decodeURIComponent(a.src));      // 이름을 바꾸기 전 파일(alt)도 본다
  /* 눌러서 크게 봐도 깨끗하게 — 1080p 까지 (12/24 "화질이 안 좋네") */
  if (!fs.existsSync(path.join(REFD, a.k + ".mp4"))) execFileSync(ff, ["-v", "error", "-y", "-i", src, "-vf", "scale=-2:'min(1080,ih)'", "-c:v", "libx264", "-preset", "slow", "-crf", String(process.env.REF_CRF || 26), "-pix_fmt", "yuv420p", "-g", "48", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", path.join(REFD, a.k + ".mp4")]);
  const r = LIB.ref.find((r) => r.src === a.src) || {}, ad = Object.assign({}, a); delete ad.src; delete ad.alt; delete ad.file; delete ad.g;
  /* 구조 분석은 통째로(생각의 틀 f 포함), 영상 카드에 딸린 것(태그 · 장면 포인트 · 톤 · 그래픽 메모와 그 그림)도 같이 */
  const card = {}; for (const key of ["tags", "her", "pts", "sum", "kind", "tone", "light", "key", "pal", "tnote", "tt", "g", "tposter", "gposter"]) if (r[key] != null) card[key] = r[key];
  refs.push({ k: a.k, name: (a.brand ? a.brand + " — " : "") + String(a.title || "").replace(/^.*? - /, ""), card, ad }); }));
const FS = [...new Set(refs.flatMap((r) => (r.ad.f || []).map((x) => x[0])))].sort(), F = (LIB.ad.F || []).filter((f) => FS.includes(f.id));      // 이 광고들이 쓰는 「생각의 틀」 풀이
const K = D.k;
const out = { name: "예시 — becoming 클로징 필름 E안", proj: P.proj || "TOWNHALL CLOSING", title: D.title, tag: "예시 콘티 · 1분 · 16:9 · 타운홀 클로징 필름 E안", one: K.one || K.short || "",
  blocks: (K.blocks || []).map(([h, b]) => [h, plain(b)]), tone_lead: (D.tone.cover || {}).lead || "", acts, tone, key, refs, F };
const gone = require("./sample-scrub")(out, IMG); if (gone.length) console.log("회사 이름 · 로고 컷은 뺐습니다: " + gone.join(" · "));      // 12/27
fs.writeFileSync(path.join(OUT, "becoming.json"), JSON.stringify(out));
const sz = fs.readdirSync(IMG).reduce((n, f) => n + fs.statSync(path.join(IMG, f)).size, 0);
const vz = fs.readdirSync(REFD).reduce((n, f) => n + fs.statSync(path.join(REFD, f)).size, 0);
console.log(`컷 ${no}장(그림 ${acts.flatMap((a) => a.cuts).filter((c) => c.img).length} · REF ${acts.flatMap((a) => a.cuts).filter((c) => c.ref).length}) · 톤 ${tone.flatMap((t) => t.imgs).length}장 · 키 ${key.cells.flat().length}장 · 그림 ${(sz / 1048576).toFixed(2)}MB · REF 영상 ${refs.length}편 ${(vz / 1048576).toFixed(1)}MB · 글 ${(fs.statSync(path.join(OUT, "becoming.json")).size / 1024).toFixed(0)}KB`);
