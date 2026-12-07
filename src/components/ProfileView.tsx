import {
  BadgeCheck,
  Briefcase,
  Camera,
  Check,
  GraduationCap,
  MapPin,
  MessagesSquare,
  Pencil,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AuthUser, PostItem, PublicPlatformConfig, PublicUser } from '../types';
import { api, compressImageFile } from '../lib/api';
import { Avatar } from './Avatar';
import { PostComposer } from './CreatePostModal';
import { PostCard } from './PostCard';

interface ProfileViewProps {
  profileUserId: string;
  currentUser: AuthUser;
  platformConfig?: PublicPlatformConfig | null;
  allUsers: PublicUser[];
  onCurrentUserUpdated: (user: AuthUser) => void;
  onRefreshUsers: () => Promise<void>;
  onOpenProfile: (userId: string) => void;
  onOpenChat: (user: PublicUser) => void;
}

export function ProfileView({
  profileUserId,
  currentUser,
  platformConfig,
  allUsers,
  onCurrentUserUpdated,
  onRefreshUsers,
  onOpenProfile,
  onOpenChat,
}: ProfileViewProps) {
  const [profileUser, setProfileUser] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [work, setWork] = useState('');
  const [education, setEducation] = useState('');
  const [avatar, setAvatar] = useState('');
  const [coverPhoto, setCoverPhoto] = useState('');
  const [saving, setSaving] = useState(false);

  const avatarFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const isMe = profileUserId === currentUser.id;

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.getUser(profileUserId), api.getPosts({ authorId: profileUserId })])
      .then(([uRes, pRes]) => {
        if (!active) return;
        setProfileUser(uRes.user);
        setPosts(pRes.posts);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileUserId, currentUser.friends.length]);

  function openEdit() {
    setName(currentUser.name);
    setBio(currentUser.bio);
    setCity(currentUser.city);
    setWork(currentUser.work);
    setEducation(currentUser.education);
    setAvatar(currentUser.avatar);
    setCoverPhoto(currentUser.coverPhoto);
    setEditOpen(true);
  }

  async function handleImagePick(
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'avatar' | 'cover',
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, target === 'cover' ? 1280 : 600);
    if (target === 'avatar') setAvatar(compressed);
    else setCoverPhoto(compressed);
    e.target.value = '';
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { user } = await api.updateProfile({
        name,
        bio,
        city,
        work,
        education,
        avatar,
        coverPhoto,
      });
      onCurrentUserUpdated(user);
      setProfileUser(user);
      await onRefreshUsers();
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleFriendAction(action: 'add' | 'accept' | 'remove') {
    if (!profileUser) return;
    if (action === 'add') {
      const res = await api.sendFriendRequest(profileUser.id);
      onCurrentUserUpdated(res.user);
      setProfileUser(res.target);
    } else if (action === 'accept') {
      const res = await api.respondFriendRequest(profileUser.id, 'accept');
      onCurrentUserUpdated(res.user);
      setProfileUser(res.target);
    } else {
      const res = await api.removeFriend(profileUser.id);
      onCurrentUserUpdated(res.user);
      setProfileUser(res.target);
    }
    await onRefreshUsers();
  }

  if (loading || !profileUser) {
    return (
      <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-10 text-center text-sm text-[#6B7280]">
        جاري تحميل الملف الشخصي...
      </div>
    );
  }

  const displayFriends = isMe
    ? allUsers.filter((u) => currentUser.friends.includes(u.id))
    : allUsers.filter((u) => u.id !== profileUser.id).slice(0, 6);

  return (
    <div className="space-y-4">
      {/* Cover + Profile Header */}
      <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] overflow-hidden">
        <div className="h-48 sm:h-64 md:h-72 bg-gradient-to-l from-[#15803D] via-[#111315] to-[#DC2626] relative">
          {profileUser.coverPhoto && (
            <img
              src={profileUser.coverPhoto}
              alt={`غلاف ${profileUser.name}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="px-5 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="ring-4 ring-white dark:ring-[#141618] rounded-3xl w-fit">
                <Avatar user={profileUser} size="xl" />
              </div>
              <div className="pb-1">
                <h1 className="text-2xl font-extrabold inline-flex items-center gap-1.5">
                  <span>{profileUser.name}</span>
                  {(platformConfig?.modules.enableVerifiedBadges ?? true) && profileUser.verified && (
                    <BadgeCheck className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
                  )}
                </h1>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  {profileUser.friendsCount} في الشبكة
                  {profileUser.city ? ` · ${profileUser.city}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isMe ? (
                <button
                  type="button"
                  onClick={openEdit}
                  className="h-10 px-4 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] hover:bg-[#E5E7EB] dark:hover:bg-[#2A2E32] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Pencil className="w-4 h-4 text-[#15803D] dark:text-[#22C55E]" />
                  <span>تعديل ملفي</span>
                </button>
              ) : (
                <>
                  {profileUser.friendshipStatus === 'friend' && (
                    <button
                      type="button"
                      onClick={() => handleFriendAction('remove')}
                      className="h-10 px-4 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 text-[#15803D] dark:text-[#22C55E]" />
                      <span>ضمن شبكتك</span>
                    </button>
                  )}
                  {profileUser.friendshipStatus === 'none' && (
                    <button
                      type="button"
                      onClick={() => handleFriendAction('add')}
                      className="h-10 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>إضافة للشبكة</span>
                    </button>
                  )}
                  {profileUser.friendshipStatus === 'request_sent' && (
                    <button
                      type="button"
                      onClick={() => handleFriendAction('remove')}
                      className="h-10 px-4 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm font-bold cursor-pointer"
                    >
                      تم إرسال الدعوة
                    </button>
                  )}
                  {profileUser.friendshipStatus === 'request_received' && (
                    <button
                      type="button"
                      onClick={() => handleFriendAction('accept')}
                      className="h-10 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>قبول الدعوة</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenChat(profileUser)}
                    className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <MessagesSquare className="w-4 h-4" />
                    <span>دردشة</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Profile Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Intro & Friends */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4 space-y-3">
            <h2 className="font-bold text-base">التعريف</h2>
            {profileUser.bio && (
              <p className="text-sm text-[#111315] dark:text-[#F3F4F6] leading-relaxed">
                {profileUser.bio}
              </p>
            )}
            <div className="space-y-2.5 pt-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              {profileUser.work && (
                <div className="flex items-center gap-2.5">
                  <Briefcase className="w-4 h-4 shrink-0 text-[#15803D] dark:text-[#22C55E]" />
                  <span>{profileUser.work}</span>
                </div>
              )}
              {profileUser.education && (
                <div className="flex items-center gap-2.5">
                  <GraduationCap className="w-4 h-4 shrink-0 text-[#15803D] dark:text-[#22C55E]" />
                  <span>{profileUser.education}</span>
                </div>
              )}
              {profileUser.city && (
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 shrink-0 text-[#DC2626] dark:text-[#EF4444]" />
                  <span>يقيم في {profileUser.city}</span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base">الشبكة</h2>
              <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                {profileUser.friendsCount} عضو
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {displayFriends.slice(0, 6).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onOpenProfile(f.id)}
                  className="text-right group cursor-pointer"
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#F3F4F6] dark:bg-[#1F2225] flex items-center justify-center">
                    {f.avatar ? (
                      <img
                        src={f.avatar}
                        alt={f.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: f.avatarColor }}
                        className="w-full h-full flex items-center justify-center text-white text-2xl font-bold"
                      >
                        {f.name.charAt(0)}
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-semibold mt-1 truncate group-hover:text-[#15803D] dark:group-hover:text-[#22C55E]">
                    {f.name}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Timeline Posts */}
        <div className="lg:col-span-7 space-y-4">
          {isMe && (platformConfig?.modules.enablePostsComposer ?? true) && (
            <PostComposer
              currentUser={currentUser}
              platformConfig={platformConfig}
              onPostCreated={(post) => setPosts((prev) => [post, ...prev])}
            />
          )}

          {posts.length === 0 ? (
            <div className="bg-white dark:bg-[#141618] rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] p-8 text-center text-sm text-[#6B7280] dark:text-[#9CA3AF]">
              لا توجد منشورات بعد في هذا الملف الشخصي
            </div>
          ) : (
            posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                currentUser={currentUser}
                platformConfig={platformConfig}
                onUpdated={(u) => setPosts((prev) => prev.map((x) => (x.id === u.id ? u : x)))}
                onDeleted={(id) => setPosts((prev) => prev.filter((x) => x.id !== id))}
                onOpenProfile={onOpenProfile}
              />
            ))
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#141618] w-full max-w-lg rounded-2xl border border-[#E5E7EB] dark:border-[#26292B] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="relative flex items-center justify-center px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#26292B]">
              <h2 className="font-bold text-lg">تحديث الملف الشخصي</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] inline-flex items-center justify-center absolute left-3 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar user={{ ...currentUser, avatar }} size="lg" />
                  <div>
                    <p className="text-sm font-bold">الصورة الشخصية</p>
                    <input
                      ref={avatarFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleImagePick(e, 'avatar')}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => avatarFileRef.current?.click()}
                      className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E] hover:underline inline-flex items-center gap-1 mt-0.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>تغيير الصورة</span>
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    ref={coverFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImagePick(e, 'cover')}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => coverFileRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#15803D] dark:text-[#22C55E]" />
                    <span>تغيير الغلاف</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] mb-1">
                  النبذة التعريفية
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={240}
                  rows={3}
                  className="w-full p-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] mb-1">
                    المدينة
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    maxLength={60}
                    className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] mb-1">
                    العمل
                  </label>
                  <input
                    type="text"
                    value={work}
                    onChange={(e) => setWork(e.target.value)}
                    maxLength={100}
                    className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] mb-1">
                  التعليم
                </label>
                <input
                  type="text"
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  maxLength={100}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F4F6] dark:bg-[#1F2225] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
