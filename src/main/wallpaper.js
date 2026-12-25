const { BrowserWindow, screen } = require('electron');
const path = require('path');

const win32 = process.platform === 'win32' ? require('./win32') : null;
const PAGE = path.join(__dirname, '../renderer/index.html');
const PRELOAD = path.join(__dirname, 'preload.js');

const WEB = { preload: PRELOAD, backgroundThrottling: false, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false };

/** Physical pixels of a display, and how much of its bottom the taskbar or dock covers. */
function measure(display) {
  const s = display.scaleFactor;
  const { bounds, workArea } = display;
  return {
    w: Math.round(bounds.width * s),
    h: Math.round(bounds.height * s),
    bottom: Math.round((bounds.y + bounds.height - workArea.y - workArea.height) * s),
  };
}

const physical = (display) => (win32 ? screen.dipToScreenRect(null, display.bounds) : display.bounds);

class Wallpaper {
  constructor(display, season) {
    this.display = display;
    this.host = 0;
    this.visible = true;
    this.window = new BrowserWindow({
      ...display.bounds,
      show: false, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      roundedCorners: false, thickFrame: false, enableLargerThanScreen: true, backgroundColor: '#2a2036',
      ...(win32 ? {} : { type: 'desktop' }), // macOS and Linux have a real "desktop" window kind
      webPreferences: WEB,
    });
    const { w, h, bottom } = measure(display);
    this.window.loadFile(PAGE, { query: { w: String(w), h: String(h), bottom: String(bottom), season } });
    this.window.once('ready-to-show', () => this.show());
  }

  show() {
    this.window.showInactive();
    if (win32) this.host = win32.attachToDesktop(this.window, physical(this.display));
    else this.window.setIgnoreMouseEvents(true);
    this.shown = true;
  }

  /** False once Explorer restarted, or the page died, and the window has to be made again. */
  healthy() {
    if (this.window.isDestroyed() || this.window.webContents.isCrashed()) return false;
    return !win32 || !this.shown || win32.isAttached(this.window, this.host);
  }

  setVisible(visible) {
    if (visible === this.visible || this.window.isDestroyed()) return;
    this.visible = visible;
    this.window.webContents.send('visible', visible);
  }

  destroy() {
    if (!this.window.isDestroyed()) this.window.destroy();
  }
}

/** How much of a display is hidden behind other windows, or null where we cannot tell. */
function covered(display, ownWindows) {
  if (!win32) return null;
  return win32.coveredFraction(physical(display), ownWindows.filter((w) => !w.isDestroyed()).map(win32.hwndOf));
}

module.exports = { Wallpaper, covered, measure, restoreDesktop: () => win32?.restoreDesktop(), PAGE, WEB };
