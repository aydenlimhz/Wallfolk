// Draws the app and tray icons from the same code as the office: npx electron scripts/make-icons.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadFile(path.join(__dirname, '../src/renderer/index.html'));
  const make = (size) => win.webContents.executeJavaScript(`(async () => {
    const { person } = await import('./people.js');
    const c = document.createElement('canvas');
    c.width = c.height = ${size};
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const k = ${size} / 16;
    ctx.fillStyle = '#f2b84b';
    ctx.fillRect(0, k, ${size}, ${size} - 2 * k);
    ctx.fillRect(k, 0, ${size} - 2 * k, ${size});
    const look = { key: 'icon', skin: '#ffdcb8', hair: '#553326', shirt: '#3f8fd0', trousers: '#3b4468', style: 'short', extra: 'headphones' };
    ctx.drawImage(person(look, 'down', 0), 1, 3, 16, 16, 0, 0, ${size}, ${size});
    return c.toDataURL('image/png').split(',')[1];
  })()`);
  const dir = path.join(__dirname, '../assets');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, size] of [['tray.png', 16], ['tray@2x.png', 32], ['icon.png', 512]]) {
    fs.writeFileSync(path.join(dir, name), Buffer.from(await make(size), 'base64'));
  }
  app.quit();
});
