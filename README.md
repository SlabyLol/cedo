# Cedo

**Privacy-first multi-LLM browser agent for Firefox and Microsoft Edge.**

Beautiful chat interface · Saved conversations · Customizable personas · Browser control · Bring your own API keys.

## Features

- **Multi-provider** – OpenAI, Anthropic, xAI (Grok), OpenRouter, DeepSeek, Google Gemini, Ollama (local), and any OpenAI-compatible endpoint
- **Beautiful UI** – Modern dark/light theme, smooth animations, streaming responses
- **Chat history** – Conversations saved locally in your browser
- **Personas** – Customizable system prompts and personalities
- **Page context** – Optionally include the current tab content in the conversation
- **Agent foundation** – Background tools for click, type, navigate (expandable)
- **100% private** – API keys and chats never leave your browser except for the LLM provider you choose
- **Firefox + Edge** – No Chrome required

## Install (Developer Mode)

### Firefox
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select the `manifest.json` from this repository

### Microsoft Edge
1. Open `edge://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the root folder of this repository

> The side panel opens via the toolbar icon. On Firefox the sidebar_action is also declared.

## Configuration

1. Open the Cedo side panel
2. Click the gear icon → **Settings**
3. Paste your API keys (stored only in `browser.storage.local`)
4. Pick provider + model and start chatting

### Supported Providers

| Provider       | Type              | Notes                          |
|----------------|-------------------|--------------------------------|
| OpenAI         | OpenAI-compatible | GPT-4o, o-series, etc.         |
| Anthropic      | Native            | Claude models                  |
| xAI            | OpenAI-compatible | Grok                           |
| OpenRouter     | OpenAI-compatible | Many models via one key        |
| DeepSeek       | OpenAI-compatible |                                |
| Google Gemini  | OpenAI-compatible | via OpenAI-compatible endpoint |
| Ollama         | Local             | `http://localhost:11434/v1`    |
| Custom         | OpenAI-compatible | Any base URL                   |

## Project Structure

```
cedo/
├── manifest.json
├── icons/
├── src/
│   ├── background/     # Service worker + agent tools
│   ├── sidepanel/      # Main chat UI
│   ├── content/        # Page bridge
│   ├── options/        # Options page
│   ├── lib/            # Storage, providers
│   └── styles/         # Design tokens
└── README.md
```

## Roadmap

- [x] Multi-provider streaming chat
- [x] Local chat history & personas
- [x] Beautiful animated UI
- [x] Page context injection
- [ ] Full agent mode (vision, multi-step planning, approvals)
- [ ] Export / import chats
- [ ] Prompt library & quick actions
- [ ] Voice input
- [ ] Firefox Android support

## Privacy

- No telemetry
- No Cedo servers
- API keys and conversations stay in your browser profile
- Only the selected LLM provider receives the messages you send

## License

MIT © DarkFox Co. / SlabyLol

---

Made with care for people who want powerful AI without giving up control.
