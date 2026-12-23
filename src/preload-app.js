const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aiHub', {
  platform: process.platform,
  isDevToolsAllowed: () => ipcRenderer.invoke('is-devtools-allowed'),
  isStoreBuild: () => ipcRenderer.invoke('is-store-build'),
  getI18nBundle: () => ipcRenderer.invoke('get-i18n-bundle'),
  getAppPrefs: () => ipcRenderer.invoke('get-app-prefs'),
  updateAppPrefs: (prefs) => ipcRenderer.invoke('update-app-prefs', prefs),
  getMicPermissions: () => ipcRenderer.invoke('get-mic-permissions'),
  resetMicPermissions: (origin) => ipcRenderer.invoke('reset-mic-permissions', origin),
  clearSessionData: (modelKey) => ipcRenderer.invoke('clear-session-data', modelKey),
  onPrefsUpdated: (callback) => {
    const listener = (_event, prefs) => callback(prefs);
    ipcRenderer.on('prefs-updated', listener);
    return () => ipcRenderer.removeListener('prefs-updated', listener);
  },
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
