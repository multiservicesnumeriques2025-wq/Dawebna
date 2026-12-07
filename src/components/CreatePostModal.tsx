import { Globe, ImagePlus, SmilePlus, UsersRound, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AuthUser, PostItem, PrivacyLevel, PublicPlatformConfig } from '../types';
import { POST_GRADIENTS, api, compressImageFile } from '../lib/api';
import { Avatar } from './Avatar';

interface PostComposerProps {
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  groupId?: string;
  groupName?: string;
  onPostCreated: (post: PostItem) => void;
}

const FEELINGS = ['متفائل', 'متحمس', 'ممتن', 'مستمتع بالقهوة', 'مرتاح', 'مُلهم', 'مسافر'];

export function PostComposer({
  currentUser,
  platformConfig,
  groupId,
  groupName,
  onPostCreated,
}: PostComposerProps) {
  const maxPostLength = platformConfig?.contentRules.maxPostLength ?? 2000;
  const allowImages = platformConfig?.contentRules.allowImageUploads ?? true;
  const allowGradients = platformConfig?.contentRules.allowGradientPosts ?? true;
  const allowFeelings = platformConfig?.contentRules.allowFeelingsTag ?? true;
  const defaultPrivacy = platformConfig?.contentRules.defaultPrivacy ?? 'public';
  const allowFriendsPrivacy = platformConfig?.contentRules.allowFriendsOnlyPrivacy ?? true;
  const readOnly = platformConfig?.security.readOnlyMode ?? false;
  const brandName = platformConfig?.branding.platformName || 'Dawebna';

  const [modalOpen, setModalOpen] = useState(false);
  const [content, setContent] = useState('');
  const [privacy, setPrivacy] = useState<PrivacyLevel>(defaultPrivacy);
  const [feeling, setFeeling] = useState('');
  const [bgGradient, setBgGradient] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showFeelings, setShowFeelings] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (readOnly || currentUser.canPost === false) {
    return null;
  }

  function openWithAction(action: 'text' | 'photo' | 'feeling') {
    setPrivacy(defaultPrivacy);
    setModalOpen(true);
    setError('');
    if (action === 'feeling' && allowFeelings) setShowFeelings(true);
    if (action === 'photo' && allowImages) {
      setTimeout(() => fileRef.current?.click(), 60);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
      setBgGradient('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الصورة');
    }
    e.target.value = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && !imageUrl) {
      setError('اكتب فكرة أو أضف صورة قبل النشر');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { post } = await api.createPost({
        content: content.trim(),
        imageUrl: imageUrl || undefined,
        bgGradient: !imageUrl ? bgGradient || undefined : undefined,
        feeling: feeling || undefined,
        privacy: allowFriendsPrivacy ? privacy : 'public',
        groupId,
      });
      onPostCreated(post);
      setContent('');
      setFeeling('');
      setBgGradient('');
      setImageUrl('');
      setShowFeelings(false);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر نشر المشاركة');
    } finally {
      setBusy(false);
    }
  }

  const firstName = currentUser.name.split(' ')[0] || currentUser.name;

  return (
    <>
      {/* Inline Trigger Card */}
      <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4">
        <div className="flex items-center gap-3">
          <Avatar user={currentUser} size="md" />
          <button
            type="button"
            onClick={() => openWithAction('text')}
            className="flex-1 h-10 px-4 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32] text-right text-sm text-[#6B7280] dark:text-[#9CA3AF] transition-colors cursor-pointer truncate"
          >
            {groupName ? `شارك فكرة في ${groupName}...` : `ما الجديد لديك اليوم يا ${firstName}؟`}
          </button>
        </div>

        {(allowImages || allowFeelings) && (
          <div className="mt-3 pt-3 border-t border-[#E5E7EB] dark:border-[#26292B] grid grid-cols-2 gap-2">
            {allowImages && (
              <button
                type="button"
                onClick={() => openWithAction('photo')}
                className="h-9 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
                <span>إرفاق لقطة</span>
              </button>
            )}
            {allowFeelings && (
              <button
                type="button"
                onClick={() => openWithAction('feeling')}
                className="h-9 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA] transition-colors cursor-pointer"
              >
                <SmilePlus className="w-5 h-5 text-[#DC2626] dark:text-[#EF4444]" />
                <span>الحالة والمزاج</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-post-title"
        >
          <div className="bg-white dark:bg-[#141618] w-full max-w-lg rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] shadow-2xl overflow-hidden">
            <div className="relative flex items-center justify-center px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#26292B]">
              <h2 id="create-post-title" className="font-bold text-lg">
                مشاركة جديدة في {brandName}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32] inline-flex items-center justify-center absolute left-3 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar user={currentUser} size="md" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">
                      {currentUser.name}
                      {feeling && (
                        <span className="font-normal text-[#6B7280] dark:text-[#9CA3AF]">
                          {' '}
                          — بحالة {feeling}
                        </span>
                      )}
                    </p>
                    {groupName ? (
                      <span className="text-xs text-[#15803D] dark:text-[#22C55E] font-medium">
                        في {groupName}
                      </span>
                    ) : (
                      <div className="mt-1 inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!allowFriendsPrivacy}
                          onClick={() =>
                            allowFriendsPrivacy &&
                            setPrivacy((p) => (p === 'public' ? 'friends' : 'public'))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6] cursor-pointer disabled:opacity-70"
                        >
                          {privacy === 'public' || !allowFriendsPrivacy ? (
                            <>
                              <Globe className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                              <span>للجميع</span>
                            </>
                          ) : (
                            <>
                              <UsersRound className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#EF4444]" />
                              <span>الشبكة فقط</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-[11px] text-[#6B7280] tabular-nums">
                  {content.length}/{maxPostLength}
                </span>
              </div>

              {bgGradient && allowGradients && !imageUrl ? (
                <div
                  style={{ backgroundImage: bgGradient }}
                  className="rounded-2xl min-h-[200px] p-6 flex items-center justify-center"
                >
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={`ما الجديد لديك اليوم يا ${firstName}؟`}
                    rows={4}
                    maxLength={maxPostLength}
                    className="w-full bg-transparent text-white placeholder:text-white/75 text-center text-xl font-bold resize-none focus:outline-none"
                  />
                </div>
              ) : (
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={`ما الجديد لديك اليوم يا ${firstName}؟`}
                  rows={4}
                  maxLength={maxPostLength}
                  className="w-full bg-transparent text-base text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] resize-none focus:outline-none"
                />
              )}

              {imageUrl && (
                <div className="relative rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#26292B]">
                  <img
                    src={imageUrl}
                    alt="معاينة الصورة المرفقة"
                    className="w-full max-h-64 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    aria-label="إزالة الصورة"
                    className="absolute top-2 left-2 w-8 h-8 rounded-xl bg-black/70 text-white inline-flex items-center justify-center hover:bg-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {!imageUrl && allowGradients && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">لون البطاقة:</span>
                  <div className="flex items-center gap-1.5">
                    {POST_GRADIENTS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        title={g.label}
                        onClick={() => setBgGradient(g.value)}
                        style={g.value ? { backgroundImage: g.value } : undefined}
                        className={`w-7 h-7 rounded-lg border transition-transform cursor-pointer ${
                          bgGradient === g.value
                            ? 'ring-2 ring-[#15803D] dark:ring-[#22C55E] scale-105 border-white'
                            : 'border-[#E5E7EB] dark:border-[#26292B] bg-[#F3F4F6] dark:bg-[#1F2225]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {showFeelings && allowFeelings && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {FEELINGS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFeeling((prev) => (prev === f ? '' : f))}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        feeling === f
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}

              {(allowImages || allowFeelings) && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-[#26292B]">
                  <span className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    إضافات المشاركة
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {allowImages && (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        title="إرفاق لقطة"
                        className="w-9 h-9 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] inline-flex items-center justify-center text-[#15803D] dark:text-[#22C55E] cursor-pointer"
                      >
                        <ImagePlus className="w-5 h-5" />
                      </button>
                    )}
                    {allowFeelings && (
                      <button
                        type="button"
                        onClick={() => setShowFeelings((v) => !v)}
                        title="تحديد الحالة"
                        className="w-9 h-9 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] inline-flex items-center justify-center text-[#DC2626] dark:text-[#EF4444] cursor-pointer"
                      >
                        <SmilePlus className="w-5 h-5" />
                      </button>
                    )}
                  </div>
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
                className="w-full h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جاري النشر...' : 'نشر في الموجز'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
