import type { Character } from '@/types';

export type CharacterSpecies =
  | 'humano'
  | 'elfo'
  | 'anao'
  | 'orc'
  | 'tiefling'
  | 'meio-elfo'
  | 'constructo'
  | 'outro';

export type CharacterHairStyle = 'curto' | 'medio' | 'longo' | 'raspado' | 'preso' | 'cacheado' | 'careca';

export type CharacterSpecialTrait = 'oculos' | 'cicatriz' | 'barba' | 'chapeu' | 'capuz' | 'aura' | 'tapa_olho';

export interface CharacterAppearance {
  species: CharacterSpecies;
  apparentAge: 'jovem' | 'adulto' | 'maduro' | 'idoso';
  skinTone: string;
  hairColor: string;
  hairStyle: CharacterHairStyle;
  eyeColor: string;
  clothingStyle: string;
  primaryColor: string;
  secondaryColor: string;
  equipment: string[];
  specialTraits: CharacterSpecialTrait[];
}

export interface TokenFraming {
  /** Escala de zoom da imagem de referência dentro da moldura (0.6 a 2.5). */
  zoom: number;
  /** Deslocamento horizontal normalizado (-1 a 1). */
  offsetX: number;
  /** Deslocamento vertical normalizado (-1 a 1). */
  offsetY: number;
  shape: 'standee' | 'medallion';
  ringColor?: string;
}

export interface CharacterVisualProfile {
  mode: 'uploaded' | 'original';
  /** Imagem de referência original (data URL ou URL pública/storage). */
  referenceImageUrl?: string;
  framing: TokenFraming;
  appearance: CharacterAppearance;
  /** Confirmação do usuário quanto aos direitos de uso da imagem enviada. */
  rightsConfirmed?: boolean;
  updatedAt: string;
}

