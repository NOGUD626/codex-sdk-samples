# codex-sdk-test

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18+-5FA04E?logo=nodedotjs&logoColor=white)
![Codex SDK](https://img.shields.io/badge/OpenAI_Codex_SDK-0.132.0-412991?logo=openai&logoColor=white)
![Codex CLI](https://img.shields.io/badge/codex_CLI-0.131.0-412991?logo=openai&logoColor=white)
![MCP](https://img.shields.io/badge/MCP_SDK-1.x-8A2BE2)
![macOS](https://img.shields.io/badge/macOS-Apple_Silicon-000000?logo=apple&logoColor=white)
![License](https://img.shields.io/badge/License-Public_Domain-lightgrey)

[OpenAI Codex SDK](https://www.npmjs.com/package/@openai/codex-sdk) (TypeScript) の最小動作確認用サンプル。

同等のサンプルを Claude Agent SDK 版でも用意しています:
👉 [NOGUD626/claude-agent-sdk-samples](https://github.com/NOGUD626/claude-agent-sdk-samples)

TypeScript で 6 パターン:

| ファイル | 概要 | 主に使う機能 | 動作 |
|---|---|---|---|
| [`hello.ts`](./hello.ts) | ツール無しの純粋応答 (素数列挙) | `Codex` / `startThread()` / `thread.run()` | ✅ |
| [`session-resume.ts`](./session-resume.ts) | 会話の保存と再開。1 回目で覚えさせて 2 回目で思い出させる | `thread.id` / `codex.resumeThread()` | ✅ |
| [`think-hard.ts`](./think-hard.ts) | 拡張思考で深く考えさせる | `modelReasoningEffort: "xhigh"` / `runStreamed` の `reasoning` イベント | ✅ |
| [`interactive.ts`](./interactive.ts) | 対話 REPL。実行中ターンを `AbortSignal` で中断可能 | `runStreamed` / `TurnOptions.signal` | ✅ |
| [`fork-explore.ts`](./fork-explore.ts) | 「分岐」の挙動確認 | `resumeThread` × 3 回 | ⚠️ Codex には fork なし (= continue 動作) |
| [`with-tool.ts`](./with-tool.ts) + [`mcp-clock.mjs`](./mcp-clock.mjs) | カスタム MCP ツール (`clock`) を渡す | `CodexOptions.config.mcp_servers` | ❌ ChatGPT 認証では現状制限あり |

## 構成

```
[ユーザコード (hello.ts / ...)]
        │
        │  codex.startThread().run(prompt)
        ▼
[@openai/codex-sdk]
        │
        │  サブプロセス起動 (JSONL / stdin・stdout)
        ▼
[codex CLI (Rust)]   ── ChatGPT サブスク / OPENAI_API_KEY ──▶ [OpenAI API]
        │
        │  MCP (stdio)
        ▼
[mcp_servers.<name> で登録した外部プロセス]   ※ with-tool.ts のみ
```

ポイント:

- SDK は内部で **`@openai/codex` (Rust 製 CLI バイナリ) をサブプロセス起動** する。
  `~/.codex/auth.json` にログイン済みの ChatGPT アカウントがあれば、
  API キーなしで動く (本リポジトリの動作確認もこれ)。
- カスタム MCP は **外部プロセス前提**。Claude Agent SDK のような in-process API は無く、
  `CodexOptions.config.mcp_servers` で `command` / `args` を指定して起動させる。

## Claude Agent SDK との対応表

| 概念 | Claude Agent SDK | Codex SDK |
|---|---|---|
| パッケージ | `@anthropic-ai/claude-agent-sdk` | `@openai/codex-sdk` |
| 起点 | `query({...})` | `codex.startThread({...})` |
| 1 ターン実行 | (for await で iterate) | `thread.run(prompt)` |
| ストリーミング | for await の各 message | `thread.runStreamed(prompt)` の `events` |
| 認証 | `claude` CLI ログイン or `ANTHROPIC_API_KEY` | `codex` CLI ログイン or `OPENAI_API_KEY` |
| **セッション保存** | `~/.claude/projects/.../*.jsonl` | `~/.codex/sessions/` |
| **セッション再開** | `resume: sessionId` | `codex.resumeThread(threadId)` |
| **セッション分岐** | `forkSession: true` (元は無傷で別 ID で進める) | **なし** (resumeThread は continue 相当) |
| 思考の深さ | `thinking: { budgetTokens }` / `effort: 'low'\|...\|'max'` | `modelReasoningEffort: 'minimal'\|'low'\|'medium'\|'high'\|'xhigh'` |
| モデル指定 | `model: "claude-sonnet-4-6"` | `model: "gpt-5.5"` (※ `gpt-5` 直指定は ChatGPT 認証で 400) |
| 中断 | `query.interrupt()` (streaming 入力時) | `TurnOptions.signal: AbortSignal` |
| 承認モード | `permissionMode` | `approvalPolicy: 'never'\|'on-request'\|'on-failure'\|'untrusted'` |
| サンドボックス | (権限ルール経由) | `sandboxMode: 'read-only'\|'workspace-write'\|'danger-full-access'` |
| カスタムツール | `mcpServers: { name: createSdkMcpServer({...}) }` で **in-process** | `config: { mcp_servers: { name: { command, args } } }` で **外部プロセス** |
| 構造化出力 | (プロンプト依存) | `run(prompt, { outputSchema })` ← ネイティブ |
| 画像入力 | `content: [{type:"image"}]` | `[{type:"local_image", path:"./x.png"}]` |

## セッション・ループ・思考の早見表

### `Codex` コンストラクタ (`CodexOptions`)

| オプション | 役割 |
|---|---|
| `apiKey` | API キー (`OPENAI_API_KEY` の代わり) |
| `baseUrl` | API エンドポイント上書き (`--config openai_base_url=...` に展開) |
| `config` | `--config key=value` を JSON で渡す。`mcp_servers` 等はここに |
| `env` | CLI に渡す環境変数 (デフォルトは `process.env` を継承) |
| `codexPathOverride` | 同梱バイナリ以外を使いたい場合 |

### `startThread()` / `resumeThread()` (`ThreadOptions`)

| カテゴリ | オプション | 役割 |
|---|---|---|
| **モデル** | `model` | `"gpt-5.5"` 等 (`~/.codex/models_cache.json` で利用可能なものを確認) |
|  | `modelReasoningEffort` | `'minimal'`/`'low'`/`'medium'`/`'high'`/`'xhigh'` |
| **承認** | `approvalPolicy` | `'never'`/`'on-request'`/`'on-failure'`/`'untrusted'` |
| **サンドボックス** | `sandboxMode` | `'read-only'`/`'workspace-write'`/`'danger-full-access'` |
| **作業ディレクトリ** | `workingDirectory` | CLI の cwd |
|  | `skipGitRepoCheck` | Git リポジトリでない場所で動かす場合 true |
|  | `additionalDirectories` | 追加で読み書きを許可するパス |
| **ネット** | `networkAccessEnabled` | サンドボックス内のネット許可 |
|  | `webSearchMode` | `'disabled'`/`'cached'`/`'live'` |
|  | `webSearchEnabled` | (旧形式) |

### `Thread.run()` / `runStreamed()` (`TurnOptions`)

| オプション | 役割 |
|---|---|
| `outputSchema` | JSON Schema を渡すと構造化出力を強制 |
| `signal` | `AbortSignal` で実行中ターンを中断 |

### ストリーミングイベント (`runStreamed` の `events`)

| `type` | 内容 |
|---|---|
| `thread.started` | `thread_id` が確定 |
| `turn.started` | 新ターン開始 |
| `item.started` / `item.updated` / `item.completed` | ツール呼び出し、ファイル変更、reasoning 要約などの粒度別イベント |
| `turn.completed` | `usage` (input/output/cached/reasoning tokens) |
| `turn.failed` | エラー |
| `error` | 致命的エラー |

`item` の種類: `agent_message`, `reasoning`, `command_execution`, `file_change`, `mcp_tool_call`, `web_search`, `todo_list`, `error`。

## 動作確認済み環境

- macOS (Apple Silicon)
- Node.js 18+
- `codex` CLI 0.131.0 ログイン済み (`~/.codex/auth.json`)
- `@openai/codex-sdk` 0.132.0 (SDK 同梱の `@openai/codex` 0.132.0 を spawn)
- `@modelcontextprotocol/sdk` 1.x、`zod` 4.x (with-tool 用)

## セットアップ

```bash
cd ~/Desktop/sandbox/codex-sdk-test
npm install
```

API キー認証を使いたい場合:

```bash
export OPENAI_API_KEY="sk-..."
```

ChatGPT サブスクリプション (`codex` CLI ログイン済み) を使う場合は何もしなくてよい。
ただし `gpt-5` 等の上位モデルは ChatGPT 認証では弾かれることがあり、`gpt-5.5` を推奨。

## 実行

### 1. プレーン応答

```bash
npm run hello
```

実行例:

```
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
---
thread id : 019e4b5d-4277-7e60-b4ae-9c443cf52d95
所要      : 4246ms
```

### 2. セッション再開

```bash
npm run session          # 1 回目: 数字を覚えさせて thread.id を保存
npm run session:resume   # 2 回目: その thread.id で再開、覚えてるか確認
```

実行例 (2 回目):

```
[resume] threadId=019e4b66-dccd-7642-b281-1150e3ddbca9

84
--- 完了 (3249ms) ---
```

thread.id は `.last-thread-id` に保存。永続化先は `~/.codex/sessions/`。

### 3. 拡張思考

```bash
npm run think
```

実行例 (抜粋):

```
選ぶべき箱は、**「リンゴとオレンジ」とラベルが貼られた箱**です。
...
--- 統計 ---
reasoning 要約文字数 : 0
回答文字数            : 431
input tokens          : 13645
output tokens         : 436
reasoning tokens      : 137
所要時間              : 10855ms
```

`modelReasoningEffort: "xhigh"` を指定。内部的に reasoning tokens を消費しているが、
ChatGPT 認証では reasoning 要約イベントは流れてこない (`reasoning tokens` 数だけで観察)。

### 4. 対話 REPL

```bash
npm run interactive
```

- `>` プロンプトに入力 → Enter で送信
- `exit` または空入力で終了
- `/abort` で現在のターンを中断 (新ターン受付時のみ有効)

Claude Agent SDK が `prompt: AsyncIterable` で「常駐の入力チャネル」を作るのに対し、
Codex SDK は **入力ループの中で `thread.runStreamed()` を呼び続ける** だけ。
シンプルだが、その分 `interrupt()` のような実行中操作は `AbortSignal` 経由になる。

### 5. セッション「分岐」(の挙動確認)

```bash
npm run fork
```

Claude Agent SDK の `forkSession: true` に相当する公式 API は Codex SDK にはありません。
このサンプルは `resumeThread()` を 3 回呼んで「分岐」を試みますが、実行すると **すべての
フォークが同じ thread.id** になります。つまり実体は **1 本の会話に連続追記** されており、
3 つの言語回答は同一スレッドの 3 ターンとして残ります。

実行例 (抜粋):

```
[base] スレッド開始

=== base ===
はい。
[base id] 019e4b67-6a1d-79b2-bec8-cb92429d6d6a

=== Fork: Rust (thread.id=019e4b67-6a1d-79b2-bec8-cb92429d6d6a) ===
- 所有権と借用により、ガベージコレクションなしでメモリ安全性を高める
- ...

各フォークの thread.id:
  Rust         : 019e4b67-6a1d-79b2-bec8-cb92429d6d6a
  Go           : 019e4b67-6a1d-79b2-bec8-cb92429d6d6a
  TypeScript   : 019e4b67-6a1d-79b2-bec8-cb92429d6d6a
```

「同じ起点から複数案を試したい」場合は、Codex では **`startThread()` を毎回呼び直して
共通のシステムプロンプトで初期化する** か、別途自前で履歴を分岐管理する必要があります。

### 6. カスタム MCP ツール ⚠️ 制限あり

```bash
npm run tool
```

実行すると **ChatGPT サブスクリプション認証では失敗します**:

```
[tool_use] clock.now({"tz":"Asia/Tokyo"}) → failed
  error  : user cancelled MCP tool call
```

原因: `codex mcp list` で登録した stdio MCP サーバが **`Auth: Unsupported`** と
マークされ、Codex が呼び出しを自動的にキャンセルする。`approvalPolicy: "never"`
でも回避できません。

```
$ codex mcp list
Name   Command  Args                              Status   Auth
clock  node     /.../mcp-clock.mjs                enabled  Unsupported
```

**回避策**: `OPENAI_API_KEY` 環境変数で API キー認証に切り替えれば、stdio MCP は
動作する想定です (本リポジトリでは未検証 — 課金が発生するため)。

コード自体の構造は正しく、`CodexOptions.config.mcp_servers` 経由で MCP を登録し、
ストリームから `mcp_tool_call` イベントを受け取るパターンを示しています。

## コード解説

### hello.ts — 最小例

```ts
import { Codex } from "@openai/codex-sdk";

const codex = new Codex();
const thread = codex.startThread({
  model: "gpt-5.5",
  modelReasoningEffort: "low",
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

const turn = await thread.run("1 から 30 までの素数を、カンマ区切りで列挙して。");
console.log(turn.finalResponse);
console.log("thread id =", thread.id);  // resumeThread(id) で再開可能
```

`thread.run()` は **完了まで待って** `Turn` を返す。`turn.finalResponse` がアシスタント応答、
`turn.items` にコマンド実行や reasoning 等の途中アイテム、`turn.usage` にトークン消費。

ストリーミングしたい場合は `thread.runStreamed()` で `AsyncGenerator<ThreadEvent>` を取る。

### with-tool.ts — カスタム MCP ツール

```ts
import { Codex } from "@openai/codex-sdk";

const codex = new Codex({
  config: {
    mcp_servers: {
      clock: {
        command: "node",
        args: ["/abs/path/to/mcp-clock.mjs"],
      },
    },
  },
});

const thread = codex.startThread({
  approvalPolicy: "never",  // MCP ツール都度承認を無効化
  sandboxMode: "read-only",
  skipGitRepoCheck: true,
});

const { events } = await thread.runStreamed("clock.now を使って今の日本時間を教えて");
for await (const ev of events) {
  if (ev.type === "item.completed" && ev.item.type === "mcp_tool_call") {
    console.log(`${ev.item.server}.${ev.item.tool} → ${ev.item.status}`);
  }
}
```

- MCP サーバは **別ファイル** (`mcp-clock.mjs`) で stdio として実装
- `CodexOptions.config.mcp_servers` の構造はそのまま `~/.codex/config.toml` の `[mcp_servers.<name>]` セクションに対応
- ツール名は MCP サーバが宣言した名前そのまま (Claude のような `mcp__<server>__<tool>` プレフィクスは不要)

## ハマりどころ

| 症状 | 原因 / 対処 |
|---|---|
| `gpt-5` で 400 エラー | ChatGPT 認証では弾かれる。`gpt-5.5` を使う |
| MCP ツールが `user cancelled` | ChatGPT 認証 + stdio MCP は現状 `Auth: Unsupported`。`OPENAI_API_KEY` 認証が必要 |
| `forkSession` 相当が無い | 公式 API は未提供。`startThread` を毎回呼び直す等の自前対応が必要 |
| `thread.id` が `null` | 最初の `run()` 完了前は未確定。`run()` を await した後に取得 |
| Git リポジトリ警告 | `skipGitRepoCheck: true` を渡す |
| 対話で stdin EOF 落ち | `rl.question()` を try/catch で囲む (パイプ入力時) |

## 参考

- npm: <https://www.npmjs.com/package/@openai/codex-sdk>
- GitHub: <https://github.com/openai/codex/tree/main/sdk/typescript>
- 公式ドキュメント: <https://developers.openai.com/codex/sdk>
- CLI 本体: <https://github.com/openai/codex>

## ライセンス

このサンプルは public domain 相当 (動作確認用の習作)。
SDK 本体のライセンスは `node_modules/@openai/codex-sdk/LICENSE` を参照。
