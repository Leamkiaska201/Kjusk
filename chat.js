
const STORAGE_KEY = "kjusk_chats_v1";
const AI_URL = "https://kjuskai.leam-focksy.workers.dev/";
const SEARCH_KEY = "kjusk_web_search_enabled_v1";

const chatList = document.getElementById("chatList");
const messages = document.getElementById("messages");
const input = document.getElementById("userInput");
const sidebar = document.getElementById("sidebar");
const sendButton = document.getElementById("sendButton");

let chats = loadChats();
let activeChatId = null;
let isSending = false;
let supabase = null;
let currentUser = null;
let cloudReady = false;
let cloudSyncRunning = false;
let typingChatId = null;

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch (error) {
    console.error("Lokales Speichern fehlgeschlagen:", error);
  }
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

    const names = {
      freundlichkeit: "Freundlichkeit",
      humor: "Humor",
      frechheit: "Frechheit",
      sachlichkeit: "Sachlichkeit",
      empathie: "Empathie",
      kreativitaet: "Kreativität",
      direktheit: "Direktheit"
    };

    const result = {};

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
    createdAt: new Date().toISOString(),
    cloudId: null,
    syncedMessageCount: 0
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

    renameButton.addEventListener("click", () => {
      renameChat(chat.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "small-action";
    deleteButton.textContent = "×";
    deleteButton.title = "Chat löschen";

    deleteButton.addEventListener("click", () => {
      deleteChat(chat.id);
    });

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
  } else {
    chat.messages.forEach(message => {
      const element = document.createElement("div");
      element.className = "message " + message.role;
      element.textContent = message.text;
      messages.appendChild(element);

      if (
        message.role === "assistant" &&
        Array.isArray(message.sources) &&
        message.sources.length > 0
      ) {
        const validSources = message.sources.filter(source => {
          try {
            const url = new URL(source.url);
            return ["http:", "https:"].includes(url.protocol);
          } catch {
            return false;
          }
        });

        if (validSources.length) {
          const sourceBox = document.createElement("details");
          sourceBox.className = "kjusk-sources";

          const summary = document.createElement("summary");
          summary.textContent = `Quellen (${validSources.length})`;

          sourceBox.appendChild(summary);

          validSources.forEach((source, index) => {
            const link = document.createElement("a");
            link.href = source.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent =
              `${index + 1}. ${source.title || "Quelle öffnen"}`;

            sourceBox.appendChild(link);
          });

          messages.appendChild(sourceBox);
        }
      }
    });
  }

  // Denk-Animation anzeigen.
  if (chat && typingChatId === chat.id) {
    const typing = document.createElement("div");
    typing.className = "message assistant kjusk-typing";
    typing.setAttribute("aria-label", "Kjusk denkt nach");

    const label = document.createElement("span");
    label.className = "kjusk-typing-label";
    label.textContent = "Kjusk denkt nach";

    const dots = document.createElement("span");
    dots.className = "kjusk-typing-dots";

    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.className = "kjusk-typing-dot";
      dots.appendChild(dot);
    }

    typing.append(label, dots);
    messages.appendChild(typing);
  }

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

    if (text.length > 32) {
      chat.title += "...";
    }
  }

  saveChats();
  renderChats();

  if (activeChatId === chatId) {
    renderMessages();
  }
}

async function syncChatToCloud(chat) {
  if (!supabase || !currentUser || !cloudReady || !chat) {
    return;
  }

  try {
    if (!chat.cloudId) {
      const { data, error } = await supabase
        .from("kjusk_chats")
        .insert({
          owner_id: currentUser.id,
          title: chat.title,
          archived: false
        })
        .select("id")
        .single();

      if (error) throw error;

      chat.cloudId = data.id;
      chat.syncedMessageCount = 0;
      saveChats();
    } else {
      const { error } = await supabase
        .from("kjusk_chats")
        .update({
          title: chat.title,
          updated_at: new Date().toISOString()
        })
        .eq("id", chat.cloudId);

      if (error) throw error;
    }

    const pendingMessages = chat.messages.slice(
      chat.syncedMessageCount || 0
    );

    if (pendingMessages.length) {
      const rows = pendingMessages.map(message => ({
        chat_id: chat.cloudId,
        owner_id: currentUser.id,
        role: message.role,
        content: message.text,
        sources: message.sources || []
      }));

      const { error } = await supabase
        .from("kjusk_messages")
        .insert(rows);

      if (error) throw error;

      chat.syncedMessageCount = chat.messages.length;
      saveChats();
    }
  } catch (error) {
    console.error("Kjusk Cloud-Synchronisierung:", error);
  }
}

async function deleteChatFromCloud(chat) {
  if (!supabase || !currentUser || !chat?.cloudId) {
    return;
  }

  const { error } = await supabase
    .from("kjusk_chats")
    .delete()
    .eq("id", chat.cloudId);

  if (error) {
    console.error("Cloud-Chat konnte nicht gelöscht werden:", error);
  }
}

