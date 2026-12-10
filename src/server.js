import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { addTask, listTasks, setTaskDone } from './tasks.js';

const port = Number(process.env.PORT) || 3000;
const page = new URL('../public/index.html', import.meta.url);
const appScript = new URL('../public/app.js', import.meta.url);

function sendJson(res, status, body, headers = {}, headOnly = false) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(headOnly ? undefined : JSON.stringify(body));
}

export const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(await readFile(page));
    return;
  }
  if (req.method === 'GET' && req.url === '/app.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(await readFile(appScript));
    return;
  }
  if (req.method === 'GET' && req.url === '/api/tasks') {
    sendJson(res, 200, listTasks());
    return;
  }
  if (req.method === 'POST' && req.url === '/api/tasks') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    try {
      const { title } = JSON.parse(raw || '{}');
      sendJson(res, 201, addTask(title));
    } catch {
      sendJson(res, 400, { error: 'Body must be JSON' });
    }
    return;
  }
  const match = req.method === 'PATCH' && req.url.match(/^\/api\/tasks\/(\d+)$/);
  if (match) {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      sendJson(res, 400, { error: 'Body must be JSON' });
      return;
    }
    if (body === null || typeof body !== 'object' || typeof body.done !== 'boolean') {
      sendJson(res, 400, { error: '`done` must be a boolean' });
      return;
    }
    const task = setTaskDone(Number(match[1]), body.done);
    if (!task) {
      sendJson(res, 404, { error: 'Task not found' });
      return;
    }
    sendJson(res, 200, task);
    return;
  }
  if (req.url.split('?')[0] === '/api/health') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      sendJson(res, 200, { status: 'ok' }, {}, req.method === 'HEAD');
    } else {
      sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    }
    return;
  }
  sendJson(res, 404, { error: 'Not found' });
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(port, () => console.log(`Practice app on http://localhost:${port}`));
}
