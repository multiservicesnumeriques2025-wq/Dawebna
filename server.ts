import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type { Request, Response, NextFunction } from 'express';
import {
  createDefaultConfig,
  hashPassword,
  store,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import type {
  AdminOverviewStats,
  CustomModuleControl,
  PlatformConfig,
  PrivacyLevel,
  ReactionType,
} from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_REACTIONS: ReadonlySet<string> = new Set(['like', 'love', 'care', 'haha', 'wow', 'sad']);
const VALID_PRIVACY: ReadonlySet<string> = new Set(['public', 'friends']);
const VALID_GROUP_GRADIENTS: ReadonlySet<string> = new Set([
  'from-[#15803D] to-[#064E3B]',
  'from-[#DC2626] to-[#7F1D1D]',
  'from-[#18181B] to-[#09090B]',
  'from-[#15803D] to-[#991B1B]',
]);

const postRateBuckets = new Map<string, number[]>();
const messageRateBuckets = new Map<string, number[]>();

interface AuthenticatedRequest extends Request {
  currentUser?: StoredUser;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_ACCESS_PASSCODE || '').trim();
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(uid: string, role: 'user' | 'admin', ttlHours: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, role, exp: Date.now() + ttlHours * 3600 * 1000 }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { uid: string; role: 'user' | 'admin' } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.uid !== 'string' ||
      (parsed.role !== 'user' && parsed.role !== 'admin') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, role: parsed.role };
  } catch {
    return null;
  }
}

function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed.length <= 200;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 750_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeGradient(grad: unknown): grad is string {
  if (typeof grad !== 'string') return false;
  return /^linear-gradient\([0-9]+deg,\s*#[0-9a-fA-F]{6}\s+[0-9]+%,\s*#[0-9a-fA-F]{6}\s+[0-9]+%\)$/.test(
    grad.trim(),
  );
}

function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function checkRateLimit(
  buckets: Map<string, number[]>,
  userId: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const prev = buckets.get(userId) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= limit) {
    buckets.set(userId, active);
    return false;
  }
  active.push(now);
  buckets.set(userId, active);
  return true;
}

function applyContentFilter(
  text: string,
  config: PlatformConfig,
): { ok: true; text: string } | { ok: false; error: string } {
  const words = config.contentRules.blockedWords.filter((w) => w.trim().length > 0);
  if (!text || words.length === 0) return { ok: true, text };

  let output = text;
  for (const rawWord of words) {
    const word = rawWord.trim();
    if (!word) continue;
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    if (regex.test(output)) {
      if (config.contentRules.profanityAction === 'block') {
        return { ok: false, error: 'يحتوي النص على كلمات محظورة وفق سياسة المنصة' };
      }
      output = output.replace(regex, '***');
    }
  }
  return { ok: true, text: output };
}

function requireNotMaintenance(_req: Request, res: Response, next: NextFunction): void {
  const cfg = store.getData().config;
  if (cfg.security.maintenanceMode) {
    res.status(503).json({
      error: cfg.security.maintenanceMessage || 'المنصة في وضع الصيانة حالياً',
      maintenance: true,
    });
    return;
  }
  next();
}

