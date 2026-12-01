import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {rootOf,inside,actionsFor} from '../apps/local-agent/src/security.mjs';
import {scanProjects} from '../apps/local-agent/src/scanner.mjs';
import {createApp} from '../apps/local-agent/src/server.mjs';

function fixture() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'project-hub-test-'));
  const project=path.join(dir,'demo');fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,'package.json'),JSON.stringify({name:'demo',dependencies:{react:'19.0.0'}}));
  fs.writeFileSync(path.join(project,'server.mjs'),"console.log('hello project hub');setInterval(()=>{},1000)");
  return {dir,project,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
async function waitFor(fn,ms=4000) {
  const start=Date.now();
  while(Date.now()-start<ms){if(await fn())return;await new Promise(r=>setTimeout(r,60));}
  throw Error('WAIT_TIMEOUT');
}
test('scanner recognizes project stack and only approved actions',()=>{
  const f=fixture();
  try{
    const items=scanProjects([f.dir],[{projectPath:f.project,id:'dev',name:'Test',executable:'node',args:['server.mjs']}]);
    assert.equal(items.length,1);
    assert.ok(items[0].stack.includes('React'));
    assert.equal(items[0].actions.length,1);
    assert.equal(items[0].actions[0].id,'dev');
  }finally{f.cleanup();}
});
test('security blocks broad roots and escapes',()=>{
  const f=fixture();
  try{
    assert.throws(()=>rootOf(path.parse(f.dir).root),/ROOT_TOO_BROAD/);
    assert.equal(inside(f.dir,path.resolve(f.dir,'../elsewhere')),false);
    assert.equal(actionsFor(f.project,[{projectPath:f.project,id:'evil',executable:'node',args:['-e','process.exit(0)']}]).length,0);
    assert.equal(actionsFor(f.project,[{projectPath:f.project,id:'evil',executable:'sh',args:['server.mjs']}]).length,0);
  }finally{f.cleanup();}
});
test('local API token checks, start, logs and stop',async()=>{
  const f=fixture();
  const config={roots:[f.dir],actions:[{projectPath:f.project,id:'dev',executable:'node',args:['server.mjs']}]};
  const token=crypto.randomBytes(32).toString('hex');
  const app=createApp({config,token,port:0});
  await app.listen();
  const port=app.server.address().port;
  const base='http://127.0.0.1:'+port;
  const headers={Authorization:'Bearer '+token};
  try{
    let r=await fetch(base+'/api/projects');assert.equal(r.status,401);
    r=await fetch(base+'/api/projects',{headers:{...headers,Origin:'https://evil.test'}});assert.equal(r.status,403);
    r=await fetch(base+'/api/projects',{headers});
    assert.equal(r.status,200);
    const project=(await r.json()).data.projects[0];
    assert.equal(project.name,'demo');
    const command=async(route,data)=>{
      const response=await fetch(base+route,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(data)});
      return {status:response.status,result:await response.json()};
    };
    const denied=await command('/api/projects/run',{projectId:project.id,actionId:'nope'});
    assert.equal(denied.status,403);
    const start=await command('/api/projects/run',{projectId:project.id,actionId:'dev'});
    assert.equal(start.status,202);
    const runId=start.result.data.run.runId;
    await waitFor(async()=>{
      const logs=await fetch(base+'/api/runs/'+runId+'/logs',{headers});
      return ((await logs.json()).data.entries||[]).some(x=>x.text.includes('hello project hub'));
    });
    const stop=await command('/api/runs/'+runId+'/stop',{projectId:project.id});
    assert.equal(stop.status,202);
    await waitFor(async()=>{
      const logs=await fetch(base+'/api/runs/'+runId+'/logs',{headers});
      return (await logs.json()).data.run.status==='stopped';
    });
  }finally{await app.close();f.cleanup();}
});
