import * as THREE from 'three';
import type { Character } from '@/types';
import {
  type CharacterAppearance,
  parseAppearanceFromDescription,
  parseVisualFromAttributes,
} from '@/lib/character-visuals';

export type StandeeArchetype =
  | 'investigador'
  | 'ocultista'
  | 'combatente'
  | 'medico'
  | 'sobrevivente'
  | 'guerreiro'
  | 'paladino'
  | 'ladino'
  | 'arqueiro'
  | 'mago'
  | 'barbaro'
  | 'engenheiro'
  | 'cultista_npc'
  | 'npc';

interface Palette {
  coat: string;
  coatShadow: string;
  inner: string;
  trim: string;
  skin: string;
  skinShadow: string;
  hair: string;
  eye: string;
  rimLight: string;
  propGlow: string;
  outline: string;
}

const MAX_STANDEE_CACHE = 48;
const standeeCache = new Map<string, THREE.CanvasTexture>();

function hashString(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function detectArchetype(character: Character): StandeeArchetype {
  const text = `${character.description || ''} ${character.name || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (character.is_npc) {
    if (/ocult|cult|brux|padre|ritual|sombra|espectro|monstro/.test(text)) return 'cultista_npc';
    if (/paladin/.test(text)) return 'paladino';
    if (/guerreir|guard/.test(text)) return 'guerreiro';
    if (/arqueir/.test(text)) return 'arqueiro';
    if (/mago/.test(text)) return 'mago';
    return 'npc';
  }
  if (/paladin/.test(text)) return 'paladino';
  if (/guerreir/.test(text)) return 'guerreiro';
  if (/barbar/.test(text)) return 'barbaro';
  if (/arqueir|cacador/.test(text)) return 'arqueiro';
  if (/ladin/.test(text)) return 'ladino';
  if (/mago|arcan/.test(text)) return 'mago';
  if (/engenh|tecnic/.test(text)) return 'engenheiro';
  if (/ocult|brux|ritual|esoter/.test(text)) return 'ocultista';
  if (/combat|soldad/.test(text)) return 'combatente';
  if (/medic|curand|doutor|alquim|enferm/.test(text)) return 'medico';
  if (/sobrev|vigia|explor|druida/.test(text)) return 'sobrevivente';
  return 'investigador';
}

function paletteFor(archetype: StandeeArchetype, seed: number): Palette {
  const hairPool = ['#231b19', '#38261d', '#1c212b', '#4d3728', '#5e4c3e', '#2d1c22'];
  const skinPool = ['#d6a98a', '#c39172', '#a87456', '#dfc0a7'];
  const unsignedSeed = seed >>> 0;
  const hair = hairPool[unsignedSeed % hairPool.length] ?? hairPool[0];
  const skin = skinPool[(unsignedSeed >>> 3) % skinPool.length] ?? skinPool[0];
  const skinShadow = '#8b5e47';

  switch (archetype) {
    case 'paladino':
      return {
        coat: '#b5aea0',
        coatShadow: '#665f54',
        inner: '#6e1c18',
        trim: '#e0ad53',
        skin,
        skinShadow,
        hair: '#dec895',
        eye: '#ffd882',
        rimLight: '#ffbe73',
        propGlow: '#ffcf6b',
        outline: '#120b09',
      };
    case 'guerreiro':
      return {
        coat: '#484e57',
        coatShadow: '#23272e',
        inner: '#541e1b',
        trim: '#c9974c',
        skin,
        skinShadow,
        hair,
        eye: '#d6a468',
        rimLight: '#e08d58',
        propGlow: '#ff944d',
        outline: '#0d0b0c',
      };
    case 'barbaro':
      return {
        coat: '#523424',
        coatShadow: '#2b1a12',
        inner: '#3a2b24',
        trim: '#b8854b',
        skin,
        skinShadow,
        hair: '#3d251b',
        eye: '#e68c4c',
        rimLight: '#e0824a',
        propGlow: '#ff7a33',
        outline: '#120a08',
      };
    case 'arqueiro':
      return {
        coat: '#284031',
        coatShadow: '#15241b',
        inner: '#473424',
        trim: '#b58d52',
        skin,
        skinShadow,
        hair: '#d4bd8c',
        eye: '#8cd49b',
        rimLight: '#8ab89c',
        propGlow: '#ffae52',
        outline: '#0b100d',
      };
    case 'ladino':
      return {
        coat: '#212229',
        coatShadow: '#111217',
        inner: '#452822',
        trim: '#9e6c45',
        skin,
        skinShadow,
        hair: '#1a1921',
        eye: '#c48358',
        rimLight: '#8894b3',
        propGlow: '#e87f43',
        outline: '#08080b',
      };
    case 'mago':
      return {
        coat: '#202042',
        coatShadow: '#111026',
        inner: '#382a59',
        trim: '#d6a754',
        skin,
        skinShadow,
        hair,
        eye: '#7ec8ff',
        rimLight: '#7ab3ff',
        propGlow: '#63b8ff',
        outline: '#090914',
      };
    case 'engenheiro':
      return {
        coat: '#423529',
        coatShadow: '#241c15',
        inner: '#242b33',
        trim: '#d49644',
        skin,
        skinShadow,
        hair,
        eye: '#7ad4e6',
        rimLight: '#78bdd1',
        propGlow: '#5ce0ff',
        outline: '#0f0c0a',
      };
    case 'ocultista':
      return {
        coat: '#2a1f3d',
        coatShadow: '#161024',
        inner: '#3f2852',
        trim: '#b38cff',
        skin,
        skinShadow,
        hair,
        eye: '#c69bff',
        rimLight: '#8b9dff',
        propGlow: '#9b6bff',
        outline: '#0d0b14',
      };
    case 'combatente':
      return {
        coat: '#422826',
        coatShadow: '#231314',
        inner: '#2a2e38',
        trim: '#c29258',
        skin,
        skinShadow,
        hair,
        eye: '#d6a468',
        rimLight: '#7fa1cc',
        propGlow: '#ff9e52',
        outline: '#100c0d',
      };
    case 'medico':
      return {
        coat: '#b8b2a4',
        coatShadow: '#6d6960',
        inner: '#253138',
        trim: '#60a68b',
        skin,
        skinShadow,
        hair,
        eye: '#7ec8b0',
        rimLight: '#8cb3c9',
        propGlow: '#5ce0a8',
        outline: '#101417',
      };
    case 'sobrevivente':
      return {
        coat: '#364333',
        coatShadow: '#1c241b',
        inner: '#4f3a29',
        trim: '#b8945e',
        skin,
        skinShadow,
        hair,
        eye: '#c9b37d',
        rimLight: '#85a3bf',
        propGlow: '#ff9d42',
        outline: '#0d110d',
      };
    case 'cultista_npc':
      return {
        coat: '#3b1924',
        coatShadow: '#1a0a10',
        inner: '#161218',
        trim: '#b55666',
        skin: '#b39589',
        skinShadow: '#6e524a',
        hair: '#17141a',
        eye: '#ff6978',
        rimLight: '#9174a8',
        propGlow: '#e34963',
        outline: '#0a070b',
      };
    case 'npc':
      return {
        coat: '#473a32',
        coatShadow: '#241c18',
        inner: '#302c2a',
        trim: '#9e835c',
        skin,
        skinShadow,
        hair,
        eye: '#d6b687',
        rimLight: '#7a95b3',
        propGlow: '#f2a452',
        outline: '#0e0b0a',
      };
    default:
      return {
        coat: '#223247',
        coatShadow: '#121b28',
        inner: '#362d2a',
        trim: '#c2995b',
        skin,
        skinShadow,
        hair,
        eye: '#87b8db',
        rimLight: '#7da5d4',
        propGlow: '#ffb45c',
        outline: '#0a0d14',
      };
  }
}

function applyAppearanceToPalette(base: Palette, appearance?: CharacterAppearance): Palette {
  if (!appearance) return base;
  return {
    ...base,
    skin: appearance.skinTone || base.skin,
    hair: appearance.hairColor || base.hair,
    eye: appearance.eyeColor || base.eye,
    coat: appearance.primaryColor || base.coat,
    trim: appearance.secondaryColor || base.trim,
  };
}

function drawCharacterLayer(
  ctx: CanvasRenderingContext2D,
  archetype: StandeeArchetype,
  palette: Palette,
  seed: number,
  w: number,
  h: number,
  appearance?: CharacterAppearance,
) {
  const cx = w * 0.5;
  const stroke = (width = 7) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = palette.outline;
    ctx.stroke();
  };

  // Sombra de pé na base do standee
  ctx.save();
  const baseShadow = ctx.createRadialGradient(cx, h * 0.94, 10, cx, h * 0.94, 110);
  baseShadow.addColorStop(0, 'rgba(0,0,0,0.65)');
  baseShadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = baseShadow;
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.94, 110, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cabelo de trás / capa de fundo (para dar silhueta de standee rica)
  if (archetype === 'ocultista' || archetype === 'cultista_npc' || archetype === 'sobrevivente') {
    ctx.beginPath();
    ctx.moveTo(cx - 88, h * 0.28);
    ctx.quadraticCurveTo(cx - 142, h * 0.54, cx - 126, h * 0.87);
    ctx.quadraticCurveTo(cx, h * 0.92, cx + 132, h * 0.86);
    ctx.quadraticCurveTo(cx + 144, h * 0.52, cx + 88, h * 0.28);
    ctx.closePath();
    ctx.fillStyle = palette.coatShadow;
    ctx.fill();
    stroke(8);
  } else if (seed % 2 === 1) {
    // Cabelo longo atrás dos ombros
    ctx.beginPath();
    ctx.moveTo(cx - 56, h * 0.14);
    ctx.quadraticCurveTo(cx - 88, h * 0.26, cx - 72, h * 0.38);
    ctx.lineTo(cx + 72, h * 0.38);
    ctx.quadraticCurveTo(cx + 88, h * 0.26, cx + 56, h * 0.14);
    ctx.closePath();
    ctx.fillStyle = palette.hair;
    ctx.fill();
    stroke(7);
  }

  // Pernas e botas detalhadas
  for (const side of [-1, 1]) {
    const legX = cx + side * 34;
    ctx.beginPath();
    ctx.moveTo(legX - 24, h * 0.57);
    ctx.lineTo(legX - 28, h * 0.82);
    ctx.lineTo(legX - 34, h * 0.93);
    ctx.quadraticCurveTo(legX + side * 12, h * 0.955, legX + 30, h * 0.925);
    ctx.lineTo(legX + 24, h * 0.81);
    ctx.lineTo(legX + 25, h * 0.57);
    ctx.closePath();
    const legGrad = ctx.createLinearGradient(legX - 30, h * 0.6, legX + 30, h * 0.94);
    legGrad.addColorStop(0, '#232833');
    legGrad.addColorStop(0.6, '#1a1e26');
    legGrad.addColorStop(1, '#101218');
    ctx.fillStyle = legGrad;
    ctx.fill();
    stroke(7);

    // Cano e fivela da bota
    ctx.beginPath();
    ctx.moveTo(legX - 26, h * 0.77);
    ctx.lineTo(legX + 24, h * 0.77);
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Sobretudo / Casaco principal com movimento assimétrico
  ctx.beginPath();
  ctx.moveTo(cx - 72, h * 0.305);
  ctx.quadraticCurveTo(cx - 102, h * 0.34, cx - 106, h * 0.52);
  ctx.quadraticCurveTo(cx - 118, h * 0.71, cx - 104, h * 0.855);
  ctx.quadraticCurveTo(cx - 46, h * 0.88, cx - 10, h * 0.845);
  ctx.lineTo(cx, h * 0.66);
  ctx.lineTo(cx + 12, h * 0.85);
  ctx.quadraticCurveTo(cx + 55, h * 0.885, cx + 108, h * 0.84);
  ctx.quadraticCurveTo(cx + 116, h * 0.66, cx + 104, h * 0.49);
  ctx.quadraticCurveTo(cx + 102, h * 0.33, cx + 72, h * 0.305);
  ctx.closePath();

  const coatGrad = ctx.createLinearGradient(cx - 110, h * 0.3, cx + 110, h * 0.86);
  coatGrad.addColorStop(0, palette.coat);
  coatGrad.addColorStop(0.55, palette.coat);
  coatGrad.addColorStop(1, palette.coatShadow);
  ctx.fillStyle = coatGrad;
  ctx.fill();
  stroke(8);

  // Colete / camisa interna
  ctx.beginPath();
  ctx.moveTo(cx - 38, h * 0.31);
  ctx.lineTo(cx + 38, h * 0.31);
  ctx.lineTo(cx + 26, h * 0.59);
  ctx.lineTo(cx - 26, h * 0.59);
  ctx.closePath();
  ctx.fillStyle = palette.inner;
  ctx.fill();
  stroke(5);

  // Gravata / pingente / estola no peito
  if (archetype === 'investigador' || archetype === 'medico') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, h * 0.32);
    ctx.lineTo(cx + 9, h * 0.32);
    ctx.lineTo(cx + 6, h * 0.48);
    ctx.lineTo(cx, h * 0.52);
    ctx.lineTo(cx - 6, h * 0.48);
    ctx.closePath();
    ctx.fillStyle = archetype === 'investigador' ? '#7a2c35' : palette.trim;
    ctx.fill();
    stroke(4);
  } else if (archetype === 'ocultista' || archetype === 'cultista_npc') {
    // Estola com sigilos
    ctx.beginPath();
    ctx.moveTo(cx - 34, h * 0.31);
    ctx.lineTo(cx - 14, h * 0.31);
    ctx.lineTo(cx - 12, h * 0.66);
    ctx.lineTo(cx - 36, h * 0.66);
    ctx.closePath();
    ctx.moveTo(cx + 14, h * 0.31);
    ctx.lineTo(cx + 34, h * 0.31);
    ctx.lineTo(cx + 36, h * 0.66);
    ctx.lineTo(cx + 12, h * 0.66);
    ctx.closePath();
    ctx.fillStyle = palette.trim;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    stroke(4);
  } else if (archetype === 'combatente') {
    // Bandoleira diagonal
    ctx.beginPath();
    ctx.moveTo(cx - 62, h * 0.31);
    ctx.lineTo(cx - 42, h * 0.30);
    ctx.lineTo(cx + 56, h * 0.56);
    ctx.lineTo(cx + 42, h * 0.58);
    ctx.closePath();
    ctx.fillStyle = '#5c412c';
    ctx.fill();
    stroke(4);
  }

  // Gola levantada e lapelas
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 20, h * 0.295);
    ctx.lineTo(cx + side * 62, h * 0.28);
    ctx.lineTo(cx + side * 48, h * 0.43);
    ctx.lineTo(cx + side * 18, h * 0.40);
    ctx.closePath();
    ctx.fillStyle = palette.coatShadow;
    ctx.fill();
    stroke(5);
  }

  // Dobras do casaco + cinturão + fivela
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 4;
  for (const offset of [-54, -28, 34, 62]) {
    ctx.beginPath();
    ctx.moveTo(cx + offset * 0.85, h * 0.60);
    ctx.quadraticCurveTo(cx + offset * 1.15, h * 0.72, cx + offset * 1.25, h * 0.84);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(cx - 64, h * 0.545, 128, 22, 6);
  ctx.fillStyle = '#241b16';
  ctx.fill();
  stroke(5);

  ctx.beginPath();
  ctx.roundRect(cx - 17, h * 0.54, 34, 30, 5);
  ctx.fillStyle = palette.trim;
  ctx.fill();
  stroke(4);

  // Braço esquerdo (segurando item/lanterna/grimório/tocha)
  ctx.beginPath();
  ctx.moveTo(cx - 72, h * 0.32);
  ctx.quadraticCurveTo(cx - 122, h * 0.40, cx - 134, h * 0.51);
  ctx.lineTo(cx - 102, h * 0.56);
  ctx.quadraticCurveTo(cx - 94, h * 0.47, cx - 64, h * 0.43);
  ctx.closePath();
  ctx.fillStyle = palette.coat;
  ctx.fill();
  stroke(7);

  // Mão esquerda + equipamento característico
  ctx.beginPath();
  ctx.arc(cx - 124, h * 0.53, 18, 0, Math.PI * 2);
  ctx.fillStyle = palette.skin;
  ctx.fill();
  stroke(5);

  // Braço direito
  ctx.beginPath();
  ctx.moveTo(cx + 72, h * 0.32);
  ctx.quadraticCurveTo(cx + 124, h * 0.42, cx + 114, h * 0.60);
  ctx.lineTo(cx + 88, h * 0.61);
  ctx.quadraticCurveTo(cx + 94, h * 0.48, cx + 64, h * 0.43);
  ctx.closePath();
  ctx.fillStyle = palette.coat;
  ctx.fill();
  stroke(7);

  ctx.beginPath();
  ctx.arc(cx + 101, h * 0.615, 17, 0, Math.PI * 2);
  ctx.fillStyle = palette.skin;
  ctx.fill();
  stroke(5);

  // Acessório iluminado por arquétipo
  const propX = cx - 144;
  const propY = h * 0.58;
  ctx.save();
  const aura = ctx.createRadialGradient(propX, propY, 6, propX, propY, 85);
  aura.addColorStop(0, `${palette.propGlow}aa`);
  aura.addColorStop(0.5, `${palette.propGlow}33`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(propX, propY, 85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const isArmored = archetype === 'paladino' || archetype === 'guerreiro' || archetype === 'combatente' || archetype === 'barbaro';
  const isStaff = archetype === 'ocultista' || archetype === 'cultista_npc' || archetype === 'mago';
  const isBlade = archetype === 'combatente' || archetype === 'guerreiro' || archetype === 'paladino' || archetype === 'barbaro' || archetype === 'ladino';
  const isBow = archetype === 'arqueiro' || archetype === 'sobrevivente';

  if (isStaff) {
    // Grimório aberto / símbolo arcano
    ctx.beginPath();
    ctx.moveTo(propX - 32, propY - 12);
    ctx.lineTo(propX, propY - 4);
    ctx.lineTo(propX + 32, propY - 14);
    ctx.lineTo(propX + 26, propY + 26);
    ctx.lineTo(propX, propY + 34);
    ctx.lineTo(propX - 28, propY + 24);
    ctx.closePath();
    ctx.fillStyle = '#3c2920';
    ctx.fill();
    stroke(5);

    ctx.beginPath();
    ctx.arc(propX, propY - 28, 16, 0, Math.PI * 2);
    ctx.strokeStyle = palette.propGlow;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (isBlade) {
    // Lâmina/espada longa ou machado apoiado no ombro direito
    ctx.beginPath();
    ctx.moveTo(cx + 104, h * 0.62);
    ctx.lineTo(cx + 152, h * 0.14);
    ctx.lineTo(cx + 168, h * 0.12);
    ctx.lineTo(cx + 124, h * 0.63);
    ctx.closePath();
    ctx.fillStyle = isArmored ? '#b4bcc7' : '#8b95a3';
    ctx.fill();
    stroke(5);
    ctx.beginPath();
    ctx.moveTo(cx + 82, h * 0.59);
    ctx.lineTo(cx + 132, h * 0.64);
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 10;
    ctx.stroke();
  } else if (isBow) {
    // Arco longo na mão esquerda
    ctx.beginPath();
    ctx.arc(propX + 12, propY - 15, 72, Math.PI * 0.65, Math.PI * 1.45);
    ctx.strokeStyle = '#6b472b';
    ctx.lineWidth = 8;
    ctx.stroke();
  } else {
    // Lanterna / frasco / tocha pendente na mão esquerda
    ctx.beginPath();
    ctx.roundRect(propX - 18, propY - 6, 36, 48, 8);
    ctx.fillStyle = '#252a30';
    ctx.fill();
    stroke(5);
    ctx.beginPath();
    ctx.roundRect(propX - 11, propY + 4, 22, 28, 4);
    ctx.fillStyle = palette.propGlow;
    ctx.fill();
  }

  // Pescoço e sombra do queixo
  ctx.beginPath();
  ctx.roundRect(cx - 20, h * 0.24, 40, 56, 12);
  ctx.fillStyle = palette.skinShadow;
  ctx.fill();
  stroke(6);

  // Rosto estilizado (queixo angular estilo Ordem Paranormal)
  ctx.beginPath();
  ctx.moveTo(cx - 46, h * 0.16);
  ctx.quadraticCurveTo(cx - 48, h * 0.23, cx - 34, h * 0.265);
  ctx.quadraticCurveTo(cx, h * 0.30, cx + 34, h * 0.265);
  ctx.quadraticCurveTo(cx + 48, h * 0.23, cx + 46, h * 0.16);
  ctx.quadraticCurveTo(cx + 46, h * 0.10, cx, h * 0.10);
  ctx.quadraticCurveTo(cx - 46, h * 0.10, cx - 46, h * 0.16);
  ctx.closePath();
  const faceGrad = ctx.createLinearGradient(cx - 46, h * 0.14, cx + 46, h * 0.27);
  faceGrad.addColorStop(0, palette.skin);
  faceGrad.addColorStop(0.7, palette.skin);
  faceGrad.addColorStop(1, palette.skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.fill();
  stroke(6);

  // Capuz misterioso para cultista/sobrevivente ou NPC sombrio
  const hooded = archetype === 'cultista_npc' || (archetype === 'npc' && seed % 2 === 0);
  if (hooded) {
    ctx.beginPath();
    ctx.moveTo(cx - 58, h * 0.23);
    ctx.quadraticCurveTo(cx - 66, h * 0.08, cx, h * 0.055);
    ctx.quadraticCurveTo(cx + 66, h * 0.08, cx + 58, h * 0.23);
    ctx.quadraticCurveTo(cx, h * 0.13, cx - 58, h * 0.23);
    ctx.closePath();
    ctx.fillStyle = palette.coatShadow;
    ctx.fill();
    stroke(7);

    // Sombra profunda nos olhos sob o capuz
    ctx.fillStyle = 'rgba(8,6,12,0.58)';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.185, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Olhos expressivos, sobrancelhas, nariz e boca
  for (const side of [-1, 1]) {
    const ex = cx + side * 19;
    const ey = h * 0.195;

    ctx.beginPath();
    ctx.ellipse(ex, ey, 9.5, 6.5, side * -0.08, 0, Math.PI * 2);
    ctx.fillStyle = archetype === 'cultista_npc' ? palette.eye : '#f0ebe3';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = palette.outline;
    ctx.stroke();

    if (archetype !== 'cultista_npc') {
      ctx.beginPath();
      ctx.arc(ex + side * 1, ey, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = palette.eye;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + side * 1, ey, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#0d0f14';
      ctx.fill();
    }

    // Ponto de luz nos olhos
    ctx.beginPath();
    ctx.arc(ex - 2, ey - 1.5, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Sobrancelha expressiva
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey - 11);
    ctx.quadraticCurveTo(ex, ey - 14 + side * 1.5, ex + 11, ey - 10);
    ctx.strokeStyle = palette.hair;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Nariz com sombra angular
  ctx.beginPath();
  ctx.moveTo(cx + 2, h * 0.195);
  ctx.lineTo(cx + 5, h * 0.232);
  ctx.lineTo(cx - 3, h * 0.236);
  ctx.strokeStyle = palette.skinShadow;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Boca séria
  ctx.beginPath();
  ctx.moveTo(cx - 11, h * 0.258);
  ctx.quadraticCurveTo(cx, h * 0.254, cx + 11, h * 0.259);
  ctx.strokeStyle = '#5c3932';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Orelhas élficas / chifres tiefling
  if (appearance?.species === 'elfo' || appearance?.species === 'meio-elfo') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 44, h * 0.18);
      ctx.lineTo(cx + side * 72, h * 0.155);
      ctx.lineTo(cx + side * 46, h * 0.21);
      ctx.closePath();
      ctx.fillStyle = palette.skin;
      ctx.fill();
      stroke(4);
    }
  } else if (appearance?.species === 'tiefling') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 28, h * 0.11);
      ctx.quadraticCurveTo(cx + side * 58, h * 0.06, cx + side * 48, h * 0.025);
      ctx.lineTo(cx + side * 36, h * 0.085);
      ctx.closePath();
      ctx.fillStyle = '#3a2224';
      ctx.fill();
      stroke(4);
    }
  }

  // Barba / cicatriz / óculos / tapa-olho
  const traits = appearance?.specialTraits || [];
  if (traits.includes('barba')) {
    ctx.beginPath();
    ctx.moveTo(cx - 38, h * 0.235);
    ctx.quadraticCurveTo(cx, h * 0.34, cx + 38, h * 0.235);
    ctx.quadraticCurveTo(cx, h * 0.265, cx - 38, h * 0.235);
    ctx.closePath();
    ctx.fillStyle = palette.hair;
    ctx.fill();
    stroke(4);
  }
  if (traits.includes('cicatriz')) {
    ctx.beginPath();
    ctx.moveTo(cx + 12, h * 0.165);
    ctx.lineTo(cx + 28, h * 0.235);
    ctx.strokeStyle = '#7a2c2c';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (traits.includes('oculos')) {
    ctx.strokeStyle = '#d9b56c';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 31, h * 0.183, 24, 15);
    ctx.strokeRect(cx + 7, h * 0.183, 24, 15);
    ctx.beginPath();
    ctx.moveTo(cx - 7, h * 0.19);
    ctx.lineTo(cx + 7, h * 0.19);
    ctx.stroke();
  }
  if (traits.includes('tapa_olho')) {
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(cx - 19, h * 0.195, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 44, h * 0.16);
    ctx.lineTo(cx + 42, h * 0.215);
    ctx.strokeStyle = '#181414';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Cabelo estilizado em camadas (se não estiver totalmente encapuzado)
  const hairStyle = appearance?.hairStyle || 'medio';
  const showHood = hooded || traits.includes('capuz');
  if (!showHood && hairStyle !== 'careca') {
    if (hairStyle === 'longo') {
      ctx.beginPath();
      ctx.moveTo(cx - 56, h * 0.16);
      ctx.quadraticCurveTo(cx - 76, h * 0.34, cx - 54, h * 0.42);
      ctx.lineTo(cx + 54, h * 0.42);
      ctx.quadraticCurveTo(cx + 76, h * 0.34, cx + 56, h * 0.16);
      ctx.closePath();
      ctx.fillStyle = palette.hair;
      ctx.fill();
      stroke(5);
    }
    ctx.beginPath();
    ctx.moveTo(cx - 53, h * 0.19);
    ctx.quadraticCurveTo(cx - 60, h * 0.08, cx - 10, h * 0.068);
    ctx.quadraticCurveTo(cx + 52, h * 0.072, cx + 54, h * 0.18);
    ctx.lineTo(cx + 42, h * 0.155);
    ctx.lineTo(cx + 28, h * 0.185);
    ctx.lineTo(cx + 12, h * 0.145);
    ctx.lineTo(cx - 2, h * 0.19);
    ctx.lineTo(cx - 19, h * 0.148);
    ctx.lineTo(cx - 36, h * 0.18);
    ctx.closePath();
    ctx.fillStyle = palette.hair;
    ctx.fill();
    stroke(hairStyle === 'raspado' ? 3 : 6);

    // Reflexo sutil no cabelo
    ctx.beginPath();
    ctx.moveTo(cx - 26, h * 0.105);
    ctx.quadraticCurveTo(cx, h * 0.09, cx + 26, h * 0.108);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  if (traits.includes('chapeu')) {
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.115, 76, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = palette.coatShadow;
    ctx.fill();
    stroke(5);
    ctx.beginPath();
    ctx.roundRect(cx - 42, h * 0.045, 84, 52, 12);
    ctx.fillStyle = palette.coat;
    ctx.fill();
    stroke(5);
  }

  if (traits.includes('aura')) {
    ctx.save();
    ctx.strokeStyle = palette.propGlow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, h * 0.24, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Rim light lateral para destacar do fundo escuro do diorama
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const rim = ctx.createLinearGradient(cx + 60, 0, cx + 130, 0);
  rim.addColorStop(0, 'rgba(130,170,220,0)');
  rim.addColorStop(1, `${palette.rimLight}55`);
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawCharacterBackLayer(
  ctx: CanvasRenderingContext2D,
  archetype: StandeeArchetype,
  palette: Palette,
  seed: number,
  w: number,
  h: number,
  appearance?: CharacterAppearance,
) {
  const cx = w * 0.5;
  const stroke = (width = 7) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = palette.outline;
    ctx.stroke();
  };

  // Sombra de pé na base
  ctx.save();
  const baseShadow = ctx.createRadialGradient(cx, h * 0.94, 10, cx, h * 0.94, 110);
  baseShadow.addColorStop(0, 'rgba(0,0,0,0.65)');
  baseShadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = baseShadow;
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.94, 110, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pernas e solas/calcanhares das botas vistas por trás
  for (const side of [-1, 1]) {
    const legX = cx + side * 34;
    ctx.beginPath();
    ctx.moveTo(legX - 24, h * 0.58);
    ctx.lineTo(legX - 27, h * 0.925);
    ctx.quadraticCurveTo(legX, h * 0.95, legX + 26, h * 0.925);
    ctx.lineTo(legX + 24, h * 0.58);
    ctx.closePath();
    const legGrad = ctx.createLinearGradient(legX - 25, h * 0.6, legX + 25, h * 0.94);
    legGrad.addColorStop(0, '#1f242e');
    legGrad.addColorStop(1, '#0e1015');
    ctx.fillStyle = legGrad;
    ctx.fill();
    stroke(7);
  }

  // Costas do sobretudo / capa (cobre ombros e cintura)
  ctx.beginPath();
  ctx.moveTo(cx - 74, h * 0.305);
  ctx.quadraticCurveTo(cx - 106, h * 0.35, cx - 114, h * 0.55);
  ctx.quadraticCurveTo(cx - 122, h * 0.75, cx - 106, h * 0.87);
  ctx.quadraticCurveTo(cx, h * 0.90, cx + 106, h * 0.87);
  ctx.quadraticCurveTo(cx + 122, h * 0.75, cx + 114, h * 0.55);
  ctx.quadraticCurveTo(cx + 106, h * 0.35, cx + 74, h * 0.305);
  ctx.closePath();
  const coatGrad = ctx.createLinearGradient(cx - 110, h * 0.3, cx + 110, h * 0.88);
  coatGrad.addColorStop(0, palette.coat);
  coatGrad.addColorStop(0.65, palette.coatShadow);
  coatGrad.addColorStop(1, palette.coatShadow);
  ctx.fillStyle = coatGrad;
  ctx.fill();
  stroke(8);

  // Costura central das costas, pala dos ombros e dobras
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.31);
  ctx.lineTo(cx, h * 0.86);
  ctx.moveTo(cx - 66, h * 0.37);
  ctx.quadraticCurveTo(cx, h * 0.41, cx + 66, h * 0.37);
  ctx.stroke();

  for (const offset of [-54, -26, 26, 54]) {
    ctx.beginPath();
    ctx.moveTo(cx + offset * 0.8, h * 0.59);
    ctx.quadraticCurveTo(cx + offset * 1.1, h * 0.73, cx + offset * 1.25, h * 0.86);
    ctx.stroke();
  }

  // Cinto visto por trás
  ctx.beginPath();
  ctx.roundRect(cx - 68, h * 0.545, 136, 20, 6);
  ctx.fillStyle = '#211915';
  ctx.fill();
  stroke(5);

  // Braços vistos de costas (espelhados em X para bater com a frente)
  ctx.beginPath();
  ctx.moveTo(cx + 72, h * 0.32);
  ctx.quadraticCurveTo(cx + 122, h * 0.40, cx + 130, h * 0.52);
  ctx.lineTo(cx + 102, h * 0.57);
  ctx.quadraticCurveTo(cx + 94, h * 0.47, cx + 64, h * 0.43);
  ctx.closePath();
  ctx.fillStyle = palette.coat;
  ctx.fill();
  stroke(7);

  ctx.beginPath();
  ctx.moveTo(cx - 72, h * 0.32);
  ctx.quadraticCurveTo(cx - 122, h * 0.42, cx - 112, h * 0.60);
  ctx.lineTo(cx - 86, h * 0.61);
  ctx.quadraticCurveTo(cx - 92, h * 0.48, cx - 64, h * 0.43);
  ctx.closePath();
  ctx.fillStyle = palette.coat;
  ctx.fill();
  stroke(7);

  // Equipamento nas costas por arquétipo
  if (archetype === 'combatente' || archetype === 'guerreiro' || archetype === 'paladino' || archetype === 'barbaro') {
    // Bainha / espada longa nas costas
    ctx.beginPath();
    ctx.moveTo(cx - 84, h * 0.14);
    ctx.lineTo(cx - 66, h * 0.13);
    ctx.lineTo(cx + 68, h * 0.68);
    ctx.lineTo(cx + 52, h * 0.70);
    ctx.closePath();
    ctx.fillStyle = '#3a2b22';
    ctx.fill();
    stroke(5);
    if (archetype === 'paladino' || archetype === 'guerreiro') {
      ctx.beginPath();
      ctx.arc(cx - 8, h * 0.48, 42, 0, Math.PI * 2);
      ctx.fillStyle = palette.coatShadow;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = palette.trim;
      ctx.stroke();
    }
  } else if (archetype === 'arqueiro' || archetype === 'sobrevivente') {
    // Aljava com flechas nas costas
    ctx.beginPath();
    ctx.roundRect(cx - 24, h * 0.34, 48, 96, 10);
    ctx.fillStyle = '#4a3120';
    ctx.fill();
    stroke(5);
  } else if (archetype === 'ocultista' || archetype === 'cultista_npc' || archetype === 'mago') {
    // Sigilo arcano brilhante nas costas do manto
    ctx.beginPath();
    ctx.arc(cx, h * 0.45, 28, 0, Math.PI * 2);
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.41);
    ctx.lineTo(cx - 22, h * 0.48);
    ctx.lineTo(cx + 22, h * 0.48);
    ctx.closePath();
    ctx.stroke();
  } else {
    // Mochila / bolsa de viagem nas costas
    ctx.beginPath();
    ctx.roundRect(cx - 44, h * 0.34, 88, 108, 14);
    ctx.fillStyle = '#3b2d23';
    ctx.fill();
    stroke(6);
    ctx.beginPath();
    ctx.roundRect(cx - 44, h * 0.34, 88, 34, 10);
    ctx.fillStyle = '#4c3a2d';
    ctx.fill();
    stroke(5);
  }

  // Gola alta vista por trás
  ctx.beginPath();
  ctx.moveTo(cx - 50, h * 0.31);
  ctx.lineTo(cx - 58, h * 0.255);
  ctx.quadraticCurveTo(cx, h * 0.235, cx + 58, h * 0.255);
  ctx.lineTo(cx + 50, h * 0.31);
  ctx.closePath();
  ctx.fillStyle = palette.coatShadow;
  ctx.fill();
  stroke(5);

  // Nuca + cabeça/cabelo/capuz vistos por trás
  ctx.beginPath();
  ctx.roundRect(cx - 20, h * 0.23, 40, 38, 10);
  ctx.fillStyle = palette.skinShadow;
  ctx.fill();
  stroke(5);

  const hooded = archetype === 'cultista_npc' || archetype === 'ocultista' || archetype === 'ladino' || archetype === 'mago' || (archetype === 'npc' && seed % 2 === 0);
  const hairStyleBack = appearance?.hairStyle || (seed % 2 === 1 ? 'longo' : 'curto');
  const showHoodBack = hooded || appearance?.specialTraits?.includes('capuz');
  if (showHoodBack) {
    ctx.beginPath();
    ctx.moveTo(cx - 58, h * 0.28);
    ctx.quadraticCurveTo(cx - 66, h * 0.08, cx, h * 0.055);
    ctx.quadraticCurveTo(cx + 66, h * 0.08, cx + 58, h * 0.28);
    ctx.quadraticCurveTo(cx, h * 0.31, cx - 58, h * 0.28);
    ctx.closePath();
    ctx.fillStyle = palette.coatShadow;
    ctx.fill();
    stroke(7);
  } else if (hairStyleBack !== 'careca') {
    const longHair = hairStyleBack === 'longo';
    ctx.beginPath();
    ctx.moveTo(cx - 52, h * 0.16);
    ctx.quadraticCurveTo(cx - 58, h * 0.065, cx, h * 0.062);
    ctx.quadraticCurveTo(cx + 58, h * 0.065, cx + 52, h * 0.16);
    if (longHair) {
      ctx.quadraticCurveTo(cx + 76, h * 0.30, cx + 62, h * 0.39);
      ctx.lineTo(cx - 62, h * 0.39);
      ctx.quadraticCurveTo(cx - 76, h * 0.30, cx - 52, h * 0.16);
    } else {
      ctx.quadraticCurveTo(cx + 50, h * 0.25, cx + 26, h * 0.265);
      ctx.lineTo(cx - 26, h * 0.265);
      ctx.quadraticCurveTo(cx - 50, h * 0.25, cx - 52, h * 0.16);
    }
    ctx.closePath();
    ctx.fillStyle = palette.hair;
    ctx.fill();
    stroke(7);

    // Reflexo sutil na parte de trás do cabelo
    ctx.beginPath();
    ctx.moveTo(cx - 28, h * 0.11);
    ctx.quadraticCurveTo(cx, h * 0.095, cx + 28, h * 0.11);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Rim light do lado oposto (espelhado)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const rim = ctx.createLinearGradient(cx - 130, 0, cx - 60, 0);
  rim.addColorStop(0, `${palette.rimLight}55`);
  rim.addColorStop(1, 'rgba(130,170,220,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function resolveCharacterStandeeContext(character: Character) {
  const archetype = detectArchetype(character);
  const visual = parseVisualFromAttributes(character.attributes);
  const appearance = visual?.appearance ?? parseAppearanceFromDescription(character.description || '', character.name || '');
  const visualHash = hashString(JSON.stringify(appearance));
  const seed = hashString(`${character.id}|${character.name}|${archetype}|${character.description || ''}|${visualHash}`);
  const palette = applyAppearanceToPalette(paletteFor(archetype, seed), appearance);
  return { archetype, appearance, seed, palette, visualHash };
}

export function renderOriginalPortraitDataUrl(character: Character): string | null {
  if (typeof document === 'undefined') return null;
  const width = 512;
  const height = 768;
  const artCanvas = document.createElement('canvas');
  artCanvas.width = width;
  artCanvas.height = height;
  const artCtx = artCanvas.getContext('2d');
  if (!artCtx) return null;

  const { archetype, appearance, seed, palette } = resolveCharacterStandeeContext(character);
  drawCharacterLayer(artCtx, archetype, palette, seed, width, height, appearance);

  const portraitCanvas = document.createElement('canvas');
  portraitCanvas.width = 256;
  portraitCanvas.height = 256;
  const pCtx = portraitCanvas.getContext('2d');
  if (!pCtx) return null;
  pCtx.fillStyle = '#140c09';
  pCtx.fillRect(0, 0, 256, 256);
  pCtx.drawImage(artCanvas, 72, 18, 368, 368, 0, 0, 256, 256);
  return portraitCanvas.toDataURL('image/png');
}

export function getStandeeTexture(character: Character, facing: 'front' | 'back' = 'front'): THREE.CanvasTexture {
  const { archetype, appearance, seed, palette, visualHash } = resolveCharacterStandeeContext(character);
  const cacheKey = `${archetype}|${seed}|${visualHash}|${facing}`;
  const cached = standeeCache.get(cacheKey);
  if (cached) return cached;

  if (standeeCache.size >= MAX_STANDEE_CACHE) {
    const oldestKey = standeeCache.keys().next().value as string | undefined;
    const oldest = oldestKey ? standeeCache.get(oldestKey) : undefined;
    if (oldest) {
      oldest.dispose();
      standeeCache.delete(oldestKey!);
    }
  }

  const width = 512;
  const height = 768;

  // Camada 1: desenha o personagem em canvas auxiliar
  const artCanvas = document.createElement('canvas');
  artCanvas.width = width;
  artCanvas.height = height;
  const artCtx = artCanvas.getContext('2d')!;
  if (facing === 'back') {
    drawCharacterBackLayer(artCtx, archetype, palette, seed, width, height, appearance);
  } else {
    drawCharacterLayer(artCtx, archetype, palette, seed, width, height, appearance);
  }

  // Camada 2: cria uma borda fina de recorte de standee acrílico/cartão ao redor da silhueta
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = width;
  finalCanvas.height = height;
  const ctx = finalCanvas.getContext('2d')!;

  const borderOffsets = [
    [-4, 0], [4, 0], [0, -4], [0, 4],
    [-3, -3], [3, -3], [-3, 3], [3, 3],
  ];
  for (const [ox, oy] of borderOffsets) {
    ctx.drawImage(artCanvas, ox, oy);
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ddd3c0';
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(artCanvas, 0, 0);

  const texture = new THREE.CanvasTexture(finalCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  standeeCache.set(cacheKey, texture);
  return texture;
}
