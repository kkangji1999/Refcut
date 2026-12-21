/* 구조 분석에 쓰는 "잰 값" (메인 프로세스) — AI 를 부르지 않고 이 컴퓨터에서 바로 잰다
   =========================================================================
   · 소리: 음량 곡선(0.3초마다) · 소리가 끊긴 곳 · 박자 · 소리 악센트 · 컷이 악센트에 맞는 비율
   · 그림: 컷마다 밝기 · 블랙 · 하이라이트 · 대비 · 채도 · 색온도 · 대표 색 (DI)
   말소리 받아쓰기와 음악 장르는 재지 못한다 (들을 수 있는 모델이 필요하다).
   ========================================================================= */
const { spawn } = require("child_process");

const SR = 11025, HOP = 256, WIN = 512, STEP = 0.3;
const r1 = (v) => +v.toFixed(1), r2 = (v) => +v.toFixed(2);
const tcs = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/* 영상의 소리를 작은 모노 PCM 으로 읽는다. 소리가 없으면 null */
function readPcm(ffmpeg, p, job) {
  return new Promise((res) => {
    let ff; try { ff = spawn(ffmpeg, ["-hide_banner", "-v", "error", "-i", p, "-vn", "-ac", "1", "-ar", String(SR), "-f", "s16le", "-"], { windowsHide: true }); } catch (e) { return res(null); }
    if (job) job.kill = () => { try { ff.kill(); } catch (e) {} };
    const chunks = []; let n = 0;
    ff.stdout.on("data", (d) => { chunks.push(d); n += d.length; });
    ff.on("error", () => res(null));
    ff.on("close", () => { if (n < SR) return res(null); const b = Buffer.concat(chunks, n - (n % 2)); res(new Int16Array(b.buffer, b.byteOffset, b.length / 2)); });
  });
}

