// Codex SDK 用の MCP サーバ (stdio)
// 現在時刻を返すだけの最小実装。
// Codex SDK は in-process MCP に非対応なので、別プロセスとして起動して
// config.mcp_servers から登録する。
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "clock",
  version: "0.1.0",
});

server.registerTool(
  "now",
  {
    title: "現在時刻",
    description: "現在の日時を返す。tz を指定するとそのタイムゾーンでローカル表記。",
    inputSchema: { tz: z.string().optional() },
  },
  async ({ tz }) => {
    const now = new Date();
    const text = tz
      ? now.toLocaleString("ja-JP", { timeZone: tz })
      : now.toISOString();
    return { content: [{ type: "text", text }] };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
