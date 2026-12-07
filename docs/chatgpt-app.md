# Project Hub：ChatGPT 内嵌面板（只读演示）

这一版是一个独立的 MCP Apps 服务，不是浏览器本地 Dashboard，也不是 Codex STDIO 适配器。
ChatGPT 调用 `project_hub_dashboard` 后可挂载内嵌卡片；卡片通过标准 MCP Apps bridge 调用只读日志工具。
项目、状态和日志都是内置样例，不读取本机目录、真实运行日志或密钥，不提供启动／停止工具。

## 本地调试（macOS、Windows、Linux）

在仓库根目录使用 Node.js 22.12+：

```sh
npm ci
npm run test:chatgpt
npm run dev:chatgpt
```

默认地址：`http://127.0.0.1:8787/mcp`，可设 `PROJECT_HUB_APP_PORT`。
该地址是 MCP 工具入口而非普通网页。无需运行 PowerShell 初始化脚本或本地 Agent。
如使用 MCP Inspector，传输选 Streamable HTTP，并填上述地址。

## 在 ChatGPT 验收

1. 对照 [官方接入说明](https://developers.openai.com/plugins/deploy/connect-chatgpt)，为演示 MCP 服务准备 Secure MCP Tunnel 或可达的 HTTPS 测试地址；账号和工作区须允许添加自定义 MCP 服务。此仓库未部署公共服务。
2. 添加自定义 MCP 服务，连接到演示服务的 `/mcp`，请 ChatGPT「打开 Project Hub」。
3. 预期：聊天内看到两张项目卡片、一条样例提示；Vite Demo 显示运行中并有三条日志，Node API Demo 显示已停止且无日志；面板没有启动或停止按钮。

只有实际在 ChatGPT 宿主完成上述验证后，才算验收。不要把现有 Local Agent 或 Codex STDIO 适配器直接暴露给公网；真实项目接入需要单独设计账号隔离、项目授权和日志脱敏。
