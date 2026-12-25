const os = require('os');
const { detectClaude } = require('./claude');
const { detectCodex } = require('./codex');
const { detectCustom } = require('./custom');

const DETECTORS = { claude: detectClaude, codex: detectCodex, custom: detectCustom };
const RANK = { waiting: 0, working: 1, done: 2 };

/** Text written by agents ends up on screen: keep it short and free of control characters. */
const plain = (value) => (typeof value === 'string' ? value : '').slice(0, 120).replace(/\p{C}/gu, ' ').trim();

/**
 * One snapshot of every agent on this machine, grouped by project:
 * { projects: [{ id, name, agents: [{ id, parentId, source, name, status, activity: { kind, text }, since }] }],
 *   counts: { working, waiting, done } }
 */
function snapshot({ home = os.homedir(), now = Date.now(), alive } = {}) {
  const projects = new Map();
  const counts = { working: 0, waiting: 0, done: 0 };
  for (const [name, detect] of Object.entries(DETECTORS)) {
    let found = [];
    try {
      found = detect({ home, now, alive });
    } catch (err) {
      console.error(`[wallfolk] ${name} detector failed:`, err.message); // the others still count
    }
    for (const { project, ...agent } of found) {
      if (!projects.has(project.id)) projects.set(project.id, { ...project, name: plain(project.name), agents: [] });
      projects.get(project.id).agents.push({
        ...agent, name: plain(agent.name) || 'Agent', activity: { ...agent.activity, text: plain(agent.activity.text) || 'Working' },
      });
      counts[agent.status]++;
    }
  }
  for (const p of projects.values()) {
    p.agents.sort((a, b) => RANK[a.status] - RANK[b.status] || Boolean(a.parentId) - Boolean(b.parentId) || a.id.localeCompare(b.id));
  }
  return { projects: [...projects.values()].sort((a, b) => a.id.localeCompare(b.id)), counts };
}

module.exports = { snapshot };
