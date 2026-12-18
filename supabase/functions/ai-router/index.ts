// Supabase Edge Function: server-side, free-only AI provider router.
// AI credentials are read exclusively from the Edge Function environment.

type Operation = "text" | "embed" | "image";
type Task = "master" | "map" | "summary" | "ooc";
type ProviderName = "gemini" | "groq" | "zai" | "cloudflare" | "openrouter" | "sambanova";
type SafeErrorCode = "timeout" | "http_error" | "invalid_response" | "empty_response" | "invalid_embedding" | "request_failed";

interface AIInput {
  operation: Operation;
  task: Task;
  prompt: string;
  system?: string;
  json: boolean;
  redactionTerms?: string[];
  imageDataUrl?: string;
}

interface ProviderAttempt {
  provider: ProviderName;
  model: string;
  ok: boolean;
  status?: number;
  error?: SafeErrorCode;
}

interface TextRoute {
  provider: ProviderName;
  model: string;
  run: () => Promise<string>;
}

const MAX_BODY_BYTES = 500_000;
const MAX_BODY_CHARACTERS = 500_000;
const MAX_PROMPT_CHARACTERS = 50_000;
const MAX_SYSTEM_CHARACTERS = 8_000;
const MAX_IMAGE_DATA_URL_LENGTH = 350_000;
const PROVIDER_TIMEOUT_MS = 25_000;
const AUTH_TIMEOUT_MS = 10_000;
const EMBEDDING_DIMENSIONS = 768;

const DEFAULT_PROVIDER_ORDER: readonly ProviderName[] = [
  "gemini",
  "groq",
  "zai",
  "cloudflare",
  "openrouter",
  "sambanova",
];
const PROVIDER_NAMES = new Set<string>(DEFAULT_PROVIDER_ORDER);
const TASKS = new Set<Task>(["master", "map", "summary", "ooc"]);
const OPERATIONS = new Set<Operation>(["text", "embed", "image"]);

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
] as const;
const GROQ_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"] as const;
const ZAI_MODELS = ["glm-4.7-flash", "glm-4.5-flash"] as const;
const CLOUDFLARE_MODELS = [
  "@cf/openai/gpt-oss-120b",
  "@cf/openai/gpt-oss-20b",
  "@cf/qwen/qwen3-30b-a3b-fp8",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/google/gemma-3-12b-it",
] as const;
const SAMBANOVA_MODELS = ["gpt-oss-120b", "gemma-4-31B-it"] as const;
const GEMINI_EMBEDDING_MODELS = ["gemini-embedding-001", "gemini-embedding-2"] as const;

const TASK_SYSTEM_PROMPTS: Record<Task, string> = {
  master: "You are the game master for a solo tabletop RPG. Preserve continuity, respect player agency, never reveal locked secrets, and answer in Portuguese (Brazil).",
  map: "You describe practical tabletop RPG maps using concise, concrete visual details and simple scene objects.",
  summary: "Summarize the supplied RPG events accurately, preserving durable facts, names, clues, and unresolved goals.",
  ooc: "Answer the player's out-of-character (OOC) rule, DC, or platform question objectively in Portuguese (Brazil), without advancing the story.",
};

const APP_ORIGIN = Deno.env.get("APP_ORIGIN")?.trim() || "*";
const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-application-name, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

class ProviderError extends Error {
  readonly code: SafeErrorCode;
  readonly status?: number;

  constructor(code: SafeErrorCode, status?: number) {
    super(code);
    this.name = "ProviderError";
    this.code = code;
    this.status = status;
  }
}

class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function responseJson(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function allowedModel(envName: string, fallback: string, allowlist: readonly string[]): string {
  const configured = Deno.env.get(envName)?.trim();
  return configured && allowlist.includes(configured) ? configured : fallback;
}

function providerOrder(): ProviderName[] {
  const configured = Deno.env.get("AI_PROVIDER_ORDER")?.trim();
  const values = configured ? configured.split(",") : DEFAULT_PROVIDER_ORDER;
  const result: ProviderName[] = [];
  for (const value of values) {
    const provider = value.trim().toLowerCase();
    if (PROVIDER_NAMES.has(provider) && !result.includes(provider as ProviderName)) {
      result.push(provider as ProviderName);
    }
  }
  return result;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = PROVIDER_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    throw new ProviderError(timedOut ? "timeout" : "request_failed");
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = PROVIDER_TIMEOUT_MS): Promise<unknown> {
  const response = await fetchWithTimeout(url, init, timeoutMs);
  let raw: string;
  try {
    raw = await response.text();
  } catch {
    throw new ProviderError("request_failed");
  }

  if (!response.ok) throw new ProviderError("http_error", response.status);
  if (!raw.trim()) throw new ProviderError("invalid_response");
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new ProviderError("invalid_response");
  }
}

