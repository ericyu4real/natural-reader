# Natural Reader privacy policy

Effective December 23, 2026

Natural Reader translates text you select on a webpage into Simplified Chinese. It uses your own OpenRouter, OpenAI or Google Gemini account. The developer operates no translation server and receives no copy of your API key, page text or translations.

## What happens when you save a key

The extension stores one API key in Chrome's local extension storage for this browser profile. The extension identifies the provider locally from the key format. Saving a key does not send it to a provider. Chrome requests optional access to the OpenAI or Google API when you save a key for that service. The extension does not sync the key across devices. Treat this storage as sensitive. Anyone with access to your local profile may be able to retrieve the key.

## What happens when you request a translation

Only when you choose the translation menu item or use its shortcut, Natural Reader reads your selection and nearby text on the active page. It sends up to 500 characters of the selection and up to 1,200 characters of context to your selected provider over HTTPS. Context can include words outside your selection. Avoid using this feature on pages containing sensitive information.

The extension sends your key only to your provider in the authorization header to authenticate the request and charge usage to your account. If you use OpenRouter, it routes the text to a model provider to produce the translation. Your provider also receives network information such as your IP address. The extension does not include the page URL or title as separate fields.

The translation appears in the page. Treat it as visible to the site. The extension keeps no saved translation history, browsing history or analytics. The developer does not sell user data, use it for advertising or share it for purposes unrelated to translation.

## Retention and deletion

Your key stays saved until you replace or remove it in the extension popup, clear the extension's storage or uninstall the extension. To invalidate a key, revoke it with your provider.

Removing a local key does not erase previous API requests from third-party systems. Your provider and any upstream model provider may retain request metadata, prompts or responses depending on your settings, provider policies and applicable requirements. Review the relevant provider terms and data practices for [OpenRouter](https://openrouter.ai/docs/guides/privacy/data-collection), [OpenAI](https://platform.openai.com/docs/guides/your-data) or [Google Gemini](https://ai.google.dev/gemini-api/terms).

## Contact

For privacy questions or requests, use the developer contact on Natural Reader's Chrome Web Store listing. Please omit your API key and any sensitive page text.
