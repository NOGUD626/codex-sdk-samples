// 対話 REPL (Codex SDK 版)
// runStreamed + readline で multi-turn 対話
//
// Codex SDK の Thread.run/runStreamed は呼ぶたびに 1 ターン進む形なので、
// Claude の "prompt: AsyncIterable" モードのような「常駐プロンプト生成器」は不要。
// 入力ループの中で runStreamed を呼び続け、AbortController で中断する。
//
// 実行: npm run interactive
//   `exit` または空入力で終了。Ctrl+C でも抜けられる。
//   `/abort` で実行中ターンを中断 (別キーストロークで送る必要がある点に注意:
//   stdin が run の出力中はブロックされるので、実用的には Ctrl+C 代替)
import { Codex } from "@openai/codex-sdk";
import * as readline from "node:readline/promises";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const codex = new Codex();
const thread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "low",
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

console.log("対話モード開始。'exit' で終了。'/abort' で中断 (新ターン入力時のみ有効)。");
console.log(`(model=gpt-5.5, reasoning=low)\n`);

let currentAbort: AbortController | null = null;

// 入力ループ
while (true) {
  let line: string;
  try {
    line = (await rl.question("> ")).trim();
  } catch {
    break; // stdin EOF / close で抜ける
  }
  if (!line || line === "exit") {
    break;
  }
  if (line === "/abort") {
    currentAbort?.abort();
    console.log("(直前のターンを中断)");
    continue;
  }

  currentAbort = new AbortController();
  const t0 = Date.now();
  try {
    const { events } = await thread.runStreamed(line, {
      signal: currentAbort.signal,
    });
    for await (const ev of events) {
      if (ev.type === "item.completed" && ev.item.type === "agent_message") {
        process.stdout.write(ev.item.text);
      }
    }
    process.stdout.write(`\n  (${Date.now() - t0}ms)\n\n`);
  } catch (e) {
    console.error("\nエラー:", (e as Error).message, "\n");
  }
}

rl.close();
console.log("--- セッション終了 ---");
console.log(`thread id = ${thread.id}`);
process.exit(0);
