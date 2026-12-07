import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createHttpServer } from './src/server.mjs';

const http = createHttpServer();
const client = new Client({name: 'project-hub-tests', version: '1.0.0'});
let url;
before(async () => {
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
  url = new URL('http://127.0.0.1:' + http.address().port + '/mcp');
  await client.connect(new StreamableHTTPClientTransport(url));
});
after(async () => { await client.close(); await new Promise(resolve => http.close(resolve)); });

test('MCP exposes only two read-only tools and a real HTML resource', async () => {
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ['project_hub_dashboard', 'project_hub_demo_logs']);
  for (const tool of tools) assert.equal(tool.annotations.readOnlyHint, true);
  const resource = tools[0]._meta.ui.resourceUri;
  assert.equal(tools[1]._meta.ui.resourceUri, undefined);
  assert.deepEqual(tools[1]._meta.ui.visibility, ['app']);
  const {resources} = await client.listResources();
  assert.equal(resources[0].uri, resource);
  const {contents} = await client.readResource({uri: resource});
  assert.equal(contents[0].mimeType, 'text/html;profile=mcp-app');
  assert.match(contents[0].text, /<title>Project Hub<\/title>/);
  assert.match(contents[0].text, /<script>/);
  assert.doesNotMatch(contents[0].text, /APP_SCRIPT/);
});

test('dashboard returns labeled demo statuses, without project paths or log contents', async () => {
  const result = await client.callTool({name: 'project_hub_dashboard'});
  const data = result.structuredContent;
  assert.equal(data.mode, 'demo');
  assert.deepEqual(data.projects.map(item => item.status), ['running', 'stopped']);
  assert.ok(data.projects.every(item => !('path' in item) && !('logs' in item)));
});

test('logs support populated and empty states and reject unknown project identifiers', async () => {
  const logs = id => client.callTool({name: 'project_hub_demo_logs', arguments: {projectId: id}});
  assert.equal((await logs('vite-demo')).structuredContent.logs.length, 3);
  assert.deepEqual((await logs('node-demo')).structuredContent.logs, []);
  assert.equal((await logs('../private')).isError, true);
});

test('browser origins, non-MCP routes and write tools are not exposed', async () => {
  assert.equal((await fetch(url, {method: 'POST', headers: {Origin: 'https://example.test'}})).status, 403);
  assert.equal((await fetch(new URL('/api/projects', url))).status, 404);
  assert.equal((await client.callTool({name: 'project_run'})).isError, true);
});
