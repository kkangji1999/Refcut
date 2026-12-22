/* 동료용 Reftown MCP 를 파일 하나로 묶는다 → mcp-dist/ (설치 파일의 resources\mcp 로 들어간다)
   - Node 를 따로 깔지 않아도 Reftown.exe 가 ELECTRON_RUN_AS_NODE=1 로 이 파일을 돌린다 (ai.js 의 mcpEntry)
   - 얼굴 찾기(onnxruntime)는 빼고 묶는다 — 동료용은 작업실 · 구조 분석 · 트리트 도구만 쓴다 (REFTOWN_SHARED=1) */
const path = require("path"), fs = require("fs");
const R = path.join(__dirname, ".."), SRC = path.join(R, "mcp", "server.js"), OUT = path.join(R, "mcp-dist");
if (!fs.existsSync(SRC)) { console.error("mcp/server.js 가 없습니다 — 동료용 MCP 를 묶지 못했습니다"); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, "lib"), { recursive: true });
require("esbuild").buildSync({
  entryPoints: [SRC], bundle: true, platform: "node", format: "esm", target: "node20",
  outfile: path.join(OUT, "lib", "reftown-mcp.mjs"), external: ["onnxruntime-node"], legalComments: "none", logLevel: "warning",
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
});
fs.copyFileSync(path.join(R, "app", "treatcore.js"), path.join(OUT, "treatcore.js"));   // lib/ 의 한 단계 위(HERE)에서 찾는다
console.log("동료용 MCP 묶음:", (fs.statSync(path.join(OUT, "lib", "reftown-mcp.mjs")).size / 1024 | 0) + "KB");
