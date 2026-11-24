import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../src/server.js';
import { addTask, resetTasks } from '../src/tasks.js';
import { formatTaskCount, initTaskApp } from '../public/app.js';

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

function makeDom() {
  const listeners = {};
  const elements = {};
  const make = (id) => {
    const el = {
      id,
      textContent: '',
      value: '',
      children: [],
      replaceChildren(...nodes) {
        this.children = nodes;
      },
      addEventListener(type, fn) {
        listeners[type] = fn;
      },
      reset() {
        this.value = '';
      }
    };
    elements[id] = el;
    return el;
  };
  for (const id of ['task-form', 'message', 'tasks', 'task-count', 'title']) make(id);
  return {
    doc: {
      getElementById: (id) => elements[id] ?? null,
      createElement: () => ({ textContent: '' })
    },
    elements,
    listeners
  };
}

function dom() {
  const { doc, elements, listeners } = makeDom();
  return { doc, elements, listeners };
}

test('formatTaskCount renders singular and plural', () => {
  assert.equal(formatTaskCount(0), '0 tasks');
  assert.equal(formatTaskCount(1), '1 task');
  assert.equal(formatTaskCount(2), '2 tasks');
  assert.equal(formatTaskCount(5), '5 tasks');
});

test('count is 0 tasks when the store is empty', async () => {
  const { doc, elements } = dom();
  await initTaskApp(doc, fetchFn);
  assert.equal(elements['task-count'].textContent, '0 tasks');
  assert.equal(elements.tasks.children.length, 0);
});

test('count is 1 task with a single task', async () => {
  addTask('Only one');
  const { doc, elements } = dom();
  await initTaskApp(doc, fetchFn);
  assert.equal(elements['task-count'].textContent, '1 task');
});

test('count matches the list for N tasks', async () => {
  addTask('One');
  addTask('Two');
  addTask('Three');
  const { doc, elements } = dom();
  await initTaskApp(doc, fetchFn);
  assert.equal(elements['task-count'].textContent, '3 tasks');
  assert.equal(elements.tasks.children.length, 3);
});

test('count updates after a task is added without re-initializing', async () => {
  addTask('First');
  const { doc, elements, listeners } = dom();
  await initTaskApp(doc, fetchFn);
  assert.equal(elements['task-count'].textContent, '1 task');

  elements.title.value = 'New';
  await listeners.submit({ preventDefault() {} });

  assert.equal(elements['task-count'].textContent, '2 tasks');
  assert.equal(elements.tasks.children.length, 2);
  assert.equal(elements.message.textContent, 'Task added');
});

test('page puts the count above the list and loads the app module', async () => {
  const res = await fetchFn('/');
  assert.equal(res.status, 200);
  const html = await res.text();
  const countAt = html.indexOf('id="task-count"');
  const listAt = html.indexOf('id="tasks"');
  assert.notEqual(countAt, -1);
  assert.notEqual(listAt, -1);
  assert.ok(countAt < listAt, 'task-count should appear before the task list');
  assert.ok(html.includes('src="/app.js"'));
});

test('serves app.js as JavaScript', async () => {
  const res = await fetchFn('/app.js');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
  const body = await res.text();
  assert.ok(body.includes('formatTaskCount'));
});
