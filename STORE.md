# Natural Reader submission guide

## Upload files

- Run `python3 scripts/package.py` from the project root and upload the ZIP it creates in `dist/`. Build artifacts stay local.
- Store icon — [128 × 128 PNG](icons/128.png)
- Screenshots — [Translation](store/translation.png) and [Setup](store/setup.png), both 1280 × 800
- Optional small promotional tile — [440 × 280 PNG](store/promo.png)

## Store listing

**Name** — Natural Reader

**Suggested category** — Tools

**Detailed description**

Select a word, phrase or sentence and see a Simplified Chinese translation on the same page. Natural Reader uses nearby text to interpret expressions like “a long shot” in context.

You need your own OpenRouter, OpenAI project or Google Gemini API key. Your provider may charge you.

1. Open Natural Reader from the Chrome toolbar and verify the detected provider and save your key once per browser profile.
2. Highlight text on a regular webpage.
3. Right-click and choose “Translate to Chinese”, or press Alt+Shift+T (Control+Shift+T on Mac).
4. Read the translation in the corner of the page. Click outside the card to dismiss it.

Natural Reader detects the source language automatically. For best results, select a short passage of up to 500 characters. Chrome restricts extensions on some pages, including the Chrome Web Store and browser settings.

When you request a translation, the extension sends your selection and nearby page text to your provider. OpenRouter also forwards this text to its model provider. Nearby text may include content you did not highlight. Your key is saved locally and sent to your provider to authenticate requests. You can replace or remove it in the popup. AI translations can be inaccurate.

## Privacy practices

**Single purpose** — Translate text the user selects on a webpage into Simplified Chinese, using nearby text to resolve meaning.

| Permission | Justification |
| --- | --- |
| activeTab | Temporarily access the current tab after the user invokes the context menu or shortcut to translate a selection. |
| scripting | Inject the packaged script and stylesheet on demand to read the selection and context and display the translation. |
| contextMenus | Offer a translation action when the user right-clicks selected text. |
| storage | Save the user's API key in local extension storage so the user can reuse, replace or remove it. |
| https://api.openai.com/* (optional) | Allow direct OpenAI translation for OpenAI keys. |
| https://generativelanguage.googleapis.com/* (optional) | Allow direct Google translation for Gemini keys. |
| https://openrouter.ai/* | Send authenticated translation requests over HTTPS to OpenRouter and receive the translated text. |

**Remote code** — No. The extension runs bundled scripts. It displays model responses as text.

**Data usage** — Declare **Authentication information** for the API key and **Website content** for selected and surrounding text. Review the dashboard's limited-use certifications before accepting them. Keep these disclosures aligned with the shipped code and privacy policy.

**Privacy policy URL** — Publish [PRIVACY.md](PRIVACY.md) on a publicly accessible page. If the repository and file are public, use [the GitHub policy page](https://github.com/ericyu4real/natural-reader/blob/main/PRIVACY.md). Verify the link while signed out. Set a monitored developer contact on the listing.

## Reviewer access

Create a separate OpenRouter key with a small spending limit and enough credit for review. Enter it only in the dashboard's private **Test instructions** credential field. Keep it active during review and revoke it afterward. Keep all keys out of screenshots, public copy, source control and the ZIP.

**Instructions for reviewers**

1. Open the extension popup, enter the supplied test key and save it. Reopen the popup to confirm the saved state.
2. Visit https://example.com/ and select “Example Domain”.
3. Right-click the selection and choose “Translate to Chinese”. A Chinese translation should appear on the page.
4. Click outside the card to dismiss it. Select another phrase and try the keyboard shortcut. If the shortcut is unassigned, configure it at chrome://extensions/shortcuts.
5. Remove the saved key in the popup and reopen it to confirm that setup is requested again.

## Submission checklist

- Load the extracted release ZIP into a clean Chrome profile and run the reviewer steps.
- In the [Developer Dashboard](https://chrome.google.com/webstore/devconsole), upload the extension ZIP with manifest.json at its root.
- Add the 128 × 128 icon and at least one 1280 × 800 or 640 × 400 screenshot showing the extension in use. Keep personal details out of screenshots.
- Complete the listing, privacy practices, test instructions, distribution regions and visibility. Choose Public for a searchable listing.
- Review the preview and submit for review.

See Google's [listing guide](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy disclosures](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) and [reviewer instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions).
