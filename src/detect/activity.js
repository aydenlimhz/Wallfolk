const { baseName } = require('./util');

// What an agent's latest tool call looks like from across the office.
// `kind` picks the animation: typing | reading | running | browsing | talking | thinking
function describeTool(name, given) {
  const input = given || {};
  const file = baseName(input.file_path || input.notebook_path || input.path);
  switch (name) {
    case 'Bash':
    case 'PowerShell':
    case 'shell':
    case 'shell_command':
    case 'exec_command':
      return { kind: 'running', text: input.description || `Running ${programIn(input.command || input.cmd)}` };
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return { kind: 'typing', text: `Editing ${file}` };
    case 'Write':
      return { kind: 'typing', text: `Writing ${file}` };
    case 'apply_patch':
      return { kind: 'typing', text: 'Editing files' };
    case 'Read':
      return { kind: 'reading', text: `Reading ${file}` };
    case 'Grep':
    case 'Glob':
      return { kind: 'reading', text: 'Searching the code' };
    case 'WebSearch':
    case 'web_search':
      return { kind: 'browsing', text: 'Searching the web' };
    case 'WebFetch':
      return { kind: 'browsing', text: 'Reading a web page' };
    case 'Agent':
    case 'Task':
      return { kind: 'talking', text: input.description ? `Delegating: ${input.description}` : 'Briefing a teammate' };
    case 'Skill':
      return { kind: 'reading', text: `Using ${input.skill || 'a skill'}` };
    default: {
      const short = String(name || 'a tool').split('__').pop().replace(/[_-]+/g, ' ');
      return { kind: /browser|navigate|page/i.test(name) ? 'browsing' : 'running', text: `Using ${short}` };
    }
  }
}

const SHELL = /^(ba|z|power|pw)?sh(\.exe)?$/i;
const SHELL_COMMAND = /^(-\w*c|-command)$/i; // what follows this flag is the real command
const CHANGE_FOLDER = /^cd\s+[^&;]*(&&|;)\s*/;
const SET_VARIABLES = /^(\w+=([^\s"'\\$`(]|"(\\.|[^"\\])*"|'[^']*'|\\.)*\s+)+/;

/**
 * Only the program's name, never its arguments: this ends up on screen, and
 * command lines can carry secrets. When in doubt it says 'a command'.
 */
function programIn(command) {
  const words = (Array.isArray(command) ? command : String(command || '').trim().split(/\s+/)).map(String);
  const flag = SHELL.test(baseName(words[0])) ? words.findIndex((w) => SHELL_COMMAND.test(w)) : -1;
  const line = words.slice(flag + 1).join(' ').trim();
  const bare = (flag < 0 ? line : line.replace(/^["']/, '')).replace(CHANGE_FOLDER, '').replace(SET_VARIABLES, '');
  const program = bare.split(/\s+/)[0];
  return /^[\w./\\:-]+$/.test(program) ? baseName(program) : 'a command';
}

module.exports = { describeTool, programIn };
