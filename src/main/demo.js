// Made-up agents for `npm run demo` and for screenshots: no real project names involved.
const JOBS = {
  'pixel-bakery': [
    ['claude', 'Checkout redesign', 'typing', 'Editing cart.tsx'],
    ['claude', 'Fix flaky tests', 'running', 'Run the checkout tests'],
    ['claude', 'Find slow queries', 'reading', 'Searching the code', true],
    ['codex', 'Add gift cards', 'thinking', 'Thinking'],
  ],
  'moon-garden': [
    ['claude', 'Watering schedule', 'waiting', 'Needs your answer'],
    ['claude', 'Research soil sensors', 'browsing', 'Searching the web', true],
    ['custom', 'Weather bot', 'running', 'Fetching the forecast'],
  ],
  'tiny-trains': [
    ['codex', 'Track editor', 'typing', 'Writing junctions.rs'],
    ['claude', 'Plan the release', 'talking', 'Delegating: Write the notes'],
    ['claude', 'Write the notes', 'typing', 'Writing CHANGELOG.md', true],
    ['claude', 'Audit signals', 'reading', 'Reading signals.rs', true],
    ['claude', 'Port the sound engine', 'running', 'Build for the web'],
  ],
};

/** A snapshot like the real one. As `minute` moves on, agents finish and come back. */
function demoSnapshot(minute = 0) {
  const counts = { working: 0, waiting: 0, done: 0 };
  let n = 0;
  const projects = Object.entries(JOBS).map(([name, jobs]) => ({
    id: name,
    name,
    agents: jobs.map(([source, title, kind, text, helper]) => {
      const i = n++;
      const away = minute > 0 && Math.floor(minute * 2 + i * 1.7) % 5 === 0;
      const status = away ? 'done' : kind === 'waiting' ? 'waiting' : 'working';
      counts[status]++;
      return { id: `demo:${i}`, parentId: helper ? `demo:${name}` : null, source, name: title, status, activity: { kind, text }, since: 0 };
    }),
  }));
  return { projects, counts };
}

module.exports = { demoSnapshot };
