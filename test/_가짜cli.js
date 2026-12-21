/* 시험용 가짜 Claude Code — 진짜처럼 답하되 아무 데도 보내지 않는다. 받은 것은 REFTOWN_FAKE_LOG 에 적는다. */
const fs = require("fs"); const a = process.argv.slice(2);
if (a[0] === "auth" && a[1] === "status") { console.log(JSON.stringify({ loggedIn: true, authMethod: "claude.ai", subscriptionType: "max" })); process.exit(0); }
let inp = ""; process.stdin.on("data", d => inp += d); process.stdin.on("end", () => {
  const files = (inp.match(/[A-Za-z]:\\[^\n]*?f\d+\.jpg/g) || []);
  fs.writeFileSync(process.env.REFTOWN_FAKE_LOG, JSON.stringify({ args: a, files: files.length, exist: files.filter(f => fs.existsSync(f)).length, hasKey: !!process.env.ANTHROPIC_API_KEY, cwd: process.cwd(), head: inp.slice(0, 40), body: inp }));
  const ans = JSON.parse(fs.readFileSync(process.env.REFTOWN_FAKE_ANSWER, "utf8"));
  console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "ok", structured_output: ans, modelUsage: { "claude-fable-5-2": {} } }));
});
