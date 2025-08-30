const { app, BrowserWindow, ipcMain} = require("electron");

function createWindow() {
  const path = require('path');
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.loadFile("index.html");
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle('dialog:changeState', async (event, state) => {
  return state === true ? "yay" : "no";
});