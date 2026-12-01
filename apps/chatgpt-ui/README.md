# Project Hub Local Web UI

这是计划中的 ChatGPT 应用界面的本地预览，不是已经嵌入 ChatGPT 的插件。

1. 在仓库根目录执行 npm install
2. 执行 npm run dev:agent
3. 在另一个终端执行 npm run dev:ui
4. 浏览器访问 http://127.0.0.1:5173
5. 输入 .local/agent-token 的内容

UI 每隔 3 秒读取项目运行状态，并轮询选中进程的日志。未来会替换为正式 MCP Apps UI 资源与调用链。
