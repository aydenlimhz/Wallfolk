// Anything else: drop a JSON file in ~/.wallfolk/agents/ and it gets a desk.
// See docs/connect-an-agent.md for the format.
const path = require('path');
const { MINUTE, readJson, list, statOf, isAlive, projectOf } = require('./util');

const STALE_AFTER = 10 * MINUTE;
const STATUSES = new Set(['working', 'waiting', 'done']);
const KINDS = new Set(['typing', 'reading', 'running', 'browsing', 'talking', 'thinking']);

function detectCustom({ home, now, alive = isAlive }) {
  const root = path.join(home, '.wallfolk', 'agents');
  const agents = [];
  for (const file of list(root)) {
    if (!file.endsWith('.json')) continue;
    const full = path.join(root, file);
    const stat = statOf(full);
    const a = readJson(full);
    if (!stat || !a || typeof a !== 'object' || !a.project) continue;
    const vouched = Number.isInteger(a.pid);
    if (vouched ? !alive(a.pid) : now - stat.mtimeMs > STALE_AFTER) continue;
    const status = STATUSES.has(a.status) ? a.status : 'working';
    if (status === 'done' && now - stat.mtimeMs > STALE_AFTER) continue;
    const given = String(a.project);
    agents.push({
      id: `custom:${file.slice(0, -5)}`,
      parentId: null,
      source: 'custom',
      project: path.isAbsolute(given) ? projectOf(given, home) : { id: `name:${given}`, name: given },
      name: String(a.name || file.slice(0, -5)),
      status,
      activity: { kind: KINDS.has(a.kind) ? a.kind : 'typing', text: String(a.task || a.name || 'Working') },
      since: stat.mtimeMs,
    });
  }
  return agents;
}

module.exports = { detectCustom };
