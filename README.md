# Cedo

**Privacy-first multi-LLM browser agent for Firefox and Microsoft Edge.**

Beautiful animated chat · Saved conversations · Customizable personas · Browser control · Bring your own API keys.

![CI](https://github.com/SlabyLol/cedo/actions/workflows/ci.yml/badge.svg)

## Features

- **Multi-provider** – OpenAI, Anthropic, xAI (Grok), OpenRouter, DeepSeek, Google Gemini, Ollama (local), custom endpoints
- **Beautiful UI** – Dark/light theme, smooth animations, streaming responses, ambient glow
- **Chat history** – Stored locally in your browser
- **Personas** – Customizable system prompts
- **Page context** – Optionally include the current tab in the conversation
- **Agent foundation** – Click, type, navigate tools in the background
- **100% private** – Keys and chats stay on your device
- **Firefox + Edge** – No Chrome required

## Install (Developer Mode)

### Firefox
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select `manifest.json` from this repo

### Microsoft Edge
1. Open `edge://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the repo folder

Open the side panel via the toolbar icon.

## Build / Package

### Local
```bash
./package.sh
# → dist/cedo-firefox.zip
# → dist/cedo-edge.zip
```

### GitHub Actions
Every push to `main` runs:

1. **Validate** – structure, manifest, secret scan  
2. **Package** – generates PNG icons from SVG, builds zip artifacts  
3. **Release** – when you publish a GitHub Release, zips are attached automatically

Download the latest packages from the **Actions** tab → latest run → Artifacts.

## Configuration

1. Open the Cedo side panel  
2. Gear icon → Settings  
3. Paste your API keys  
4. Choose provider + model and chat  

Keys are stored only in `browser.storage.local`.

### Providers

| Provider | Notes |
|----------|--------|
| OpenAI | GPT-4o, o-series |
| Anthropic | Claude (native API) |
| xAI | Grok |
| OpenRouter | Many models, one key |
| DeepSeek | |
| Google Gemini | OpenAI-compatible endpoint |
| Ollama | `http://localhost:11434/v1` |
| Custom | Any OpenAI-compatible base URL |

## Project structure

```
cedo/
├── manifest.json
├── package.sh
├── .github/workflows/ci.yml
├── icons/
├── src/
│   ├── background/
│   ├── sidepanel/     # Chat UI (HTML/CSS/JS)
│   ├── content/
│   ├── options/
│   ├── lib/           # storage + providers
│   └── styles/
└── README.md
```

## Roadmap

- [x] Multi-provider streaming chat
- [x] Local history & personas
- [x] Animated UI
- [x] Page context
- [x] GitHub Actions package pipeline
- [ ] Full agent mode (vision, multi-step, approvals)
- [ ] Export / import chats
- [ ] Prompt library
- [ ] Voice input

## Privacy

- No telemetry  
- No Cedo servers  
- Only the LLM provider you choose receives your messages  

## License

MIT © DarkFox Co. / SlabyLol
