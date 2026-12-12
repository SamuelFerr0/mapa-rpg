import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Check, ChevronRight, Clock3, Cloud, Map, Plus, Settings, ShieldAlert, Trash2, UserRound } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { createLocalId, localWorkspace } from '@/lib/localWorkspace';
import { createSoloCampaign } from '@/lib/solo-engine';
import { soloCampaignStore } from '@/lib/solo-storage';
import { supabaseSoloCampaignStore } from '@/lib/supabaseSolo';
import type { SoloCampaignListItem } from '@/lib/supabaseSolo';
import { supabaseMaps } from '@/lib/supabaseMaps';
import { supabaseWorkspace } from '@/lib/supabaseWorkspace';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';
import type { LocalCharacter, LocalMap } from '@/lib/localWorkspace';
import type { SceneObject, SceneObjectKind } from '@/types';

const templates: { name: string; description: string; kind: SceneObjectKind[] }[] = [
  { name: 'Casa abandonada', description: 'Um interior pequeno, mobiliado e pronto para expandir.', kind: ['floor', 'wall', 'wall', 'door', 'window', 'furniture', 'light'] },
  { name: 'Posto na floresta', description: 'Um ponto de investigação cercado por vegetação.', kind: ['floor', 'wall', 'door', 'light', 'vegetation', 'vegetation', 'npc'] },
  { name: 'Porão de investigação', description: 'Um espaço fechado com pontos de luz e mobília.', kind: ['floor', 'wall', 'wall', 'door', 'light', 'furniture', 'furniture'] },
];

function makeObjects(kinds: SceneObjectKind[]): SceneObject[] {
  return kinds.map((kind, index) => ({
    id: createLocalId(),
    kind,
    position: { x: ((index % 4) - 1.5) * 2.2, y: 0, z: 2 + Math.floor(index / 4) * 2.2 },
    rotationY: 0,
  }));
}

function PageShell({ title, subtitle, icon: Icon, children }: { title: string; subtitle: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#0b0c10] text-slate-200">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-[#1f232a] bg-[#0b0c10]/90 px-5 py-4 backdrop-blur">
        <Link to="/" className="glass-btn px-3" aria-label="Voltar para início"><ArrowLeft size={17} /></Link>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent-500/30 bg-accent-500/10 text-accent-300"><Icon size={20} /></div>
        <div><h1 className="font-serif text-xl font-semibold">{title}</h1><p className="text-xs text-slate-500">{subtitle}</p></div>
      </header>
      <div className="mx-auto max-w-5xl px-5 py-8">{children}</div>
    </main>
  );
}

function EmptyState({ text, action, to }: { text: string; action: string; to: string }) {
  return (
    <div className="glass-panel flex flex-col items-center p-10 text-center">
      <Map className="mb-4 text-slate-500" size={30} />
      <p className="mb-5 text-sm text-slate-400">{text}</p>
      <Link to={to} className="glass-btn-primary"><Plus size={16} />{action}</Link>
    </div>
  );
}