function supabasePublishableKey(): string | null {
  const serialized = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")?.trim();
  if (serialized) {
    try {
      const keys: unknown = JSON.parse(serialized);
      const dictionary = asRecord(keys);
      if (typeof dictionary?.default === "string" && dictionary.default) return dictionary.default;
      const first = Object.values(dictionary || {}).find((value): value is string => typeof value === "string" && Boolean(value));
      if (first) return first;
    } catch {
      // Um valor legado ou fora do formato JSON não impede o fallback abaixo.
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY")?.trim() || null;
}

async function authenticate(request: Request): Promise<void> {
  const authorization = request.headers.get("Authorization")?.trim();
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    throw new AuthError(401, "A valid Supabase bearer token is required.");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim().replace(/\/+$/, "");
  const anonKey = supabasePublishableKey();
  if (!supabaseUrl || !anonKey) {
    throw new AuthError(503, "Supabase authentication is not configured for this function.");
  }

  let payload: unknown;
  try {
    payload = await fetchJson(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        "Authorization": authorization,
        "apikey": anonKey,
      },
    }, AUTH_TIMEOUT_MS);
  } catch (error) {
    if (error instanceof ProviderError && error.code === "http_error") {
      const status = error.status;
      if (status === 400 || status === 401 || status === 403) {
        throw new AuthError(401, "The Supabase session is invalid or expired.");
      }
    }
    throw new AuthError(503, "The Supabase authentication service is unavailable.");
  }

  const user = asRecord(payload);
  if (typeof user?.id !== "string" || !user.id) {
    throw new AuthError(401, "The Supabase session is invalid or expired.");
  }
}

function parseInput(raw: unknown): AIInput {
  const body = asRecord(raw);
  if (!body) throw new Error("The JSON body must be an object.");

  const operation = body.operation === undefined ? "text" : body.operation;
  if (typeof operation !== "string" || !OPERATIONS.has(operation as Operation)) {
    throw new Error("operation must be either 'text' or 'embed'.");
  }

  const task = body.task === undefined ? "master" : body.task;
  if (typeof task !== "string" || !TASKS.has(task as Task)) {
    throw new Error("task must be 'master', 'map', 'summary', or 'ooc'.");
  }

  if (typeof body.prompt !== "string") throw new Error("prompt must be a string.");
  const prompt = body.prompt.trim();
  if (!prompt) throw new Error("prompt must not be empty.");
  if (body.prompt.length > MAX_PROMPT_CHARACTERS) {
    throw new Error(`prompt must contain at most ${MAX_PROMPT_CHARACTERS} characters.`);
  }

  let system: string | undefined;
  if (body.system !== undefined) {
    if (typeof body.system !== "string") throw new Error("system must be a string when provided.");
    if (body.system.length > MAX_SYSTEM_CHARACTERS) {
      throw new Error(`system must contain at most ${MAX_SYSTEM_CHARACTERS} characters.`);
    }
    system = body.system.trim();
  }

  if (body.json !== undefined && typeof body.json !== "boolean") {
    throw new Error("json must be a boolean when provided.");
  }

  let redactionTerms: string[] | undefined;
  if (body.redactionTerms !== undefined) {
    if (!Array.isArray(body.redactionTerms)) throw new Error("redactionTerms must be an array when provided.");
    redactionTerms = body.redactionTerms
      .filter((term): term is string => typeof term === "string")
      .map((term) => term.trim())
      .filter((term) => term.length >= 3 && term.length <= 80)
      .slice(0, 40);
  }

  let imageDataUrl: string | undefined;
  if (body.imageDataUrl !== undefined) {
    if (typeof body.imageDataUrl !== "string") throw new Error("imageDataUrl must be a string when provided.");
    const trimmedUrl = body.imageDataUrl.trim();
    if (trimmedUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
      throw new Error("imageDataUrl exceeds maximum allowed size.");
    }
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmedUrl)) {
      throw new Error("imageDataUrl must be a valid base64 PNG, JPEG, or WebP data URL.");
    }
    imageDataUrl = trimmedUrl;
  }

  return {
    operation: operation as Operation,
    task: task as Task,
    prompt,
    system,
    json: body.json === true,
    ...(redactionTerms?.length ? { redactionTerms } : {}),
    ...(imageDataUrl ? { imageDataUrl } : {}),
  };
}

