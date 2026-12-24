'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import { Headphones, MessageCircle, Reply, Send, Smile, X } from 'lucide-react';
import type { ChatMessageDto, ChatMessageReplyDto, ConversationDto } from '@hagaty/shared-types';
import { trackEvent } from '../lib/tracker';
import { useCustomerAuth } from './CustomerAuthProvider';
import { Spinner } from './Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';

export function SupportChatWidget() {
  const pathname = usePathname();
  const isEn = pathname?.startsWith('/en');
  const { openChatTick, user } = useCustomerAuth();

  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<ConversationDto | null>(null);
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (openChatTick > 0) setOpen(true);
  }, [openChatTick]);

  useEffect(() => {
    // Reset in-memory chat whenever customer logs in, registers, or logs out
    setConversation(null);
    setMessages([]);
    if (user) {
      setName(user.name);
      setPhone(user.phone);
    } else {
      setName('');
      setPhone('');
    }
    if (open) {
      fetchCurrent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageReplyDto | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [footerLift, setFooterLift] = useState(0);

  const sendingRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Lift the floating support button cleanly above the footer whenever the footer enters the viewport
  useEffect(() => {
    let rafId = 0;
    const updateFooterLift = () => {
      const footer = document.querySelector('footer');
      if (footer) {
        const rect = footer.getBoundingClientRect();
        const overlap = Math.max(0, window.innerHeight - rect.top);
        setFooterLift(overlap > 0 ? overlap + 12 : 0);
      } else {
        setFooterLift(0);
      }
    };
    const onScrollOrResize = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(updateFooterLift);
    };
    updateFooterLift();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [pathname]);

  const EMOJIS = ['😊', '❤️', '👍', '🙏', '🎉', '🎁', '✨', '🔥', '😍', '👏', '👌', '💯', '📦', '🚚', '💬', '😅'];

  async function fetchCurrent() {
    try {
      const res = await fetch(`${API_URL}/conversations/me`, {
        credentials: 'include',
      });
      const json = await res.json();
      if (json?.success && json.data?.conversation) {
        setConversation(json.data.conversation);
        setMessages(json.data.messages ?? []);
      }
    } catch {
      // ignore offline
    }
  }

  useEffect(() => {
    if (open) {
      fetchCurrent();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !conversation) return;
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('chat:join', { conversationId: conversation.id });
      // Recover any missed messages after reconnect
      fetchCurrent();
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('chat:message:new', (payload: { message?: ChatMessageDto }) => {
      if (!payload?.message || payload.message.conversationId !== conversation.id) return;
      setMessages((prev) =>
        prev.some((m) => m.id === payload.message!.id)
          ? prev
          : [...prev, payload.message!],
      );
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversation?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const productSlugMatch = pathname?.match(/\/products\/([^/?]+)/);
      const res = await fetch(`${API_URL}/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          initialMessage: text,
          relatedProductSlug: productSlugMatch?.[1],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر بدء المحادثة');
        return;
      }
      setConversation(json.data.conversation);
      setMessages([json.data.message]);
      setText('');
      trackEvent('chat_started');
    } catch {
      setError('تعذر الاتصال بالخادم، حاول مجددًا');
    } finally {
      setSending(false);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!conversation || !trimmed || sendingRef.current) return;
    sendingRef.current = true;
    const activeReply = replyTo;
    setText('');
    setReplyTo(null);
    setEmojiOpen(false);
    setError(null);
    setSending(true);
    try {
      const res = await fetch(`${API_URL}/conversations/${conversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          text: trimmed,
          replyTo: activeReply || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setText(trimmed);
        setReplyTo(activeReply);
        setError(json?.error?.message || 'تعذر إرسال الرسالة');
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === json.data.id) ? prev : [...prev, json.data],
      );
    } catch {
      setText(trimmed);
      setReplyTo(activeReply);
      setError('تعذر إرسال الرسالة');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div
      style={!open ? { bottom: `${20 + footerLift}px` } : undefined}
      className={`fixed z-50 transition-[bottom] duration-150 ease-out ${
        open
          ? 'bottom-3 inset-x-3 sm:inset-x-auto sm:end-5 sm:bottom-5'
          : 'end-4 sm:end-5'
      }`}
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="bg-slate-950 hover:bg-brand-primary text-white font-bold px-4 py-3 rounded-full shadow-xl border border-white/10 text-sm flex items-center gap-2 transition-all hover:scale-105"
        >
          <MessageCircle className="w-4 h-4 text-teal-400" />
          <span>{isEn ? 'Live Support' : 'تحدث معنا'}</span>
        </button>
      ) : (
        <div className="w-full sm:w-[370px] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78dvh] sm:max-h-[520px]">
          <div className="bg-slate-950 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-brand-primary/20 text-teal-400 inline-flex items-center justify-center">
                <Headphones className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-sm">
                  {isEn ? 'HAGATY Support' : 'دعم عملاء حاجاتي'}
                </div>
                <div className="text-[11px] text-slate-300">
                  {connected
                    ? isEn ? 'Connected live' : 'متصل مباشرة'
                    : isEn ? 'Leave a message anytime (10 AM – 10 PM)' : 'اترك رسالتك وسنرد عليك (10 ص – 10 م)'}
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-white/70 hover:text-white p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!conversation ? (
            <form onSubmit={handleStart} className="p-4 space-y-3">
              <p className="text-xs text-slate-600">
                {isEn
                  ? 'Start a quick chat with our team — no account needed.'
                  : 'ابدأ محادثة سريعة مع فريق حاجاتي بخصوص أي منتج أو طلب.'}
              </p>
              <input
                required
                placeholder={isEn ? 'Your name *' : 'الاسم *'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                dir="ltr"
                placeholder={isEn ? 'Mobile (010...)' : 'رقم الموبايل (010...)'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder={isEn ? 'How can we help?' : 'كيف يمكننا مساعدتك؟'}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={sending}
                className="w-full bg-brand-primary hover:bg-brand-dark text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
              >
                {sending && <Spinner size="sm" />}
                <span>
                  {sending
                    ? isEn ? 'Sending...' : 'جاري الإرسال...'
                    : isEn ? 'Start Chat' : 'بدء المحادثة'}
                </span>
              </button>
            </form>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50 min-h-[240px]">
                {messages.map((m) => {
                  const isCust = m.senderType === 'customer';
                  return (
                    <div
                      key={m.id}
                      className={`group flex items-end gap-1.5 ${isCust ? 'justify-end' : 'justify-start'}`}
                    >
                      {isCust && (
                        <button
                          type="button"
                          title={isEn ? 'Reply' : 'رد على الرسالة'}
                          onClick={() =>
                            setReplyTo({
                              messageId: m.id,
                              text: m.text.slice(0, 140),
                              senderType: m.senderType,
                            })
                          }
                          className="opacity-60 hover:opacity-100 text-slate-400 hover:text-brand-primary p-1"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          isCust
                            ? 'bg-brand-primary text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {m.replyTo && (
                          <div
                            className={`mb-1.5 px-2 py-1 rounded-lg border-s-2 text-[11px] truncate ${
                              isCust
                                ? 'bg-white/15 border-amber-300 text-teal-50'
                                : 'bg-slate-100 border-brand-primary text-slate-600'
                            }`}
                          >
                            {m.replyTo.text}
                          </div>
                        )}
                        <div>{m.text}</div>
                        <div
                          className={`text-[10px] mt-1 ${
                            isCust ? 'text-teal-100' : 'text-slate-400'
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      {!isCust && (
                        <button
                          type="button"
                          title={isEn ? 'Reply' : 'رد على الرسالة'}
                          onClick={() =>
                            setReplyTo({
                              messageId: m.id,
                              text: m.text.slice(0, 140),
                              senderType: m.senderType,
                            })
                          }
                          className="opacity-60 hover:opacity-100 text-slate-400 hover:text-brand-primary p-1"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {replyTo && (
                <div className="px-3 py-2 bg-brand-soft border-t border-teal-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-brand-dark text-[11px]">
                      {isEn ? 'Replying to:' : 'الرد على:'}
                    </div>
                    <div className="text-slate-600 truncate">{replyTo.text}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {emojiOpen && (
                <div className="px-3 py-2 bg-surface border-t border-slate-200 flex flex-wrap gap-1.5">
                  {EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setText((t) => t + em)}
                      className="w-7 h-7 rounded-lg hover:bg-slate-100 text-base flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="p-3 border-t border-slate-200 bg-white flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setEmojiOpen((o) => !o)}
                  title={isEn ? 'Emojis' : 'إيموجي'}
                  className="w-9 h-9 rounded-xl border border-slate-200 hover:border-brand-primary text-slate-600 hover:text-amber-500 flex items-center justify-center shrink-0"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={isEn ? 'Type a message...' : 'اكتب رسالتك...'}
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm min-w-0"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shrink-0"
                >
                  {sending ? <Spinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{isEn ? 'Send' : 'إرسال'}</span>
                </button>
              </form>
              {error && <p className="px-3 pb-2 text-xs text-red-600">{error}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
