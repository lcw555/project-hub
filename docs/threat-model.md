# Threat Model

## 资产与攻击面

敏感资产：本地目录内容、运行命令、访问 token、日志、Git 凭证、开发者环境变量。入口：本地 Agent REST API、Codex MCP STDIO、Web UI 和项目脚本。

## 基础控制

- Agent 只绑定 127.0.0.1
- 随机 token 且不提交版本控制，限制 Host 和浏览器 Origin
- 项目根目录使用真实路径校验，不扫描系统根目录
- 扫描不跟随符号链接或 Windows junction 跳出允许范围
- 操作参数由本地配置决定，AI/UI 无法注入 shell 命令
- 仅允许本地授权的 node 文件启动，不接受 eval 或 sh/cmd
- 限定日志保留数量，过滤常见密钥形式；生产使用需额外完善脱敏
- 运行子进程与父进程生命周期仍有 race condition 风险，Windows 上必须验证 taskkill 进程树行为

## 重大限制

该权限模型不是 OS 沙盒。用户主动运行的恶意项目脚本仍可以读取 Windows 用户本身可读的文件。正式版建议使用单独受限 OS 身份、细粒度动作审批和可靠的进程监管。

当前没有公网暴露 Agent 的安全设计；不要用 ngrok/端口映射简单暴露本地 Agent。
