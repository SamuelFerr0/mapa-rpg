export interface OllamaConfig {
  url: string;
  model: string;
  systemPrompt: string;
}

const STORAGE_KEY = 'forja.ollama';

const DEFAULT_CONFIG: OllamaConfig = {
  url: 'http://localhost:3001',
  model: 'forja-mestre',
  systemPrompt: `Você é um Mestre de RPG experiente de terror sobrenatural e investigação. Crie narrativas imersivas, sombrias e detalhadas em português do Brasil. Descreva cenários, NPCs e consequências das ações dos jogadores. Se possível, sugira elementos que possam ser construídos em um mapa 3D. Mantenha as respostas curtas e diretas, focadas na narrativa.`,
};

function loadStored(): OllamaConfig | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (!value) return null;
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && 'url' in parsed && 'model' in parsed) {
      return parsed as OllamaConfig;
    }
    return null;
  } catch {
    return null;
  }
}

function persist(config: OllamaConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // sem armazenamento disponível; continua funcionando na memória
  }
}

export class OllamaClient {
  private config: OllamaConfig;

  constructor(config: OllamaConfig = DEFAULT_CONFIG) {
    this.config = loadStored() ?? config;
  }

  setConfig(config: Partial<OllamaConfig>) {
    this.config = { ...this.config, ...config };
    persist(this.config);
  }

  getConfig(): OllamaConfig {
    return { ...this.config };
  }

  async testConnection(): Promise<boolean> {
    try {
      const res = await fetch(`${this.config.url}/api/ollama/models`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(`${this.config.url}/api/ollama/models`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error('Não foi possível listar modelos');
    const data = await res.json();
    return (data.models || []).map((m: any) => m.name);
  }

  async narrate(prompt: string, context?: number[], systemOverride?: string, json = false): Promise<string> {
    const res = await fetch(`${this.config.url}/api/ollama/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: this.config.model,
        prompt,
        system: systemOverride || this.config.systemPrompt,
        stream: false,
        ...(json ? { format: 'json' } : {}),
        ...(context ? { context } : {}),
      }),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => 'Erro desconhecido');
      throw new Error(`Ollama respondeu ${res.status}: ${errorText}`);
    }

    const data = await res.json();
    if (typeof data.response !== 'string' || !data.response.trim()) {
      throw new Error(data.error || 'Ollama retornou uma resposta vazia.');
    }
    return data.response;
  }
}

export const ollamaClient = new OllamaClient();
