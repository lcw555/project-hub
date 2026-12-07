// Synthetic data only. This app deliberately cannot read the Local Agent or host filesystem.
const demo = [
  { id: 'vite-demo', name: 'Vite Demo', stack: 'React · Vite', status: 'running', description: '前端开发服务', logs: [
    { time: '10:24:01', stream: 'stdout', message: '启动演示项目' },
    { time: '10:24:02', stream: 'stdout', message: 'Vite 已就绪 · 127.0.0.1:44711' },
    { time: '10:24:04', stream: 'stdout', message: 'GET / → 200' },
  ] },
  { id: 'node-demo', name: 'Node API Demo', stack: 'Node.js', status: 'stopped', description: 'API 开发服务', logs: [] },
];

export const listProjects = () => ({
  mode: 'demo',
  projects: demo.map(({logs, ...project}) => ({...project, logCount: logs.length})),
});

export const readLogs = projectId => {
  const project = demo.find(item => item.id === projectId);
  return project ? {mode: 'demo', projectId, logs: project.logs} : null;
};
