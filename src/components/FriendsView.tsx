import { Check, MessagesSquare, UserMinus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser, PublicUser } from '../types';
import { api } from '../lib/api';
import { Avatar } from './Avatar';

interface FriendsViewProps {
  currentUser: AuthUser;
  users: PublicUser[];
  onRefreshUsers: () => Promise<void>;
  onUserUpdated: (user: AuthUser) => void;
  onOpenProfile: (userId: string) => void;
  onOpenChat: (user: PublicUser) => void;
}

export function FriendsView({
  currentUser,
  users,
  onRefreshUsers,
  onUserUpdated,
  onOpenProfile,
  onOpenChat,
}: FriendsViewProps) {
  const [tab, setTab] = useState<'all' | 'requests' | 'suggestions'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const others = users.filter((u) => u.id !== currentUser.id);
  const requests = others.filter((u) => u.friendshipStatus === 'request_received');
  const friends = others.filter((u) => u.friendshipStatus === 'friend');
  const suggestions = others.filter(
    (u) => u.friendshipStatus === 'none' || u.friendshipStatus === 'request_sent',
  );

  async function handleAction(fn: () => Promise<{ user: AuthUser }>, targetId: string) {
    setBusyId(targetId);
    try {
      const res = await fn();
      onUserUpdated(res.user);
      await onRefreshUsers();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">شبكتي</h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
            {friends.length} في شبكتك · {requests.length} طلب تواصل
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#1F2225] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'all'
                ? 'bg-white dark:bg-[#141618] text-[#15803D] dark:text-[#22C55E] shadow-sm'
                : 'text-[#6B7280] dark:text-[#9CA3AF]'
            }`}
          >
            الأصدقاء ({friends.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'requests'
                ? 'bg-white dark:bg-[#141618] text-[#DC2626] dark:text-[#EF4444] shadow-sm'
                : 'text-[#6B7280] dark:text-[#9CA3AF]'
            }`}
          >
            الطلبات ({requests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('suggestions')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'suggestions'
                ? 'bg-white dark:bg-[#141618] text-[#15803D] dark:text-[#22C55E] shadow-sm'
                : 'text-[#6B7280] dark:text-[#9CA3AF]'
            }`}
          >
            اكتشف ({suggestions.length})
          </button>
        </div>
      </div>

      {/* Friend Requests Section */}
      {(tab === 'requests' || (tab === 'all' && requests.length > 0)) && (
        <section className="space-y-3">
          <h2 className="text-base font-bold px-1">طلبات التواصل</h2>
          {requests.length === 0 ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              لا توجد طلبات معلقة حالياً
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {requests.map((u) => (
                <div
                  key={u.id}
                  className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex flex-col gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(u.id)}
                    className="flex items-center gap-3 text-right cursor-pointer"
                  >
                    <Avatar user={u} size="lg" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm hover:text-[#15803D] dark:hover:text-[#22C55E] truncate">
                        {u.name}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                        {u.city} · {u.mutualFriendsCount || 0} مشتركين
                      </p>
                    </div>
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleAction(() => api.respondFriendRequest(u.id, 'accept'), u.id)}
                      className="h-9 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      <span>قبول</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleAction(() => api.respondFriendRequest(u.id, 'decline'), u.id)}
                      className="h-9 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 hover:bg-[#FECACA] dark:hover:bg-[#DC2626]/25 text-[#DC2626] dark:text-[#EF4444] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <X className="w-4 h-4" />
                      <span>تجاهل</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Friends List */}
      {tab === 'all' && (
        <section className="space-y-3">
          <h2 className="text-base font-bold px-1">أعضاء شبكتك</h2>
          {friends.length === 0 ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              لم تضف أحداً إلى شبكتك بعد. استكشف الأعضاء الجدد!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {friends.map((u) => (
                <div
                  key={u.id}
                  className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex flex-col gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(u.id)}
                    className="flex items-center gap-3 text-right cursor-pointer"
                  >
                    <Avatar user={u} size="lg" showOnline />
                    <div className="min-w-0">
                      <p className="font-bold text-sm hover:text-[#15803D] dark:hover:text-[#22C55E] truncate">
                        {u.name}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 truncate">
                        {u.work || u.city}
                      </p>
                    </div>
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenChat(u)}
                      className="h-9 rounded-xl bg-[#15803D]/10 dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#15803D] hover:text-white transition-colors cursor-pointer"
                    >
                      <MessagesSquare className="w-4 h-4" />
                      <span>دردشة</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleAction(() => api.removeFriend(u.id), u.id)}
                      className="h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] hover:text-[#DC2626] dark:hover:text-[#EF4444] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <UserMinus className="w-4 h-4" />
                      <span>إزالة</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Suggestions */}
      {(tab === 'suggestions' || tab === 'all') && suggestions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold px-1">أعضاء قد تود متابعتهم</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {suggestions.map((u) => {
              const sent = u.friendshipStatus === 'request_sent';
              return (
                <div
                  key={u.id}
                  className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex flex-col gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(u.id)}
                    className="flex items-center gap-3 text-right cursor-pointer"
                  >
                    <Avatar user={u} size="lg" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm hover:text-[#15803D] dark:hover:text-[#22C55E] truncate">
                        {u.name}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                        {u.city} · {u.mutualFriendsCount || 0} مشتركين
                      </p>
                    </div>
                  </button>

                  {sent ? (
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleAction(() => api.removeFriend(u.id), u.id)}
                      className="h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] cursor-pointer"
                    >
                      تم إرسال الدعوة (إلغاء)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleAction(() => api.sendFriendRequest(u.id), u.id)}
                      className="h-9 rounded-xl bg-[#15803D]/10 dark:bg-[#22C55E]/15 hover:bg-[#15803D] text-[#15803D] dark:text-[#22C55E] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>إضافة للشبكة</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
