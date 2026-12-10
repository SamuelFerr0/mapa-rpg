import { createLocalId } from '@/lib/localWorkspace';
import { ollamaClient } from '@/lib/ollama-client';
import type { SceneObject, SceneObjectKind } from '@/types';

export const REAL_ASSETS = [
  { id: 'ArmChair_01', name: 'Poltrona vitoriana', group: 'Móveis' },
  { id: 'GothicCabinet_01', name: 'Armário gótico', group: 'Móveis' },
  { id: 'WoodenTable_01', name: 'Mesa de madeira', group: 'Móveis' },
  { id: 'Lantern_01', name: 'Lanterna antiga', group: 'Iluminação' },
  { id: 'Chandelier_02', name: 'Lustre antigo', group: 'Iluminação' },
] as const;

const ALLOWED_KINDS = new Set<SceneObjectKind>([
  'wall', 'door', 'window', 'floor', 'ceiling', 'furniture', 'light', 'vegetation', 'npc', 'asset',
  'wall_module', 'door_module', 'window_module', 'floor_module', 'ceiling_module',
]);

const MAP_SYSTEM_PROMPT = `Você é um assistente de layout para mapas de RPG 3D. Retorne somente JSON válido, sem Markdown, no formato {"objects":[{"kind":"wall|door|window|floor|ceiling|furniture|light|vegetation|npc|asset|wall_module|door_module|window_module|floor_module|ceiling_module","assetId":"ArmChair_01|GothicCabinet_01|WoodenTable_01|Lantern_01|Chandelier_02","assetName":"nome opcional","position":{"x":0,"y":0,"z":0},"rotationY":0,"scale":{"x":1,"y":1,"z":1}}]}. Planeje um local jogável e visualmente coerente de 12 a 32 objetos. Inclua piso, limites/paredes e iluminação quando fizer sentido. Mantenha corredores e o centro inicial livres para o personagem começar em x=0,z=3. Use metros, x e z entre -10 e 10, y entre 0 e 4, escala entre 0.5 e 3. Use modelos da biblioteca sempre que apropriado. Não invente nomes de modelos. Não gere malhas 3D novas; organize apenas peças e modelos existentes.`;

function extractJson(response: string): { objects?: unknown[] } {
  const firstBrace = response.indexOf('{');
  const lastBrace = response.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace < firstBrace) throw new Error('A resposta da IA não veio em JSON.');
  return JSON.parse(response.slice(firstBrace, lastBrace + 1)) as { objects?: unknown[] };
}

function numberOr(value: unknown, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
}

export function parseGeneratedObjects(response: string): SceneObject[] {
  const parsed = extractJson(response);
  if (!Array.isArray(parsed.objects)) throw new Error('A IA não retornou uma lista de objetos.');

  return parsed.objects.slice(0, 32).flatMap((raw): SceneObject[] => {
    if (!raw || typeof raw !== 'object') return [];
    const item = raw as Record<string, unknown>;
    const kind = item.kind;
    if (typeof kind !== 'string' || !ALLOWED_KINDS.has(kind as SceneObjectKind)) return [];
    const position = item.position && typeof item.position === 'object'
      ? item.position as Record<string, unknown>
      : {};
    const assetId = typeof item.assetId === 'string' && REAL_ASSETS.some((asset) => asset.id === item.assetId)
      ? item.assetId
      : undefined;
    if (kind === 'asset' && !assetId) return [];
    const requestedScale = item.scale && typeof item.scale === 'object'
      ? item.scale as Record<string, unknown>
      : {};

    return [{
      id: createLocalId(),
      kind: kind as SceneObjectKind,
      ...(assetId ? { assetId } : {}),
      ...(typeof item.assetName === 'string' && item.assetName.trim() ? { assetName: item.assetName.trim().slice(0, 80) } : {}),
      position: {
        x: numberOr(position.x, 0, -11, 11),
        y: numberOr(position.y, 0, 0, 4),
        z: numberOr(position.z, 0, -11, 11),
      },
      rotationY: numberOr(item.rotationY, 0, -Math.PI * 4, Math.PI * 4),
      scale: {
        x: numberOr(requestedScale.x, 1, 0.5, 3),
        y: numberOr(requestedScale.y, 1, 0.5, 3),
        z: numberOr(requestedScale.z, 1, 0.5, 3),
      },
    }];
  });
}

export async function generateMapObjects(description: string): Promise<SceneObject[]> {
  const response = await ollamaClient.narrate(
    `Crie o layout 3D jogável para este cenário de RPG. Descrição: ${description}`,
    undefined,
    MAP_SYSTEM_PROMPT,
    true
  );
  const objects = parseGeneratedObjects(response);
  if (!objects.length) throw new Error('Não encontrei peças válidas na resposta da IA. Tente descrever o espaço novamente.');
  return objects;
}
