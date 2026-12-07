import type {
  AdminAuditEntry,
  AdminOverviewStats,
  AuthUser,
  CustomModuleControl,
  GroupItem,
  MessageItem,
  NotificationItem,
  PlatformConfig,
  PostItem,
  PostReportItem,
  PrivacyLevel,
  PublicPlatformConfig,
  PublicUser,
  ReactionType,
  StoryItem,
} from '../types';

let memoryToken: string | null = null;
let adminMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAdminToken(token: string | null): void {
  adminMemoryToken = token;
}

export function getAdminToken(): string | null {
  return adminMemoryToken;
}

async function rawFetch<T>(url: string, options: RequestInit = {}, token: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'حدث خطأ في الاتصال بالخادم');
  }
  return data as T;
}

function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  return rawFetch<T>(url, options, memoryToken);
}

function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  return rawFetch<T>(url, options, adminMemoryToken);
}

export interface AdminUserItem extends AuthUser {
  verified: boolean;
  suspended: boolean;
  canPost: boolean;
  canMessage: boolean;
  postsCount: number;
}

export interface AdminGroupItem extends GroupItem {
  postsCount: number;
}

export const api = {
  getConfig: () => apiFetch<{ config: PublicPlatformConfig }>('/api/config'),

  getDemoAccounts: () => apiFetch<{ accounts: PublicUser[] }>('/api/auth/demo-accounts'),
  loginDemo: (userId: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: { name: string; email: string; password: string; city: string }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),
  updateProfile: (payload: {
    name?: string;
    bio?: string;
    city?: string;
    work?: string;
    education?: string;
    avatar?: string;
    coverPhoto?: string;
  }) =>
    apiFetch<{ user: AuthUser }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getPosts: (params: { filter?: string; authorId?: string; groupId?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.filter) sp.set('filter', params.filter);
    if (params.authorId) sp.set('authorId', params.authorId);
    if (params.groupId) sp.set('groupId', params.groupId);
    if (params.q) sp.set('q', params.q);
    const qs = sp.toString();
    return apiFetch<{ posts: PostItem[] }>(`/api/posts${qs ? `?${qs}` : ''}`);
  },
  createPost: (payload: {
    content: string;
    imageUrl?: string;
    bgGradient?: string;
    feeling?: string;
    privacy: PrivacyLevel;
    groupId?: string;
  }) =>
    apiFetch<{ post: PostItem }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }),
  reactPost: (postId: string, reaction: ReactionType | null) =>
    apiFetch<{ post: PostItem }>(`/api/posts/${encodeURIComponent(postId)}/react`, {
      method: 'POST',
      body: JSON.stringify({ reaction }),
    }),
  addComment: (postId: string, content: string) =>
    apiFetch<{ post: PostItem }>(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  toggleSavePost: (postId: string) =>
    apiFetch<{ post: PostItem; savedPostIds: string[] }>(
      `/api/posts/${encodeURIComponent(postId)}/save`,
      { method: 'POST' },
    ),
  sharePost: (postId: string) =>
    apiFetch<{ post: PostItem }>(`/api/posts/${encodeURIComponent(postId)}/share`, {
      method: 'POST',
    }),
  reportPost: (postId: string, reason: string, details = '') =>
    apiFetch<{ ok: boolean }>(`/api/posts/${encodeURIComponent(postId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, details }),
    }),

  getStories: () => apiFetch<{ stories: StoryItem[] }>('/api/stories'),
  createStory: (payload: { text?: string; imageUrl?: string; bgGradient?: string }) =>
    apiFetch<{ story: StoryItem }>('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  viewStory: (storyId: string) =>
    apiFetch<{ ok: boolean }>(`/api/stories/${encodeURIComponent(storyId)}/view`, {
      method: 'POST',
    }),

  getUsers: (q?: string) =>
    apiFetch<{ users: PublicUser[] }>(`/api/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getUser: (id: string) => apiFetch<{ user: PublicUser }>(`/api/users/${encodeURIComponent(id)}`),
  sendFriendRequest: (targetUserId: string) =>
    apiFetch<{ user: AuthUser; target: PublicUser }>('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),
  respondFriendRequest: (targetUserId: string, action: 'accept' | 'decline') =>
    apiFetch<{ user: AuthUser; target: PublicUser }>('/api/friends/respond', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, action }),
    }),
  removeFriend: (targetUserId: string) =>
    apiFetch<{ user: AuthUser; target: PublicUser }>('/api/friends/remove', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),

  getGroups: () => apiFetch<{ groups: GroupItem[] }>('/api/groups'),
  createGroup: (payload: {
    name: string;
    description: string;
    category: string;
    coverGradient: string;
  }) =>
    apiFetch<{ group: GroupItem }>('/api/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleGroup: (groupId: string) =>
    apiFetch<{ group: GroupItem }>(`/api/groups/${encodeURIComponent(groupId)}/toggle`, {
      method: 'POST',
    }),

  getMessages: (peerId?: string) =>
    apiFetch<{ messages: MessageItem[] }>(
      `/api/messages${peerId ? `?peerId=${encodeURIComponent(peerId)}` : ''}`,
    ),
  sendMessage: (receiverId: string, content: string) =>
    apiFetch<{ message: MessageItem }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId, content }),
    }),

  getNotifications: () => apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
  readAllNotifications: () =>
    apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),
};

