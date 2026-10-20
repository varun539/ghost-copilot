'use strict';

const { app, BrowserWindow, screen, globalShortcut, Menu, ipcMain } = require('electron');
const path = require('path');

// Chromium throttles windows it *thinks* are occluded. Stop that.
// Also stops transparency rendering black on some GPUs.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('enable-transparent-visuals');

app.setName('GhostCopilot');

let overlay = null;
let interactive = false;  // is the window currently accepting mouse input?
let dragging = false;
let visible = true;
let hoverTimer = null;

/* ------------------------------------------------------------------ */
/*  THE STEALTH WINDOW                                                 */
/* ------------------------------------------------------------------ */
function createOverlay() {
  const { workArea } = screen.getPrimaryDisplay();
  const W = 560;
  const H = 300;

  overlay = new BrowserWindow({
    width: W,
    height: H,
    x: workArea.x + workArea.width - W - 24,   // pin to top-right of work area
    y: workArea.y + 24,

    frame: false,                 // no OS title bar
    transparent: true,            // desktop shows through
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,

    skipTaskbar: true,            // no taskbar button
    focusable: false,             // >>> WS_EX_NOACTIVATE: NEVER steals focus
    show: false,                  // shown later via showInactive()
    alwaysOnTop: true,
    type: process.platform === 'win32' ? 'toolbar' : undefined, // >>> no Alt+Tab entry

    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });

  // Above forced-fullscreen windows; present on all virtual desktops
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // >>> Invisible to getDisplayMedia / desktopCapturer / OBS / Teams share
  overlay.setContentProtection(true);

  // Click-through, but still receive mousemove so hover detection works
  overlay.setIgnoreMouseEvents(true, { forward: true });

  overlay.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Show WITHOUT activating. This is what keeps the browser focused.
  overlay.once('ready-to-show', () => overlay.showInactive());

  overlay.on('closed', () => { overlay = null; });

  startHoverPoll();
}

/* ------------------------------------------------------------------ */
/*  HOVER POLL — click-through only when the cursor is over us         */
/* ------------------------------------------------------------------ */
function startHoverPoll() {
  if (hoverTimer) clearInterval(hoverTimer);

  hoverTimer = setInterval(() => {
    if (!overlay || overlay.isDestroyed() || !visible) return;
    if (dragging) return;

    const p = screen.getCursorScreenPoint();
    const b = overlay.getBounds();

    const inside =
      p.x >= b.x && p.x <= b.x + b.width &&
      p.y >= b.y && p.y <= b.y + b.height;

    if (inside !== interactive) {
      interactive = inside;
      overlay.setIgnoreMouseEvents(!inside, { forward: true });
    }
  }, 60);
}

/* ------------------------------------------------------------------ */
/*  ESCAPE HATCHES                                                     */
/* ------------------------------------------------------------------ */
function toggleVisible() {
  if (!overlay) return;
  visible = !visible;
  if (visible) overlay.showInactive(); else overlay.hide();
}

function registerHotkeys() {
  globalShortcut.register('CommandOrControl+Shift+X', toggleVisible);
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
}

/* ------------------------------------------------------------------ */
/*  IPC                                                                */
/* ------------------------------------------------------------------ */
ipcMain.on('win:hide', () => {
  if (!overlay) return;
  overlay.hide();
  visible = false;
});

ipcMain.on('drag:start', () => {
  dragging = true;
  if (overlay) overlay.setIgnoreMouseEvents(false);
});

ipcMain.on('drag:end', () => { dragging = false; });

ipcMain.on('drag:move', (_e, { dx, dy }) => {
  if (!overlay) return;
  const [x, y] = overlay.getPosition();
  overlay.setPosition(x + dx, y + dy);
});

/* ------------------------------------------------------------------ */
/*  BOOT                                                               */
/* ------------------------------------------------------------------ */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createOverlay();
    registerHotkeys();
    app.on('activate', () => { if (!overlay) createOverlay(); });
  });
}

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (hoverTimer) clearInterval(hoverTimer);
});

app.on('window-all-closed', () => {});