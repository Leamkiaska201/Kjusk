
const STORAGE_KEY = "kjusk_chats_v1";
const AI_URL = "https://kjuskai.leam-focksy.workers.dev/";

const chatList = document.getElementById("chatList");
const messages = document.getElementById("messages");
const input = document.getElementById("userInput");
const sidebar = document.getElementById("sidebar");

let chats = loadChats();
let activeChatId = null;
let isSending = false;

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveChats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

// Liest Kjusks sieben Persönlichkeitseinstellungen.
function readPersonality() {
  const defaults = {
    Freundlichkeit: 75,
    Humor: 60,
    Frechheit: 45,
    Sachlichkeit: 70,
    Empathie: 75,
    Kreativität: 65,
    Direktheit: 60
  };

  try {
    const saved = JSON.parse(
      localStorage.getItem("kjusk_persoenlichkeit")
    ) || {};

    const result = {};

    for (const name of Object.keys(defaults)) {
      const value = saved[name];

      result[name] = Number.isFinite(value)
        ? Math.max(0, Math.min(100, value))
        : defaults[name];
    }

    return result;
  } catch {
    return defaults;
  }
}

// Liest den ausgewählten Antwortstil.
function readResponseStyle() {
  const allowed = [
    "Kurz",
    "Ausführlich",
    "Erklärend",
    "Natürlich",
    "Lustig",
    "Sachlich"
  ];

  try {
    const saved = localStorage.getItem("kjusk_reply_style_v1");
    return allowed.includes(saved) ? saved : "Natürlich";
  } catch {
    return "Natürlich";
  }
}

function createChat() {
  const chat = {
    id: Date.now().toString() + Math.random().toString(16).slice(2),
    title: "Neuer Chat",
    messages: [],
    createdAt: new Date().toISOString()
  };

  chats.unshift(chat);
  activeChatId = chat.id;
  saveChats();
  renderChats();
  renderMessages();

  input.focus();

  if (window.innerWidth <= 650) {
    sidebar.classList.add("closed");
  }
}

function getActiveChat() {
  return chats.find(chat => chat.id === activeChatId);
}

function renderChats() {
  chatList.innerHTML = "";

  chats.forEach(chat => {
    const item = document.createElement("div");
    item.className = "chat-item" +
      (chat.id === activeChatId ? " active" : "");

    const openButton = document.createElement("button");
    openButton.className = "chat-open";
    openButton.textContent = chat.title;
    openButton.title = chat.title;

    openButton.addEventListener("click", () => {
      activeChatId = chat.id;
      renderChats();
      renderMessages();

      if (window.innerWidth <= 650) {
        sidebar.classList.add("closed");
      }
    });

    const actions = document.createElement("div");
    actions.className = "chat-actions";

    const renameButton = document.createElement("button");
    renameButton.className = "small-action";
    renameButton.textContent = "✎";
    renameButton.title = "Chat umbenennen";
    renameButton.addEventListener("click", () => renameChat(chat.id));

    const deleteButton = document.createElement("button");
    deleteButton.className = "small-action";
    deleteButton.textContent = "×";
    deleteButton.title = "Chat löschen";
    deleteButton.addEventListener("click", () => deleteChat(chat.id));

    actions.append(renameButton, deleteButton);
    item.append(openButton, actions);
    chatList.appendChild(item);
  });
}

function renderMessages() {
  messages.innerHTML = "";

  const chat = getActiveChat();

  if (!chat || chat.messages.length === 0) {
    const welcome = document.createElement("div");
    welcome.className = "welcome";

    const orb = document.createElement("div");
    orb.className = "orb";

    const heading = document.createElement("h1");
    heading.textContent = "Hallo, ich bin Kjusk.";

    const description = document.createElement("p");
    description.textContent = "Deine KI. Dein Gespräch. Deine Welt.";

    welcome.append(orb, heading, description);
    messages.appendChild(welcome);
    return;
  }

  chat.messages.forEach(message => {
    const element = document.createElement("div");
    element.className = "message " + message.role;
    element.textContent = message.text;
    messages.appendChild(element);
  });

  messages.scrollTop = messages.scrollHeight;
}

function addMessage(role, text, chatId = activeChatId) {
  const chat = chats.find(item => item.id === chatId);
  if (!chat) return;

  chat.messages.push({
    role,
    text,
    time: new Date().toISOString()
  });

  if (chat.title === "Neuer Chat" && role === "user") {
    chat.title = text.slice(0, 32);
    if (text.length > 32) chat.title += "...";
  }

  saveChats();
  renderChats();

  if (activeChatId === chatId) {
    renderMessages();
  }
}

async function sendMessage() {
  const text = input.value.trim();

  if (!text || isSending) return;

  if (!getActiveChat()) {
    createChat();
  }

  const chatId = activeChatId;

  input.value = "";
  isSending = true;

  const sendButton = document.getElementById("sendButton");
  sendButton.disabled = true;

  addMessage("user", text, chatId);

  try {
    const chat = chats.find(item => item.id === chatId);

    const conversation = chat.messages.map(message => ({
      role: message.role === "user" ? "user" : "assistant",
      content: message.text
    }));

    const response = await fetch(AI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: conversation,
        personality: readPersonality(),
        responseStyle: readResponseStyle()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Die KI-Anfrage ist fehlgeschlagen.");
    }

    if (!data.reply) {
      throw new Error("Kjusk hat keine Antwort erhalten.");
    }

    addMessage("kjusk", data.reply, chatId);

  } catch (error) {
    console.error("Kjusk KI Fehler:", error);

    addMessage(
      "kjusk",
      "Entschuldigung, ich konnte gerade keine Verbindung zur KI herstellen. Bitte versuche es noch einmal.",
      chatId
    );

  } finally {
    isSending = false;
    sendButton.disabled = false;
    input.focus();
  }
}

function renameChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  const newTitle = prompt("Wie soll dieser Chat heißen?", chat.title);

  if (newTitle === null || !newTitle.trim()) return;

  chat.title = newTitle.trim().slice(0, 60);
  saveChats();
  renderChats();
}

function deleteChat(id) {
  const confirmed = confirm("Möchtest du diesen Chat wirklich löschen?");
  if (!confirmed) return;

  chats = chats.filter(chat => chat.id !== id);

  if (activeChatId === id) {
    activeChatId = chats.length ? chats[0].id : null;
  }

  saveChats();
  renderChats();
  renderMessages();
}

document.getElementById("newChat").addEventListener("click", createChat);

document.getElementById("sendButton").addEventListener("click", sendMessage);

input.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

// Verhindert doppeltes Umschalten, falls index.html
// bereits den neuen Menü-Handler bereitstellt.
if (typeof window.kjuskToggleSidebar !== "function") {
  document.getElementById("menuButton").addEventListener("click", () => {
    sidebar.classList.toggle("closed");
  });
}

// Bereits gespeicherte Chats beim Start laden.
if (chats.length > 0) {
  activeChatId = chats[0].id;
} else {
  createChat();
}

renderChats();
renderMessages();
