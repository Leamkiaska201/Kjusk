
const STORAGE_KEY = "kjusk_chats_v1";
const AI_URL = "https://kjuskai.leam-focksy.workers.dev/";
const SEARCH_KEY = "kjusk_web_search_enabled_v1";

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

function readPersonality() {
  const defaults = {
    freundlichkeit: 75,
    humor: 60,
    frechheit: 45,
    sachlichkeit: 70,
    empathie: 75,
    kreativitaet: 65,
    direktheit: 60
  };

  try {
    const saved = JSON.parse(
      localStorage.getItem("kjusk_persoenlichkeit")
    ) || {};

    const result = {};

    const names = {
      freundlichkeit: "Freundlichkeit",
      humor: "Humor",
      frechheit: "Frechheit",
      sachlichkeit: "Sachlichkeit",
      empathie: "Empathie",
      kreativitaet: "Kreativität",
      direktheit: "Direktheit"
    };

    for (const key of Object.keys(defaults)) {
      const value = saved[names[key]] ?? saved[key];

      result[key] = Number.isFinite(value)
        ? Math.max(0, Math.min(100, value))
        : defaults[key];
    }

    return result;
  } catch {
    return defaults;
  }
}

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

function readSearchEnabled() {
  try {
    return localStorage.getItem(SEARCH_KEY) !== "false";
  } catch {
    return true;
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

    if (message.role === "assistant" &&
        Array.isArray(message.sources) &&
        message.sources.length > 0) {

      const sourceBox = document.createElement("div");
      sourceBox.className = "kjusk-sources";

      const heading = document.createElement("strong");
      heading.textContent = "Quellen";
      sourceBox.appendChild(heading);

      message.sources.forEach((source, index) => {
        if (!source.url) return;

        try {
          const url = new URL(source.url);

          if (!["http:", "https:"].includes(url.protocol)) return;

          const link = document.createElement("a");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = `${index + 1}. ${source.title || url.hostname}`;

          sourceBox.appendChild(link);
        } catch {
          // Ungültige Links werden nicht angezeigt.
        }
      });

      if (sourceBox.querySelectorAll("a").length > 0) {
        messages.appendChild(sourceBox);
      }
    }
  });

  messages.scrollTop = messages.scrollHeight;
}

function addMessage(role, text, chatId = activeChatId, sources = []) {
  const chat = chats.find(item => item.id === chatId);
  if (!chat) return;

  chat.messages.push({
    role,
    text,
    sources: Array.isArray(sources) ? sources : [],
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
        responseStyle: readResponseStyle(),
        searchEnabled: readSearchEnabled()
      })
    });

    const rawResponse = await response.text();

    let data;

    try {
      data = JSON.parse(rawResponse);
    } catch {
      throw new Error(
        "Cloudflare hat keine gültige JSON-Antwort gesendet. HTTP-Status: " +
        response.status
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error || "Cloudflare-Fehler. HTTP-Status: " + response.status
      );
    }

    if (!data.reply) {
      throw new Error("Kjusk hat keine Antwort erhalten.");
    }

    addMessage(
      "assistant",
      data.reply,
      chatId,
      data.sources || []
    );

  } catch (error) {
    console.error("Kjusk KI Fehler:", error);

    addMessage(
      "assistant",
      "KI-Fehler: " + String(error.message || error),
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

if (typeof window.kjuskToggleSidebar !== "function") {
  document.getElementById("menuButton").addEventListener("click", () => {
    sidebar.classList.toggle("closed");
  });
}

if (chats.length > 0) {
  activeChatId = chats[0].id;
} else {
  createChat();
}

renderChats();
renderMessages();
