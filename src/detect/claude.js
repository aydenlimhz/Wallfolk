// Claude Code. Each running session keeps ~/.claude/sessions/<pid>.json with its
// folder, title and busy/idle status; transcripts tell us what it is doing.
const path = require('path');
const { MINUTE, readJson, list, statOf, tailRecords, isAlive, projectOf } = require('./util');
const { describeTool } = require('./activity');

const DONE_FOR = 10 * MINUTE;
const LONGEST_SILENT_TOOL = 20 * MINUTE;
const ASKS_USER = new Set(['AskUserQuestion', 'ExitPlanMode']);
const BOOKKEEPING = /update_plan|TodoWrite|TaskCreate|TaskUpdate|ToolSearch|MarkChapter/;
const FINAL = new Set(['end_turn', 'stop_sequence', 'max_tokens', 'refusal']);

/** Reads a transcript tail: what is happening, whether it ended, whether it asks something. */
function readTranscript(records) {
  let activity = null;
  let ended = null;
  let lastTool = null;
  const answered = new Set();
  for (let i = records.length - 1; i >= 0; i--) {
    const { type, message } = records[i];
    if ((type !== 'assistant' && type !== 'user') || !message) continue;
    if (ended === null) ended = type === 'assistant' && FINAL.has(message.stop_reason);
    const blocks = Array.isArray(message.content) ? message.content : [];
    for (const b of blocks) if (b.type === 'tool_result') answered.add(b.tool_use_id);
    for (let j = blocks.length - 1; j >= 0; j--) {
      const b = blocks[j];
      if (b.type !== 'tool_use') continue;
      if (!lastTool) lastTool = b;
      if (!activity && !BOOKKEEPING.test(b.name)) activity = describeTool(b.name, b.input);
    }
    if (activity && lastTool) break;
  }
  const asking = Boolean(lastTool && ASKS_USER.has(lastTool.name) && !answered.has(lastTool.id));
  return { activity: activity || { kind: 'thinking', text: 'Thinking' }, ended: Boolean(ended), asking };
}

const transcriptDirs = new Map();

/** The folder holding a session's transcript. A session can change folder, so look beyond its cwd. */
function transcriptDir(projects, session) {
  const key = path.join(projects, session.sessionId);
  const known = transcriptDirs.get(key);
  if (known) return known;
  const guess = path.join(projects, session.cwd.replace(/[^a-zA-Z0-9]/g, '-'));
  const dirs = [guess, ...list(projects).map((d) => path.join(projects, d))];
  const found = dirs.find((d) => statOf(path.join(d, `${session.sessionId}.jsonl`)));
  if (found) transcriptDirs.set(key, found);
  return found;
}

function subagentsOf(dir, session, project, now) {
  const folder = path.join(dir, session.sessionId, 'subagents');
  const agents = [];
  for (const file of list(folder)) {
    if (!file.endsWith('.jsonl')) continue;
    const full = path.join(folder, file);
    const stat = statOf(full);
    if (!stat) continue;
    const quiet = now - stat.mtimeMs;
    if (quiet > LONGEST_SILENT_TOOL || stat.mtimeMs < session.startedAt) continue;
    const meta = readJson(full.replace(/\.jsonl$/, '.meta.json')) || {};
    const { activity, ended } = readTranscript(tailRecords(full, stat));
    const abandoned = session.status !== 'busy' && quiet > 2 * MINUTE;
    const done = ended || meta.finished === true || meta.stoppedByUser === true || abandoned;
    if (done && quiet > DONE_FOR) continue;
    agents.push({
      id: `claude:${session.sessionId}:${file.slice(0, -6)}`,
      parentId: `claude:${session.sessionId}`,
      source: 'claude',
      project,
      name: meta.description || meta.agentType || 'Helper',
      status: done ? 'done' : 'working',
      activity,
      since: done ? stat.mtimeMs : stat.birthtimeMs,
    });
  }
  return agents;
}

function detectClaude({ home, now, alive = isAlive }) {
  const root = process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
  const projects = path.join(root, 'projects');
  const agents = [];
  for (const file of list(path.join(root, 'sessions'))) {
    if (!file.endsWith('.json')) continue;
    const session = readJson(path.join(root, 'sessions', file));
    if (!session || typeof session.sessionId !== 'string' || typeof session.cwd !== 'string' || !alive(session.pid)) continue;
    const project = projectOf(session.cwd, home);
    const dir = transcriptDir(projects, session);
    if (dir) agents.push(...subagentsOf(dir, session, project, now));

    const changed = session.statusUpdatedAt || session.updatedAt || session.startedAt || now;
    const idle = session.status === 'idle' || !session.status;
    if (idle && now - changed > DONE_FOR) continue;
    if (idle && !session.promptedAt) continue; // opened, but never given any work
    const { activity, asking } = readTranscript(dir ? tailRecords(path.join(dir, `${session.sessionId}.jsonl`)) : []);
    let status = 'working';
    if (idle) status = 'done';
    else if (asking || session.status !== 'busy') status = 'waiting';
    agents.push({
      id: `claude:${session.sessionId}`,
      parentId: null,
      source: 'claude',
      project,
      name: session.name || 'Claude',
      status,
      activity: status === 'waiting' ? { kind: 'waiting', text: 'Needs your answer' } : activity,
      since: changed,
    });
  }
  return agents;
}

module.exports = { detectClaude, readTranscript };
