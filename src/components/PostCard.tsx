import {
  BadgeCheck,
  Bookmark,
  Flag,
  Flame,
  Globe,
  MessageCircleMore,
  Pin,
  Repeat2,
  SendHorizontal,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AuthUser, PostItem, PublicPlatformConfig, ReactionType } from '../types';
import { REACTION_META, api, formatRelativeTimeAr } from '../lib/api';
import { Avatar } from './Avatar';

interface PostCardProps {
  post: PostItem;
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  onUpdated: (updated: PostItem) => void;
  onDeleted: (postId: string) => void;
  onOpenProfile: (userId: string) => void;
}

const DEFAULT_REACTION_KEYS: ReactionType[] = ['like', 'love', 'care', 'haha', 'wow', 'sad'];
const REPORT_REASONS = ['محتوى مزعج أو احتيالي', 'إساءة أو تحرش', 'معلومات مضللة', 'مخالفة قواعد الدائرة'];

export function PostCard({
  post,
  currentUser,
  platformConfig,
  onUpdated,
  onDeleted,
  onOpenProfile,
}: PostCardProps) {
  const enableReactions = platformConfig?.modules.enableReactions ?? true;
  const enableComments = platformConfig?.modules.enableComments ?? true;
  const enableShares = platformConfig?.modules.enableShares ?? true;
  const enableBookmarks = platformConfig?.modules.enableBookmarks ?? true;
  const enableReporting = platformConfig?.modules.enableContentReporting ?? true;
  const enableVerifiedBadges = platformConfig?.modules.enableVerifiedBadges ?? true;
  const enablePinnedPosts = platformConfig?.modules.enablePinnedPosts ?? true;
  const maxCommentLength = platformConfig?.contentRules.maxCommentLength ?? 600;
  const readOnly = platformConfig?.security.readOnlyMode ?? false;
  const allowedReactionKeys =
    platformConfig?.contentRules.allowedReactions?.length
      ? platformConfig.contentRules.allowedReactions
      : DEFAULT_REACTION_KEYS;

  const [showReactions, setShowReactions] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(post.comments.length > 0);
  const [commentText, setCommentText] = useState('');
  const [busyComment, setBusyComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [shareToast, setShareToast] = useState(false);
  const [imgError, setImgError] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  const isOwner = post.authorId === currentUser.id;
  const myReaction = post.myReaction || null;
  const activeMeta = myReaction ? REACTION_META[myReaction] : null;

  const topReactions = DEFAULT_REACTION_KEYS.filter(
    (k) => (post.reactionCounts?.[k] || 0) > 0,
  ).slice(0, 3);

  async function handleReact(reaction: ReactionType) {
    setShowReactions(false);
    try {
      const { post: updated } = await api.reactPost(post.id, reaction);
      onUpdated(updated);
    } catch {
      // handled silently
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || busyComment) return;
    setBusyComment(true);
    setCommentError('');
    try {
      const { post: updated } = await api.addComment(post.id, trimmed);
      onUpdated(updated);
      setCommentText('');
      setCommentsOpen(true);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'تعذر إرسال التعليق');
    } finally {
      setBusyComment(false);
    }
  }

  async function handleSave() {
    const { post: updated } = await api.toggleSavePost(post.id);
    onUpdated(updated);
  }

  async function handleShare() {
    const { post: updated } = await api.sharePost(post.id);
    onUpdated(updated);
    setShareToast(true);
    setTimeout(() => setShareToast(false), 2400);
  }

  async function handleDelete() {
    await api.deletePost(post.id);
    onDeleted(post.id);
  }

  async function handleSubmitReport() {
    setReportBusy(true);
    try {
      await api.reportPost(post.id, reportReason);
      setReportDone(true);
      setTimeout(() => {
        setReportOpen(false);
        setReportDone(false);
      }, 1500);
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <article className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onOpenProfile(post.authorId)}
            className="cursor-pointer rounded-xl shrink-0"
          >
            <Avatar user={post.author} size="md" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 text-sm leading-snug">
              <button
                type="button"
                onClick={() => onOpenProfile(post.authorId)}
                className="font-bold text-[#111315] dark:text-[#F3F4F6] hover:text-[#15803D] dark:hover:text-[#22C55E] transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <span>{post.author?.name || 'مستخدم'}</span>
                {enableVerifiedBadges && post.author?.verified && (
                  <BadgeCheck className="w-4 h-4 text-[#15803D] dark:text-[#22C55E] shrink-0" />
                )}
              </button>
              {post.feeling && (
                <span className="text-[#6B7280] dark:text-[#9CA3AF]">
                  — بحالة {post.feeling}
                </span>
              )}
              {post.groupName && (
                <>
                  <span aria-hidden="true" className="text-[#6B7280] dark:text-[#9CA3AF]">
                    ·
                  </span>
                  <span className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E]">
                    {post.groupName}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              {enablePinnedPosts && post.isPinned && (
                <>
                  <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#22C55E] font-semibold">
                    <Pin className="w-3 h-3" />
                    <span>مثبّت</span>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{formatRelativeTimeAr(post.createdAt)}</span>
              <span aria-hidden="true">·</span>
              {post.privacy === 'public' ? (
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" />
                  <span>للجميع</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <UsersRound className="w-3.5 h-3.5" />
                  <span>الشبكة</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {enableBookmarks && (
            <button
              type="button"
              onClick={handleSave}
              title={post.isSaved ? 'إزالة من المحفوظات' : 'حفظ في مفضلتي'}
              aria-label={post.isSaved ? 'إزالة من المحفوظات' : 'حفظ في مفضلتي'}
              className={`w-9 h-9 rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                post.isSaved
                  ? 'text-[#15803D] dark:text-[#22C55E] bg-[#15803D]/10 dark:bg-[#22C55E]/15'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225]'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${post.isSaved ? 'fill-current' : ''}`} />
            </button>
          )}

          {enableReporting && !isOwner && (
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              title="الإبلاغ عن المنشور"
              aria-label="الإبلاغ عن المنشور"
              className="w-9 h-9 rounded-xl text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}

          {isOwner && !readOnly && (
            <button
              type="button"
              onClick={handleDelete}
              title="حذف المنشور"
              aria-label="حذف المنشور"
              className="w-9 h-9 rounded-xl text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Report Bar */}
      {reportOpen && (
        <div className="mx-4 mb-3 p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] border border-[#E5E7EB] dark:border-[#26292B] flex flex-wrap items-center justify-between gap-2 text-xs">
          {reportDone ? (
            <span className="font-bold text-[#15803D] dark:text-[#22C55E]">
              تم استلام بلاغك لإدارة المنصة، شكراً لمساهمتك.
            </span>
          ) : (
            <>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg bg-white dark:bg-[#141618] border border-[#E5E7EB] dark:border-[#26292B]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={reportBusy}
                  onClick={handleSubmitReport}
                  className="h-8 px-3 rounded-lg bg-[#DC2626] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {reportBusy ? 'جاري الإرسال...' : 'إرسال البلاغ'}
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  aria-label="إلغاء"
                  className="w-8 h-8 rounded-lg hover:bg-black/5 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Content */}
      {post.bgGradient && !post.imageUrl ? (
        <div
          style={{ backgroundImage: post.bgGradient }}
          className="min-h-[220px] px-6 py-10 flex items-center justify-center text-center"
        >
          <p className="text-xl sm:text-2xl font-bold text-white leading-relaxed max-w-md whitespace-pre-wrap">
            {post.content}
          </p>
        </div>
      ) : (
        <>
          {post.content && (
            <p className="px-4 pb-3 text-[15px] leading-relaxed text-[#111315] dark:text-[#F3F4F6] whitespace-pre-wrap">
              {post.content}
            </p>
          )}

          {post.imageUrl && !imgError && (
            <div className="bg-[#F3F4F6] dark:bg-[#0B0C0D] border-y border-[#E5E7EB] dark:border-[#26292B]">
              <img
                src={post.imageUrl}
                alt={post.content ? post.content.slice(0, 60) : 'صورة منشور'}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full max-h-[480px] object-cover"
              />
            </div>
          )}
        </>
      )}

      {/* Stats Summary */}
      <div className="px-4 py-2.5 flex items-center justify-between text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        <div className="flex items-center gap-1.5">
          {topReactions.length > 0 && (
            <span className="inline-flex items-center -space-x-1 space-x-reverse">
              {topReactions.map((r) => (
                <span key={r} className="text-sm leading-none">
                  {REACTION_META[r].emoji}
                </span>
              ))}
            </span>
          )}
          <span className="tabular-nums">
            {post.totalReactions ? `${post.totalReactions} تفاعل` : 'كن أول من يتفاعل'}
          </span>
        </div>

        <div className="flex items-center gap-3 tabular-nums">
          {enableComments && (
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              className="hover:underline cursor-pointer"
            >
              {post.comments.length} نقاش
            </button>
          )}
          {enableShares && <span>{post.sharesCount} إعادة نشر</span>}
        </div>
      </div>

      {/* Action Buttons */}
      {(enableReactions || enableComments || enableShares) && (
        <div className="mx-4 border-t border-[#E5E7EB] dark:border-[#26292B] py-1.5 flex items-center gap-1 relative">
          {enableReactions && (
            <div
              className="relative flex-1"
              onMouseEnter={() => !readOnly && setShowReactions(true)}
              onMouseLeave={() => setShowReactions(false)}
            >
              {showReactions && (
                <div className="absolute bottom-full right-0 mb-1.5 bg-white dark:bg-[#141618] border border-[#E5E7EB] dark:border-[#26292B] rounded-2xl shadow-xl px-2 py-1.5 flex items-center gap-1 z-30">
                  {allowedReactionKeys.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleReact(key)}
                      title={REACTION_META[key].label}
                      className="w-9 h-9 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] hover:scale-120 transition-transform flex items-center justify-center text-xl cursor-pointer"
                    >
                      {REACTION_META[key].emoji}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={readOnly}
                onClick={() => handleReact(myReaction || allowedReactionKeys[0])}
                className={`w-full h-10 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] transition-colors cursor-pointer disabled:opacity-50 ${
                  activeMeta ? activeMeta.colorClass : 'text-[#52525B] dark:text-[#A1A1AA]'
                }`}
              >
                {activeMeta ? (
                  <span className="text-base leading-none">{activeMeta.emoji}</span>
                ) : (
                  <Flame className="w-4 h-4" />
                )}
                <span>{activeMeta ? activeMeta.label : 'تقدير'}</span>
              </button>
            </div>
          )}

          {enableComments && (
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              className="flex-1 h-10 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] transition-colors cursor-pointer"
            >
              <MessageCircleMore className="w-4 h-4" />
              <span>نقاش</span>
            </button>
          )}

          {enableShares && (
            <button
              type="button"
              disabled={readOnly}
              onClick={handleShare}
              className={`flex-1 h-10 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold hover:bg-[#F3F4F6] dark:hover:bg-[#1F2225] transition-colors cursor-pointer disabled:opacity-50 ${
                shareToast ? 'text-[#15803D] dark:text-[#22C55E]' : 'text-[#52525B] dark:text-[#A1A1AA]'
              }`}
            >
              <Repeat2 className="w-4 h-4" />
              <span>{shareToast ? 'تمت الإعادة' : 'إعادة نشر'}</span>
            </button>
          )}
        </div>
      )}

      {/* Comments Section */}
      {enableComments && commentsOpen && (
        <div className="px-4 pb-4 pt-3 border-t border-[#E5E7EB] dark:border-[#26292B] space-y-3">
          {post.comments.map((c) => (
            <div key={c.id} className="flex items-start gap-2.5">
              <button
                type="button"
                onClick={() => onOpenProfile(c.authorId)}
                className="cursor-pointer rounded-xl shrink-0 mt-0.5"
              >
                <Avatar user={c.author} size="sm" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="inline-block bg-[#F3F4F6] dark:bg-[#1F2225] rounded-2xl px-3.5 py-2 max-w-full">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(c.authorId)}
                    className="inline-flex items-center gap-1 font-bold text-xs text-[#111315] dark:text-[#F3F4F6] hover:text-[#15803D] dark:hover:text-[#22C55E] cursor-pointer"
                  >
                    <span>{c.author?.name || 'مستخدم'}</span>
                    {enableVerifiedBadges && c.author?.verified && (
                      <BadgeCheck className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                    )}
                  </button>
                  <p className="text-sm text-[#111315] dark:text-[#F3F4F6] leading-snug mt-0.5 break-words">
                    {c.content}
                  </p>
                </div>
                <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] px-2 mt-0.5">
                  {formatRelativeTimeAr(c.createdAt)}
                </div>
              </div>
            </div>
          ))}

          {!readOnly && (
            <form onSubmit={handleAddComment} className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2">
                <Avatar user={currentUser} size="sm" />
                <div className="flex-1 flex items-center bg-[#F3F4F6] dark:bg-[#1F2225] rounded-xl px-3 py-1.5 border border-transparent focus-within:border-[#16A34A]">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="أضف تعليقك للنقاش..."
                    maxLength={maxCommentLength}
                    className="flex-1 bg-transparent text-sm text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || busyComment}
                    aria-label="إرسال التعليق"
                    className="p-1.5 text-[#15803D] dark:text-[#22C55E] disabled:opacity-40 cursor-pointer"
                  >
                    <SendHorizontal className="w-4 h-4 rotate-180" />
                  </button>
                </div>
              </div>
              {commentError && (
                <p className="text-xs text-[#DC2626] dark:text-[#EF4444] pr-10">{commentError}</p>
              )}
            </form>
          )}
        </div>
      )}
    </article>
  );
}
