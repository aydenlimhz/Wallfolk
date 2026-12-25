const { app, ipcMain, powerMonitor, screen, session } = require('electron');
const settings = require('./settings');
const { snapshot } = require('../detect');
const { demoSnapshot } = require('./demo');
const { Wallpaper, covered, restoreDesktop } = require('./wallpaper');
const { Mini } = require('./mini');
const { createTray } = require('./tray');

const LOOK_EVERY = 1500; // ms between checks on the agents
const GLANCE_EVERY = 1000; // ms between checks on the desktop itself

const demo = process.argv.includes('--demo');
const startedAt = Date.now();

let tray = null;
let mini = null;
let wallpapers = new Map(); // display id -> Wallpaper
let state = { projects: [], counts: { working: 0, waiting: 0, done: 0 } };
let sent = '';
let away = false; // screen locked or asleep
let deskCovered = false;
let builtFor = ''; // the screen arrangement the current windows were made for

/** The office is one local page. Whatever gets dropped on it, it opens nothing else and never goes online. */
function lockDown() {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.webRequest.onBeforeRequest((request, answer) => answer({ cancel: !/^(file:\/\/\/|data:|devtools:)/.test(request.url) }));
}

const allWindows = () => [...[...wallpapers.values()].map((w) => w.window), mini?.window].filter((w) => w && !w.isDestroyed());

const GENERIC = { typing: 'Writing', reading: 'Reading', running: 'Running something', browsing: 'Browsing', talking: 'Delegating', thinking: 'Thinking', waiting: 'Needs your answer' };
const BRANDS = { claude: 'Claude', codex: 'Codex', custom: 'Agent' };

/** With "Show what agents are working on" turned off, only the kind of work remains. */
function discreet({ projects, counts }) {
  return {
    counts,
    projects: projects.map((p, i) => ({
      ...p,
      name: `Project ${i + 1}`,
      agents: p.agents.map((a) => ({ ...a, name: a.parentId ? 'Helper' : BRANDS[a.source], activity: { ...a.activity, text: GENERIC[a.activity.kind] || 'Working' } })),
    })),
  };
}

function look() {
  if (away) return;
  const seen = demo ? demoSnapshot((Date.now() - startedAt) / 60_000) : snapshot();
  state = settings.get().showTasks ? seen : discreet(seen);
  const text = JSON.stringify(state);
  if (text === sent) return;
  sent = text;
  for (const w of allWindows()) w.webContents.send('state', state);
  tray.setCounts(state.counts);
}

function glance() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay().id;
  for (const display of displays) {
    const wallpaper = wallpapers.get(display.id);
    if (!wallpaper || !wallpaper.healthy()) {
      wallpaper?.destroy();
      wallpapers.set(display.id, new Wallpaper(display, settings.get().season));
      continue;
    }
    const hidden = covered(display, allWindows());
    wallpaper.setVisible(!away && (hidden === null || hidden < 0.98)); // do not draw what nobody can see
    // Two thresholds, so the mini window does not flicker while a window is being dragged.
    if (display.id === primary) deskCovered = hidden === null || hidden > (deskCovered ? 0.35 : 0.55);
  }
  const mode = settings.get().mini;
  if (mode === 'off') {
    mini?.destroy();
    mini = null;
    return;
  }
  if (!mini || mini.window.isDestroyed() || mini.window.webContents.isCrashed()) {
    mini?.destroy();
    mini = new Mini();
  }
  mini.setVisible(!away && (mode === 'always' || deskCovered));
}

const arrangement = () => JSON.stringify(screen.getAllDisplays().map((d) => [d.id, d.bounds, d.workArea, d.scaleFactor]));

/** Screens were added, removed or resized: start over with fresh windows. */
function rebuild() {
  if (arrangement() === builtFor) return; // Windows also reports changes that change nothing
  builtFor = arrangement();
  for (const w of wallpapers.values()) w.destroy();
  wallpapers = new Map();
  mini?.destroy();
  mini = null;
  glance();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('window-all-closed', () => {}); // lives in the tray
  app.on('will-quit', () => {
    for (const w of wallpapers.values()) w.destroy();
    restoreDesktop();
  });

  ipcMain.on('ready', ({ sender }) => {
    const wallpaper = [...wallpapers.values()].find((w) => w.window.webContents === sender);
    sender.send('visible', wallpaper ? wallpaper.visible : Boolean(mini?.window.isVisible()));
    sender.send('state', state);
  });
  ipcMain.on('hide-mini', () => {
    settings.set({ mini: 'off' });
    tray.refresh();
    glance();
  });

  app.whenReady().then(() => {
    lockDown();
    app.dock?.hide();
    tray = createTray((changes) => {
      if (changes.season) for (const w of allWindows()) w.webContents.send('season', changes.season);
      look();
      glance();
    });
    builtFor = arrangement();
    look();
    glance();
    setInterval(look, LOOK_EVERY);
    setInterval(glance, GLANCE_EVERY);

    let timer = null;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 800);
    };
    for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(change, later);
    for (const event of ['lock-screen', 'suspend']) powerMonitor.on(event, () => { away = true; glance(); });
    for (const event of ['unlock-screen', 'resume']) powerMonitor.on(event, () => { away = false; look(); glance(); });
  });
}
