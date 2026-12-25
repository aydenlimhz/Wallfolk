const { BrowserWindow, screen } = require('electron');
const settings = require('./settings');
const { measure, PAGE, WEB } = require('./wallpaper');

const BAR = 28; // height of the status bar under the picture
const MARGIN = 16;

/** The always-on-top picture-in-picture view of the office. */
class Mini {
  constructor() {
    const display = screen.getPrimaryDisplay();
    this.ratio = display.bounds.height / display.bounds.width;
    this.window = new BrowserWindow({
      ...this.startBounds(display),
      show: false, frame: false, alwaysOnTop: true, skipTaskbar: true, focusable: false, maximizable: false, fullscreenable: false,
      minWidth: 220, title: 'Wallfolk', backgroundColor: '#2a2036',
      webPreferences: WEB,
    });
    this.window.setAlwaysOnTop(true, 'floating');
    this.window.setVisibleOnAllWorkspaces(true);
    const { w, h, bottom } = measure(display);
    this.window.loadFile(PAGE, { query: { mini: '1', w: String(w), h: String(h), bottom: String(bottom), season: settings.get().season } });

    this.window.on('will-resize', (event, next) => {
      event.preventDefault();
      const now = this.window.getBounds();
      const width = next.width !== now.width ? next.width : Math.round((next.height - BAR) / this.ratio);
      this.window.setBounds({ x: next.x, y: next.y, width, height: this.heightFor(width) });
    });
    const remember = () => settings.set({ miniBounds: this.window.getBounds() });
    this.window.on('moved', remember);
    this.window.on('resized', remember);
  }

  heightFor(width) {
    return Math.round(width * this.ratio) + BAR;
  }

  startBounds(display) {
    const saved = settings.get().miniBounds;
    if (saved) {
      const area = screen.getDisplayMatching(saved).workArea;
      const reachable = saved.x < area.x + area.width - 40 && saved.x + saved.width > area.x + 40 && saved.y < area.y + area.height - 40 && saved.y >= area.y - 10;
      if (reachable) return { ...saved, height: this.heightFor(saved.width) };
    }
    const area = display.workArea;
    const width = Math.round(Math.min(380, Math.max(260, area.width * 0.25)));
    const height = this.heightFor(width);
    return { x: area.x + area.width - width - MARGIN, y: area.y + area.height - height - MARGIN, width, height };
  }

  setVisible(visible) {
    if (this.window.isDestroyed() || visible === this.window.isVisible()) return;
    this.window.webContents.send('visible', visible);
    if (visible) this.window.showInactive();
    else this.window.hide();
  }

  destroy() {
    if (!this.window.isDestroyed()) this.window.destroy();
  }
}

module.exports = { Mini };
