// セッション分岐 (Codex SDK 版 — fork は公式 API 未提供のため挙動確認)
//
// Claude Agent SDK には `forkSession: true` という明示的な分岐オプションがあるが、
// Codex SDK には対応する API が無い。
//
// このサンプルでは「同じ thread.id を 3 回 resumeThread() で再開して
// それぞれ別の質問を投げる」とどうなるかを確認する。
//
// 想定される挙動:
//   - resumeThread は新しい Thread オブジェクトを返すが、内部的には同じ thread.id
//     を共有する。
//   - 順次実行すれば、~/.codex/sessions/ に 1 本の会話履歴として順に追記される
//     (= 分岐ではなく continue の連続)。
//   - 並列実行すると、同じセッションファイルへの書き込みが競合する可能性がある。
//
// → ここでは「順次 resumeThread」で実行し、最終的に何ターン残るかを観察する。
//
// 実行: npm run fork
import { Codex } from "@openai/codex-sdk";

const codex = new Codex();

// 起点スレッド: コンテキストを共有させる
console.log("[base] スレッド開始");
const baseThread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "low",
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

const baseTurn = await baseThread.run(
  "これからプログラミング言語を 1 つ指定するので、その言語の特徴を 3 つ箇条書きで挙げて。準備はいい？短く返事だけ。",
);
console.log(`\n=== base ===\n${baseTurn.finalResponse}`);
const baseId = baseThread.id!;
console.log(`[base id] ${baseId}\n`);

// 分岐モドキ: resumeThread を 3 回 (順次)
const languages = ["Rust", "Go", "TypeScript"];
const results: Array<{ lang: string; finalResponse: string; threadIdAfter: string | null }> = [];

for (const lang of languages) {
  const t = codex.resumeThread(baseId, {
    model: "gpt-5.5",
    modelReasoningEffort: "low",
    sandboxMode: "read-only",
    skipGitRepoCheck: true,
  });
  const turn = await t.run(`言語は ${lang}。特徴を 3 つ、箇条書きで。`);
  console.log(`\n=== Fork: ${lang} (thread.id=${t.id}) ===\n${turn.finalResponse}`);
  results.push({
    lang,
    finalResponse: turn.finalResponse,
    threadIdAfter: t.id,
  });
}

console.log(`\n--- 完了 ---`);
console.log(`base thread id : ${baseId}`);
console.log(`各フォークの thread.id:`);
for (const r of results) {
  console.log(`  ${r.lang.padEnd(12)} : ${r.threadIdAfter}`);
}
console.log(`\n※ Codex SDK には公式の forkSession が無い。`);
console.log(`   thread.id が全て同じなら「実体は 1 本の会話」(continue 相当)、`);
console.log(`   別 ID になっていれば「実は fork されている」ことになる。`);