function effectiveSystem(input: AIInput): string {
  const base = input.system || TASK_SYSTEM_PROMPTS[input.task];
  return input.json
    ? `${base}\nReturn only one valid JSON object, without Markdown fences or commentary.`
    : base;
}

function chatMessages(input: AIInput): Array<{ role: "system" | "user"; content: string }> {
  return [
    { role: "system", content: effectiveSystem(input) },
    { role: "user", content: input.prompt },
  ];
}

function maxTokens(input: AIInput): number {
  return input.json ? 4096 : 1800;
}

function contentText(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  const parts = content.flatMap((entry) => {
    const part = asRecord(entry);
    return typeof part?.text === "string" ? [part.text] : [];
  });
  return parts.length ? parts.join("") : null;
}

function openAIContent(payload: unknown): string | null {
  const root = asRecord(payload);
  const choices = root?.choices;
  if (!Array.isArray(choices)) return null;
  for (const choice of choices) {
    const item = asRecord(choice);
    const message = asRecord(item?.message);
    const fromMessage = contentText(message?.content);
    if (fromMessage?.trim()) return fromMessage;
    const fromChoice = contentText(item?.text);
    if (fromChoice?.trim()) return fromChoice;
  }
  return null;
}

function requiredText(text: string | null): string {
  const normalized = text?.trim();
  if (!normalized) throw new ProviderError("empty_response");
  return normalized;
}

function openAIRequestBody(model: string, input: AIInput): Record<string, unknown> {
  return {
    model,
    messages: chatMessages(input),
    temperature: 0.65,
    max_tokens: maxTokens(input),
    ...(input.json ? { response_format: { type: "json_object" } } : {}),
  };
}

async function runOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  input: AIInput,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const payload = await fetchJson(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(openAIRequestBody(model, input)),
  });
  return requiredText(openAIContent(payload));
}

async function runGemini(model: string, apiKey: string, input: AIInput): Promise<string> {
  const userParts: Array<Record<string, unknown>> = [{ text: input.prompt }];
  if (input.imageDataUrl) {
    const match = input.imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (match) {
      userParts.push({
        inlineData: {
          mimeType: match[1].toLowerCase(),
          data: match[2],
        },
      });
    }
  }

  const payload = await fetchJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: effectiveSystem(input) }] },
        contents: [{ role: "user", parts: userParts }],
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: maxTokens(input),
          ...(input.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
  );

  const root = asRecord(payload);
  const candidates = root?.candidates;
  if (Array.isArray(candidates)) {
    for (const candidate of candidates) {
      const content = asRecord(asRecord(candidate)?.content);
      const parts = content?.parts;
      if (!Array.isArray(parts)) continue;
      const text = parts.flatMap((entry) => {
        const part = asRecord(entry);
        return part?.thought !== true && typeof part?.text === "string" ? [part.text] : [];
      }).join("");
      if (text.trim()) return text.trim();
    }
  }
  throw new ProviderError("empty_response");
}

