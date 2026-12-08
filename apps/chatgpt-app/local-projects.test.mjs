import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../local-agent/src/server.mjs';
import { createHttpServer } from './src/server.mjs';
import { createLocalProjects } from './src/local-projects.mjs';

const token = 'integration-test-not-a-real-secret';
const checkout = fileURLToPath(new URL('../../', import.meta.url));
const client = new Client({name: 'real-project-tests', version: '1.0.0'});
let scratch, file, local, mcp;
before(async () => {
  scratch = await mkdtemp(join(tmpdir(), 'ph-allowlist-'));
  const other = join(scratch, 'PRIVATE-DECOY');
  await mkdir(other);
  await writeFile(join(other, 'package.json'), '{"dependencies":{"react":"*"}}');
  file = join(scratch, 'allow.json');
  await writeFile(file, JSON.stringify({projects:[{path:checkout,label:'Project Hub 实际仓库'}]}));
  local = createApp({config:{roots:[checkout, other],actions:[]}, token, port:0});
  const {port} = await local.listen();
  const snapshot = await (await fetch('http://127.0.0.1:'+port+'/api/projects',{headers:{Authorization:'Bearer '+token}})).json();
  assert.ok(snapshot.data.projects.some(item => item.name === 'PRIVATE-DECOY'));
  mcp = createHttpServer({getLocalProjects:createLocalProjects({file,token,port})});
  await new Promise(resolve => mcp.listen(0,'127.0.0.1',resolve));
  await client.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:'+mcp.address().port+'/mcp')));
});
after(async () => {
  await client.close();
  if (mcp) await new Promise(resolve => mcp.close(resolve));
  if (local) await local.close();
  if (scratch) await rm(scratch,{recursive:true,force:true});
});

test('serves the actual checked-out Project Hub repo through the Agent without leaking other projects', async () => {
  const result = await client.callTool({name:'project_hub_dashboard'});
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.mode,'local');
  assert.equal(result.structuredContent.projects.length,1);
  const item = result.structuredContent.projects[0];
  assert.deepEqual(Object.keys(item).sort(), ['description','id','name','stack','status']);
  assert.equal(item.name,'Project Hub 实际仓库');
  assert.equal(item.stack,'Node.js');
  assert.equal(item.status,'unmanaged');
  const body = JSON.stringify(result);
  for (const value of [checkout, scratch, token, 'PRIVATE-DECOY']) assert.ok(!body.includes(value));
  assert.deepEqual((await client.listTools()).tools.map(tool=>tool.name),['project_hub_dashboard']);
  for (const name of ['project_hub_demo_logs','project_run','project_stop']) assert.equal((await client.callTool({name})).isError,true);
});

test('invalid tokens or unsafe allowlists fail without a demo fallback', async () => {
  const wrong = createLocalProjects({file,token:'incorrect-but-long-enough',port:local.server.address().port});
  await assert.rejects(wrong, {message:'Local Agent unavailable'});
  assert.throws(() => createLocalProjects({file:'relative.json',token,port:4317}));
  assert.throws(() => createLocalProjects({file,token,port:'http://external.test'}));
  const invalid = join(scratch,'invalid.json');
  await writeFile(invalid,JSON.stringify({projects:[{path:checkout,label:'<script>'}]}));
  assert.throws(() => createLocalProjects({file:invalid,token,port:4317}));
});
