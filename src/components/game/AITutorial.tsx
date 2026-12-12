import { X, BookOpen, ArrowRight, Cloud, Database, ShieldCheck } from 'lucide-react';

export default function AITutorial({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-xl border border-[#1f232a] bg-[#121214] p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2"><BookOpen className="text-accent-400" size={22} /><h2 className="font-serif text-lg font-bold">Como a IA funciona</h2></div>
          <button onClick={onClose} className="text-slate-500 hover:text-white" aria-label="Fechar"><X size={20} /></button>
        </div>
        <div className="space-y-5 text-sm text-slate-300">
          <div className="flex gap-3"><Cloud className="mt-1 shrink-0 text-emerald-400" size={20} /><div><b>Sem instalação e sem cobrança</b><p className="mt-1 text-xs leading-5 text-slate-500">O servidor alterna entre os provedores gratuitos configurados. Se todos falharem, um modelo no navegador assume sem reiniciar a história.</p></div></div>
          <div className="flex gap-3"><Database className="mt-1 shrink-0 text-accent-400" size={20} /><div><b>A memória pertence à campanha</b><p className="mt-1 text-xs leading-5 text-slate-500">Mensagens, fatos, capítulos, rolagens e mapas ficam na sua conta. Trocar de modelo não troca nem apaga essa memória.</p></div></div>
          <div className="flex gap-3"><ShieldCheck className="mt-1 shrink-0 text-amber-400" size={20} /><div><b>Chaves somente no servidor</b><p className="mt-1 text-xs leading-5 text-slate-500">Você não precisa informar chaves de IA para jogar. O administrador configura as cotas gratuitas uma única vez no Supabase.</p></div></div>
        </div>
        <div className="mt-6 flex justify-end"><button onClick={onClose} className="glass-btn-primary"><ArrowRight size={16} /> Entendi</button></div>
      </div>
    </div>
  );
}
