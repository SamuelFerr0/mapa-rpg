import type { InitProgressReport, MLCEngine } from '@mlc-ai/web-llm';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type AIProvider = 'auto' | 'browser';
export type AIConnection = 'cloud' | 'browser';

export interface AIRoute {
  connection: AIConnection;
  provider: string;
  model: string;
  failedAttempts?: string[];
}

export const BROWSER_MODELS = [
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', name: 'Qwen 1.5B · contingência leve' },
  { id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', name: 'Qwen 3B · contingência melhor' },
] as const;

const PROVIDER_KEY = 'forja.ai.provider';
const BROWSER_MODEL_KEY = 'forja.ai.browser-model';
const DEFAULT_BROWSER_MODEL = BROWSER_MODELS[0].id;

export function supportsBrowserAI() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

function initialProvider(): AIProvider {
  try {
    const stored = localStorage.getItem(PROVIDER_KEY);
    if (stored === 'browser' || stored === 'auto') return stored;
  } catch {
    // A detecção automática continua disponível.
  }
  return 'auto';
}

function initialBrowserModel() {
  try {
    const stored = localStorage.getItem(BROWSER_MODEL_KEY);
    if (stored && BROWSER_MODELS.some((model) => model.id === stored)) return stored;
  } catch {
    // Usa o modelo leve.
  }
  return DEFAULT_BROWSER_MODEL;
}

async function errorMessage(error: unknown): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const raw = (await context.clone().text()).trim();
        if (raw) {
          try {
            const payload = JSON.parse(raw) as {
              error?: string;
              message?: string;
              attempts?: Array<{ provider?: string; model?: string; status?: number; error?: string }>;
            };
            const details = [
              typeof payload.error === 'string' ? payload.error : payload.message,
              ...(payload.attempts || []).map((attempt) => {
                const reason = attempt.status ? `HTTP ${attempt.status}` : attempt.error || 'falha';
                const model = attempt.model ? ` [${attempt.model}]` : '';
                return `${attempt.provider || 'provedor'}${model} (${reason})`;
              }),
            ].filter(Boolean);
            if (details.length) return `HTTP ${context.status}: ${details.join(' · ')}`;
          } catch {
            return `HTTP ${context.status}: ${raw.slice(0, 220)}`;
          }
        }
        return `HTTP ${context.status}: resposta vazia da função de IA.`;
      } catch {
        return `HTTP ${context.status}: a função de IA não respondeu corretamente.`;
      }
    }
  }
  if (error instanceof Error) return error.message;
  return 'Falha desconhecida na IA em nuvem.';
}

/**
 * Roteador do cliente. O backend tenta todas as nuvens gratuitas configuradas;
 * o navegador só assume quando a nuvem não responde ou quando foi escolhido
 * explicitamente. O contexto da campanha é o mesmo nos dois caminhos.
 */
export class AIClient {
  private provider: AIProvider = initialProvider();
  private browserModel = initialBrowserModel();
  private enginePromise: Promise<MLCEngine> | null = null;
  private progressHandler: ((report: InitProgressReport) => void) | null = null;
  private lastRoute: AIRoute | null = null;
  private lastCloudError: string | null = null;

  getProvider() {
    return this.provider;
  }

  setProvider(provider: AIProvider) {
    this.provider = provider;
    this.lastCloudError = null;
    try {
      localStorage.setItem(PROVIDER_KEY, provider);
    } catch {
      // A escolha continua válida em memória.
    }
  }

  getBrowserModel() {
    return this.browserModel;
  }

  setBrowserModel(model: string) {
    if (!BROWSER_MODELS.some((item) => item.id === model)) return;
    if (this.browserModel !== model) {
      this.browserModel = model;
      this.enginePromise = null;
    }
    try {
      localStorage.setItem(BROWSER_MODEL_KEY, model);
    } catch {
      // A escolha continua válida em memória.
    }
  }

  getLastRoute() {
    return this.lastRoute;
  }

  getLastCloudError() {
    return this.lastCloudError;
  }

  setProgressHandler(handler: ((report: InitProgressReport) => void) | null) {
    this.progressHandler = handler;
  }

  async testConnection(): Promise<boolean> {
    if (this.provider === 'browser') return supportsBrowserAI();
    return isSupabaseConfigured || supportsBrowserAI();
  }

  private async getBrowserEngine(): Promise<MLCEngine> {
    if (!supportsBrowserAI()) {
      const cloudReason = this.lastCloudError ? ` Motivo da nuvem: ${this.lastCloudError}` : '';
      throw new Error(
        `A nuvem não respondeu e este dispositivo não oferece WebGPU para a contingência.${cloudReason} ` +
        'Sua ação ficou registrada. Use Chrome ou Edge atualizado com aceleração de hardware para jogar sem depender das cotas.'
      );
    }
    if (!this.enginePromise) {
      this.enginePromise = (async () => {
        const { CreateMLCEngine } = await import('@mlc-ai/web-llm');
        return CreateMLCEngine(this.browserModel, {
          initProgressCallback: (report) => this.progressHandler?.(report),
        });
      })();
    }
    try {
      return await this.enginePromise;
    } catch (error) {
      this.enginePromise = null;
      throw error;
    }
  }

