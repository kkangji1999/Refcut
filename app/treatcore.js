/* 트리트의 짜임 — 앱(planboard.js)과 MCP 서버(mcp/lib/treat.js)가 같이 쓴다.
   화면 없이 JSON 만 다룬다: 쪽 · 막 · 컷을 놓는 법(build), 보드를 글로 보는 꼴(model), 고칠 것(ops)을 보드에 반영(applyOps).
   브라우저에서는 window.TREATCORE, Node 에서는 module.exports. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.TREATCORE = make(); })(typeof self !== "undefined" ? self : this, function () {
  const ROLES = ["훅", "설정", "전개", "전환", "클라이맥스", "해결", "브랜드", "엔드카드"];
  const PW = 1600, PH = 900, PG = 70, U = 264, CG = 5, TOP = 83, ROW = 1408;
  const uid = () => "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const no2 = (n) => String(n).padStart(2, "0");
  const cut = (o) => ({ id: uid(), t: "cut", x: 0, y: 0, w: U, no: 1, name: "", role: "전개", dur: 3, scene: "", copy: "", snd: "", draw: "", img: "", ...o });
  const T = (o) => ({ id: uid(), t: "text", x: 0, y: 0, w: 400, fs: 16, wt: 800, text: "", ...o });
  const lines = (t, fs, w) => String(t || "").split("\n").reduce((n, l) => n + Math.max(1, Math.ceil([...l].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.58), 0) * fs / w)), 0);
  const projOf = (n) => String(n || "").split(/\s[—–-]\s/)[0].trim().toUpperCase().slice(0, 20);
  const secH = (u) => TOP + Math.round(u * 9 / 16) + 76;

  /* 흰 16:9 쪽: CONCEPT · TONE(늘 비워 둔다) · TREATMENT(막 두 줄씩). 막 = # 이름 ──▶ 줄, 그 안에 컷이 나란히 */
  function build(S) {
    const items = [], secs = [];
    for (const g of S.secs || []) for (let i = 0; i < g.cuts.length; i += 7) secs.push({ name: g.name + (i ? " (이어서)" : ""), cuts: g.cuts.slice(i, i + 7) });
    const all = secs.flatMap((g) => g.cuts); all.forEach((c, i) => c.no = i + 1);
    const proj = S.proj || projOf(S.name), page = (y, text, sub) => ({ id: uid(), t: "page", x: 0, y, w: PW, h: PH, head: proj, text, sub: sub || "" });
    items.push(page(0, "CONCEPT"), page(PH + PG, "TONE", "톤앤무드"));
    let y = 164; const title = S.title || S.name;
    if (S.tag) { items.push(T({ key: "tag", x: 280, y, w: 464, fs: 13, wt: 600, ls: 1, mut: 1, text: S.tag })); y += lines(S.tag, 15, 464) * 17 + 12; }
    items.push(T({ key: "title", x: 280, y, w: 470, fs: 50, lh: 1.12, text: title })); y += lines(title, 50, 462) * 56 + 22;
    items.push(T({ key: "one", x: 280, y, w: 464, fs: 16, wt: 500, lh: 1.65, text: S.one || "" }));
    items.push({ id: uid(), t: "nar", x: 795, y: 164, w: 400 });
    let by = 164; for (const [h, b] of S.blocks || []) { if (!b) continue; items.push(T({ x: 1246, y: by, w: 250, fs: 10, wt: 700, ls: 1, mut: 1, text: h })); by += 22;
      items.push(T({ x: 1246, y: by, w: 250, fs: 12, wt: 400, lh: 1.7, text: b })); by += lines(b, 12, 244) * 20.4 + 22; }
    const fw = Math.min(PW, Math.max(1, all.length) * 300); items.push({ id: uid(), t: "film", x: Math.round((PW - fw) / 2), y: PH - 51 - Math.round(fw / Math.max(1, all.length) * 9 / 16), w: fw });
    for (let p = 0; p < Math.max(1, secs.length); p += 2) {
      const py = (PH + PG) * (2 + p / 2); items.push(page(py, "TREATMENT", secs.length > 2 ? "MAIN " + (p / 2 + 1) : "MAIN"));
      let ry = py + 176;
      secs.slice(p, p + 2).forEach((g, ri) => { const n = g.cuts.length, u = Math.min(U, Math.floor((ROW - CG * (n - 1)) / n)), W = n * u + CG * (n - 1), left = Math.round((PW - W) / 2 + (((p / 2 + ri) % 2) ? 35 : -35));
        /* 컷 아래 글(카피 · 소리)이 길면 그만큼 막을 키워 다음 막 줄과 겹치지 않게 (12/24) — 쪽을 넘지 않는 만큼만 */
        const need = Math.max(...g.cuts.map((c) => 10 + (c.copy ? lines(c.copy, 17, u - 12) * 24 : 22) + 2 + (c.snd ? lines(c.snd, 13, u - 12) * 18.2 : 16))), ex = ri ? 0 : Math.min(62, Math.max(0, Math.ceil(need - 76)));
        items.push({ id: uid(), t: "sec", x: left, y: ry, w: W, h: secH(u) + ex, text: g.name });
        g.cuts.forEach((c, i) => { c.w = u; c.x = left + i * (u + CG); c.y = ry + TOP; items.push(c); }); ry += secH(u) + ex + 22; });
    }
    let sy = 0; for (const n of S.side || []) { if (!n || !n.text) continue; const h = n.h || 200; items.push({ id: uid(), t: "note", x: PW + 60, y: sy, w: 300, h, c: n.c || 0, text: n.text }); sy += h + 16; }
    return { name: S.name, one: S.one || "", board: { view: null, items } };
  }

  /* 컷을 막으로 묶는다 — AI 가 준 막 이름 → 분석의 카피 막 → 역할(기 · 승 · 전 · 결) → 다섯 장씩 */
  function groups(a, src, draft) {
    const run = (key) => { const g = []; for (const c of src) { const k = key(c); if (!g.length || g[g.length - 1].name !== k) g.push({ name: k, cuts: [] }); g[g.length - 1].cuts.push(c); } return g; };
    if (draft && src.some((c) => c.act)) { let last = "1막"; const g = run((c) => (last = c.act || last)); if (g.length <= 6) return g; }
    const acts = (((a.copyd || {}).acts) || []).filter((x) => x && x.name);
    if (!draft && acts.length > 1) { const g = acts.map((x) => ({ name: x.name, s: x.s, e: x.e, cuts: [] }));
      for (const c of src) { const b = a.beats[c.from], m = (b.s + b.e) / 2; (g.find((x) => m >= x.s && m < x.e) || g[g.length - 1]).cuts.push(c); }
      const r = g.filter((x) => x.cuts.length); if (r.length > 1) return r; }
    const G = { 훅: "기 · 도입", 설정: "기 · 도입", 전개: "승 · 전개", 전환: "승 · 전개", 클라이맥스: "전 · 절정", 해결: "결 · 마무리", 브랜드: "결 · 마무리", 엔드카드: "결 · 마무리" };
    const g = run((c) => G[c.role] || "승 · 전개"); if (g.length <= 4) return g;
    const n = Math.ceil(src.length / Math.ceil(src.length / 5)), r = []; for (let i = 0; i < src.length; i += n) r.push({ name: `${i + 1} – ${Math.min(src.length, i + n)}`, cuts: src.slice(i, i + n) }); return r;
  }
  /* 분석한 광고의 구조를 그대로 옮겨 온다 — 장면 단계마다 컷 하나, 그 장면을 REF 로 붙인다 */
  function fromAd(a) {
    const name = a.brand || a.title || "REF";
    const src = a.beats.map((b, i) => ({ role: b.r, dur: +(b.e - b.s).toFixed(1), from: i }));
    const mk = (c) => { const b = a.beats[c.from] || null;
      return cut({ name: b ? b.r : "", role: ROLES.includes(c.role) ? c.role : "전개", dur: +(+c.dur || 3).toFixed(1),
        ref: b ? { k: a.k, t: +((b.s + b.e) / 2).toFixed(1), s: b.s, e: b.e, th: b.th || "", name, w: b.w, r: b.r } : null }); };
    const secs = groups(a, src, null).map((g) => ({ name: g.name, cuts: g.cuts.map(mk) })), core = (a.core || []).slice(0, 3), flow = a.og || a.fl || "";
    const total = Math.round(src.reduce((n, c) => n + (+c.dur || 0), 0));
    return build({ name: `${name} 구조로 — 새 트리트`, proj: projOf(name), title: `${name}의 구조로 짜는 콘티`, tag: `${name} · ${total}초 · 구조 옮겨 오기`, one: flow, secs,
      blocks: [["빌려 온 구조", [a.st, a.st2].filter(Boolean).join(" + ") + "\n" + flow]],
      side: [{ c: 4, h: 230, text: `${name}의 장면 단계를 그대로 깔았어요\n· 컷 오른쪽 위의 작은 그림이 원본 장면(REF)입니다 — 누르면 그 구간만 재생돼요\n· 빈 칸을 두 번 눌러 내 광고의 장면을 적고, 카피 · 소리를 채워 보세요\n· 콘티 그림은 컷을 고르고 Ctrl+V` },
        { c: 1, h: 230, text: `왜 먹히나 — ${name}\n${a.why || ""}` },
        ...core.map((c, i) => ({ c: 2, h: 180, text: `핵심 연출 ${i + 1} — ${c.name}\n${c.learn || c.why || ""}` }))] });
  }
  const blank = () => build({ name: "새 트리트", proj: "NEW PROJECT", title: "새 트리트", tag: "길이 · 비율 · 매체", one: "이 광고를 한 문장으로 적어 보세요.",
    secs: [{ name: "기 · 도입", cuts: [cut({ role: "훅" }), cut(), cut()] }, { name: "결 · 마무리", cuts: [cut({ role: "해결" }), cut({ role: "엔드카드" })] }],
    blocks: [["브리프", "제품:\n말하고 싶은 것:\n보는 사람:"]] });

  /* ---------- 자리 ---------- */
  const mid = (c) => ({ x: c.x + c.w / 2, y: c.y + 16 + c.w * 9 / 32 });
  const within = (c, s) => { const m = mid(c); return m.x > s.x && m.x < s.x + s.w && m.y > s.y && m.y < s.y + s.h; };
  const pages = (items) => items.filter((x) => x.t === "page").sort((a, b) => a.y - b.y || a.x - b.x);
  const pageOf = (items, o) => pages(items).find((p) => o.x + 5 > p.x && o.x < p.x + p.w && o.y > p.y && o.y < p.y + p.h);
  const secsSorted = (items) => items.filter((x) => x.t === "sec").sort((a, b) => a.y - b.y || a.x - b.x);
  const cutsIn = (items, s) => items.filter((c) => c.t === "cut" && within(c, s)).sort((a, b) => a.x - b.x);
  function renumber(items) {                       // 놓인 자리(위 → 아래, 왼쪽 → 오른쪽) 순서로. 같은 막 안의 컷은 같은 줄로 본다
    const cuts = items.filter((x) => x.t === "cut"), secs = items.filter((x) => x.t === "sec");
    const row = new Map(cuts.map((c) => { const s = secs.find((s) => within(c, s)); return [c.id, s ? s.y + TOP : c.y]; }));
    cuts.sort((a, b) => (Math.abs(row.get(a.id) - row.get(b.id)) > 60 ? row.get(a.id) - row.get(b.id) : a.x - b.x)).forEach((c, i) => c.no = i + 1);
  }
  function fitSec(items, s) {                      // 막 안의 컷을 붙여 세우고, 한 줄에 안 들어가면 컷을 줄인다
    const cs = cutsIn(items, s); if (!cs.length) return; const pg = pageOf(items, s);
    let sum = cs.reduce((n, c) => n + c.w, 0); const room = ROW - CG * (cs.length - 1); if (sum > room) { cs.forEach((c) => c.w = Math.floor(c.w * room / sum)); sum = cs.reduce((n, c) => n + c.w, 0); }
    const W = sum + CG * (cs.length - 1); if (pg && s.x + W > pg.x + pg.w - 60) s.x = Math.max(pg.x + 60, pg.x + pg.w - 60 - W);
    let x = s.x; for (const c of cs) { c.x = x; c.y = s.y + TOP; x += c.w + CG; } s.w = W; s.h = Math.max(...cs.map((c) => secH(c.w)));
  }
  function newAct(items, name, after) {            // 새 막 — 앞 막 바로 아래에. 쪽이 넘치면 TREATMENT 쪽을 하나 더
    const ss = secsSorted(items), a = (after && ss.find((s) => s.text === after)) || ss[ss.length - 1], h = secH(U);
    let x = 155, y;
    if (a) { const pg = pageOf(items, a); x = a.x; y = a.y + a.h + 22;
      const below = ss.filter((s) => s.y > a.y && pg && s.y < pg.y + pg.h);
      for (const s of below) [s, ...cutsIn(items, s)].forEach((i) => i.y += h + 22);
      if (pg && !below.length && y + h > pg.y + pg.h - 30) { const P = pages(items), np = { id: uid(), t: "page", x: pg.x, y: Math.max(...P.map((p) => p.y + p.h)) + PG, w: PW, h: PH, head: pg.head, text: "TREATMENT", sub: "" };
        items.push(np); x = np.x + 155; y = np.y + 176; } }
    else { const P = pages(items), tp = P.find((p) => p.text === "TREATMENT") || P[P.length - 1]; if (tp) { x = tp.x + 155; y = tp.y + 176; } else y = 0; }
    const s = { id: uid(), t: "sec", x, y, w: U, h, text: name }; items.push(s); return s;
  }
  /* 쪽 위 빈자리에 그림 — 톤 쪽은 네 장씩 줄을 지어 */
  function placeOnPage(items, pg, w) {
    const ims = items.filter((i) => i.t === "img" && pageOf(items, i) === pg), cols = Math.max(1, Math.floor((PW - 240 + 20) / (w + 20))), n = ims.length;
    return { x: pg.x + 120 + (n % cols) * (w + 20), y: pg.y + 190 + Math.floor(n / cols) * (Math.round(w * 9 / 16) + 46) };
  }

  /* ---------- 글로 보는 꼴 (AI 에게 보여 준다) ---------- */
  function model(P) {
    const items = P.board.items, used = new Set(), txt = (k) => (items.find((x) => x.t === "text" && x.key === k) || {}).text || "";
    const cm = (c) => ({ id: c.id, no: c.nl || no2(c.no), name: c.name || "", role: c.role, dur: c.dur, scene: c.scene || "", copy: c.copy || "", snd: c.snd || "", draw: c.draw || "",
      image: c.img ? (c.img.startsWith("data:image/svg") ? "sketch" : "yes") : "none", ref: c.ref ? { k: c.ref.k, t: c.ref.t, s: c.ref.s, e: c.ref.e, name: c.ref.name, label: c.ref.w || "" } : null });
    const acts = secsSorted(items).map((s) => { const cs = cutsIn(items, s).filter((c) => !used.has(c.id)); cs.forEach((c) => used.add(c.id)); return { name: s.text, cuts: cs.map(cm) }; });
    const rest = items.filter((c) => c.t === "cut" && !used.has(c.id)).sort((a, b) => a.no - b.no); if (rest.length) acts.push({ name: "(막 밖)", cuts: rest.map(cm) });
    const tone = pages(items).find((p) => p.text === "TONE");
    return { id: P.id, name: P.name, title: txt("title"), tag: txt("tag"), one: txt("one"), acts,
      total_sec: Math.round(items.filter((c) => c.t === "cut").reduce((n, c) => n + (+c.dur || 0), 0) * 10) / 10,
      tone_images: tone ? items.filter((i) => i.t === "img" && pageOf(items, i) === tone).map((i) => i.cap || "") : [],
      pages: pages(items).map((p) => ({ id: p.id, name: p.text || "", sub: p.sub || undefined })),
      texts: items.filter((x) => x.t === "text" && !x.key).map((x) => ({ id: x.id, page: (pageOf(items, x) || {}).text || undefined, text: String(x.text || "").slice(0, 200) })),
      images: items.filter((x) => x.t === "img").map((x) => ({ id: x.id, page: (pageOf(items, x) || {}).text || undefined, caption: x.cap || "", ref: x.ref ? x.ref.k : undefined })),
      notes: items.filter((x) => x.t === "note").map((n) => ({ id: n.id, text: n.text })) };
  }

  /* ---------- 고칠 것을 보드에 ----------
     op: add_page · edit_page · add_text · edit_text · del_item · add_cut · edit_cut · del_cut · move_cut · add_act · rename_act · del_act · set_ref · clear_ref · set_image · add_image · add_note · edit_note · del_note · set_title · set_tag · set_one · set_name
     글 칸에 "-" 를 주면 그 칸을 비운다. ctx.ref(k) → {name} (REF 를 찾을 때) */
  function applyOps(P, ops, ctx = {}) {
    const B = P.board, done = [], bad = [], touched = [];
    const C = (id) => B.items.find((x) => x.id === id && x.t === "cut") || B.items.find((x) => x.t === "cut" && (x.nl || no2(x.no)) === String(id));
    const secBy = (n) => { const ss = secsSorted(B.items); return ss.find((s) => s.text === n) || (n ? ss.find((s) => s.text.includes(n) || n.includes(s.text)) : null); };
    const lab = (c) => c.nl || no2(c.no);
    const fill = (c, o) => { for (const k of ["name", "scene", "copy", "snd", "draw"]) if (typeof o[k] === "string" && o[k] !== "") c[k] = o[k] === "-" ? "" : o[k];
      if (o.snd && o.snd !== "-" && !/^Se\)/.test(c.snd)) c.snd = "Se) " + c.snd; if (ROLES.includes(o.role)) c.role = o.role; if (+o.dur > 0) c.dur = Math.round(o.dur * 10) / 10; if (o.no_label) c.nl = o.no_label === "-" ? "" : o.no_label; };
    const secOf = (c) => secsSorted(B.items).find((s) => within(c, s));
    for (const o of ops || []) {
      try {
        if (o.op === "add_cut") { let s = secBy(o.act); if (!s) { s = newAct(B.items, o.act || "새 막", ""); done.push(`막 「${s.text}」`); }
          const cs = cutsIn(B.items, s), af = o.after && C(o.after), c = cut({ w: cs[0] ? cs[0].w : U, x: af ? af.x + 1 : (cs.length ? cs[cs.length - 1].x + 1 : s.x), y: s.y + TOP, no: 999 });
          fill(c, o); B.items.push(c); fitSec(B.items, s); touched.push(c.id); done.push(`컷 「${c.name || "새 컷"}」 추가`); }
        else if (o.op === "edit_cut") { const c = C(o.cut); if (!c) throw new Error("컷 없음 " + o.cut); fill(c, o); touched.push(c.id); done.push(`${lab(c)} 고침`); }
        else if (o.op === "del_cut") { const c = C(o.cut); if (!c) throw new Error("컷 없음 " + o.cut); const s = secOf(c); B.items = B.items.filter((x) => x !== c); if (s) fitSec(B.items, s); done.push(`${lab(c)} 지움`); }
        else if (o.op === "move_cut") { const c = C(o.cut); if (!c) throw new Error("컷 없음 " + o.cut); const from = secOf(c); let s = secBy(o.act) || from; if (!s) s = newAct(B.items, o.act || "새 막", "");
          const af = o.after && C(o.after); c.y = s.y + TOP; c.x = af ? af.x + 1 : (o.after === "first" ? s.x - 1 : s.x + s.w + 1); fitSec(B.items, s); if (from && from !== s) fitSec(B.items, from); touched.push(c.id); done.push(`${lab(c)} 옮김`); }
        else if (o.op === "add_act") { if (secsSorted(B.items).some((s) => s.text === o.act)) continue;
          const pg0 = o.page ? pages(B.items) : [], pg = o.page ? (pg0.find((p) => p.id === o.page) || pg0.find((p) => p.text === String(o.page)) || pg0.find((p) => p.text === String(o.page).toUpperCase())) : null;
          if (o.page && !pg) throw new Error("쪽 없음 " + o.page);
          if (pg) { const on = secsSorted(B.items).filter((s) => pageOf(B.items, s) === pg), last = on[on.length - 1]; if (last) newAct(B.items, o.act || "새 막", last.text);   // 그 쪽의 마지막 막 아래에
            else B.items.push({ id: uid(), t: "sec", x: pg.x + 155, y: pg.y + 176, w: U, h: secH(U), text: o.act || "새 막" }); }
          else newAct(B.items, o.act || "새 막", o.after); done.push(`막 「${o.act}」`); }
        else if (o.op === "rename_act") { const s = secBy(o.act); if (!s || !o.text) throw new Error("막 없음 " + o.act); s.text = o.text; done.push(`막 이름 「${o.text}」`); }
        else if (o.op === "del_act") { const s = secBy(o.act); if (!s) throw new Error("막 없음 " + o.act); const cs = cutsIn(B.items, s); B.items = B.items.filter((x) => x !== s && !cs.includes(x)); done.push(`막 「${s.text}」 지움 (컷 ${cs.length}장)`); }
        else if (o.op === "set_ref") { const c = C(o.cut), r = ctx.ref ? ctx.ref(o.ref_k) : { name: o.ref_k }; if (!c) throw new Error("컷 없음 " + o.cut); if (!r) throw new Error("REF 없음 " + o.ref_k);
          const t = Math.max(0, +o.ref_t || 0), s = o.ref_s != null && o.ref_s !== "" ? +o.ref_s : Math.max(0, t - 1.5), e = o.ref_e != null && o.ref_e !== "" && +o.ref_e > s ? +o.ref_e : s + 3;
          c.ref = { k: o.ref_k, t: +t.toFixed(1), s: +s.toFixed(1), e: +e.toFixed(1), th: o.th || "", name: r.name || o.ref_k, w: o.ref_label || "", r: "" }; touched.push(c.id); done.push(`${lab(c)} 위에 REF — ${c.ref.name}`); }
        else if (o.op === "clear_ref") { const c = C(o.cut); if (!c) throw new Error("컷 없음 " + o.cut); c.ref = null; done.push(`${lab(c)} REF 뗌`); }
        else if (o.op === "set_image") { const c = C(o.cut); if (!c || !o.img) throw new Error("컷 없음 " + o.cut); c.img = o.img; touched.push(c.id); done.push(`${lab(c)} 그림`); }
        else if (o.op === "add_image") { if (!o.img) continue; const P0 = pages(B.items), pg = o.page ? P0.find((p) => p.text === String(o.page).toUpperCase()) : null, w = +o.w || 340;
          let at; if (pg) at = placeOnPage(B.items, pg, w); else { const c = o.cut && C(o.cut); at = c ? { x: c.x, y: c.y + Math.round(c.w * 9 / 16) + 110 } : { x: -w - 80, y: 0 }; }
          const n = { id: uid(), t: "img", x: at.x, y: at.y, w, img: o.img, cap: o.text || "" }; if (o.ref_k) n.ref = { k: o.ref_k, t: +o.ref_t || 0, s: +o.ref_s || 0, e: +o.ref_e || 0 };
          B.items.push(n); touched.push(n.id); done.push(pg ? `${pg.text} 쪽에 그림` : "그림"); }
        else if (o.op === "add_note") { if (!o.text) continue; const ns = B.items.filter((x) => x.t === "note"), x0 = PW + 60, y0 = ns.filter((n) => n.x === x0).reduce((m, n) => Math.max(m, n.y + n.h + 16), 0);
          const n = { id: uid(), t: "note", x: x0, y: y0, w: 300, h: Math.min(460, 70 + o.text.split("\n").length * 22), c: +o.color || 0, text: o.text }; B.items.push(n); touched.push(n.id); done.push("메모"); }
        else if (o.op === "edit_note") { const n = B.items.find((x) => x.id === o.note && x.t === "note"); if (!n) throw new Error("메모 없음 " + o.note); n.text = o.text; done.push("메모 고침"); }
        else if (o.op === "del_note") { B.items = B.items.filter((x) => !(x.id === o.note && x.t === "note")); done.push("메모 지움"); }
        else if (/^set_(title|tag|one)$/.test(o.op)) { const k = o.op.slice(4), x = B.items.find((i) => i.t === "text" && i.key === k); if (!x) throw new Error("글 칸 없음 " + k); x.text = o.text || ""; if (k === "one") P.one = x.text; done.push({ title: "제목", tag: "한 줄 정보", one: "소개 문장" }[k]); }
        else if (o.op === "add_page") { const pg = pages(B.items), nm = String(o.text || "TREATMENT").trim() || "TREATMENT";
          const n = { id: uid(), t: "page", x: pg.length ? pg[0].x : 0, y: pg.length ? Math.max(...pg.map((p) => p.y + p.h)) + PG : 0, w: PW, h: PH, head: pg.length ? pg[0].head : projOf(P.name), text: nm, sub: o.sub || "" };
          B.items.push(n); touched.push(n.id); done.push(`쪽 「${nm}」 추가`); }
        else if (o.op === "edit_page") { const pg = pages(B.items), p = pg.find((x) => x.id === o.item) || pg.find((x) => x.text === String(o.page || "")) || pg.find((x) => x.text === String(o.page || "").toUpperCase()); if (!p) throw new Error("쪽 없음 " + (o.item || o.page));
          if (typeof o.text === "string" && o.text) p.text = o.text; if (typeof o.sub === "string") p.sub = o.sub === "-" ? "" : o.sub; if (typeof o.head === "string" && o.head) pg.forEach((x) => x.head = o.head); touched.push(p.id); done.push(`쪽 「${p.text}」 고침`); }
        else if (o.op === "add_text") { if (!o.text) continue; const pg0 = pages(B.items), pg = o.page ? (pg0.find((p) => p.id === o.page) || pg0.find((p) => p.text === String(o.page)) || pg0.find((p) => p.text === String(o.page).toUpperCase())) : null; if (o.page && !pg) throw new Error("쪽 없음 " + o.page);
          const fsz = Math.max(10, Math.min(80, +o.size || 18)), w = Math.max(120, Math.min(1300, +o.w || 620)), h = (x) => lines(x.text, x.fs || 16, x.w || 400) * (x.fs || 16) * 1.45;
          let at; if (pg) { const on = B.items.filter((x) => (x.t === "text" || x.t === "img") && !x.key && pageOf(B.items, x) === pg && x.x < pg.x + 120 + w); at = { x: pg.x + 120, y: on.reduce((m, x) => Math.max(m, x.y + (x.t === "img" ? x.w * 9 / 16 + 46 : h(x)) + 18), pg.y + 190) }; }
          else at = { x: -w - 80, y: B.items.filter((x) => x.x < 0).reduce((m, x) => Math.max(m, x.y + 240), 0) };
          const n = T({ x: Math.round(at.x), y: Math.round(at.y), w, fs: fsz, wt: +o.weight || (fsz >= 24 ? 800 : 500), lh: 1.5, text: o.text }); B.items.push(n); touched.push(n.id); done.push(pg ? `${pg.text} 쪽에 글` : "글"); }
        else if (o.op === "edit_text") { const n = B.items.find((x) => x.id === o.item && x.t === "text"); if (!n) throw new Error("글 없음 " + o.item); n.text = o.text === "-" ? "" : (o.text || ""); if (+o.size > 0) n.fs = Math.max(10, Math.min(80, +o.size)); touched.push(n.id); done.push("글 고침"); }
        else if (o.op === "del_item") { const n = B.items.find((x) => x.id === o.item); if (!n) throw new Error("없는 id " + o.item);
          if (!["img", "text", "note", "page"].includes(n.t) || n.key) throw new Error("이 op 로는 그림 · 글 · 메모 · 빈 쪽만 지웁니다 (컷은 del_cut, 막은 del_act)");
          if (n.t === "page" && B.items.some((x) => x !== n && x.t !== "page" && pageOf(B.items, x) === n)) throw new Error("쪽 위에 놓인 것이 있어 지우지 않았습니다 — 먼저 옮기거나 지우세요");
          B.items = B.items.filter((x) => x !== n); done.push({ img: "그림", text: "글", note: "메모", page: "쪽" }[n.t] + " 지움"); }
        else if (o.op === "set_name") { if (o.text) { P.name = o.text; done.push("트리트 이름"); } }
        else throw new Error("모르는 op " + o.op);
      } catch (e) { bad.push(`${o && o.op}: ${e.message}`); }
    }
    if ((ops || []).some((o) => /cut|act/.test(o.op))) renumber(B.items);
    return { done, bad, touched };
  }
  return { ROLES, PW, PH, PG, U, CG, TOP, uid, no2, cut, T, lines, projOf, build, groups, fromAd, blank, mid, within, pages, pageOf, secsSorted, cutsIn, renumber, fitSec, newAct, placeOnPage, model, applyOps };
});
