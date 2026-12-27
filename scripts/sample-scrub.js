/* 예시 트리트에서 회사 이름 · 로고가 나오는 것을 걷어 낸다 (12/27 "스튜디오프리윌루전 로고컷 그런 것들은 없애줘").
   예시는 누구에게나 나가는 견본이라, 회사 로고 컷과 회사 이름이 박힌 컷은 싣지 않는다.
     · 회사 이름이 그림에 들어가는 컷(드론쇼 글자 · 엔드 로고)은 컷째로 빼고 그 그림도 지운다
     · 글 속의 회사 이름 · 사내 제품 이름은 일반적인 말로 바꾼다
   make-sample.js 가 만든 뒤에 부르고, 이미 만들어 둔 것만 고칠 때는 따로 돌린다:  node scripts/sample-scrub.js */
const fs = require("fs"), path = require("path");
const BRAND = /프리윌루전|프리윌|free\s*w.llusion|AI-?Kive/i, LOGO = /로고/;
const WORDS = [
  [/「일루전 \/ 망상 :/g, "「망상 :"],                       // 12/28 회사 이름의 반쪽인 낱말도 뺀다
  [/드론쇼 「프리윌루전」으로 끝난다/g, "한강 위에 모여드는 수백 개의 빛으로 끝난다"],
  [/드론쇼 「프리윌루전」/g, "한강 위에 모여드는 빛"],
  [/검색창에 「스튜디오\s*프리윌루전」을 치는 손/g, "검색창에 글자를 치는 손"],
  [/ · 검색창: 스튜디오\s*프리윌루전/g, ""],
  [/AI-?Kive 작품이 들어갈 자리/g, "작품이 들어갈 자리"],
  [/ · 화면: AI-?Kive AI 시네마 포스터 합성/g, " · 화면: 포스터 합성"],
];
const fix = (v) => (typeof v === "string" ? WORDS.reduce((t, [a, b]) => t.replace(a, b), v) : v);
function scrub(out, imgDir) {
  const gone = [];
  for (const a of out.acts) a.cuts = a.cuts.filter((c) => { const bad = BRAND.test(c.name + " " + c.scene) && /드론쇼|로고/.test(c.name) || LOGO.test(c.name); if (bad) gone.push(c); return !bad; });
  out.acts = out.acts.filter((a) => a.cuts.length);
  for (const c of gone) if (c.img && imgDir) fs.rmSync(path.join(imgDir, c.img), { force: true });
  out.one = fix(out.one); out.blocks = (out.blocks || []).map(([h, b]) => [fix(h), fix(b)]);
  for (const a of out.acts) { a.name = fix(a.name); for (const c of a.cuts) for (const k of ["name", "scene", "copy", "snd", "draw"]) c[k] = fix(c[k]); }
  const last = out.acts[out.acts.length - 1].cuts; if (last.length && /브랜드|엔드카드/.test(last[last.length - 1].role)) last[last.length - 1].role = "해결";
  const left = JSON.stringify([out.name, out.title, out.tag, out.one, out.blocks, out.tone_lead, out.acts.map((a) => [a.name, a.cuts.map((c) => [c.name, c.scene, c.copy, c.snd, c.draw])])]);
  if (BRAND.test(left)) throw new Error("예시에 회사 이름이 남아 있습니다: " + left.slice(Math.max(0, left.search(BRAND) - 40), left.search(BRAND) + 60));
  return gone.map((c) => c.nl + " " + c.name);
}
module.exports = scrub;
if (require.main === module) {
  const OUT = path.join(__dirname, "..", "app", "sample"), f = path.join(OUT, "becoming.json"), j = JSON.parse(fs.readFileSync(f, "utf8"));
  const gone = scrub(j, path.join(OUT, "becoming")); fs.writeFileSync(f, JSON.stringify(j));
  const cuts = j.acts.flatMap((a) => a.cuts);
  console.log(`뺀 컷 ${gone.length}개 [${gone.join(" · ")}] → 컷 ${cuts.length}장 (그림 ${cuts.filter((c) => c.img).length})`);
}
