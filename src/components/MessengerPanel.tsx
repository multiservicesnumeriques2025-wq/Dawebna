import { SendHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AuthUser, MessageItem, PublicUser } from '../types';
import { api, formatRelativeTimeAr } from '../lib/api';
import { Avatar } from './Avatar';

interface MessagesViewProps {
  currentUser: AuthUser;
  users: PublicUser[];
  initialPeerId?: string | null;
  onMessagesRead: () => void;
}

export function MessagesView({
  currentUser,
  users,
  initialPeerId,
  onMessagesRead,
}: MessagesViewProps) {
  const peers = users.filter((u) => u.id !== currentUser.id);
  const [activePeerId, setActivePeerId] = useState<string>(
    initialPeerId || peers[0]?.id || '',
  );
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activePeer = peers.find((u) => u.id === activePeerId) || peers[0];

  useEffect(() => {
    if (initialPeerId) setActivePeerId(initialPeerId);
  }, [initialPeerId]);

  useEffect(() => {
    if (!activePeer) return;
    api.getMessages(activePeer.id).then((res) => {
      setMessages(res.messages);
      onMessagesRead();
    });
  }, [activePeer?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !activePeer || sending) return;
    setSending(true);
    try {
      const { message } = await api.sendMessage(activePeer.id, trimmed);
      setMessages((prev) => [...prev, message]);
      setText('');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-128px)] min-h-[520px]">
      {/* Peers Sidebar */}
      <aside className="md:col-span-4 border-b md:border-b-0 md:border-l border-[#E5E7EB] dark:border-[#26292B] overflow-y-auto">
        <div className="p-4 border-b border-[#E5E7EB] dark:border-[#26292B]">
          <h1 className="text-lg font-bold">الدردشة الفورية</h1>
        </div>
        <div className="p-2 space-y-1">
          {peers.map((p) => {
            const selected = activePeer?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePeerId(p.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-right transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#15803D]/10 dark:bg-[#22C55E]/15'
                    : 'hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
                }`}
              >
                <Avatar user={p} size="md" showOnline />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm truncate">{p.name}</p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    {p.isOnline ? 'متصل الآن' : p.city}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <div className="md:col-span-8 flex flex-col h-full min-h-0">
        {activePeer ? (
          <>
            <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#26292B] flex items-center gap-3">
              <Avatar user={activePeer} size="md" showOnline />
              <div>
                <p className="font-bold text-sm">{activePeer.name}</p>
                <p className="text-xs text-[#15803D] dark:text-[#22C55E]">
                  {activePeer.isOnline ? 'نشط الآن' : activePeer.city}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <p className="text-center text-sm text-[#6B7280] dark:text-[#9CA3AF] py-12">
                  ابدأ المحادثة مع {activePeer.name} الآن
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === currentUser.id;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                          mine
                            ? 'bg-[#15803D] text-white rounded-br-sm'
                            : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6] rounded-bl-sm'
                        }`}
                      >
                        {m.content}
                      </div>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1 px-1">
                        {formatRelativeTimeAr(m.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-[#E5E7EB] dark:border-[#26292B] flex items-center gap-2"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`اكتب رسالة إلى ${activePeer.name}...`}
                maxLength={1000}
                className="flex-1 h-10 px-4 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending}
                aria-label="إرسال"
                className="w-10 h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <SendHorizontal className="w-4 h-4 rotate-180" />
              </button>
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
}

interface FloatingChatBoxProps {
  currentUser: AuthUser;
  peer: PublicUser;
  onClose: () => void;
  onMessagesRead: () => void;
}

export function FloatingChatBox({
  currentUser,
  peer,
  onClose,
  onMessagesRead,
}: FloatingChatBoxProps) {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getMessages(peer.id).then((res) => {
      setMessages(res.messages);
      onMessagesRead();
    });
  }, [peer.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const { message } = await api.sendMessage(peer.id, trimmed);
      setMessages((prev) => [...prev, message]);
      setText('');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-14 md:bottom-0 left-4 z-40 w-80 bg-white dark:bg-[#141618] rounded-t-2xl border border-b-0 border-[#E5E7EB] dark:border-[#26292B] shadow-2xl flex flex-col h-96">
      <div className="px-3 py-2.5 border-b border-[#E5E7EB] dark:border-[#26292B] flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar user={peer} size="sm" showOnline />
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">{peer.name}</p>
            <p className="text-[11px] text-[#15803D] dark:text-[#22C55E]">
              {peer.isOnline ? 'متصل الآن' : 'غير متصل'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الدردشة"
          className="w-7 h-7 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.map((m) => {
          const mine = m.senderId === currentUser.id;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
              <div
                className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                  mine
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6]'
                }`}
              >
                {m.content}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="p-2 border-t border-[#E5E7EB] dark:border-[#26292B] flex items-center gap-1.5"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="اكتب رسالة..."
          maxLength={1000}
          className="flex-1 h-9 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          aria-label="إرسال"
          className="w-8 h-8 rounded-xl bg-[#15803D] text-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
        >
          <SendHorizontal className="w-3.5 h-3.5 rotate-180" />
        </button>
      </form>
    </div>
  );
}