function sound(pcm, dur, cuts, beats) {
  if (!pcm) return null;
  const N = pcm.length, nf = Math.floor((N - WIN) / HOP);
  if (nf < 20) return null;
  const le = new Float32Array(nf); let peak = 0;
  for (let i = 0; i < nf; i++) { let s = 0; const o = i * HOP; for (let k = 0; k < WIN; k++) { const v = pcm[o + k] / 32768; s += v * v; } le[i] = 10 * Math.log10(s / WIN + 1e-10); if (le[i] > peak || i === 0) peak = le[i]; }
  if (peak < -60) return null;                     // 사실상 무음
  /* 음량 곡선 — 가장 큰 편(위에서 5%)을 0 으로 놓은 상대값 */
  const per = Math.round(STEP * SR / HOP), raw = [];
  for (let i = 0; i < nf; i += per) { let s = 0, c = 0; for (let k = i; k < Math.min(nf, i + per); k++) { s += Math.pow(10, le[k] / 10); c++; } raw.push(10 * Math.log10(s / c + 1e-10)); }
  const sorted = [...raw].sort((a, b) => a - b), ref = sorted[Math.floor(sorted.length * 0.95)];
  const curve = raw.map((d) => r1(Math.max(-60, Math.min(3, d - ref))));
  /* 소리가 갑자기 커지는 순간(악센트) */
  const fl = new Float32Array(nf); for (let i = 1; i < nf; i++) fl[i] = Math.max(0, le[i] - le[i - 1]) * (le[i] - ref > -35 ? 1 : 0);
  const W = Math.round(0.25 * SR / HOP), on = new Float32Array(nf);
  let run = 0; for (let i = 0; i < nf; i++) { run += fl[i]; if (i >= 2 * W) run -= fl[i - 2 * W]; const c = i - W; if (c >= 0) on[c] = Math.max(0, fl[c] - run / (2 * W)); }
  let m = 0, sd = 0; for (let i = 0; i < nf; i++) m += on[i]; m /= nf; for (let i = 0; i < nf; i++) sd += (on[i] - m) ** 2; sd = Math.sqrt(sd / nf);
  const thr = m + 1.5 * sd, gap = Math.round(0.12 * SR / HOP), pk = [];
  for (let i = 2; i < nf - 2; i++) if (on[i] > thr && on[i] >= on[i - 1] && on[i] >= on[i + 1]) { const last = pk[pk.length - 1]; if (last && i - last[0] < gap) { if (on[i] > last[1]) pk[pk.length - 1] = [i, on[i]]; } else pk.push([i, on[i]]); }
  const T = (i) => i * HOP / SR;
  const onsets = pk.map(([i]) => r2(T(i)));
  const hits = [...pk].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([i]) => r2(T(i)));
  /* 박자 — 악센트 간격이 가장 자주 되풀이되는 빠르기 (60~180) */
  let tempo = 0, best = 0, tot = 0;
  for (let bpm = 60; bpm <= 180; bpm++) { const lag = Math.round(60 / bpm * SR / HOP); let s = 0; for (let i = lag; i < nf; i++) s += on[i] * on[i - lag]; s *= 1 - Math.abs(bpm - 120) / 400; tot += s; if (s > best) { best = s; tempo = bpm; } }
  const tconf = tot ? best / (tot / 121) : 0;      // 평균보다 얼마나 두드러지나
  /* 컷이 악센트 위에 놓인 비율 */
  let hit = 0; for (const c of cuts) if (onsets.some((t) => Math.abs(t - c) <= 0.09)) hit++;
  const acc = cuts.length ? r2(hit / cuts.length) : 0;
  /* 소리가 끊긴 곳 (맨 처음 · 맨 끝의 조용한 구간은 뺀다) */
  const drops = []; let st = -1;
  for (let i = 0; i <= curve.length; i++) { const q = i < curve.length && curve[i] < -32;
    if (q && st < 0) st = i; if (!q && st >= 0) { const a = st * STEP, len = (i - st) * STEP; if (len >= 0.45 && a > 0.5 && a + len < dur - 0.5) drops.push([r1(a), r1(len)]); st = -1; } }
  const at = (t) => curve[Math.max(0, Math.min(curve.length - 1, Math.round(t / STEP)))];
  const mean = (a, b) => { let s = 0, c = 0; for (let i = Math.floor(a / STEP); i < Math.min(curve.length, Math.ceil(b / STEP)); i++) { s += Math.max(-40, curve[i]); c++; } return c ? s / c : -40; };
  const all = mean(0, dur), third = dur / 3, build = mean(2 * third, dur) - mean(0, third);
  const sec = beats.map((b) => ({ e: r2(Math.max(-1, Math.min(1, (mean(b.s, b.e) - all) / 8))), db: r1(mean(b.s, b.e)) }));
  const pkI = curve.indexOf(Math.max(...curve)), tags = [];
  if (acc >= 0.5) tags.push("컷=악센트"); if (build >= 4) tags.push("빌드업"); if (drops.length) tags.push("정적 활용");
  const lead = `잰 소리 — ${tconf >= 1.35 ? `박자 약 ${tempo} BPM` : "박자가 뚜렷하지 않음"}, 컷의 ${Math.round(acc * 100)}%가 소리 악센트 위`;
  const facts = [lead,
    tconf >= 1.35 ? `박자 약 ${tempo} BPM (자동 측정이라 절반·두 배로 잡혔을 수 있어요)` : "박자가 뚜렷하게 잡히지 않아요 — 말이나 효과음 위주이거나 박자가 느슨한 음악일 수 있어요",
    acc >= 0.5 ? `컷의 ${Math.round(acc * 100)}%가 소리 악센트 위 — 음악·효과음에 맞춰 자른 편집이에요` : acc >= 0.25 ? `컷의 ${Math.round(acc * 100)}%가 소리 악센트 위 — 일부 구간만 소리에 맞춰 잘랐어요` : `컷의 ${Math.round(acc * 100)}%만 소리 악센트 위 — 컷과 소리가 따로 흘러요`,
    `가장 큰 순간은 ${tcs(pkI * STEP)} 무렵`,
    drops.length ? `소리가 뚝 끊기는 곳 ${drops.length}군데 — ${drops.slice(0, 4).map((d) => `${tcs(d[0])}(${d[1]}초)`).join(", ")}` : "소리가 완전히 끊기는 곳은 없어요",
    build >= 4 ? `뒤로 갈수록 커져요 — 마지막 3분의 1이 처음보다 ${r1(build)}dB 큼` : build <= -4 ? `뒤로 갈수록 작아져요 — 마지막 3분의 1이 처음보다 ${r1(-build)}dB 작음` : "처음부터 끝까지 음량이 비슷하게 유지돼요"];
  return { lead, facts, tags, tempo: tconf >= 1.35 ? tempo : 0, acc, measured: true,
    chart: { curve, step: STEP, speech: [], cuts: cuts.map(r2), drops, hits, beats: onsets.slice(0, 900), len: r2(dur) }, sec,
    all, mean };
}
/* AI 에게 건네는 소리 메모 (들을 수 없으니 잰 값만) */
function soundNote(g, dur) {
  if (!g) return "이 영상에는 소리가 없거나 재지 못했습니다.";
  const per = dur > 150 ? 3 : dur > 60 ? 2 : 1, rows = [];
  for (let t = 0; t < dur; t += per) rows.push(`${Math.round(t)}초 ${Math.round(g.mean(t, Math.min(dur, t + per)))}`);
  return `잰 소리 (음량은 가장 큰 편을 0 으로 놓은 dB, 숫자가 작을수록 조용함):\n${rows.join(" · ")}\n` +
    g.facts.slice(1).join("\n") + `\n악센트가 가장 센 순간: ${g.chart.hits.slice().sort((a, b) => a - b).map((t) => t.toFixed(1) + "초").join(", ")}`;
}

