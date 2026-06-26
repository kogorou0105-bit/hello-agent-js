import 'dotenv/config';

function joinUrl(baseURL, path) {
  return `${baseURL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export class OpenAICompatibleClient {
  constructor({ apiKey, baseURL }) {
    if (!apiKey) throw new Error('OpenAICompatibleClient requires apiKey.');
    if (!baseURL) throw new Error('OpenAICompatibleClient requires baseURL.');

    this.apiKey = apiKey;
    this.baseURL = baseURL;
    this.chat = {
      completions: {
        create: (payload) => this.createChatCompletion(payload)
      }
    };
  }

  async createChatCompletion(payload) {
    const response = await fetch(joinUrl(this.baseURL, '/chat/completions'), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const text = await response.text();
    let data;

    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const message = data?.error?.message || data?.message || text || `HTTP ${response.status}`;
      throw new Error(`LLM request failed: ${response.status} ${message}`);
    }

    return data;
  }
}

export function getModelConfig() {
  const apiKey = process.env.LLM_API_KEY;
  const baseURL = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL;

  if (!apiKey || !baseURL || !model) {
    throw new Error('Missing required env vars. Copy .env.example to .env and fill in LLM_API_KEY, LLM_BASE_URL, LLM_MODEL.');
  }

  return { apiKey, baseURL, model };
}

export function createOpenAIClient() {
  const { apiKey, baseURL, model } = getModelConfig();
  return {
    client: new OpenAICompatibleClient({ apiKey, baseURL }),
    model
  };
}
