// カスタム MCP ツールを渡すサンプル (Codex SDK 版)
//
// Claude Agent SDK の `createSdkMcpServer` のような in-process API は無く、
// Codex SDK は MCP を外部プロセスとして登録する。
// CodexOptions.config (= --config key=value に展開される) に mcp_servers を書く。
//
// このサンプルでは、別ファイル ./mcp-clock.mjs を node で起動して
// Codex から呼び出せるようにする。
//
// ⚠ 既知の制限 (2026-05 時点):
//   ChatGPT サブスクリプション認証 (~/.codex/auth.json 経由) では、
//   stdio MCP サーバが `Auth: Unsupported` 扱いとなり、ツール呼び出しが
//   "user cancelled MCP tool call" エラーで失敗する。
//   - `codex mcp list` で `Auth: Unsupported` と表示される。
//   - approvalPolicy: "never" でも回避できない。
//   - OPENAI_API_KEY による API キー認証では動く可能性が高い (未検証)。
//   コード自体の構造は正しく、API キー認証に切り替えれば動作する想定。
//
// 実行: npm run tool
import { Codex } from "@openai/codex-sdk";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mcpServerPath = path.resolve(__dirname, "mcp-clock.mjs");

const codex = new Codex({
  config: {
    mcp_servers: {
      clock: {
        command: "node",
        args: [mcpServerPath],
      },
    },
  },
});

const thread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "low",
  sandboxMode: "read-only",
  approvalPolicy: "never", // MCP ツール呼び出しの都度承認を無効化
  skipGitRepoCheck: true,
});

const t0 = Date.now();
const { events } = await thread.runStreamed(
  "clock サーバの now ツールを使って、Asia/Tokyo の現在時刻を取得して教えて。",
);

for await (const ev of events) {
  if (ev.type === "item.completed") {
    if (ev.item.type === "mcp_tool_call") {
      console.log(
        `[tool_use] ${ev.item.server}.${ev.item.tool}(${JSON.stringify(ev.item.arguments)}) → ${ev.item.status}`,
      );
      if (ev.item.error) {
        console.log(`  error  : ${ev.item.error.message}`);
      }
      if (ev.item.result) {
        console.log(`  result : ${JSON.stringify(ev.item.result.content)}`);
      }
    }
    if (ev.item.type === "error") {
      console.log(`[error] ${ev.item.message}`);
    }
    if (ev.item.type === "agent_message") {
      process.stdout.write(ev.item.text);
    }
  }
}
console.log(`\n--- 完了 (${Date.now() - t0}ms) ---`);