function requireWritablePlatform(_req: Request, res: Response, next: NextFunction): void {
  const cfg = store.getData().config;
  if (cfg.security.readOnlyMode) {
    res.status(403).json({ error: 'المنصة في وضع القراءة فقط حالياً من قِبل الإدارة' });
    return;
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyToken(token);
  if (!verified || verified.role !== 'user') {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' });
    return;
  }
  const user = store.findUserById(verified.uid);
  if (!user) {
    res.status(401).json({ error: 'الحساب غير موجود' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({ error: 'تم إيقاف هذا الحساب من قِبل إدارة المنصة' });
    return;
  }
  req.currentUser = user;
  next();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يتطلب صلاحية مالك المنصة' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyToken(token);
  if (!verified || verified.role !== 'admin') {
    res.status(403).json({ error: 'صلاحية الإدارة غير صالحة أو منتهية' });
    return;
  }
  next();
}

function canViewPost(postAuthorId: string, privacy: PrivacyLevel, viewer: StoredUser): boolean {
  if (privacy === 'public') return true;
  if (postAuthorId === viewer.id) return true;
  return viewer.friends.includes(postAuthorId);
}

function computeOverviewStats(): AdminOverviewStats {
  const data = store.getData();
  const now = Date.now();
  let totalComments = 0;
  let totalReactions = 0;
  let pinnedPosts = 0;
  for (const p of data.posts) {
    totalComments += p.comments.length;
    totalReactions += Object.keys(p.reactions).length;
    if (p.isPinned) pinnedPosts += 1;
  }
  return {
    totalUsers: data.users.length,
    onlineUsers: data.users.filter((u) => u.isOnline).length,
    verifiedUsers: data.users.filter((u) => u.verified).length,
    suspendedUsers: data.users.filter((u) => u.suspended).length,
    totalPosts: data.posts.length,
    pinnedPosts,
    totalComments,
    totalReactions,
    activeStories: data.stories.filter((s) => new Date(s.expiresAt).getTime() > now).length,
    totalGroups: data.groups.length,
    totalMessages: data.messages.length,
    openReports: data.reports.filter((r) => r.status === 'open').length,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Public live platform config
  app.get('/api/config', (_req, res) => {
    res.json({ config: store.toPublicConfig() });
  });

  // =========================================================================
  // PRIVATE ADMIN CONTROL PANEL AUTH & ROUTES (/api/admin/*)
  // =========================================================================
  app.get('/api/admin/status', (_req, res) => {
    const envPass = getEnvAdminPasscode();
    const adminAuth = store.getData().adminAuth;
    res.json({
      envConfigured: Boolean(envPass),
      claimed: Boolean(adminAuth.claimed && adminAuth.passwordHash),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPass = getEnvAdminPasscode();
    if (envPass) {
      res.status(403).json({ error: 'رمز الوصول مضبوط مسبقاً عبر إعدادات البيئة' });
      return;
    }
    const adminAuth = store.getData().adminAuth;
    if (adminAuth.claimed && adminAuth.passwordHash) {
      res.status(409).json({ error: 'تم إعداد كلمة مرور المالك مسبقاً، يرجى تسجيل الدخول' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 100) {
      res.status(400).json({ error: 'كلمة مرور المالك يجب أن تكون بين 8 و 100 حرف' });
      return;
    }
    adminAuth.passwordHash = hashPassword(password);
    adminAuth.claimed = true;
    adminAuth.claimedAt = new Date().toISOString();
    store.logAdminAction('تهيئة بوابة الإدارة', 'حساب المالك', 'تم تعيين كلمة مرور المالك لأول مرة');
    store.save();

    const token = signToken('admin_owner', 'admin', 24);
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode) {
      res.status(400).json({ error: 'يرجى إدخال رمز الوصول' });
      return;
    }

    const envPass = getEnvAdminPasscode();
    if (envPass) {
      if (!timingSafeEqualStrings(passcode, envPass)) {
        res.status(401).json({ error: 'رمز الوصول غير صحيح' });
        return;
      }
      const token = signToken('admin_owner', 'admin', 24);
      res.json({ token });
      return;
    }

    const adminAuth = store.getData().adminAuth;
    if (!adminAuth.claimed || !adminAuth.passwordHash) {
      res.status(400).json({ error: 'لم يتم إعداد كلمة مرور المالك بعد' });
      return;
    }
    if (!verifyPassword(passcode, adminAuth.passwordHash)) {
      res.status(401).json({ error: 'كلمة مرور المالك غير صحيحة' });
      return;
    }
    const token = signToken('admin_owner', 'admin', 24);
    res.json({ token });
  });

  app.post('/api/admin/password', requireAdminAuth, (req, res) => {
    if (getEnvAdminPasscode()) {
      res.status(400).json({
        error: 'تتم إدارة رمز الوصول حالياً عبر متغير البيئة ADMIN_ACCESS_PASSCODE',
      });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const adminAuth = store.getData().adminAuth;

    if (!verifyPassword(currentPassword, adminAuth.passwordHash)) {
      res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 100) {
      res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل' });
      return;
    }
    adminAuth.passwordHash = hashPassword(newPassword);
    store.logAdminAction('تحديث الأمان', 'بوابة الإدارة', 'تم تغيير كلمة مرور المالك');
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    const data = store.getData();
    res.json({
      stats: computeOverviewStats(),
      config: data.config,
      auditLog: data.auditLog.slice(0, 60),
    });
  });

  app.put('/api/admin/config', requireAdminAuth, (req, res) => {
    const data = store.getData();
    const cur = data.config;
    const body = (req.body ?? {}) as Partial<PlatformConfig>;

    if (body.branding) {
      const b = body.branding;
      if (typeof b.platformName === 'string' && b.platformName.trim().length >= 2) {
        cur.branding.platformName = b.platformName.trim().slice(0, 40);
      }
      if (typeof b.platformTagline === 'string') {
        cur.branding.platformTagline = b.platformTagline.trim().slice(0, 240);
      }
      if (isHexColor(b.primaryColor)) cur.branding.primaryColor = b.primaryColor.trim();
      if (isHexColor(b.secondaryColor)) cur.branding.secondaryColor = b.secondaryColor.trim();
      if (b.defaultTheme === 'light' || b.defaultTheme === 'dark') {
        cur.branding.defaultTheme = b.defaultTheme;
      }
      if (typeof b.allowThemeSwitch === 'boolean') cur.branding.allowThemeSwitch = b.allowThemeSwitch;
      if (b.cornerStyle === 'squircle' || b.cornerStyle === 'rounded' || b.cornerStyle === 'sharp') {
        cur.branding.cornerStyle = b.cornerStyle;
      }
      if (typeof b.compactDensity === 'boolean') cur.branding.compactDensity = b.compactDensity;
      if (typeof b.announcementEnabled === 'boolean') {
        cur.branding.announcementEnabled = b.announcementEnabled;
      }
      if (typeof b.announcementText === 'string') {
        cur.branding.announcementText = b.announcementText.trim().slice(0, 200);
      }
      if (b.announcementTone === 'green' || b.announcementTone === 'red' || b.announcementTone === 'neutral') {
        cur.branding.announcementTone = b.announcementTone;
      }
      if (typeof b.showRightSidebarSuggestions === 'boolean') {
        cur.branding.showRightSidebarSuggestions = b.showRightSidebarSuggestions;
      }
      if (typeof b.showLeftSidebarContacts === 'boolean') {
        cur.branding.showLeftSidebarContacts = b.showLeftSidebarContacts;
      }
    }

    if (body.modules) {
      const m = body.modules;
      const keys = Object.keys(cur.modules) as (keyof PlatformConfig['modules'])[];
      for (const k of keys) {
        if (typeof m[k] === 'boolean') {
          cur.modules[k] = m[k];
        }
      }
    }

    if (body.contentRules) {
      const c = body.contentRules;
      cur.contentRules.maxPostLength = clampInt(c.maxPostLength, 100, 5000, cur.contentRules.maxPostLength);
      cur.contentRules.maxCommentLength = clampInt(
        c.maxCommentLength,
        50,
        1500,
        cur.contentRules.maxCommentLength,
      );
      cur.contentRules.maxMessageLength = clampInt(
        c.maxMessageLength,
        100,
        2000,
        cur.contentRules.maxMessageLength,
      );
      cur.contentRules.maxStoryTextLength = clampInt(
        c.maxStoryTextLength,
        40,
        400,
        cur.contentRules.maxStoryTextLength,
      );
      cur.contentRules.storyDurationHours = clampInt(
        c.storyDurationHours,
        1,
        168,
        cur.contentRules.storyDurationHours,
      );
      if (typeof c.allowImageUploads === 'boolean') {
        cur.contentRules.allowImageUploads = c.allowImageUploads;
      }
      if (typeof c.allowGradientPosts === 'boolean') {
        cur.contentRules.allowGradientPosts = c.allowGradientPosts;
      }
      if (typeof c.allowFeelingsTag === 'boolean') {
        cur.contentRules.allowFeelingsTag = c.allowFeelingsTag;
      }
      if (c.defaultPrivacy === 'public' || c.defaultPrivacy === 'friends') {
        cur.contentRules.defaultPrivacy = c.defaultPrivacy;
      }
      if (typeof c.allowFriendsOnlyPrivacy === 'boolean') {
        cur.contentRules.allowFriendsOnlyPrivacy = c.allowFriendsOnlyPrivacy;
      }
      if (Array.isArray(c.allowedReactions)) {
        const filtered = c.allowedReactions.filter((r): r is ReactionType => VALID_REACTIONS.has(r));
        if (filtered.length > 0) cur.contentRules.allowedReactions = filtered;
      }
      if (c.profanityAction === 'block' || c.profanityAction === 'mask') {
        cur.contentRules.profanityAction = c.profanityAction;
      }
      if (Array.isArray(c.blockedWords)) {
        cur.contentRules.blockedWords = c.blockedWords
          .filter((w): w is string => typeof w === 'string')
          .map((w) => w.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 200);
      }
    }

    if (body.registrationRules) {
      const r = body.registrationRules;
      if (typeof r.allowRegistration === 'boolean') {
        cur.registrationRules.allowRegistration = r.allowRegistration;
      }
      if (typeof r.allowDemoLogin === 'boolean') {
        cur.registrationRules.allowDemoLogin = r.allowDemoLogin;
      }
      if (typeof r.requireCityOnRegister === 'boolean') {
        cur.registrationRules.requireCityOnRegister = r.requireCityOnRegister;
      }
      cur.registrationRules.minPasswordLength = clampInt(
        r.minPasswordLength,
        6,
        16,
        cur.registrationRules.minPasswordLength,
      );
      if (typeof r.autoFriendUserId === 'string') {
        cur.registrationRules.autoFriendUserId = r.autoFriendUserId.trim().slice(0, 60);
      }
      if (typeof r.defaultUserBio === 'string') {
        cur.registrationRules.defaultUserBio = r.defaultUserBio.trim().slice(0, 160);
      }
      cur.registrationRules.maxFriendsLimit = clampInt(
        r.maxFriendsLimit,
        10,
        5000,
        cur.registrationRules.maxFriendsLimit,
      );
    }

    if (body.security) {
      const s = body.security;
      if (typeof s.maintenanceMode === 'boolean') cur.security.maintenanceMode = s.maintenanceMode;
      if (typeof s.maintenanceMessage === 'string') {
        cur.security.maintenanceMessage = s.maintenanceMessage.trim().slice(0, 240);
      }
      if (typeof s.readOnlyMode === 'boolean') cur.security.readOnlyMode = s.readOnlyMode;
      cur.security.sessionTtlHours = clampInt(
        s.sessionTtlHours,
        1,
        720,
        cur.security.sessionTtlHours,
      );
      cur.security.rateLimitPostsPerHour = clampInt(
        s.rateLimitPostsPerHour,
        1,
        500,
        cur.security.rateLimitPostsPerHour,
      );
      cur.security.rateLimitMessagesPerMin = clampInt(
        s.rateLimitMessagesPerMin,
        1,
        300,
        cur.security.rateLimitMessagesPerMin,
      );
    }

    if (Array.isArray(body.customModules)) {
      cur.customModules = body.customModules
        .filter(
          (cm): cm is CustomModuleControl =>
            Boolean(cm && typeof cm.key === 'string' && typeof cm.label === 'string'),
        )
        .map((cm) => ({
          key: cm.key.trim().slice(0, 40),
          label: cm.label.trim().slice(0, 60),
          description: typeof cm.description === 'string' ? cm.description.trim().slice(0, 160) : '',
          category:
            cm.category === 'social' ||
            cm.category === 'moderation' ||
            cm.category === 'engagement' ||
            cm.category === 'experimental'
              ? cm.category
              : 'experimental',
          enabled: Boolean(cm.enabled),
          rollout:
            cm.rollout === 'all' || cm.rollout === 'verified' || cm.rollout === 'admins_only'
              ? cm.rollout
              : 'admins_only',
          updatedAt: new Date().toISOString(),
        }))
        .slice(0, 50);
    }

    cur.updatedAt = new Date().toISOString();
    store.logAdminAction('تحديث الإعدادات', 'إعدادات المنصة', 'تم حفظ تعديلات الإعدادات المباشرة');
    store.save();
    res.json({ config: cur });
  });

  app.post('/api/admin/config/reset', requireAdminAuth, (_req, res) => {
    const data = store.getData();
    data.config = createDefaultConfig();
    store.logAdminAction('استعادة الافتراضي', 'إعدادات المنصة', 'تمت استعادة كافة الإعدادات الافتراضية');
    store.save();
    res.json({ config: data.config });
  });

  app.post('/api/admin/custom-modules', requireAdminAuth, (req, res) => {
    const key = typeof req.body?.key === 'string' ? req.body.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_') : '';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const category = req.body?.category;
    const rollout = req.body?.rollout;
    const enabled = Boolean(req.body?.enabled);

    if (key.length < 2 || key.length > 40 || label.length < 2 || label.length > 60) {
      res.status(400).json({ error: 'يرجى إدخال معرف إنجليزي صالح واسم واضح للوحدة' });
      return;
    }

    const customModules = store.getData().config.customModules;
    if (customModules.some((m) => m.key === key)) {
      res.status(409).json({ error: 'يوجد وحدة تحكم بهذا المعرف مسبقاً' });
      return;
    }

    const item: CustomModuleControl = {
      key,
      label,
      description: description.slice(0, 160),
      category:
        category === 'social' || category === 'moderation' || category === 'engagement' || category === 'experimental'
          ? category
          : 'experimental',
      enabled,
      rollout:
        rollout === 'all' || rollout === 'verified' || rollout === 'admins_only' ? rollout : 'all',
      updatedAt: new Date().toISOString(),
    };
    customModules.unshift(item);
    store.getData().config.updatedAt = new Date().toISOString();
    store.logAdminAction('إضافة وحدة ميزة', item.label, `المعرف: ${item.key}`);
    store.save();
    res.status(201).json({ module: item, config: store.getData().config });
  });

  app.delete('/api/admin/custom-modules/:key', requireAdminAuth, (req, res) => {
    const list = store.getData().config.customModules;
    const idx = list.findIndex((m) => m.key === req.params.key);
    if (idx === -1) {
      res.status(404).json({ error: 'الوحدة غير موجودة' });
      return;
    }
    const [removed] = list.splice(idx, 1);
    store.logAdminAction('حذف وحدة ميزة', removed.label, `المعرف: ${removed.key}`);
    store.save();
    res.json({ config: store.getData().config });
  });

  // Admin Users Management
  app.get('/api/admin/users', requireAdminAuth, (_req, res) => {
    const users = store.getData().users.map((u) => store.toAdminUser(u));
    res.json({ users });
  });

  app.patch('/api/admin/users/:id', requireAdminAuth, (req, res) => {
    const target = store.findUserById(req.params.id);
    if (!target) {
      res.status(404).json({ error: 'العضو غير موجود' });
      return;
    }
    const { verified, suspended, canPost, canMessage, isDemo, name, city } = req.body ?? {};
    const changes: string[] = [];
    if (typeof verified === 'boolean') {
      target.verified = verified;
      changes.push(verified ? 'توثيق الحساب' : 'إلغاء التوثيق');
    }
    if (typeof suspended === 'boolean') {
      target.suspended = suspended;
      changes.push(suspended ? 'إيقاف الحساب' : 'إعادة تفعيل الحساب');
    }
    if (typeof canPost === 'boolean') {
      target.canPost = canPost;
      changes.push(canPost ? 'تفعيل النشر' : 'منع النشر');
    }
    if (typeof canMessage === 'boolean') {
      target.canMessage = canMessage;
      changes.push(canMessage ? 'تفعيل الدردشة' : 'منع الدردشة');
    }
    if (typeof isDemo === 'boolean') {
      target.isDemo = isDemo;
      changes.push(isDemo ? 'تعيين كحساب تجريبي' : 'إلغاء الحساب التجريبي');
    }
    if (typeof name === 'string' && name.trim().length >= 2) {
      target.name = name.trim().slice(0, 60);
    }
    if (typeof city === 'string') {
      target.city = city.trim().slice(0, 60);
    }

    store.logAdminAction('إدارة عضو', target.name, changes.join('، ') || 'تحديث بيانات العضو');
    store.save();
    res.json({ user: store.toAdminUser(target) });
  });

  app.delete('/api/admin/users/:id', requireAdminAuth, (req, res) => {
    const data = store.getData();
    const idx = data.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'العضو غير موجود' });
      return;
    }
    const [removed] = data.users.splice(idx, 1);
    for (const u of data.users) {
      u.friends = u.friends.filter((id) => id !== removed.id);
      u.friendRequestsSent = u.friendRequestsSent.filter((id) => id !== removed.id);
      u.friendRequestsReceived = u.friendRequestsReceived.filter((id) => id !== removed.id);
    }
    data.posts = data.posts.filter((p) => p.authorId !== removed.id);
    for (const p of data.posts) {
      p.comments = p.comments.filter((c) => c.authorId !== removed.id);
      delete p.reactions[removed.id];
    }
    data.stories = data.stories.filter((s) => s.authorId !== removed.id);
    data.messages = data.messages.filter(
      (m) => m.senderId !== removed.id && m.receiverId !== removed.id,
    );
    data.notifications = data.notifications.filter(
      (n) => n.userId !== removed.id && n.actorId !== removed.id,
    );
    for (const g of data.groups) {
      g.joinedUserIds = g.joinedUserIds.filter((id) => id !== removed.id);
    }
    store.logAdminAction('حذف عضو', removed.name, `تم حذف الحساب (${removed.email}) وكافة بياناته`);
    store.save();
    res.json({ ok: true });
  });

  // Admin Posts & Stories Moderation
  app.get('/api/admin/posts', requireAdminAuth, (_req, res) => {
    const posts = [...store.getData().posts]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((p) => store.hydratePost(p));
    res.json({ posts });
  });

  app.patch('/api/admin/posts/:id', requireAdminAuth, (req, res) => {
    const post = store.getData().posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود' });
      return;
    }
    const { isPinned, privacy } = req.body ?? {};
    if (typeof isPinned === 'boolean') {
      post.isPinned = isPinned;
      store.logAdminAction(
        isPinned ? 'تثبيت منشور' : 'إلغاء تثبيت منشور',
        post.id,
        post.content.slice(0, 60),
      );
    }
    if (typeof privacy === 'string' && VALID_PRIVACY.has(privacy)) {
      post.privacy = privacy as PrivacyLevel;
    }
    store.save();
    res.json({ post: store.hydratePost(post) });
  });

  app.delete('/api/admin/posts/:id', requireAdminAuth, (req, res) => {
    const data = store.getData();
    const idx = data.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المنشور غير موجود' });
      return;
    }
    const [removed] = data.posts.splice(idx, 1);
    for (const r of data.reports) {
      if (r.postId === removed.id && r.status === 'open') {
        r.status = 'resolved';
      }
    }
    store.logAdminAction('حذف منشور إدارياً', removed.id, removed.content.slice(0, 60));
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/admin/stories', requireAdminAuth, (_req, res) => {
    const now = Date.now();
    const stories = store
      .getData()
      .stories.filter((s) => new Date(s.expiresAt).getTime() > now)
      .map((s) => {
        const author = store.findUserById(s.authorId);
        return { ...s, author: author ? store.toPublicUser(author) : undefined };
      });
    res.json({ stories });
  });

  app.delete('/api/admin/stories/:id', requireAdminAuth, (req, res) => {
    const stories = store.getData().stories;
    const idx = stories.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'القصة غير موجودة' });
      return;
    }
    const [removed] = stories.splice(idx, 1);
    store.logAdminAction('حذف قصة إدارياً', removed.id, removed.text || 'قصة مصورة');
    store.save();
    res.json({ ok: true });
  });

  // Admin Reports Queue
  app.get('/api/admin/reports', requireAdminAuth, (_req, res) => {
    const reports = [...store.getData().reports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    res.json({ reports });
  });

  app.patch('/api/admin/reports/:id', requireAdminAuth, (req, res) => {
    const data = store.getData();
    const report = data.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'البلاغ غير موجود' });
      return;
    }
    const action = req.body?.action;
    if (action === 'delete_post') {
      const pIdx = data.posts.findIndex((p) => p.id === report.postId);
      if (pIdx !== -1) data.posts.splice(pIdx, 1);
      for (const r of data.reports) {
        if (r.postId === report.postId && r.status === 'open') r.status = 'resolved';
      }
      store.logAdminAction('معالجة بلاغ وحذف المنشور', report.postId, report.reason);
    } else if (action === 'dismiss') {
      report.status = 'dismissed';
      store.logAdminAction('تجاهل بلاغ', report.postId, report.reason);
    } else if (action === 'resolve') {
      report.status = 'resolved';
      store.logAdminAction('إغلاق بلاغ', report.postId, report.reason);
    } else {
      res.status(400).json({ error: 'إجراء غير صالح' });
      return;
    }
    store.save();
    res.json({ report });
  });

  // Admin Groups / Circles Management
  app.get('/api/admin/groups', requireAdminAuth, (_req, res) => {
    const data = store.getData();
    const groups = data.groups.map((g) => ({
      ...g,
      membersCount: g.joinedUserIds.length,
      postsCount: data.posts.filter((p) => p.groupId === g.id).length,
    }));
    res.json({ groups });
  });

  app.post('/api/admin/groups', requireAdminAuth, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const coverGradient =
      typeof req.body?.coverGradient === 'string' && VALID_GROUP_GRADIENTS.has(req.body.coverGradient)
        ? req.body.coverGradient
        : 'from-[#15803D] to-[#064E3B]';

    if (name.length < 3 || name.length > 60) {
      res.status(400).json({ error: 'اسم الدائرة يجب أن يكون بين 3 و 60 حرفاً' });
      return;
    }
    const newGroup = {
      id: `grp_${crypto.randomBytes(4).toString('hex')}`,
      name,
      description: description.slice(0, 240) || 'دائرة تفاعلية جديدة على منصة Dawebna.',
      category: category.slice(0, 40) || 'عام',
      coverGradient,
      joinedUserIds: [],
      locked: Boolean(req.body?.locked),
      featured: Boolean(req.body?.featured),
    };
    store.getData().groups.unshift(newGroup);
    store.logAdminAction('إنشاء دائرة', newGroup.name, newGroup.category);
    store.save();
    res.status(201).json({ group: { ...newGroup, membersCount: 0, postsCount: 0 } });
  });

  app.patch('/api/admin/groups/:id', requireAdminAuth, (req, res) => {
    const grp = store.getData().groups.find((g) => g.id === req.params.id);
    if (!grp) {
      res.status(404).json({ error: 'الدائرة غير موجودة' });
      return;
    }
    const { name, description, category, coverGradient, locked, featured } = req.body ?? {};
    if (typeof name === 'string' && name.trim().length >= 3) grp.name = name.trim().slice(0, 60);
    if (typeof description === 'string') grp.description = description.trim().slice(0, 240);
    if (typeof category === 'string' && category.trim()) grp.category = category.trim().slice(0, 40);
    if (typeof coverGradient === 'string' && VALID_GROUP_GRADIENTS.has(coverGradient)) {
      grp.coverGradient = coverGradient;
    }
    if (typeof locked === 'boolean') grp.locked = locked;
    if (typeof featured === 'boolean') grp.featured = featured;
    store.logAdminAction('تحديث دائرة', grp.name, grp.locked ? 'مقفلة للنشر' : 'متاحة');
    store.save();
    res.json({
      group: {
        ...grp,
        membersCount: grp.joinedUserIds.length,
        postsCount: store.getData().posts.filter((p) => p.groupId === grp.id).length,
      },
    });
  });

  app.delete('/api/admin/groups/:id', requireAdminAuth, (req, res) => {
    const groups = store.getData().groups;
    const idx = groups.findIndex((g) => g.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الدائرة غير موجودة' });
      return;
    }
    const [removed] = groups.splice(idx, 1);
    store.logAdminAction('حذف دائرة', removed.name, removed.category);
    store.save();
    res.json({ ok: true });
  });

  // =========================================================================
  // PUBLIC / SOCIAL PLATFORM ROUTES (Enforcing PlatformConfig in Real Time)
  // =========================================================================

  // Demo profiles metadata (public, no passwords/emails leaked)
  app.get('/api/auth/demo-accounts', requireNotMaintenance, (_req, res) => {
    const cfg = store.getData().config;
    if (!cfg.registrationRules.allowDemoLogin) {
      res.json({ accounts: [] });
      return;
    }
    const demos = store
      .getData()
      .users.filter((u) => u.isDemo && !u.suspended)
      .map((u) => store.toPublicUser(u));
    res.json({ accounts: demos });
  });

  // One-click demo persona sign-in (only allowed for explicitly seeded demo accounts)
  app.post('/api/auth/demo', requireNotMaintenance, (req, res) => {
    const cfg = store.getData().config;
    if (!cfg.registrationRules.allowDemoLogin) {
      res.status(403).json({ error: 'تم إيقاف الدخول بالحسابات التجريبية من قِبل الإدارة' });
      return;
    }
    const userId = typeof req.body?.userId === 'string' ? req.body.userId : 'user_karim';
    const user = store.findUserById(userId);
    if (!user || !user.isDemo || user.suspended) {
      res.status(403).json({ error: 'هذا الحساب غير متاح للدخول التجريبي' });
      return;
    }
    const token = signToken(user.id, 'user', cfg.security.sessionTtlHours);
    res.json({ token, user: store.toAuthUser(user) });
  });

  app.post('/api/auth/register', requireNotMaintenance, (req, res) => {
    const cfg = store.getData().config;
    if (!cfg.registrationRules.allowRegistration) {
      res.status(403).json({ error: 'تم إيقاف تسجيل الحسابات الجديدة مؤقتاً من قِبل الإدارة' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 60) : '';

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'يجب أن يكون الاسم بين حرفين و 60 حرفاً' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
      return;
    }
    if (cfg.registrationRules.requireCityOnRegister && city.length < 2) {
      res.status(400).json({ error: 'إدخال المدينة مطلوب للتسجيل حسب إعدادات المنصة' });
      return;
    }
    const minPass = cfg.registrationRules.minPasswordLength;
    if (password.length < minPass || password.length > 100) {
      res.status(400).json({ error: `كلمة المرور يجب أن تكون ${minPass} أحرف على الأقل` });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
      return;
    }

    const autoFriendId = cfg.registrationRules.autoFriendUserId;
    const autoFriendUser = autoFriendId ? store.findUserById(autoFriendId) : undefined;

    const colors = ['#15803D', '#DC2626', '#111315', '#166534', '#B91C1C'];
    const newUser: StoredUser = {
      id: `user_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      passwordHash: hashPassword(password),
      avatar: '',
      avatarColor: colors[Math.floor(Math.random() * colors.length)],
      coverPhoto: '/src/assets/images/cover_city_sunset_1796655766748.jpg',
      bio: cfg.registrationRules.defaultUserBio || 'عضو جديد في منصة Dawebna.',
      city: city || 'العالم العربي',
      work: '',
      education: '',
      joinedAt: new Date().toISOString(),
      friends: autoFriendUser ? [autoFriendUser.id] : [],
      friendRequestsSent: [],
      friendRequestsReceived: [],
      savedPostIds: [],
      isDemo: false,
      isOnline: true,
      verified: false,
      suspended: false,
      canPost: true,
      canMessage: true,
    };

    const data = store.getData();
    data.users.push(newUser);
    if (autoFriendUser && !autoFriendUser.friends.includes(newUser.id)) {
      autoFriendUser.friends.push(newUser.id);
    }
    store.save();

    const token = signToken(newUser.id, 'user', cfg.security.sessionTtlHours);
    res.status(201).json({ token, user: store.toAuthUser(newUser) });
  });

  app.post('/api/auth/login', requireNotMaintenance, (req, res) => {
    const cfg = store.getData().config;
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
      return;
    }
    const user = store.findUserByEmail(email);
    if (!user || user.isDemo || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
      return;
    }
    if (user.suspended) {
      res.status(403).json({ error: 'تم إيقاف هذا الحساب من قِبل إدارة المنصة' });
      return;
    }
    const token = signToken(user.id, 'user', cfg.security.sessionTtlHours);
    res.json({ token, user: store.toAuthUser(user) });
  });

  app.get('/api/auth/me', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: store.toAuthUser(req.currentUser!) });
  });

  // Update profile
  app.patch(
    '/api/profile',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const { name, bio, city, work, education, avatar, coverPhoto } = req.body ?? {};

      if (typeof name === 'string') {
        const t = name.trim();
        if (t.length < 2 || t.length > 60) {
          res.status(400).json({ error: 'الاسم غير صالح' });
          return;
        }
        me.name = t;
      }
      if (typeof bio === 'string') me.bio = bio.trim().slice(0, 240);
      if (typeof city === 'string') me.city = city.trim().slice(0, 60);
      if (typeof work === 'string') me.work = work.trim().slice(0, 100);
      if (typeof education === 'string') me.education = education.trim().slice(0, 100);
      if (avatar === '') me.avatar = '';
      else if (avatar !== undefined) {
        if (!isSafeImageUrl(avatar)) {
          res.status(400).json({ error: 'صورة الملف الشخصي غير صالحة' });
          return;
        }
        me.avatar = avatar;
      }
      if (coverPhoto === '') me.coverPhoto = '';
      else if (coverPhoto !== undefined) {
        if (!isSafeImageUrl(coverPhoto)) {
          res.status(400).json({ error: 'صورة الغلاف غير صالحة' });
          return;
        }
        me.coverPhoto = coverPhoto;
      }

      store.save();
      res.json({ user: store.toAuthUser(me) });
    },
  );

  // Posts feed
  app.get('/api/posts', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    const cfg = store.getData().config;
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const authorId = typeof req.query.authorId === 'string' ? req.query.authorId : '';
    const groupId = typeof req.query.groupId === 'string' ? req.query.groupId : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let items = store
      .getData()
      .posts.filter((p) => canViewPost(p.authorId, p.privacy, me));

    if (filter === 'friends') {
      items = items.filter((p) => p.authorId === me.id || me.friends.includes(p.authorId));
    } else if (filter === 'saved') {
      items = items.filter((p) => me.savedPostIds.includes(p.id));
    }

    if (authorId) {
      items = items.filter((p) => p.authorId === authorId);
    }
    if (groupId) {
      items = items.filter((p) => p.groupId === groupId);
    }
    if (q) {
      items = items.filter((p) => {
        const author = store.findUserById(p.authorId);
        return (
          p.content.toLowerCase().includes(q) ||
          (author && author.name.toLowerCase().includes(q)) ||
          (p.groupName && p.groupName.toLowerCase().includes(q))
        );
      });
    }

    const sorted = [...items]
      .sort((a, b) => {
        if (cfg.modules.enablePinnedPosts && !groupId && !authorId) {
          const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
          if (pinDiff !== 0) return pinDiff;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .map((p) => store.hydratePost(p, me));

    res.json({ posts: sorted });
  });

  app.post(
    '/api/posts',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enablePostsComposer) {
        res.status(403).json({ error: 'تم تعطيل إنشاء المنشورات مؤقتاً من الإدارة' });
        return;
      }
      if (me.canPost === false) {
        res.status(403).json({ error: 'تم تقييد صلاحية النشر لهذا الحساب' });
        return;
      }
      if (!checkRateLimit(postRateBuckets, me.id, cfg.security.rateLimitPostsPerHour, 3600 * 1000)) {
        res.status(429).json({ error: 'تجاوزت الحد المسموح به للمنشورات في الساعة' });
        return;
      }

      const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      const privacyRaw = req.body?.privacy;
      let privacy: PrivacyLevel =
        typeof privacyRaw === 'string' && VALID_PRIVACY.has(privacyRaw)
          ? (privacyRaw as PrivacyLevel)
          : cfg.contentRules.defaultPrivacy;
      if (!cfg.contentRules.allowFriendsOnlyPrivacy && privacy === 'friends') {
        privacy = 'public';
      }

      const feeling =
        cfg.contentRules.allowFeelingsTag && typeof req.body?.feeling === 'string'
          ? req.body.feeling.trim().slice(0, 50)
          : undefined;
      const imageUrl = req.body?.imageUrl;
      const bgGradient = req.body?.bgGradient;
      const groupId = typeof req.body?.groupId === 'string' ? req.body.groupId.trim() : undefined;

      if (!rawContent && !imageUrl) {
        res.status(400).json({ error: 'يرجى كتابة نص أو إرفاق صورة للمنشور' });
        return;
      }
      if (rawContent.length > cfg.contentRules.maxPostLength) {
        res.status(400).json({
          error: `تجاوز المنشور الحد الأقصى المسموح به (${cfg.contentRules.maxPostLength} حرف)`,
        });
        return;
      }
      if (imageUrl !== undefined && imageUrl !== '') {
        if (!cfg.contentRules.allowImageUploads) {
          res.status(403).json({ error: 'تم إيقاف رفع الصور حالياً من قِبل الإدارة' });
          return;
        }
        if (!isSafeImageUrl(imageUrl)) {
          res.status(400).json({ error: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً' });
          return;
        }
      }
      if (bgGradient !== undefined && bgGradient !== '') {
        if (!cfg.contentRules.allowGradientPosts) {
          res.status(403).json({ error: 'بطاقات الألوان المتدرجة معطلة حالياً' });
          return;
        }
        if (!isSafeGradient(bgGradient)) {
          res.status(400).json({ error: 'خلفية المنشور غير صالحة' });
          return;
        }
      }

      const filtered = applyContentFilter(rawContent, cfg);
      if (!filtered.ok) {
        res.status(400).json({ error: filtered.error });
        return;
      }

      let groupName: string | undefined;
      if (groupId) {
        const grp = store.getData().groups.find((g) => g.id === groupId);
        if (!grp) {
          res.status(404).json({ error: 'الدائرة غير موجودة' });
          return;
        }
        if (grp.locked) {
          res.status(403).json({ error: 'النشر مقفل في هذه الدائرة بقرار من الإدارة' });
          return;
        }
        groupName = grp.name;
      }

      const newPost = {
        id: `post_${crypto.randomBytes(6).toString('hex')}`,
        authorId: me.id,
        content: filtered.text,
        imageUrl: imageUrl || undefined,
        bgGradient: !imageUrl && bgGradient ? bgGradient : undefined,
        feeling: feeling || undefined,
        privacy,
        createdAt: new Date().toISOString(),
        reactions: {},
        comments: [],
        sharesCount: 0,
        isPinned: false,
        groupId,
        groupName,
      };

      store.getData().posts.unshift(newPost);
      store.save();

      res.status(201).json({ post: store.hydratePost(newPost, me) });
    },
  );

  app.delete(
    '/api/posts/:id',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const posts = store.getData().posts;
      const idx = posts.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      if (posts[idx].authorId !== me.id) {
        res.status(403).json({ error: 'لا يمكنك حذف منشور لا يخصك' });
        return;
      }
      posts.splice(idx, 1);
      store.save();
      res.json({ ok: true });
    },
  );

  app.post(
    '/api/posts/:id/react',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableReactions) {
        res.status(403).json({ error: 'التفاعلات معطلة حالياً من قِبل الإدارة' });
        return;
      }
      const post = store.getData().posts.find((p) => p.id === req.params.id);
      if (!post || !canViewPost(post.authorId, post.privacy, me)) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      const reaction = req.body?.reaction;
      if (reaction === null || reaction === '') {
        delete post.reactions[me.id];
      } else if (
        typeof reaction === 'string' &&
        VALID_REACTIONS.has(reaction) &&
        cfg.contentRules.allowedReactions.includes(reaction as ReactionType)
      ) {
        const prev = post.reactions[me.id];
        if (prev === reaction) {
          delete post.reactions[me.id];
        } else {
          post.reactions[me.id] = reaction as ReactionType;
          if (post.authorId !== me.id && !prev) {
            store.getData().notifications.unshift({
              id: `notif_${crypto.randomBytes(5).toString('hex')}`,
              userId: post.authorId,
              actorId: me.id,
              type: 'reaction',
              targetId: post.id,
              text: `تفاعل مع منشورك: "${post.content.slice(0, 45)}${post.content.length > 45 ? '...' : ''}"`,
              createdAt: new Date().toISOString(),
              read: false,
            });
          }
        }
      } else {
        res.status(400).json({ error: 'نوع التفاعل غير متاح حالياً' });
        return;
      }

      store.save();
      res.json({ post: store.hydratePost(post, me) });
    },
  );

  app.post(
    '/api/posts/:id/comments',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableComments) {
        res.status(403).json({ error: 'التعليقات معطلة حالياً من قِبل الإدارة' });
        return;
      }
      const post = store.getData().posts.find((p) => p.id === req.params.id);
      if (!post || !canViewPost(post.authorId, post.privacy, me)) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      if (!rawContent || rawContent.length > cfg.contentRules.maxCommentLength) {
        res.status(400).json({
          error: `يجب أن يكون التعليق بين حرف و ${cfg.contentRules.maxCommentLength} حرف`,
        });
        return;
      }
      const filtered = applyContentFilter(rawContent, cfg);
      if (!filtered.ok) {
        res.status(400).json({ error: filtered.error });
        return;
      }

      post.comments.push({
        id: `cmt_${crypto.randomBytes(5).toString('hex')}`,
        authorId: me.id,
        content: filtered.text,
        createdAt: new Date().toISOString(),
      });

      if (post.authorId !== me.id) {
        store.getData().notifications.unshift({
          id: `notif_${crypto.randomBytes(5).toString('hex')}`,
          userId: post.authorId,
          actorId: me.id,
          type: 'comment',
          targetId: post.id,
          text: `علّق على منشورك: "${filtered.text.slice(0, 45)}${filtered.text.length > 45 ? '...' : ''}"`,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }

      store.save();
      res.status(201).json({ post: store.hydratePost(post, me) });
    },
  );

  app.post(
    '/api/posts/:id/save',
    requireNotMaintenance,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      if (!store.getData().config.modules.enableBookmarks) {
        res.status(403).json({ error: 'ميزة حفظ المنشورات معطلة حالياً' });
        return;
      }
      const post = store.getData().posts.find((p) => p.id === req.params.id);
      if (!post || !canViewPost(post.authorId, post.privacy, me)) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      const idx = me.savedPostIds.indexOf(post.id);
      if (idx === -1) me.savedPostIds.push(post.id);
      else me.savedPostIds.splice(idx, 1);

      store.save();
      res.json({ post: store.hydratePost(post, me), savedPostIds: me.savedPostIds });
    },
  );

  app.post(
    '/api/posts/:id/share',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      if (!store.getData().config.modules.enableShares) {
        res.status(403).json({ error: 'ميزة إعادة النشر معطلة حالياً' });
        return;
      }
      const post = store.getData().posts.find((p) => p.id === req.params.id);
      if (!post || !canViewPost(post.authorId, post.privacy, me)) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      post.sharesCount += 1;
      if (post.authorId !== me.id) {
        store.getData().notifications.unshift({
          id: `notif_${crypto.randomBytes(5).toString('hex')}`,
          userId: post.authorId,
          actorId: me.id,
          type: 'share',
          targetId: post.id,
          text: 'شارك منشورك مع متابعيه.',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
      store.save();
      res.json({ post: store.hydratePost(post, me) });
    },
  );

  app.post(
    '/api/posts/:id/report',
    requireNotMaintenance,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      if (!store.getData().config.modules.enableContentReporting) {
        res.status(403).json({ error: 'نظام الإبلاغ معطل حالياً' });
        return;
      }
      const post = store.getData().posts.find((p) => p.id === req.params.id);
      if (!post || !canViewPost(post.authorId, post.privacy, me)) {
        res.status(404).json({ error: 'المنشور غير موجود' });
        return;
      }
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 80) : '';
      const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 300) : '';
      if (!reason) {
        res.status(400).json({ error: 'يرجى تحديد سبب البلاغ' });
        return;
      }
      const author = store.findUserById(post.authorId);
      const report = {
        id: `rep_${crypto.randomBytes(5).toString('hex')}`,
        postId: post.id,
        reporterId: me.id,
        reporterName: me.name,
        reason,
        details,
        status: 'open' as const,
        createdAt: new Date().toISOString(),
        postContentSnapshot: post.content.slice(0, 180) || '[منشور مصوّر]',
        postAuthorName: author?.name || 'مستخدم',
      };
      store.getData().reports.unshift(report);
      store.save();
      res.status(201).json({ ok: true });
    },
  );

  // Stories
  app.get('/api/stories', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    if (!store.getData().config.modules.enableStories) {
      res.json({ stories: [] });
      return;
    }
    const now = Date.now();
    const stories = store
      .getData()
      .stories.filter((s) => new Date(s.expiresAt).getTime() > now)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((s) => {
        const author = store.findUserById(s.authorId);
        return {
          ...s,
          author: author ? store.toPublicUser(author, me) : undefined,
        };
      });
    res.json({ stories });
  });

  app.post(
    '/api/stories',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableStories) {
        res.status(403).json({ error: 'القصص واللحظات معطلة حالياً' });
        return;
      }
      if (me.canPost === false) {
        res.status(403).json({ error: 'تم تقييد صلاحية النشر لهذا الحساب' });
        return;
      }
      const rawText =
        typeof req.body?.text === 'string'
          ? req.body.text.trim().slice(0, cfg.contentRules.maxStoryTextLength)
          : '';
      const imageUrl = req.body?.imageUrl;
      const bgGradient = req.body?.bgGradient;

      if (!rawText && !imageUrl) {
        res.status(400).json({ error: 'يرجى إضافة نص أو صورة للقصة' });
        return;
      }
      if (imageUrl) {
        if (!cfg.contentRules.allowImageUploads) {
          res.status(403).json({ error: 'رفع الصور معطل حالياً' });
          return;
        }
        if (!isSafeImageUrl(imageUrl)) {
          res.status(400).json({ error: 'صورة القصة غير صالحة' });
          return;
        }
      }
      if (bgGradient && !isSafeGradient(bgGradient)) {
        res.status(400).json({ error: 'خلفية القصة غير صالحة' });
        return;
      }

      const filtered = applyContentFilter(rawText, cfg);
      if (!filtered.ok) {
        res.status(400).json({ error: filtered.error });
        return;
      }

      const story = {
        id: `story_${crypto.randomBytes(5).toString('hex')}`,
        authorId: me.id,
        text: filtered.text || undefined,
        imageUrl: imageUrl || undefined,
        bgGradient: !imageUrl
          ? bgGradient || 'linear-gradient(135deg, #15803D 0%, #064E3B 100%)'
          : undefined,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(
          Date.now() + cfg.contentRules.storyDurationHours * 3600 * 1000,
        ).toISOString(),
        viewers: [me.id],
      };

      store.getData().stories.unshift(story);
      store.save();
      res.status(201).json({ story: { ...story, author: store.toPublicUser(me, me) } });
    },
  );

  app.post('/api/stories/:id/view', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    const story = store.getData().stories.find((s) => s.id === req.params.id);
    if (!story) {
      res.status(404).json({ error: 'القصة غير موجودة' });
      return;
    }
    if (!story.viewers.includes(me.id)) {
      story.viewers.push(me.id);
      store.save();
    }
    res.json({ ok: true });
  });

  // Users & Friends
  app.get('/api/users', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    let users = store.getData().users.filter((u) => !u.suspended);
    if (q) {
      users = users.filter(
        (u) => u.name.toLowerCase().includes(q) || u.city.toLowerCase().includes(q),
      );
    }
    res.json({ users: users.map((u) => store.toPublicUser(u, me)) });
  });

  app.get('/api/users/:id', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    const target = store.findUserById(req.params.id);
    if (!target || target.suspended) {
      res.status(404).json({ error: 'المستخدم غير موجود' });
      return;
    }
    res.json({ user: store.toPublicUser(target, me) });
  });

  app.post(
    '/api/friends/request',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableFriendsSystem) {
        res.status(403).json({ error: 'نظام الشبكة والأصدقاء معطل حالياً' });
        return;
      }
      if (me.friends.length >= cfg.registrationRules.maxFriendsLimit) {
        res.status(400).json({ error: 'وصلت إلى الحد الأقصى المسموح به في الشبكة' });
        return;
      }
      const targetId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
      const target = store.findUserById(targetId);
      if (!target || target.id === me.id || target.suspended) {
        res.status(400).json({ error: 'المستخدم المستهدف غير صالح' });
        return;
      }
      if (me.friends.includes(target.id)) {
        res.status(400).json({ error: 'أنتما أصدقاء بالفعل' });
        return;
      }
      if (!me.friendRequestsSent.includes(target.id)) {
        me.friendRequestsSent.push(target.id);
      }
      if (!target.friendRequestsReceived.includes(me.id)) {
        target.friendRequestsReceived.push(me.id);
        store.getData().notifications.unshift({
          id: `notif_${crypto.randomBytes(5).toString('hex')}`,
          userId: target.id,
          actorId: me.id,
          type: 'friend_request',
          text: 'أرسل لك طلب تواصل جديد.',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
      store.save();
      res.json({
        user: store.toAuthUser(me),
        target: store.toPublicUser(target, me),
      });
    },
  );

  app.post(
    '/api/friends/respond',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const targetId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
      const action = req.body?.action;
      const target = store.findUserById(targetId);
      if (!target || target.id === me.id) {
        res.status(400).json({ error: 'المستخدم غير موجود' });
        return;
      }

      me.friendRequestsReceived = me.friendRequestsReceived.filter((id) => id !== target.id);
      target.friendRequestsSent = target.friendRequestsSent.filter((id) => id !== me.id);

      if (action === 'accept') {
        if (!me.friends.includes(target.id)) me.friends.push(target.id);
        if (!target.friends.includes(me.id)) target.friends.push(me.id);
        store.getData().notifications.unshift({
          id: `notif_${crypto.randomBytes(5).toString('hex')}`,
          userId: target.id,
          actorId: me.id,
          type: 'friend_accept',
          text: 'وافق على طلب التواصل الخاص بك.',
          createdAt: new Date().toISOString(),
          read: false,
        });
      }

      store.save();
      res.json({
        user: store.toAuthUser(me),
        target: store.toPublicUser(target, me),
      });
    },
  );

  app.post(
    '/api/friends/remove',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const targetId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : '';
      const target = store.findUserById(targetId);
      if (!target) {
        res.status(404).json({ error: 'المستخدم غير موجود' });
        return;
      }
      me.friends = me.friends.filter((id) => id !== target.id);
      target.friends = target.friends.filter((id) => id !== me.id);
      me.friendRequestsSent = me.friendRequestsSent.filter((id) => id !== target.id);
      target.friendRequestsReceived = target.friendRequestsReceived.filter((id) => id !== me.id);
      store.save();
      res.json({
        user: store.toAuthUser(me),
        target: store.toPublicUser(target, me),
      });
    },
  );

  // Groups / Circles
  app.get('/api/groups', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    if (!store.getData().config.modules.enableGroups) {
      res.json({ groups: [] });
      return;
    }
    const groups = store.getData().groups.map((g) => ({
      ...g,
      membersCount: g.joinedUserIds.length,
      isJoined: g.joinedUserIds.includes(me.id),
    }));
    res.json({ groups });
  });

  app.post(
    '/api/groups',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableGroups || !cfg.modules.enableGroupCreation) {
        res.status(403).json({ error: 'إنشاء الدوائر الجديدة معطل من قِبل الإدارة' });
        return;
      }
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const coverGradient =
        typeof req.body?.coverGradient === 'string' && VALID_GROUP_GRADIENTS.has(req.body.coverGradient)
          ? req.body.coverGradient
          : 'from-[#15803D] to-[#064E3B]';

      if (name.length < 3 || name.length > 60) {
        res.status(400).json({ error: 'اسم الدائرة يجب أن يكون بين 3 و 60 حرفاً' });
        return;
      }
      const filteredName = applyContentFilter(name, cfg);
      if (!filteredName.ok) {
        res.status(400).json({ error: filteredName.error });
        return;
      }
      const newGroup = {
        id: `grp_${crypto.randomBytes(4).toString('hex')}`,
        name: filteredName.text,
        description: description.slice(0, 240) || 'دائرة مجتمعية في Dawebna.',
        category: category.slice(0, 40) || 'عام',
        coverGradient,
        joinedUserIds: [me.id],
        locked: false,
        featured: false,
      };
      store.getData().groups.unshift(newGroup);
      store.save();
      res.status(201).json({
        group: {
          ...newGroup,
          membersCount: 1,
          isJoined: true,
        },
      });
    },
  );

  app.post(
    '/api/groups/:id/toggle',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      if (!store.getData().config.modules.enableGroups) {
        res.status(403).json({ error: 'الدوائر معطلة حالياً' });
        return;
      }
      const grp = store.getData().groups.find((g) => g.id === req.params.id);
      if (!grp) {
        res.status(404).json({ error: 'الدائرة غير موجودة' });
        return;
      }
      const idx = grp.joinedUserIds.indexOf(me.id);
      if (idx === -1) grp.joinedUserIds.push(me.id);
      else grp.joinedUserIds.splice(idx, 1);
      store.save();
      res.json({
        group: {
          ...grp,
          membersCount: grp.joinedUserIds.length,
          isJoined: grp.joinedUserIds.includes(me.id),
        },
      });
    },
  );

  // Messages
  app.get('/api/messages', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    if (!store.getData().config.modules.enableDirectMessages) {
      res.json({ messages: [] });
      return;
    }
    const peerId = typeof req.query.peerId === 'string' ? req.query.peerId : '';
    const allMine = store
      .getData()
      .messages.filter((m) => m.senderId === me.id || m.receiverId === me.id);

    if (peerId) {
      const thread = allMine
        .filter(
          (m) =>
            (m.senderId === me.id && m.receiverId === peerId) ||
            (m.senderId === peerId && m.receiverId === me.id),
        )
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      let changed = false;
      for (const m of thread) {
        if (m.receiverId === me.id && !m.read) {
          m.read = true;
          changed = true;
        }
      }
      if (changed) store.save();

      res.json({ messages: thread });
      return;
    }

    res.json({ messages: allMine });
  });

  app.post(
    '/api/messages',
    requireNotMaintenance,
    requireWritablePlatform,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      const cfg = store.getData().config;
      if (!cfg.modules.enableDirectMessages) {
        res.status(403).json({ error: 'الدردشة الفورية معطلة حالياً من قِبل الإدارة' });
        return;
      }
      if (me.canMessage === false) {
        res.status(403).json({ error: 'تم تقييد صلاحية المراسلة لهذا الحساب' });
        return;
      }
      if (!checkRateLimit(messageRateBuckets, me.id, cfg.security.rateLimitMessagesPerMin, 60 * 1000)) {
        res.status(429).json({ error: 'تم تجاوز حد إرسال الرسائل في الدقيقة' });
        return;
      }

      const receiverId = typeof req.body?.receiverId === 'string' ? req.body.receiverId : '';
      const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

      const receiver = store.findUserById(receiverId);
      if (!receiver || receiver.id === me.id || receiver.suspended) {
        res.status(400).json({ error: 'المستلم غير صالح' });
        return;
      }
      if (!rawContent || rawContent.length > cfg.contentRules.maxMessageLength) {
        res.status(400).json({
          error: `الرسالة يجب أن تكون بين حرف و ${cfg.contentRules.maxMessageLength} حرف`,
        });
        return;
      }
      const filtered = applyContentFilter(rawContent, cfg);
      if (!filtered.ok) {
        res.status(400).json({ error: filtered.error });
        return;
      }

      const msg = {
        id: `msg_${crypto.randomBytes(6).toString('hex')}`,
        senderId: me.id,
        receiverId: receiver.id,
        content: filtered.text,
        createdAt: new Date().toISOString(),
        read: false,
      };

      store.getData().messages.push(msg);
      store.save();
      res.status(201).json({ message: msg });
    },
  );

  // Notifications
  app.get('/api/notifications', requireNotMaintenance, requireAuth, (req: AuthenticatedRequest, res) => {
    const me = req.currentUser!;
    if (!store.getData().config.modules.enableNotifications) {
      res.json({ notifications: [] });
      return;
    }
    const items = store
      .getData()
      .notifications.filter((n) => n.userId === me.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30)
      .map((n) => {
        const actor = store.findUserById(n.actorId);
        return {
          ...n,
          actor: actor ? store.toPublicUser(actor, me) : undefined,
        };
      });
    res.json({ notifications: items });
  });

  app.post(
    '/api/notifications/read-all',
    requireNotMaintenance,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const me = req.currentUser!;
      let changed = false;
      for (const n of store.getData().notifications) {
        if (n.userId === me.id && !n.read) {
          n.read = true;
          changed = true;
        }
      }
      if (changed) store.save();
      res.json({ ok: true });
    },
  );

  // Mount Vite middleware in dev or serve built assets in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dawebna server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
