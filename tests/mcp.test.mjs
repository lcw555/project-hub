import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createApp} from '../apps/local-agent/src/server.mjs';

test('MCP STDIO initialize and tools list',async()=>{
  const app=createApp({token:crypto.randomBytes(32).toString('hex'),port:0});
  const address=await app.listen();
  const here=path.dirname(fileURLToPath(import.meta.url));
  const file=path.resolve(here,'../apps/mcp-server/src/index.mjs');
  const child=spawn(process.execPath,[file],{env:{...process.env,PROJECT_HUB_TOKEN:'x'.repeat(32),PROJECT_HUB_PORT:String(address.port)},
    stdio:['pipe','pipe','pipe']});
  let data='',pending=[];
  const read=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('MCP_TIMEOUT')),4000);
    pending.push(line=>{clearTimeout(timer);resolve(JSON.parse(line));});
  });
  child.stdout.on('data',chunk=>{
    data+=chunk.toString();
    while(data.includes('\n')){
      const idx=data.indexOf('\n'),line=data.slice(0,idx);data=data.slice(idx+1);
      pending.shift()?.(line);
    }
  });
  try{
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}})+'\n');
    const init=await read();
    assert.equal(init.result.serverInfo.name,'project-hub');
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list',params:{}})+'\n');
    const result=await read();
    assert.equal(result.result.tools.length,5);
    assert.ok(result.result.tools.some(t=>t.name==='project_run'));
  }finally{child.kill();await app.close();}
});
