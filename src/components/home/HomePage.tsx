import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Play, MapPin, Image, User, Settings, History, BookOpen, ArrowRight, LogIn, Heart, ShieldAlert, Map as MapIcon, Cloud, LogOut } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, signOut } = useSupabaseAuth();
  const [roomCode, setRoomCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const focusJoin = () => {
    document.getElementById('room-code')?.focus();
    document.getElementById('room-code')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const actions = [
    { icon: Plus, label: 'Criar campanha', description: 'Registre sua campanha e comece um mapa.', action: () => navigate('/campaigns'), accent: true },
    { icon: Play, label: 'Continuar campanha', description: 'Abra uma campanha salva na sua conta.', action: () => navigate('/campaigns') },
    { icon: MapPin, label: 'Entrar na sala', description: 'Digite o código de convite no painel ao lado.', action: focusJoin },
    { icon: Image, label: 'Meus mapas', description: 'Abra, edite ou remova mapas da sua conta.', action: () => navigate('/maps') },
    { icon: User, label: 'Meus personagens', description: 'Crie e organize fichas na sua conta.', action: () => navigate('/characters') },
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
    <div className="flex min-h-screen flex-col text-[#f3eadc]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#5e321a]/60 bg-[#0d0605]/90 px-5 py-4 backdrop-blur md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Forja de Mapas - início">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-300/50 bg-gradient-to-b from-[#8f3310] to-[#4a1606] font-serif font-bold text-accent-200 shadow-[0_0_12px_rgba(212,90,30,0.3)]">F</span>
          <span className="font-serif text-xl font-bold tracking-wide text-[#f7ebd9]">FORJA DE MAPAS</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-2 text-xs text-[#b09884] md:flex"><Cloud size={14} className="text-accent-300" /> {user?.email}</span>
          <Link to="/solo" className="glass-btn-primary"><Heart size={16} /> Jogar Solo</Link>
          <Link to="/editor" className="glass-btn"><Plus size={17} /> Novo mapa</Link>
          <Link to="/room/new" className="glass-btn"><Play size={17} /> Criar sala</Link>
          <button onClick={() => void signOut()} className="glass-btn px-3" title="Sair da conta" aria-label="Sair da conta"><LogOut size={16} /></button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-12">
        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-xl border border-amber-900/50 bg-amber-950/25 px-4 py-3 text-sm text-amber-100/90">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 shrink-0 text-amber-400" size={18} />
              <p>Supabase não configurado: defina as variáveis do projeto para liberar login e sincronização. O cache local não substitui o backup da sua conta.</p>
            </div>
          </div>
        )}

        {statusMessage && (
          <div role="status" className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-red-900/50 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage('')} aria-label="Fechar aviso" className="text-red-300 hover:text-white">×</button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <section className="space-y-5 lg:col-span-8">
            <div className="glass-panel relative overflow-hidden p-7 md:p-9">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(232,106,40,0.22),transparent_55%)]" />
              <p className="relative mb-2 text-xs font-semibold uppercase tracking-[0.26em] text-accent-300">Crônicas & Tabuleiros 3D</p>
              <h1 className="relative font-serif text-3xl font-bold tracking-wide text-[#fbf0df] md:text-5xl">FORJE SEU MUNDO. VIVA A AVENTURA.</h1>
              <p className="relative mt-4 max-w-2xl text-sm leading-6 text-[#c9b29d]">Crie seu personagem com classe, atributos e perícias, explore cenários 3D atmosféricos e conduza campanhas solo ou em grupo com tudo salvo na sua conta.</p>
              <div className="relative mt-6 flex flex-wrap gap-3">
                <Link to="/solo" className="glass-btn-primary px-6 py-3 uppercase tracking-wider text-xs"><Play size={15} /> Iniciar Campanha</Link>
                <Link to="/editor" className="glass-btn px-5 py-3 uppercase tracking-wider text-xs"><MapIcon size={15} /> Editor de Mapas</Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {actions.map(({ icon: Icon, label, description, action, accent }) => (
                <button key={label} type="button" onClick={action} className={`glass-btn min-h-[76px] w-full justify-between px-4 py-4 text-left ${accent ? 'border-accent-300/45 bg-accent-500/15' : ''}`}>
                  <span className="flex min-w-0 items-start gap-3">
                    <Icon className="mt-0.5 shrink-0 text-accent-300" size={19} />
                    <span className="min-w-0">
                      <span className="block font-medium text-[#f5e7d3]">{label}</span>
                      <span className="mt-1 block text-xs font-normal leading-4 text-[#a3856d]">{description}</span>
                    </span>
                  </span>
                  <ArrowRight className="ml-2 shrink-0 text-[#8c6b53]" size={16} />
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
                <Link to="/solo" className="flex items-center justify-between rounded-lg border border-[#1f232a] bg-[#0b0c10]/50 px-3 py-3 text-sm text-slate-300 hover:border-accent-500/40 hover:text-white"><span className="flex items-center gap-2"><Heart size={16} className="text-accent-300" /> Jogar solo com Mestre IA</span><ArrowRight size={15} /></Link>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
