// Windows-only: put a window behind the desktop icons, and tell whether the
// desktop is currently covered by other windows.
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const dwmapi = koffi.load('dwmapi.dll');

const RECT = koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
const EnumProc = koffi.proto('bool __stdcall EnumProc(intptr_t hwnd, intptr_t lparam)');

const FindWindowW = user32.func('intptr_t __stdcall FindWindowW(str16 cls, str16 title)');
const FindWindowExW = user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)');
const SendMessageTimeoutW = user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint msg, uintptr_t w, intptr_t l, uint flags, uint timeout, _Out_ uintptr_t *result)');
const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumProc *cb, intptr_t lparam)');
const SetParent = user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)');
const GetParent = user32.func('intptr_t __stdcall GetParent(intptr_t hwnd)');
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)');
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)');
const SetLayeredWindowAttributes = user32.func('bool __stdcall SetLayeredWindowAttributes(intptr_t hwnd, uint key, uint8 alpha, uint flags)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int w, int h, uint flags)');
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *rect)');
const IsWindow = user32.func('bool __stdcall IsWindow(intptr_t hwnd)');
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)');
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t hwnd)');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)');
const SystemParametersInfoW = user32.func('bool __stdcall SystemParametersInfoW(uint action, uint param, intptr_t pv, uint flags)');
const DwmGetWindowAttribute = dwmapi.func('long __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint attr, _Out_ uint *value, uint size)');

const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;
const WS_CHILD = 0x40000000n;
const WS_POPUP = 0x80000000n;
const WS_EX_LAYERED = 0x00080000n;
const WS_EX_TRANSPARENT = 0x00000020n;
const WS_EX_NOREDIRECTIONBITMAP = 0x00200000n;
const SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40, SWP_FRAMECHANGED = 0x20;
const DWMWA_CLOAKED = 14;

const n = (handle) => Number(handle);

function className(hwnd) {
  const buf = new Uint16Array(128);
  const len = GetClassNameW(hwnd, buf, 128);
  return String.fromCharCode(...buf.subarray(0, len));
}

function rectOf(hwnd) {
  const r = {};
  return GetWindowRect(hwnd, r) ? r : null;
}

function hwndOf(browserWindow) {
  return n(browserWindow.getNativeWindowHandle().readBigUInt64LE(0));
}

/** Find where a wallpaper window has to live on this version of Windows. */
function findDesktopHost() {
  const progman = n(FindWindowW('Progman', null));
  if (!progman) return null;
  // Undocumented but long-stable: asks Explorer to split the wallpaper from the icons.
  const out = [0];
  SendMessageTimeoutW(progman, 0x052c, 0xd, 0x1, 0, 1000, out);

  // Windows 11 24H2+: icons and wallpaper are both children of Progman.
  const raised = (BigInt(GetWindowLongPtrW(progman, GWL_EXSTYLE)) & WS_EX_NOREDIRECTIONBITMAP) !== 0n;
  if (raised) {
    return {
      parent: progman,
      icons: n(FindWindowExW(progman, 0, 'SHELLDLL_DefView', null)),
      wallpaper: n(FindWindowExW(progman, 0, 'WorkerW', null)),
    };
  }

  // Older Windows: the WorkerW right after the one that holds the icons.
  let worker = 0;
  EnumWindows((hwnd) => {
    if (n(FindWindowExW(hwnd, 0, 'SHELLDLL_DefView', null))) {
      worker = n(FindWindowExW(0, hwnd, 'WorkerW', null));
    }
    return true;
  }, 0);
  return { parent: worker || progman, icons: 0, wallpaper: 0 };
}

/**
 * Attach a window behind the desktop icons, covering `bounds` (physical pixels).
 * Returns the host window handle, or 0 if the desktop was not found.
 */
function attachToDesktop(browserWindow, bounds) {
  const host = findDesktopHost();
  if (!host) return 0;
  const hwnd = hwndOf(browserWindow);

  const style = BigInt.asUintN(32, BigInt(GetWindowLongPtrW(hwnd, GWL_STYLE)));
  SetWindowLongPtrW(hwnd, GWL_STYLE, BigInt.asIntN(32, (style & ~WS_POPUP) | WS_CHILD));
  const ex = BigInt(GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED | WS_EX_TRANSPARENT);
  SetLayeredWindowAttributes(hwnd, 0, 255, 2);
  SetParent(hwnd, host.parent);

  const origin = rectOf(host.parent) || { left: 0, top: 0 };
  SetWindowPos(hwnd, host.icons, bounds.x - origin.left, bounds.y - origin.top, bounds.width, bounds.height,
    SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);
  if (host.wallpaper) {
    SetWindowPos(host.wallpaper, hwnd, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
  }
  return host.parent;
}

/** True while the window is still parented to a living desktop window. */
function isAttached(browserWindow, host) {
  return Boolean(host) && IsWindow(host) && n(GetParent(hwndOf(browserWindow))) === host;
}

/** Repaint the user's own wallpaper after ours goes away. */
function restoreDesktop() {
  SystemParametersInfoW(0x0014 /* SPI_SETDESKWALLPAPER */, 0, 0, 0x2);
}

const IGNORED = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow',
  'XamlExplorerHostIslandWindow', 'TopLevelWindowForOverflowXamlIsland']);

/** Fraction (0..1) of `area` (physical pixels) hidden behind ordinary windows. */
function coveredFraction(area, ownHandles) {
  const rects = [];
  EnumWindows((raw) => {
    const hwnd = n(raw);
    if (ownHandles.includes(hwnd) || !IsWindowVisible(hwnd) || IsIconic(hwnd)) return true;
    const ex = BigInt(GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
    if (ex & WS_EX_TRANSPARENT) return true; // click-through overlays do not hide anything
    const cloaked = [0];
    if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, cloaked, 4) === 0 && cloaked[0]) return true;
    if (IGNORED.has(className(hwnd))) return true;
    const r = rectOf(hwnd);
    if (r && r.right - r.left > 60 && r.bottom - r.top > 60) rects.push(r);
    return true;
  }, 0);

  const cols = 24, rows = 14;
  let hit = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = area.x + ((i + 0.5) / cols) * area.width;
      const y = area.y + ((j + 0.5) / rows) * area.height;
      if (rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) hit++;
    }
  }
  return hit / (cols * rows);
}

module.exports = { attachToDesktop, isAttached, restoreDesktop, coveredFraction, hwndOf, findDesktopHost };
