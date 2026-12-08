import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, parse, relative } from 'node:path';
import { randomUUID } from 'node:crypto';

const stacks = new Set(['Node.js', 'React', 'Vue', 'Vite', 'Next.js', 'Rust', 'Python', 'Java', 'Go', 'PHP']);

export function createLocalProjects({file, token, port = 4317}) {
  if (typeof token !== 'string' || token.length < 16) throw new Error('缺少本地 Agent 凭据');
  const localPort = Number(port);
  if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535) throw new Error('无效的本地 Agent 端口');
  if (!isAbsolute(file) || statSync(file).size > 32_768) throw new Error('项目白名单必须是本机绝对路径，最大 32 KiB');
  const data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (!Array.isArray(data.projects) || data.projects.length < 1 || data.projects.length > 20) throw new Error('白名单须包含 1 至 20 个项目');
  const allowlist = new Map();
  for (const item of data.projects) {
    if (typeof item?.path !== 'string' || !isAbsolute(item.path) || typeof item.label !== 'string' ||
        !/^[\p{L}\p{N}\p{M} ._()-]{1,64}$/u.test(item.label) || !item.label.trim()) {
      throw new Error('每个项目必须有绝对路径和不含特殊符号的展示名称');
    }
    const dir = realpathSync.native(item.path);
    if (!relative(parse(dir).root, dir) || !statSync(dir).isDirectory() || allowlist.has(dir)) throw new Error('无效或重复的项目目录');
    allowlist.set(dir, {id: randomUUID(), name: item.label.trim()});
  }
  return async () => {
    const response = await fetch('http://127.0.0.1:' + localPort + '/api/projects', {
      headers: {Authorization: 'Bearer ' + token},
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error('Local Agent unavailable');
    const json = await response.json();
    if (!json.ok || !Array.isArray(json.data?.projects)) throw new Error('Invalid Local Agent response');
    const projects = [];
    const sent = new Set();
    for (const item of json.data.projects) {
      const project = allowlist.get(item.path);
      if (!project || sent.has(project.id)) continue;
      sent.add(project.id);
      projects.push({
        ...project,
        stack: (Array.isArray(item.stack) ? item.stack.filter(label => stacks.has(label)) : []).join(' · ') || '未识别',
        status: item.status === 'running' ? 'running' : 'unmanaged',
        description: '已授权的本机项目',
      });
    }
    return {mode: 'local', projects};
  };
}
