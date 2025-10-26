const { app, BrowserWindow, ipcMain, ipcRenderer} = require("electron");

const { GoogleGenAI, Modality} = require('@google/genai');
const fs = require('node:fs')

var courseprompt = `Take this topic and create around 10 in-depth mini lessons on it. 
Each mini lesson must be a complete, standalone module — assume the student knows nothing beforehand. 
Each lesson must contain all explanations, definitions, formulas, proofs, and context necessary for understanding the topic of that specific mini lesson and for solving its problems, without relying on any other lesson. 
Do NOT summarize; teach comprehensively. Focus on depth and clarity rather than brevity. 
If a question requires a concept, that concept MUST be clearly explained in the same lesson.
Again, do not just describe the lesson plan/lessons, actually create fully fleshed out lessons.


### OUTPUT FORMAT RULES (MANDATORY)
1. Output must be **pure JSON**, not markdown, text, or code blocks. Do not have markdown formatting inside of the lessons either, as the rendering engine for the lesson does not support markdown. 
2. Output must be a **single JSON array**:  
   [
     {
       "title": "string",
       "description": "string",
       "examples": ["string", "string"],
       "problems": ["string", "string"],
       "solutions": ["number" or "string depending on topic"],
       "sources": ["string", "string"]
     },
     ...
   ]
3. Every string must use **double quotes**.
4. Do NOT include any text before or after the JSON array.
5. Do NOT include comments, markdown fences, labels, or explanation text.
6. Do NOT include trailing commas or special tokens (like [1], [object], etc).
7. The output must be valid JSON that can be parsed directly with JSON.parse().

Each lesson object should fully teach its topic and include real, verifiable "sources" (such as Khan Academy or reputable educational YouTube videos).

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
      apiKey: 'YOUR_API_KEY'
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

    const model = 'gemini-2.5-flash';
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
    const gemini = new GoogleGenAI({ apiKey: 'YOUR_API_KEY' });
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
const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } = require('firebase/auth');

const firebaseConfig = {
  //put your config here
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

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

async function verifyUser(username, password){
  if (!username || !password) return { success: false, message: 'Missing credentials' };
  
  try {
    const userCredential = await signInWithEmailAndPassword(auth, username, password);
    const user = userCredential.user;
    return { 
      success: true, 
      message: 'Login successful', 
      user: {
        uid: user.uid,
        email: user.email
      }
    };
  } catch (error) {
    console.error('Login error:', error);
    let errorMessage = 'Login failed';
    
    switch (error.code) {
      case 'auth/configuration-not-found':
        errorMessage = 'Authentication not configured. Please enable Email/Password authentication in Firebase Console';
        break;
      case 'auth/user-not-found':
        errorMessage = 'No account found with this email';
        break;
      case 'auth/wrong-password':
        errorMessage = 'Incorrect password';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address';
        break;
      case 'auth/user-disabled':
        errorMessage = 'This account has been disabled';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many failed attempts. Please try again later';
        break;
      default:
        errorMessage = error.message || 'Login failed';
    }
    
    return { success: false, message: errorMessage };
  }
}

async function createUser(username, password){
  if (!username || !password) return { success: false, message: 'Missing credentials' };
  
  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(username)) {
    return { success: false, message: 'Please enter a valid email address' };
  }
  
  // Password strength validation
  if (password.length < 6) {
    return { success: false, message: 'Password must be at least 6 characters long' };
  }
  
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, username, password);
    const user = userCredential.user;
    return { 
      success: true, 
      message: 'Account created successfully', 
      user: {
        uid: user.uid,
        email: user.email
      }
    };
  } catch (error) {
    console.error('Registration error:', error);
    let errorMessage = 'Registration failed';
    
    switch (error.code) {
      case 'auth/configuration-not-found':
        errorMessage = 'Authentication not configured. Please enable Email/Password authentication in Firebase Console';
        break;
      case 'auth/email-already-in-use':
        errorMessage = 'An account with this email already exists';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address';
        break;
      case 'auth/weak-password':
        errorMessage = 'Password is too weak. Please choose a stronger password';
        break;
      case 'auth/operation-not-allowed':
        errorMessage = 'Email/password accounts are not enabled';
        break;
      default:
        errorMessage = error.message || 'Registration failed';
    }
    
    return { success: false, message: errorMessage };
  }
}