export const DEFAULT_TOKEN_FRAMING: TokenFraming = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  shape: 'standee',
};

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  species: 'humano',
  apparentAge: 'adulto',
  skinTone: '#d6a98a',
  hairColor: '#2c221e',
  hairStyle: 'medio',
  eyeColor: '#5b82a6',
  clothingStyle: 'sobretudo',
  primaryColor: '#26364a',
  secondaryColor: '#c2995b',
  equipment: [],
  specialTraits: [],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function clampTokenFraming(input?: Partial<TokenFraming> | null): TokenFraming {
  return {
    zoom: Number(clamp(Number(input?.zoom ?? 1) || 1, 0.6, 2.5).toFixed(2)),
    offsetX: Number(clamp(Number(input?.offsetX ?? 0) || 0, -1, 1).toFixed(2)),
    offsetY: Number(clamp(Number(input?.offsetY ?? 0) || 0, -1, 1).toFixed(2)),
    shape: input?.shape === 'medallion' ? 'medallion' : 'standee',
    ...(input?.ringColor && /^#[0-9a-fA-F]{6}$/.test(input.ringColor) ? { ringColor: input.ringColor } : {}),
  };
}

/**
 * Extrai traços visuais parametrizados a partir da descrição textual em PT-BR
 * para alimentar tanto o standee procedural frente/verso quanto prompts de imagem.
 */
export function parseAppearanceFromDescription(
  description = '',
  archetype = '',
): CharacterAppearance {
  const text = normalizeText(`${archetype} ${description}`);
  const appearance: CharacterAppearance = {
    ...DEFAULT_APPEARANCE,
    equipment: [],
    specialTraits: [],
  };

  // Espécie / Raça
  if (/\bmeio[- ]elf/.test(text)) appearance.species = 'meio-elfo';
  else if (/\belf[oa]\b/.test(text)) appearance.species = 'elfo';
  else if (/\ban[ao]o?\b|\bana\b/.test(text)) appearance.species = 'anao';
  else if (/\borc\b/.test(text)) appearance.species = 'orc';
  else if (/\btiefling\b|\bchifres?\b|\bdemoni/.test(text)) appearance.species = 'tiefling';
  else if (/\bconstructo\b|\bandroide\b|\brobo\b|\bciborgue\b/.test(text)) appearance.species = 'constructo';

  // Idade aparente
  if (/\b(idos[oa]|velh[oa]|anciao|cabelos?\s+brancos?|grisalh)/.test(text)) appearance.apparentAge = 'idoso';
  else if (/\b(madur[oa]|meia[- ]idade|experiente)/.test(text)) appearance.apparentAge = 'maduro';
  else if (/\b(jovem|adolescente|garot[oa]|rapaz|moca)/.test(text)) appearance.apparentAge = 'jovem';

  // Tom de pele
  if (/\b(pele\s+verde|orc|esverdeada)/.test(text)) appearance.skinTone = '#6d8764';
  else if (/\b(pele\s+vermelha|carmesim|tiefling)/.test(text)) appearance.skinTone = '#9e4742';
  else if (/\b(pele\s+negra|retinta|escura|ebano)/.test(text)) appearance.skinTone = '#6e4532';
  else if (/\b(pele\s+morena|parda|bronzeada|dourada)/.test(text)) appearance.skinTone = '#a97455';
  else if (/\b(pele\s+palida|albina|muito\s+clara|branca\s+como)/.test(text)) appearance.skinTone = '#e8d4c5';
  else if (/\b(pele\s+clara|branca)/.test(text)) appearance.skinTone = '#dfc0a7';

  // Cor de cabelo
  if (/\b(cabelos?\s+(?:loir|dourad)|loir[oa]s?)/.test(text)) appearance.hairColor = '#d8b45c';
  else if (/\b(cabelos?\s+(?:ruiv|acobread|laranj)|ruiv[oa]s?)/.test(text)) appearance.hairColor = '#9b3d24';
  else if (/\b(cabelos?\s+(?:branc|pratead|platinad|grisalh)|pratead[oa]s?|grisalh[oa]s?)/.test(text)) appearance.hairColor = '#cfd4db';
  else if (/\b(cabelos?\s+(?:castanh|marrom)|castanh[oa]s?)/.test(text)) appearance.hairColor = '#5a3925';
  else if (/\b(cabelos?\s+(?:azul|azula))/.test(text)) appearance.hairColor = '#2d5d8c';
  else if (/\b(cabelos?\s+(?:rox|violet))/.test(text)) appearance.hairColor = '#663a82';
  else if (/\b(cabelos?\s+(?:pret|negr|escur))/.test(text)) appearance.hairColor = '#1c191a';

  // Estilo de cabelo
  if (/\b(careca|calv[oa]|sem\s+cabelo)/.test(text)) appearance.hairStyle = 'careca';
  else if (/\b(raspad[oa]s?|cabelo\s+militar)/.test(text)) appearance.hairStyle = 'raspado';
  else if (/\b(long[oa]s?|comprid[oa]s?|tranca|cabelao)/.test(text)) appearance.hairStyle = 'longo';
  else if (/\b(coque|rabo\s+de\s+cavalo|cabelos?\s+pres[oa]s?)/.test(text)) appearance.hairStyle = 'preso';
  else if (/\b(cachead[oa]s?|ondulad[oa]s?|cresp[oa]s?)/.test(text)) appearance.hairStyle = 'cacheado';
  else if (/\b(cabelos?\s+curt[oa]s?)/.test(text)) appearance.hairStyle = 'curto';

  // Cor dos olhos
  if (/\bolhos?\s+(?:verdes?|esmerald)/.test(text)) appearance.eyeColor = '#3f9c63';
  else if (/\bolhos?\s+(?:azul|azuis|celest|safir)/.test(text)) appearance.eyeColor = '#4a8fd4';
  else if (/\bolhos?\s+(?:vermelh|rubi|carmesim)/.test(text)) appearance.eyeColor = '#d14343';
  else if (/\bolhos?\s+(?:dourad|ambar|amarel)/.test(text)) appearance.eyeColor = '#d9a441';
  else if (/\bolhos?\s+(?:rox|violet)/.test(text)) appearance.eyeColor = '#8f5bc2';
  else if (/\bolhos?\s+(?:castanh|marrom|escur)/.test(text)) appearance.eyeColor = '#5b3b28';

  // Cores de roupa
  if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:vermelh|carmesim|vinho|rubro)/.test(text) || /\bvermelh[oa]\b/.test(text)) {
    appearance.primaryColor = '#7d2424';
  } else if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:verde|esmeralda|oliva)/.test(text)) {
    appearance.primaryColor = '#284a36';
  } else if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:azul|marinho)/.test(text)) {
    appearance.primaryColor = '#223859';
  } else if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:preto|sombrio|escuro|negro)/.test(text)) {
    appearance.primaryColor = '#1d1e24';
  } else if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:branco|claro|prateado)/.test(text)) {
    appearance.primaryColor = '#b9b4a8';
  } else if (/\b(capa|casaco|sobretudo|armadura|manto|tunica)\s+(?:roxo|violeta|purpura)/.test(text)) {
    appearance.primaryColor = '#422854';
  } else if (/\b(couro|marrom|jaqueta\s+marrom)/.test(text)) {
    appearance.primaryColor = '#5a3a26';
  }

  // Estilo de vestimenta
  if (/\barmadura|placa|cota\s+de\s+malha/.test(text)) appearance.clothingStyle = 'armadura';
  else if (/\bmanto|tunica|robe/.test(text)) appearance.clothingStyle = 'manto';
  else if (/\bjaleco|medico|cientista/.test(text)) {
    appearance.clothingStyle = 'jaleco';
    appearance.primaryColor = '#d2d7dd';
  } else if (/\bterno|social|blazer/.test(text)) appearance.clothingStyle = 'terno';

  // Equipamentos
  const gearTerms: Array<[RegExp, string]> = [
    [/\bespada|lamina|katana|montante/, 'espada'],
    [/\barco|flecha|aljava/, 'arco'],
    [/\bpistola|revolver|arma\s+de\s+fogo|escopeta|rifle/, 'arma de fogo'],
    [/\bcajado|bastao|varinha/, 'cajado'],
    [/\bescudo/, 'escudo'],
    [/\bmachado/, 'machado'],
    [/\blanterna|tocha/, 'lanterna'],
    [/\blivro|grimorio|tomo/, 'grimorio'],
  ];
  for (const [rx, label] of gearTerms) {
    if (rx.test(text) && !appearance.equipment.includes(label)) {
      appearance.equipment.push(label);
    }
  }

  // Características especiais
  if (/\boculos|lupa\b/.test(text)) appearance.specialTraits.push('oculos');
  if (/\bcicatriz/.test(text)) appearance.specialTraits.push('cicatriz');
  if (/\bbarba|cavanhaque|bigode/.test(text)) appearance.specialTraits.push('barba');
  if (/\bchapeu|boina|fedora|elmo/.test(text)) appearance.specialTraits.push('chapeu');
  if (/\bcapuz|encapuzad/.test(text)) appearance.specialTraits.push('capuz');
  if (/\baura|brilh|runas?\s+flutu/.test(text)) appearance.specialTraits.push('aura');
  if (/\btapa[- ]olho/.test(text)) appearance.specialTraits.push('tapa_olho');

  return appearance;
}

