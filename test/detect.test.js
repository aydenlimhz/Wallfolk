const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { snapshot } = require('../src/detect');
const { programIn } = require('../src/detect/activity');

const NOW = Date.now();
const MIN = 60_000;

function world() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wallfolk-'));
  const write = (rel, data, age = 0) => {
    const file = path.join(home, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Array.isArray(data) ? data.map((d) => JSON.stringify(d)).join('\n') + '\n' : JSON.stringify(data));
    fs.utimesSync(file, new Date(NOW - age), new Date(NOW - age));
  };
  const cwd = path.join(home, 'code', 'rocket');
  fs.mkdirSync(path.join(cwd, '.git'), { recursive: true });
  const slug = cwd.replace(/[^a-zA-Z0-9]/g, '-');
  const session = (id, extra = {}) => write(`.claude/sessions/${id}.json`, {
    pid: 1, sessionId: id, cwd, startedAt: NOW - 60 * MIN, promptedAt: NOW - 5 * MIN, status: 'busy', statusUpdatedAt: NOW - MIN, name: `Task ${id}`, ...extra,
  });
  const transcript = (id, records) => write(`.claude/projects/${slug}/${id}.jsonl`, records);
  const look = (alive = () => true) => snapshot({ home, now: NOW, alive });
  return { home, cwd, slug, write, session, transcript, look };
}

const tool = (name, input = {}, id = 't1') => ({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
const result = (id = 't1') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id }] } });
const finish = { type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] } };

test('a busy Claude session is working on its latest tool call', () => {
  const w = world();
  w.session('a');
  w.transcript('a', [tool('Read', { file_path: 'C:\\x\\old.js' }), result(), tool('Edit', { file_path: '/x/engine.js' }, 't2')]);
  const { projects, counts } = w.look();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].name, 'rocket');
  assert.deepEqual(counts, { working: 1, waiting: 0, done: 0 });
  assert.equal(projects[0].agents[0].name, 'Task a');
  assert.deepEqual(projects[0].agents[0].activity, { kind: 'typing', text: 'Editing engine.js' });
});

test('dead, long-idle and never-prompted sessions are not in the office', () => {
  const w = world();
  w.session('idle', { status: 'idle', statusUpdatedAt: NOW - 30 * MIN });
  w.session('fresh', { status: 'idle', promptedAt: undefined });
  assert.equal(w.look().projects.length, 0);
  w.session('busy');
  assert.equal(w.look(() => false).projects.length, 0);
});

test('a session that just went idle counts as done', () => {
  const w = world();
  w.session('a', { status: 'idle' });
  assert.equal(w.look().counts.done, 1);
});

test('an unanswered question means the agent is waiting for you', () => {
  const w = world();
  w.session('a');
  w.transcript('a', [tool('AskUserQuestion')]);
  assert.equal(w.look().counts.waiting, 1);
  w.transcript('a', [tool('AskUserQuestion'), result(), { type: 'last-prompt' }]);
  assert.equal(w.look().counts.working, 1);
});

test('subagents get their own desks and finish on their own', () => {
  const w = world();
  w.session('a');
  w.transcript('a', [tool('Agent', { description: 'Find bugs' })]);
  const dir = `.claude/projects/${w.slug}/a/subagents`;
  w.write(`${dir}/agent-1.jsonl`, [tool('Grep')]);
  w.write(`${dir}/agent-1.meta.json`, { description: 'Find bugs' });
  w.write(`${dir}/agent-2.jsonl`, [finish]);
  w.write(`${dir}/agent-3.jsonl`, [tool('Grep')], 45 * MIN);
  const { projects, counts } = w.look();
  assert.deepEqual(counts, { working: 2, waiting: 0, done: 1 });
  const helper = projects[0].agents.find((a) => a.name === 'Find bugs');
  assert.equal(helper.parentId, 'claude:a');
});

