import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play,
  Image,
  User,
  Settings,
  BookOpen,
  ArrowRight,
  LogIn,
  ShieldAlert,
  Map as MapIcon,
  Cloud,
  LogOut,
  Clock3,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSupabaseAuth } from '@/hooks/useSupabaseAuth';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, signOut } = useSupabaseAuth();
  const [roomCode, setRoomCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const destinations = [
    {
      icon: Clock3,
      label: 'Campanhas & Histórico',
      description: 'Crie, retome ou revise suas campanhas salvas na conta.',
      action: () => navigate('/campaigns'),
      accent: true,
    },
    {
      icon: Image,
      label: 'Meus Mapas',
      description: 'Gerencie cenários 3D, plantas e rascunhos importados.',
      action: () => navigate('/maps'),
    },
    {
      icon: User,
      label: 'Meus Personagens',
      description: 'Configure fichas, retratos, aparência e tokens do mapa.',
      action: () => navigate('/characters'),
    },
    {
      icon: BookOpen,
      label: 'Biblioteca de Cenários',
      description: 'Parta de um modelo pronto e personalize no editor.',
      action: () => navigate('/library'),
    },
    {
      icon: Settings,
      label: 'Configurações',
      description: 'Ajuste qualidade gráfica e preferências deste dispositivo.',
      action: () => navigate('/settings'),
    },
  ];

  const handleJoinRoom = (event: React.FormEvent) => {
    event.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!code) {
      setStatusMessage('Digite o código da sala primeiro.');
      return;
    }
    if (!isSupabaseConfigured) {
      setStatusMessage('Salas online indisponíveis: configure o Supabase. Seus mapas locais continuam funcionando.');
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
          <span className="hidden items-center gap-2 text-xs text-[#b09884] md:flex">
            <Cloud size={14} className="text-accent-300" /> {user?.email}
          </span>
          <Link to="/solo" className="glass-btn-primary px-4 py-2 text-xs"><Play size={15} /> Jogar Solo</Link>
          <Link to="/coop" className="glass-btn px-4 py-2 text-xs">Co-op (Mestre IA)</Link>
          <Link to="/editor" className="glass-btn px-4 py-2 text-xs"><MapIcon size={15} /> Editor 3D</Link>
          <button onClick={() => void signOut()} className="glass-btn px-3 py-2" title="Sair da conta" aria-label="Sair da conta">
            <LogOut size={15} />
          </button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-12">
        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-xl border border-amber-900/50 bg-amber-950/25 px-4 py-3 text-sm text-amber-100/90">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 shrink-0 text-amber-400" size={18} />
              <p>Supabase não configurado: defina as variáveis do projeto para liberar login e sincronização.</p>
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
              <p className="relative mt-4 max-w-2xl text-sm leading-6 text-[#c9b29d]">
                Personagens com progressão e token personalizado, mapas 3D a partir de rascunhos e Mestre IA com separação IC/OOC, autonomia respeitada e cofre de segredos.
              </p>
              <div className="relative mt-6 flex flex-wrap gap-3">
                <Link to="/solo" className="glass-btn-primary px-6 py-3 text-xs uppercase tracking-wider"><Play size={15} /> Iniciar Campanha</Link>
                <Link to="/editor" className="glass-btn px-5 py-3 text-xs uppercase tracking-wider"><MapIcon size={15} /> Editor de Mapas</Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {destinations.map(({ icon: Icon, label, description, action, accent }) => (
                <button
                  key={label}
                  type="button"
                  onClick={action}
                  className={`glass-btn min-h-[76px] w-full justify-between px-4 py-4 text-left ${accent ? 'border-accent-300/45 bg-accent-500/15 sm:col-span-2' : ''}`}
                >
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
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-500/70" />
                  <h2 className="text-sm font-semibold text-slate-200">Multiplayer em breve</h2>
                </div>
                <span className="rounded border border-amber-800/60 bg-amber-950/40 px-1.5 py-0.5 text-[10px] text-amber-300">Status</span>
              </div>
              <p className="mb-3 text-xs leading-5 text-slate-400">
                Salas em tempo real ainda estão em desenvolvimento. Você já pode testar um código de convite ou usar o modo solo completo.
              </p>
              <form onSubmit={handleJoinRoom} className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    id="room-code"
                    type="text"
                    maxLength={12}
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={roomCode}
                    onChange={(event) => setRoomCode(event.target.value)}
                    placeholder="Código de convite"
                    className="input-field min-w-0 flex-1 text-center uppercase tracking-widest"
                  />
                  <button type="submit" className="glass-btn px-3.5" aria-label="Verificar sala"><LogIn size={17} /></button>
                </div>
              </form>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
