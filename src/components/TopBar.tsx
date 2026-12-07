import {
  BellRing,
  CheckCheck,
  Compass,
  IdCard,
  LogOut,
  MessagesSquare,
  Moon,
  Newspaper,
  Search,
  Sun,
  UsersRound,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AuthUser, NotificationItem, PublicPlatformConfig, PublicUser } from '../types';
import { formatRelativeTimeAr } from '../lib/api';
import { Avatar } from './Avatar';
import { DawebnaLogo } from './DawebnaLogo';

export type MainView = 'feed' | 'friends' | 'groups' | 'profile' | 'messages';

interface TopBarProps {
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  activeView: MainView;
  onNavigate: (view: MainView, targetUserId?: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  notifications: NotificationItem[];
  onReadAllNotifications: () => void;
  unreadMessagesCount: number;
  darkMode: boolean;
  onToggleDark: () => void;
  demoAccounts: PublicUser[];
  onSwitchDemo: (userId: string) => void;
  onLogout: () => void;
}

export function TopBar({
  currentUser,
  platformConfig,
  activeView,
  onNavigate,
  searchQuery,
  onSearchChange,
  notifications,
  onReadAllNotifications,
  unreadMessagesCount,
  darkMode,
  onToggleDark,
  demoAccounts,
  onSwitchDemo,
  onLogout,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const brandName = platformConfig?.branding.platformName || 'Dawebna';
  const allowThemeSwitch = platformConfig?.branding.allowThemeSwitch ?? true;
  const enableSearch = platformConfig?.modules.enableGlobalSearch ?? true;
  const enableFriends = platformConfig?.modules.enableFriendsSystem ?? true;
  const enableGroups = platformConfig?.modules.enableGroups ?? true;
  const enableMessages = platformConfig?.modules.enableDirectMessages ?? true;
  const enableNotifications = platformConfig?.modules.enableNotifications ?? true;
  const allowDemoSwitch = platformConfig?.registrationRules.allowDemoLogin ?? true;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems: { id: MainView; label: string; icon: typeof Newspaper; badge?: number }[] = [
    { id: 'feed', label: 'الموجز', icon: Newspaper },
    ...(enableFriends
      ? [
          {
            id: 'friends' as const,
            label: 'شبكتي',
            icon: UsersRound,
            badge: currentUser.friendRequestsReceived.length || undefined,
          },
        ]
      : []),
    ...(enableGroups ? [{ id: 'groups' as const, label: 'الدوائر', icon: Compass }] : []),
    { id: 'profile', label: 'ملفي', icon: IdCard },
  ];

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#141618]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#26292B] px-3 md:px-6">
      <div className="max-w-[1440px] mx-auto h-full flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand & Search */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('feed')}
            className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A] rounded-lg"
          >
            <DawebnaLogo size="sm" brandName={brandName} />
          </button>

          {enableSearch && (
            <div className="relative hidden sm:block w-52 lg:w-64">
              <Search className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={`ابحث في ${brandName}...`}
                aria-label={`ابحث في ${brandName}`}
                className="w-full h-9 pr-9 pl-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] border border-transparent focus:border-[#16A34A] focus:bg-white dark:focus:bg-[#141618] focus:outline-none transition-colors"
              />
            </div>
          )}
        </div>

        {/* Zone 2: Navigation Links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-2 h-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id, item.id === 'profile' ? currentUser.id : undefined)}
                className={`relative px-4 py-2 rounded-xl inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#15803D]/10 dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E]'
                    : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] hover:text-[#111315] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                {item.badge ? (
                  <span className="tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-[#DC2626] text-white leading-none">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utility & Account Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {enableMessages && (
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              aria-label="الدردشة"
              title="الدردشة"
              className={`relative w-10 h-10 rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                activeView === 'messages'
                  ? 'bg-[#15803D] text-white'
                  : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32]'
              }`}
            >
              <MessagesSquare className="w-5 h-5" />
              {unreadMessagesCount > 0 && (
                <span className="tabular-nums absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-md bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          )}

          {/* Notifications Dropdown */}
          {enableNotifications && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="التنبيهات"
                title="التنبيهات"
                className={`relative w-10 h-10 rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                  notifOpen
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32]'
                }`}
              >
                <BellRing className="w-5 h-5" />
                {unreadNotifs > 0 && (
                  <span className="tabular-nums absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-md bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#141618] rounded-2xl shadow-xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB] dark:border-[#26292B]">
                    <h3 className="font-bold text-base">التنبيهات</h3>
                    {unreadNotifs > 0 && (
                      <button
                        type="button"
                        onClick={() => onReadAllNotifications()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#22C55E] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-4 h-4" />
                        <span>قراءة الكل</span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                        لا توجد تنبيهات حالياً
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.type === 'friend_request' || n.type === 'friend_accept') {
                              onNavigate('friends');
                            } else {
                              onNavigate('feed');
                            }
                          }}
                          className={`w-full text-right px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] ${
                            !n.read ? 'bg-[#15803D]/5 dark:bg-[#22C55E]/10' : ''
                          }`}
                        >
                          <Avatar user={n.actor} size="md" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-[#111315] dark:text-[#F3F4F6] leading-snug">
                              <span className="font-semibold">{n.actor?.name || 'مستخدم'} </span>
                              {n.text}
                            </p>
                            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                              {formatRelativeTimeAr(n.createdAt)}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {allowThemeSwitch && (
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'التبديل إلى الخلفية البيضاء' : 'التبديل إلى الخلفية السوداء'}
              title={darkMode ? 'الوضع الأبيض' : 'الوضع الأسود'}
              className="w-10 h-10 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-5 h-5 text-[#22C55E]" /> : <Moon className="w-5 h-5" />}
            </button>
          )}

          {/* Account Menu (Public users only — zero admin link exposure) */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="قائمة الحساب"
              className="rounded-xl focus-visible:outline-2 focus-visible:outline-[#16A34A] cursor-pointer"
            >
              <Avatar user={currentUser} size="md" />
            </button>

            {menuOpen && (
              <div className="absolute left-0 mt-2 w-72 bg-white dark:bg-[#141618] rounded-2xl shadow-xl border border-[#E5E7EB] dark:border-[#26292B] p-2 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('profile', currentUser.id);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                >
                  <Avatar user={currentUser} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{currentUser.name}</p>
                    <p className="text-xs text-[#15803D] dark:text-[#22C55E]">عرض ملفي الشخصي</p>
                  </div>
                </button>

                {allowDemoSwitch && demoAccounts.length > 0 && (
                  <div className="my-2 pt-2 border-t border-[#E5E7EB] dark:border-[#26292B]">
                    <p className="px-2.5 py-1 text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                      تبديل سريع بين الحسابات
                    </p>
                    {demoAccounts
                      .filter((acc) => acc.id !== currentUser.id)
                      .map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSwitchDemo(acc.id);
                          }}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                        >
                          <Avatar user={acc} size="sm" />
                          <span className="text-sm font-medium truncate">{acc.name}</span>
                        </button>
                      ))}
                  </div>
                )}

                <div className="pt-1 border-t border-[#E5E7EB] dark:border-[#26292B]">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 text-sm font-semibold text-[#DC2626] dark:text-[#EF4444] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>تسجيل الخروج / حساب جديد</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
