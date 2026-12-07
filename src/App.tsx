/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Bookmark,
  Check,
  Compass,
  IdCard,
  MessagesSquare,
  Newspaper,
  Search,
  UserPlus,
  UsersRound,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { PostComposer } from './components/CreatePostModal';
import { DawebnaLogo } from './components/DawebnaLogo';
import { FriendsView } from './components/FriendsView';
import { GroupsView } from './components/GroupsView';
import { FloatingChatBox, MessagesView } from './components/MessengerPanel';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { StoriesStrip } from './components/StoriesStrip';
import { type MainView, TopBar } from './components/TopBar';
import { api, setAuthToken } from './lib/api';
import type {
  AuthUser,
  GroupItem,
  NotificationItem,
  PostItem,
  PublicPlatformConfig,
  PublicUser,
  StoryItem,
} from './types';

const ADMIN_ROUTE_PATH = '/dawebna-ctrl';

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [platformConfig, setPlatformConfig] = useState<PublicPlatformConfig | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<PublicUser[]>([]);
  const [booting, setBooting] = useState(true);

  const [activeView, setActiveView] = useState<MainView>('feed');
  const [profileUserId, setProfileUserId] = useState<string>('');
  const [feedFilter, setFeedFilter] = useState<'all' | 'friends' | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const [activeChatPeer, setActiveChatPeer] = useState<PublicUser | null>(null);
  const [messagesPeerId, setMessagesPeerId] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const userToggledThemeRef = useRef(false);

  const isAdminRoute = routePath === ADMIN_ROUTE_PATH;

  useEffect(() => {
    function handlePopState() {
      setRoutePath(window.location.pathname);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadWorkspaceData = useCallback(
    async (uid: string, filterVal: 'all' | 'friends' | 'saved' = 'all', q = '') => {
      const [postsRes, storiesRes, usersRes, groupsRes, notifsRes, msgsRes] = await Promise.all([
        api.getPosts({ filter: filterVal, q }),
        api.getStories(),
        api.getUsers(),
        api.getGroups(),
        api.getNotifications(),
        api.getMessages(),
      ]);
      setPosts(postsRes.posts);
      setStories(storiesRes.stories);
      setUsers(usersRes.users);
      setGroups(groupsRes.groups);
      setNotifications(notifsRes.notifications);
      const unread = msgsRes.messages.filter((m) => m.receiverId === uid && !m.read).length;
      setUnreadMessagesCount(unread);
    },
    [],
  );

  const refreshConfig = useCallback(async () => {
    try {
      const { config } = await api.getConfig();
      setPlatformConfig(config);
      document.title = `${config.branding.platformName} — مساحة التواصل والمجتمعات`;
      if (!userToggledThemeRef.current || !config.branding.allowThemeSwitch) {
        setDarkMode(config.branding.defaultTheme === 'dark');
      }
      return config;
    } catch {
      return null;
    }
  }, []);

  // Initial boot: fetch config and enter public session when not on private admin route
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const cfg = await refreshConfig();
        if (!active) return;

        if (routePath === ADMIN_ROUTE_PATH) {
          return;
        }
        if (cfg?.security.maintenanceMode) {
          return;
        }
        if (cfg && !cfg.registrationRules.allowDemoLogin) {
          return;
        }

        const { accounts } = await api.getDemoAccounts();
        if (!active) return;
        setDemoAccounts(accounts);
        if (accounts.length > 0 && !currentUser) {
          const { token, user } = await api.loginDemo(accounts[0].id);
          if (!active) return;
          setAuthToken(token);
          setCurrentUser(user);
          setProfileUserId(user.id);
          await loadWorkspaceData(user.id, 'all', '');
        }
      } finally {
        if (active) setBooting(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadWorkspaceData, refreshConfig, routePath]);

  // Reload posts when feedFilter or searchQuery changes
  useEffect(() => {
    if (!currentUser || isAdminRoute || platformConfig?.security.maintenanceMode) return;
    const timer = setTimeout(() => {
      api
        .getPosts({ filter: feedFilter, q: searchQuery })
        .then((res) => setPosts(res.posts))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [currentUser?.id, feedFilter, searchQuery, isAdminRoute, platformConfig?.security.maintenanceMode]);

  async function refreshMessagesCount(uid: string) {
    const res = await api.getMessages();
    setUnreadMessagesCount(res.messages.filter((m) => m.receiverId === uid && !m.read).length);
  }

  async function handleDemoLogin(userId: string) {
    const { token, user } = await api.loginDemo(userId);
    setAuthToken(token);
    setCurrentUser(user);
    setProfileUserId(user.id);
    setActiveChatPeer(null);
    setActiveView('feed');
    await loadWorkspaceData(user.id, 'all', '');
  }

  async function handleLogin(email: string, password: string) {
    const { token, user } = await api.login(email, password);
    setAuthToken(token);
    setCurrentUser(user);
    setProfileUserId(user.id);
    setActiveChatPeer(null);
    setActiveView('feed');
    await loadWorkspaceData(user.id, 'all', '');
  }

  async function handleRegister(payload: {
    name: string;
    email: string;
    password: string;
    city: string;
  }) {
    const { token, user } = await api.register(payload);
    setAuthToken(token);
    setCurrentUser(user);
    setProfileUserId(user.id);
    setActiveChatPeer(null);
    setActiveView('feed');
    await loadWorkspaceData(user.id, 'all', '');
  }

  function handleLogout() {
    setAuthToken(null);
    setCurrentUser(null);
    setActiveChatPeer(null);
    setPosts([]);
    setStories([]);
  }

  function handleNavigate(view: MainView, targetUserId?: string) {
    setActiveView(view);
    if (view === 'profile') {
      setProfileUserId(targetUserId || currentUser?.id || '');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenProfile(userId: string) {
    setProfileUserId(userId);
    setActiveView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleRefreshUsers() {
    const res = await api.getUsers();
    setUsers(res.users);
  }

  async function handleReadAllNotifications() {
    await api.readAllNotifications();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  const handleStoryViewed = useCallback(
    (sid: string) => {
      if (!currentUser) return;
      setStories((prev) =>
        prev.map((s) =>
          s.id === sid && !s.viewers.includes(currentUser.id)
            ? { ...s, viewers: [...s.viewers, currentUser.id] }
            : s,
        ),
      );
    },
    [currentUser?.id],
  );

  // Private Admin Route (/dawebna-ctrl)
  if (isAdminRoute) {
    return (
      <AdminPortal
        darkMode={darkMode}
        onToggleDark={() => {
          userToggledThemeRef.current = true;
          setDarkMode((d) => !d);
        }}
        onConfigUpdated={() => {
          refreshConfig();
        }}
        onExitToPublic={async () => {
          window.history.pushState({}, '', '/');
          setRoutePath('/');
          const cfg = await refreshConfig();
          if (currentUser && !cfg?.security.maintenanceMode) {
            await loadWorkspaceData(currentUser.id, feedFilter, searchQuery).catch(() => {});
          }
        }}
      />
    );
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] flex items-center justify-center">
        <div className="text-center space-y-3">
          <DawebnaLogo size="lg" brandName={platformConfig?.branding.platformName || 'Dawebna'} />
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">جاري تجهيز مساحتك...</p>
        </div>
      </div>
    );
  }

  // Maintenance Screen when enabled by Admin
  if (platformConfig?.security.maintenanceMode) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] text-[#111315] dark:text-[#F3F4F6] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#DC2626]/10 text-[#DC2626] mx-auto flex items-center justify-center">
            <Wrench className="w-6 h-6" />
          </div>
          <DawebnaLogo size="md" brandName={platformConfig.branding.platformName} />
          <h1 className="text-lg font-bold">المنصة في وضع الصيانة</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
            {platformConfig.security.maintenanceMessage}
          </p>
          <button
            type="button"
            onClick={() => refreshConfig()}
            className="h-10 px-5 rounded-xl bg-[#15803D] text-white text-xs font-bold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        demoAccounts={demoAccounts}
        platformConfig={platformConfig}
        onDemoLogin={handleDemoLogin}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  const modules = platformConfig?.modules;
  const branding = platformConfig?.branding;
  const enableStories = modules?.enableStories ?? true;
  const enablePostsComposer = modules?.enablePostsComposer ?? true;
  const enableFriends = modules?.enableFriendsSystem ?? true;
  const enableGroups = modules?.enableGroups ?? true;
  const enableMessages = modules?.enableDirectMessages ?? true;
  const enableBookmarks = modules?.enableBookmarks ?? true;
  const enableSearch = modules?.enableGlobalSearch ?? true;
  const showSuggestions = branding?.showRightSidebarSuggestions ?? true;
  const showContacts = branding?.showLeftSidebarContacts ?? true;
  const compact = branding?.compactDensity ?? false;

  const friendRequests = users.filter((u) => u.friendshipStatus === 'request_received');
  const friendsList = users.filter((u) => u.friendshipStatus === 'friend');
  const suggestedList = users.filter((u) => u.friendshipStatus === 'none').slice(0, 3);

  const announcementToneClass =
    branding?.announcementTone === 'red'
      ? 'bg-[#DC2626] text-white'
      : branding?.announcementTone === 'neutral'
        ? 'bg-[#111315] dark:bg-[#1F2225] text-white'
        : 'bg-[#15803D] text-white';

  return (
    <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] text-[#111315] dark:text-[#F3F4F6] pb-14 md:pb-6">
      <TopBar
        currentUser={currentUser}
        platformConfig={platformConfig}
        activeView={activeView}
        onNavigate={handleNavigate}
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          if (activeView !== 'feed' && v.trim()) setActiveView('feed');
        }}
        notifications={notifications}
        onReadAllNotifications={handleReadAllNotifications}
        unreadMessagesCount={unreadMessagesCount}
        darkMode={darkMode}
        onToggleDark={() => {
          userToggledThemeRef.current = true;
          setDarkMode((d) => !d);
        }}
        demoAccounts={demoAccounts}
        onSwitchDemo={handleDemoLogin}
        onLogout={handleLogout}
      />

      {/* Global Admin Announcement Banner */}
      {branding?.announcementEnabled && branding.announcementText && (
        <div className={`${announcementToneClass} px-4 py-2 text-center text-xs font-bold`}>
          {branding.announcementText}
        </div>
      )}

      {/* Read-Only Mode Notice */}
      {platformConfig?.security.readOnlyMode && (
        <div className="bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#991B1B] dark:text-[#FCA5A5] px-4 py-2 text-center text-xs font-semibold">
          المنصة في وضع القراءة فقط حالياً بقرار من الإدارة — يمكنك التصفح دون نشر مشاركات جديدة.
        </div>
      )}

      {/* Mobile Search Bar */}
      {enableSearch && (
        <div className="sm:hidden px-3 pt-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeView !== 'feed' && e.target.value.trim()) setActiveView('feed');
              }}
              placeholder={`ابحث في ${branding?.platformName || 'Dawebna'}...`}
              className="w-full h-9 pr-9 pl-3 rounded-xl bg-white dark:bg-[#141618] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
            />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <main className="max-w-[1440px] mx-auto px-3 md:px-6 pt-5">
        {activeView === 'feed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Right Sidebar (Profile Snapshot + Dawebna Navigation) */}
            <aside className="hidden lg:block lg:col-span-3 sticky top-[84px] space-y-4">
              {/* Compact Profile Card */}
              <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden">
                <div className="h-16 bg-gradient-to-l from-[#15803D] via-[#111315] to-[#DC2626] relative">
                  {currentUser.coverPhoto && (
                    <img
                      src={currentUser.coverPhoto}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80"
                    />
                  )}
                </div>
                <div className="px-4 pb-4 -mt-6 relative z-10">
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(currentUser.id)}
                    className="flex items-end gap-3 text-right cursor-pointer group"
                  >
                    <div className="ring-4 ring-white dark:ring-[#141618] rounded-2xl">
                      <Avatar user={currentUser} size="lg" />
                    </div>
                    <div className="pb-0.5 min-w-0">
                      <p className="font-bold text-sm truncate group-hover:text-[#15803D] dark:group-hover:text-[#22C55E]">
                        {currentUser.name}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                        {currentUser.city}
                      </p>
                    </div>
                  </button>

                  <div className="mt-4 pt-3 border-t border-[#E5E7EB] dark:border-[#26292B] grid grid-cols-2 gap-2 text-center">
                    <button
                      type="button"
                      onClick={() => enableFriends && handleNavigate('friends')}
                      className="py-1.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] transition-colors cursor-pointer"
                    >
                      <span className="block text-base font-extrabold tabular-nums text-[#15803D] dark:text-[#22C55E]">
                        {friendsList.length}
                      </span>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        في شبكتي
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => enableBookmarks && setFeedFilter('saved')}
                      className="py-1.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] transition-colors cursor-pointer"
                    >
                      <span className="block text-base font-extrabold tabular-nums text-[#DC2626] dark:text-[#EF4444]">
                        {currentUser.savedPostIds.length}
                      </span>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        المحفوظات
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Navigation Shortcuts */}
              <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setFeedFilter('all');
                    handleNavigate('feed');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-right transition-colors cursor-pointer ${
                    feedFilter === 'all'
                      ? 'bg-[#15803D]/10 dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E]'
                      : 'hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Newspaper className="w-5 h-5" />
                    <span className="font-semibold text-sm">الموجز العام</span>
                  </span>
                </button>

                {enableFriends && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('friends')}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <UsersRound className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
                      <span className="font-semibold text-sm">شبكتي</span>
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                      {friendsList.length}
                    </span>
                  </button>
                )}

                {enableGroups && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('groups')}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Compass className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
                      <span className="font-semibold text-sm">الدوائر</span>
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                      {groups.length}
                    </span>
                  </button>
                )}

                {enableBookmarks && (
                  <button
                    type="button"
                    onClick={() => setFeedFilter((f) => (f === 'saved' ? 'all' : 'saved'))}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-right transition-colors cursor-pointer ${
                      feedFilter === 'saved'
                        ? 'bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#EF4444]'
                        : 'hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Bookmark className="w-5 h-5 text-[#DC2626] dark:text-[#EF4444]" />
                      <span className="font-semibold text-sm">المحفوظات</span>
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                      {currentUser.savedPostIds.length}
                    </span>
                  </button>
                )}

                {enableMessages && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('messages')}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <MessagesSquare className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
                      <span className="font-semibold text-sm">الدردشة</span>
                    </span>
                    {unreadMessagesCount > 0 && (
                      <span className="text-xs font-bold text-[#DC2626] dark:text-[#EF4444] tabular-nums">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </aside>

            {/* Center Feed */}
            <section
              className={`lg:col-span-6 ${compact ? 'space-y-2.5' : 'space-y-4'} max-w-[640px] w-full mx-auto`}
            >
              {enableStories && (
                <StoriesStrip
                  currentUser={currentUser}
                  platformConfig={platformConfig}
                  stories={stories}
                  onStoryCreated={(s) => setStories((prev) => [s, ...prev])}
                  onStoryViewed={handleStoryViewed}
                />
              )}

              {enablePostsComposer && (
                <PostComposer
                  currentUser={currentUser}
                  platformConfig={platformConfig}
                  onPostCreated={(post) => setPosts((prev) => [post, ...prev])}
                />
              )}

              {/* Feed Filter Segmented Bar */}
              <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-1.5">
                <div className="flex items-center gap-1 flex-1">
                  {(
                    [
                      { id: 'all', label: 'كل الموجز' },
                      { id: 'friends', label: 'شبكتي فقط' },
                      ...(enableBookmarks ? [{ id: 'saved', label: 'المحفوظات' }] : []),
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFeedFilter(tab.id as 'all' | 'friends' | 'saved')}
                      className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        feedFilter === tab.id
                          ? 'bg-[#15803D] text-white'
                          : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Feed Posts */}
              {posts.length === 0 ? (
                <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-10 text-center space-y-2">
                  <p className="font-bold text-base">لا توجد منشورات مطابقة</p>
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                    {feedFilter === 'saved'
                      ? 'احفظ أي منشور بالضغط على أيقونة الحفظ ليظهر هنا.'
                      : 'جرّب تغيير البحث أو شارك فكرة جديدة الآن.'}
                  </p>
                </div>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    platformConfig={platformConfig}
                    onUpdated={(updated) => {
                      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                      api.getMe().then((res) => setCurrentUser(res.user)).catch(() => {});
                    }}
                    onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                    onOpenProfile={handleOpenProfile}
                  />
                ))
              )}
            </section>

            {/* Left Sidebar (Requests, Suggestions, Contacts) */}
            <aside className="hidden lg:block lg:col-span-3 sticky top-[84px] space-y-4">
              {/* Incoming Friend Requests */}
              {enableFriends && friendRequests.length > 0 && (
                <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm">دعوات الشبكة</h2>
                    <button
                      type="button"
                      onClick={() => handleNavigate('friends')}
                      className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  {friendRequests.slice(0, 2).map((u) => (
                    <div key={u.id} className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenProfile(u.id)}
                        className="flex items-center gap-2.5 text-right cursor-pointer"
                      >
                        <Avatar user={u} size="md" />
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate hover:text-[#15803D] dark:hover:text-[#22C55E]">
                            {u.name}
                          </p>
                          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                            {u.mutualFriendsCount || 0} مشتركين
                          </p>
                        </div>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.respondFriendRequest(u.id, 'accept');
                            setCurrentUser(res.user);
                            await handleRefreshUsers();
                          }}
                          className="h-8 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>قبول</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.respondFriendRequest(u.id, 'decline');
                            setCurrentUser(res.user);
                            await handleRefreshUsers();
                          }}
                          className="h-8 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#EF4444] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>تجاهل</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Suggestions */}
              {enableFriends && showSuggestions && suggestedList.length > 0 && (
                <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 space-y-3">
                  <h2 className="font-bold text-sm">مقترحون للمتابعة</h2>
                  <div className="space-y-2.5">
                    {suggestedList.map((u) => (
                      <div key={u.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(u.id)}
                          className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
                        >
                          <Avatar user={u} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate hover:text-[#15803D] dark:hover:text-[#22C55E]">
                              {u.name}
                            </p>
                            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {u.city}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.sendFriendRequest(u.id);
                            setCurrentUser(res.user);
                            await handleRefreshUsers();
                          }}
                          title="إضافة للشبكة"
                          className="h-8 px-2.5 rounded-xl bg-[#15803D]/10 dark:bg-[#22C55E]/15 hover:bg-[#15803D] text-[#15803D] dark:text-[#22C55E] hover:text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>إضافة</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contacts (Click to open Chat drawer) */}
              {enableMessages && showContacts && (
                <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 space-y-2">
                  <h2 className="font-bold text-sm pb-1">المتصلون الآن</h2>
                  {friendsList.length === 0 ? (
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      أضف أعضاء لشبكتك لبدء الدردشة السريعة
                    </p>
                  ) : (
                    friendsList.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setActiveChatPeer(f)}
                        className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] text-right transition-colors cursor-pointer"
                      >
                        <Avatar user={f} size="sm" showOnline />
                        <span className="text-sm font-semibold truncate">{f.name}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </aside>
          </div>
        )}

        {activeView === 'friends' && enableFriends && (
          <div className="max-w-5xl mx-auto">
            <FriendsView
              currentUser={currentUser}
              users={users}
              onRefreshUsers={handleRefreshUsers}
              onUserUpdated={setCurrentUser}
              onOpenProfile={handleOpenProfile}
              onOpenChat={(u) => enableMessages && setActiveChatPeer(u)}
            />
          </div>
        )}

        {activeView === 'groups' && enableGroups && (
          <div className="max-w-5xl mx-auto">
            <GroupsView
              currentUser={currentUser}
              platformConfig={platformConfig}
              groups={groups}
              onGroupUpdated={(g) =>
                setGroups((prev) => prev.map((x) => (x.id === g.id ? g : x)))
              }
              onGroupCreated={(g) => setGroups((prev) => [g, ...prev])}
              onOpenProfile={handleOpenProfile}
            />
          </div>
        )}

        {activeView === 'profile' && (
          <div className="max-w-5xl mx-auto">
            <ProfileView
              profileUserId={profileUserId || currentUser.id}
              currentUser={currentUser}
              platformConfig={platformConfig}
              allUsers={users}
              onCurrentUserUpdated={setCurrentUser}
              onRefreshUsers={handleRefreshUsers}
              onOpenProfile={handleOpenProfile}
              onOpenChat={(u) => enableMessages && setActiveChatPeer(u)}
            />
          </div>
        )}

        {activeView === 'messages' && enableMessages && (
          <div className="max-w-5xl mx-auto">
            <MessagesView
              currentUser={currentUser}
              users={users}
              initialPeerId={messagesPeerId}
              onMessagesRead={() => refreshMessagesCount(currentUser.id)}
            />
          </div>
        )}
      </main>

      {/* Floating Chat Drawer */}
      {enableMessages && activeChatPeer && activeView !== 'messages' && (
        <FloatingChatBox
          currentUser={currentUser}
          peer={activeChatPeer}
          onClose={() => setActiveChatPeer(null)}
          onMessagesRead={() => refreshMessagesCount(currentUser.id)}
        />
      )}

      {/* Compact Mobile Bottom Nav (< 15% viewport height) */}
      <nav
        aria-label="التنقل على الجوال"
        className="md:hidden fixed bottom-0 inset-x-0 h-12 bg-white dark:bg-[#141618] border-t border-[#E5E7EB] dark:border-[#26292B] flex items-center justify-around z-40"
      >
        {(
          [
            { id: 'feed', label: 'الموجز', icon: Newspaper },
            ...(enableFriends ? [{ id: 'friends' as const, label: 'شبكتي', icon: UsersRound }] : []),
            ...(enableGroups ? [{ id: 'groups' as const, label: 'الدوائر', icon: Compass }] : []),
            ...(enableMessages
              ? [{ id: 'messages' as const, label: 'الدردشة', icon: MessagesSquare }]
              : []),
            { id: 'profile', label: 'ملفي', icon: IdCard },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'messages') setMessagesPeerId(null);
                handleNavigate(item.id, item.id === 'profile' ? currentUser.id : undefined);
              }}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[#15803D] dark:text-[#22C55E]' : 'text-[#6B7280] dark:text-[#9CA3AF]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
