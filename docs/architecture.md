# Project Hub Architecture

Project Hub 是独立的 ChatGPT / Codex 可视化本地项目操作中心，不是 Buildship 的扩展。

## 模块

- `apps/chatgpt-ui`：React + Vite，本地 Dashboard，未来迁移为 ChatGPT MCP Apps UI
- `apps/local-agent`：Windows 上的本地服务，只绑定 127.0.0.1，负责扫描、受控启动、日志及审计
- `apps/mcp-server`：将同一份操作接口暴露给 Codex 的 MCP STDIO 适配器
- `.local/config.json`：本机授权根目录与可执行动作，禁止提交
- `docs`：PRD、路线图、测试与安全模型

## 第一个端到端闭环

用户登记授权根目录 → Agent 发现项目 → Web UI 显示项目 → 用户点击启动 → Agent 执行预登记动作 → 返回 runId/PID → Web UI 轮询运行日志与状态 → 用户停止由 Agent 管理的进程。

首版没有 ChatGPT 内嵌 UI 或公网连接，不应该将本机 REST API 直接暴露到公网。

## 安全原则

- 拒绝未授权根目录及越界路径；拒绝符号链接逃逸
- 不提供任意 Shell 工具，运行参数仅来自本地预登记动作
- 禁止从 API 接收任意可执行文件名和命令字符串
- 进程和日志使用服务端分配的 ID 跟踪
- 运行日志脱敏，限制输出和日志数量
- 本机访问使用高熵 token，限制 Origin/Host
- Node 启动脚本仍继承 Windows 当前用户权限；此机制不是系统级沙盒

## 平台接入

ChatGPT 可视化界面需按照实际可用的 MCP Apps UI / Apps SDK 能力单独实现并测试。
Codex STDIO MCP 可先行验证，同样受本地 Agent 授权控制。
