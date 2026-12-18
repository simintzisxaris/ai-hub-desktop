const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aiHub', {
  platform: process.platform,
  isDevToolsAllowed: () => ipcRenderer.invoke('is-devtools-allowed'),
  isStoreBuild: () => ipcRenderer.invoke('is-store-build'),
  onShortcut: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('shortcut', listener);
    return () => ipcRenderer.removeListener('shortcut', listener);
  },
  onSecurityNotice: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('security-notice', listener);
    return () => ipcRenderer.removeListener('security-notice', listener);
  },
  onToggleMenuBar: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('toggle-menubar', listener);
    return () => ipcRenderer.removeListener('toggle-menubar', listener);
  },
  menuCommand: (cmd) => {
    ipcRenderer.send('menu-command', cmd);
  },
  editAction: (action, webContentsId) => {
    ipcRenderer.send('edit-action', { action, webContentsId });
  },
  closeWindow: () => {
    ipcRenderer.send('close-window');
  }
});
