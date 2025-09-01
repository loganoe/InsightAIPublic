const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    changeState: (checked) => ipcRenderer.invoke('changeState', checked),
    testGemini: () => ipcRenderer.invoke('testGemini'),
    testGeminiResponse: (prompt) => ipcRenderer.invoke('testGeminiResponse', prompt),
    testTextToImage: (text) => ipcRenderer.invoke("testTTI", text)
});