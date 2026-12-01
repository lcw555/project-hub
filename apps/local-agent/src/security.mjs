import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const IGNORED = new Set(['.git','.svn','node_modules','.next','.nuxt','dist','build','target','venv','.venv','.turbo']);

export function realDirectory(dir) {
  if (typeof dir !== 'string' || !dir) throw new Error('INVALID_DIRECTORY');
  const resolved = fs.realpathSync(dir);
  if (!fs.statSync(resolved).isDirectory()) throw new Error('NOT_DIRECTORY');
  return resolved;
}
export function inside(root, target) {
  const diff = path.relative(root, target);
  return diff === '' || (diff !== '..' && !diff.startsWith('..' + path.sep) && !path.isAbsolute(diff));
}
export function rootOf(dir) {
  const real = realDirectory(dir);
  if (real === path.parse(real).root) throw new Error('ROOT_TOO_BROAD');
  return real;
}
export function idOf(dir) {
  return 'p_' + crypto.createHash('sha256').update(process.platform === 'win32' ? dir.toLowerCase() : dir).digest('hex').slice(0,18);
}
export function actionsFor(projectPath, actions) {
  const result = [];
  for (const action of actions) {
    if (!action || typeof action.projectPath !== 'string' || action.executable !== 'node') continue;
    let project;
    try { project = realDirectory(action.projectPath); } catch { continue; }
    if (project !== projectPath || !/^[a-z0-9_-]{1,40}$/.test(action.id || '')) continue;
    if (!Array.isArray(action.args) || !action.args.length || action.args.length > 20) continue;
    if (!action.args.every(x => typeof x === 'string' && x.length <= 1024 && !/[\0\r\n]/.test(x))) continue;
    const script = action.args[0];
    if (script.startsWith('-') || !/\.(js|mjs|cjs)$/.test(script)) continue;
    let cwd, scriptPath;
    try {
      cwd = realDirectory(path.resolve(projectPath, action.workingDirectory || '.'));
      scriptPath = fs.realpathSync(path.resolve(projectPath,script));
      if (!inside(projectPath,cwd) || !inside(projectPath,scriptPath) || !fs.statSync(scriptPath).isFile()) continue;
    } catch { continue; }
    if (result.some(x=>x.id===action.id)) continue;
    result.push({id:action.id,name:String(action.name||action.id).slice(0,80),
      executable:'node',args:action.args,cwd});
  }
  return result;
}
