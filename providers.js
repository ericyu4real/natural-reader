// Shared by the popup and worker. Never probe a provider to identify a key.
const providers = {
  OpenRouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "google/gemini-3.8-flash",
    options: { temperature: 0.1, max_tokens: 512, reasoning: { effort: "low" } }
  },
  OpenAI: {
    url: "https://api.openai.com/v1/chat/completions",
    model: "gpt-5.4-mini",
    options: { max_completion_tokens: 512, reasoning_effort: "none" }
  },
  Gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-3.8-flash",
    options: { max_tokens: 512, reasoning_effort: "low" }
  }
};

function detectProvider(key) {
  if (typeof key !== "string" || key.length > 512) return null;
  if (/^sk-or-v1-[a-f0-9]{64}$/.test(key)) return "OpenRouter";
  if (/^sk-(?:proj|svcacct)-[A-Za-z0-9_-]{20,}$/.test(key)) return "OpenAI";
  if (/^(?:AIza[\w-]{35}|AQ\.[\w.-]{20,})$/.test(key)) return "Gemini";
  return null;
}

function originFor(provider) {
  return new URL(providers[provider].url).origin + "/*";
}
