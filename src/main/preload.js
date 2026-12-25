const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (handler) => ipcRenderer.on(channel, (_event, value) => handler(value));

contextBridge.exposeInMainWorld('wallfolk', {
  onState: on('state'),
  onVisible: on('visible'),
  onSeason: on('season'),
  ready: () => ipcRenderer.send('ready'),
  hideMini: () => ipcRenderer.send('hide-mini'),
});
