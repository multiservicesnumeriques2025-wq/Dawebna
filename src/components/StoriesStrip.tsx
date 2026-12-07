import { ChevronLeft, ChevronRight, Eye, ImagePlus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AuthUser, PublicPlatformConfig, StoryItem } from '../types';
import { POST_GRADIENTS, api, compressImageFile, formatRelativeTimeAr } from '../lib/api';
import { Avatar } from './Avatar';

interface StoriesStripProps {
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  stories: StoryItem[];
  onStoryCreated: (story: StoryItem) => void;
  onStoryViewed: (storyId: string) => void;
}

export function StoriesStrip({
  currentUser,
  platformConfig,
  stories,
  onStoryCreated,
  onStoryViewed,
}: StoriesStripProps) {
  const allowImages = platformConfig?.contentRules.allowImageUploads ?? true;
  const maxStoryText = platformConfig?.contentRules.maxStoryTextLength ?? 180;
  const readOnly = platformConfig?.security.readOnlyMode ?? false;

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [storyImg, setStoryImg] = useState('');
  const [storyGrad, setStoryGrad] = useState(POST_GRADIENTS[1].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const onViewedRef = useRef(onStoryViewed);
  onViewedRef.current = onStoryViewed;

  const activeStory = viewerIndex !== null ? stories[viewerIndex] : null;

  useEffect(() => {
    if (!activeStory) return;
    if (!activeStory.viewers.includes(currentUser.id)) {
      api.viewStory(activeStory.id).catch(() => {});
      onViewedRef.current(activeStory.id);
    }
    const timer = setTimeout(() => {
      if (viewerIndex !== null && viewerIndex < stories.length - 1) {
        setViewerIndex(viewerIndex + 1);
      } else {
        setViewerIndex(null);
      }
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeStory?.id, viewerIndex, stories.length, currentUser.id]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900);
      setStoryImg(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الصورة');
    }
    e.target.value = '';
  }

  async function handleCreateStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyText.trim() && !storyImg) {
      setError('أضف نصاً أو صورة للحظتك');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { story } = await api.createStory({
        text: storyText.trim() || undefined,
        imageUrl: storyImg || undefined,
        bgGradient: !storyImg ? storyGrad : undefined,
      });
      onStoryCreated(story);
      setStoryText('');
      setStoryImg('');
      setCreateOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر نشر اللحظة');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {/* Add Moment Card */}
        {!readOnly && currentUser.canPost !== false && (
          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setError('');
            }}
            className="w-28 sm:w-32 h-48 shrink-0 rounded-2xl bg-white dark:bg-[#141618] border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden flex flex-col cursor-pointer group"
          >
            <div className="h-32 w-full bg-[#F3F4F6] dark:bg-[#1F2225] overflow-hidden relative">
              {currentUser.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              ) : (
                <div
                  style={{ backgroundColor: currentUser.avatarColor }}
                  className="w-full h-full flex items-center justify-center text-white text-3xl font-bold"
                >
                  {currentUser.name.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex-1 relative flex items-end justify-center pb-2.5 px-2">
              <span className="absolute -top-4 w-8 h-8 rounded-xl bg-[#15803D] text-white ring-4 ring-white dark:ring-[#141618] flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </span>
              <span className="text-xs font-bold text-[#111315] dark:text-[#F3F4F6]">إضافة لحظة</span>
            </div>
          </button>
        )}

        {/* Story Cards */}
        {stories.map((story, idx) => {
          const isViewed = story.viewers.includes(currentUser.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => setViewerIndex(idx)}
              style={!story.imageUrl ? { backgroundImage: story.bgGradient } : undefined}
              className="relative w-28 sm:w-32 h-48 shrink-0 rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#26292B] bg-[#141618] cursor-pointer group text-right"
            >
              {story.imageUrl ? (
                <img
                  src={story.imageUrl}
                  alt={story.author?.name || 'لحظة'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              ) : (
                <div className="w-full h-full p-3 flex items-center justify-center text-center">
                  <p className="text-xs font-bold text-white line-clamp-4 leading-relaxed">
                    {story.text}
                  </p>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/30" />

              <div
                className={`absolute top-2.5 right-2.5 rounded-xl ring-2 ${
                  isViewed ? 'ring-white/50' : 'ring-[#DC2626]'
                }`}
              >
                <Avatar user={story.author} size="sm" />
              </div>

              <span className="absolute bottom-2.5 right-2.5 left-2.5 text-xs font-bold text-white truncate">
                {story.author?.name || 'مستخدم'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Create Story Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#141618] w-full max-w-md rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] shadow-2xl overflow-hidden">
            <div className="relative flex items-center justify-center px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#26292B]">
              <h2 className="font-bold text-lg">مشاركة لحظة جديدة</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] inline-flex items-center justify-center absolute left-3 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStory} className="p-4 space-y-4">
              <div
                style={!storyImg ? { backgroundImage: storyGrad } : undefined}
                className="relative h-64 rounded-2xl overflow-hidden bg-[#141618] flex items-center justify-center p-5"
              >
                {storyImg && (
                  <img
                    src={storyImg}
                    alt="معاينة اللحظة"
                    className="absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                )}
                <textarea
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  placeholder="اكتب عبارة سريعة للحظة اليوم..."
                  maxLength={maxStoryText}
                  rows={3}
                  className="relative z-10 w-full bg-black/30 backdrop-blur-[2px] rounded-xl p-3 text-white placeholder:text-white/80 text-center font-bold text-base resize-none focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {POST_GRADIENTS.slice(1).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setStoryGrad(g.value);
                        setStoryImg('');
                      }}
                      style={{ backgroundImage: g.value }}
                      className={`w-7 h-7 rounded-lg cursor-pointer ${
                        !storyImg && storyGrad === g.value
                          ? 'ring-2 ring-[#15803D] dark:ring-[#22C55E] ring-offset-2'
                          : ''
                      }`}
                    />
                  ))}
                </div>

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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs font-semibold cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#15803D] dark:text-[#22C55E]" />
                    <span>{storyImg ? 'تغيير الصورة' : 'رفع صورة'}</span>
                  </button>
                )}
              </div>

              {error && (
                <p className="text-sm text-[#DC2626] dark:text-[#EF4444] bg-[#DC2626]/10 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {busy ? 'جاري النشر...' : 'نشر اللحظة'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && viewerIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setViewerIndex(null)}
            aria-label="إغلاق"
            className="absolute top-4 left-4 w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer z-20"
          >
            <X className="w-6 h-6" />
          </button>

          {viewerIndex > 0 && (
            <button
              type="button"
              onClick={() => setViewerIndex(viewerIndex - 1)}
              aria-label="السابق"
              className="hidden sm:inline-flex w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 text-white items-center justify-center ml-4 cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}

          <div
            style={!activeStory.imageUrl ? { backgroundImage: activeStory.bgGradient } : undefined}
            className="relative w-full max-w-sm h-[540px] rounded-2xl overflow-hidden bg-[#141618] shadow-2xl flex flex-col justify-between"
          >
            {activeStory.imageUrl && (
              <img
                src={activeStory.imageUrl}
                alt={activeStory.author?.name || 'لحظة'}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/80" />

            {/* Top bar */}
            <div className="relative z-10 p-3 space-y-2.5">
              <div className="flex gap-1">
                {stories.map((s, idx) => (
                  <div key={s.id} className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden">
                    <div
                      className={`h-full ${
                        idx === viewerIndex
                          ? 'w-full bg-[#22C55E]'
                          : idx < viewerIndex
                            ? 'w-full bg-white'
                            : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2.5 text-white">
                <Avatar user={activeStory.author} size="sm" />
                <div>
                  <p className="text-sm font-bold leading-tight">
                    {activeStory.author?.name || 'مستخدم'}
                  </p>
                  <p className="text-[11px] text-white/80">
                    {formatRelativeTimeAr(activeStory.createdAt)}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom caption & views */}
            <div className="relative z-10 p-4 text-white space-y-3">
              {activeStory.text && (
                <p className="text-base font-bold text-center leading-relaxed bg-black/35 rounded-xl p-3">
                  {activeStory.text}
                </p>
              )}
              <div className="flex items-center justify-center gap-1.5 text-xs text-white/80 tabular-nums">
                <Eye className="w-4 h-4 text-[#22C55E]" />
                <span>{activeStory.viewers.length} مشاهدة</span>
              </div>
            </div>
          </div>

          {viewerIndex < stories.length - 1 && (
            <button
              type="button"
              onClick={() => setViewerIndex(viewerIndex + 1)}
              aria-label="التالي"
              className="hidden sm:inline-flex w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 text-white items-center justify-center mr-4 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
