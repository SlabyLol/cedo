/**
 * Cedo Sidepanel – Main UI Logic
 */

import {
  getSettings, saveSettings,
  getApiKeys, saveApiKey,
  getPersonas,
  getChats, saveChat, deleteChat,
  getActiveChatId, setActiveChatId,
  generateId
} from '../lib/storage.js';

import { PROVIDERS, streamChat, getProviderList } from '../lib/providers.js';

// Polyfill
if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  globalThis.browser = chrome;
}

// ========== State ==========
let state = {
  settings: null,
  apiKeys: {},
  personas: [],
  chats: [],
  currentChat: null,
  isStreaming: false,
  abortController: null,
  pageContextEnabled: true
};

// ========== DOM ==========
const $ = (sel) => document.querySelector(sel);
const messagesEl = $('#messages');
const inputEl = $('#input');
const btnSend = $('#btnSend');
const typingEl = $('#typing');
const welcomeEl = $('#welcome');
const modelBadge = $('#modelBadge');
const personaSelect = $('#personaSelect');
const providerSelect = $('#providerSelect');
const modelSelect = $('#modelSelect');
const historyDrawer = $('#historyDrawer');
const settingsDrawer = $('#settingsDrawer');
const overlay = $('#overlay');
const historyList = $('#historyList');
const contextHint = $('#contextHint');

// ========== Init ==========
async function init() {
  state.settings = await getSettings();
  state.apiKeys = await getApiKeys();
  state.personas = await getPersonas();
  state.chats = await getChats();
  state.pageContextEnabled = state.settings.sendPageContext;

  applyTheme(state.settings.theme);
  populateSelects();
  bindEvents();
  renderApiKeysForm();

  const activeId = await getActiveChatId();
  if (activeId) {
    const chat = state.chats.find(c => c.id === activeId);
    if (chat) loadChat(chat);
  }

  updateModelBadge();
  updateSendButton();
  updateContextHint();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'dark');
}

function populateSelects() {
  personaSelect.innerHTML = state.personas.map(p =>
    `<option value="${p.id}">${p.avatar} ${p.name}</option>`
  ).join('');

  const providers = getProviderList();
  providerSelect.innerHTML = providers.map(p =>
    `<option value="${p.id}">${p.name}</option>`
  ).join('');

  providerSelect.value = state.settings.defaultProvider || 'openai';
  updateModels();
  modelSelect.value = state.settings.defaultModel || '';
}

function updateModels() {
  const providerId = providerSelect.value;
  const provider = PROVIDERS[providerId];
  if (!provider) return;

  modelSelect.innerHTML = provider.models.map(m =>
    `<option value="${m}">${m}</option>`
  ).join('');

  if (provider.models.length === 0) {
    modelSelect.innerHTML = `<option value="custom">custom</option>`;
  }
}

function updateModelBadge() {
  const provider = PROVIDERS[providerSelect.value];
  const model = modelSelect.value;
  modelBadge.textContent = provider ? `${provider.name} · ${model}` : model;
}

// ========== Events ==========
function bindEvents() {
  btnSend.addEventListener('click', sendMessage);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  inputEl.addEventListener('input', () => {
    autoResize();
    updateSendButton();
  });

  $('#btnNewChat').addEventListener('click', newChat);
  $('#btnHistory').addEventListener('click', () => openDrawer('history'));
  $('#btnSettings').addEventListener('click', () => openDrawer('settings'));
  $('#btnCloseHistory').addEventListener('click', closeDrawers);
  $('#btnCloseSettings').addEventListener('click', closeDrawers);
  overlay.addEventListener('click', closeDrawers);

  providerSelect.addEventListener('change', () => {
    updateModels();
    updateModelBadge();
    saveSettings({ defaultProvider: providerSelect.value });
  });
  modelSelect.addEventListener('change', () => {
    updateModelBadge();
    saveSettings({ defaultModel: modelSelect.value });
  });

  document.querySelectorAll('.suggestion').forEach(btn => {
    btn.addEventListener('click', () => {
      inputEl.value = btn.dataset.prompt;
      autoResize();
      updateSendButton();
      inputEl.focus();
    });
  });

  $('#btnPageContext').addEventListener('click', () => {
    state.pageContextEnabled = !state.pageContextEnabled;
    $('#btnPageContext').dataset.active = state.pageContextEnabled;
    updateContextHint();
  });

  $('#themeSelect').value = state.settings.theme || 'dark';
  $('#themeSelect').addEventListener('change', (e) => {
    applyTheme(e.target.value);
    saveSettings({ theme: e.target.value });
  });
  $('#streamToggle').checked = state.settings.streaming !== false;
  $('#streamToggle').addEventListener('change', (e) => {
    saveSettings({ streaming: e.target.checked });
  });
  $('#pageContextToggle').checked = state.settings.sendPageContext !== false;
  $('#pageContextToggle').addEventListener('change', (e) => {
    state.pageContextEnabled = e.target.checked;
    $('#btnPageContext').dataset.active = e.target.checked;
    saveSettings({ sendPageContext: e.target.checked });
    updateContextHint();
  });
}

