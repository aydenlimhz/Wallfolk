// Renders the office to PNG files without touching the desktop:
//   npx electron scripts/screenshot.js <out folder> ["name?time=21.30&season=winter" ...]
// (Write 21.30, not 21:30: Electron refuses arguments that look like URLs.)
// Extra options per shot: size=2880x1800, run=30 (seconds to simulate), empty, done, mini
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const { demoSnapshot } = require('../src/main/demo');

const [outDir, ...shots] = process.argv.slice(process.argv.findIndex((a) => a.endsWith('screenshot.js')) + 1);
app.commandLine.appendSwitch('force-device-scale-factor', '1');

async function shoot(spec) {
  const [name, query = ''] = spec.split('?');
  const q = new URLSearchParams(query);
  const [w, h] = (q.get('size') || '1920x1200').split('x').map(Number);
  const mini = q.has('mini');
  const win = new BrowserWindow({ show: false, width: mini ? 360 : w, height: mini ? 253 : h, useContentSize: true, frame: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  win.webContents.on('console-message', (e) => console.log(`[${name}]`, e.message));
  q.set('w', w);
  q.set('h', h);
  if (!q.has('bottom')) q.set('bottom', 48);
  await win.loadFile(path.join(__dirname, '../src/renderer/index.html'), { search: q.toString() });
  const call = (code) => win.webContents.executeJavaScript(code);
  const state = q.has('empty') ? { projects: [], counts: { working: 0, waiting: 0, done: 0 } } : demoSnapshot(0);
  await call(`new Promise((ok) => { const go = () => (window.show ? ok() : setTimeout(go, 20)); go(); })`);
  await call(`show(${JSON.stringify(state)}); advance(${Number(q.get('run') || 40)})`);
  if (q.has('done')) await call(`show(${JSON.stringify(demoSnapshot(1))}); advance(${Number(q.get('done') || 4)})`);
  await new Promise((r) => setTimeout(r, 250));
  fs.writeFileSync(path.join(outDir, `${name}.png`), (await win.webContents.capturePage()).toPNG());
  win.destroy();
}

app.setPath('userData', path.join(app.getPath('temp'), 'wallfolk-screenshots')); // stay clear of a running app
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  await Promise.all(shots.map((s) => shoot(s).catch((err) => console.error(s, err.message))));
  app.quit();
});