export function createCharacterVisualProfile(
  description = '',
  archetype = '',
  overrides?: Partial<CharacterVisualProfile>,
): CharacterVisualProfile {
  const parsed = parseAppearanceFromDescription(description, archetype);
  return {
    mode: overrides?.mode === 'uploaded' && overrides.referenceImageUrl ? 'uploaded' : 'original',
    ...(overrides?.referenceImageUrl ? { referenceImageUrl: overrides.referenceImageUrl } : {}),
    framing: clampTokenFraming(overrides?.framing),
    appearance: {
      ...parsed,
      ...(overrides?.appearance || {}),
      equipment: overrides?.appearance?.equipment ?? parsed.equipment,
      specialTraits: overrides?.appearance?.specialTraits ?? parsed.specialTraits,
    },
    ...(overrides?.rightsConfirmed !== undefined ? { rightsConfirmed: overrides.rightsConfirmed } : {}),
    updatedAt: overrides?.updatedAt || new Date().toISOString(),
  };
}

export const VISUAL_ATTR_KEY = '__visual';

export function serializeVisualToAttributes(
  attributes: Record<string, number | string>,
  visual?: CharacterVisualProfile | null,
): Record<string, number | string> {
  const next = { ...attributes };
  if (!visual) {
    delete next[VISUAL_ATTR_KEY];
    return next;
  }
  next[VISUAL_ATTR_KEY] = JSON.stringify({
    mode: visual.mode,
    framing: clampTokenFraming(visual.framing),
    appearance: visual.appearance,
    rightsConfirmed: visual.rightsConfirmed,
    ...(visual.referenceImageUrl && visual.referenceImageUrl.length < 300_000
      ? { referenceImageUrl: visual.referenceImageUrl }
      : {}),
    updatedAt: visual.updatedAt,
  });
  return next;
}

export function parseVisualFromAttributes(
  attributes?: Record<string, number | string> | null,
): CharacterVisualProfile | null {
  const raw = attributes?.[VISUAL_ATTR_KEY];
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CharacterVisualProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return createCharacterVisualProfile('', '', parsed);
  } catch {
    return null;
  }
}

export function buildCharacterImagePrompt(
  name: string,
  archetype: string,
  description: string,
  appearance: CharacterAppearance,
): string {
  const traits = appearance.specialTraits.length ? `, traços: ${appearance.specialTraits.join(', ')}` : '';
  const gear = appearance.equipment.length ? `, equipamentos: ${appearance.equipment.join(', ')}` : '';
  return [
    `Retrato de corpo inteiro para standee de RPG de mesa (fundo transparente/neutro), estilo ilustração sombria semi-realista.`,
    `Personagem: ${name || 'Aventureiro'}, conceito: ${archetype || 'Investigador'}, espécie: ${appearance.species}, idade aparente: ${appearance.apparentAge}.`,
    `Aparência: pele ${appearance.skinTone}, cabelo ${appearance.hairStyle} cor ${appearance.hairColor}, olhos ${appearance.eyeColor}, vestindo ${appearance.clothingStyle} (${appearance.primaryColor} com detalhes ${appearance.secondaryColor})${gear}${traits}.`,
    description.trim() ? `Detalhes extras: ${description.trim().slice(0, 320)}.` : '',
  ].filter(Boolean).join(' ');
}