function autoResize() {
  inputEl.style.height = 'auto';
  inputEl.style.height = Math.min(inputEl.scrollHeight, 140) + 'px';
}

function updateSendButton() {
  btnSend.disabled = !inputEl.value.trim() || state.isStreaming;
}

function updateContextHint() {
  contextHint.textContent = state.pageContextEnabled ? 'Page context on' : 'Page context off';
}

// ========== Chat ==========
function newChat() {
  state.currentChat = null;
  messagesEl.innerHTML = '';
  messagesEl.appendChild(welcomeEl);
  welcomeEl.hidden = false;
  setActiveChatId(null);
  inputEl.value = '';
  autoResize();
  updateSendButton();
  closeDrawers();
}

function loadChat(chat) {
  state.currentChat = chat;
  messagesEl.innerHTML = '';
  welcomeEl.hidden = true;

  chat.messages.forEach(msg => {
    appendMessage(msg.role, msg.content, false);
  });

  setActiveChatId(chat.id);
  scrollToBottom();
}

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text || state.isStreaming) return;

  if (welcomeEl.parentNode) {
    welcomeEl.remove();
  }

  if (!state.currentChat) {
    state.currentChat = {
      id: generateId(),
      title: text.slice(0, 60) + (text.length > 60 ? '…' : ''),
      messages: [],
      personaId: personaSelect.value,
      provider: providerSelect.value,
      model: modelSelect.value
    };
  }

  state.currentChat.messages.push({ role: 'user', content: text });
  appendMessage('user', text);
  inputEl.value = '';
  autoResize();
  updateSendButton();

  let apiMessages = state.currentChat.messages.map(m => ({
    role: m.role,
    content: m.content
  }));

  if (state.pageContextEnabled) {
    try {
      const page = await browser.runtime.sendMessage({ type: 'GET_PAGE_CONTENT' });
      if (page?.content) {
        const contextNote = `[Current page context]\nTitle: ${page.title}\nURL: ${page.url}\n\n${page.content.slice(0, 8000)}\n\n[User question]\n`;
        apiMessages = [
          ...apiMessages.slice(0, -1),
          { role: 'user', content: contextNote + text }
        ];
      }
    } catch (e) {
      console.warn('Could not get page context', e);
    }
  }

  const persona = state.personas.find(p => p.id === personaSelect.value) || state.personas[0];
  const system = persona?.systemPrompt || '';

  state.isStreaming = true;
  typingEl.hidden = false;
  btnSend.classList.add('loading');
  updateSendButton();

  const assistantBubble = appendMessage('assistant', '', true);
  let fullResponse = '';

  state.abortController = new AbortController();

  try {
    const provider = providerSelect.value;
    const apiKey = state.apiKeys[provider] || '';

    if (PROVIDERS[provider]?.requiresKey && !apiKey) {
      throw new Error(`Please add your ${PROVIDERS[provider].name} API key in Settings.`);
    }

    await streamChat(
      {
        provider,
        model: modelSelect.value,
        apiKey,
        messages: apiMessages,
        system,
        temperature: state.settings.temperature ?? 0.7,
        maxTokens: state.settings.maxTokens ?? 4096,
        baseUrl: provider === 'custom' ? state.settings.customBaseUrl : undefined
      },
      (delta, full) => {
        fullResponse = full;
        assistantBubble.innerHTML = renderMarkdown(full);
        scrollToBottom();
      },
      state.abortController.signal
    );

    const streamingEl = messagesEl.querySelector('.message.assistant.streaming');
    if (streamingEl) streamingEl.classList.remove('streaming');
    state.currentChat.messages.push({ role: 'assistant', content: fullResponse });
    state.currentChat.provider = provider;
    state.currentChat.model = modelSelect.value;
    await saveChat(state.currentChat);
    state.chats = await getChats();
    await setActiveChatId(state.currentChat.id);

  } catch (err) {
    if (err.name === 'AbortError') {
      assistantBubble.innerHTML += '<p><em>(stopped)</em></p>';
    } else {
      assistantBubble.innerHTML = `<p style="color:#f87171">Error: ${escapeHtml(err.message)}</p>`;
    }
    const streamingEl = messagesEl.querySelector('.message.assistant.streaming');
    if (streamingEl) streamingEl.classList.remove('streaming');
  } finally {
    state.isStreaming = false;
    typingEl.hidden = true;
    btnSend.classList.remove('loading');
    updateSendButton();
    state.abortController = null;
  }
}