  private async requestCloud(
    prompt: string,
    systemOverride?: string,
    json = false,
    task: 'master' | 'map' | 'summary' | 'ooc' = 'master',
    options?: { redactionTerms?: string[]; imageDataUrl?: string },
  ): Promise<AIRoute & { text: string }> {
    if (!isSupabaseConfigured) throw new Error('Supabase não configurado.');
    const { data, error } = await getSupabase().functions.invoke('ai-router', {
      body: {
        operation: 'text',
        task,
        prompt,
        ...(systemOverride ? { system: systemOverride } : {}),
        json,
        ...(options?.redactionTerms?.length ? { redactionTerms: options.redactionTerms.slice(0, 40) } : {}),
        ...(options?.imageDataUrl ? { imageDataUrl: options.imageDataUrl } : {}),
      },
    });
    if (error) throw error;
    if (!data || typeof data.text !== 'string' || !data.text.trim()) {
      throw new Error('O roteador de IA retornou uma resposta vazia.');
    }
    const failedAttempts = Array.isArray(data.attempts)
      ? (data.attempts as Array<{ provider?: string; model?: string; ok?: boolean; status?: number; error?: string }>)
        .filter((attempt) => attempt.ok === false)
        .map((attempt) => {
          const reason = attempt.status ? `HTTP ${attempt.status}` : attempt.error || 'falha';
          const model = attempt.model ? ` [${attempt.model}]` : '';
          return `${attempt.provider || 'provedor'}${model} (${reason})`;
        })
      : [];
    return {
      text: data.text,
      connection: 'cloud',
      provider: typeof data.provider === 'string' ? data.provider : 'cloud',
      model: typeof data.model === 'string' ? data.model : 'modelo gratuito',
      ...(failedAttempts.length ? { failedAttempts } : {}),
    };
  }

  async narrate(
    prompt: string,
    _context?: number[],
    systemOverride?: string,
    json = false,
    task: 'master' | 'map' | 'summary' | 'ooc' = 'master',
    options?: { redactionTerms?: string[]; imageDataUrl?: string },
  ): Promise<string> {
    this.lastCloudError = null;
    if (this.provider === 'auto') {
      try {
        const result = await this.requestCloud(prompt, systemOverride, json, task, options);
        this.lastRoute = {
          connection: result.connection,
          provider: result.provider,
          model: result.model,
          ...(result.failedAttempts ? { failedAttempts: result.failedAttempts } : {}),
        };
        return result.text;
      } catch (error) {
        // A falha é mantida para diagnóstico, mas a campanha tenta continuar
        // imediatamente no navegador em vez de interromper o turno.
        this.lastCloudError = await errorMessage(error);
      }
    }

    let content: string | null | undefined;
    try {
      const engine = await this.getBrowserEngine();
      const completion = await engine.chat.completions.create({
        messages: [
          { role: 'system', content: systemOverride || 'Você é um Mestre de RPG experiente. Responda em português do Brasil.' },
          { role: 'user', content: prompt },
        ],
        temperature: task === 'map' ? 0.35 : task === 'ooc' ? 0.4 : 0.65,
        max_tokens: json ? 4096 : 1500,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      });
      content = completion.choices[0]?.message?.content;
    } catch (browserError) {
      const browserReason = browserError instanceof Error ? browserError.message : 'Falha desconhecida no WebGPU.';
      if (this.lastCloudError && !browserReason.includes(this.lastCloudError)) {
        throw new Error(`Nuvem falhou (${this.lastCloudError}) e contingência no navegador falhou (${browserReason}).`);
      }
      throw browserError;
    }
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('A IA do navegador retornou uma resposta vazia.');
    }
    this.lastRoute = {
      connection: 'browser',
      provider: 'webllm',
      model: this.browserModel,
    };
    return content;
  }

  /** Gera vetores de 768 dimensões para a memória semântica. */
  async embed(text: string): Promise<number[] | null> {
    if (!isSupabaseConfigured || !text.trim()) return null;
    try {
      const { data, error } = await getSupabase().functions.invoke('ai-router', {
        body: { operation: 'embed', prompt: text.slice(0, 7000) },
      });
      if (error || !data || !Array.isArray(data.embedding)) return null;
      const embedding = data.embedding.filter((value: unknown): value is number => typeof value === 'number' && Number.isFinite(value));
      return embedding.length === 768 ? embedding : null;
    } catch {
      // Busca lexical continua funcionando quando não há embeddings gratuitos.
      return null;
    }
  }
}

export const aiClient = new AIClient();