export function resolveCharacterMapTokenMode(character: Character): {
  mode: 'uploaded_reference' | 'original_procedural';
  hasReferenceImage: boolean;
  referenceImageUrl?: string;
  framing: TokenFraming;
  appearance: CharacterAppearance;
} {
  const visual = parseVisualFromAttributes(character.attributes);
  const referenceImageUrl = character.portrait_url || (visual?.mode === 'uploaded' ? visual.referenceImageUrl : undefined);
  const framing = clampTokenFraming(visual?.framing);
  const appearance = visual?.appearance ?? parseAppearanceFromDescription(character.description || '', character.name || '');

  if (referenceImageUrl) {
    return {
      mode: 'uploaded_reference',
      hasReferenceImage: true,
      referenceImageUrl,
      framing,
      appearance,
    };
  }
  return {
    mode: 'original_procedural',
    hasReferenceImage: false,
    framing,
    appearance,
  };
}

/**
 * Redimensiona uma imagem enviada pelo usuário preservando proporção para uso seguro
 * em fichas, cache local e standees 2.5D no mapa.
 */
export async function prepareUploadedReferenceImage(file: File, maxDim = 768): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('A imagem deve ter no máximo 10 MB.');
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Conteúdo de imagem inválido.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Não foi possível decodificar a imagem.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const preserveAlpha = file.type === 'image/png' || file.type === 'image/webp';
        resolve(preserveAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Renderiza imagem enviada dentro de moldura de standee 2.5D ou medalhão circular,
 * aplicando zoom/deslocamento e gerando verso estilizado para evitar espelhamento estranho.
 */
export function renderFramedStandeeCanvas(
  img: HTMLImageElement,
  inputFraming: Partial<TokenFraming> | undefined,
  facing: 'front' | 'back',
  ringColor = '#d9933b',
): HTMLCanvasElement {
  const framing = clampTokenFraming(inputFraming);
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawMaskedImage = (targetCtx: CanvasRenderingContext2D) => {
    targetCtx.save();
    if (framing.shape === 'medallion') {
      targetCtx.beginPath();
      targetCtx.arc(w / 2, h * 0.44, w * 0.42, 0, Math.PI * 2);
      targetCtx.closePath();
      targetCtx.clip();
      // Fundo escuro no medalhão
      targetCtx.fillStyle = '#181210';
      targetCtx.fillRect(0, 0, w, h);
    } else {
      targetCtx.beginPath();
      targetCtx.roundRect(22, 24, w - 44, h - 48, 36);
      targetCtx.closePath();
      targetCtx.clip();
      targetCtx.fillStyle = '#14100f';
      targetCtx.fillRect(0, 0, w, h);
    }

    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const baseScale = framing.shape === 'medallion'
      ? Math.max((w * 0.88) / iw, (w * 0.88) / ih)
      : Math.max((w - 44) / iw, (h - 48) / ih);
    const drawW = iw * baseScale * framing.zoom;
    const drawH = ih * baseScale * framing.zoom;
    const cx = w / 2 + framing.offsetX * (w * 0.35);
    const cy = (framing.shape === 'medallion' ? h * 0.44 : h * 0.5) + framing.offsetY * (h * 0.3);

    if (facing === 'back') {
      targetCtx.translate(w, 0);
      targetCtx.scale(-1, 1);
      targetCtx.drawImage(img, w - cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.fillStyle = 'rgba(15, 10, 12, 0.62)';
      targetCtx.fillRect(0, 0, w, h);
    } else {
      targetCtx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    }
    targetCtx.restore();
  };

  drawMaskedImage(ctx);

  // Moldura de borda de acrílico / metal da miniatura
  ctx.save();
  ctx.lineWidth = framing.shape === 'medallion' ? 14 : 10;
  ctx.strokeStyle = framing.ringColor || ringColor;
  if (framing.shape === 'medallion') {
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.44, w * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    // Pedestal inferior para encaixar na base circular 3D
    ctx.fillStyle = '#181210';
    ctx.beginPath();
    ctx.roundRect(w * 0.28, h * 0.72, w * 0.44, h * 0.24, 14);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = framing.ringColor || ringColor;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(22, 24, w - 44, h - 48, 36);
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}
