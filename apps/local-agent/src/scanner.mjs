import fs from 'node:fs';
import path from 'node:path';
import {IGNORED,realDirectory,inside,idOf,actionsFor} from './security.mjs';
const MARKERS = ['package.json','Cargo.toml','pyproject.toml','pom.xml','go.mod','composer.json'];
function stackOf(dir,names) {
  const result=[];
  if (names.has('package.json')) {
    result.push('Node.js');
    try {
      if (fs.statSync(path.join(dir,'package.json')).size < 1048576) {
        const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
        const deps={...pkg.dependencies,...pkg.devDependencies};
        for (const [key,label] of [['react','React'],['vue','Vue'],['vite','Vite'],['next','Next.js']]) {
          if (deps[key]) result.push(label);
        }
      }
    } catch {}
  }
  for (const [key,label] of [['Cargo.toml','Rust'],['pyproject.toml','Python'],['pom.xml','Java'],['go.mod','Go'],['composer.json','PHP']]) {
    if (names.has(key)) result.push(label);
  }
  return result;
}
export function scanProjects(roots, actions=[], {maxDepth=3,maxProjects=250}={}) {
  const projects=[];
  const visited=new Set();
  for (const raw of roots) {
    const root=realDirectory(raw);
    const queue=[{dir:root,depth:0}];
    while(queue.length && projects.length<maxProjects && visited.size<2000) {
      const {dir,depth}=queue.shift();
      if (visited.has(dir)) continue;
      visited.add(dir);
      let entries;
      try { entries=fs.readdirSync(dir,{withFileTypes:true}); } catch {continue;}
      const names=new Set(entries.map(e=>e.name));
      if (MARKERS.some(m=>names.has(m))) {
        projects.push({id:idOf(dir),name:path.basename(dir),path:dir,stack:stackOf(dir,names),
          vcs:names.has('.git')?'git':names.has('.svn')?'svn':'unknown',
          actions:actionsFor(dir,actions)});
      }
      if(depth>=maxDepth) continue;
      for(const e of entries) {
        if (!e.isDirectory() || e.isSymbolicLink() || e.name.startsWith('.') || IGNORED.has(e.name)) continue;
        try {
          const sub=fs.realpathSync(path.join(dir,e.name));
          if(inside(root,sub) && !visited.has(sub)) queue.push({dir:sub,depth:depth+1});
        } catch {}
      }
    }
  }
  return projects.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
}
