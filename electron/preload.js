/* Specimen — ponte fra interfaccia e processo principale: una sola funzione esposta. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('specimenNative', {
  request: (req) => ipcRenderer.invoke('net:request', req),
  savePdf: (req) => ipcRenderer.invoke('pdf:save', req),
  syncStart: () => ipcRenderer.invoke('sync:start'),
  syncStop: () => ipcRenderer.invoke('sync:stop'),
  onSyncRequest: (callback) => ipcRenderer.on('sync:request', (_event, msg) => callback(msg)),
  onSyncStopped: (callback) => ipcRenderer.on('sync:stopped', (_event, reason) => callback(reason)),
  syncReply: (id, result) => ipcRenderer.send('sync:reply', { id, result }),
});