export const adminApi = {
  getStatus: () =>
    adminFetch<{ envConfigured: boolean; claimed: boolean }>('/api/admin/status'),
  claim: (password: string) =>
    adminFetch<{ token: string }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  login: (passcode: string) =>
    adminFetch<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  updatePassword: (currentPassword: string, newPassword: string) =>
    adminFetch<{ ok: boolean }>('/api/admin/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getOverview: () =>
    adminFetch<{
      stats: AdminOverviewStats;
      config: PlatformConfig;
      auditLog: AdminAuditEntry[];
    }>('/api/admin/overview'),
  updateConfig: (config: Partial<PlatformConfig>) =>
    adminFetch<{ config: PlatformConfig }>('/api/admin/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),
  resetConfig: () =>
    adminFetch<{ config: PlatformConfig }>('/api/admin/config/reset', {
      method: 'POST',
    }),
  addCustomModule: (payload: {
    key: string;
    label: string;
    description: string;
    category: CustomModuleControl['category'];
    rollout: CustomModuleControl['rollout'];
    enabled: boolean;
  }) =>
    adminFetch<{ module: CustomModuleControl; config: PlatformConfig }>('/api/admin/custom-modules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCustomModule: (key: string) =>
    adminFetch<{ config: PlatformConfig }>(
      `/api/admin/custom-modules/${encodeURIComponent(key)}`,
      { method: 'DELETE' },
    ),

  getUsers: () => adminFetch<{ users: AdminUserItem[] }>('/api/admin/users'),
  updateUser: (
    id: string,
    payload: Partial<Pick<AdminUserItem, 'verified' | 'suspended' | 'canPost' | 'canMessage' | 'isDemo' | 'name' | 'city'>>,
  ) =>
    adminFetch<{ user: AdminUserItem }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteUser: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getPosts: () => adminFetch<{ posts: PostItem[] }>('/api/admin/posts'),
  updatePost: (id: string, payload: { isPinned?: boolean; privacy?: PrivacyLevel }) =>
    adminFetch<{ post: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePost: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getStories: () => adminFetch<{ stories: StoryItem[] }>('/api/admin/stories'),
  deleteStory: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/stories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getReports: () => adminFetch<{ reports: PostReportItem[] }>('/api/admin/reports'),
  resolveReport: (id: string, action: 'delete_post' | 'dismiss' | 'resolve') =>
    adminFetch<{ report: PostReportItem }>(`/api/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),

  getGroups: () => adminFetch<{ groups: AdminGroupItem[] }>('/api/admin/groups'),
  createGroup: (payload: {
    name: string;
    description: string;
    category: string;
    coverGradient: string;
    locked?: boolean;
    featured?: boolean;
  }) =>
    adminFetch<{ group: AdminGroupItem }>('/api/admin/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGroup: (
    id: string,
    payload: Partial<Pick<AdminGroupItem, 'name' | 'description' | 'category' | 'coverGradient' | 'locked' | 'featured'>>,
  ) =>
    adminFetch<{ group: AdminGroupItem }>(`/api/admin/groups/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteGroup: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/groups/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const REACTION_META: Record<
  ReactionType,
  { label: string; emoji: string; colorClass: string }
> = {
  like: { label: 'مميّز', emoji: '🔥', colorClass: 'text-[#15803D] dark:text-[#22C55E]' },
  love: { label: 'أحببته', emoji: '❤️', colorClass: 'text-[#DC2626] dark:text-[#EF4444]' },
  care: { label: 'أدعمه', emoji: '🌿', colorClass: 'text-[#15803D] dark:text-[#22C55E]' },
  haha: { label: 'أضحكني', emoji: '😄', colorClass: 'text-[#D97706] dark:text-[#F59E0B]' },
  wow: { label: 'مُلهم', emoji: '⚡', colorClass: 'text-[#DC2626] dark:text-[#EF4444]' },
  sad: { label: 'متعاطف', emoji: '🥀', colorClass: 'text-[#52525B] dark:text-[#A1A1AA]' },
};

export const POST_GRADIENTS = [
  { id: 'none', label: 'افتراضي', value: '' },
  {
    id: 'emerald',
    label: 'أخضر داوبنا',
    value: 'linear-gradient(135deg, #15803D 0%, #064E3B 100%)',
  },
  {
    id: 'crimson',
    label: 'أحمر قرمزي',
    value: 'linear-gradient(135deg, #DC2626 0%, #7F1D1D 100%)',
  },
  {
    id: 'obsidian',
    label: 'أسود داكن',
    value: 'linear-gradient(135deg, #18181B 0%, #09090B 100%)',
  },
  {
    id: 'blend',
    label: 'أخضر وقرمزي',
    value: 'linear-gradient(135deg, #15803D 0%, #991B1B 100%)',
  },
];

export const CIRCLE_GRADIENTS = [
  { id: 'green', label: 'أخضر غابات', value: 'from-[#15803D] to-[#064E3B]' },
  { id: 'red', label: 'أحمر قرمزي', value: 'from-[#DC2626] to-[#7F1D1D]' },
  { id: 'black', label: 'أسود داكن', value: 'from-[#18181B] to-[#09090B]' },
  { id: 'dual', label: 'أخضر وقرمزي', value: 'from-[#15803D] to-[#991B1B]' },
];

export function formatRelativeTimeAr(isoDate: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return mins === 1 ? 'منذ دقيقة' : mins === 2 ? 'منذ دقيقتين' : `منذ ${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs === 1 ? 'منذ ساعة' : hrs === 2 ? 'منذ ساعتين' : `منذ ${hrs} ساعات`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return days === 1 ? 'منذ يوم' : days === 2 ? 'منذ يومين' : `منذ ${days} أيام`;
  return new Date(isoDate).toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function compressImageFile(file: File, maxDim = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف ليس صورة صالحة'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