test('worktrees belong to the project they were cut from', () => {
  const w = world();
  w.session('a');
  w.session('b', { cwd: path.join(w.cwd, '.claude', 'worktrees', 'brave-curie') });
  w.session('c', { cwd: path.join(w.cwd, 'packages', 'ui') });
  const { projects } = w.look();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].agents.length, 3);
});

test('Codex rollouts: running, then complete', () => {
  const w = world();
  const file = '.codex/sessions/2026/12/25/rollout-1.jsonl';
  const meta = { type: 'session_meta', payload: { id: 'cx', cwd: w.cwd } };
  const start = { type: 'event_msg', payload: { type: 'task_started' } };
  const ask = { type: 'event_msg', payload: { type: 'user_message', message: 'Fix the login page' } };
  const call = { type: 'response_item', payload: { type: 'function_call', name: 'shell', arguments: '{"command":["bash","-lc","npm test"]}' } };
  w.write(file, [meta, start, ask, call]);
  const agent = w.look().projects[0].agents[0];
  assert.equal(agent.status, 'working');
  assert.equal(agent.name, 'Fix the login page');
  assert.equal(agent.activity.text, 'Running npm');
  w.write(file, [meta, start, ask, call, { type: 'event_msg', payload: { type: 'task_complete' } }]);
  assert.equal(w.look().counts.done, 1);
});

test('custom agents: named projects, bad files ignored, stale files expire', () => {
  const w = world();
  w.write('.wallfolk/agents/bot.json', { project: 'Garden', name: 'Weeder', task: 'Pulling weeds' });
  w.write('.wallfolk/agents/old.json', { project: 'Garden' }, 11 * MIN);
  fs.writeFileSync(path.join(w.home, '.wallfolk/agents/broken.json'), '{"proj');
  const { projects } = w.look();
  assert.equal(projects[0].name, 'Garden');
  assert.deepEqual(projects[0].agents.map((a) => a.activity.text), ['Pulling weeds']);
});

test('command arguments never reach the screen', () => {
  assert.equal(programIn('curl -H "Authorization: secret" https://x.test'), 'curl');
  assert.equal(programIn('API_KEY=secret node run.js'), 'node');
  assert.equal(programIn('"$(cat token)"'), 'a command');
  assert.equal(programIn(undefined), 'a command');
});

test('secrets in awkward places do not reach the screen either', () => {
  assert.equal(programIn('bash deploy.sh hunter2'), 'bash');
  assert.equal(programIn("TOKEN='my secret words' node run.js"), 'node');
  assert.equal(programIn('TOKEN=$(cat my secret) node run.js'), 'a command');
  assert.equal(programIn('cd private-folder && npm test'), 'npm');
  assert.equal(programIn('bash -lc "npm run deploy hunter2"'), 'npm');
  assert.equal(programIn(['bash', '-lc', 'TOKEN=hunter2 npm test']), 'npm');
});

test('strange text from an agent is made short and plain', () => {
  const w = world();
  w.session('a', { name: { not: 'text' } });
  w.transcript('a', [null, tool('Bash', { description: `evil\u202e\u0000${'x'.repeat(100_000)}` })]);
  w.session('b');
  w.transcript('b', [tool('Bash', null)]);
  w.session('broken', { cwd: 42 });
  const { agents } = w.look().projects[0];
  assert.equal(agents.length, 2);
  for (const a of agents) {
    assert.equal(typeof a.name, 'string');
    assert.ok(a.activity.text.length <= 120);
    assert.doesNotMatch(a.activity.text, /[\u0000\u202e]/);
  }
});

test('a project on a network share is never looked up', (t) => {
  const w = world();
  const seen = t.mock.method(fs, 'statSync');
  w.write('.wallfolk/agents/bot.json', { project: '\\\\some-server\\share\\garden' });
  const { projects } = w.look();
  if (process.platform === 'win32') assert.equal(projects[0].name, 'garden');
  assert.ok(!seen.mock.calls.some((c) => String(c.arguments[0]).includes('some-server')));
});
