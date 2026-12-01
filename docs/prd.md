# Product Requirements: Project Hub

## 目标

在 ChatGPT 内以可视化交互方式查看和管理 Windows 本地开发项目；同一后端工具可供 Codex 调用。当前 v0.1 先交付本地 Web 预览和本机 MCP 桥接。不是 Buildship 扩展，也不提供任意远程 Shell。

## MVP 用户旅程

1. 在 Windows 上授权一个或多个项目根目录
2. 扫描项目并识别技术栈、版本管理类型
3. 在项目卡片上查看运行状态
4. 先在本地配置批准的启动动作，然后点击启动
5. 查看 PID、日志与错误
6. 点击停止，只停止 Agent 管理的进程

## 后续

- 官方 MCP Apps UI 与 ChatGPT 中的可视化应用入口
- Git/SVN 状态、提交、同步；构建、测试、打包
- 部署审批、凭证本机存储、回滚
- SQLite 历史任务、审计和持久化状态
- Windows 托盘与可安装版本

## 非目标

- 扫描或运行未获授权目录
- 任意 shell 执行
- 自动批准部署或生产变更
- 未经宿主确认就宣称可在 ChatGPT 中运行
