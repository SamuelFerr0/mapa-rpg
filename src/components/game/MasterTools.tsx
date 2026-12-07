import { useNavigate } from 'react-router-dom';
import { ShieldCheck, BookOpen, Map, ShieldAlert } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import OllamaConfig from './OllamaConfig';

interface MasterToolsProps {
  isMaster: boolean;
  onOpenTutorial: () => void;
}

export default function MasterTools({ isMaster, onOpenTutorial }: MasterToolsProps) {
  const navigate = useNavigate();
  const { masterEditing, setMasterEditing, setToast } = useStore();

  if (!isMaster) return null;

  const toggleEdit = () => {
    const next = !masterEditing;
    setMasterEditing(next);
    setToast({
      message: next ? 'Modo edição local ativado.' : 'Modo edição local desativado.',
      type: 'info',
    });
  };

  return (
    <div className="glass-panel flex h-full flex-col p-5 animate-slide-up">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent-400" />
          <h3 className="font-semibold text-slate-200">Ferramentas do mestre</h3>
        </div>
        <button
          onClick={toggleEdit}
          aria-pressed={masterEditing}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
            masterEditing
              ? 'border-red-900 bg-red-900/20 text-red-300'
              : 'border-accent-500/40 bg-accent-500/10 text-accent-300'
          }`}
        >
          {masterEditing ? 'Sair da edição' : 'Ativar edição'}
        </button>
      </div>

      <div className="space-y-4">
        <p className="text-xs leading-5 text-slate-400">
          O editor atual permite adicionar, mover, rotacionar e remover objetos; os mapas são locais e ainda não sincronizam com uma sala online.
        </p>
        <button onClick={() => navigate('/editor')} className="glass-btn w-full justify-start text-xs">
          <Map size={16} /> Abrir editor de mapas
        </button>

        <div className="rounded-lg border border-amber-900/40 bg-amber-950/20 p-3">
          <div className="flex gap-2 text-amber-200">
            <ShieldAlert className="mt-0.5 shrink-0" size={16} />
            <p className="text-xs leading-5">Controle de iluminação da sessão, áreas ocultas e permissões compartilhadas ainda não estão conectados ao multiplayer.</p>
          </div>
        </div>

        <OllamaConfig isMaster onConfigChange={() => {}} />

        <button onClick={onOpenTutorial} className="glass-btn w-full justify-start text-xs">
          <BookOpen size={16} /> Tutorial da IA local
        </button>
      </div>
    </div>
  );
}
