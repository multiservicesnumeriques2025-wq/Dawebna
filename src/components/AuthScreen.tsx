import { useState } from 'react';
import type { PublicPlatformConfig, PublicUser } from '../types';
import { Avatar } from './Avatar';
import { DawebnaLogo } from './DawebnaLogo';

interface AuthScreenProps {
  demoAccounts: PublicUser[];
  platformConfig?: PublicPlatformConfig | null;
  onDemoLogin: (userId: string) => Promise<void>;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
  }) => Promise<void>;
}

export function AuthScreen({
  demoAccounts,
  platformConfig,
  onDemoLogin,
  onLogin,
  onRegister,
}: AuthScreenProps) {
  const allowRegistration = platformConfig?.registrationRules.allowRegistration ?? true;
  const allowDemoLogin = platformConfig?.registrationRules.allowDemoLogin ?? true;
  const requireCity = platformConfig?.registrationRules.requireCityOnRegister ?? false;
  const minPassword = platformConfig?.registrationRules.minPasswordLength ?? 6;
  const brandName = platformConfig?.branding.platformName || 'Dawebna';
  const tagline =
    platformConfig?.branding.platformTagline ||
    'منصتك المستقلة للتواصل، مشاركة اللحظات اليومية، وبناء الدوائر التفاعلية مع من يشاركونك الاهتمامات.';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const effectiveMode = allowRegistration ? mode : 'login';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (effectiveMode === 'login') {
        await onLogin(email, password);
      } else {
        await onRegister({ name, email, password, city });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام العملية');
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo(userId: string) {
    setError('');
    setBusy(true);
    try {
      await onDemoLogin(userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] dark:bg-[#0B0C0D] flex items-center justify-center px-4 py-12">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Right Column (Brand & Demo Entry) */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <DawebnaLogo size="lg" brandName={brandName} />
            <p className="mt-4 text-xl sm:text-2xl text-[#111315] dark:text-[#F3F4F6] leading-relaxed max-w-xl">
              {tagline}
            </p>
          </div>

          {allowDemoLogin && demoAccounts.length > 0 && (
            <div className="pt-2">
              <p className="text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-3">
                دخول سريع بحساب تجريبي
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemo(acc.id)}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-[#141618] border border-[#E5E7EB] dark:border-[#26292B] hover:border-[#15803D] dark:hover:border-[#22C55E] text-right transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Avatar user={acc} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-[#111315] dark:text-[#F3F4F6] truncate">
                        {acc.name}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                        {acc.city}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Left Column (Login / Register Card) */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] shadow-sm p-6">
            <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#1F2225] rounded-xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  effectiveMode === 'login'
                    ? 'bg-white dark:bg-[#141618] text-[#111315] dark:text-white shadow-sm'
                    : 'text-[#6B7280] dark:text-[#9CA3AF]'
                }`}
              >
                تسجيل الدخول
              </button>
              {allowRegistration && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    effectiveMode === 'register'
                      ? 'bg-white dark:bg-[#141618] text-[#111315] dark:text-white shadow-sm'
                      : 'text-[#6B7280] dark:text-[#9CA3AF]'
                  }`}
                >
                  حساب جديد
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {effectiveMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أحمد السالم"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                  كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  minLength={minPassword}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`${minPassword} أحرف على الأقل`}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
                />
              </div>

              {effectiveMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA] mb-1">
                    المدينة {requireCity ? '(إلزامي)' : '(اختياري)'}
                  </label>
                  <input
                    type="text"
                    required={requireCity}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="الرياض، القاهرة، الدار البيضاء..."
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] text-sm focus:outline-none focus:border-[#16A34A]"
                  />
                </div>
              )}

              {error && (
                <p className="text-sm text-[#DC2626] dark:text-[#EF4444] bg-[#DC2626]/10 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy
                  ? 'جاري المتابعة...'
                  : effectiveMode === 'login'
                    ? `دخول إلى ${brandName}`
                    : `إنشاء حساب في ${brandName}`}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
