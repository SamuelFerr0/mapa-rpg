import { useState, useEffect, useCallback, useRef } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { useRoomRealtime } from '@/hooks/useRoomRealtime';
import { getSupabase } from '@/lib/supabase';
import OllamaChatButton from './OllamaChatButton';

interface ChatPanelProps {
  roomId: string;
  isMaster: boolean;
}

export default function ChatPanel({ roomId, isMaster }: ChatPanelProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const { sendEvent, connected } = useRoomRealtime(
    roomId,
    { user_id: 'local', user_name: 'Você', user_role: isMaster ? 'master' : 'player' } as any,
    (event: any) => {
      if (event.type === 'chat.message') {
        setMessages((m) => [event.payload, ...m].slice(0, 200));
      }
    },
    () => {}
  );

  const supabase = getSupabase();

  useEffect(() => {
    supabase
      .from('messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100)
      .then(({ data }) => {
        if (data) setMessages(data);
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text) return;
    const msg = {
      room_id: roomId,
      user_id: 'local',
      user_name: 'Você',
      user_role: isMaster ? 'master' : 'player',
      content: text,
      type: 'text' as const,
    };
    supabase.from('messages').insert(msg);
    setMessages((m) => [msg, ...m]);
    setInput('');
    sendEvent({ type: 'chat.message', payload: msg } as any);
  }, [input, roomId, sendEvent, supabase, isMaster]);

  const handleIaNarration = (text: string) => {
    const iaMsg = {
      room_id: roomId,
      user_id: 'ia-mestre',
      user_name: 'Mestre IA',
      user_role: 'master' as const,
      content: text,
      type: 'text' as const,
    };
    supabase.from('messages').insert(iaMsg);
    setMessages((m) => [iaMsg, ...m]);
  };

  return (
    <div className="glass-panel p-4 h-full flex flex-col animate-slide-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-accent-400" />
          <h3 className="font-semibold text-slate-200">Chat</h3>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full ${connected ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
          {connected ? 'Ao vivo' : 'Offline'}
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-3 pr-2 mb-3"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-slate-600 text-center mt-10">Sem mensagens ainda.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex gap-2 animate-fade-in ${m.user_id === 'local' ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[80%]">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className={`text-xs font-bold ${m.user_role === 'master' ? 'text-accent-400' : m.user_name === 'Mestre IA' ? 'text-green-400' : 'text-slate-300'}`}>
                    {m.user_name}
                  </span>
                  <span className="text-[10px] text-slate-600">{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div
                  className={`rounded-lg px-3 py-2 text-sm break-words ${
                    m.user_id === 'local'
                      ? 'bg-[#1a1a1e] border border-[#1f232a] text-slate-200'
                      : m.user_name === 'Mestre IA'
                        ? 'bg-green-900/20 border border-green-900/30 text-green-200'
                        : 'bg-accent-500/10 border border-accent-500/20 text-accent-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Escreva uma mensagem..."
          className="input-field flex-1"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim()}
          className="glass-btn-primary px-4"
        >
          <Send size={18} />
        </button>
      </div>

      {isMaster && (
        <div className="mt-3">
          <OllamaChatButton
            roomId={roomId}
            isMaster={isMaster}
            lastMessages={messages.map((m) => `${m.user_name}: ${m.content}`).slice(-10)}
            onNarration={handleIaNarration}
          />
        </div>
      )}
    </div>
  );
}