export default function WorkspacePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useSupabaseAuth();
  const userId = user?.id;
  const { quality, setQuality, setToast } = useStore();
  const [maps, setMaps] = useState<LocalMap[]>(() => localWorkspace.maps.list());
  const [campaigns, setCampaigns] = useState<SoloCampaignListItem[]>([]);
  const [characters, setCharacters] = useState<LocalCharacter[]>(() => localWorkspace.characters.list());
  const [campaignName, setCampaignName] = useState('');
  const [campaignDescription, setCampaignDescription] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [characterArchetype, setCharacterArchetype] = useState('Investigador');
  const [characterDescription, setCharacterDescription] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const pathname = location.pathname;

  const loadAccountData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const [campaignResult, mapResult, characterResult] = await Promise.allSettled([
      supabaseSoloCampaignStore.list(userId),
      supabaseMaps.list(userId),
      supabaseWorkspace.listCharacters(userId),
    ]);
    if (campaignResult.status === 'fulfilled') setCampaigns(campaignResult.value);
    if (mapResult.status === 'fulfilled') {
      const cloudMaps: LocalMap[] = mapResult.value.map((map) => ({ id: map.id, name: map.name, objects: [], updatedAt: map.updated_at }));
      const localOnly = localWorkspace.maps.list().filter((local) => !cloudMaps.some((cloud) => cloud.id === local.id));
      setMaps([...cloudMaps, ...localOnly]);
    }
    if (characterResult.status === 'fulfilled') setCharacters(characterResult.value);
    if ([campaignResult, mapResult, characterResult].some((result) => result.status === 'rejected')) {
      setToast({ message: 'Alguns dados da nuvem não puderam ser carregados; as cópias locais continuam disponíveis.', type: 'error' });
    }
    setLoading(false);
  }, [setToast, userId]);

  useEffect(() => { void loadAccountData(); }, [loadAccountData]);

  const createCampaign = async (event: FormEvent) => {
    event.preventDefault();
    if (!campaignName.trim() || !userId) return;
    const campaign = createSoloCampaign(campaignName.trim());
    if (campaignDescription.trim()) campaign.summary = campaignDescription.trim();
    soloCampaignStore.save(campaign);
    try {
      const result = await supabaseSoloCampaignStore.save(campaign, userId);
      if (!result.ok) throw new Error(result.error);
      setToast({ message: 'Campanha criada e salva na sua conta.', type: 'success' });
    } catch {
      setToast({ message: 'Campanha criada localmente, mas a sincronização falhou. Ela será tentada novamente ao abrir o modo solo.', type: 'error' });
    }
    navigate('/solo');
  };

  const removeCampaign = async (id: string) => {
    if (!userId || !window.confirm('Excluir esta campanha e todo o seu histórico? Essa ação não pode ser desfeita.')) return;
    try {
      await supabaseSoloCampaignStore.remove(id, userId);
      setCampaigns((current) => current.filter((item) => item.id !== id));
      setToast({ message: 'Campanha excluída.', type: 'success' });
    } catch {
      setToast({ message: 'Não foi possível excluir a campanha.', type: 'error' });
    }
  };

  const createCharacter = async (event: FormEvent) => {
    event.preventDefault();
    if (!characterName.trim() || !userId) return;
    const character: LocalCharacter = {
      id: createLocalId(), name: characterName.trim(), archetype: characterArchetype,
      description: characterDescription.trim(), createdAt: new Date().toISOString(),
    };
    setCharacters((current) => [character, ...current]);
    localWorkspace.characters.save(character);
    setCharacterName(''); setCharacterDescription('');
    try {
      await supabaseWorkspace.saveCharacter(character, userId);
      setToast({ message: 'Personagem salvo na sua conta.', type: 'success' });
    } catch {
      setToast({ message: 'Personagem salvo localmente; a sincronização falhou.', type: 'error' });
    }
  };

  const removeCharacter = async (id: string) => {
    if (!userId) return;
    setCharacters(localWorkspace.characters.remove(id));
    try { await supabaseWorkspace.removeCharacter(id, userId); } catch {
      setToast({ message: 'O personagem foi removido localmente, mas não na nuvem.', type: 'error' });
    }
  };

  const saveTemplate = async (template: (typeof templates)[number]) => {
    const map: LocalMap = { id: createLocalId(), name: template.name, objects: makeObjects(template.kind), updatedAt: new Date().toISOString() };
    localWorkspace.maps.save(map);
    if (userId) {
      try {
        await supabaseMaps.save({ map: { id: map.id, name: map.name, description: template.description, version: 1 }, objects: map.objects });
      } catch {
        setToast({ message: 'Modelo salvo localmente; a nuvem está indisponível.', type: 'error' });
      }
    }
    navigate(`/editor/${map.id}`);
  };

  const removeMap = async (id: string) => {
    setMaps(localWorkspace.maps.remove(id));
    try { await supabaseMaps.remove(id); } catch {
      setToast({ message: 'O mapa foi removido localmente, mas não na nuvem.', type: 'error' });
    }
  };

  if (pathname === '/campaigns' || pathname === '/campaigns/history') {
    const isHistory = pathname.endsWith('/history') || new URLSearchParams(location.search).has('history');
    return (
      <PageShell title={isHistory ? 'Histórico de campanhas' : 'Campanhas'} subtitle="Campanhas completas vinculadas à sua conta" icon={Clock3}>
        {!isHistory && (
          <form onSubmit={createCampaign} className="glass-panel mb-6 grid gap-3 p-5 md:grid-cols-[1fr_1.4fr_auto] md:items-end">
            <label className="text-xs text-slate-400">Nome da campanha<input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} className="input-field mt-1" placeholder="Ex.: Ecos de Santa Bruma" required /></label>
            <label className="text-xs text-slate-400">Descrição (opcional)<input value={campaignDescription} onChange={(e) => setCampaignDescription(e.target.value)} className="input-field mt-1" placeholder="Tema ou resumo da campanha" /></label>
            <button className="glass-btn-primary"><Plus size={16} /> Criar</button>
          </form>
        )}
        {loading && <p className="mb-4 text-xs text-slate-500"><Cloud size={13} className="mr-1 inline" /> Sincronizando com sua conta...</p>}
        {campaigns.length === 0 ? <EmptyState text="Ainda não há campanhas salvas na conta." action="Jogar agora" to="/solo" /> : (
          <div className="grid gap-3 md:grid-cols-2">
            {campaigns.map((campaign) => (
              <article key={campaign.id} className="glass-panel p-5">
                <h2 className="font-serif text-lg font-semibold">{campaign.title}</h2>
                <p className="mt-2 text-xs text-slate-600">Atualizada em {new Date(campaign.updatedAt).toLocaleString('pt-BR')}</p>
                <div className="mt-4 flex gap-2"><Link to={`/solo?campaign=${campaign.id}`} className="glass-btn-primary flex-1 text-xs">Abrir campanha <ChevronRight size={14} /></Link><button onClick={() => void removeCampaign(campaign.id)} className="glass-btn-danger px-3" aria-label={`Excluir ${campaign.title}`}><Trash2 size={15} /></button></div>
              </article>
            ))}
          </div>
        )}
      </PageShell>
    );
  }

  if (pathname === '/maps') {
    return (
      <PageShell title="Meus mapas" subtitle="Cenários 3D salvos na sua conta e no cache local" icon={Map}>
        <div className="mb-5 flex flex-wrap gap-3"><Link to="/editor" className="glass-btn-primary"><Plus size={16} /> Novo mapa</Link><Link to="/library" className="glass-btn"><BookOpen size={16} /> Usar modelo inicial</Link></div>
        {maps.length === 0 ? <EmptyState text="Ainda não há mapas salvos." action="Criar mapa" to="/editor" /> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {maps.map((map) => (
              <article key={map.id} className="glass-panel overflow-hidden">
                <div className="flex h-28 items-center justify-center bg-gradient-to-br from-slate-900 via-[#17151d] to-[#30251e]"><Map size={32} className="text-accent-300/70" /></div>
                <div className="p-4"><h2 className="font-semibold">{map.name}</h2><p className="mt-1 text-xs text-slate-500">Atualizado em {new Date(map.updatedAt).toLocaleDateString('pt-BR')}</p>
                  <div className="mt-4 flex gap-2"><Link to={`/editor/${map.id}`} className="glass-btn-primary flex-1 text-xs">Abrir mapa</Link><button onClick={() => void removeMap(map.id)} className="glass-btn-danger px-3" aria-label={`Excluir mapa ${map.name}`}><Trash2 size={15} /></button></div>
                </div>
              </article>
            ))}
          </div>
        )}
      </PageShell>
    );
  }

  if (pathname === '/characters') {
    return (
      <PageShell title="Meus personagens" subtitle="Fichas organizadas na sua conta" icon={UserRound}>
        <form onSubmit={createCharacter} className="glass-panel mb-6 grid gap-3 p-5 md:grid-cols-2">
          <label className="text-xs text-slate-400">Nome<input value={characterName} onChange={(e) => setCharacterName(e.target.value)} className="input-field mt-1" placeholder="Nome do personagem" required /></label>
          <label className="text-xs text-slate-400">Conceito<select value={characterArchetype} onChange={(e) => setCharacterArchetype(e.target.value)} className="input-field mt-1"><option>Investigador</option><option>Ocultista</option><option>Sobrevivente</option><option>NPC</option><option>Outro</option></select></label>
          <label className="text-xs text-slate-400 md:col-span-2">Descrição<textarea value={characterDescription} onChange={(e) => setCharacterDescription(e.target.value)} className="input-field mt-1" rows={2} placeholder="História, aparência ou observações" /></label>
          <button className="glass-btn-primary md:col-span-2 md:justify-self-start"><Plus size={16} /> Salvar personagem</button>
        </form>
        {characters.length === 0 ? <EmptyState text="Nenhum personagem cadastrado." action="Criar campanha" to="/solo" /> : (
          <div className="grid gap-3 md:grid-cols-2">
            {characters.map((character) => (
              <article key={character.id} className="glass-panel flex items-start justify-between gap-4 p-5"><div><h2 className="font-serif text-lg font-semibold">{character.name}</h2><p className="text-xs uppercase tracking-wide text-accent-300">{character.archetype}</p><p className="mt-3 text-sm leading-6 text-slate-400">{character.description || 'Sem descrição.'}</p></div><button onClick={() => void removeCharacter(character.id)} className="glass-btn-danger p-2" aria-label={`Excluir ${character.name}`}><Trash2 size={14} /></button></article>
            ))}
          </div>
        )}
      </PageShell>
    );
  }

  if (pathname === '/library') {
    return (
      <PageShell title="Biblioteca de cenários" subtitle="Modelos iniciais editáveis; você também pode pedir um cenário completo à IA" icon={BookOpen}>
        <div className="grid gap-4 md:grid-cols-3">
          {templates.map((template) => (
            <article key={template.name} className="glass-panel flex flex-col p-5"><div className="mb-4 flex h-24 items-center justify-center rounded-lg bg-gradient-to-br from-[#1a1b22] to-[#382b24]"><Map size={30} className="text-accent-300/70" /></div><h2 className="font-serif text-lg font-semibold">{template.name}</h2><p className="mt-2 flex-1 text-sm text-slate-400">{template.description}</p><button onClick={() => void saveTemplate(template)} className="glass-btn-primary mt-5 w-full">Usar e editar <ChevronRight size={14} /></button></article>
          ))}
        </div>
      </PageShell>
    );
  }

  if (pathname === '/settings') {
    const saveSettings = () => { localStorage.setItem('forja.quality', quality); setSettingsSaved(true); setToast({ message: 'Preferência gráfica salva neste dispositivo.', type: 'success' }); };
    return (
      <PageShell title="Configurações" subtitle="Preferências gráficas deste dispositivo" icon={Settings}>
        <section className="glass-panel max-w-xl p-6"><h2 className="font-semibold">Qualidade gráfica</h2><p className="mt-2 text-sm leading-6 text-slate-400">Reduza a qualidade se o dispositivo tiver dificuldade com cenas maiores ou com a contingência de IA.</p><select value={quality} onChange={(event) => { setQuality(event.target.value as typeof quality); setSettingsSaved(false); }} className="input-field mt-4"><option value="low">Baixa — priorizar desempenho</option><option value="medium">Média — recomendada</option><option value="high">Alta — priorizar qualidade</option></select><button onClick={saveSettings} className="glass-btn-primary mt-4"><Check size={16} /> {settingsSaved ? 'Salvo' : 'Salvar preferências'}</button></section>
      </PageShell>
    );
  }

  if (pathname === '/room/new' || pathname.startsWith('/room/')) {
    return (
      <PageShell title={pathname === '/room/new' ? 'Criar sala multiplayer' : 'Sala multiplayer'} subtitle="Status da sessão" icon={ShieldAlert}>
        <div className="glass-panel max-w-2xl p-6"><h2 className="text-lg font-semibold">A sessão multiplayer ainda não está pronta</h2><p className="mt-3 text-sm leading-6 text-slate-400">O modo solo, as contas, os mapas e a persistência já usam Supabase. A criação de salas compartilhadas ainda precisa do fluxo de membros e permissões em tempo real; a interface não simulará uma sala conectada.</p><div className="mt-5 flex flex-wrap gap-3"><Link to="/solo" className="glass-btn-primary">Jogar modo solo</Link><Link to="/editor" className="glass-btn"><Map size={16} /> Abrir editor</Link></div></div>
      </PageShell>
    );
  }

  return <PageShell title="Área não encontrada" subtitle="Este destino não está disponível" icon={ShieldAlert}><Link to="/" className="glass-btn-primary">Voltar ao início</Link></PageShell>;
}
