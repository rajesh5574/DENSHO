const { contextBridge, ipcRenderer } = require('electron');

// Expose safe API to Angular
contextBridge.exposeInMainWorld('densho', {

  // Select output folder
  selectFolder: () => ipcRenderer.invoke('select-folder'),

  // Select project folder
  selectProjectFolder: () => ipcRenderer.invoke('select-project-folder'),

  // Select icon
  selectIcon: () => ipcRenderer.invoke('select-icon'),

  // Open output folder in explorer
  openFolder: (path) => ipcRenderer.invoke('open-folder', path),

  // Start the build
  startBuild: (config) => ipcRenderer.invoke('start-build', config),

  // Listen for build logs streamed from main process
  onBuildLog: (callback) => {
    ipcRenderer.on('build-log', (event, msg) => callback(msg));
  },

  // Remove build log listener
  offBuildLog: () => {
    ipcRenderer.removeAllListeners('build-log');
  },

  // Check if running inside Electron
  isElectron: true,
});