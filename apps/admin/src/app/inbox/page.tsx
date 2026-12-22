'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { io } from 'socket.io-client';
import type { ChatMessageDto, ConversationDto } from '@hagaty/shared-types';
import { AdminShell } from '../../components/AdminShell';
import { adminFetch } from '../../lib/api';
import { useAdminLocale } from '../../lib/i18n';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';

export default function AdminInboxPage() {
  const { locale, t } = useAdminLocale();
  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [selected, setSelected] = useState<ConversationDto | null>(null);
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [replyText, setReplyText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function loadConversations() {
    const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
    const res = await adminFetch<ConversationDto[]>(`/admin/conversations${qs}`);
    if (res.ok && res.data) setConversations(res.data);
  }

  async function openConversation(c: ConversationDto) {
    setSelected(c);
    const res = await adminFetch<{
      conversation: ConversationDto;
      messages: ChatMessageDto[];
    }>(`/admin/conversations/${c.id}/messages`);
    if (res.ok && res.data) {
      setSelected(res.data.conversation);
      setMessages(res.data.messages);
      setConversations((prev) =>
        prev.map((x) => (x.id === res.data!.conversation.id ? res.data!.conversation : x)),
      );
    }
  }

  useEffect(() => {
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('chat:conversation:updated', (payload: { conversation?: ConversationDto }) => {
      if (!payload?.conversation) return;
      const updated = payload.conversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === updated.id);
        return exists
          ? [updated, ...prev.filter((c) => c.id !== updated.id)]
          : [updated, ...prev];
      });
    });

    socket.on('chat:message:new', (payload: { message?: ChatMessageDto }) => {
      if (!payload?.message) return;
      setSelected((cur) => {
        if (cur && cur.id === payload.message!.conversationId) {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.message!.id)
              ? prev
              : [...prev, payload.message!],
          );
        }
        return cur;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleReply(e: FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    const res = await adminFetch<ChatMessageDto>(
      `/admin/conversations/${selected.id}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ text: replyText.trim() }),
      },
    );
    if (res.ok && res.data) {
      setMessages((prev) =>
        prev.some((m) => m.id === res.data!.id) ? prev : [...prev, res.data!],
      );
      setReplyText('');
    }
  }

  async function toggleStatus(nextStatus: 'open' | 'closed') {
    if (!selected) return;
    const res = await adminFetch<ConversationDto>(
      `/admin/conversations/${selected.id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      },
    );
    if (res.ok && res.data) setSelected(res.data);
  }

  async function toggleBlock() {
    if (!selected) return;
    const res = await adminFetch<ConversationDto>(
      `/admin/conversations/${selected.id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isBlocked: !selected.isBlocked }),
      },
    );
    if (res.ok && res.data) setSelected(res.data);
  }

  return (
    <AdminShell>
      {() => (
        <div className="space-y-4 max-w-6xl">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-slate-900">{t.inbox}</h1>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">{locale === 'ar' ? 'الكل' : 'All'}</option>
              <option value="open">{locale === 'ar' ? 'مفتوحة' : 'Open'}</option>
              <option value="closed">{locale === 'ar' ? 'مغلقة' : 'Closed'}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[540px]">
            <div
              className={`bg-white rounded-2xl border border-slate-200 overflow-y-auto divide-y divide-slate-100 ${
                selected ? 'hidden lg:block' : 'block'
              }`}
            >
              {conversations.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  {locale === 'ar' ? 'لا توجد محادثات حاليًا' : 'No conversations yet'}
                </div>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => openConversation(c)}
                    className={`w-full text-start p-4 hover:bg-slate-50 transition-colors ${
                      selected?.id === c.id ? 'bg-teal-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{c.customerName}</span>
                      {c.unreadCountAdmin > 0 && (
                        <span className="bg-teal-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {c.unreadCountAdmin}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-slate-500">{c.customerPhone}</div>
                    <div className="text-xs text-slate-600 truncate mt-1">
                      {c.lastMessagePreview}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div
              className={`lg:col-span-2 bg-white rounded-2xl border border-slate-200 flex flex-col ${
                selected ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {!selected ? (
                <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                  {locale === 'ar' ? 'اختر محادثة لعرض الرسائل والرد' : 'Select a conversation'}
                </div>
              ) : (
                <>
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(null)}
                        className="lg:hidden text-xs bg-slate-100 px-2.5 py-1.5 rounded-lg font-bold text-slate-700"
                      >
                        {locale === 'ar' ? '→ المحادثات' : '← Chats'}
                      </button>
                      <div>
                        <div className="font-bold text-slate-900">{selected.customerName}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {selected.customerPhone}
                          {selected.relatedProductSlug ? ` • Product: ${selected.relatedProductSlug}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <button
                        onClick={() =>
                          toggleStatus(selected.status === 'closed' ? 'open' : 'closed')
                        }
                        className="border border-slate-300 px-3 py-1.5 rounded-lg font-semibold"
                      >
                        {selected.status === 'closed'
                          ? locale === 'ar' ? 'إعادة فتح' : 'Reopen'
                          : locale === 'ar' ? 'إغلاق' : 'Close'}
                      </button>
                      <button
                        onClick={toggleBlock}
                        className="border border-red-200 bg-red-50 text-red-700 px-3 py-1.5 rounded-lg font-semibold"
                      >
                        {selected.isBlocked
                          ? locale === 'ar' ? 'إلغاء الحظر' : 'Unblock'
                          : locale === 'ar' ? 'حظر' : 'Block'}
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50 max-h-[380px]">
                    {messages.map((m) => {
                      const isAdmin = m.senderType !== 'customer';
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                              isAdmin
                                ? 'bg-teal-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-900'
                            }`}
                          >
                            <div>{m.text}</div>
                            <div
                              className={`text-[10px] mt-1 ${
                                isAdmin ? 'text-teal-100' : 'text-slate-400'
                              }`}
                            >
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>

                  <form
                    onSubmit={handleReply}
                    className="p-3 border-t border-slate-200 flex gap-2"
                  >
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={locale === 'ar' ? 'اكتب ردك للعميل...' : 'Type your reply...'}
                      className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-5 py-2 rounded-xl text-sm"
                    >
                      {locale === 'ar' ? 'إرسال' : 'Send'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
