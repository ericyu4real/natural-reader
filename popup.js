const byId = id => document.getElementById(id);
const keyInput = byId("key");
const statusLine = byId("status");
const panels = ["settings", "saved", "confirm"];

function showPanel(active, focusId) {
  keyInput.value = "";
  updatePreview();
  byId("help").open = false;
  statusLine.textContent = "";
  statusLine.classList.remove("error");
  byId("retry").hidden = true;
  for (const id of panels) byId(id).hidden = id !== active;
  if (focusId) byId(focusId).focus();
}

function showError(message) {
  byId("retry").hidden = panels.some(id => !byId(id).hidden);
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
  byId("provider").textContent = response.provider || "";
  byId("intro").hidden = saved;
  byId("manage").open = false;
  showPanel(saved ? "saved" : "settings", saved ? "guide" : "key");
  if (message.type === "SAVE_KEY") statusLine.textContent = "Key saved.";
  if (message.type === "REMOVE_KEY") statusLine.textContent = "Key removed from this device.";
}

function updatePreview() {
  const provider = detectProvider(keyInput.value.trim());
  byId("detected").textContent = provider ? provider + " detected" : "";
  byId("recipient").textContent = provider === "Gemini" ? "Google" : provider || "Your provider";
  byId("routing").hidden = Boolean(provider && provider !== "OpenRouter");
  statusLine.textContent = "";
}

keyInput.addEventListener("input", updatePreview);
byId("settings").addEventListener("submit", async event => {
  event.preventDefault();
  const key = keyInput.value.trim();
  const provider = detectProvider(key);
  if (!provider) {
    showError("Paste a complete OpenRouter, OpenAI project or Gemini API key. Unknown formats can’t be routed safely.");
    keyInput.focus();
    return;
  }
  if (provider !== "OpenRouter") {
    try {
      const allowed = await chrome.permissions.request({ origins: [originFor(provider)] });
      if (!allowed) return showError("Access declined. Your saved key hasn’t changed.");
    } catch {
      return showError("Couldn’t request access. Reopen the popup and try again.");
    }
  }
  await updateSettings({ type: "SAVE_KEY", key });
});

byId("retry").onclick = () => updateSettings({ type: "GET_KEY_STATUS" });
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
