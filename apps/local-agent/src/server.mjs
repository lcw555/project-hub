import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {rootOf} from './security.mjs';
import {scanProjects} from './scanner.mjs';
import {ProcessManager} from './process-manager.mjs';

const HOME=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const LOCAL=path.join(HOME,'.local');
export function loadConfig(file=process.env.PROJECT_HUB_CONFIG_FILE||path.join(LOCAL,'config.json')) {
  if(!fs.existsSync(file))return {roots:[],actions:[]};
  const input=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  if(!Array.isArray(input.roots)||!Array.isArray(input.actions))throw Error('INVALID_CONFIG');
  return {roots:input.roots.map(rootOf),actions:input.actions};
}
export function getToken() {
  if(process.env.PROJECT_HUB_TOKEN) return process.env.PROJECT_HUB_TOKEN;
  fs.mkdirSync(LOCAL,{recursive:true});
  const file=path.join(LOCAL,'agent-token');
  if(!fs.existsSync(file))fs.writeFileSync(file,crypto.randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});
  return fs.readFileSync(file,'utf8').trim();
}
function reply(res,status,payload,origin) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',...(origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})});
  res.end(JSON.stringify(payload));
}
function readBody(req) {
  return new Promise((resolve,reject)=>{
    if(!String(req.headers['content-type']||'').startsWith('application/json'))return reject(Object.assign(Error('JSON_REQUIRED'),{status:415}));
    let data='',size=0;
    req.on('data',b=>{size+=b.length;if(size>8192){reject(Object.assign(Error('BODY_TOO_LARGE'),{status:413}));req.destroy();}else data+=b.toString();});
    req.on('end',()=>{try{resolve(JSON.parse(data))}catch{reject(Object.assign(Error('INVALID_JSON'),{status:400}))}});
    req.on('error',reject);
  });
}
export function createApp({config={roots:[],actions:[]},token,port=4317,auditFile=null}={}) {
  if(!token||token.length<16)throw Error('TOKEN_REQUIRED');
  const roots=config.roots.map(rootOf),manager=new ProcessManager(auditFile);
  const getProjects=()=>scanProjects(roots,config.actions).map(p=>{
    const runs=manager.forProject(p.id);
    return {...p,runs,status:runs.some(r=>['starting','running','stopping'].includes(r.status))?'running':'stopped'};
  });
  const server=http.createServer(async(req,res)=>{
    const port=server.address()?.port||4317;
    if(!['localhost:'+port,'127.0.0.1:'+port].includes(String(req.headers.host||'')))
      return reply(res,403,{ok:false,error:'HOST_NOT_ALLOWED'});
    const origin=req.headers.origin;
    const allowed=new Set(['http://127.0.0.1:5173','http://localhost:5173']);
    if(origin&&!allowed.has(origin))return reply(res,403,{ok:false,error:'ORIGIN_NOT_ALLOWED'});
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'Access-Control-Allow-Origin':origin||'','Access-Control-Allow-Methods':'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers':'Authorization,Content-Type','Vary':'Origin'});return res.end();
    }
    let url;
    try{url=new URL(req.url,'http://127.0.0.1');}catch{return reply(res,400,{ok:false,error:'BAD_URL'},origin);}
    if(req.method==='GET'&&url.pathname==='/api/health')return reply(res,200,{ok:true,data:{status:'ready'}},origin);
    const auth=String(req.headers.authorization||'').replace(/^Bearer /i,'');
    const hash=s=>crypto.createHash('sha256').update(s).digest();
    if(!auth||!crypto.timingSafeEqual(hash(auth),hash(token)))return reply(res,401,{ok:false,error:'UNAUTHORIZED'},origin);
    try{
      if(req.method==='GET'&&url.pathname==='/api/projects')
        return reply(res,200,{ok:true,data:{projects:getProjects(),roots}},origin);
      const detail=url.pathname.match(/^\/api\/projects\/(p_[a-f0-9]{18})$/);
      if(req.method==='GET'&&detail){
        const project=getProjects().find(p=>p.id===detail[1]);
        if(!project)throw Object.assign(Error('PROJECT_NOT_FOUND'),{status:404});
        return reply(res,200,{ok:true,data:{project}},origin);
      }
      if(req.method==='POST'&&url.pathname==='/api/projects/run'){
        const data=await readBody(req);
        if(typeof data.projectId!=='string'||typeof data.actionId!=='string')throw Object.assign(Error('INVALID_ARGUMENT'),{status:400});
        const project=getProjects().find(p=>p.id===data.projectId);
        if(!project)throw Object.assign(Error('PROJECT_NOT_FOUND'),{status:404});
        return reply(res,202,{ok:true,data:{run:manager.start(project,data.actionId)}},origin);
      }
      const stop=url.pathname.match(/^\/api\/runs\/(r_[0-9a-f-]{36})\/stop$/);
      if(req.method==='POST'&&stop){
        const data=await readBody(req);
        if(typeof data.projectId!=='string')throw Object.assign(Error('INVALID_ARGUMENT'),{status:400});
        return reply(res,202,{ok:true,data:{run:manager.stop(stop[1],data.projectId)}},origin);
      }
      const logs=url.pathname.match(/^\/api\/runs\/(r_[0-9a-f-]{36})\/logs$/);
      if(req.method==='GET'&&logs){
        const cursor=Number(url.searchParams.get('cursor')||0),limit=Number(url.searchParams.get('limit')||100);
        if(!Number.isSafeInteger(cursor)||cursor<0||!Number.isSafeInteger(limit)||limit<1)
          throw Object.assign(Error('INVALID_ARGUMENT'),{status:400});
        return reply(res,200,{ok:true,data:manager.logs(logs[1],cursor,limit)},origin);
      }
      return reply(res,404,{ok:false,error:'NOT_FOUND'},origin);
    }catch(e){
      manager.audit('api_error',{error:String(e.message)});
      return reply(res,e.status||500,{ok:false,error:e.status?e.message:'INTERNAL_ERROR'},origin);
    }
  });
  return {server,manager,listen:()=>new Promise(resolve=>server.listen(port,'127.0.0.1',()=>resolve(server.address()))),
    close:()=>new Promise(resolve=>{manager.shutdown();server.close(resolve);})};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const config=loadConfig();
  const app=createApp({config,token:getToken(),port:Number(process.env.PROJECT_HUB_PORT||4317),
    auditFile:path.join(LOCAL,'audit.jsonl')});
  await app.listen();
  console.log('Project Hub Local Agent listening at http://127.0.0.1:'+app.server.address().port);
  console.log('Token is stored in .local/agent-token; do not upload it.');
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>app.close().then(()=>process.exit(0)));
}