function appendMessage(role, content, isStreaming = false) {
  const div = document.createElement('div');
  div.className = `message ${role}${isStreaming ? ' streaming' : ''}`;

  const meta = document.createElement('div');
  meta.className = 'message-meta';
  meta.textContent = role === 'user' ? 'You' : 'Cedo';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.innerHTML = content ? renderMarkdown(content) : (isStreaming ? '' : '…');

  div.appendChild(meta);
  div.appendChild(bubble);
  messagesEl.appendChild(div);
  scrollToBottom();
  return bubble;
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

function renderMarkdown(text) {
  if (!text) return '';
  let html = escapeHtml(text);

  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code class="language-${lang}">${code.trim()}</code></pre>`;
  });

  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  html = html.split(/\n\n+/).map(p => {
    if (p.startsWith('<pre>')) return p;
    return `<p>${p.replace(/\n/g, '<br>')}</p>`;
  }).join('');

  return html;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

// ========== Drawers ==========
function openDrawer(which) {
  closeDrawers();
  overlay.hidden = false;
  if (which === 'history') {
    renderHistory();
    historyDrawer.hidden = false;
  } else {
    settingsDrawer.hidden = false;
  }
}

function closeDrawers() {
  historyDrawer.hidden = true;
  settingsDrawer.hidden = true;
  overlay.hidden = true;
}

function renderHistory() {
  if (state.chats.length === 0) {
    historyList.innerHTML = `<p style="color:var(--text-muted);font-size:13px;padding:12px">No chats yet.</p>`;
    return;
  }

  historyList.innerHTML = state.chats.map(chat => {
    const date = new Date(chat.updatedAt || chat.createdAt).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const active = state.currentChat?.id === chat.id ? 'active' : '';
    return `
      <div class="history-item ${active}" data-id="${chat.id}">
        <div class="history-item-title">${escapeHtml(chat.title || 'Untitled')}</div>
        <div class="history-item-meta">${date} · ${chat.messages?.length || 0} messages</div>
      </div>
    `;
  }).join('');

  historyList.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const chat = state.chats.find(c => c.id === item.dataset.id);
      if (chat) {
        loadChat(chat);
        closeDrawers();
      }
    });
  });
}

function renderApiKeysForm() {
  const container = $('#apiKeysForm');
  const providers = getProviderList().filter(p => p.requiresKey);

  container.innerHTML = providers.map(p => {
    const val = state.apiKeys[p.id] || '';
    return `
      <div class="api-key-row">
        <label>${p.name}</label>
        <input type="password" data-provider="${p.id}" placeholder="sk-..." value="${val}" autocomplete="off" />
      </div>
    `;
  }).join('');

  container.querySelectorAll('input').forEach(input => {
    input.addEventListener('change', async () => {
      const provider = input.dataset.provider;
      const key = input.value.trim();
      if (key) {
        await saveApiKey(provider, key);
        state.apiKeys[provider] = key;
      }
    });
  });
}

// Start
init().catch(console.error);
