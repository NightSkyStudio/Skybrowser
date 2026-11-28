'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nick', {
  action: (type, payload = {}) => ipcRenderer.invoke('browser:action', { type, ...payload }),
  onState: (callback) => {
    ipcRenderer.on('browser:state', (event, state) => callback(state));
  },
  onEvent: (callback) => {
    ipcRenderer.on('browser:event', (event, data) => callback(data));
  },
  platform: process.platform
});
