
const STORAGE_KEY = "kjusk_chats_v1";

const chatList = document.getElementById("chatList");
const messages = document.getElementById("messages");
const input = document.getElementById("userInput");
const sidebar = document.getElementById("sidebar");

let chats = loadChats();
let activeChatId = null;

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

function addMessage(role, text) {
  const chat = getActiveChat();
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
  renderMessages();
}

function sendMessage() {
  const text = input.value.trim();
  if (!text) return;

  if (!getActiveChat()) {
    createChat();
  }

  input.value = "";
  addMessage("user", text);

  // Vorläufige Demo-Antwort.
  // Die echte KI-Anbindung kommt später.
  setTimeout(() => {
    addMessage(
      "kjusk",
      "Ich habe deine Nachricht gespeichert! Meine echte KI-Anbindung bauen wir als nächsten Schritt ein."
    );
  }, 400);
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

document.getElementById("menuButton").addEventListener("click", () => {
  sidebar.classList.toggle("closed");
});

// Bereits gespeicherte Chats beim Start laden.
if (chats.length > 0) {
  activeChatId = chats[0].id;
} else {
  createChat();
}

renderChats();
renderMessages();
