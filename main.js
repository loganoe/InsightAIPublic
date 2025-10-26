const { app, BrowserWindow, ipcMain, ipcRenderer} = require("electron");

const { GoogleGenAI, Modality} = require('@google/genai');
const fs = require('node:fs')

var courseprompt = `Take this topic and make around 10 detailed mini lessons on the topic. 
Output ONLY array (in JSON format) of objects with the keys title, description examples, 
problems, solutions to the problems, and sources which is an array of real sources. These should be reliable
sources the user can use for further information on the topic. 
These can be Khan academy links that are REAL, or youtube videos on the topic, or any other helpful sources. 
 ***Solutions should always be a number if the topic relates to math***. 
The title should be a short title for the lesson and the description 
should be a detailed description of the lesson material, as well as the actual material. ONLY OUTPUT THE ABOVE SPECIFIED STUFF, NO BRACKETS SUCH AS [2, 1] or [4] or
the word object at the end of the JSON. 
The topic is: `;
var myLessons = []; 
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

ipcMain.handle('verifyUser', async (event, username, password) => {
  return verifyUser(username, password);
});

ipcMain.handle('createUser', async (event, username, password) => {
  return createUser(username, password);
});

ipcMain.handle('testGemini', async () => {
  joke = await testGemini();
  return joke;
});

ipcMain.handle('testGeminiResponse', async (event, prompt, difficulty) => {
  response = await testGemini(prompt, difficulty);
  myLessons.push(response); 
  return response;
})


async function testGemini(prompt="tell me a joke", difficulty){
  
  prompt = `${prompt}, THE DIFFICULTY OF THE COURSE IS ${difficulty}`;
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
          text: courseprompt + prompt
        }
      ]
    };

    const model = 'gemini-2.0-flash';
    const contents = [
      {
        role: 'user',
        parts: [
          {
            text: courseprompt + prompt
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
    stuff = stripJsonCodeBlock(stuff);
    stuff = extractJsonObjects(stuff);
    console.log(stuff);
    console.log(typeof stuff);
    return stuff;

  } catch (error) {
    console.error("ERROR RUNNING GEMINI", error);
    throw error;
  }

}

ipcMain.handle('checkAnswer', async (event, question, userAnswer, correctAnswer) => {
  const result = await checkAnswer(question, userAnswer, correctAnswer);
  return result;
})
ipcMain.handle('getLessons', async () => {
  return myLessons; 
})
async function checkAnswer(question, userAnswer, correctAnswer){
  const prompt = `Here is a question, an answer that the user gave, and the correct answer. Your job is to determine whether the user's answer is close enough to the correct answer or conveys the same idea. If it is sufficiently correct, reply exactly with the word: YES. Otherwise reply with concise, constructive feedback explaining what's wrong or missing.\n\nQuestion: ${question}\nUser's answer: ${userAnswer}\nCorrect answer: ${correctAnswer}`;

  try {
    const gemini = new GoogleGenAI({ apiKey: 'AIzaSyBvoX_BBVn3BR1iLDLVxp4Sxzx_tFVMk7Q' });
    const model = 'gemini-2.5-flash-lite';
    const contents = [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ];

    const response = await gemini.models.generateContent({
      model,
      contents,
      config: {
        responseModalities: [Modality.TEXT]
      }
    });

    let out = '';
    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.text) out += part.text;
    }

    out = out.trim();
    return out;
  } catch (err) {
    console.error('checkAnswer error', err);
    return `ERROR: ${err.message || err}`;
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

function stripJsonCodeBlock(str) {
  const match = str.match(/\{[\s\S]*\}/);
  return match ? match[0].trim() : '';
}

function parseMaybeJSON(value) {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function extractJsonObjects(str) {
  const matches = str.match(/\{[\s\S]*?\}/g);
  if (!matches) return [];
  return matches.map(objStr => {
    try {
      return JSON.parse(objStr);
    } catch {
      return null;
    }
  }).filter(Boolean);
}

ipcMain.handle("saveData", async (event, jsonData, courseTitle) => {
  await saveData(jsonData, courseTitle);
})

ipcMain.handle("fetchData", async (event) => {
  const savedLessons = await fetchData();
  return savedLessons;
})

const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, addDoc } = require("firebase/firestore");
// const { getAuth, signInAnonymously } = require('firebase/auth');

const firebaseConfig = {
  apiKey: "AIzaSyCVh-JmvGfeD9S5Cr6jdYzfxi2LGu0wee0",
  authDomain: "insightai-jmblkv.firebaseapp.com",
  projectId: "insightai-jmblkv",
  storageBucket: "insightai-jmblkv.firebasestorage.app",
  messagingSenderId: "700616807889",
  appId: "1:700616807889:web:060e87ffd91d92e368fcf0",
  measurementId: "G-90JK03503M"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// const auth = getAuth();
// signInAnonymously(auth);

async function saveData(jsonData, courseTitle){
  const jsonifiedData = {[courseTitle]:jsonData};
  try {
    await addDoc(collection(db, "json-lesson-data"), jsonifiedData);
    console.log("Document/Lesson Saved");
  } catch (e) {
    console.error("Error saving data to firebase database");
    console.log(e);
  }
}

async function fetchData(){
  const querySnapshot = await getDocs(collection(db, "json-lesson-data"));
  const data = [];
  querySnapshot.forEach((doc) => {
    data.push(doc.data());
  });
  return data;
}

function verifyUser(username, password){
  if (!username || !password) return { success: false, message: 'Missing credentials' };
  if (username === 'demo' && password === 'demo') return { success: true, message: 'Verified' };
  return { success: false, message: 'Invalid username or password' };
}

function createUser(username, password){
  if (!username || !password) return { success: false, message: 'Missing credentials' };
  return { success: true, message: 'User created (dummy)' };
}