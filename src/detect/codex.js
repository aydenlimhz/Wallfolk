// OpenAI Codex CLI. Sessions are ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl.
const path = require('path');
const { MINUTE, list, statOf, tailRecords, firstRecord, projectOf } = require('./util');
const { describeTool } = require('./activity');

const DONE_FOR = 10 * MINUTE;
const LONGEST_SILENT_TOOL = 20 * MINUTE;
const DAY_FOLDERS = 7;

function recentRollouts(root) {
  const days = [];
  const newest = (dir) => list(dir).filter((d) => /^\d+$/.test(d)).sort().reverse();
  for (const y of newest(root)) {
    for (const m of newest(path.join(root, y))) {
      for (const d of newest(path.join(root, y, m))) {
        days.push(path.join(root, y, m, d));
        if (days.length >= DAY_FOLDERS) break;
      }
      if (days.length >= DAY_FOLDERS) break;
    }
    if (days.length >= DAY_FOLDERS) break;
  }
  return days.flatMap((dir) => list(dir).filter((f) => /^rollout-.*\.jsonl$/.test(f)).map((f) => path.join(dir, f)));
}

function parseArgs(value) {
  if (value && typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function readRollout(records) {
  let activity = null;
  let running = null;
  let prompt = '';
  for (let i = records.length - 1; i >= 0; i--) {
    const p = records[i].payload || {};
    if (running === null) {
      if (p.type === 'task_started' || p.type === 'turn_started') running = true;
      if (['task_complete', 'turn_complete', 'turn_aborted'].includes(p.type)) running = false;
    }
    if (!activity && (p.type === 'function_call' || p.type === 'custom_tool_call')) {
      activity = describeTool(p.name, parseArgs(p.arguments));
    }
    if (!prompt && p.type === 'user_message' && typeof p.message === 'string') prompt = p.message.trim().split('\n')[0];
  }
  return { activity: activity || { kind: 'thinking', text: 'Thinking' }, running: running !== false, prompt };
}

function detectCodex({ home, now }) {
  const root = path.join(process.env.CODEX_HOME || path.join(home, '.codex'), 'sessions');
  const agents = [];
  for (const file of recentRollouts(root)) {
    const stat = statOf(file);
    if (!stat || now - stat.mtimeMs > LONGEST_SILENT_TOOL) continue;
    const meta = firstRecord(file)?.payload;
    if (typeof meta?.cwd !== 'string') continue;
    const { activity, running, prompt } = readRollout(tailRecords(file, stat));
    if (!running && now - stat.mtimeMs > DONE_FOR) continue;
    agents.push({
      id: `codex:${meta.id || path.basename(file)}`,
      parentId: null,
      source: 'codex',
      project: projectOf(meta.cwd, home),
      name: prompt.slice(0, 60) || 'Codex',
      status: running ? 'working' : 'done',
      activity,
      since: stat.mtimeMs,
    });
  }
  return agents;
}

module.exports = { detectCodex };
