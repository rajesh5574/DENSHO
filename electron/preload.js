const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('densho', {
  isElectron: true,

  selectFolder: () =>
    ipcRenderer.invoke('select-folder'),

  selectProjectFolder: () =>
    ipcRenderer.invoke('select-project-folder'),

  selectIcon: () =>
    ipcRenderer.invoke('select-icon'),

  openFolder: (path) =>
    ipcRenderer.invoke('open-folder', path),

  openExternal: (url) =>
    ipcRenderer.invoke('open-external', url),

  startBuild: (config) =>
    ipcRenderer.invoke('start-build', config),

  onBuildLog: (callback) =>
    ipcRenderer.on('build-log', (_event, msg) => callback(msg)),

  offBuildLog: () =>
    ipcRenderer.removeAllListeners('build-log'),

  checkNode: () =>
    ipcRenderer.invoke('check-node'),
});