const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "google/gemini-3.8-flash";
const storageReady = chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

async function getKey() {
  await storageReady;
  return (await chrome.storage.local.get("openRouterKey")).openRouterKey;
}

async function handleSettings({ type, key }) {
  await storageReady;
  if (type === "SAVE_KEY") {
    if (typeof key !== "string" || !/^[!-~]{1,512}$/.test(key.trim())) {
      return { ok: false, error: "Paste a valid OpenRouter key without spaces." };
    }
    await chrome.storage.local.set({ openRouterKey: key.trim() });
  } else if (type === "REMOVE_KEY") {
    await chrome.storage.local.remove("openRouterKey");
  }
  return { ok: true, configured: Boolean(await getKey()) };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("popup.html")) return;
  if (!["GET_KEY_STATUS", "SAVE_KEY", "REMOVE_KEY"].includes(message?.type)) return;
  handleSettings(message).then(respond, () => respond({ ok: false, error: "Chrome storage is unavailable. Please retry." }));
  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "natural-reader-translate",
      title: "Translate to Chinese",
      contexts: ["selection"]
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "natural-reader-translate" && tab?.id) translateTabSelection(tab.id, info.frameId);
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "translate-selection") return;
  const active = tab || (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (active?.id) translateTabSelection(active.id);
});

async function translateTabSelection(tabId, frameId = 0) {
  try {
    const target = { tabId, frameIds: [frameId] };
    const [{ documentId, result }] = await chrome.scripting.executeScript({ target, files: ["content.js"] });
    const { selection, requestId, needsStyles } = result;
    if (needsStyles) {
      await chrome.scripting.insertCSS({ target: { tabId, documentIds: [documentId] }, files: ["content.css"] });
    }
    // Never deliver a translation to a different page after navigation.
    const send = (type, fields) => chrome.tabs.sendMessage(tabId, { type, requestId, ...fields }, { documentId });
    await send("SHOW_LOADING");
    try {
      if (selection.tooLong) throw new Error("选中文字过长。请每次选择 500 个字符以内的内容。");
      if (!selection.text) throw new Error("请先选择要翻译的文字。");
      const key = await getKey().catch(() => { throw new Error("无法读取密钥，请重新打开扩展后重试。"); });
      if (!key) throw new Error("请点击 Natural Reader 扩展图标，保存你的 OpenRouter API Key。");
      const translation = await translateWithOpenRouter(selection, key);
      await send("SHOW_RESULT", { translation });
    } catch (error) {
      await send("SHOW_ERROR", { message: error.message });
    }
  } catch {
    // Chrome blocks scripting on protected pages and some embedded frames.
    console.warn("Natural Reader could not access the selected page.");
  }
}

async function translateWithOpenRouter(selection, key) {
  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(25000),
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${key}`,
      "X-OpenRouter-Title": "Natural Reader"
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.1,
      max_tokens: 512,
      reasoning: { effort: "low" },
      messages: [
        {
          role: "system",
          content: "Automatically detect the source language. Translate only the selected content into natural, native-sounding Simplified Chinese. Use the surrounding context to understand its meaning, but do not translate the surrounding context. Return only the translation."
        },
        {
          role: "user",
          content: `SELECTED TEXT (answer only this):\n${selection.text}\n\nSURROUNDING CONTEXT (use only to infer meaning):\n${selection.context}`
        }
      ]
    })
  }).catch(error => {
    if (error.name === "TimeoutError") throw new Error("翻译超时，请稍后重试。");
    throw new Error("无法连接 OpenRouter，请检查网络后重试。");
  });

  if (!response.ok) {
    const errors = {
      401: "API Key 无效，请点击扩展图标更换密钥。",
      402: "OpenRouter 余额不足。",
      429: "请求过于频繁，请稍后重试。"
    };
    throw new Error(errors[response.status] || `OpenRouter 请求失败 (${response.status})。`);
  }
  const data = await response.json().catch(() => null);
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === "length") throw new Error("译文未完成，请缩短选中文字后重试。");
  const message = choice?.message;
  const content = typeof message?.content === "string"
    ? message.content
    : Array.isArray(message?.content)
      ? message.content.map((part) => typeof part === "string" ? part : part?.text || "").join("")
      : "";
  if (!content.trim()) throw new Error("模型未返回翻译，请重试。");
  return content.trim();
}
