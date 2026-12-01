import {useCallback,useEffect,useMemo,useState} from 'react';

type Action={id:string;name:string;args:string[];cwd:string;executable:string};
type Run={runId:string;projectId:string;actionId:string;pid:number|null;status:string;startedAt:string;exitedAt:string|null;exitCode:number|null};
type Project={id:string;name:string;path:string;stack:string[];vcs:string;actions:Action[];runs:Run[];status:string};
type Entry={seq:number;stream:string;text:string;at:string};
type Envelope<T>={ok:boolean;data:T;error?:string};
const api='http://127.0.0.1:4317';
function latest(project:Project) {
  return [...project.runs].reverse().find(r=>['starting','running','stopping'].includes(r.status)) || project.runs.at(-1);
}
export default function App() {
  const [token,setToken]=useState(()=>sessionStorage.getItem('project-hub-token')||'');
  const [draft,setDraft]=useState('');
  const [projects,setProjects]=useState<Project[]>([]);
  const [roots,setRoots]=useState<string[]>([]);
  const [selected,setSelected]=useState<string>('');
  const [logs,setLogs]=useState<Entry[]>([]);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('all');
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [status,setStatus]=useState('连接中');
  const call=useCallback(async<T,>(route:string,opts:RequestInit={}):Promise<T>=>{
    const response=await fetch(api+route,{...opts,headers:{
      Authorization:'Bearer '+token,...(opts.body?{'Content-Type':'application/json'}:{}),...opts.headers
    }});
    const data:Envelope<T>=await response.json();
    if(!response.ok||!data.ok)throw Error(data.error||'HTTP_'+response.status);
    return data.data;
  },[token]);
  const reload=useCallback(async()=>{
    if(!token)return;
    try{
      const data=await call<{projects:Project[];roots:string[]}>('/api/projects');
      setProjects(data.projects);setRoots(data.roots);setStatus('已连接');setError('');
    }catch(e){setStatus('连接失败');setError(e instanceof Error?e.message:String(e));}
  },[token,call]);
  useEffect(()=>{
    if(!token)return;
    void reload();
    const interval=setInterval(()=>void reload(),3000);
    return ()=>clearInterval(interval);
  },[token,reload]);
  const chosen=projects.find(p=>p.id===selected);
  const run=chosen?latest(chosen):undefined;
  const runId=run?.runId||'';
  useEffect(()=>{
    if(!runId||!token){setLogs([]);return;}
    let active=true;
    const update=async()=>{
      try{
        const data=await call<{entries:Entry[]}>('/api/runs/'+runId+'/logs?limit=300');
        if(active)setLogs(data.entries);
      }catch{}
    };
    void update();
    const interval=setInterval(()=>void update(),1700);
    return ()=>{active=false;clearInterval(interval);};
  },[runId,token,call]);
  const filtered=useMemo(()=>projects.filter(p=>{
    const match=(p.name+' '+p.path+' '+p.stack.join(' ')).toLowerCase().includes(search.toLowerCase());
    return match&&(filter==='all'||(filter==='running'?p.status==='running':p.status!=='running'));
  }),[projects,search,filter]);
  const running=projects.filter(p=>p.status==='running').length;
  const perform=async(project:Project,actionId?:string)=>{
    const active=latest(project);
    const stop=!!active&&['running','starting'].includes(active.status);
    if(!window.confirm(stop?'停止项目 '+project.name+'？':'启动已授权动作 '+project.name+' / '+actionId+'？'))return;
    setBusy(project.id);
    try{
      if(stop&&active)await call('/api/runs/'+active.runId+'/stop',{method:'POST',body:JSON.stringify({projectId:project.id})});
      else await call('/api/projects/run',{method:'POST',body:JSON.stringify({projectId:project.id,actionId})});
      await reload();
      setSelected(project.id);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy('');}
  };
  if(!token)return <main className="login">
    <div className="login-card">
      <div className="wordmark">◈ Project Hub</div>
      <h1>连接本地项目工作台</h1>
      <p>本地预览版。先执行 npm run dev:agent，再读取 .local/agent-token。密钥不会提交到 GitHub。</p>
      <label htmlFor="token">本机 Agent 密钥</label>
      <input id="token" type="password" value={draft} onChange={e=>setDraft(e.target.value)}
        placeholder="输入 .local/agent-token 内容" onKeyDown={e=>{if(e.key==='Enter'&&draft.length>=16){sessionStorage.setItem('project-hub-token',draft);setToken(draft);}}}/>
      <button className="primary" disabled={draft.length<16} onClick={()=>{sessionStorage.setItem('project-hub-token',draft);setToken(draft);}}>连接 Agent</button>
    </div>
  </main>;
  return <div className="layout">
    <aside className="sidebar">
      <h2>◈ Project Hub</h2>
      <p className="muted">开发工作空间</p>
      <div className="side-link">▦ 所有项目 <strong>{projects.length}</strong></div>
      <div className="side-heading">已授权目录</div>
      {roots.length?roots.map(r=><div key={r} className="root" title={r}>📁 {r}</div>):<p className="muted">尚未配置目录</p>}
      <div className="side-footer"><span className="dot"/> Agent {status}<button onClick={()=>{sessionStorage.removeItem('project-hub-token');setToken('');setProjects([]);}}>断开连接</button></div>
    </aside>
    <main className="main">
      <div className="topline"><span>工作空间 / 所有项目</span><span className="hint">LOCAL PREVIEW · v0.1</span></div>
      <header className="heading"><div><h1>项目管理</h1><p>统一查看本地项目并控制预先批准的运行任务</p></div>
        <button onClick={()=>void reload()}>↻ 刷新</button></header>
      <div className="stats"><div><small>已发现项目</small><strong>{projects.length}</strong></div><div><small>运行中</small><strong>{running}</strong></div><div><small>授权目录</small><strong>{roots.length}</strong></div></div>
      <div className="toolbar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="搜索名称、路径或技术栈..."/>
        <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">全部状态</option><option value="running">运行中</option><option value="stopped">未运行</option></select></div>
      {error&&<div className="error">⚠ {error}</div>}
      <div className="grid">{filtered.map(p=>{
        const active=latest(p);const canStop=!!active&&['running','starting'].includes(active.status);
        return <article key={p.id} className={'project '+(selected===p.id?'chosen':'')}>
          <div className="cardtop"><div className="project-icon">⌘</div><span className={p.status==='running'?'running':'stopped'}>{p.status==='running'?'● 运行中':'○ 未运行'}</span></div>
          <h3>{p.name}</h3><p className="path" title={p.path}>{p.path}</p>
          <div className="tags">{p.stack.map(tag=><span key={tag}>{tag}</span>)}<span>{p.vcs}</span></div>
          <footer><button onClick={()=>setSelected(selected===p.id?'':p.id)}>详情 / 日志</button>
            {canStop?<button className="danger" disabled={busy===p.id} onClick={()=>void perform(p)}>■ 停止</button>:
            p.actions[0]?<button className="primary" disabled={busy===p.id} onClick={()=>void perform(p,p.actions[0].id)}>▶ 启动</button>:<button disabled title="先在本地配置动作">未配置动作</button>}
          </footer>
        </article>;
      })}</div>
      {chosen&&<section className="detail">
        <div className="detailhead"><div><h2>{chosen.name}</h2><p className="path">{chosen.path}</p></div><button onClick={()=>setSelected('')}>关闭 ×</button></div>
        <h3>已授权动作</h3><div className="actions">{chosen.actions.length?chosen.actions.map(a=><div key={a.id}>
          <span>{a.name} · node {a.args.join(' ')}</span><button disabled={busy===chosen.id} onClick={()=>void perform(chosen,a.id)}>运行</button>
        </div>):<p className="muted">此项目没有预授权启动动作，请编辑 .local/config.json。</p>}</div>
        <h3>日志 {run?('· '+run.status+' · PID '+(run.pid||'-')):''}</h3>
        <pre className="logs">{logs.length?logs.map(l=><div key={l.seq} className={l.stream==='stderr'?'stderr':''}>[{l.stream}] {l.text}</div>):'暂无运行日志'}</pre>
      </section>}
      {!filtered.length&&<p className="empty">未找到符合条件的项目。检查本机授权目录或搜索条件。</p>}
    </main>
  </div>;
}
