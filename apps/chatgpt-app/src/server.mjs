import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import { listProjects, readLogs } from './projects.mjs';
import { createLocalProjects } from './local-projects.mjs';

const uri = 'ui://project-hub/dashboard-v1.html';
const readOnly = {readOnlyHint: true, destructiveHint: false, openWorldHint: false};

export function createMcp(html, {getLocalProjects} = {}) {
  const mcp = new McpServer({name: getLocalProjects ? 'project-hub-local' : 'project-hub-demo', version: '0.1.0'});
  registerAppResource(mcp, 'project-hub-dashboard', uri, {description: 'Project Hub read-only dashboard'}, async () => ({
    contents: [{uri, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: {ui: {csp: {connectDomains: [], resourceDomains: []}}}}],
  }));
  registerAppTool(mcp, 'project_hub_dashboard', {
    title: '打开 Project Hub',
    description: getLocalProjects
      ? 'Show allowlisted local project labels, technology stacks, and managed run status. Does not read logs or reveal file paths.'
      : 'Show the read-only Project Hub dashboard with synthetic projects and statuses. Does not access the user’s computer.',
    inputSchema: {}, annotations: readOnly, _meta: {ui: {resourceUri: uri}},
  }, async () => {
    if (!getLocalProjects) return {
      content: [{type: 'text', text: 'Project Hub 演示：Vite Demo 运行中，Node API Demo 已停止。数据为样例。'}],
      structuredContent: listProjects(),
    };
    try {
      const data = await getLocalProjects();
      return {
        content: [{type: 'text', text: data.projects.length
          ? data.projects.map(item => item.name + '（' + (item.status === 'running' ? '运行中' : '无托管运行') + '）').join('、')
          : '没有找到已登记且已授权的项目。'}],
        structuredContent: data,
      };
    } catch {
      return {isError: true, content: [{type: 'text', text: '本地项目服务不可用，请检查本机 Agent。'}],
        structuredContent: {mode: 'local', projects: [], unavailable: true}};
    }
  });
  if (!getLocalProjects) registerAppTool(mcp, 'project_hub_demo_logs', {
    title: '查看项目演示日志',
    description: 'Read synthetic log lines for a dashboard sample project.',
    inputSchema: {projectId: z.enum(['vite-demo', 'node-demo'])},
    annotations: readOnly,
    _meta: {ui: {visibility: ['app']}},
  }, async ({projectId}) => {
    const structuredContent = readLogs(projectId);
    if (!structuredContent) return {isError: true, content: [{type: 'text', text: '项目不存在'}]};
    return {content: [{type: 'text', text: '已读取演示日志。'}], structuredContent};
  });
  return mcp;
}

export function createHttpServer({html = readFileSync(new URL('../dist/widget.html', import.meta.url), 'utf8'), getLocalProjects} = {}) {
  return createServer(async (req, res) => {
    // Reject cross-origin browser access. MCP requests arrive from the host's server, not the widget iframe.
    if (req.headers.origin) { res.writeHead(403).end(); return; }
    if (req.url !== '/mcp') { res.writeHead(404).end(); return; }
    if (req.method !== 'POST') { res.writeHead(405, {Allow: 'POST'}).end(); return; }
    const mcp = createMcp(html, {getLocalProjects});
    const transport = new StreamableHTTPServerTransport({sessionIdGenerator: undefined, enableJsonResponse: true});
    res.on('close', () => { void mcp.close().catch(() => {}); });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(500, {'Content-Type': 'application/json'});
      if (!res.writableEnded) res.end(JSON.stringify({jsonrpc: '2.0', id: null, error: {code: -32603, message: 'Internal server error'}}));
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PROJECT_HUB_APP_PORT || 8787);
  const file = process.env.PROJECT_HUB_APP_ALLOWLIST;
  let getLocalProjects;
  if (file) {
    try {
      getLocalProjects = createLocalProjects({file, token: process.env.PROJECT_HUB_TOKEN, port: process.env.PROJECT_HUB_PORT});
    } catch {
      console.error('真实项目模式配置无效：请核对白名单、项目路径和本地 Agent 凭据。');
      process.exit(1);
    }
  }
  createHttpServer({getLocalProjects}).listen(port, '127.0.0.1', () => console.log(
    'Project Hub (' + (file ? 'allowlisted local' : 'demo') + ') MCP listening on http://127.0.0.1:' + port + '/mcp'));
}
