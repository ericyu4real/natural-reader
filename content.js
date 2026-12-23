(() => {
  // Reuse one listener per document, even after repeated shortcut presses.
  const state = globalThis.naturalReader ??= { requestId: 0 };
  const needsStyles = !state.requestId;
  if (needsStyles) {
    function close() {
      state.card?.remove();
      state.card = null;
      state.requestId++;
    }

    chrome.runtime.onMessage.addListener((message, _sender, respond) => {
      if (!["SHOW_LOADING", "SHOW_ERROR", "SHOW_RESULT"].includes(message.type)) return;
      if (message.requestId === state.requestId) {
        state.card?.remove();
        const card = document.createElement("div");
        state.card = card;
        card.id = "natural-reader-card";
        card.setAttribute("role", "status");
        card.dir = "ltr";
        card.lang = "zh-Hans";
        const add = (className, text = "", tag = "div") => {
          const element = document.createElement(tag);
          element.className = className;
          element.textContent = text;
          card.append(element);
          return element;
        };
        if (message.type === "SHOW_LOADING") {
          card.className = "nr-loading-card";
          const spinner = add("nr-spinner");
          const progress = add("nr-progress", "正在翻译…");
          progress.prepend(spinner);
        } else {
          card.className = "nr-result-card";
          if (message.type === "SHOW_ERROR") {
            card.classList.add("nr-error-card");
            add("nr-error-title", "无法翻译");
            add("nr-error-text", message.message);
          } else {
            add("nr-kicker", "Natural Reader").lang = "en";
            add("nr-translation", message.translation).lang = "zh-Hans";
          }
        }
        const button = add("nr-close", "×", "button");
        button.type = "button";
        button.setAttribute("aria-label", "关闭");
        button.addEventListener("click", close);
        document.documentElement.append(card);
        // Keep the selected line readable when it is near the bottom corner.
        const box = card.getBoundingClientRect();
        const range = window.getSelection();
        if (range?.rangeCount) {
          const rect = range.getRangeAt(0).getBoundingClientRect();
          if (rect.bottom >= box.top && rect.right >= box.left && rect.top > box.height + 24) {
            card.classList.add("nr-above");
          }
        }
      }
      respond(true);
    });
    document.addEventListener("mousedown", event => {
      if (state.card && !state.card.contains(event.target)) close();
    }, true);
    document.addEventListener("keydown", event => {
      if (state.card && event.key === "Escape") close();
    });
  }

  const selection = window.getSelection();
  const text = selection?.toString().trim() || "";
  const requestId = ++state.requestId;
  if (text.length > 500) return { selection: { tooLong: true }, requestId, needsStyles };
  const surrounding = selection?.anchorNode?.parentElement?.innerText?.replace(/\s+/g, " ").trim() || "";
  const index = surrounding.indexOf(text.replace(/\s+/g, " "));
  const start = Math.max(0, index - 600);
  const context = index < 0 ? "" : surrounding.slice(start, Math.min(start + 1200, index + text.length + 600));
  return { selection: { text, context }, requestId, needsStyles };
})();
