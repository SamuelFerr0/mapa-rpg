import type { RpgSettingId } from '@/lib/rpg-system';
import type { SoloCampaign } from '@/lib/solo-engine';

export type SceneMode = 'combat' | 'investigation' | 'social' | 'exploration';

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function detectSceneModes(action: string, campaign: SoloCampaign): SceneMode[] {
  const recentText = campaign.messages
    .slice(-4)
    .map((m) => m.content)
    .join(' ');
  const combined = normalize(`${action} ${campaign.map?.name || ''} ${recentText.slice(0, 500)}`);

  const modes: SceneMode[] = [];
  if (/\b(atac|atir|dispar|tiros?|golp|luta|combat|espada|arma|faca|arco|flecha|inimig|zumbi|monstr|ferid|dano|esquiv|bloque|iniciativa)/.test(combined)) {
    modes.push('combat');
  }
  if (/\b(examin|investig|procur|pist|fechadura|documento|arquivo|computador|sangue|corpo|cifra|codigo|pegada|analis|inspecion|abrir|armadilha|perceb|olhar?)/.test(combined)) {
    modes.push('investigation');
  }
  if (/\b(falo|digo|pergunt|convers|negoci|convenc|intimid|ment|persuad|interrog|npc|guarda|medico|cientista|morador|comerciante|olho)/.test(combined)) {
    modes.push('social');
  }
  if (modes.length === 0 || /\b(entr|sair?|saio|caminh|and[aeo]|andar|corredor|sala|porta|floresta|rua|escada|subsolo|observ|explor)/.test(combined)) {
    modes.push('exploration');
  }

  return modes.slice(0, 3);
}

const MODE_GUIDANCE: Record<SceneMode, string> = {
  combat: `COMBATE & MÚLTIPLAS AÇÕES:
- Diferencie ataque (acerto vs CA/DT) e dano; não use d20 para rolar dano (use o dado da arma, ex.: 1d8, 1d6, 2d6).
- Se o jogador declarar N ataques/disparos (ex.: "disparar 5 vezes"), gere N entradas no array "rolls" aplicando penalidade ou respeitando limites de ação/munição declarados na seção de mecânica.
- Nunca aplique dano antes de o jogador rolar e o resultado ser devolvido pelo sistema.`,

  investigation: `INVESTIGAÇÃO & SEGREDOS:
- Ao examinar objetos/fechaduras/pistas, descreva apenas detalhes sensoriais visíveis sem revelar segredos ocultos antes do teste.
- Informe a perícia e DT/CD no campo "rolls" (ex.: Investigação DT 15 ou Tecnologia DT 15).
- Quando um segredo bloqueado tiver pista pública (publicHint), mencione apenas o indício sutil que motiva o teste, jamais o segredo interno.`,

  social: `INTERAÇÃO COM NPCs:
- Cada NPC age conforme seus próprios objetivos, conhecimento limitado e reação plausível às palavras do jogador.
- Não invente hostilidade ou desconfiança gratuita; em diálogos comuns sem tentativa de engano/coerção/persuasão difícil, use rolls=[].
- NPCs não leem a mente do personagem nem conhecem segredos fora do alcance deles.`,

  exploration: `EXPLORAÇÃO & AMBIENTE:
- Construa cenas vívidas com iluminação, som, clima e pontos interativos claros (portas, móveis, passagens) coerentes com o mapa atual.
- Mantenha continuidade espacial entre salas e objetos já estabelecidos.
- Não force ganchos nem empurre o personagem para ações específicas; apresente o ambiente e aguarde a decisão.`,
};

const COMPACT_EXAMPLES = `EXEMPLOS DE CONDUTA (SIGA ESTE PADRÃO):
1) Autonomia: Jogador diz "Examino a fechadura." -> Bom: "A fechadura metálica exibe riscos recentes ao redor do miolo. Para analisar o mecanismo interno sem disparar algo oculto, faça um teste de Investigação (DT 15)." | Proibido: "Você se ajoelha diante da porta e decide forçá-la."
2) Múltiplas ações: Jogador diz "Disparo três vezes contra o alvo." -> Gere 3 rolagens independentes em "rolls" (Ataque 1/3, 2/3, 3/3) com modificador de Pontaria e DT/CA do alvo; nunca colapse em 1 único 1d20.
3) NUNCA invente valores de dados na narrativa ("você tirou 17"). Apenas solicite em "rolls" com "dc" e aguarde o retorno mecânico.`;

export function buildModularGmGuidance(modes: SceneMode[], settingId: RpgSettingId): string {
  const modeBlocks = modes.map((mode) => MODE_GUIDANCE[mode]).join('\n\n');
  const toneNote =
    settingId === 'survival'
      ? 'TOM: sobrevivência tensa, recursos escassos, consequências realistas e foco tático.'
      : settingId === 'investigation'
        ? 'TOM: suspense investigativo realista, pistas concretas, horror contido.'
        : settingId === 'scifi'
          ? 'TOM: complexo tecnológico/científico plausível, protocolos e sistemas digitais.'
          : settingId === 'dark_fantasy'
            ? 'TOM: fantasia sombria pé no chão, perigo tangível e misticismo contido.'
            : 'TOM: neutro, imersivo e estritamente fiel à época definida pelo jogador.';

  return `${toneNote}\n\n${modeBlocks}\n\n${COMPACT_EXAMPLES}`;
}
