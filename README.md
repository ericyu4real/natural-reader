# Natural Reader

A Manifest V3 Chrome extension that translates selected text into Simplified Chinese. It uses nearby text to help interpret idioms and ambiguous words.

## Set up once per Chrome profile

1. Create a dedicated [OpenRouter](https://openrouter.ai/settings/keys), [OpenAI project](https://platform.openai.com/api-keys) or [Gemini](https://aistudio.google.com/apikey) key. Set spending limits where available. Translation requests can incur charges on your account.
2. Open Natural Reader from Chrome's Extensions menu, paste the key, check the detected provider and save. Allow access to the provider’s API if Chrome asks.
3. Highlight a word or short passage on a regular webpage. Right-click and choose **Translate to Chinese**, or press **Alt+Shift+T** (**Control+Shift+T** on macOS).
4. Click outside the card or press Escape to dismiss it. Select up to 500 characters per translation.

The extension stores the key locally across browser restarts. Open **Manage API key** in the popup to replace or remove it. Revoke a compromised key with your provider. When you request a translation, your provider (and its upstream model provider for OpenRouter) receives selected and nearby text. Read the [privacy policy](PRIVACY.md) before using it on sensitive pages.

Detection runs locally. The first translation verifies whether the key works. OpenRouter uses google/gemini-3.8-flash, Google uses gemini-3.8-flash and OpenAI uses gpt-5.4-mini. Unknown or ambiguous formats are rejected. Existing OpenRouter keys continue to use OpenRouter. Use only on trusted profiles.

## Local development

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and choose the folder containing `manifest.json`.
3. Follow the setup steps above. If upgrading from a local build that used `config.local.js`, save your key once through the popup. The extension no longer reads the file. Keep it out of release archives and version control.
4. After changing the code, click **Reload** on the extension page and refresh the test page.

Chrome blocks injection on internal pages and the Chrome Web Store. For shortcut conflicts, use `chrome://extensions/shortcuts`. If translation fails, check your key, provider quota and network connection.

See [STORE.md](STORE.md) for listing copy, permission explanations, reviewer steps and the submission checklist.

## Build and test

Run `python3 scripts/package.py` to build the Chrome Web Store ZIP in `dist/`. The build includes only runtime files and icons. Never upload a ZIP of the whole project.

The optional integration test requires Node.js 22.12+, Puppeteer 25, Chrome and unzip. For example, on macOS run these commands from the project directory.

```sh
npm install --prefix ./dist/test-tools --ignore-scripts puppeteer@25
NODE_PATH="$PWD/dist/test-tools/node_modules" CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/chrome.cjs
```

The test unpacks the ZIP, uses a temporary Chrome profile, restarts Chrome and simulates the API response. It calls the worker's translation handler directly. Before submitting, test both the menu and shortcut on a normal webpage with an active key.
