import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Blocks,
  Check,
  Compass,
  Copy,
  Download,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquareOff,
  Palette,
  Pin,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  AdminAuditEntry,
  AdminOverviewStats,
  CustomModuleControl,
  PlatformConfig,
  PostItem,
  PostReportItem,
  ReactionType,
  StoryItem,
} from '../types';
import {
  CIRCLE_GRADIENTS,
  REACTION_META,
  adminApi,
  formatRelativeTimeAr,
  getAdminToken,
  setAdminToken,
} from '../lib/api';
import type { AdminGroupItem, AdminUserItem } from '../lib/api';
import { Avatar } from './Avatar';
import { DawebnaLogo } from './DawebnaLogo';

type AdminTab =
  | 'overview'
  | 'branding'
  | 'modules'
  | 'content_rules'
  | 'users'
  | 'moderation'
  | 'circles'
  | 'security';

interface AdminPortalProps {
  onExitToPublic: () => void;
  onConfigUpdated: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

const TAB_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'branding', label: 'الهوية والمظهر', icon: Palette },
  { id: 'modules', label: 'بوابات الميزات', icon: Blocks },
  { id: 'content_rules', label: 'قواعد المحتوى', icon: Sliders },
  { id: 'users', label: 'الأعضاء والتسجيل', icon: Users },
  { id: 'moderation', label: 'الرقابة والبلاغات', icon: FileText },
  { id: 'circles', label: 'إدارة الدوائر', icon: Compass },
  { id: 'security', label: 'الأمان والسجل', icon: ShieldCheck },
];

const CORE_MODULE_LABELS: {
  key: keyof PlatformConfig['modules'];
  label: string;
  desc: string;
}[] = [
  { key: 'enableStories', label: 'شريط القصص واللحظات (24 ساعة)', desc: 'إظهار شريط اللحظات أعلى الموجز والسماح بنشرها' },
  { key: 'enablePostsComposer', label: 'إنشاء المنشورات الجديدة', desc: 'تفعيل صندوق كتابة ونشر المشاركات للأعضاء' },
  { key: 'enableComments', label: 'التعليقات والنقاشات', desc: 'السماح بإضافة ردود وتعليقات أسفل المنشورات' },
  { key: 'enableReactions', label: 'شريط التفاعلات', desc: 'إتاحة التقدير والتفاعل بالرموز التعبيرية على المنشورات' },
  { key: 'enableShares', label: 'إعادة النشر', desc: 'تفعيل زر مشاركة المنشورات واحتساب عدد الإعادات' },
  { key: 'enableBookmarks', label: 'حفظ المنشورات', desc: 'السماح للأعضاء بحفظ المنشورات في مفضلتهم' },
  { key: 'enableGroups', label: 'قسم الدوائر والمجتمعات', desc: 'تفعيل التصفح والانضمام والنشر داخل الدوائر' },
  { key: 'enableGroupCreation', label: 'إنشاء الدوائر من الأعضاء', desc: 'السماح للأعضاء بإنشاء دوائر تفاعلية جديدة بأنفسهم' },
  { key: 'enableDirectMessages', label: 'الدردشة الفورية', desc: 'تفعيل صفحة الدردشة والنافذة العائمة للمراسلة الخاصة' },
  { key: 'enableFriendsSystem', label: 'نظام الشبكة والأصدقاء', desc: 'إتاحة إرسال وقبول طلبات التواصل واقتراحات المتابعة' },
  { key: 'enableGlobalSearch', label: 'البحث الشامل', desc: 'إظهار حقل البحث في الشريط العلوي لتصفية المنشورات' },
  { key: 'enableNotifications', label: 'نظام التنبيهات', desc: 'إظهار جرس الإشعارات وتحديثات التفاعل للأعضاء' },
  { key: 'enableContentReporting', label: 'الإبلاغ عن المحتوى', desc: 'إظهار زر الإبلاغ على المنشورات لإرسالها لطابور المراجعة' },
  { key: 'enableVerifiedBadges', label: 'شارات التوثيق', desc: 'عرض علامة التوثيق الخضراء بجانب أسماء الحسابات الموثقة' },
  { key: 'enablePinnedPosts', label: 'تثبيت المنشورات الإدارية', desc: 'رفع المنشورات المثبتة إلى مقدمة الموجز العام دائماً' },
];

