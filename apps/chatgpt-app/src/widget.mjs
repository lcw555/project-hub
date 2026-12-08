import { App } from '@modelcontextprotocol/ext-apps';

const app = new App({name: 'Project Hub', version: '0.1.0'});
const cards = document.querySelector('#cards');
const notice = document.querySelector('#notice');
const count = document.querySelector('#count');
const logPanel = document.querySelector('#logs');
const logHeading = document.querySelector('#log-heading');
const logBody = document.querySelector('#log-body');
let selection = 0;

function append(parent, tag, value, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  parent.append(element);
  return element;
}

async function showLogs(project, button) {
  const request = ++selection;
  for (const other of cards.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
  logPanel.hidden = false;
  logHeading.textContent = project.name + ' · 演示日志';
  logBody.textContent = '正在读取…';
  try {
    const result = await app.callServerTool({name: 'project_hub_demo_logs', arguments: {projectId: project.id}});
    if (request !== selection) return;
    const data = result.structuredContent;
    if (result.isError || data?.projectId !== project.id || !Array.isArray(data.logs)) throw new Error('Invalid log result');
    logBody.textContent = data.logs.map(line => [line.time, line.stream, line.message].join('  ')).join('\n') || '暂无日志';
  } catch {
    if (request === selection) logBody.textContent = '未能读取日志，请重试。';
  }
}

app.ontoolresult = result => {
  ++selection;
  cards.replaceChildren();
  logPanel.hidden = true;
  const data = result.structuredContent;
  const local = data?.mode === 'local';
  document.querySelector('#mode').textContent = local ? '本机 · 只读' : '演示 · 只读';
  document.querySelector('#intro').textContent = local
    ? '仅显示已授权的项目，不读取源码或真实日志。'
    : '在对话里查看样例项目的状态与日志。不读取本机项目。';
  const items = data?.projects;
  if (!Array.isArray(items) || !items.length) {
    count.textContent = '';
    notice.textContent = data?.unavailable ? '本地项目服务不可用，请检查本机 Agent。' : result.isError ? '项目读取失败。' : local ? '没有找到已登记且已授权的项目。' : '暂无项目。';
    return;
  }
  const running = items.filter(item => item.status === 'running').length;
  count.textContent = items.length + ' 个项目 · ' + running + ' 个运行中';
  notice.textContent = local ? '运行状态只反映 Project Hub 管理的进程。' : '当前为演示数据，未连接本机 Agent。';
  for (const project of items) {
    const card = append(cards, 'article', undefined, 'card');
    const header = append(card, 'div', undefined, 'card-head');
    append(header, 'h2', project.name);
    const active = project.status === 'running';
    append(header, 'span', active ? '运行中' : local ? '无托管运行' : '已停止', active ? 'state running' : 'state');
    append(card, 'p', project.stack + ' · ' + project.description, 'detail');
    if (local) continue;
    const button = append(card, 'button', '查看日志 (' + project.logCount + ')');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', '查看 ' + project.name + ' 日志');
    button.addEventListener('click', () => void showLogs(project, button));
  }
};

if (window.parent === window) notice.textContent = '请从 ChatGPT 或兼容的 MCP Apps 宿主打开此面板。';
else app.connect().catch(() => { notice.textContent = '未能连接 MCP Apps 宿主。'; });
