export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad';

export type PrivacyLevel = 'public' | 'friends';

export interface PublicUser {
  id: string;
  name: string;
  avatar: string;
  avatarColor: string;
  coverPhoto: string;
  bio: string;
  city: string;
  work: string;
  education: string;
  joinedAt: string;
  friendsCount: number;
  isDemo?: boolean;
  isOnline?: boolean;
  verified?: boolean;
  suspended?: boolean;
  canPost?: boolean;
  canMessage?: boolean;
  friendshipStatus?: 'self' | 'friend' | 'request_sent' | 'request_received' | 'none';
  mutualFriendsCount?: number;
}

export interface AuthUser extends PublicUser {
  email: string;
  friends: string[];
  friendRequestsSent: string[];
  friendRequestsReceived: string[];
  savedPostIds: string[];
}

export interface PostComment {
  id: string;
  authorId: string;
  author?: PublicUser;
  content: string;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  author?: PublicUser;
  content: string;
  imageUrl?: string;
  bgGradient?: string;
  feeling?: string;
  privacy: PrivacyLevel;
  createdAt: string;
  reactions: Record<string, ReactionType>;
  reactionCounts?: Record<ReactionType, number>;
  totalReactions?: number;
  myReaction?: ReactionType | null;
  comments: PostComment[];
  sharesCount: number;
  isSaved?: boolean;
  isPinned?: boolean;
  groupId?: string;
  groupName?: string;
}

export interface StoryItem {
  id: string;
  authorId: string;
  author?: PublicUser;
  imageUrl?: string;
  bgGradient?: string;
  text?: string;
  createdAt: string;
  expiresAt: string;
  viewers: string[];
}

export interface MessageItem {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string;
  actor?: PublicUser;
  type: 'reaction' | 'comment' | 'friend_request' | 'friend_accept' | 'share';
  targetId?: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface GroupItem {
  id: string;
  name: string;
  description: string;
  category: string;
  coverGradient: string;
  joinedUserIds: string[];
  membersCount?: number;
  isJoined?: boolean;
  locked?: boolean;
  featured?: boolean;
}

export interface CustomModuleControl {
  key: string;
  label: string;
  description: string;
  category: 'social' | 'moderation' | 'engagement' | 'experimental';
  enabled: boolean;
  rollout: 'all' | 'verified' | 'admins_only';
  updatedAt: string;
}

export interface PlatformConfig {
  branding: {
    platformName: string;
    platformTagline: string;
    primaryColor: string;
    secondaryColor: string;
    defaultTheme: 'light' | 'dark';
    allowThemeSwitch: boolean;
    cornerStyle: 'squircle' | 'rounded' | 'sharp';
    compactDensity: boolean;
    announcementEnabled: boolean;
    announcementText: string;
    announcementTone: 'green' | 'red' | 'neutral';
    showRightSidebarSuggestions: boolean;
    showLeftSidebarContacts: boolean;
  };
  modules: {
    enableStories: boolean;
    enablePostsComposer: boolean;
    enableComments: boolean;
    enableReactions: boolean;
    enableShares: boolean;
    enableBookmarks: boolean;
    enableGroups: boolean;
    enableGroupCreation: boolean;
    enableDirectMessages: boolean;
    enableFriendsSystem: boolean;
    enableGlobalSearch: boolean;
    enableNotifications: boolean;
    enableContentReporting: boolean;
    enableVerifiedBadges: boolean;
    enablePinnedPosts: boolean;
  };
  contentRules: {
    maxPostLength: number;
    maxCommentLength: number;
    maxMessageLength: number;
    maxStoryTextLength: number;
    storyDurationHours: number;
    allowImageUploads: boolean;
    allowGradientPosts: boolean;
    allowFeelingsTag: boolean;
    defaultPrivacy: PrivacyLevel;
    allowFriendsOnlyPrivacy: boolean;
    allowedReactions: ReactionType[];
    profanityAction: 'block' | 'mask';
    blockedWords: string[];
  };
  registrationRules: {
    allowRegistration: boolean;
    allowDemoLogin: boolean;
    requireCityOnRegister: boolean;
    minPasswordLength: number;
    autoFriendUserId: string;
    defaultUserBio: string;
    maxFriendsLimit: number;
  };
  security: {
    maintenanceMode: boolean;
    maintenanceMessage: string;
    readOnlyMode: boolean;
    sessionTtlHours: number;
    rateLimitPostsPerHour: number;
    rateLimitMessagesPerMin: number;
  };
  customModules: CustomModuleControl[];
  updatedAt: string;
}

export type PublicPlatformConfig = Omit<PlatformConfig, 'contentRules'> & {
  contentRules: Omit<PlatformConfig['contentRules'], 'blockedWords'> & {
    blockedWordsCount: number;
  };
};

export interface PostReportItem {
  id: string;
  postId: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  postContentSnapshot: string;
  postAuthorName: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  onlineUsers: number;
  verifiedUsers: number;
  suspendedUsers: number;
  totalPosts: number;
  pinnedPosts: number;
  totalComments: number;
  totalReactions: number;
  activeStories: number;
  totalGroups: number;
  totalMessages: number;
  openReports: number;
}
