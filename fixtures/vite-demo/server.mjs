import http from 'node:http';
const port=Number(process.env.PROJECT_HUB_FIXTURE_PORT||44711);
const server=http.createServer((_req,res)=>{res.writeHead(200,{'Content-Type':'text/plain'});res.end('Project Hub fixture OK');});
server.listen(port,'127.0.0.1',()=>console.log('Project Hub fixture running on 127.0.0.1:'+port));
process.on('SIGTERM',()=>server.close());
