import { describe, expect, it } from 'vitest';
import {
  buildMasterPrompt,
  createSoloCampaign,
  createSoloMessage,
  getChapterToSummarize,
  parseMasterTurn,
} from './solo-engine';

function campaignWithMessages(count: number) {
  const campaign = createSoloCampaign();
  for (let index = campaign.messages.length; index < count; index++) {
    campaign.messages.push(createSoloMessage(index % 2 ? 'user' : 'master', `Evento numerado ${index}: Helena guardou a chave de cobre na capela.`));
  }
  return campaign;
}

describe('solo-engine', () => {
  it('aceita os dados pedidos pelo Mestre, inclusive d9, d10, d12 e d100', () => {
    for (const diceType of ['d9', 'd10', 'd12', 'd100']) {
      const turn = parseMasterTurn(JSON.stringify({ narrative: 'Teste', roll: { diceType, quantity: 1, modifier: 0, reason: 'teste' } }));
      expect(turn.roll?.diceType).toBe(diceType);
    }
    expect(parseMasterTurn(JSON.stringify({ narrative: 'x', roll: { diceType: 'd1' } })).roll).toBeNull();
    expect(parseMasterTurn(JSON.stringify({ narrative: 'x', roll: { diceType: 'd1001' } })).roll).toBeNull();
  });

  it('mantém fatos fixados ao atualizar uma memória', () => {
    const turn = parseMasterTurn(JSON.stringify({
      narrative: 'Helena retorna.',
      memories: [{ kind: 'npc', key: 'helena', value: 'Helena é irmã do investigador.', pinned: true }],
    }));
    expect(turn.memories[0]).toMatchObject({ key: 'helena', pinned: true });
  });

  it('cria capítulos apenas para blocos antigos completos', () => {
    const campaign = campaignWithMessages(33);
    const chapter = getChapterToSummarize(campaign);
    expect(chapter).not.toBeNull();
    expect(chapter?.messages).toHaveLength(24);
    campaign.chapters.push({
      id: 'chapter-1', title: 'Capítulo 1', summary: 'Resumo',
      startSequence: chapter!.startSequence, endSequence: chapter!.endSequence, createdAt: new Date().toISOString(),
    });
    expect(getChapterToSummarize(campaign)).toBeNull();
  });

  it('recupera eventos antigos semanticamente fornecidos sem explodir o prompt', () => {
    const campaign = campaignWithMessages(240);
    campaign.memories = Array.from({ length: 160 }, (_, index) => ({
      id: `memory-${index}`, kind: 'fact', key: `fato-${index}`,
      value: `Fato permanente ${index}: ${'detalhe '.repeat(70)}`,
      pinned: index === 0, updatedAt: new Date().toISOString(),
    }));
    campaign.chapters = Array.from({ length: 12 }, (_, index) => ({
      id: `chapter-${index}`, title: `Capítulo ${index + 1}`,
      summary: `Resumo ${index}: ${'história '.repeat(250)}`,
      startSequence: index * 20, endSequence: index * 20 + 19, createdAt: new Date().toISOString(),
    }));
    const oldMessage = createSoloMessage('master', 'A verdade sobre o medalhão de Helena foi revelada no sótão.');
    const prompt = buildMasterPrompt(campaign, 'O que Helena escondeu?', [oldMessage]);
    expect(prompt).toContain('medalhão de Helena');
    expect(prompt).toContain('O que Helena escondeu?');
    expect(prompt.length).toBeLessThan(50_000);
  });

  it('adapta automaticamente campanhas modernas (ex.: Resident Evil) sem impor era medieval ou tavernas', () => {
    const campaign = createSoloCampaign();
    // Mesmo que o usuário estivesse numa campanha antiga com preset medieval padrão
    campaign.character.rpgSetting = 'dark_fantasy';
    campaign.character.name = 'Andarilho';
    campaign.character.inventory = ['Espada Longa', 'Escudo de Aço', 'Cantil'];

    const prompt = buildMasterPrompt(campaign, 'contexto de resident evil, comecei no meio da cidade');
    expect(prompt).toContain('Resident Evil');
    expect(prompt).toContain('PROIBIDO tavernas');
    expect(prompt).not.toContain('Não introduza tecnologia moderna');
    expect(prompt).not.toContain('Espada Longa');
  });
});
