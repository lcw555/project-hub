import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
const ALLOWED_ENV=['PATH','Path','PATHEXT','SystemRoot','WINDIR','HOME','USERPROFILE','TEMP','TMP','COMSPEC','APPDATA','LOCALAPPDATA'];
const redact=s=>String(s).replace(/(gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,})/g,'[REDACTED]');
const visible=r=>({runId:r.id,projectId:r.projectId,actionId:r.actionId,pid:r.pid,
  status:r.status,startedAt:r.startedAt,exitedAt:r.exitedAt,exitCode:r.exitCode});
export class ProcessManager {
  constructor(auditFile=null) { this.runs=new Map();this.auditFile=auditFile; }
  audit(type,data={}) {if(this.auditFile) fs.appendFileSync(this.auditFile,JSON.stringify({at:new Date().toISOString(),type,...data})+'\n');}
  forProject(id) {return [...this.runs.values()].filter(r=>r.projectId===id).map(visible);}
  start(project,actionId) {
    const action=project.actions.find(a=>a.id===actionId);
    if(!action) throw Object.assign(new Error('ACTION_NOT_ALLOWED'),{status:403});
    if(this.forProject(project.id).some(r=>r.actionId===actionId && ['starting','running','stopping'].includes(r.status)))
      throw Object.assign(new Error('PROCESS_ALREADY_RUNNING'),{status:409});
    const r={id:'r_'+crypto.randomUUID(),projectId:project.id,actionId,pid:null,status:'starting',
      startedAt:new Date().toISOString(),exitedAt:null,exitCode:null,lines:[],counter:0,child:null};
    const log=(stream,chunk)=>{
      for(const text of redact(chunk).split(/\r?\n/)) {
        if(text) r.lines.push({seq:++r.counter,stream,text:text.slice(0,4000),at:new Date().toISOString()});
      }
      if(r.lines.length>500) r.lines.splice(0,r.lines.length-500);
    };
    this.runs.set(r.id,r);
    const env=Object.fromEntries(ALLOWED_ENV.filter(k=>typeof process.env[k]==='string').map(k=>[k,process.env[k]]));
    const child=spawn(process.execPath,action.args,{cwd:action.cwd,shell:false,windowsHide:true,
      detached:process.platform!=='win32',stdio:['ignore','pipe','pipe'],env});
    r.child=child;r.pid=child.pid||null;
    child.stdout?.on('data',x=>log('stdout',x.toString('utf8')));
    child.stderr?.on('data',x=>log('stderr',x.toString('utf8')));
    child.on('spawn',()=>{r.status='running';this.audit('start',{runId:r.id,projectId:r.projectId});});
    child.on('error',()=>{r.status='failed';r.exitedAt=new Date().toISOString();log('stderr','PROCESS_START_FAILED');});
    child.on('close',code=>{r.status=r.status==='failed'?'failed':'stopped';r.exitCode=code;r.exitedAt=new Date().toISOString();this.audit('close',{runId:r.id,exitCode:code});});
    return visible(r);
  }
  stop(id,projectId) {
    const r=this.runs.get(id);
    if(!r || r.projectId!==projectId) throw Object.assign(new Error('RUN_NOT_FOUND'),{status:404});
    if(!['running','starting'].includes(r.status) || !r.pid) throw Object.assign(new Error('NOT_RUNNING'),{status:409});
    r.status='stopping';this.audit('stop',{runId:id,projectId});
    if(process.platform==='win32') {
      const killer=spawn('taskkill.exe',['/PID',String(r.pid),'/T','/F'],{shell:false,windowsHide:true});
      killer.on('error',()=>r.child?.kill());
    } else {
      try{process.kill(-r.pid,'SIGTERM');}catch{r.child?.kill('SIGTERM');}
    }
    return visible(r);
  }
  logs(id,cursor=0,limit=100) {
    const r=this.runs.get(id);
    if(!r) throw Object.assign(new Error('RUN_NOT_FOUND'),{status:404});
    const entries=r.lines.filter(x=>x.seq>cursor).slice(0,Math.max(1,Math.min(500,limit)));
    return {run:visible(r),entries,nextCursor:entries.at(-1)?.seq||cursor};
  }
  shutdown() {for(const r of this.runs.values())if(['running','starting','stopping'].includes(r.status)&&r.pid){
    try{if(process.platform==='win32')spawn('taskkill.exe',['/PID',String(r.pid),'/T','/F'],{windowsHide:true}).unref();
      else process.kill(-r.pid,'SIGTERM');}catch{}
  }}
}
