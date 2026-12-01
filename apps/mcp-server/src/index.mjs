/** Local-only MCP STDIO adapter for Codex. Not the ChatGPT Apps UI transport. */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath} from 'node:url';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const token=process.env.PROJECT_HUB_TOKEN||(()=>{
  try{return fs.readFileSync(path.join(repo,'.local','agent-token'),'utf8').trim()}catch{return ''}
})();
const base='http://127.0.0.1:'+(process.env.PROJECT_HUB_PORT||4317);
const schema=(properties={},required=[])=>({type:'object',additionalProperties:false,properties,required});
const text={type:'string'};
const tools=[
  {name:'projects_list',description:'List authorized local projects.',inputSchema:schema(),annotations:{readOnlyHint:true}},
  {name:'project_inspect',description:'Inspect project and approved actions.',inputSchema:schema({projectId:text},['projectId']),annotations:{readOnlyHint:true}},
  {name:'project_run',description:'Start a locally preapproved action.',inputSchema:schema({projectId:text,actionId:text},['projectId','actionId'])},
  {name:'project_stop',description:'Stop a managed local run.',inputSchema:schema({runId:text,projectId:text},['runId','projectId'])},
  {name:'project_logs',description:'Read logs from a managed run.',inputSchema:schema({runId:text,cursor:{type:'integer'},limit:{type:'integer'}},['runId']),annotations:{readOnlyHint:true}}
];
async function agent(method,url,body){
  if(!token)throw Error('AGENT_TOKEN_MISSING');
  const response=await fetch(base+url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
  const result=await response.json();
  if(!response.ok||!result.ok)throw Error(result.error||'AGENT_ERROR');
  return result.data;
}
async function call(name,args={}){
  switch(name){
    case 'projects_list': return agent('GET','/api/projects');
    case 'project_inspect':return agent('GET','/api/projects/'+encodeURIComponent(args.projectId));
    case 'project_run':return agent('POST','/api/projects/run',{projectId:args.projectId,actionId:args.actionId});
    case 'project_stop':return agent('POST','/api/runs/'+encodeURIComponent(args.runId)+'/stop',{projectId:args.projectId});
    case 'project_logs':return agent('GET','/api/runs/'+encodeURIComponent(args.runId)+'/logs?cursor='+encodeURIComponent(args.cursor||0)+'&limit='+encodeURIComponent(args.limit||100));
    default:throw Error('TOOL_NOT_FOUND');
  }
}
const send=value=>process.stdout.write(JSON.stringify(value)+'\n');
const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
rl.on('line',async line=>{
  let req;
  try{req=JSON.parse(line)}catch{return}
  if(!req||req.jsonrpc!=='2.0'||typeof req.method!=='string'||req.id===undefined)return;
  try{
    let result;
    if(req.method==='initialize')result={protocolVersion:req.params?.protocolVersion||'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'project-hub',version:'0.1.0'}};
    else if(req.method==='tools/list')result={tools};
    else if(req.method==='ping')result={};
    else if(req.method==='tools/call'){
      const data=await call(req.params?.name,req.params?.arguments||{});
      result={content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data};
    }else throw Error('METHOD_NOT_FOUND');
    send({jsonrpc:'2.0',id:req.id,result});
  }catch(e){
    if(req.method==='tools/call')send({jsonrpc:'2.0',id:req.id,result:{isError:true,content:[{type:'text',text:String(e.message)}]}});
    else send({jsonrpc:'2.0',id:req.id,error:{code:-32601,message:String(e.message)}});
  }
});
