const byId = id => document.getElementById(id);
const keyInput = byId("key");
const statusLine = byId("status");
const panels = ["settings", "saved", "confirm"];

function showPanel(active, focusId) {
  keyInput.value = "";
  statusLine.textContent = "";
  for (const id of panels) byId(id).hidden = id !== active;
  if (focusId) byId(focusId).focus();
}

function showError(message) {
  statusLine.classList.add("error");
  statusLine.textContent = message;
}

async function updateSettings(message) {
  const controls = document.querySelectorAll("button, input");
  for (const control of controls) control.disabled = true;
  let response;
  try {
    response = await chrome.runtime.sendMessage(message);
  } catch {
    showError("Couldn’t reach Natural Reader. Reopen the extension and try again.");
    return;
  } finally {
    for (const control of controls) control.disabled = false;
  }

  if (!response?.ok) {
    showError(response?.error || "Couldn’t access settings. Please try again.");
    return;
  }

  byId("cancel").hidden = !response.configured;
  const saved = response.configured;
  showPanel(saved ? "saved" : "settings", saved ? "replace" : "key");
  statusLine.classList.remove("error");
  if (message.type === "SAVE_KEY") statusLine.textContent = "Key saved on this device.";
  if (message.type === "REMOVE_KEY") statusLine.textContent = "Key removed from this device.";
}

byId("settings").addEventListener("submit", event => {
  event.preventDefault();
  const key = keyInput.value.trim();
  if (!key) {
    showError("Enter your OpenRouter API key.");
    keyInput.focus();
    return;
  }
  updateSettings({ type: "SAVE_KEY", key });
});

byId("replace").onclick = () => showPanel("settings", "key");
byId("cancel").onclick = () => showPanel("saved", "replace");
byId("remove").onclick = () => showPanel("confirm", "keep");
byId("keep").onclick = () => showPanel("saved", "remove");
byId("delete").onclick = () => updateSettings({ type: "REMOVE_KEY" });

updateSettings({ type: "GET_KEY_STATUS" });
chrome.commands.getAll().then(commands => {
  const shortcut = commands.find(command => command.name === "translate-selection")?.shortcut;
  if (shortcut) {
    document.querySelector("kbd").textContent = shortcut;
    byId("shortcut").hidden = false;
  }
});
