import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Play, MapPin, Image, User, Settings, History, BookOpen, ShieldAlert, ArrowRight, LogIn } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import { isSupabaseConfigured } from '@/lib/supabase';

type QuickAction = {
  icon: React.ElementType;
  label: string;
  desc: string;
  to: string;
  color: string;
};

export default function HomePage() {
  const navigate = useNavigate();
  const { setToast } = useStore();
  const [roomCode, setRoomCode] = useState('');

  const actions: QuickAction[] = [
    {
      icon: Plus,
      label: 'Criar campanha',
      desc: 'Comece uma nova campanha e defina o cenário inicial.',
      to: '/editor',
      color: 'bg-accent-500/10 border-accent-500/30 text-accent-300',
    },
    {
      icon: Play,
      label: 'Continuar campanha',
      desc: 'Retome sua última sessão salva.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: MapPin,
      label: 'Entrar na sala',
      desc: 'Digite o código de convite do mestre.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: Image,
      label: 'Meus mapas',
      desc: 'Acesse e edite seus cenários salvos.',
      to: '/editor',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: User,
      label: 'Meus personagens',
      desc: 'Gerencie fichas, aparência e inventário.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: BookOpen,
      label: 'Biblioteca de cenários',
      desc: 'Ambientes prontos para usar nas suas sessões.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: History,
      label: 'Histórico de campanhas',
      desc: 'Revise sessões passadas e anotações.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
    {
      icon: Settings,
      label: 'Configurações',
      desc: 'Conta, notificações e qualidade gráfica.',
      to: '#',
      color: 'bg-[#1a1a1e] border-[#1f232a] text-slate-300',
    },
  ];

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!code) return;
    if (!isSupabaseConfigured) {
      setToast({
        message: 'Configure o Supabase (.env) para entrar em salas reais.',
        type: 'error',
      });
      return;
    }
    navigate(`/room/${code}`);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
        <div className="glass-panel p-8 max-w-lg">
          <ShieldAlert className="mx-auto mb-4 w-12 h-12 text-accent-500" />
          <h2 className="text-xl font-semibold text-slate-200 mb-2">Supabase não configurado</h2>
          <p className="text-slate-500 text-sm mb-6">
            Crie um arquivo <code className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300">.env</code> com <code className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300">VITE_SUPABASE_URL</code> e <code className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300">VITE_SUPABASE_ANON_KEY</code>. Veja <code className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300">.env.example</code> e rode o <code className="bg-[#1a1a1e] px-1.5 py-0.5 rounded text-accent-300">supabase/schema.sql</code>.
          </p>
          <button
            onClick={() => navigate('/editor')}
            className="glass-btn-primary"
          >
            Continuar para o editor (modo local)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#0b0c10]">
      <header className="flex items-center justify-between px-6 py-5 border-b border-[#1f232a]/50 bg-[#0b0c10]/80 backdrop-blur z-20">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-accent-500/20 flex items-center justify-center border border-accent-500/30">
            <span className="text-accent-400 text-xs font-bold">F</span>
          </div>
          <span className="font-serif text-xl font-bold text-slate-100 tracking-tight">Forja de Mapas</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/editor" className="glass-btn">
            <Plus size={18} /> Novo mapa
          </Link>
          <Link to="#" className="glass-btn-primary">
            <Play size={18} /> Criar sala
          </Link>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto bg-[#0b0c10]">
        <main className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              <div className="glass-panel p-6 animate-fade-in">
                <h1 className="text-3xl font-serif font-bold text-slate-100 mb-2">Bem-vindo de volta</h1>
                <p className="text-slate-400 text-sm">
                  Crie campanhas, monte mapas 3D realistas e jogue RPG com seus amigos em tempo real, tudo dentro deste site.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {actions.map((a) => (
                  <button
                    key={a.label}
                    onClick={() => {
                      if (a.label === 'Entrar na sala') return;
                      navigate(a.to);
                    }}
                    className={`glass-btn w-full justify-between ${a.color}`}
                  >
                    <div className="flex items-center gap-3">
                      <a.icon className={`w-5 h-5 ${a.color.replace('bg', 'text').replace('border', '')}`} />
                      <span className="text-left">{a.label}</span>
                    </div>
                    <ArrowRight size={16} className="opacity-50" />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="glass-panel p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 rounded-full bg-accent-500 animate-pulse" />
                  <span className="text-sm font-medium text-slate-300">Entrar em uma sala</span>
                </div>
                <form onSubmit={handleJoinRoom} className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={8}
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value)}
                      placeholder="Código da sala"
                      className="input-field flex-1 text-center tracking-widest uppercase"
                    />
                    <button type="submit" className="glass-btn-primary px-4">
                      <LogIn size={18} />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 text-center">
                    Peça o código de convite ao mestre da campanha.
                  </p>
                </form>
              </div>

              <div className="glass-panel p-6">
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">Como funciona</h3>
                <ul className="space-y-3 text-sm text-slate-400">
                  <li className="flex items-start gap-3">
                    <span className="text-accent-400 mt-1">➤</span>
                    O mestre cria uma sala e gera um código de convite.
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-accent-400 mt-1">➤</span>
                    Todos veem o mesmo mapa 3D em tempo real.
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-accent-400 mt-1">➤</span>
                    Dados e chat são sincronizados para todos os jogadores.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
