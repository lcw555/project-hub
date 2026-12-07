# Project Hub

> ChatGPT / Codex 的可视化本地开发项目控制台 · v0.1.0 alpha

**这是独立开发项目，不是 Buildship 的扩展。** 目标是在 ChatGPT 内，通过可视化项目卡片和按钮控制本机授权开发项目，并让 Codex 使用同一套管理工具。

当前交付的是 **Windows Local Agent + React/Vite 本地 Web Dashboard + Codex MCP STDIO 适配器**，已在 GitHub 上提交源码。**另有独立的 [ChatGPT MCP Apps 只读演示](docs/chatgpt-app.md)，提供内嵌项目卡片与样例日志，尚未安装到 ChatGPT 或接入真实项目。**

## 项目状态

- 仓库：[lcw555/project-hub](https://github.com/lcw555/project-hub)（Public，由所有者选择公开）
- CI：GitHub Actions 的依赖安装、Node 自动化测试、TypeScript typecheck、React build 已通过（Linux）
- 待验收：Windows 真机下的 Agent、`taskkill.exe` 进程树管理、真实浏览器交互
- 待接入：ChatGPT 宿主端到端验收、真实项目的远程安全连接、Git/SVN 修改操作、依赖安装、构建发布流水线、Windows 安装包

> 此仓库是直接通过 GitHub 连接初始化的独立 MVP，和此前聊天交付的 ZIP 可能存在文件差异。后续以 GitHub `main` 为准。

## Windows 本地运行

要求：Node.js 22.12+、npm、PowerShell、Git。

```powershell
git clone https://github.com/lcw555/project-hub.git D:\lcw_code\project-hub
cd D:\lcw_code\project-hub
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1
npm install
npm run dev:agent
```

另外打开一个 PowerShell：

```powershell
cd D:\lcw_code\project-hub
Get-Content .\.local\agent-token
npm run dev:ui
```

浏览器打开 **http://127.0.0.1:5173**，输入刚才读取的本机连接密钥。

默认演示项目是 `fixtures/vite-demo`，已配置安全的 Node 启动动作。你可以在项目面板点击「启动」→「详情 / 日志」→「停止」进行验收。演示服务使用本机端口 **44711**，避免与已运行服务冲突。

**切勿把本机连接密钥、.local/config.json、.env 或业务项目文件提交到公开仓库。** 仓库的 `.gitignore` 已排除常见私密文件，但推送前仍应自行复核变更。

## 登记真实项目

本地配置文件：`.local/config.json`。编辑 `roots` 和 `actions`，例如：

```json
{
  "roots": ["D:\\lcw_code"],
  "actions": [
    {
      "projectPath": "D:\\lcw_code\\my-vite-project",
      "id": "dev",
      "name": "启动开发服务",
      "executable": "node",
      "args": ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
      "workingDirectory": "."
    }
  ]
}
```

编辑配置后需重启 Agent。仅允许预登记、已验证在项目目录内的 Node 文件动作；通过界面或 MCP 无法直接传入任意 Shell 字符串。运行脚本仍继承当前操作系统账号权限，这**不是操作系统沙盒**。

## Codex MCP

先启动 `npm run dev:agent`，然后在本机 Codex CLI 中注册：

```powershell
codex mcp add project-hub -- node D:\lcw_code\project-hub\apps\mcp-server\src\index.mjs
```

当前暴露的工具：`projects_list`、`project_inspect`、`project_run`、`project_stop`、`project_logs`。

## 仓库结构

```text
apps/
  local-agent/           Node.js，本机 HTTP Agent、扫描/权限/受控进程
  mcp-server/            Codex 的 MCP STDIO 适配器
  chatgpt-ui/            React / Vite 本地 Dashboard
fixtures/vite-demo/      可丢弃的本地演示项目
scripts/setup-local.ps1  Windows 首次配置
tests/                   API、权限、进程与 MCP 自动化测试
docs/                    PRD、架构、路线图、威胁模型
.local/                  本机授权配置与 token（Git 已忽略）
```

## 开发与测试

```powershell
npm test
npm run typecheck
npm run build
```

后续开发请参阅 `AGENTS.md`、`docs/roadmap.md` 和 `docs/threat-model.md`。

**许可证：** 当前仓库为 Public，但暂未添加明确的软件开源许可证。公开可见不等于已授权任意复制、修改和分发。
