const { app, BrowserWindow, ipcMain} = require("electron");
const { GoogleGenAI } = require('@google/genai');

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

ipcMain.handle('changeState', async (event, state) => {
  return state === true ? "yay" : "no";
});

ipcMain.handle('testGemini', async () => {
  joke = await testGemini();
  return joke;
});

ipcMain.handle('testGeminiResponse', async (event, prompt) => {
  response = await testGemini(prompt);
  return response;
})

async function testGemini(prompt="tell me a joke"){
  
  console.log("testing gemini");
  var stuff = '';

  try {
    const gemini = new GoogleGenAI({
      apiKey: 'AIzaSyBvoX_BBVn3BR1iLDLVxp4Sxzx_tFVMk7Q'
    });

    const tools = [
      {
        googleSearch: {}
      }
    ];

    const config = {
      thinkingConfig: {
        thinkingBudget: 0
      },
      tools,
      systemInstruction: [
        {
          text: prompt
        }
      ]
    };

    const model = 'gemini-2.0-flash';
    const contents = [
      {
        role: 'user',
        parts: [
          {
            text: prompt
          }
        ]
      }
    ];

    const response = await gemini.models.generateContentStream({
      model,
      config,
      contents
    });

    for await (const chunk of response){
      console.log(chunk.text);
      stuff += chunk.text;
    }

    return stuff;

  } catch (error) {
    console.error("ERROR RUNNING GEMINI", error);
    throw error;
  }

}