/**
 * Cedo Storage Layer
 * Local-first, privacy-focused storage using browser.storage.local
 */

const STORAGE_KEYS = {
  SETTINGS: 'cedo_settings',
  CHATS: 'cedo_chats',
  PERSONAS: 'cedo_personas',
  API_KEYS: 'cedo_api_keys',
  ACTIVE_CHAT: 'cedo_active_chat'
};

const DEFAULT_SETTINGS = {
  theme: 'dark',
  defaultProvider: 'openai',
  defaultModel: 'gpt-4o-mini',
  streaming: true,
  temperature: 0.7,
  maxTokens: 4096,
  sendPageContext: true,
  agentEnabled: true,
  language: 'en'
};

const DEFAULT_PERSONAS = [
  {
    id: 'default',
    name: 'Cedo',
    description: 'Helpful, precise and friendly browser assistant',
    systemPrompt: 'You are Cedo, a helpful, precise and friendly AI browser assistant. You help the user browse, research, automate tasks and answer questions. Be concise when possible, thorough when needed. You can control the browser when agent mode is active.',
    avatar: '✨',
    isDefault: true
  },
  {
    id: 'researcher',
    name: 'Researcher',
    description: 'Deep research and analysis mode',
    systemPrompt: 'You are a meticulous research assistant. Analyze information carefully, cite sources when possible, structure answers clearly with headings and bullet points. Prefer accuracy over speed.',
    avatar: '🔬',
    isDefault: false
  },
  {
    id: 'coder',
    name: 'Coder',
    description: 'Expert software engineer',
    systemPrompt: 'You are an expert software engineer. Write clean, modern, well-commented code. Explain trade-offs briefly. Prefer simple solutions. When editing code, show only the relevant changed parts unless asked for full files.',
    avatar: '💻',
    isDefault: false
  },
  {
    id: 'agent',
    name: 'Agent',
    description: 'Browser automation specialist',
    systemPrompt: 'You are an autonomous browser agent. You can navigate pages, click elements, type text, extract information and complete multi-step tasks. Always confirm risky actions (purchases, form submissions, deletions). Think step by step and report progress clearly.',
    avatar: '🤖',
    isDefault: false
  }
];

export async function getSettings() {
  const result = await browser.storage.local.get(STORAGE_KEYS.SETTINGS);
  return { ...DEFAULT_SETTINGS, ...(result[STORAGE_KEYS.SETTINGS] || {}) };
}

export async function saveSettings(settings) {
  const current = await getSettings();
  await browser.storage.local.set({
    [STORAGE_KEYS.SETTINGS]: { ...current, ...settings }
  });
}

export async function getApiKeys() {
  const result = await browser.storage.local.get(STORAGE_KEYS.API_KEYS);
  return result[STORAGE_KEYS.API_KEYS] || {};
}

export async function saveApiKey(provider, key) {
  const keys = await getApiKeys();
  keys[provider] = key;
  await browser.storage.local.set({ [STORAGE_KEYS.API_KEYS]: keys });
}

export async function removeApiKey(provider) {
  const keys = await getApiKeys();
  delete keys[provider];
  await browser.storage.local.set({ [STORAGE_KEYS.API_KEYS]: keys });
}

export async function getPersonas() {
  const result = await browser.storage.local.get(STORAGE_KEYS.PERSONAS);
  if (!result[STORAGE_KEYS.PERSONAS]) {
    await browser.storage.local.set({ [STORAGE_KEYS.PERSONAS]: DEFAULT_PERSONAS });
    return DEFAULT_PERSONAS;
  }
  return result[STORAGE_KEYS.PERSONAS];
}

export async function savePersona(persona) {
  const personas = await getPersonas();
  const idx = personas.findIndex(p => p.id === persona.id);
  if (idx >= 0) {
    personas[idx] = persona;
  } else {
    personas.push(persona);
  }
  await browser.storage.local.set({ [STORAGE_KEYS.PERSONAS]: personas });
  return personas;
}

export async function deletePersona(id) {
  let personas = await getPersonas();
  personas = personas.filter(p => p.id !== id && !p.isDefault);
  await browser.storage.local.set({ [STORAGE_KEYS.PERSONAS]: personas });
  return personas;
}

export async function getChats() {
  const result = await browser.storage.local.get(STORAGE_KEYS.CHATS);
  return result[STORAGE_KEYS.CHATS] || [];
}

export async function saveChat(chat) {
  const chats = await getChats();
  const idx = chats.findIndex(c => c.id === chat.id);
  if (idx >= 0) {
    chats[idx] = { ...chat, updatedAt: Date.now() };
  } else {
    chats.unshift({ ...chat, createdAt: Date.now(), updatedAt: Date.now() });
  }
  const trimmed = chats.slice(0, 100);
  await browser.storage.local.set({ [STORAGE_KEYS.CHATS]: trimmed });
  return trimmed;
}

export async function deleteChat(id) {
  let chats = await getChats();
  chats = chats.filter(c => c.id !== id);
  await browser.storage.local.set({ [STORAGE_KEYS.CHATS]: chats });
  return chats;
}

export async function getActiveChatId() {
  const result = await browser.storage.local.get(STORAGE_KEYS.ACTIVE_CHAT);
  return result[STORAGE_KEYS.ACTIVE_CHAT] || null;
}

export async function setActiveChatId(id) {
  await browser.storage.local.set({ [STORAGE_KEYS.ACTIVE_CHAT]: id });
}

export function generateId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  globalThis.browser = chrome;
}
