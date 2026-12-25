const { app, Menu, Tray, nativeImage } = require('electron');
const path = require('path');
const settings = require('./settings');

const MINI = { auto: 'While windows cover the desktop', always: 'Always', off: 'Off' };
const SEASONS = { auto: 'Follow the calendar', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };

// Running from source, the program to start is Electron with this folder as its argument.
const loginItem = () => (app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] });

function summary({ working, waiting, done }) {
  const parts = [`${working} working`];
  if (waiting) parts.push(`${waiting} need${waiting === 1 ? 's' : ''} you`);
  if (done) parts.push(`${done} done`);
  return parts.join(', ');
}

function createTray(onChange) {
  const icon = nativeImage.createFromPath(path.join(__dirname, '../../assets/tray.png'));
  const tray = new Tray(icon);
  let counts = { working: 0, waiting: 0, done: 0 };

  const change = (changes) => {
    settings.set(changes);
    refresh();
    onChange(changes);
  };
  const choices = (key, options) => Object.entries(options).map(([value, label]) => ({
    label, type: 'radio', checked: settings.get()[key] === value, click: () => change({ [key]: value }),
  }));

  function refresh() {
    tray.setToolTip(`Wallfolk: ${summary(counts)}`);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: summary(counts), enabled: false },
      { type: 'separator' },
      { label: 'Mini window', submenu: choices('mini', MINI) },
      { label: 'Season', submenu: choices('season', SEASONS) },
      { label: 'Show what agents are working on', type: 'checkbox', checked: settings.get().showTasks, click: (item) => change({ showTasks: item.checked }) },
      {
        label: 'Start when I sign in', type: 'checkbox', checked: app.getLoginItemSettings(loginItem()).openAtLogin,
        click: (item) => app.setLoginItemSettings({ ...loginItem(), openAtLogin: item.checked }),
      },
      { type: 'separator' },
      { label: 'Quit Wallfolk', click: () => app.quit() },
    ]));
  }

  tray.on('click', () => tray.popUpContextMenu());
  refresh();
  return {
    refresh,
    setCounts(next) {
      if (JSON.stringify(next) === JSON.stringify(counts)) return;
      counts = next;
      refresh();
    },
  };
}

module.exports = { createTray };
