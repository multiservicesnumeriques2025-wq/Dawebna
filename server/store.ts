import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminAuditEntry,
  AuthUser,
  GroupItem,
  MessageItem,
  NotificationItem,
  PlatformConfig,
  PostItem,
  PostReportItem,
  PublicPlatformConfig,
  PublicUser,
  ReactionType,
  StoryItem,
} from '../src/types.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  avatarColor: string;
  coverPhoto: string;
  bio: string;
  city: string;
  work: string;
  education: string;
  joinedAt: string;
  friends: string[];
  friendRequestsSent: string[];
  friendRequestsReceived: string[];
  savedPostIds: string[];
  isDemo?: boolean;
  isOnline?: boolean;
  verified?: boolean;
  suspended?: boolean;
  canPost?: boolean;
  canMessage?: boolean;
}

export interface AdminUserRecord extends AuthUser {
  verified: boolean;
  suspended: boolean;
  canPost: boolean;
  canMessage: boolean;
  postsCount: number;
}

export interface AdminAuthRecord {
  claimed: boolean;
  passwordHash: string;
  claimedAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  posts: PostItem[];
  stories: StoryItem[];
  messages: MessageItem[];
  notifications: NotificationItem[];
  groups: GroupItem[];
  reports: PostReportItem[];
  auditLog: AdminAuditEntry[];
  adminAuth: AdminAuthRecord;
  config: PlatformConfig;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function createDefaultConfig(): PlatformConfig {
  return {
    branding: {
      platformName: 'Dawebna',
      platformTagline:
        'منصتك المستقلة للتواصل، مشاركة اللحظات اليومية، وبناء الدوائر التفاعلية مع من يشاركونك الاهتمامات.',
      primaryColor: '#15803D',
      secondaryColor: '#DC2626',
      defaultTheme: 'light',
      allowThemeSwitch: true,
      cornerStyle: 'squircle',
      compactDensity: false,
      announcementEnabled: false,
      announcementText: 'مرحباً بكم في منصة Dawebna — مساحة التواصل العربية المستقلة.',
      announcementTone: 'green',
      showRightSidebarSuggestions: true,
      showLeftSidebarContacts: true,
    },
    modules: {
      enableStories: true,
      enablePostsComposer: true,
      enableComments: true,
      enableReactions: true,
      enableShares: true,
      enableBookmarks: true,
      enableGroups: true,
      enableGroupCreation: true,
      enableDirectMessages: true,
      enableFriendsSystem: true,
      enableGlobalSearch: true,
      enableNotifications: true,
      enableContentReporting: true,
      enableVerifiedBadges: true,
      enablePinnedPosts: true,
    },
    contentRules: {
      maxPostLength: 2000,
      maxCommentLength: 600,
      maxMessageLength: 1000,
      maxStoryTextLength: 180,
      storyDurationHours: 24,
      allowImageUploads: true,
      allowGradientPosts: true,
      allowFeelingsTag: true,
      defaultPrivacy: 'public',
      allowFriendsOnlyPrivacy: true,
      allowedReactions: ['like', 'love', 'care', 'haha', 'wow', 'sad'],
      profanityAction: 'block',
      blockedWords: ['سبام', 'احتيال'],
    },
    registrationRules: {
      allowRegistration: true,
      allowDemoLogin: true,
      requireCityOnRegister: false,
      minPasswordLength: 6,
      autoFriendUserId: 'user_karim',
      defaultUserBio: 'عضو جديد في منصة Dawebna.',
      maxFriendsLimit: 500,
    },
    security: {
      maintenanceMode: false,
      maintenanceMessage: 'تجري إدارة Dawebna تحديثات مجدولة حالياً لتحسين الأداء، سنعود خلال دقائق.',
      readOnlyMode: false,
      sessionTtlHours: 168,
      rateLimitPostsPerHour: 30,
      rateLimitMessagesPerMin: 25,
    },
    customModules: [
      {
        key: 'audio_rooms',
        label: 'غرف النقاش الصوتية',
        description: 'إتاحة غرف صوتية مباشرة داخل الدوائر التفاعلية',
        category: 'social',
        enabled: false,
        rollout: 'admins_only',
        updatedAt: new Date().toISOString(),
      },
      {
        key: 'smart_digest',
        label: 'ملخص الموجز اليومي',
        description: 'ترتيب أبرز المنشورات الأكثر تفاعلاً خلال 24 ساعة',
        category: 'engagement',
        enabled: true,
        rollout: 'all',
        updatedAt: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600 * 1000).toISOString();
}

function hoursFromNow(h: number): string {
  return new Date(Date.now() + h * 3600 * 1000).toISOString();
}

function createInitialData(): DatabaseState {
  const seedPass = () => hashPassword(crypto.randomBytes(24).toString('hex'));

  const users: StoredUser[] = [
    {
      id: 'user_karim',
      name: 'كريم المنصور',
      email: 'karim@dawebna.local',
      passwordHash: seedPass(),
      avatar: '/src/assets/images/avatar_karim_1796655766741.jpg',
      avatarColor: '#15803D',
      coverPhoto: '/src/assets/images/cover_city_sunset_1796655766748.jpg',
      bio: 'مهندس برمجيات ومحب للتصوير الفوتوغرافي والقهوة العربية. أشارك هنا أفكاري حول التقنية والرحلات.',
      city: 'الدار البيضاء',
      work: 'مهندس واجهات أمامية في استوديو رقمي',
      education: 'جامعة محمد الخامس',
      joinedAt: '2022-04-12T10:00:00.000Z',
      friends: ['user_salma', 'user_tarek', 'user_layla'],
      friendRequestsSent: [],
      friendRequestsReceived: ['user_omar'],
      savedPostIds: ['post_2'],
      isDemo: true,
      isOnline: true,
      verified: true,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
    {
      id: 'user_salma',
      name: 'سلمى الإدريسي',
      email: 'salma@dawebna.local',
      passwordHash: seedPass(),
      avatar: '/src/assets/images/avatar_salma_1796655767633.jpg',
      avatarColor: '#DC2626',
      coverPhoto: '/src/assets/images/post_mountain_landscape_1796655766692.jpg',
      bio: 'مصممة منتجات رقمية وقارئة شغوفة. أهتم ببساطة التصميم وتجربة المستخدم العربية.',
      city: 'الرباط',
      work: 'مصممة تجربة مستخدم أولى',
      education: 'المعهد الوطني للبريد والمواصلات',
      joinedAt: '2021-11-03T09:00:00.000Z',
      friends: ['user_karim', 'user_layla', 'user_noura'],
      friendRequestsSent: [],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: true,
      isOnline: true,
      verified: true,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
    {
      id: 'user_tarek',
      name: 'طارق العتيبي',
      email: 'tarek@dawebna.local',
      passwordHash: seedPass(),
      avatar: '',
      avatarColor: '#111315',
      coverPhoto: '',
      bio: 'مصور رحلات ومهتم بالتاريخ العمراني والطبيعة.',
      city: 'عمّان',
      work: 'مصور وثائقي مستقل',
      education: 'الجامعة الأردنية',
      joinedAt: '2023-02-18T14:30:00.000Z',
      friends: ['user_karim', 'user_omar'],
      friendRequestsSent: [],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: false,
      isOnline: true,
      verified: false,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
    {
      id: 'user_layla',
      name: 'ليلى حسن',
      email: 'layla@dawebna.local',
      passwordHash: seedPass(),
      avatar: '',
      avatarColor: '#166534',
      coverPhoto: '',
      bio: 'كاتبة محتوى ومؤسسة نادي القراءة الشهري.',
      city: 'القاهرة',
      work: 'محررة ثقافية',
      education: 'جامعة القاهرة',
      joinedAt: '2022-08-20T12:00:00.000Z',
      friends: ['user_karim', 'user_salma'],
      friendRequestsSent: [],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: false,
      isOnline: false,
      verified: true,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
    {
      id: 'user_omar',
      name: 'عمر الزهراني',
      email: 'omar@dawebna.local',
      passwordHash: seedPass(),
      avatar: '',
      avatarColor: '#B91C1C',
      coverPhoto: '',
      bio: 'مطور تطبيقات ومهتم بالذكاء الاصطناعي وتطوير الويب الحديث.',
      city: 'جدة',
      work: 'مطور برمجيات',
      education: 'جامعة الملك عبدالعزيز',
      joinedAt: '2024-01-10T08:00:00.000Z',
      friends: ['user_tarek'],
      friendRequestsSent: ['user_karim'],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: false,
      isOnline: true,
      verified: false,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
    {
      id: 'user_noura',
      name: 'نورة القاسمي',
      email: 'noura@dawebna.local',
      passwordHash: seedPass(),
      avatar: '',
      avatarColor: '#18181B',
      coverPhoto: '',
      bio: 'مهندسة معمارية، أبحث دائماً عن الإلهام في المدن الساحلية والكتب.',
      city: 'تونس',
      work: 'مهندسة معمارية',
      education: 'المدرسة الوطنية للهندسة المعمارية',
      joinedAt: '2023-06-15T11:00:00.000Z',
      friends: ['user_salma'],
      friendRequestsSent: [],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: false,
      isOnline: false,
      verified: false,
      suspended: false,
      canPost: true,
      canMessage: true,
    },
  ];

  const groups: GroupItem[] = [
    {
      id: 'grp_tech',
      name: 'دائرة مطوري الويب العرب',
      description: 'مساحة لتبادل الخبرات في تطوير التطبيقات الحديثة، تصميم الواجهات، ومناقشة أحدث الأدوات التقنية.',
      category: 'التقنية والبرمجة',
      coverGradient: 'from-[#15803D] to-[#064E3B]',
      joinedUserIds: ['user_karim', 'user_salma', 'user_omar'],
      locked: false,
      featured: true,
    },
    {
      id: 'grp_photo',
      name: 'عدسة ومسافر',
      description: 'دائرة مخصصة لعشاق التصوير الفوتوغرافي والرحلات ومشاركة أجمل اللقطات من العالم العربي والعالم.',
      category: 'التصوير والسفر',
      coverGradient: 'from-[#18181B] to-[#09090B]',
      joinedUserIds: ['user_karim', 'user_tarek', 'user_noura'],
      locked: false,
      featured: false,
    },
    {
      id: 'grp_books',
      name: 'نادي القراءة العربي',
      description: 'نختار كتاباً كل شهر ونناقش أبرز أفكاره واقتباساته في أجواء تفاعلية هادئة.',
      category: 'الثقافة والأدب',
      coverGradient: 'from-[#DC2626] to-[#7F1D1D]',
      joinedUserIds: ['user_salma', 'user_layla'],
      locked: false,
      featured: false,
    },
  ];

  const posts: PostItem[] = [
    {
      id: 'post_1',
      authorId: 'user_salma',
      content:
        'صباح هادئ مع فنجان القهوة وبدء العمل على تصميم واجهة عربية جديدة تراعي تفاصيل القراءة من اليمين إلى اليسار. ما هي مشاريعكم التي تعملون عليها هذا الأسبوع؟',
      imageUrl: '/src/assets/images/post_arabic_coffee_1796655766105.jpg',
      feeling: 'متحمسة للعمل',
      privacy: 'public',
      createdAt: hoursAgo(2),
      reactions: {
        user_karim: 'love',
        user_tarek: 'like',
        user_layla: 'love',
        user_noura: 'care',
      },
      comments: [
        {
          id: 'cmt_1',
          authorId: 'user_karim',
          content: 'أجواء رائعة للغاية يا سلمى! التصميم العربي المتقن يصنع فرقاً كبيراً في تجربة المستخدم.',
          createdAt: hoursAgo(1.5),
        },
        {
          id: 'cmt_2',
          authorId: 'user_layla',
          content: 'بالتوفيق في المشروع الجديد، بانتظار رؤية النتيجة النهائية!',
          createdAt: hoursAgo(1),
        },
      ],
      sharesCount: 4,
      isPinned: false,
      groupId: 'grp_tech',
      groupName: 'دائرة مطوري الويب العرب',
    },
    {
      id: 'post_2',
      authorId: 'user_tarek',
      content:
        'لحظة شروق الشمس فوق المدرجات الجبلية والضباب يلامس القمم. بعض الأماكن تمنحك هدوءاً لا يمكن وصفه بالكلمات، فقط بالصورة والتأمل.',
      imageUrl: '/src/assets/images/post_mountain_landscape_1796655766692.jpg',
      feeling: 'مستمتع بالطبيعة',
      privacy: 'public',
      createdAt: hoursAgo(6),
      reactions: {
        user_karim: 'wow',
        user_salma: 'love',
        user_omar: 'like',
      },
      comments: [
        {
          id: 'cmt_3',
          authorId: 'user_salma',
          content: 'لقطة مذهلة فعلاً! الإضاءة الذهبية في الأفق خيالية.',
          createdAt: hoursAgo(4.5),
        },
      ],
      sharesCount: 9,
      isPinned: false,
      groupId: 'grp_photo',
      groupName: 'عدسة ومسافر',
    },
    {
      id: 'post_3',
      authorId: 'user_layla',
      content:
        'نصيحة هذا المساء: لا تنتظر الظروف المثالية لتبدأ فكرتك، ابدأ بما تملكه الآن، ومع كل خطوة ستتضح لك الصورة أكثر.',
      bgGradient: 'linear-gradient(135deg, #15803D 0%, #064E3B 100%)',
      privacy: 'public',
      createdAt: hoursAgo(11),
      reactions: {
        user_karim: 'care',
        user_salma: 'like',
        user_noura: 'love',
      },
      comments: [],
      sharesCount: 6,
      isPinned: false,
    },
    {
      id: 'post_4',
      authorId: 'user_karim',
      content:
        'جولة مسائية على الكورنيش وقت الغروب. منظر المدينة الساحلية في هذا التوقيت يجدد الطاقة بعد أسبوع حافل بالبرمجة والاجتماعات.',
      imageUrl: '/src/assets/images/cover_city_sunset_1796655766748.jpg',
      feeling: 'مرتاح',
      privacy: 'public',
      createdAt: hoursAgo(19),
      reactions: {
        user_salma: 'love',
        user_tarek: 'like',
        user_layla: 'like',
      },
      comments: [
        {
          id: 'cmt_4',
          authorId: 'user_tarek',
          content: 'زاوية تصوير جميلة جداً يا كريم، ألوان الغروب متوازنة.',
          createdAt: hoursAgo(16),
        },
      ],
      sharesCount: 2,
      isPinned: false,
    },
  ];

  const stories: StoryItem[] = [
    {
      id: 'story_1',
      authorId: 'user_salma',
      imageUrl: '/src/assets/images/post_arabic_coffee_1796655766105.jpg',
      text: 'قهوة الصباح وبداية أسبوع ملهم',
      createdAt: hoursAgo(3),
      expiresAt: hoursFromNow(21),
      viewers: ['user_karim'],
    },
    {
      id: 'story_2',
      authorId: 'user_tarek',
      imageUrl: '/src/assets/images/post_mountain_landscape_1796655766692.jpg',
      text: 'من رحلة الفجر في الجبال',
      createdAt: hoursAgo(5),
      expiresAt: hoursFromNow(19),
      viewers: [],
    },
    {
      id: 'story_3',
      authorId: 'user_layla',
      bgGradient: 'linear-gradient(160deg, #0F766E 0%, #134E4A 100%)',
      text: 'كتاب الشهر الجديد: تأملات في الإبداع والكتابة',
      createdAt: hoursAgo(7),
      expiresAt: hoursFromNow(17),
      viewers: [],
    },
  ];

  const messages: MessageItem[] = [
    {
      id: 'msg_1',
      senderId: 'user_salma',
      receiverId: 'user_karim',
      content: 'أهلاً كريم! هل اطلعت على النسخة المحدثة من التصميم؟',
      createdAt: hoursAgo(3),
      read: true,
    },
    {
      id: 'msg_2',
      senderId: 'user_karim',
      receiverId: 'user_salma',
      content: 'أهلاً سلمى، نعم شاهدتها للتو، الخطوط والتباين مريحان جداً للعين.',
      createdAt: hoursAgo(2.8),
      read: true,
    },
    {
      id: 'msg_3',
      senderId: 'user_salma',
      receiverId: 'user_karim',
      content: 'ممتاز! سأرسل لك باقي التفاصيل بعد قليل لنراجعها سوياً.',
      createdAt: hoursAgo(0.5),
      read: false,
    },
    {
      id: 'msg_4',
      senderId: 'user_tarek',
      receiverId: 'user_karim',
      content: 'مرحباً كريم، نخطط لرحلة تصوير نهاية الأسبوع القادم، هل تود الانضمام؟',
      createdAt: hoursAgo(5),
      read: true,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif_1',
      userId: 'user_karim',
      actorId: 'user_salma',
      type: 'reaction',
      targetId: 'post_4',
      text: 'أحبّت منشورك عن الجولة المسائية على الكورنيش.',
      createdAt: hoursAgo(1.2),
      read: false,
    },
    {
      id: 'notif_2',
      userId: 'user_karim',
      actorId: 'user_omar',
      type: 'friend_request',
      text: 'أرسل لك طلب صداقة جديد.',
      createdAt: hoursAgo(4),
      read: false,
    },
    {
      id: 'notif_3',
      userId: 'user_karim',
      actorId: 'user_tarek',
      type: 'comment',
      targetId: 'post_4',
      text: 'علّق على منشورك: "زاوية تصوير جميلة جداً يا كريم..."',
      createdAt: hoursAgo(16),
      read: true,
    },
  ];

  return {
    users,
    posts,
    stories,
    messages,
    notifications,
    groups,
    reports: [],
    auditLog: [],
    adminAuth: {
      claimed: false,
      passwordHash: '',
      claimedAt: '',
    },
    config: createDefaultConfig(),
  };
}

function hydrateStateDefaults(parsed: Partial<DatabaseState>): DatabaseState {
  const fallback = createInitialData();
  const defCfg = createDefaultConfig();
  const cfg = parsed.config;
  return {
    users: Array.isArray(parsed.users)
      ? parsed.users.map((u) => ({
          ...u,
          verified: Boolean(u.verified),
          suspended: Boolean(u.suspended),
          canPost: u.canPost !== false,
          canMessage: u.canMessage !== false,
        }))
      : fallback.users,
    posts: Array.isArray(parsed.posts) ? parsed.posts : fallback.posts,
    stories: Array.isArray(parsed.stories) ? parsed.stories : fallback.stories,
    messages: Array.isArray(parsed.messages) ? parsed.messages : fallback.messages,
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
    groups: Array.isArray(parsed.groups) ? parsed.groups : fallback.groups,
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
    adminAuth: parsed.adminAuth
      ? {
          claimed: Boolean(parsed.adminAuth.claimed),
          passwordHash: parsed.adminAuth.passwordHash || '',
          claimedAt: parsed.adminAuth.claimedAt || '',
        }
      : fallback.adminAuth,
    config: cfg
      ? {
          branding: { ...defCfg.branding, ...(cfg.branding || {}) },
          modules: { ...defCfg.modules, ...(cfg.modules || {}) },
          contentRules: { ...defCfg.contentRules, ...(cfg.contentRules || {}) },
          registrationRules: { ...defCfg.registrationRules, ...(cfg.registrationRules || {}) },
          security: { ...defCfg.security, ...(cfg.security || {}) },
          customModules: Array.isArray(cfg.customModules) ? cfg.customModules : defCfg.customModules,
          updatedAt: cfg.updatedAt || defCfg.updatedAt,
        }
      : defCfg,
  };
}

class Store {
  private state: DatabaseState;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        this.state = hydrateStateDefaults(JSON.parse(raw) as Partial<DatabaseState>);
      } catch {
        this.state = createInitialData();
        this.save();
      }
    } else {
      this.state = createInitialData();
      this.save();
    }
  }

  save(): void {
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  getData(): DatabaseState {
    return this.state;
  }

  findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  logAdminAction(action: string, target: string, details: string): void {
    this.state.auditLog.unshift({
      id: `audit_${crypto.randomBytes(5).toString('hex')}`,
      action,
      target,
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.state.auditLog.length > 200) {
      this.state.auditLog = this.state.auditLog.slice(0, 200);
    }
  }

  toPublicConfig(): PublicPlatformConfig {
    const { blockedWords, ...safeContentRules } = this.state.config.contentRules;
    return {
      ...this.state.config,
      contentRules: {
        ...safeContentRules,
        blockedWordsCount: blockedWords.length,
      },
    };
  }

  toPublicUser(target: StoredUser, viewer?: StoredUser): PublicUser {
    let friendshipStatus: PublicUser['friendshipStatus'] = 'none';
    if (viewer) {
      if (target.id === viewer.id) friendshipStatus = 'self';
      else if (viewer.friends.includes(target.id)) friendshipStatus = 'friend';
      else if (viewer.friendRequestsSent.includes(target.id)) friendshipStatus = 'request_sent';
      else if (viewer.friendRequestsReceived.includes(target.id)) friendshipStatus = 'request_received';
    }

    const mutualFriendsCount =
      viewer && viewer.id !== target.id
        ? target.friends.filter((fid) => viewer.friends.includes(fid)).length
        : 0;

    return {
      id: target.id,
      name: target.name,
      avatar: target.avatar,
      avatarColor: target.avatarColor,
      coverPhoto: target.coverPhoto,
      bio: target.bio,
      city: target.city,
      work: target.work,
      education: target.education,
      joinedAt: target.joinedAt,
      friendsCount: target.friends.length,
      isDemo: Boolean(target.isDemo),
      isOnline: Boolean(target.isOnline),
      verified: Boolean(target.verified),
      suspended: Boolean(target.suspended),
      canPost: target.canPost !== false,
      canMessage: target.canMessage !== false,
      friendshipStatus,
      mutualFriendsCount,
    };
  }

  toAuthUser(user: StoredUser): AuthUser {
    return {
      ...this.toPublicUser(user, user),
      email: user.email,
      friends: [...user.friends],
      friendRequestsSent: [...user.friendRequestsSent],
      friendRequestsReceived: [...user.friendRequestsReceived],
      savedPostIds: [...user.savedPostIds],
    };
  }

  toAdminUser(user: StoredUser): AdminUserRecord {
    const postsCount = this.state.posts.filter((p) => p.authorId === user.id).length;
    return {
      ...this.toAuthUser(user),
      verified: Boolean(user.verified),
      suspended: Boolean(user.suspended),
      canPost: user.canPost !== false,
      canMessage: user.canMessage !== false,
      postsCount,
    };
  }

  hydratePost(post: PostItem, viewer?: StoredUser): PostItem {
    const author = this.findUserById(post.authorId);
    const counts: Record<ReactionType, number> = {
      like: 0,
      love: 0,
      care: 0,
      haha: 0,
      wow: 0,
      sad: 0,
    };
    for (const r of Object.values(post.reactions)) {
      if (counts[r] !== undefined) counts[r] += 1;
    }
    const totalReactions = Object.values(post.reactions).length;

    return {
      ...post,
      author: author ? this.toPublicUser(author, viewer) : undefined,
      reactionCounts: counts,
      totalReactions,
      myReaction: viewer ? post.reactions[viewer.id] || null : null,
      isSaved: viewer ? viewer.savedPostIds.includes(post.id) : false,
      isPinned: Boolean(post.isPinned),
      comments: post.comments.map((c) => {
        const cAuthor = this.findUserById(c.authorId);
        return {
          ...c,
          author: cAuthor ? this.toPublicUser(cAuthor, viewer) : undefined,
        };
      }),
    };
  }
}

export const store = new Store();
