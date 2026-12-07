import { useEffect } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useStore } from '@/store/gameStore';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { toast, setToast } = useStore();

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast, setToast]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0c10]">
      {children}
      {toast && (
        <div role="status" className={`fixed bottom-5 right-5 z-[100] flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl ${
          toast.type === 'error'
            ? 'border-red-900/60 bg-[#1d1113] text-red-200'
            : toast.type === 'success'
              ? 'border-emerald-900/60 bg-[#101a16] text-emerald-200'
              : 'border-slate-700 bg-[#15171c] text-slate-200'
        }`}>
          {toast.type === 'error' ? <XCircle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0" />}
          <span className="flex-1">{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Fechar notificação"><Info size={15} className="opacity-60" /></button>
        </div>
      )}
    </div>
  );
}
