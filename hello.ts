// Codex SDK の最小サンプル
// 実行: npm run hello
// 認証: codex CLI ログイン済み、または OPENAI_API_KEY を設定
import { Codex } from "@openai/codex-sdk";

const codex = new Codex();
const thread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "low",
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

const t0 = Date.now();
const turn = await thread.run(
  "1 から 30 までの素数を、カンマ区切りで列挙して。説明は不要。",
);
const dt = Date.now() - t0;

console.log(turn.finalResponse);
console.log("---");
console.log(`thread id : ${thread.id}`);
console.log(`所要      : ${dt}ms`);
