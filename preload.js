const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    changeState: (checked) => ipcRenderer.invoke('dialog:changeState', checked)
});