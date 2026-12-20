/**
 * Cedo Multi-Provider LLM Client
 * Supports OpenAI-compatible endpoints + native Anthropic
 */

export const PROVIDERS = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'o3-mini', 'o4-mini'],
    requiresKey: true,
    type: 'openai'
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022', 'claude-opus-4-20250514'],
    requiresKey: true,
    type: 'anthropic'
  },
  xai: {
    id: 'xai',
    name: 'xAI (Grok)',
    baseUrl: 'https://api.x.ai/v1',
    models: ['grok-3', 'grok-3-mini', 'grok-2'],
    requiresKey: true,
    type: 'openai'
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['openai/gpt-4o', 'anthropic/claude-sonnet-4', 'x-ai/grok-3', 'google/gemini-2.5-pro', 'deepseek/deepseek-chat'],
    requiresKey: true,
    type: 'openai'
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    requiresKey: true,
    type: 'openai'
  },
  google: {
    id: 'google',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    requiresKey: true,
    type: 'openai'
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama (Local)',
    baseUrl: 'http://localhost:11434/v1',
    models: ['llama3.2', 'qwen2.5', 'mistral', 'gemma2', 'phi3'],
    requiresKey: false,
    type: 'openai'
  },
  custom: {
    id: 'custom',
    name: 'Custom Endpoint',
    baseUrl: '',
    models: [],
    requiresKey: true,
    type: 'openai'
  }
};

export async function streamChat(options, onChunk, signal) {
  const {
    provider,
    model,
    apiKey,
    messages,
    system,
    temperature = 0.7,
    maxTokens = 4096,
    baseUrl
  } = options;

  const config = PROVIDERS[provider] || PROVIDERS.custom;
  const urlBase = baseUrl || config.baseUrl;

  if (config.type === 'anthropic') {
    return streamAnthropic({ ...options, baseUrl: urlBase }, onChunk, signal);
  }

  const endpoint = `${urlBase.replace(/\/$/, '')}/chat/completions`;

  const bodyMessages = [];
  if (system) {
    bodyMessages.push({ role: 'system', content: system });
  }
  bodyMessages.push(...messages);

  const body = {
    model,
    messages: bodyMessages,
    temperature,
    max_tokens: maxTokens,
    stream: true
  };

  const headers = {
    'Content-Type': 'application/json'
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com/SlabyLol/cedo';
    headers['X-Title'] = 'Cedo';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`API error ${response.status}: ${errText || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') continue;

      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          onChunk(delta, fullText);
        }
      } catch {
        // ignore malformed chunks
      }
    }
  }

  return fullText;
}

async function streamAnthropic(options, onChunk, signal) {
  const { model, apiKey, messages, system, temperature = 0.7, maxTokens = 4096, baseUrl } = options;

  const endpoint = `${baseUrl.replace(/\/$/, '')}/messages`;

  const body = {
    model,
    max_tokens: maxTokens,
    temperature,
    stream: true,
    messages: messages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }))
  };

  if (system) {
    body.system = system;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Anthropic error ${response.status}: ${errText || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data) continue;

      try {
        const parsed = JSON.parse(data);
        if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
          fullText += parsed.delta.text;
          onChunk(parsed.delta.text, fullText);
        }
      } catch {
        // ignore
      }
    }
  }

  return fullText;
}

export function getProviderList() {
  return Object.values(PROVIDERS);
}
