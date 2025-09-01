const { app, BrowserWindow, ipcMain} = require("electron");
const { GoogleGenAI, Modality} = require('@google/genai');
const fs = require('node:fs')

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

ipcMain.handle('testTTI', (event, text) => {
  createImage(text);
})

async function createImage(text) {
  const ai = new GoogleGenAI({ apiKey: "AIzaSyBvoX_BBVn3BR1iLDLVxp4Sxzx_tFVMk7Q" });

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash-preview-image-generation",
    contents: text,
    config: {
      responseModalities: [Modality.TEXT, Modality.IMAGE],
      imageQuality: "high",
      resolution: "1024x1024",
      steps: 50,
      temperature: 2
    },
  });
  for (const part of response.candidates[0].content.parts) {
    if (part.text) {
      console.log(part.text);
    } else if (part.inlineData) {
      const imageData = part.inlineData.data;
      const buffer = Buffer.from(imageData, "base64");
      fs.writeFileSync("Image1.png", buffer);
      console.log("Image saved as gemini-native-image.png");
    }
  }
}