/* ---------- 그림의 톤 (DI) ---------- */
function toLab(r, g, b) {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const R = f(r), G = f(g), B = f(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, fx = h(x), fy = h(y), fz = h(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
function hueName(a, b) {
  const c = Math.hypot(a, b); if (c < 4) return ["중립", "neutral"];
  const h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  return h < 25 ? ["레드", "red"] : h < 60 ? ["오렌지", "orange"] : h < 100 ? ["앰버", "amber"] : h < 160 ? ["그린", "green"] : h < 215 ? ["틸", "teal"] : h < 290 ? ["블루", "blue"] : h < 335 ? ["마젠타", "magenta"] : ["레드", "red"];
}
/* 그림 한 장(BGRA) → 화소 목록 [r,g,b,L,a,b]. 위아래 · 좌우의 검은 띠는 뺀다 */
function pixels(bmp, w, h) {
  const lum = (x, y) => { const i = (y * w + x) * 4; return 0.114 * bmp[i] + 0.587 * bmp[i + 1] + 0.299 * bmp[i + 2]; };
  const rowDark = (y) => { for (let x = 0; x < w; x += 2) if (lum(x, y) > 14) return false; return true; };
  const colDark = (x) => { for (let y = 0; y < h; y += 2) if (lum(x, y) > 14) return false; return true; };
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < h * 0.3 && rowDark(y0)) y0++; while (y1 > h * 0.7 && rowDark(y1)) y1--;
  while (x0 < w * 0.3 && colDark(x0)) x0++; while (x1 > w * 0.7 && colDark(x1)) x1--;
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * w + x) * 4, r = bmp[i + 2], g = bmp[i + 1], b = bmp[i]; const L = toLab(r, g, b); out.push([r, g, b, L[0], L[1], L[2]]); }
  return { px: out, ar: (x1 - x0 + 1) / Math.max(1, y1 - y0 + 1) };
}
function palette(px, k = 5) {
  if (!px.length) return [];
  const step = Math.max(1, Math.floor(px.length / 1500)), S = []; for (let i = 0; i < px.length; i += step) S.push(px[i]);
  const byL = [...S].sort((a, b) => a[3] - b[3]); let C = []; for (let i = 0; i < k; i++) { const p = byL[Math.floor((i + 0.5) * byL.length / k)]; C.push([p[3], p[4], p[5]]); }
  let asg = new Array(S.length).fill(0);
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < S.length; i++) { let bd = 1e9, bi = 0; for (let c = 0; c < k; c++) { const d = (S[i][3] - C[c][0]) ** 2 + (S[i][4] - C[c][1]) ** 2 + (S[i][5] - C[c][2]) ** 2; if (d < bd) { bd = d; bi = c; } } asg[i] = bi; }
    const sum = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < S.length; i++) { const q = sum[asg[i]]; q[0] += S[i][3]; q[1] += S[i][4]; q[2] += S[i][5]; q[3]++; }
    C = C.map((c, i) => sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c);
  }
  const acc = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < S.length; i++) { const q = acc[asg[i]]; q[0] += S[i][0]; q[1] += S[i][1]; q[2] += S[i][2]; q[3]++; }
  return acc.filter((q) => q[3]).map((q) => [hex(q[0] / q[3], q[1] / q[3], q[2] / q[3]), +(q[3] / S.length).toFixed(3)]).sort((a, b) => b[1] - a[1]);
}
function stats(px) {
  const Ls = px.map((p) => p[3]).sort((a, b) => a - b), q = (f) => Ls[Math.min(Ls.length - 1, Math.floor(f * Ls.length))] || 0;
  let C = 0, a = 0, b = 0, n = 0, sa = 0, sb = 0, sn = 0, ha = 0, hb = 0, hn = 0, ma = 0, mb = 0, mn = 0, crush = 0, clip = 0;
  for (const p of px) { C += Math.hypot(p[4], p[5]); if (p[3] < 3) crush++; if (p[3] > 97) clip++;
    if (p[3] > 12 && p[3] < 92) { a += p[4]; b += p[5]; n++; }
    if (p[3] < 25) { sa += p[4]; sb += p[5]; sn++; } else if (p[3] > 70) { ha += p[4]; hb += p[5]; hn++; } else { ma += p[4]; mb += p[5]; mn++; } }
  const N = Math.max(1, px.length), d = (x, c) => c ? x / c : 0;
  return { med: q(0.5), p1: q(0.01), p99: q(0.99), con: q(0.95) - q(0.05), C: C / N, a: d(a, n), b: d(b, n), crush: crush / N * 100, clip: clip / N * 100,
    sh: [d(sa, sn), d(sb, sn)], hi: [d(ha, hn), d(hb, hn)], mid: [d(ma, mn), d(mb, mn)] };
}
function grade(m) {
  const key = m.med < 25 ? ["로우키", "low", "low-key exposure"] : m.med < 55 ? ["미드키", "mid", "mid-key exposure"] : ["하이키", "high", "high-key bright exposure"];
  const blk = m.p1 < 2 ? ["깊게 눌림", "crushed", "deep crushed blacks"] : m.p1 < 8 ? ["눌림", "deep", "deep blacks"] : ["띄움", "lifted", "lifted matte blacks"];
  const hil = m.p99 > 97 ? ["끝까지 밝음", "clipped", "bright clipped highlights"] : m.p99 > 88 ? ["밝게 열림", "open", "open bright highlights"] : ["부드럽게 굴림", "soft roll-off", "soft rolled-off highlights"];
  const con = m.con < 35 ? ["낮음", "low", "low contrast"] : m.con < 65 ? ["중간", "medium", "medium contrast"] : ["높음", "high", "high contrast"];
  const sat = m.C < 5 ? ["거의 흑백", "monochrome", "near-monochrome palette"] : m.C < 14 ? ["낮음", "muted", "muted desaturated colors"] : m.C < 30 ? ["자연", "natural", "natural saturation"] : ["높음", "vivid", "rich vivid colors"];
  const w = m.b * 0.8 + m.a * 0.3, wb = w > 6 ? ["웜", "warm", "warm white balance"] : w < -5 ? ["쿨", "cool", "cool white balance"] : ["중립", "neutral", ""];
  const tint = m.a > 6 ? ["마젠타", "magenta"] : m.a < -6 ? ["그린", "green"] : ["중립", "neutral"];
  const sh = hueName(...m.sh), mid = hueName(...m.mid), hi = hueName(...m.hi);
  return { key, blk, hil, con, sat, wb, tint, sh, mid, hi };
}
/* 그림 한 장의 DI */
function look(bmp, w, h, t) {
  const { px, ar } = pixels(bmp, w, h); if (px.length < 50) return null;
  const m = stats(px), g = grade(m), arN = ar > 2.2 ? "2.39:1" : ar > 1.9 ? "2:1" : ar > 1.6 ? "16:9" : ar > 1.2 ? "4:3" : ar > 0.9 ? "1:1" : ar > 0.7 ? "4:5" : "9:16";
  const rows = [["키", g.key[0], `중간 밝기 ${r1(m.med)}`], ["블랙", g.blk[0], `어두운 끝 ${r1(m.p1)}`], ["하이라이트", g.hil[0], `밝은 끝 ${r1(m.p99)}`], ["대비", g.con[0], `밝은 곳과 어두운 곳 차이 ${r1(m.con)}`],
    ["채도", g.sat[0], `평균 채도 ${r1(m.C)}`], ["색온도", g.wb[0], `노랑-파랑 축 ${r1(m.b)}`], ["틴트", g.tint[0], `빨강-초록 축 ${r1(m.a)}`],
    ["섀도 색", g.sh[0], ""], ["미드 색", g.mid[0], ""], ["하이라이트 색", g.hi[0], ""], ["완전한 검정", `${r1(m.crush)}%`, ""], ["화면비", arN, `가로÷세로 ${r2(ar)}`]];
  const prompt = [g.key[2], g.blk[2], g.hil[2], g.con[2], g.sat[2], g.wb[2], g.sh[1] !== "neutral" ? `${g.sh[1]}-tinted shadows` : "", g.hi[1] !== "neutral" ? `${g.hi[1]}-tinted highlights` : ""].filter(Boolean).join(", ");
  const agent = `key:${g.key[1]} | black:${g.blk[1]} | highlights:${g.hil[1]} | contrast:${g.con[1]} | saturation:${g.sat[1]} | wb:${g.wb[1]} | tint:${g.tint[1]} | shadow-hue:${g.sh[1]} | mid-hue:${g.mid[1]} | highlight-hue:${g.hi[1]} | aspect:${arN}`;
  return { t: r2(t), pal: palette(px), rows, agent, prompt, sig: `${g.key[1]}/${g.wb[1]}/${g.sat[1]}`, look: `${g.key[0]} · ${g.wb[0]} · 채도 ${g.sat[0]}`, _m: m, _px: px, _ar: ar };
}
/* 영상 전체의 톤과, 컷마다 룩이 어떻게 바뀌는지 */
function whole(all, kc, beats) {
  const px = []; for (const k of all) if (k) { const s = Math.max(1, Math.floor(k._px.length / 400)); for (let i = 0; i < k._px.length; i += s) px.push(k._px[i]); }
  if (!px.length) return { tone: null, diflow: null };
  const m = stats(px), g = grade(m);
  const parts = [g.key[0], `${g.con[0] === "중간" ? "중간" : g.con[0] === "높음" ? "강한" : "낮은"} 대비`, m.C < 14 ? "저채도" : m.C >= 30 ? "고채도" : "", g.wb[0] === "웜" ? "따뜻한 색" : g.wb[0] === "쿨" ? "차가운 색" : "", m.crush > 15 ? "매트 블랙" : "", m.p99 < 88 ? "하이라이트 롤오프" : ""].filter(Boolean);
  const sigs = new Set(kc.filter(Boolean).map((k) => k.sig)); if (sigs.size >= 3) parts.push("장면별 톤 전환");
  const tone = { look: parts.join(" · "),
    facts: [`${g.key[0]} (중간 밝기 ${r1(m.med)}/100) · ${g.con[0]} 대비 (밝은 곳과 어두운 곳 차이 ${r1(m.con)}) · 채도 ${g.sat[0]} (${r1(m.C)})`,
      m.crush > 15 ? `화면의 ${Math.round(m.crush)}%가 완전한 검정 — 블랙을 깊게 눌러 어둠을 크게 쓴 화면` : `완전한 검정은 화면의 ${r1(m.crush)}% — 어두운 곳에도 디테일이 남아 있어요`,
      m.p99 < 88 ? `가장 밝은 곳이 ${r1(m.p99)}에서 멈춰요 — 하이라이트를 눌러 부드럽게 굴렸어요` : `가장 밝은 곳이 ${r1(m.p99)}까지 올라가요`,
      `색온도 ${g.wb[0]} · 섀도 ${g.sh[0]} · 하이라이트 ${g.hi[0]}`],
    prompt: [g.key[2].replace(" exposure", ""), g.sat[2], g.blk[2], g.hil[2], g.wb[2]].filter(Boolean).join(", "),
    pal: palette(px, 6), ar: r2(all.find(Boolean)._ar),
    beats: kc.map((k) => { if (!k) return null; const p = k.pal[0] || ["#000000"]; return { L: r1(k._m.med), C: r1(k._m.C), a: r1(k._m.a), b: r1(k._m.b), hex: p[0] }; }),
    m: { key: g.key[0], med: r1(m.med), con: r1(m.con), C: r1(m.C), temp: g.wb[0], p1: r1(m.p1), p99: r1(m.p99), clip: r2(m.clip), crush: r2(m.crush) } };
  const L = []; kc.forEach((k, i) => { if (!k) return; let o = L.find((x) => x.look === k.look); if (!o) { o = { look: k.look, roles: [], n: 0, hex: (k.pal[0] || ["#333"])[0] }; L.push(o); } o.n++; const r = beats[i] && beats[i].r; if (r && !o.roles.includes(r)) o.roles.push(r); });
  const diflow = { text: L.length > 1 ? `${L.length}가지 룩을 오가요 — ` + L.map((o) => `${o.look} (${o.roles.join(", ")})`).join(" / ") : `처음부터 끝까지 한 가지 룩이에요 — ${L[0] ? L[0].look : ""}`, looks: L };
  return { tone, diflow };
}
const clean = (k) => { if (!k) return null; const { _m, _px, _ar, ...o } = k; return o; };

module.exports = { readPcm, sound, soundNote, look, whole, clean };
