import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../src/server.js';
import { addTask, resetTasks } from '../src/tasks.js';

let base = '';

before(async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => resetTasks());

const fetchFn = (path, opts) => fetch(base + path, opts);

const patch = (id, body) =>
  fetchFn(`/api/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body
  });

test('PATCH an existing task with { done: true } returns 200 and persists', async () => {
  const task = addTask('Toggle me');
  const res = await patch(task.id, JSON.stringify({ done: true }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { id: task.id, title: 'Toggle me', done: true });

  const listRes = await fetchFn('/api/tasks');
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.equal(list[0].done, true);
});

test('PATCH with { done: false } after setting it true returns 200 with done: false', async () => {
  const task = addTask('Toggle me');
  await patch(task.id, JSON.stringify({ done: true }));

  const res = await patch(task.id, JSON.stringify({ done: false }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { id: task.id, title: 'Toggle me', done: false });
});

test('PATCH an unknown id returns 404', async () => {
  const res = await patch(999, JSON.stringify({ done: true }));
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Task not found' });
});

test('PATCH with invalid JSON returns 400', async () => {
  const task = addTask('Toggle me');
  const res = await patch(task.id, '{not json');
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Body must be JSON' });
});

test('PATCH with a missing done field returns 400', async () => {
  const task = addTask('Toggle me');
  const res = await patch(task.id, JSON.stringify({}));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: '`done` must be a boolean' });
});

test('PATCH with a non-boolean done returns 400 and leaves the task unchanged', async () => {
  const task = addTask('Toggle me');

  for (const value of ['yes', 1]) {
    const res = await patch(task.id, JSON.stringify({ done: value }));
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: '`done` must be a boolean' });
  }

  const list = await (await fetchFn('/api/tasks')).json();
  assert.equal(list[0].done, false);
});

test('GET /api/tasks returns 200 with the array', async () => {
  addTask('One');
  addTask('Two');
  const res = await fetchFn('/api/tasks');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.length, 2);
  assert.equal(body[0].title, 'One');
});

test('POST /api/tasks creates a task', async () => {
  const res = await fetchFn('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'X' })
  });
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: 1, title: 'X', done: false });
});

test('POST /api/tasks with invalid JSON returns 400', async () => {
  const res = await fetchFn('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json'
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Body must be JSON' });
});

test('GET /api/health returns 200 with { status: \'ok\' }', async () => {
  const res = await fetchFn('/api/health');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('GET /api/health ignores query strings', async () => {
  const res = await fetchFn('/api/health?foo=bar');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('POST /api/health returns 405 with Allow: GET, HEAD', async () => {
  const res = await fetchFn('/api/health', { method: 'POST' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD');
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), { error: 'Method not allowed' });
});

test('HEAD /api/health returns 200 with an empty body', async () => {
  const res = await fetchFn('/api/health', { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(await res.text(), '');
});

test('GET /api/health/ (trailing slash) returns 404', async () => {
  const res = await fetchFn('/api/health/');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});