import { ShieldCheck, Eye, Plus, Trash2, Layers, Settings, BookOpen } from 'lucide-react';
import { useStore } from '@/store/gameStore';
import OllamaConfig from './OllamaConfig';

interface MasterToolsProps {
  isMaster: boolean;
  onOpenTutorial: () => void;
}

export default function MasterTools({ isMaster, onOpenTutorial }: MasterToolsProps) {
  const { masterEditing, setMasterEditing, setToast } = useStore();

  if (!isMaster) return null;

  const toggleEdit = () => {
    setMasterEditing(!masterEditing);
    setToast({
      message: masterEditing ? 'Modo edição desativado' : 'Modo edição ativado — mestre',
      type: 'success',
    });
  };

  return (
    <div className="glass-panel p-5 h-full flex flex-col animate-slide-up">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-accent-400" />
          <h3 className="font-semibold text-slate-200">Mestre</h3>
        </div>
        <button
          onClick={toggleEdit}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
            masterEditing
              ? 'bg-red-900/20 border-red-900 text-red-400 hover:bg-red-900/40'
              : 'bg-accent-500/10 border-accent-500 text-accent-300 hover:bg-accent-500/20'
          }`}
        >
          {masterEditing ? 'Sair da edição' : 'Editar cenário'}
        </button>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Modo de edição</span>
          <span className={`text-xs font-bold ${masterEditing ? 'text-green-400' : 'text-slate-500'}`}>
            {masterEditing ? 'ATIVO' : 'INATIVO'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button className="glass-btn text-xs">
            <Plus size={16} /> Adicionar objeto
          </button>
          <button className="glass-btn text-xs">
            <Trash2 size={16} /> Remover
          </button>
          <button className="glass-btn text-xs">
            <Layers size={16} /> Agrupar
          </button>
          <button className="glass-btn text-xs">
            <Eye size={16} /> Ocultar área
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#1f232a]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Iluminação</span>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 glass-btn text-xs py-2">Dia</button>
            <button className="flex-1 glass-btn text-xs py-2">Noite</button>
            <button className="flex-1 glass-btn text-xs py-2">Neblina</button>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#1f232a]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Jogadores</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-3 py-2 bg-[#0b0c10]/40 rounded border border-[#1f232a]">
              <span className="text-sm text-slate-300">Jogador 1</span>
              <span className="text-[10px] text-slate-500">Conectado</span>
            </div>
          </div>
        </div>

        <OllamaConfig isMaster={true} onConfigChange={() => {}} />

        <div className="mt-auto pt-3 border-t border-[#1f232a]">
          <button
            onClick={onOpenTutorial}
            className="w-full glass-btn text-xs justify-between"
          >
            <span className="flex items-center gap-2"><BookOpen size={16} /> Tutorial IA Mestre</span>
          </button>
          <button
            onClick={() => {
              setToast({ message: 'Versão do mapa salva', type: 'success' });
            }}
            className="w-full glass-btn text-xs"
          >
            <Settings size={16} /> Salvar versão do mapa
          </button>
        </div>
      </div>
    </div>
  );
}
