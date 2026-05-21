// セッション再開デモ (Codex SDK 版)
// 1回目: 新規スレッドで情報を伝える (thread.id をファイルに保存)
// 2回目: 同じ thread.id を resumeThread() で再開、覚えているか確認
//
// 実行:
//   npm run session          ← 1回目
//   npm run session:resume   ← 2回目
import { Codex } from "@openai/codex-sdk";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const SESSION_FILE = ".last-thread-id";
const isResume = process.argv.includes("--resume");

const codex = new Codex();

if (isResume) {
  if (!existsSync(SESSION_FILE)) {
    console.error(`${SESSION_FILE} がない。先に \`npm run session\` を実行して。`);
    process.exit(1);
  }
  const threadId = readFileSync(SESSION_FILE, "utf8").trim();
  console.log(`[resume] threadId=${threadId}\n`);

  const thread = codex.resumeThread(threadId, {
    model: "gpt-5.5",
    modelReasoningEffort: "low",
    sandboxMode: "read-only",
    skipGitRepoCheck: true,
  });

  const t0 = Date.now();
  const turn = await thread.run(
    "さっき私が伝えた『好きな数字』を 2 倍した値だけを答えて。理由はいらない。",
  );
  console.log(turn.finalResponse);
  console.log(`--- 完了 (${Date.now() - t0}ms) ---`);
} else {
  const thread = codex.startThread({
    model: "gpt-5.5",
    modelReasoningEffort: "low",
    sandboxMode: "read-only",
    skipGitRepoCheck: true,
  });

  const t0 = Date.now();
  const turn = await thread.run("私の好きな数字は 42 です。短く相槌だけ打って。");
  console.log(turn.finalResponse);
  console.log(`--- 完了 (${Date.now() - t0}ms) ---`);

  // thread.id は最初の run() が完了した後にセットされる
  if (!thread.id) {
    console.error("thread.id が取得できなかった。");
    process.exit(1);
  }
  writeFileSync(SESSION_FILE, thread.id);
  console.log(`\n[new] threadId=${thread.id}`);
  console.log(`次は \`npm run session:resume\` を実行すると、覚えているか試せる。`);
}
