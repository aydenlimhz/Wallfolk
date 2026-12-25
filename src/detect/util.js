const fs = require('fs');
const path = require('path');

const MINUTE = 60_000;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null; // missing, or caught mid-write: the next poll will get it
  }
}

function list(dir) {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

function statOf(file) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}

function readSlice(file, start, length) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(length);
    const got = fs.readSync(fd, buf, 0, length, start);
    return buf.toString('utf8', 0, got);
  } catch {
    return '';
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function parseLines(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line);
      if (record && typeof record === 'object') out.push(record);
    } catch {
      /* partial first or last line */
    }
  }
  return out;
}

const TAIL_BYTES = 192 * 1024;
const tailCache = new Map();

/** Parsed records from the end of a JSONL file, re-read only when it changed. */
function tailRecords(file, stat = statOf(file)) {
  if (!stat) return [];
  const key = `${stat.size}:${stat.mtimeMs}`;
  const hit = tailCache.get(file);
  if (hit && hit.key === key) return hit.records;
  const length = Math.min(stat.size, TAIL_BYTES);
  const records = parseLines(readSlice(file, stat.size - length, length));
  if (tailCache.size > 400) tailCache.clear();
  tailCache.set(file, { key, records });
  return records;
}

function firstRecord(file) {
  return parseLines(readSlice(file, 0, 64 * 1024).split('\n')[0])[0] || null;
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

const rootCache = new Map();

/** The project a folder belongs to: its repo root, with agent worktrees folded in. */
function projectOf(cwd, home) {
  const key = `${home}|${cwd}`;
  if (rootCache.has(key)) return rootCache.get(key);
  // Looking inside a network folder would contact that server, so take its name as it is.
  const remote = process.platform === 'win32' && /^[\\/]{2}/.test(cwd);
  let root = cwd.replace(/[\\/]\.claude[\\/]worktrees[\\/].*$/, '');
  for (let dir = root; !remote && dir !== path.dirname(dir) && dir !== home; dir = path.dirname(dir)) {
    const git = statOf(path.join(dir, '.git'));
    if (!git) continue;
    root = dir;
    if (git.isFile()) {
      // A linked worktree: .git is a file pointing into the main repository.
      const m = /gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/]/.exec(readSlice(path.join(dir, '.git'), 0, 1024));
      if (m) root = path.normalize(m[1]);
    }
    break;
  }
  const project = {
    id: process.platform === 'win32' ? root.toLowerCase() : root,
    name: root === home ? 'home' : root.split(/[\\/]/).filter(Boolean).pop() || root,
  };
  rootCache.set(key, project);
  return project;
}

const baseName = (p) => String(p || '').split(/[\\/]/).pop();

module.exports = { MINUTE, readJson, list, statOf, tailRecords, firstRecord, isAlive, projectOf, baseName };
