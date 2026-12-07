import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Play, MapPin, Image, User, Settings, History, BookOpen, ArrowRight, LogIn, Heart, ShieldAlert, Map as MapIcon, Terminal } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export default function HomePage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const focusJoin = () => {
    document.getElementById('room-code')?.focus();
    document.getElementById('room-code')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const actions = [
    { icon: Plus, label: 'Criar campanha', description: 'Registre sua campanha e comece um mapa.', action: () => navigate('/campaigns'), accent: true },
    { icon: Play, label: 'Continuar campanha', description: 'Abra uma campanha salva neste navegador.', action: () => navigate('/campaigns') },
    { icon: MapPin, label: 'Entrar na sala', description: 'Digite o código de convite no painel ao lado.', action: focusJoin },
    { icon: Image, label: 'Meus mapas', description: 'Abra, edite ou remova seus mapas locais.', action: () => navigate('/maps') },
    { icon: User, label: 'Meus personagens', description: 'Crie e organize fichas básicas locais.', action: () => navigate('/characters') },
    { icon: BookOpen, label: 'Biblioteca de cenários', description: 'Comece de um modelo editável.', action: () => navigate('/library') },
    { icon: History, label: 'Histórico de campanhas', description: 'Consulte as campanhas salvas.', action: () => navigate('/campaigns/history') },
    { icon: Settings, label: 'Configurações', description: 'Preferências gráficas deste navegador.', action: () => navigate('/settings') },
  ];

  const handleJoinRoom = (event: React.FormEvent) => {
    event.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!code) {
      setStatusMessage('Digite o código da sala primeiro.');
      return;
    }
    if (!isSupabaseConfigured) {
      setStatusMessage('As salas online não estão disponíveis: configure o Supabase e o fluxo de autenticação. Seus mapas locais continuam funcionando.');
      return;
    }
    navigate(`/room/${encodeURIComponent(code)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1f232a]/70 bg-[#0b0c10]/90 px-5 py-4 backdrop-blur md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Forja de Mapas - início">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-500/30 bg-accent-500/15 font-serif font-bold text-accent-300">F</span>
          <span className="font-serif text-xl font-bold tracking-tight text-slate-100">Forja de Mapas</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-2">
          <Link to="/solo" className="glass-btn"><Heart size={16} /> Modo solo</Link>
          <Link to="/editor" className="glass-btn"><Plus size={17} /> Novo mapa</Link>
          <Link to="/room/new" className="glass-btn-primary"><Play size={17} /> Criar sala</Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-12">
        <div className="mb-6 rounded-xl border border-amber-900/40 bg-amber-950/20 px-4 py-3 text-sm text-amber-100/90">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 shrink-0 text-amber-400" size={18} />
            <p>
              {isSupabaseConfigured
                ? 'O Supabase está configurado, mas o fluxo de criação/autenticação de salas ainda não está integrado. Mapas, campanhas e personagens desta versão são salvos apenas neste navegador.'
                : 'Modo local: mapas, campanhas e personagens são salvos neste navegador. O multiplayer online ainda depende de configurar e integrar autenticação/Supabase.'}
            </p>
          </div>
        </div>

        {statusMessage && (
          <div role="status" className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-red-900/50 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage('')} aria-label="Fechar aviso" className="text-red-300 hover:text-white">×</button>
          </div>
        )}

        <section className="mb-6 rounded-xl border border-accent-500/40 bg-accent-950/20 px-4 py-3">
          <div className="flex items-start gap-3">
            <Terminal className="mt-0.5 shrink-0 text-accent-400" size={18} />
            <div>
              <p className="font-semibold text-slate-100 mb-1">Quer usar a IA Mestre (Ollama)?</p>
              <p className="text-sm text-slate-400">Instale o Ollama, rode o proxy local e gere narrações e mapas sem sair do seu computador. Tudo grátis e sem chave de API.</p>
              <Link to="/guia-ollama" className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-accent-300 hover:underline">
                <ArrowRight size={14} /> Veja o passo a passo do Ollama
              </Link>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <section className="space-y-5 lg:col-span-8">
            <div className="glass-panel p-6 md:p-8">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-accent-300">Um espaço para suas histórias</p>
              <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-100 md:text-4xl">Prepare o cenário. Conte a história.</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Construa mapas no editor, organize campanhas e experimente o modo solo com Ollama local. Os controles abaixo levam a áreas existentes — recursos ainda em desenvolvimento são identificados claramente.</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {actions.map(({ icon: Icon, label, description, action, accent }) => (
                <button key={label} type="button" onClick={action} className={`glass-btn min-h-[76px] w-full justify-between px-4 py-4 text-left ${accent ? 'border-accent-500/30 bg-accent-500/10' : ''}`}>
                  <span className="flex min-w-0 items-start gap-3">
                    <Icon className="mt-0.5 shrink-0 text-accent-300" size={19} />
                    <span className="min-w-0">
                      <span className="block font-medium text-slate-200">{label}</span>
                      <span className="mt-1 block text-xs font-normal leading-4 text-slate-500">{description}</span>
                    </span>
                  </span>
                  <ArrowRight className="ml-2 shrink-0 text-slate-600" size={16} />
                </button>
              ))}
            </div>
          </section>

          <aside className="space-y-4 lg:col-span-4">
            <section className="glass-panel p-5">
              <div className="mb-4 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-500" />
                <h2 className="text-sm font-semibold text-slate-200">Entrar em uma sala</h2>
              </div>
              <form onSubmit={handleJoinRoom} className="space-y-3">
                <div className="flex gap-2">
                  <input id="room-code" type="text" maxLength={12} autoCapitalize="characters" spellCheck={false} value={roomCode} onChange={(event) => setRoomCode(event.target.value)} placeholder="Código de convite" className="input-field min-w-0 flex-1 text-center uppercase tracking-widest" />
                  <button type="submit" className="glass-btn-primary px-4" aria-label="Entrar usando código"><LogIn size={18} /></button>
                </div>
                <p className="text-center text-xs text-slate-500">O código só funciona quando salas online estiverem habilitadas.</p>
              </form>
            </section>

            <section className="glass-panel p-5">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Comece por aqui</h2>
              <div className="space-y-2">
                <Link to="/editor" className="flex items-center justify-between rounded-lg border border-[#1f232a] bg-[#0b0c10]/50 px-3 py-3 text-sm text-slate-300 hover:border-accent-500/40 hover:text-white"><span className="flex items-center gap-2"><MapIcon size={16} className="text-accent-300" /> Abrir editor local</span><ArrowRight size={15} /></Link>
                <Link to="/library" className="flex items-center justify-between rounded-lg border border-[#1f232a] bg-[#0b0c10]/50 px-3 py-3 text-sm text-slate-300 hover:border-accent-500/40 hover:text-white"><span className="flex items-center gap-2"><BookOpen size={16} className="text-accent-300" /> Usar cenário inicial</span><ArrowRight size={15} /></Link>
                <Link to="/solo" className="flex items-center justify-between rounded-lg border border-[#1f232a] bg-[#0b0c10]/50 px-3 py-3 text-sm text-slate-300 hover:border-accent-500/40 hover:text-white"><span className="flex items-center gap-2"><Heart size={16} className="text-accent-300" /> Jogar solo com Ollama</span><ArrowRight size={15} /></Link>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
