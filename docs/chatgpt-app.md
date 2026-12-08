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

## 只读接入真实项目

默认仍是演示模式。真实模式需要先明确授权哪些项目名称、技术栈与托管状态可在 ChatGPT 工作区内显示。不要为试用开放整个家目录或登记公司的项目。建议首个项目使用公开的 Project Hub 仓库。

1. 在已有的本地 Agent 配置中只登记获准的项目根目录，先不授权任何运行命令（`actions: []`）。运行 `npm run dev:agent`。不要将 Agent 的端口 4317 暴露给 ChatGPT 或公网。
2. 创建本机专用且不提交的白名单 `.local/chatgpt-projects.json`。路径填写实际项目的绝对路径，仅 `label`（对外显示名称）会被送到 ChatGPT，不发送路径：

   ```json
   {"projects":[{"path":"/绝对路径/project-hub","label":"Project Hub"}]}
   ```

3. 从仓库根目录启动只读 MCP：

   ```sh
   PROJECT_HUB_TOKEN="$(cat .local/agent-token)" \
   PROJECT_HUB_APP_ALLOWLIST="$PWD/.local/chatgpt-projects.json" \
   npm run dev:chatgpt
   ```

   不要把凭据写进 ChatGPT、租户配置截图、公开仓库或运行日志。如果 Agent 使用了自定义端口或独立配置，给两个进程使用同一端口和 Agent 令牌。

4. 在支持添加自定义 MCP 的 ChatGPT 网页工作区，使用 [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) 只转发只读 MCP 的 `127.0.0.1:8787/mcp`。按 [官方接入说明](https://developers.openai.com/plugins/deploy/connect-chatgpt) 添加私有连接，不发布给其他工作区成员。先核对目标工作区及其数据策略。

真实模式只返回白名单内、Local Agent 确实发现的项目。不会返回源码、绝对路径、真实日志、凭据、根目录、进程 ID 或命令配置；不提供启动、停止或文件读取工具。**无托管运行**表示没有 Project Hub 管理的进程，不代表项目在别处没运行。Agent 不可用时显示错误，不回退成样例。
