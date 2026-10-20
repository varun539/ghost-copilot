const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ghost', {
  hide:      () => ipcRenderer.send('win:hide'),
  dragStart: () => ipcRenderer.send('drag:start'),
  dragEnd:   () => ipcRenderer.send('drag:end'),
  dragMove:  (dx, dy) => ipcRenderer.send('drag:move', { dx, dy })
});