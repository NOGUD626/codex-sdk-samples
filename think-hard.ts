// 拡張思考で深く考えさせるサンプル (Codex SDK 版)
// modelReasoningEffort: "xhigh" + runStreamed で reasoning ブロックを観察
//
// 実行: npm run think
import { Codex } from "@openai/codex-sdk";

const PUZZLE = `次のパズルを解いてください。

3 つの箱があり、それぞれ「リンゴ」「オレンジ」「リンゴとオレンジ」とラベルが貼られている。
しかし、3 つすべてのラベルが間違っている (中身と一致していない) ことが分かっている。
1 つの箱を選んで中から 1 個だけ果物を取り出すと、3 つすべての箱の中身を確定できる。
どの箱を選ぶべきか、論理的な根拠とともに答えてください。`;

const codex = new Codex();
const thread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "xhigh", // 最大深度
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

const t0 = Date.now();
const { events } = await thread.runStreamed(PUZZLE);

let reasoningChars = 0;
let outputChars = 0;
let reasoningShown = false;
let usage: { input_tokens: number; output_tokens: number; reasoning_output_tokens: number } | null = null;

for await (const ev of events) {
  if (ev.type === "item.completed") {
    if (ev.item.type === "reasoning") {
      reasoningChars += ev.item.text.length;
      if (!reasoningShown) {
        process.stdout.write("\n[💭 思考中...]\n");
        reasoningShown = true;
      }
      // 思考要約も流す (Codex は要約済みで返してくる)
      process.stdout.write(ev.item.text + "\n");
    }
    if (ev.item.type === "agent_message") {
      if (reasoningShown) {
        process.stdout.write("\n[💡 回答]\n");
        reasoningShown = false;
      }
      process.stdout.write(ev.item.text);
      outputChars += ev.item.text.length;
    }
  }
  if (ev.type === "turn.completed") {
    usage = ev.usage as typeof usage;
  }
}

console.log("\n\n--- 統計 ---");
console.log(`reasoning 要約文字数 : ${reasoningChars}`);
console.log(`回答文字数            : ${outputChars}`);
if (usage) {
  console.log(`input tokens          : ${usage.input_tokens}`);
  console.log(`output tokens         : ${usage.output_tokens}`);
  console.log(`reasoning tokens      : ${usage.reasoning_output_tokens}`);
}
console.log(`所要時間              : ${Date.now() - t0}ms`);