function SwitchRow({
  label,
  description,
  checked,
  onChange,
  danger,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#111315] dark:text-[#F3F4F6]">{label}</p>
        {description && (
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer flex items-center ${
          checked
            ? danger
              ? 'bg-[#DC2626] justify-start'
              : 'bg-[#15803D] justify-start'
            : 'bg-[#D1D5DB] dark:bg-[#374151] justify-end'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
      </button>
    </div>
  );
}

export function AdminPortal({
  onExitToPublic,
  onConfigUpdated,
  darkMode,
  onToggleDark,
}: AdminPortalProps) {
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    envConfigured: boolean;
    claimed: boolean;
    authenticated: boolean;
  }>({
    loading: true,
    envConfigured: false,
    claimed: false,
    authenticated: Boolean(getAdminToken()),
  });

  // Auth form states
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard states
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [config, setConfig] = useState<PlatformConfig | null>(null);
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [reports, setReports] = useState<PostReportItem[]>([]);
  const [groups, setGroups] = useState<AdminGroupItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters & subforms
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'verified' | 'suspended' | 'demo'>('all');
  const [postSearch, setPostSearch] = useState('');
  const [blockedWordsDraft, setBlockedWordsDraft] = useState('');

  // Custom module form
  const [newModKey, setNewModKey] = useState('');
  const [newModLabel, setNewModLabel] = useState('');
  const [newModDesc, setNewModDesc] = useState('');
  const [newModCategory, setNewModCategory] =
    useState<CustomModuleControl['category']>('experimental');
  const [newModRollout, setNewModRollout] = useState<CustomModuleControl['rollout']>('all');

  // New group form
  const [newGrpName, setNewGrpName] = useState('');
  const [newGrpCat, setNewGrpCat] = useState('');
  const [newGrpDesc, setNewGrpDesc] = useState('');
  const [newGrpGrad, setNewGrpGrad] = useState(CIRCLE_GRADIENTS[0].value);

  // Change admin password form
  const [curAdminPass, setCurAdminPass] = useState('');
  const [nextAdminPass, setNextAdminPass] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ov, usr, pst, st, rep, grp] = await Promise.all([
        adminApi.getOverview(),
        adminApi.getUsers(),
        adminApi.getPosts(),
        adminApi.getStories(),
        adminApi.getReports(),
        adminApi.getGroups(),
      ]);
      setStats(ov.stats);
      setConfig(ov.config);
      setBlockedWordsDraft(ov.config.contentRules.blockedWords.join('\n'));
      setAuditLog(ov.auditLog);
      setUsers(usr.users);
      setPosts(pst.posts);
      setStories(st.stories);
      setReports(rep.reports);
      setGroups(grp.groups);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل بيانات الإدارة';
      if (msg.includes('صلاحية')) {
        setAdminToken(null);
        setAuthStatus((s) => ({ ...s, authenticated: false }));
      }
      showToast('err', msg);
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    adminApi
      .getStatus()
      .then((s) => {
        if (!active) return;
        const hasToken = Boolean(getAdminToken());
        setAuthStatus({
          loading: false,
          envConfigured: s.envConfigured,
          claimed: s.claimed,
          authenticated: hasToken,
        });
        if (hasToken) {
          loadAllAdminData();
        }
      })
      .catch(() => {
        if (active) setAuthStatus((s) => ({ ...s, loading: false }));
      });
    return () => {
      active = false;
    };
  }, [loadAllAdminData]);

  async function handleClaimSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (passcodeInput.length < 8) {
      setAuthError('يجب أن تكون كلمة مرور المالك 8 أحرف على الأقل');
      return;
    }
    if (passcodeInput !== confirmPassInput) {
      setAuthError('كلمتا المرور غير متطابقتين');
      return;
    }
    setAuthBusy(true);
    try {
      const { token } = await adminApi.claim(passcodeInput);
      setAdminToken(token);
      setPasscodeInput('');
      setConfirmPassInput('');
      setAuthStatus((s) => ({ ...s, claimed: true, authenticated: true }));
      await loadAllAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تفعيل البوابة');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const { token } = await adminApi.login(passcodeInput);
      setAdminToken(token);
      setPasscodeInput('');
      setAuthStatus((s) => ({ ...s, authenticated: true }));
      await loadAllAdminData();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'رمز الدخول غير صحيح');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveConfig(nextCfg?: PlatformConfig) {
    const target = nextCfg || config;
    if (!target) return;
    setSavingConfig(true);
    try {
      const parsedWords = blockedWordsDraft
        .split(/[\n,،]+/)
        .map((w) => w.trim())
        .filter(Boolean);
      const payload: PlatformConfig = {
        ...target,
        contentRules: {
          ...target.contentRules,
          blockedWords: parsedWords,
        },
      };
      const res = await adminApi.updateConfig(payload);
      setConfig(res.config);
      setBlockedWordsDraft(res.config.contentRules.blockedWords.join('\n'));
      onConfigUpdated();
      const ov = await adminApi.getOverview();
      setStats(ov.stats);
      setAuditLog(ov.auditLog);
      showToast('ok', 'تم حفظ وتطبيق كافة إعدادات المنصة مباشرة');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'فشل حفظ الإعدادات');
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleResetConfig() {
    setSavingConfig(true);
    try {
      const res = await adminApi.resetConfig();
      setConfig(res.config);
      setBlockedWordsDraft(res.config.contentRules.blockedWords.join('\n'));
      onConfigUpdated();
      showToast('ok', 'تمت استعادة الإعدادات الافتراضية بنجاح');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر استعادة الإعدادات');
    } finally {
      setSavingConfig(false);
    }
  }

  function handleAdminLogout() {
    setAdminToken(null);
    setAuthStatus((s) => ({ ...s, authenticated: false }));
  }

  // Gate Screens (Loading / First-Run Claim / Passcode Login)
  if (authStatus.loading) {
    return (
      <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <DawebnaLogo size="lg" />
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">جاري التحقق من بوابة الإدارة...</p>
        </div>
      </div>
    );
  }

  if (!authStatus.authenticated) {
    const needsFirstClaim = !authStatus.envConfigured && !authStatus.claimed;
    return (
      <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] text-[#111315] dark:text-[#F3F4F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <DawebnaLogo size="md" />
            <button
              type="button"
              onClick={onExitToPublic}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#15803D] cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للمنصة</span>
            </button>
          </div>

          <div className="border-t border-[#E5E7EB] dark:border-[#26292B] pt-4 space-y-1">
            <div className="flex items-center gap-2 text-[#15803D] dark:text-[#22C55E]">
              <Lock className="w-5 h-5" />
              <h1 className="text-lg font-bold text-[#111315] dark:text-[#F3F4F6]">
                {needsFirstClaim ? 'تعيين كلمة مرور المالك' : 'بوابة الإدارة الخاصة'}
              </h1>
            </div>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
              {needsFirstClaim
                ? 'هذا الرابط الخاص محجوز لمالك المنصة فقط. قم بتعيين كلمة مرور قوية لقفل اللوحة وحمايتها فوراً.'
                : authStatus.envConfigured
                  ? 'أدخل رمز الإدارة المضبوط في إعدادات البيئة (ADMIN_ACCESS_PASSCODE) لفتح لوحة التحكم.'
                  : 'أدخل كلمة مرور المالك للوصول إلى جميع إعدادات وإدارة منصة Dawebna.'}
            </p>
          </div>

          <form
            onSubmit={needsFirstClaim ? handleClaimSubmit : handleLoginSubmit}
            className="space-y-3.5"
          >
            <div>
              <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                {needsFirstClaim ? 'كلمة مرور المالك الجديدة' : 'رمز أو كلمة مرور الإدارة'}
              </label>
              <input
                type="password"
                required
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={needsFirstClaim ? '8 أحرف على الأقل' : 'أدخل الرمز السري...'}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </div>

            {needsFirstClaim && (
              <div>
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                  تأكيد كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs font-semibold text-[#DC2626] dark:text-[#EF4444] bg-[#DC2626]/10 px-3 py-2 rounded-xl">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-11 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {authBusy
                ? 'جاري التحقق...'
                : needsFirstClaim
                  ? 'حفظ كلمة المرور وفتح اللوحة'
                  : 'فتح لوحة التحكم الخاصة'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeTabLabel = TAB_ITEMS.find((t) => t.id === activeTab)?.label || '';
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q);
    if (!matchesQ) return false;
    if (userFilter === 'verified') return u.verified;
    if (userFilter === 'suspended') return u.suspended;
    if (userFilter === 'demo') return u.isDemo;
    return true;
  });

  const filteredPosts = posts.filter((p) => {
    const q = postSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.content.toLowerCase().includes(q) ||
      (p.author?.name || '').toLowerCase().includes(q) ||
      (p.groupName || '').toLowerCase().includes(q)
    );
  });

  const privateAdminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/dawebna-ctrl` : '/dawebna-ctrl';

  return (
    <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] text-[#111315] dark:text-[#F3F4F6] flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 h-16 bg-white dark:bg-[#141618] border-b border-[#E5E7EB] dark:border-[#26292B] px-4 md:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <DawebnaLogo size="sm" brandName={config?.branding.platformName || 'Dawebna'} />
          <span className="text-[#D1D5DB] dark:text-[#374151]">/</span>
          <span className="text-sm font-bold text-[#111315] dark:text-[#F3F4F6] whitespace-nowrap truncate">
            مركز التحكم الخاص · {activeTabLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleDark}
            className="h-9 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#26292B] text-xs font-semibold hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? 'الوضع الأبيض' : 'الوضع الأسود'}
          </button>

          <button
            type="button"
            onClick={() => handleSaveConfig()}
            disabled={savingConfig || !config}
            className="h-9 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingConfig ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>

          <button
            type="button"
            onClick={onExitToPublic}
            className="h-9 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>واجهة المنصة</span>
          </button>

          <button
            type="button"
            onClick={handleAdminLogout}
            title="قفل لوحة التحكم"
            aria-label="قفل لوحة التحكم"
            className="w-9 h-9 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#EF4444] inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl border text-sm font-semibold shadow-lg ${
            toast.type === 'ok'
              ? 'bg-[#15803D] text-white border-[#166534]'
              : 'bg-[#DC2626] text-white border-[#991B1B]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Workspace Body */}
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col md:flex-row">
        {/* Sidebar Navigation (240px-260px) */}
        <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-l border-[#E5E7EB] dark:border-[#26292B] bg-white dark:bg-[#141618] p-3">
          <nav className="flex md:flex-col gap-1 overflow-x-auto no-scrollbar">
            {TAB_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const openReportsCount =
                item.id === 'moderation' ? reports.filter((r) => r.status === 'open').length : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#15803D] text-white'
                      : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {openReportsCount > 0 && (
                    <span className="tabular-nums px-1.5 py-0.5 rounded-md bg-[#DC2626] text-white text-[11px] leading-none">
                      {openReportsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 md:p-6 space-y-6 min-w-0">
          {loadingData && !config ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-10 text-center text-sm text-[#6B7280]">
              جاري تحميل كافة إعدادات وبيانات المنصة...
            </div>
          ) : (
            config && (
              <>
                {/* 1. OVERVIEW TAB */}
                {activeTab === 'overview' && stats && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">نظرة عامة على {config.branding.platformName}</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        إحصاءات حية وإعدادات سريعة لإدارة وتشغيل المنصة لحظياً
                      </p>
                    </div>

                    {/* KPI Grid (Flat, Single-Elevation, Tabular Numerals) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'إجمالي الأعضاء', val: stats.totalUsers, tone: 'text-[#15803D] dark:text-[#22C55E]' },
                        { label: 'الموثقون / الموقوفون', val: `${stats.verifiedUsers} / ${stats.suspendedUsers}`, tone: 'text-[#111315] dark:text-white' },
                        { label: 'المنشورات / المثبتة', val: `${stats.totalPosts} / ${stats.pinnedPosts}`, tone: 'text-[#15803D] dark:text-[#22C55E]' },
                        { label: 'البلاغات المفتوحة', val: stats.openReports, tone: stats.openReports > 0 ? 'text-[#DC2626] dark:text-[#EF4444]' : 'text-[#111315] dark:text-white' },
                        { label: 'التعليقات والتفاعلات', val: `${stats.totalComments} / ${stats.totalReactions}`, tone: 'text-[#111315] dark:text-white' },
                        { label: 'القصص النشطة', val: stats.activeStories, tone: 'text-[#15803D] dark:text-[#22C55E]' },
                        { label: 'الدوائر المجتمعية', val: stats.totalGroups, tone: 'text-[#111315] dark:text-white' },
                        { label: 'رسائل الدردشة', val: stats.totalMessages, tone: 'text-[#111315] dark:text-white' },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-4"
                        >
                          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{kpi.label}</p>
                          <p className={`text-2xl font-extrabold tabular-nums mt-1 ${kpi.tone}`}>
                            {kpi.val}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Emergency & Quick Controls */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        أزرار التحكم الفوري والطوارئ
                      </h2>
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        <SwitchRow
                          label="وضع الصيانة الشامل"
                          description="إغلاق الواجهة العامة للمنصة مؤقتاً وعرض رسالة الصيانة للأعضاء مع بقاء بوابة الإدارة متاحة لك"
                          checked={config.security.maintenanceMode}
                          danger
                          onChange={(v) => {
                            const updated = {
                              ...config,
                              security: { ...config.security, maintenanceMode: v },
                            };
                            setConfig(updated);
                            handleSaveConfig(updated);
                          }}
                        />
                        <SwitchRow
                          label="وضع القراءة فقط"
                          description="السماح بالتصفح والقراءة مع منع إنشاء منشورات أو تعليقات أو رسائل جديدة مؤقتاً"
                          checked={config.security.readOnlyMode}
                          danger
                          onChange={(v) => {
                            const updated = {
                              ...config,
                              security: { ...config.security, readOnlyMode: v },
                            };
                            setConfig(updated);
                            handleSaveConfig(updated);
                          }}
                        />
                        <SwitchRow
                          label="فتح تسجيل الحسابات الجديدة"
                          description="السماح للزوار بإنشاء حسابات جديدة في المنصة"
                          checked={config.registrationRules.allowRegistration}
                          onChange={(v) => {
                            const updated = {
                              ...config,
                              registrationRules: {
                                ...config.registrationRules,
                                allowRegistration: v,
                              },
                            };
                            setConfig(updated);
                            handleSaveConfig(updated);
                          }}
                        />
                        <SwitchRow
                          label="عرض شريط الإعلان العام أعلى المنصة"
                          description="إظهار رسالة تنبيهية بارزة لجميع مستخدمي المنصة"
                          checked={config.branding.announcementEnabled}
                          onChange={(v) => {
                            const updated = {
                              ...config,
                              branding: { ...config.branding, announcementEnabled: v },
                            };
                            setConfig(updated);
                            handleSaveConfig(updated);
                          }}
                        />
                      </div>
                    </section>

                    {/* Recent Audit Entries */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold">آخر إجراءات الإدارة</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('security')}
                          className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E] hover:underline cursor-pointer"
                        >
                          السجل الكامل
                        </button>
                      </div>
                      {auditLog.length === 0 ? (
                        <p className="text-xs text-[#6B7280] py-4">لا توجد إجراءات مسجلة بعد.</p>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                          {auditLog.slice(0, 6).map((entry) => (
                            <div
                              key={entry.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold">{entry.action}</span>
                                <span className="mx-1.5 text-[#6B7280]">·</span>
                                <span className="text-[#15803D] dark:text-[#22C55E] font-semibold">
                                  {entry.target}
                                </span>
                                {entry.details && (
                                  <p className="text-[#6B7280] dark:text-[#9CA3AF] truncate mt-0.5">
                                    {entry.details}
                                  </p>
                                )}
                              </div>
                              <span className="text-[#6B7280] dark:text-[#9CA3AF] shrink-0 tabular-nums">
                                {formatRelativeTimeAr(entry.createdAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* 2. BRANDING & APPEARANCE TAB */}
                {activeTab === 'branding' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">الهوية البصرية والمظهر العام</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        تحكم باسم المنصة، الألوان، السمة الافتراضية، وشريط الإعلانات وتخطيط الصفحات
                      </p>
                    </div>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        بيانات العلامة التجارية
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">اسم المنصة</label>
                          <input
                            type="text"
                            value={config.branding.platformName}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                branding: { ...config.branding, platformName: e.target.value },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">السمة الافتراضية للزوار</label>
                          <select
                            value={config.branding.defaultTheme}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                branding: {
                                  ...config.branding,
                                  defaultTheme: e.target.value as 'light' | 'dark',
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          >
                            <option value="light">الوضع الأبيض (الفاتح)</option>
                            <option value="dark">الوضع الأسود (الداكن)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          الوصف التعريفي في صفحة الدخول
                        </label>
                        <textarea
                          rows={2}
                          value={config.branding.platformTagline}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              branding: { ...config.branding, platformTagline: e.target.value },
                            })
                          }
                          className="w-full p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">اللون الأساسي (Hex)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={config.branding.primaryColor}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  branding: { ...config.branding, primaryColor: e.target.value },
                                })
                              }
                              className="w-10 h-10 rounded-lg border border-[#E5E7EB] cursor-pointer"
                            />
                            <input
                              type="text"
                              value={config.branding.primaryColor}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  branding: { ...config.branding, primaryColor: e.target.value },
                                })
                              }
                              className="flex-1 h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold mb-1.5">اللون الثانوي (Hex)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={config.branding.secondaryColor}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  branding: { ...config.branding, secondaryColor: e.target.value },
                                })
                              }
                              className="w-10 h-10 rounded-lg border border-[#E5E7EB] cursor-pointer"
                            />
                            <input
                              type="text"
                              value={config.branding.secondaryColor}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  branding: { ...config.branding, secondaryColor: e.target.value },
                                })
                              }
                              className="flex-1 h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold mb-1.5">نمط زوايا البطاقات</label>
                          <select
                            value={config.branding.cornerStyle}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                branding: {
                                  ...config.branding,
                                  cornerStyle: e.target.value as 'squircle' | 'rounded' | 'sharp',
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          >
                            <option value="squircle">منحنى Dawebna المتوازن</option>
                            <option value="rounded">دائري مرن</option>
                            <option value="sharp">حواف حادة هندسية</option>
                          </select>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B] pt-2">
                        <SwitchRow
                          label="السماح للمستخدمين بتبديل الوضع الأبيض/الأسود"
                          description="إظهار أو إخفاء زر تغيير الإضاءة من الشريط العلوي"
                          checked={config.branding.allowThemeSwitch}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              branding: { ...config.branding, allowThemeSwitch: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="الوضع المضغوط للمحتوى"
                          description="تقليل المسافات بين المنشورات لعرض كثافة أعلى على الشاشة"
                          checked={config.branding.compactDensity}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              branding: { ...config.branding, compactDensity: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="إظهار صندوق المقترحين للمتابعة"
                          description="عرض بطاقة اقتراح الأعضاء في الشريط الجانبي"
                          checked={config.branding.showRightSidebarSuggestions}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              branding: { ...config.branding, showRightSidebarSuggestions: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="إظهار قائمة المتصلين الآن"
                          description="عرض جهات الاتصال السريعة للدردشة في الشريط الجانبي"
                          checked={config.branding.showLeftSidebarContacts}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              branding: { ...config.branding, showLeftSidebarContacts: v },
                            })
                          }
                        />
                      </div>
                    </section>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        شريط الإعلانات والتنبيهات العام
                      </h2>
                      <SwitchRow
                        label="تفعيل شريط الإعلان أعلى الواجهة"
                        checked={config.branding.announcementEnabled}
                        onChange={(v) =>
                          setConfig({
                            ...config,
                            branding: { ...config.branding, announcementEnabled: v },
                          })
                        }
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold mb-1.5">نص الإعلان</label>
                          <input
                            type="text"
                            value={config.branding.announcementText}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                branding: { ...config.branding, announcementText: e.target.value },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">لون الشريط</label>
                          <select
                            value={config.branding.announcementTone}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                branding: {
                                  ...config.branding,
                                  announcementTone: e.target.value as 'green' | 'red' | 'neutral',
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          >
                            <option value="green">أخضر Dawebna</option>
                            <option value="red">أحمر تنبيهي</option>
                            <option value="neutral">داكن محايد</option>
                          </select>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* 3. FEATURE GATES & EXTENSIBLE MODULES TAB */}
                {activeTab === 'modules' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">بوابات الميزات والوحدات القابلة للتوسع</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        تشغيل وإيقاف أي ميزة حالية أو جديدة فوراً دون تعديل الكود
                      </p>
                    </div>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        وحدات المنصة الأساسية (15 وحدة تحكم مباشر)
                      </h2>
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        {CORE_MODULE_LABELS.map((item) => (
                          <SwitchRow
                            key={item.key}
                            label={item.label}
                            description={item.desc}
                            checked={config.modules[item.key]}
                            onChange={(v) =>
                              setConfig({
                                ...config,
                                modules: { ...config.modules, [item.key]: v },
                              })
                            }
                          />
                        ))}
                      </div>
                    </section>

                    {/* Extensible Custom Modules Registry */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <div>
                        <h2 className="text-base font-bold">سجل الميزات الجديدة والإضافية</h2>
                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                          أضف أي مفتاح ميزة جديد هنا للتحكم بتفعيله وفئة الجمهور المستهدفة مباشرة
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-2 border-t border-[#E5E7EB] dark:border-[#26292B]">
                        <input
                          type="text"
                          value={newModKey}
                          onChange={(e) => setNewModKey(e.target.value)}
                          placeholder="المعرف (مثال: live_polls)"
                          className="h-9 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={newModLabel}
                          onChange={(e) => setNewModLabel(e.target.value)}
                          placeholder="اسم الميزة بالعربية"
                          className="h-9 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs"
                        />
                        <input
                          type="text"
                          value={newModDesc}
                          onChange={(e) => setNewModDesc(e.target.value)}
                          placeholder="وصف مختصر"
                          className="h-9 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs"
                        />
                        <select
                          value={newModRollout}
                          onChange={(e) =>
                            setNewModRollout(e.target.value as CustomModuleControl['rollout'])
                          }
                          className="h-9 px-2.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs"
                        >
                          <option value="all">متاح للجميع</option>
                          <option value="verified">الموثقون فقط</option>
                          <option value="admins_only">الإدارة فقط</option>
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await adminApi.addCustomModule({
                                key: newModKey,
                                label: newModLabel,
                                description: newModDesc,
                                category: newModCategory,
                                rollout: newModRollout,
                                enabled: true,
                              });
                              setConfig(res.config);
                              setNewModKey('');
                              setNewModLabel('');
                              setNewModDesc('');
                              onConfigUpdated();
                              showToast('ok', 'تم تسجيل وحدة التحكم الجديدة بنجاح');
                            } catch (err) {
                              showToast('err', err instanceof Error ? err.message : 'تعذر الإضافة');
                            }
                          }}
                          className="h-9 px-3 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة ميزة</span>
                        </button>
                      </div>

                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        {config.customModules.map((cm) => (
                          <div
                            key={cm.key}
                            className="py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold">
                                {cm.label}{' '}
                                <span className="text-xs font-mono text-[#6B7280] mr-1">
                                  ({cm.key})
                                </span>
                              </p>
                              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                                {cm.description || 'وحدة تحكم مخصصة'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={cm.rollout}
                                onChange={(e) =>
                                  setConfig({
                                    ...config,
                                    customModules: config.customModules.map((x) =>
                                      x.key === cm.key
                                        ? {
                                            ...x,
                                            rollout: e.target.value as CustomModuleControl['rollout'],
                                          }
                                        : x,
                                    ),
                                  })
                                }
                                className="h-8 px-2 rounded-lg bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs"
                              >
                                <option value="all">للجميع</option>
                                <option value="verified">الموثقون فقط</option>
                                <option value="admins_only">الإدارة فقط</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfig({
                                    ...config,
                                    customModules: config.customModules.map((x) =>
                                      x.key === cm.key ? { ...x, enabled: !x.enabled } : x,
                                    ),
                                  })
                                }
                                className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                                  cm.enabled
                                    ? 'bg-[#15803D] text-white'
                                    : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#6B7280]'
                                }`}
                              >
                                {cm.enabled ? 'مفعّلة' : 'معطّلة'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await adminApi.deleteCustomModule(cm.key);
                                  setConfig(res.config);
                                  onConfigUpdated();
                                  showToast('ok', 'تم حذف الوحدة');
                                }}
                                aria-label="حذف"
                                className="w-8 h-8 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                )}

                {/* 4. CONTENT RULES TAB */}
                {activeTab === 'content_rules' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">قواعد المحتوى والحدود والفلترة</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        ضبط أطوال النصوص، صلاحيات الوسائط، التفاعلات المتاحة، وقائمة الكلمات المحظورة
                      </p>
                    </div>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        الحدود الرقمية للمنشورات والقصص والدردشة
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[
                          { label: 'أقصى طول للمنشور (حرف)', key: 'maxPostLength' as const, min: 100, max: 5000 },
                          { label: 'أقصى طول للتعليق (حرف)', key: 'maxCommentLength' as const, min: 50, max: 1500 },
                          { label: 'أقصى طول للرسالة (حرف)', key: 'maxMessageLength' as const, min: 100, max: 2000 },
                          { label: 'أقصى طول لنص القصة', key: 'maxStoryTextLength' as const, min: 40, max: 400 },
                          { label: 'مدة بقاء القصة (ساعة)', key: 'storyDurationHours' as const, min: 1, max: 168 },
                        ].map((field) => (
                          <div key={field.key}>
                            <label className="block text-xs font-semibold mb-1.5">{field.label}</label>
                            <input
                              type="number"
                              min={field.min}
                              max={field.max}
                              value={config.contentRules[field.key]}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  contentRules: {
                                    ...config.contentRules,
                                    [field.key]: Number(e.target.value) || field.min,
                                  },
                                })
                              }
                              className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                            />
                          </div>
                        ))}
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">الخصوصية الافتراضية للنشر</label>
                          <select
                            value={config.contentRules.defaultPrivacy}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                contentRules: {
                                  ...config.contentRules,
                                  defaultPrivacy: e.target.value as 'public' | 'friends',
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          >
                            <option value="public">للجميع (عام)</option>
                            <option value="friends">الشبكة فقط</option>
                          </select>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B] pt-2">
                        <SwitchRow
                          label="السماح برفع الصور في المنشورات والقصص"
                          checked={config.contentRules.allowImageUploads}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              contentRules: { ...config.contentRules, allowImageUploads: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="السماح ببطاقات المنشورات ذات الخلفية الملونة"
                          checked={config.contentRules.allowGradientPosts}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              contentRules: { ...config.contentRules, allowGradientPosts: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="السماح بإرفاق وسم الحالة والمزاج"
                          checked={config.contentRules.allowFeelingsTag}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              contentRules: { ...config.contentRules, allowFeelingsTag: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="السماح بنشر منشورات مقيدة بـ (الشبكة فقط)"
                          checked={config.contentRules.allowFriendsOnlyPrivacy}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              contentRules: { ...config.contentRules, allowFriendsOnlyPrivacy: v },
                            })
                          }
                        />
                      </div>
                    </section>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        التفاعلات المتاحة وفلتر الكلمات المحظورة
                      </h2>
                      <div>
                        <p className="text-xs font-semibold mb-2">اختر التفاعلات النشطة للأعضاء:</p>
                        <div className="flex flex-wrap gap-2">
                          {(Object.keys(REACTION_META) as ReactionType[]).map((rk) => {
                            const active = config.contentRules.allowedReactions.includes(rk);
                            return (
                              <button
                                key={rk}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? config.contentRules.allowedReactions.filter((x) => x !== rk)
                                    : [...config.contentRules.allowedReactions, rk];
                                  if (next.length === 0) return;
                                  setConfig({
                                    ...config,
                                    contentRules: { ...config.contentRules, allowedReactions: next },
                                  });
                                }}
                                className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                  active
                                    ? 'bg-[#15803D]/10 border-[#15803D] text-[#15803D] dark:text-[#22C55E]'
                                    : 'bg-[#F3F4F6] dark:bg-[#1F2225] border-[#E5E7EB] dark:border-[#26292B] text-[#6B7280]'
                                }`}
                              >
                                <span>{REACTION_META[rk].emoji}</span>
                                <span>{REACTION_META[rk].label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold mb-1.5">
                            الكلمات المحظورة (كلمة في كل سطر أو مفصولة بفاصلة)
                          </label>
                          <textarea
                            rows={4}
                            value={blockedWordsDraft}
                            onChange={(e) => setBlockedWordsDraft(e.target.value)}
                            placeholder="أدخل الكلمات الممنوعة..."
                            className="w-full p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">إجراء الفلترة التلقائية</label>
                          <select
                            value={config.contentRules.profanityAction}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                contentRules: {
                                  ...config.contentRules,
                                  profanityAction: e.target.value as 'block' | 'mask',
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          >
                            <option value="block">منع النشر وإظهار تنبيه</option>
                            <option value="mask">استبدال الكلمة بـ *** تلقائياً</option>
                          </select>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* 5. USERS & REGISTRATION TAB */}
                {activeTab === 'users' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">إدارة الأعضاء وسياسات التسجيل</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        توثيق الحسابات، إيقاف المخالفين، تقييد النشر/الدردشة، وضبط شروط التسجيل الجديد
                      </p>
                    </div>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        سياسات التسجيل والانضمام
                      </h2>
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        <SwitchRow
                          label="السماح بتسجيل حسابات جديدة"
                          checked={config.registrationRules.allowRegistration}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              registrationRules: { ...config.registrationRules, allowRegistration: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="إظهار أزرار الدخول التجريبي السريع"
                          description="تمكين أو إخفاء الحسابات التجريبية من صفحة الدخول وقائمة التبديل"
                          checked={config.registrationRules.allowDemoLogin}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              registrationRules: { ...config.registrationRules, allowDemoLogin: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="إلزامية إدخال المدينة عند التسجيل"
                          checked={config.registrationRules.requireCityOnRegister}
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              registrationRules: {
                                ...config.registrationRules,
                                requireCityOnRegister: v,
                              },
                            })
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">الحد الأدنى لكلمة المرور</label>
                          <input
                            type="number"
                            min={6}
                            max={16}
                            value={config.registrationRules.minPasswordLength}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                registrationRules: {
                                  ...config.registrationRules,
                                  minPasswordLength: Number(e.target.value) || 6,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">أقصى عدد أصدقاء للحساب</label>
                          <input
                            type="number"
                            min={10}
                            max={5000}
                            value={config.registrationRules.maxFriendsLimit}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                registrationRules: {
                                  ...config.registrationRules,
                                  maxFriendsLimit: Number(e.target.value) || 500,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">النبذة الافتراضية للأعضاء الجدد</label>
                          <input
                            type="text"
                            value={config.registrationRules.defaultUserBio}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                registrationRules: {
                                  ...config.registrationRules,
                                  defaultUserBio: e.target.value,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Users Table */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative w-full sm:w-64">
                          <Search className="w-4 h-4 text-[#6B7280] absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                            placeholder="بحث بالاسم أو البريد أو المدينة..."
                            className="w-full h-9 pr-9 pl-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#1F2225] rounded-xl">
                          {(
                            [
                              { id: 'all', label: 'الكل' },
                              { id: 'verified', label: 'الموثقون' },
                              { id: 'suspended', label: 'الموقوفون' },
                              { id: 'demo', label: 'تجريبي' },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setUserFilter(tab.id)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                userFilter === tab.id
                                  ? 'bg-white dark:bg-[#141618] text-[#111315] dark:text-white shadow-sm'
                                  : 'text-[#6B7280]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-right border-collapse">
                          <thead>
                            <tr className="border-b border-[#E5E7EB] dark:border-[#26292B] text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                              <th className="py-2.5 px-2 font-semibold">العضو</th>
                              <th className="py-2.5 px-2 font-semibold">البريد والمدينة</th>
                              <th className="py-2.5 px-2 font-semibold">المنشورات</th>
                              <th className="py-2.5 px-2 font-semibold">الحالة</th>
                              <th className="py-2.5 px-2 font-semibold">صلاحيات التحكم</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#26292B] text-xs">
                            {filteredUsers.map((u) => (
                              <tr key={u.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#1A1D20]">
                                <td className="py-2.5 px-2">
                                  <div className="flex items-center gap-2.5">
                                    <Avatar user={u} size="sm" />
                                    <div>
                                      <p className="font-bold flex items-center gap-1">
                                        <span>{u.name}</span>
                                        {u.verified && (
                                          <BadgeCheck className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                                        )}
                                      </p>
                                      <p className="text-[11px] text-[#6B7280] font-mono">{u.id}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2.5 px-2">
                                  <p className="font-mono text-[11px]">{u.email}</p>
                                  <p className="text-[#6B7280]">{u.city}</p>
                                </td>
                                <td className="py-2.5 px-2 tabular-nums font-semibold">
                                  {u.postsCount}
                                </td>
                                <td className="py-2.5 px-2">
                                  <span
                                    className={`font-semibold ${
                                      u.suspended
                                        ? 'text-[#DC2626] dark:text-[#EF4444]'
                                        : 'text-[#15803D] dark:text-[#22C55E]'
                                    }`}
                                  >
                                    {u.suspended ? 'موقوف' : 'نشط'}
                                  </span>
                                  {u.isDemo && (
                                    <span className="text-[#6B7280] mr-1">· تجريبي</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      title={u.verified ? 'إلغاء التوثيق' : 'توثيق الحساب'}
                                      onClick={async () => {
                                        const res = await adminApi.updateUser(u.id, {
                                          verified: !u.verified,
                                        });
                                        setUsers((prev) =>
                                          prev.map((x) => (x.id === u.id ? res.user : x)),
                                        );
                                        showToast('ok', `تم تحديث حالة توثيق ${u.name}`);
                                      }}
                                      className={`h-7 px-2 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                        u.verified
                                          ? 'bg-[#15803D] text-white'
                                          : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                      }`}
                                    >
                                      <BadgeCheck className="w-3.5 h-3.5" />
                                      <span>توثيق</span>
                                    </button>

                                    <button
                                      type="button"
                                      title={u.canPost ? 'تقييد النشر' : 'السماح بالنشر'}
                                      onClick={async () => {
                                        const res = await adminApi.updateUser(u.id, {
                                          canPost: !u.canPost,
                                        });
                                        setUsers((prev) =>
                                          prev.map((x) => (x.id === u.id ? res.user : x)),
                                        );
                                        showToast('ok', `تم تحديث صلاحية النشر لـ ${u.name}`);
                                      }}
                                      className={`h-7 px-2 rounded-lg font-semibold cursor-pointer ${
                                        !u.canPost
                                          ? 'bg-[#DC2626]/15 text-[#DC2626]'
                                          : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                      }`}
                                    >
                                      {u.canPost ? 'نشر مفعل' : 'منع النشر'}
                                    </button>

                                    <button
                                      type="button"
                                      title={u.canMessage ? 'تقييد الدردشة' : 'السماح بالدردشة'}
                                      onClick={async () => {
                                        const res = await adminApi.updateUser(u.id, {
                                          canMessage: !u.canMessage,
                                        });
                                        setUsers((prev) =>
                                          prev.map((x) => (x.id === u.id ? res.user : x)),
                                        );
                                        showToast('ok', `تم تحديث صلاحية الدردشة لـ ${u.name}`);
                                      }}
                                      className={`h-7 px-2 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                        !u.canMessage
                                          ? 'bg-[#DC2626]/15 text-[#DC2626]'
                                          : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                      }`}
                                    >
                                      <MessageSquareOff className="w-3 h-3" />
                                      <span>{u.canMessage ? 'دردشة' : 'مقيد'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const res = await adminApi.updateUser(u.id, {
                                          suspended: !u.suspended,
                                        });
                                        setUsers((prev) =>
                                          prev.map((x) => (x.id === u.id ? res.user : x)),
                                        );
                                        showToast(
                                          'ok',
                                          res.user.suspended
                                            ? `تم إيقاف حساب ${u.name}`
                                            : `تم فك إيقاف ${u.name}`,
                                        );
                                      }}
                                      className={`h-7 px-2 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                        u.suspended
                                          ? 'bg-[#15803D] text-white'
                                          : 'bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626]'
                                      }`}
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span>{u.suspended ? 'فك الإيقاف' : 'إيقاف'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await adminApi.deleteUser(u.id);
                                        setUsers((prev) => prev.filter((x) => x.id !== u.id));
                                        showToast('ok', `تم حذف حساب ${u.name}`);
                                      }}
                                      title="حذف الحساب نهائياً"
                                      className="w-7 h-7 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </div>
                )}

                {/* 6. MODERATION & REPORTS TAB */}
                {activeTab === 'moderation' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">إدارة المنشورات والقصص والبلاغات</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        تثبيت المنشورات الهامة، مراجعة بلاغات الأعضاء، وحذف أي محتوى مخالف فوراً
                      </p>
                    </div>

                    {/* Reports Queue */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        طابور البلاغات ({reports.filter((r) => r.status === 'open').length} مفتوح)
                      </h2>
                      {reports.length === 0 ? (
                        <p className="text-xs text-[#6B7280] py-4">لا توجد بلاغات مسجلة حالياً.</p>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                          {reports.map((rep) => (
                            <div
                              key={rep.id}
                              className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="font-bold">
                                  بلاغ من {rep.reporterName} ضد منشور ({rep.postAuthorName})
                                  <span className="mx-1.5 text-[#6B7280]">·</span>
                                  <span className="text-[#DC2626] dark:text-[#EF4444]">
                                    {rep.reason}
                                  </span>
                                </p>
                                <p className="text-[#6B7280] dark:text-[#9CA3AF] truncate">
                                  "{rep.postContentSnapshot}"
                                </p>
                                <p className="text-[11px] text-[#6B7280]">
                                  الحالة:{' '}
                                  {rep.status === 'open'
                                    ? 'بانتظار المراجعة'
                                    : rep.status === 'resolved'
                                      ? 'تمت المعالجة'
                                      : 'تم التجاهل'}{' '}
                                  · {formatRelativeTimeAr(rep.createdAt)}
                                </p>
                              </div>

                              {rep.status === 'open' && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await adminApi.resolveReport(rep.id, 'delete_post');
                                      setReports((prev) =>
                                        prev.map((r) =>
                                          r.postId === rep.postId ? { ...r, status: 'resolved' } : r,
                                        ),
                                      );
                                      setPosts((prev) => prev.filter((p) => p.id !== rep.postId));
                                      showToast('ok', 'تم حذف المنشور وإغلاق البلاغ');
                                    }}
                                    className="h-8 px-3 rounded-lg bg-[#DC2626] text-white font-bold cursor-pointer"
                                  >
                                    حذف المنشور
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await adminApi.resolveReport(rep.id, 'dismiss');
                                      setReports((prev) =>
                                        prev.map((r) => (r.id === rep.id ? res.report : r)),
                                      );
                                      showToast('ok', 'تم تجاهل البلاغ');
                                    }}
                                    className="h-8 px-3 rounded-lg bg-[#F3F4F6] dark:bg-[#1F2225] font-semibold cursor-pointer"
                                  >
                                    تجاهل
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* All Posts Management */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-base font-bold">جميع المنشورات ({filteredPosts.length})</h2>
                        <div className="relative w-full sm:w-64">
                          <Search className="w-4 h-4 text-[#6B7280] absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={postSearch}
                            onChange={(e) => setPostSearch(e.target.value)}
                            placeholder="بحث في المنشورات..."
                            className="w-full h-9 pr-9 pl-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        {filteredPosts.map((p) => (
                          <div
                            key={p.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="font-bold">
                                {p.author?.name || 'مستخدم'}
                                {p.groupName && (
                                  <span className="text-[#15803D] dark:text-[#22C55E] mr-1.5">
                                    · {p.groupName}
                                  </span>
                                )}
                                {p.isPinned && (
                                  <span className="text-[#DC2626] dark:text-[#EF4444] mr-1.5">
                                    · مثبّت أعلى الموجز
                                  </span>
                                )}
                              </p>
                              <p className="text-[#52525B] dark:text-[#A1A1AA] line-clamp-2">
                                {p.content || '[منشور بصورة]'}
                              </p>
                              <p className="text-[11px] text-[#6B7280] tabular-nums">
                                {formatRelativeTimeAr(p.createdAt)} · {p.totalReactions || 0} تفاعل ·{' '}
                                {p.comments.length} تعليق · {p.privacy === 'public' ? 'عام' : 'الشبكة فقط'}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await adminApi.updatePost(p.id, {
                                    isPinned: !p.isPinned,
                                  });
                                  setPosts((prev) =>
                                    prev.map((x) => (x.id === p.id ? res.post : x)),
                                  );
                                  showToast(
                                    'ok',
                                    res.post.isPinned ? 'تم تثبيت المنشور' : 'تم إلغاء التثبيت',
                                  );
                                }}
                                className={`h-8 px-2.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  p.isPinned
                                    ? 'bg-[#15803D] text-white'
                                    : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                                <span>{p.isPinned ? 'مثبّت' : 'تثبيت'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  await adminApi.deletePost(p.id);
                                  setPosts((prev) => prev.filter((x) => x.id !== p.id));
                                  showToast('ok', 'تم حذف المنشور نهائياً');
                                }}
                                className="h-8 px-2.5 rounded-lg bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Active Stories */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        القصص النشطة ({stories.length})
                      </h2>
                      {stories.length === 0 ? (
                        <p className="text-xs text-[#6B7280]">لا توجد قصص نشطة الآن.</p>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                          {stories.map((st) => (
                            <div
                              key={st.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold">{st.author?.name || 'مستخدم'}</p>
                                <p className="text-[#6B7280] truncate">{st.text || 'قصة مصورة'}</p>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminApi.deleteStory(st.id);
                                  setStories((prev) => prev.filter((x) => x.id !== st.id));
                                  showToast('ok', 'تم حذف القصة');
                                }}
                                className="h-7 px-2.5 rounded-lg bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] font-semibold cursor-pointer"
                              >
                                حذف القصة
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* 7. CIRCLES / GROUPS MANAGEMENT TAB */}
                {activeTab === 'circles' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">إدارة الدوائر والمجتمعات</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        إنشاء دوائر رسمية جديدة، قفل أو فتح النشر داخلها، وتمييز الدوائر النشطة
                      </p>
                    </div>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        إنشاء دائرة جديدة
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <input
                          type="text"
                          value={newGrpName}
                          onChange={(e) => setNewGrpName(e.target.value)}
                          placeholder="اسم الدائرة"
                          className="h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        />
                        <input
                          type="text"
                          value={newGrpCat}
                          onChange={(e) => setNewGrpCat(e.target.value)}
                          placeholder="التصنيف (التقنية، الأدب، الأعمال...)"
                          className="h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        />
                        <select
                          value={newGrpGrad}
                          onChange={(e) => setNewGrpGrad(e.target.value)}
                          className="h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        >
                          {CIRCLE_GRADIENTS.map((g) => (
                            <option key={g.id} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          value={newGrpDesc}
                          onChange={(e) => setNewGrpDesc(e.target.value)}
                          placeholder="وصف أهداف الدائرة..."
                          className="flex-1 h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await adminApi.createGroup({
                                name: newGrpName,
                                category: newGrpCat,
                                description: newGrpDesc,
                                coverGradient: newGrpGrad,
                              });
                              setGroups((prev) => [res.group, ...prev]);
                              setNewGrpName('');
                              setNewGrpCat('');
                              setNewGrpDesc('');
                              showToast('ok', `تم إنشاء دائرة "${res.group.name}"`);
                            } catch (err) {
                              showToast('err', err instanceof Error ? err.message : 'تعذر الإنشاء');
                            }
                          }}
                          className="h-10 px-5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة الدائرة</span>
                        </button>
                      </div>
                    </section>

                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        الدوائر الحالية ({groups.length})
                      </h2>
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        {groups.map((grp) => (
                          <div
                            key={grp.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-sm">
                                {grp.name}
                                {grp.featured && (
                                  <span className="text-xs text-[#15803D] dark:text-[#22C55E] mr-2">
                                    · مميّزة
                                  </span>
                                )}
                                {grp.locked && (
                                  <span className="text-xs text-[#DC2626] dark:text-[#EF4444] mr-2">
                                    · مقفلة
                                  </span>
                                )}
                              </p>
                              <p className="text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                                {grp.category} · {grp.membersCount} عضو · {grp.postsCount} منشور
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await adminApi.updateGroup(grp.id, {
                                    featured: !grp.featured,
                                  });
                                  setGroups((prev) =>
                                    prev.map((x) => (x.id === grp.id ? res.group : x)),
                                  );
                                  showToast('ok', 'تم تحديث تمييز الدائرة');
                                }}
                                className={`h-8 px-3 rounded-lg font-semibold cursor-pointer ${
                                  grp.featured
                                    ? 'bg-[#15803D] text-white'
                                    : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                }`}
                              >
                                {grp.featured ? 'مميّزة' : 'تمييز'}
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await adminApi.updateGroup(grp.id, {
                                    locked: !grp.locked,
                                  });
                                  setGroups((prev) =>
                                    prev.map((x) => (x.id === grp.id ? res.group : x)),
                                  );
                                  showToast(
                                    'ok',
                                    res.group.locked ? 'تم قفل النشر في الدائرة' : 'تم فتح النشر في الدائرة',
                                  );
                                }}
                                className={`h-8 px-3 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  grp.locked
                                    ? 'bg-[#DC2626] text-white'
                                    : 'bg-[#F3F4F6] dark:bg-[#1F2225]'
                                }`}
                              >
                                {grp.locked ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : (
                                  <Unlock className="w-3.5 h-3.5" />
                                )}
                                <span>{grp.locked ? 'مقفلة' : 'قفل النشر'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  await adminApi.deleteGroup(grp.id);
                                  setGroups((prev) => prev.filter((x) => x.id !== grp.id));
                                  showToast('ok', 'تم حذف الدائرة');
                                }}
                                className="w-8 h-8 rounded-lg bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                )}

                {/* 8. SECURITY, RATE LIMITS & AUDIT TAB */}
                {activeTab === 'security' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="text-xl font-bold">الأمان والصيانة وسجل التدقيق</h1>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                        حماية المنصة ضد الإغراق، إدارة رابط البوابة الخاصة، كلمة مرور المالك، والنسخ الاحتياطي
                      </p>
                    </div>

                    {/* Private Link Info */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <h2 className="text-base font-bold">الرابط الخاص للوحة التحكم</h2>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        هذا الرابط غير ظاهر في واجهة الأعضاء العامة ولا يمكن دخوله إلا برمز المالك:
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code
                          dir="ltr"
                          className="flex-1 px-3 py-2 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-xs font-mono truncate"
                        >
                          {privateAdminUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(privateAdminUrl);
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 2000);
                          }}
                          className="h-9 px-3.5 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
                        </button>
                      </div>
                    </section>

                    {/* Rate Limits & Maintenance */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        حدود الحماية والصيانة
                      </h2>

                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B]">
                        <SwitchRow
                          label="تفعيل وضع الصيانة الشامل"
                          description="تعطيل واجهة المنصة مؤقتاً مع إظهار رسالة الصيانة"
                          checked={config.security.maintenanceMode}
                          danger
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              security: { ...config.security, maintenanceMode: v },
                            })
                          }
                        />
                        <SwitchRow
                          label="تفعيل وضع القراءة فقط"
                          description="منع جميع عمليات النشر والتعليق والمراسلة مع استمرار التصفح"
                          checked={config.security.readOnlyMode}
                          danger
                          onChange={(v) =>
                            setConfig({
                              ...config,
                              security: { ...config.security, readOnlyMode: v },
                            })
                          }
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">رسالة وضع الصيانة</label>
                        <input
                          type="text"
                          value={config.security.maintenanceMessage}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              security: { ...config.security, maintenanceMessage: e.target.value },
                            })
                          }
                          className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            مدة صلاحية الجلسات (ساعة)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={720}
                            value={config.security.sessionTtlHours}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                security: {
                                  ...config.security,
                                  sessionTtlHours: Number(e.target.value) || 24,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            حد المنشورات لكل عضو / ساعة
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={config.security.rateLimitPostsPerHour}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                security: {
                                  ...config.security,
                                  rateLimitPostsPerHour: Number(e.target.value) || 30,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            حد الرسائل لكل عضو / دقيقة
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={300}
                            value={config.security.rateLimitMessagesPerMin}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                security: {
                                  ...config.security,
                                  rateLimitMessagesPerMin: Number(e.target.value) || 25,
                                },
                              })
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm font-mono tabular-nums"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Change Owner Password & Backup */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-4">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        كلمة مرور المالك والنسخ الاحتياطي
                      </h2>

                      {!authStatus.envConfigured ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              كلمة المرور الحالية
                            </label>
                            <input
                              type="password"
                              value={curAdminPass}
                              onChange={(e) => setCurAdminPass(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">
                              كلمة المرور الجديدة (8+ أحرف)
                            </label>
                            <input
                              type="password"
                              value={nextAdminPass}
                              onChange={(e) => setNextAdminPass(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminApi.updatePassword(curAdminPass, nextAdminPass);
                                setCurAdminPass('');
                                setNextAdminPass('');
                                showToast('ok', 'تم تحديث كلمة مرور المالك بنجاح');
                              } catch (err) {
                                showToast('err', err instanceof Error ? err.message : 'تعذر التحديث');
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-[#111315] dark:bg-white text-white dark:text-[#111315] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                            <span>تغيير كلمة المرور</span>
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#6B7280] flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-[#15803D]" />
                          <span>
                            رمز الوصول مضبوط حالياً عبر متغير البيئة الآمن ADMIN_ACCESS_PASSCODE.
                          </span>
                        </p>
                      )}

                      <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#26292B] flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([JSON.stringify(config, null, 2)], {
                              type: 'application/json',
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `dawebna-config-${new Date().toISOString().slice(0, 10)}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="h-9 px-4 rounded-xl border border-[#E5E7EB] dark:border-[#26292B] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>تصدير ملف الإعدادات (JSON)</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleResetConfig}
                          className="h-9 px-4 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#EF4444] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>استعادة الإعدادات الافتراضية</span>
                        </button>
                      </div>
                    </section>

                    {/* Full Audit Log */}
                    <section className="bg-white dark:bg-[#141618] rounded-xl border border-[#E5E7EB] dark:border-[#26292B] p-5 space-y-3">
                      <h2 className="text-base font-bold pb-2 border-b border-[#E5E7EB] dark:border-[#26292B]">
                        سجل التدقيق الإداري الكامل ({auditLog.length})
                      </h2>
                      {auditLog.length === 0 ? (
                        <p className="text-xs text-[#6B7280] py-4">لا توجد سجلات بعد.</p>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB] dark:divide-[#26292B] max-h-96 overflow-y-auto">
                          {auditLog.map((entry) => (
                            <div
                              key={entry.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold">{entry.action}</span>
                                <span className="mx-1.5 text-[#6B7280]">·</span>
                                <span className="text-[#15803D] dark:text-[#22C55E] font-semibold">
                                  {entry.target}
                                </span>
                                {entry.details && (
                                  <p className="text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                                    {entry.details}
                                  </p>
                                )}
                              </div>
                              <span className="text-[#6B7280] tabular-nums shrink-0">
                                {formatRelativeTimeAr(entry.createdAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </>
            )
          )}
        </main>
      </div>
    </div>
  );
}