async function runCloudflare(accountId: string, apiToken: string, model: string, input: AIInput): Promise<string> {
  // model is allowlisted, so its slashes are safe and intentional in this path.
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
  const payload = await fetchJson(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiToken}`,
    },
    body: JSON.stringify({
      messages: chatMessages(input),
      temperature: 0.65,
      max_tokens: maxTokens(input),
      ...(input.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  const root = asRecord(payload);
  const result = asRecord(root?.result) ?? root;
  const directResponse = result?.response;
  if (typeof directResponse === "string" && directResponse.trim()) return directResponse.trim();

  const nestedResponse = asRecord(directResponse);
  const text = openAIContent(result) ?? openAIContent(nestedResponse) ?? openAIContent(root);
  return requiredText(text);
}

function uniqueModels(primary: string, fallbacks: readonly string[]): string[] {
  const list = [primary, ...fallbacks];
  return list.filter((model, index) => Boolean(model) && list.indexOf(model) === index);
}

function textRoutes(provider: ProviderName, input: AIInput): TextRoute[] {
  switch (provider) {
    case "gemini": {
      const key = Deno.env.get("GEMINI_API_KEY")?.trim();
      if (!key) return [];
      const primary = allowedModel("GEMINI_MODEL", "gemini-2.5-flash", GEMINI_MODELS);
      return uniqueModels(primary, ["gemini-2.5-flash", "gemini-2.5-flash-lite"]).map((model) => ({
        provider,
        model,
        run: () => runGemini(model, key, input),
      }));
    }
    case "groq": {
      const key = Deno.env.get("GROQ_API_KEY")?.trim();
      if (!key) return [];
      const primary = allowedModel("GROQ_MODEL", "openai/gpt-oss-120b", GROQ_MODELS);
      return uniqueModels(primary, ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"]).map((model) => ({
        provider,
        model,
        run: () => runOpenAICompatible("https://api.groq.com/openai/v1/chat/completions", key, model, input),
      }));
    }
    case "zai": {
      const key = Deno.env.get("ZAI_API_KEY")?.trim();
      if (!key) return [];
      const model = allowedModel("ZAI_MODEL", "glm-4.7-flash", ZAI_MODELS);
      return [{
        provider,
        model,
        run: () => runOpenAICompatible("https://api.z.ai/api/paas/v4/chat/completions", key, model, input),
      }];
    }
    case "cloudflare": {
      const token = Deno.env.get("CLOUDFLARE_API_TOKEN")?.trim();
      const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim();
      if (!token || !accountId) return [];
      const primary = allowedModel("CLOUDFLARE_MODEL", "@cf/openai/gpt-oss-120b", CLOUDFLARE_MODELS);
      return uniqueModels(primary, ["@cf/meta/llama-3.3-70b-instruct-fp8-fast"]).map((model) => ({
        provider,
        model,
        run: () => runCloudflare(accountId, token, model, input),
      }));
    }
    case "openrouter": {
      const key = Deno.env.get("OPENROUTER_API_KEY")?.trim();
      if (!key) return [];
      const configured = Deno.env.get("OPENROUTER_MODEL")?.trim();
      const model = configured?.endsWith(":free") ? configured : "openrouter/free";
      const headers = APP_ORIGIN !== "*" ? { "HTTP-Referer": APP_ORIGIN, "X-Title": "Forja de Mapas" } : {};
      return [{
        provider,
        model,
        run: () => runOpenAICompatible("https://openrouter.ai/api/v1/chat/completions", key, model, input, headers),
      }];
    }
    case "sambanova": {
      const key = Deno.env.get("SAMBANOVA_API_KEY")?.trim();
      if (!key) return [];
      const model = allowedModel("SAMBANOVA_MODEL", "gpt-oss-120b", SAMBANOVA_MODELS);
      return [{
        provider,
        model,
        run: () => runOpenAICompatible("https://api.sambanova.ai/v1/chat/completions", key, model, input),
      }];
    }
  }
}

function failedAttempt(route: TextRoute, error: unknown): ProviderAttempt {
  const safeError = error instanceof ProviderError ? error : new ProviderError("request_failed");
  console.warn(JSON.stringify({
    event: "ai_provider_failed",
    provider: route.provider,
    model: route.model,
    status: safeError.status,
    code: safeError.code,
  }));
  return {
    provider: route.provider,
    model: route.model,
    ok: false,
    error: safeError.code,
    ...(safeError.status === undefined ? {} : { status: safeError.status }),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyRedaction(text: string, terms?: string[]): { text: string; redactedCount: number } {
  if (!terms?.length) return { text, redactedCount: 0 };
  let sanitized = text;
  let redactedCount = 0;
  for (const term of terms) {
    const clean = term.trim();
    if (clean.length < 3) continue;
    const regex = new RegExp(escapeRegex(clean), "gi");
    sanitized = sanitized.replace(regex, () => {
      redactedCount += 1;
      return "[informacao oculta]";
    });
  }
  return { text: sanitized, redactedCount };
}

async function handleText(input: AIInput): Promise<Response> {
  const routes = providerOrder().flatMap((provider) => textRoutes(provider, input));
  if (!routes.length) {
    return responseJson(503, {
      error: "No free AI text provider is configured. Add a supported provider key to the Edge Function secrets.",
      attempts: [],
    });
  }

  const attempts: ProviderAttempt[] = [];
  for (const route of routes) {
    try {
      const rawText = await route.run();
      const { text, redactedCount } = applyRedaction(rawText, input.redactionTerms);
      attempts.push({ provider: route.provider, model: route.model, ok: true });
      return responseJson(200, {
        text,
        provider: route.provider,
        model: route.model,
        attempts,
        ...(redactedCount > 0 ? { redactedCount } : {}),
      });
    } catch (error) {
      attempts.push(failedAttempt(route, error));
      // Every provider failure is isolated. In particular 401/402/403/429/5xx
      // responses continue to the next configured free-only provider.
    }
  }

  return responseJson(502, { error: "All configured free AI providers failed.", attempts });
}

function embeddingValues(payload: unknown): number[] {
  const root = asRecord(payload);
  const embedding = asRecord(root?.embedding);
  const values = embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
    throw new ProviderError("invalid_embedding");
  }
  if (!values.every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new ProviderError("invalid_embedding");
  }
  return values as number[];
}

async function handleEmbed(input: AIInput): Promise<Response> {
  const key = Deno.env.get("GEMINI_API_KEY")?.trim();
  if (!key) {
    return responseJson(503, {
      error: "Free embeddings require GEMINI_API_KEY in the Edge Function secrets.",
      attempts: [],
    });
  }

  const model = allowedModel("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001", GEMINI_EMBEDDING_MODELS);
  const route: TextRoute = {
    provider: "gemini",
    model,
    run: async () => "",
  };
  try {
    const payload = await fetchJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: input.prompt }] },
          output_dimensionality: EMBEDDING_DIMENSIONS,
        }),
      },
    );
    const embedding = embeddingValues(payload);
    const attempts: ProviderAttempt[] = [{ provider: "gemini", model, ok: true }];
    return responseJson(200, { embedding, provider: "gemini", model, attempts });
  } catch (error) {
    const attempt = failedAttempt(route, error);
    return responseJson(502, {
      error: "The free Gemini embedding provider failed.",
      attempts: [attempt],
    });
  }
}

async function handleImage(input: AIInput): Promise<Response> {
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim();
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN")?.trim();
  if (!accountId || !token) {
    return responseJson(503, { error: "Free image generation requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN." });
  }
  const model = "@cf/black-forest-labs/flux-1-schnell";
  try {
    const res = await fetchWithTimeout(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: input.prompt, num_steps: 4 }),
      },
    );
    if (!res.ok) return responseJson(502, { error: "Cloudflare free image provider failed." });
    const data = asRecord(await res.json());
    const result = asRecord(data?.result);
    const b64 = typeof result?.image === "string" ? result.image : null;
    if (!b64) return responseJson(502, { error: "Cloudflare image response was empty." });
    return responseJson(200, { imageDataUrl: `data:image/png;base64,${b64}`, provider: "cloudflare", model });
  } catch {
    return responseJson(502, { error: "Cloudflare free image provider timed out or failed." });
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") {
    return responseJson(405, { error: "Method not allowed. Use POST." });
  }

  try {
    await authenticate(request);

    const contentLength = Number(request.headers.get("Content-Length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return responseJson(413, { error: "Request body is too large." });
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARACTERS) {
      return responseJson(413, { error: "Request body is too large." });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return responseJson(400, { error: "The request body must be valid JSON." });
    }

    let input: AIInput;
    try {
      input = parseInput(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid request body.";
      return responseJson(400, { error: message });
    }

    if (input.operation === "embed") return await handleEmbed(input);
    if (input.operation === "image") return await handleImage(input);
    return await handleText(input);
  } catch (error) {
    if (error instanceof AuthError) return responseJson(error.status, { error: error.message });
    console.error(JSON.stringify({ event: "ai_router_unhandled_error" }));
    return responseJson(500, { error: "Internal AI router error." });
  }
});