async function loadCloudChats() {
  if (!supabase || !currentUser || cloudSyncRunning) {
    return;
  }

  cloudSyncRunning = true;

  try {
    // Noch nicht übertragene lokale Chats übernehmen.
    for (const chat of chats) {
      if (!chat.cloudId) {
        await syncChatToCloud(chat);
      }
    }

    const { data: cloudChats, error: chatError } = await supabase
      .from("kjusk_chats")
      .select("*")
      .eq("owner_id", currentUser.id)
      .order("updated_at", { ascending: false });

    if (chatError) throw chatError;

    const result = [];

    for (const cloudChat of cloudChats || []) {
      const { data: cloudMessages, error: messageError } = await supabase
        .from("kjusk_messages")
        .select("*")
        .eq("chat_id", cloudChat.id)
        .order("created_at", { ascending: true });

      if (messageError) throw messageError;

      result.push({
        id: cloudChat.id,
        cloudId: cloudChat.id,
        title: cloudChat.title,
        createdAt: cloudChat.created_at,
        messages: (cloudMessages || []).map(message => ({
          role: message.role,
          text: message.content,
          sources: Array.isArray(message.sources)
            ? message.sources
            : [],
          time: message.created_at
        })),
        syncedMessageCount: (cloudMessages || []).length
      });
    }

    chats = result;
    saveChats();

    activeChatId = chats.length ? chats[0].id : null;

    if (!activeChatId) {
      createChat();
    }

    cloudReady = true;
    renderChats();
    renderMessages();

  } catch (error) {
    console.error("Cloud-Chats konnten nicht geladen werden:", error);
    cloudReady = false;
  } finally {
    cloudSyncRunning = false;
  }
}

async function initializeCloud() {
  try {
    const authModule = await import("./auth.js");
    supabase = authModule.supabase;

    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    currentUser = data.session?.user || null;

    if (currentUser) {
      await loadCloudChats();
    }

    supabase.auth.onAuthStateChange(async (_event, session) => {
      currentUser = session?.user || null;

      if (currentUser) {
        cloudReady = false;
        await loadCloudChats();
      } else {
        cloudReady = false;
      }
    });

  } catch (error) {
    console.warn(
      "Supabase ist momentan nicht verfügbar. Lokale Chats bleiben aktiv.",
      error
    );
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
  sendButton.disabled = true;

  addMessage("user", text, chatId);

  // Animation starten.
  typingChatId = chatId;
  renderMessages();

  try {
    const chat = chats.find(item => item.id === chatId);

    if (cloudReady) {
      await syncChatToCloud(chat);
    }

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

    if (cloudReady) {
      await syncChatToCloud(chats.find(item => item.id === chatId));
    }

  } catch (error) {
    console.error("Kjusk KI Fehler:", error);

    addMessage(
      "assistant",
      "KI-Fehler: " + String(error.message || error),
      chatId
    );

    if (cloudReady) {
      await syncChatToCloud(chats.find(item => item.id === chatId));
    }

  } finally {
    typingChatId = null;
    isSending = false;
    sendButton.disabled = false;
    renderMessages();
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

  if (cloudReady) {
    syncChatToCloud(chat);
  }
}

function deleteChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  const confirmed = confirm(
    "Möchtest du diesen Chat wirklich löschen?"
  );

  if (!confirmed) return;

  deleteChatFromCloud(chat);

  chats = chats.filter(item => item.id !== id);

  if (activeChatId === id) {
    activeChatId = chats.length ? chats[0].id : null;
  }

  saveChats();
  renderChats();
  renderMessages();
}

function installTypingAnimationStyles() {
  if (document.getElementById("kjuskTypingStyles")) return;

  const style = document.createElement("style");
  style.id = "kjuskTypingStyles";
  style.textContent = `
    .kjusk-typing {
      display: flex;
      align-items: center;
      gap: 10px;
      width: fit-content;
      max-width: 90%;
      color: #b9d8ff;
      background: rgba(30, 75, 125, 0.18);
      border: 1px solid rgba(75, 155, 255, 0.22);
      border-radius: 14px;
      padding: 11px 15px;
      margin: 10px 0;
      box-shadow: 0 0 18px rgba(45, 130, 255, 0.08);
    }

    .kjusk-typing-label {
      font-size: 13px;
      letter-spacing: 0.2px;
      opacity: 0.9;
    }

    .kjusk-typing-dots {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 12px;
    }

    .kjusk-typing-dot {
      display: block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #55aaff;
      box-shadow: 0 0 8px rgba(85, 170, 255, 0.75);
      animation: kjuskTypingPulse 1.05s infinite ease-in-out;
    }

    .kjusk-typing-dot:nth-child(2) {
      animation-delay: 0.15s;
    }

    .kjusk-typing-dot:nth-child(3) {
      animation-delay: 0.3s;
    }

    @keyframes kjuskTypingPulse {
      0%, 60%, 100% {
        transform: translateY(0);
        opacity: 0.45;
      }
      30% {
        transform: translateY(-5px);
        opacity: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .kjusk-typing-dot {
        animation: none;
        opacity: 0.85;
      }
    }
  `;

  document.head.appendChild(style);
}

installTypingAnimationStyles();

document.getElementById("newChat").addEventListener(
  "click",
  createChat
);

sendButton.addEventListener("click", sendMessage);

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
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

initializeCloud();
