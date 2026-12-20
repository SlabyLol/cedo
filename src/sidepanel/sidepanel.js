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

if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  globalThis.browser = chrome;
}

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
  personaSelect.replaceChildren();
  state.personas.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.avatar} ${p.name}`;
    personaSelect.appendChild(opt);
  });
  const providers = getProviderList();
  providerSelect.replaceChildren();
  providers.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    providerSelect.appendChild(opt);
  });
  providerSelect.value = state.settings.defaultProvider || 'openai';
  updateModels();
  modelSelect.value = state.settings.defaultModel || '';
}

function updateModels() {
  const provider = PROVIDERS[providerSelect.value];
  if (!provider) return;
  modelSelect.replaceChildren();
  provider.models.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    modelSelect.appendChild(opt);
  });
  if (provider.models.length === 0) {
    modelSelect.replaceChildren();
    const opt = document.createElement('option');
    opt.value = 'custom';
    opt.textContent = 'custom';
    modelSelect.appendChild(opt);
  }
}

function updateModelBadge() {
  const provider = PROVIDERS[providerSelect.value];
  const model = modelSelect.value;
  modelBadge.textContent = provider ? `${provider.name} · ${model}` : model;
}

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

function newChat() {
  state.currentChat = null;
  messagesEl.replaceChildren();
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
  messagesEl.replaceChildren();
  welcomeEl.hidden = true;
  chat.messages.forEach(msg => appendMessage(msg.role, msg.content, false));
  setActiveChatId(chat.id);
  scrollToBottom();
}

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text || state.isStreaming) return;
  if (welcomeEl.parentNode) welcomeEl.remove();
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
  let apiMessages = state.currentChat.messages.map(m => ({ role: m.role, content: m.content }));
  if (state.pageContextEnabled) {
    try {
      const page = await browser.runtime.sendMessage({ type: 'GET_PAGE_CONTENT' });
      if (page?.content) {
        const contextNote = `[Current page context]\nTitle: ${page.title}\nURL: ${page.url}\n\n${page.content.slice(0, 8000)}\n\n[User question]\n`;
        apiMessages = [...apiMessages.slice(0, -1), { role: 'user', content: contextNote + text }];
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
        setHTML(assistantBubble, renderMarkdown(full));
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
      const em = document.createElement('em');
      em.textContent = '(stopped)';
      const p = document.createElement('p');
      p.appendChild(em);
      assistantBubble.appendChild(p);
    } else {
      const errP = document.createElement('p');
      errP.style.color = '#f87171';
      errP.textContent = 'Error: ' + err.message;
      assistantBubble.replaceChildren(errP);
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
  if (content) setHTML(bubble, renderMarkdown(content));
  else if (!isStreaming) bubble.textContent = '…';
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

function setHTML(el, html) {
  const allowed = new Set(['P', 'BR', 'STRONG', 'EM', 'CODE', 'PRE', 'A', 'UL', 'OL', 'LI']);
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstChild;
  el.replaceChildren();
  if (!root) return;
  const walk = (node, parent) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.appendChild(document.createTextNode(node.textContent || ''));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName;
    if (!allowed.has(tag)) {
      node.childNodes.forEach(child => walk(child, parent));
      return;
    }
    const el2 = document.createElement(tag.toLowerCase());
    if (tag === 'A') {
      const href = node.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) {
        el2.setAttribute('href', href);
        el2.setAttribute('target', '_blank');
        el2.setAttribute('rel', 'noopener noreferrer');
      }
    }
    if (tag === 'CODE' && node.className) {
      el2.className = node.className.replace(/[^a-zA-Z0-9_\- ]/g, '');
    }
    node.childNodes.forEach(child => walk(child, el2));
    parent.appendChild(el2);
  };
  root.childNodes.forEach(child => walk(child, el));
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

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
    historyList.replaceChildren();
    const empty = document.createElement('p');
    empty.style.color = 'var(--text-muted)';
    empty.style.fontSize = '13px';
    empty.style.padding = '12px';
    empty.textContent = 'No chats yet.';
    historyList.appendChild(empty);
    return;
  }
  historyList.replaceChildren();
  state.chats.forEach(chat => {
    const date = new Date(chat.updatedAt || chat.createdAt).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const item = document.createElement('div');
    item.className = 'history-item' + (state.currentChat?.id === chat.id ? ' active' : '');
    item.dataset.id = chat.id;
    const title = document.createElement('div');
    title.className = 'history-item-title';
    title.textContent = chat.title || 'Untitled';
    const meta = document.createElement('div');
    meta.className = 'history-item-meta';
    meta.textContent = `${date} · ${chat.messages?.length || 0} messages`;
    item.appendChild(title);
    item.appendChild(meta);
    item.addEventListener('click', () => {
      const found = state.chats.find(c => c.id === item.dataset.id);
      if (found) {
        loadChat(found);
        closeDrawers();
      }
    });
    historyList.appendChild(item);
  });
}

function renderApiKeysForm() {
  const container = $('#apiKeysForm');
  const providers = getProviderList().filter(p => p.requiresKey);
  container.replaceChildren();
  providers.forEach(p => {
    const row = document.createElement('div');
    row.className = 'api-key-row';
    const label = document.createElement('label');
    label.textContent = p.name;
    const input = document.createElement('input');
    input.type = 'password';
    input.dataset.provider = p.id;
    input.placeholder = 'sk-...';
    input.value = state.apiKeys[p.id] || '';
    input.autocomplete = 'off';
    input.addEventListener('change', async () => {
      const key = input.value.trim();
      if (key) {
        await saveApiKey(p.id, key);
        state.apiKeys[p.id] = key;
      }
    });
    row.appendChild(label);
    row.appendChild(input);
    container.appendChild(row);
  });
}

init().catch(console.error);
