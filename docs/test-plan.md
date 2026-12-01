# Test Plan

本机 MVP 先验证：
1. Windows Node.js >=22.12，PowerShell 初始化 .local/config.json
2. 授权目录扫描及识别 React/Node 技术栈
3. 不允许系统根目录、越界路径、未登记命令执行
4. Local Agent Bearer token、Origin/Host 拒绝
5. 演示项目 node server.mjs 启动、捕获日志、停止进程树
6. MCP STDIO initialize / tools/list / tools/call
7. React Vite typecheck / build / 浏览器端点击交互

Linux CI 不能替代 Windows 真机的 taskkill.exe 验收，也不代表 ChatGPT Apps SDK 接入测试已完成。
