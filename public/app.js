export function formatTaskCount(n) {
  return `${n} ${n === 1 ? 'task' : 'tasks'}`;
}

export function initTaskApp(doc, fetchFn) {
  const form = doc.getElementById('task-form');
  const message = doc.getElementById('message');
  const list = doc.getElementById('tasks');
  const count = doc.getElementById('task-count');

  async function refresh() {
    const tasks = await (await fetchFn('/api/tasks')).json();
    const items = tasks.map((task) => {
      const item = doc.createElement('li');
      item.textContent = task.title;
      return item;
    });
    list.replaceChildren(...items);
    count.textContent = formatTaskCount(tasks.length);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = doc.getElementById('title').value.trim();
    if (!title) {
      message.textContent = 'Title is required';
      return;
    }
    await fetchFn('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title })
    });
    message.textContent = 'Task added';
    form.reset();
    await refresh();
  });

  return refresh();
}

if (typeof document !== 'undefined') {
  initTaskApp(document, (...args) => fetch(...args));
}
