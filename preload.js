const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    changeState: (checked) => ipcRenderer.invoke('changeState', checked),
    testGemini: () => ipcRenderer.invoke('testGemini'),
    testGeminiResponse: (prompt, difficulty) => ipcRenderer.invoke('testGeminiResponse', prompt, difficulty),
    testTextToImage: (text) => ipcRenderer.invoke("testTTI", text),
    checkAnswer: (question, userAnswer, correctAnswer) => ipcRenderer.invoke("checkAnswer", question, userAnswer, correctAnswer),
    saveData: (jsonData, courseTitle) => ipcRenderer.invoke("saveData", jsonData, courseTitle),
    fetchData: () => ipcRenderer.invoke("fetchData"),
    verifyUser: (username, password) => ipcRenderer.invoke('verifyUser', username, password),
    createUser: (username, password) => ipcRenderer.invoke('createUser', username, password)
});