# Project Hub

> ChatGPT / Codex 的可视化本地开发项目控制台 · v0.1.0 alpha

这是一款**全新独立项目**，不是 Buildship 的扩展，也不是任意 Shell 执行器。
第一版交付了可以在本机运行的 React 项目面板、Node.js Local Agent、只读项目扫描、经过本地预登记的 Node 动作启动/停止、日志查询、审计日志和可供 Codex 使用的 MCP STDIO 入口。

**当前版本尚未实现 ChatGPT 内嵌 MCP Apps UI、远程 Secure MCP Tunnel、Git/SVN 写操作、依赖安装、构建/打包、部署或 Windows Installer。** 当前 React UI 是本地 Web 预览版，并不等于已安装 ChatGPT 插件。

## 一、Windows 上运行

需要 Node.js >= 22.12、npm、PowerShell。Git 与 GitHub CLI 仅在上传 GitHub 时需要。

1. 解压到 `D:\lcw_code\project-hub`（其他目录也可）。
2. 在 PowerShell 中进入该目录，运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1
npm install
npm run dev:agent
```

3. **新开一个 PowerShell 窗口**，读取本地 Agent 的密钥并启动 Web UI：

```powershell
cd D:\lcw_code\project-hub
Get-Content .\.local\agent-token
npm run dev:ui
```

4. 浏览器打开 `http://127.0.0.1:5173`，粘贴刚才的本机密钥。请勿把密钥发送到对话或提交到 GitHub。
5. 项目面板会扫描工程目录的项目，并显示 `project-hub/fixtures/vite-demo` 测试项目；该测试项目有预登记 `dev` 启动动作，可点击「启动」→「日志」→「停止」。演示项目默认绑定 `127.0.0.1:44711`，请确保该端口未占用。

> `setup-local.ps1` 只会在 `.local/config.json` 不存在时创建配置，绝不覆盖已有本地配置；默认授权根是工程所在目录的父目录，运行前可以打开该文件收窄权限。

## 二、登记真实项目

编辑未跟踪的本地文件 `.local/config.json`：

```json
{
  "roots": ["D:\\lcw_code"],
  "actions": [
    {
      "projectPath": "D:\\lcw_code\\my-react-app",
      "id": "dev",
      "name": "开发服务",
      "executable": "node",
      "args": ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
      "workingDirectory": "."
    }
  ]
}
```

- 根目录中的 `package.json`, `Cargo.toml`, `pyproject.toml` 等项目标记用于扫描。默认最大扫描深度 3，最多 250 项。
- 仅预登记 `executable: "node"` 的动作可执行；第一个参数必须是**项目目录下已存在的 .js/.mjs/.cjs 脚本**。不接受通过 API 或 AI 动态传入 Shell 命令。
- 编辑配置后需**重启本地 Agent**。项目详情会显示已允许的动作和实际参数。
- 先使用可丢弃的测试项目验证 Agent，确认运行命令安全后再登记正式项目。

## 三、GitHub 公开仓库

项目仓库为 [lcw555/project-hub](https://github.com/lcw555/project-hub)，仓库所有者已明确选择 **Public**。

当前 GitHub 提交正在初始化中。你可以使用先前提供的 ZIP 将完整源码上传到本仓库。请勿公开 .env、.local/config.json、.local/agent-token、业务数据或其他密钥。仓库未包含开源许可证，并不意味着任意第三方可以直接复制、修改或再分发。

## 四、Codex 的 MCP 接入

MCP STDIO 进程和 Local Agent 共享完全相同的授权目录及动作配置。先启动 Agent，再从 Codex 中注册 STDIO 服务（以实际安装的 Codex CLI 语法为准）：

```powershell
codex mcp add project-hub -- node D:\lcw_code\project-hub\apps\mcp-server\src\index.mjs
```

提供 `projects_list`, `project_inspect`, `project_run`, `project_stop`, `project_logs` 五个 MCP 工具。MCP 服务不暴露 `bash` 或任意命令执行接口。

## 五、项目结构

```text
apps/
  local-agent/      # 127.0.0.1 API、授权路径、预登记动作、进程和日志
  mcp-server/       # Codex STDIO MCP adapter（第一阶段）
  chatgpt-ui/       # React / Vite 本地 Dashboard（第一阶段）
.local/             # 本地隐私配置（Git 忽略）
docs/               # 架构、威胁模型、开发计划、测试说明
fixtures/           # 可丢弃的项目演示素材
scripts/            # Windows 运行与 GitHub 初始化
.github/workflows/  # CI 工作流
```

## 六、已验证与限制

在当前隔离环境中，使用 Node.js v22.16.0 执行 `npm test`，**7/7 测试通过**。包含真实 Linux 子进程启动、日志、停止的完整测试，以及 MCP STDIO 初始化 / 工具调用测试。

由于执行环境无法访问 npm Registry，本次**没有运行 `npm install`、React/Vite 构建或浏览器端 E2E**；Windows 上的 `taskkill.exe` 进程树停止逻辑也没有真机验收。

默认不会将 `.local/config.json`、`.local/agent-token`、运行日志或任何 `.env` 文件加入 Git。这里的限制是应用程序权限边界，**不是操作系统沙盒**：允许启动的真实业务项目脚本，仍具备当前 Windows 用户的权限。不要授权不可信项目。

## 下一步

1. 在 Windows 真实环境安装依赖，构建前端，执行 `npm test`。
2. 使用测试项目验证启动/日志/停止及 Windows 进程树安全。
3. 将本地 MCP Server 升级到官方 TypeScript SDK，加入 Streamable HTTP 和 MCP Apps UI 资源。
4. 用 ChatGPT 支持的安全连接方式验证“聊天内点击按钮→Windows 执行→状态和日志回传”。
5. 第二阶段增加 SQLite 持久化、Git/SVN、依赖安装、构建和部署审批。

详见 [docs/roadmap.md](docs/roadmap.md)。