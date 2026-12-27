import { interpretWorldBrief } from '@/engine/world-v3/planning/WorldInterpreter';
import { WorldPlanSchema, type WorldPlan } from '@/engine/world-v3/schemas/WorldPlan.schema';
import { aiClient, type AIProvider } from './ai-client';

const WORLD_PLAN_SYSTEM_PROMPT = `Você é um planejador espacial de RPG. Responda APENAS com JSON válido (sem markdown, sem texto extra) seguindo exatamente este schema:
{
  "kind": "settlement" | "wilderness" | "structure_interior" | "single_structure",
  "biome": "temperate_forest" | "dense_forest" | "rural" | "valley" | "mountainous" | "swamp" | "plains" | "rocky" | "coast" | "snowy" | "urban" | "blighted",
  "style": "medieval_european" | "gothic" | "rural" | "victorian" | "colonial" | "industrial" | "contemporary" | "abandoned" | "dark_fantasy",
  "timeOfDay": "dawn" | "day" | "dusk" | "night",
  "weather": "clear" | "overcast" | "mist" | "rain" | "snow",
  "size": "hamlet" | "village" | "town",
  "buildings": [{ "function": "smithy"|"church"|"mansion"|"rural_house"|"tavern"|"market_stall"|"guardhouse"|"warehouse"|"tower"|"ruin"|"laboratory"|"office"|"shop"|"clinic"|"prison"|"generic", "name": "string<=120", "count": 1..24, "floors": 1..5 }],
  "features": { "plaza": boolean, "river": boolean, "bridge": boolean, "walls": boolean, "market": boolean },
  "landmarks": ["string<=120"],
  "mood": "string<=120",
  "propThemes": ["string<=120"]
}
Limite total de prédios (soma de count) <= 24. Textos <= 120 caracteres.
Se size="town" (cidade), varie as funções (inclua tavern, smithy, church, shop, guardhouse/tower, warehouse e casas de 2 andares; nunca apenas rural_house) e ative features.market=true quando fizer sentido.`;

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
}

export function fallbackWorldPlan(params: {
  name: string;
  description: string;
  scope: 'region' | 'exterior' | 'interior' | 'battle';
  seed: string;
}): WorldPlan {
  const interpreted = interpretWorldBrief({
    campaignId: 'fallback',
    locationId: 'fallback',
    scope: params.scope,
    name: params.name,
    description: params.description,
    requirements: [],
    seed: params.seed,
  });

  const grouped = new Map<string, { function: WorldPlan['buildings'][number]['function']; name: string; count: number; floors?: number }>();
  for (const b of interpreted.buildings) {
    const key = `${b.buildingFunction}:${b.floorCount}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(key, {
        function: b.buildingFunction,
        name: b.name.slice(0, 120),
        count: 1,
        floors: b.floorCount,
      });
    }
  }

  const desc = params.description.toLowerCase();
  return WorldPlanSchema.parse({
    kind: params.scope === 'interior' ? 'structure_interior' : interpreted.buildings.length <= 1 ? 'single_structure' : 'settlement',
    biome: interpreted.biome,
    style: interpreted.buildings[0]?.style ?? 'medieval_european',
    timeOfDay: interpreted.timeOfDay,
    weather: interpreted.weather,
    size: interpreted.buildings.length >= 8 ? 'town' : interpreted.buildings.length >= 4 ? 'village' : 'hamlet',
    buildings: Array.from(grouped.values()).slice(0, 24),
    features: {
      plaza: params.scope !== 'interior' && interpreted.buildings.length >= 3,
      river: /rio|riacho|c[oó]rrego|ponte|costa|porto/i.test(desc),
      bridge: /ponte|rio/i.test(desc),
      walls: /muralha|fortaleza|castelo/i.test(desc),
      market: /mercado|feira|banca/i.test(desc),
    },
    landmarks: [params.name.slice(0, 120)],
    mood: params.description.slice(0, 120) || 'atmosfera medieval',
    propThemes: [],
    source: 'fallback',
  });
}

export async function planWorldWithAI(params: {
  name: string;
  description: string;
  memorySummary?: string;
  scope: 'region' | 'exterior' | 'interior' | 'battle';
  seed: string;
  provider?: AIProvider;
  callAI?: (system: string, prompt: string) => Promise<string>;
}): Promise<WorldPlan> {
  const prompt = [
    `Local: ${params.name.slice(0, 120)}`,
    `Escopo: ${params.scope}`,
    `Descrição do Mestre: ${params.description.slice(0, 1500)}`,
    params.memorySummary ? `Memória recente: ${params.memorySummary.slice(0, 800)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const invoke = params.callAI ?? ((sys, usr) => aiClient.narrate(usr, undefined, sys, true, 'map'));

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await invoke(WORLD_PLAN_SYSTEM_PROMPT, prompt);
      const parsed = JSON.parse(extractJsonObject(raw));
      return WorldPlanSchema.parse({ ...parsed, source: 'ai' });
    } catch {
      // retry once on parse/validation error
    }
  }

  return fallbackWorldPlan(params);
}
