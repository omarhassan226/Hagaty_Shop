'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import type {
  CustomerNotificationDto,
  CustomerProfileAuthDto,
} from '@hagaty/shared-types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';

interface CustomerAuthContextValue {
  user: CustomerProfileAuthDto | null;
  loading: boolean;
  notifications: CustomerNotificationDto[];
  unreadNotifs: number;
  refreshAuth: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  logout: () => Promise<void>;
  requestOpenChat: () => void;
  openChatTick: number;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue>({
  user: null,
  loading: true,
  notifications: [],
  unreadNotifs: 0,
  refreshAuth: async () => {},
  refreshNotifications: async () => {},
  logout: async () => {},
  requestOpenChat: () => {},
  openChatTick: 0,
});

export function CustomerAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.startsWith('/en') ? 'en' : 'ar';

  const [user, setUser] = useState<CustomerProfileAuthDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<CustomerNotificationDto[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [liveToast, setLiveToast] = useState<CustomerNotificationDto | null>(null);
  const [openChatTick, setOpenChatTick] = useState(0);

  async function refreshNotifications() {
    try {
      const res = await fetch(`${API_URL}/me/notifications`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json.data) {
        setNotifications(json.data.items ?? []);
        setUnreadNotifs(json.data.unreadCount ?? 0);
      }
    } catch {
      // ignore
    }
  }

  async function refreshAuth() {
    try {
      const res = await fetch(`${API_URL}/me`, { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.data?.user) {
          setUser(json.data.user);
          await refreshNotifications();
          return;
        }
      }
      setUser(null);
      setNotifications([]);
      setUnreadNotifs(0);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {});
    setUser(null);
    setNotifications([]);
    setUnreadNotifs(0);
  }

  function requestOpenChat() {
    setOpenChatTick((t) => t + 1);
  }

  useEffect(() => {
    refreshAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time customer notifications (order updates + admin chat replies)
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on(
      'customer:notification:new',
      (payload: { notification?: CustomerNotificationDto }) => {
        if (!payload?.notification) return;
        const n = payload.notification;
        setNotifications((prev) => {
          if (prev.some((x) => x.id === n.id)) return prev;
          setUnreadNotifs((c) => c + 1);
          return [n, ...prev];
        });
        setLiveToast(n);
        window.setTimeout(() => {
          setLiveToast((cur) => (cur?.id === n.id ? null : cur));
        }, 7000);
      },
    );

    // Keep badge synced on reconnect, tab focus, and a light 15s fallback poll
    socket.on('connect', () => {
      if (user?.id) void refreshNotifications();
    });

    const onFocus = () => {
      if (user?.id) void refreshNotifications();
    };
    window.addEventListener('focus', onFocus);

    const pollId = user?.id
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            void refreshNotifications();
          }
        }, 15000)
      : null;

    return () => {
      window.removeEventListener('focus', onFocus);
      if (pollId) window.clearInterval(pollId);
      socket.disconnect();
    };
  }, [user?.id]);

  function handleToastClick(n: CustomerNotificationDto) {
    setLiveToast(null);
    if (n.type === 'new_message') {
      requestOpenChat();
      return;
    }
    const target = n.route.startsWith('/') ? `/${locale}${n.route}` : `/${locale}/${n.route}`;
    router.push(target);
  }

  return (
    <CustomerAuthContext.Provider
      value={{
        user,
        loading,
        notifications,
        unreadNotifs,
        refreshAuth,
        refreshNotifications,
        logout,
        requestOpenChat,
        openChatTick,
      }}
    >
      {children}
      {liveToast && (
        <button
          type="button"
          onClick={() => handleToastClick(liveToast)}
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          className="fixed top-20 end-4 z-[90] text-start bg-slate-900 text-white border border-teal-400 rounded-2xl shadow-2xl p-4 max-w-sm hover:bg-slate-800 transition-colors"
        >
          <div className="flex items-center gap-2 font-bold text-sm text-teal-300">
            <span>🔔</span>
            <span>{liveToast.title}</span>
          </div>
          <div className="text-xs text-slate-200 mt-1">{liveToast.body}</div>
          <div className="text-[11px] text-amber-300 font-semibold mt-2">
            {locale === 'ar' ? 'اضغط للانتقال مباشرة ←' : 'Click to view →'}
          </div>
        </button>
      )}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
