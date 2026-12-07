import { ArrowRight, Check, Lock, Plus, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AuthUser, GroupItem, PostItem, PublicPlatformConfig } from '../types';
import { CIRCLE_GRADIENTS, api } from '../lib/api';
import { PostComposer } from './CreatePostModal';
import { PostCard } from './PostCard';

interface GroupsViewProps {
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  groups: GroupItem[];
  onGroupUpdated: (group: GroupItem) => void;
  onGroupCreated: (group: GroupItem) => void;
  onOpenProfile: (userId: string) => void;
}

export function GroupsView({
  currentUser,
  platformConfig,
  groups,
  onGroupUpdated,
  onGroupCreated,
  onOpenProfile,
}: GroupsViewProps) {
  const allowCreation = platformConfig?.modules.enableGroupCreation ?? true;
  const readOnly = platformConfig?.security.readOnlyMode ?? false;
  const brandName = platformConfig?.branding.platformName || 'Dawebna';

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupPosts, setGroupPosts] = useState<PostItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newGrad, setNewGrad] = useState(CIRCLE_GRADIENTS[0].value);
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState('');

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;

  useEffect(() => {
    if (!selectedGroupId) return;
    setLoadingPosts(true);
    api
      .getPosts({ groupId: selectedGroupId })
      .then((res) => setGroupPosts(res.posts))
      .finally(() => setLoadingPosts(false));
  }, [selectedGroupId]);

  async function handleToggle(groupId: string) {
    const { group } = await api.toggleGroup(groupId);
    onGroupUpdated(group);
  }

  async function handleCreateCircle(e: React.FormEvent) {
    e.preventDefault();
    setCreateErr('');
    setCreating(true);
    try {
      const { group } = await api.createGroup({
        name: newName,
        category: newCat,
        description: newDesc,
        coverGradient: newGrad,
      });
      onGroupCreated(group);
      setNewName('');
      setNewCat('');
      setNewDesc('');
      setCreateOpen(false);
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'تعذر إنشاء الدائرة');
    } finally {
      setCreating(false);
    }
  }

  if (selectedGroup) {
    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden">
          <div className={`h-32 bg-gradient-to-l ${selectedGroup.coverGradient} p-5 flex items-start`}>
            <button
              type="button"
              onClick={() => setSelectedGroupId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 text-white text-xs font-semibold cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>كل الدوائر</span>
            </button>
          </div>
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                {selectedGroup.category} ·{' '}
                <span className="tabular-nums">{selectedGroup.membersCount} عضو</span>
                {selectedGroup.locked && ' · النشر مقفل إدارياً'}
              </p>
              <h1 className="text-xl font-bold mt-1">{selectedGroup.name}</h1>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-1 max-w-2xl">
                {selectedGroup.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggle(selectedGroup.id)}
              className={`h-10 px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                selectedGroup.isJoined
                  ? 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6]'
                  : 'bg-[#15803D] hover:bg-[#166534] text-white'
              }`}
            >
              {selectedGroup.isJoined ? (
                <>
                  <Check className="w-4 h-4 text-[#15803D] dark:text-[#22C55E]" />
                  <span>منضم للدائرة</span>
                </>
              ) : (
                <span>انضمام للدائرة</span>
              )}
            </button>
          </div>
        </div>

        <div className="max-w-2xl mx-auto space-y-4">
          {selectedGroup.locked ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex items-center gap-2.5 text-xs font-semibold text-[#DC2626] dark:text-[#EF4444]">
              <Lock className="w-4 h-4 shrink-0" />
              <span>تم قفل النشر في هذه الدائرة مؤقتاً من قِبل إدارة المنصة.</span>
            </div>
          ) : (
            <PostComposer
              currentUser={currentUser}
              platformConfig={platformConfig}
              groupId={selectedGroup.id}
              groupName={selectedGroup.name}
              onPostCreated={(post) => setGroupPosts((prev) => [post, ...prev])}
            />
          )}

          {loadingPosts ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center text-sm text-[#6B7280]">
              جاري تحميل منشورات الدائرة...
            </div>
          ) : groupPosts.length === 0 ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              لا توجد منشورات في هذه الدائرة بعد. كن أول من يشارك!
            </div>
          ) : (
            groupPosts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                currentUser={currentUser}
                platformConfig={platformConfig}
                onUpdated={(u) => setGroupPosts((prev) => prev.map((x) => (x.id === u.id ? u : x)))}
                onDeleted={(id) => setGroupPosts((prev) => prev.filter((x) => x.id !== id))}
                onOpenProfile={onOpenProfile}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">الدوائر والمجتمعات</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            انضم إلى دوائر تشاركك الشغف والاهتمامات في {brandName}
          </p>
        </div>

        {allowCreation && !readOnly && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء دائرة جديدة</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((grp) => (
          <div
            key={grp.id}
            className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden flex flex-col"
          >
            <div className={`h-24 bg-gradient-to-l ${grp.coverGradient} p-4 flex items-end justify-between`}>
              <span className="text-xs font-semibold text-white/90">{grp.category}</span>
              {grp.featured && (
                <span className="text-[11px] font-bold text-white/90">دائرة مميّزة</span>
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-4">
              <div>
                <h2 className="font-bold text-base flex items-center gap-1.5">
                  <span>{grp.name}</span>
                  {grp.locked && <Lock className="w-3.5 h-3.5 text-[#DC2626]" />}
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1 inline-flex items-center gap-1 tabular-nums">
                  <UsersRound className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                  <span>{grp.membersCount} عضو</span>
                </p>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-2 line-clamp-2 leading-relaxed">
                  {grp.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(grp.id)}
                  className="h-9 rounded-xl bg-[#15803D]/10 dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E] text-xs font-bold hover:bg-[#15803D]/20 cursor-pointer"
                >
                  تصفح الدائرة
                </button>
                <button
                  type="button"
                  onClick={() => handleToggle(grp.id)}
                  className={`h-9 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    grp.isJoined
                      ? 'bg-[#F3F4F6] dark:bg-[#1F2225] text-[#111315] dark:text-[#F3F4F6]'
                      : 'bg-[#15803D] hover:bg-[#166534] text-white'
                  }`}
                >
                  {grp.isJoined ? 'منضم' : 'انضمام'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Circle Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#141618] w-full max-w-md rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] shadow-2xl overflow-hidden">
            <div className="relative flex items-center justify-center px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#26292B]">
              <h2 className="font-bold text-lg">إنشاء دائرة جديدة</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] inline-flex items-center justify-center absolute left-3 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCircle} className="p-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">اسم الدائرة</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: رواد التصميم العربي"
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">التصنيف</label>
                <input
                  type="text"
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  placeholder="التقنية، الفنون، الثقافة..."
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الوصف</label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="نبذة عن أهداف الدائرة..."
                  className="w-full p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">لون الغلاف</label>
                <select
                  value={newGrad}
                  onChange={(e) => setNewGrad(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm"
                >
                  {CIRCLE_GRADIENTS.map((g) => (
                    <option key={g.id} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>

              {createErr && (
                <p className="text-xs text-[#DC2626] dark:text-[#EF4444] bg-[#DC2626]/10 px-3 py-2 rounded-xl">
                  {createErr}
                </p>
              )}

              <button
                type="submit"
                disabled={creating}
                className="w-full h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {creating ? 'جاري الإنشاء...' : 'إطلاق الدائرة'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
