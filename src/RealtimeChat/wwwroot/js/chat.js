"use strict";

// SignalR real-time chat client: rooms, presence and typing indicators.

const connection = new signalR.HubConnectionBuilder()
  .withUrl("/chathub")
  .withAutomaticReconnect()
  .build();

const userNameInput = document.getElementById("userName");
const roomInput = document.getElementById("room");
const joinBtn = document.getElementById("joinBtn");
const statusEl = document.getElementById("status");
const presenceEl = document.getElementById("presence");
const messagesEl = document.getElementById("messages");
const typingEl = document.getElementById("typing");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

let currentRoom = "general";
let typingTimeout = null;
let lastTypingSent = 0;

function addMessage(user, message, time) {
  const li = document.createElement("li");
  const name = document.createElement("strong");
  name.textContent = user;
  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = time || "";
  const body = document.createElement("div");
  body.textContent = message;
  li.append(name, meta, body);
  messagesEl.appendChild(li);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addSystem(text) {
  const li = document.createElement("li");
  li.className = "system";
  li.textContent = text;
  messagesEl.appendChild(li);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setConnected(connected) {
  messageInput.disabled = !connected;
  sendBtn.disabled = !connected;
  statusEl.textContent = connected ? `Connected to #${currentRoom}` : "Not connected";
}

connection.on("ReceiveMessage", (user, message, time) => addMessage(user, message, time));
connection.on("UserJoined", (user) => addSystem(`${user} joined the room`));
connection.on("UserLeft", (user) => addSystem(`${user} left the room`));
connection.on("PresenceUpdated", (users) => {
  presenceEl.innerHTML = "";
  users.forEach((u) => {
    const li = document.createElement("li");
    li.textContent = u;
    presenceEl.appendChild(li);
  });
});
connection.on("UserTyping", (user) => {
  typingEl.textContent = `${user} is typing…`;
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => (typingEl.textContent = ""), 2000);
});

connection.onreconnecting(() => setConnected(false));
connection.onreconnected(async () => {
  await connection.invoke("JoinRoom", userNameInput.value.trim() || "Anonymous", currentRoom);
  setConnected(true);
});
connection.onclose(() => setConnected(false));

joinBtn.addEventListener("click", async () => {
  const userName = userNameInput.value.trim() || "Anonymous";
  currentRoom = roomInput.value.trim() || "general";
  try {
    if (connection.state === signalR.HubConnectionState.Disconnected) {
      await connection.start();
    }
    await connection.invoke("JoinRoom", userName, currentRoom);
    setConnected(true);
    messageInput.focus();
  } catch (err) {
    statusEl.textContent = "Connection failed — is the server running?";
    console.error(err);
  }
});

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text) return;
  messageInput.value = "";
  try {
    await connection.invoke("SendMessage", currentRoom, text);
  } catch (err) {
    console.error(err);
  }
}

sendBtn.addEventListener("click", sendMessage);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    sendMessage();
    return;
  }
  // Throttle typing notifications to at most one every 1.5 seconds.
  const now = Date.now();
  if (now - lastTypingSent > 1500) {
    lastTypingSent = now;
    connection.invoke("SendTyping", currentRoom).catch(() => {});
  }
});
