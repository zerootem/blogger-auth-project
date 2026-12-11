import { createSignal } from 'solid-js';
import type { Session, User } from '@supabase/supabase-js';
import type { SheetView } from '@/types';
import { supabase, supabaseService } from '@/services/supabase.service';

const [isLoggedIn, setIsLoggedIn] = createSignal(false);
const [userId, setUserId] = createSignal('');
const [userName, setUserName] = createSignal('');
const [userEmail, setUserEmail] = createSignal('');
const [userPicture, setUserPicture] = createSignal('');
const [joinDate, setJoinDate] = createSignal('');
const [userBio, setUserBio] = createSignal('');
const [loginCount, setLoginCount] = createSignal(0);
const [lastVisitedArticle, setLastVisitedArticle] = createSignal<{ title: string; url: string } | null>(null);
const [sheetView, setSheetView] = createSignal<SheetView>('dashboard');
const [isSheetOpen, setIsSheetOpen] = createSignal(false);
const LEGACY_HEADER_KEYS = ['userLoggedIn', 'userName', 'userEmail', 'userPicture', 'userBio'];
let initialized = false;
let revision = 0;
let pendingLoginUserId = '';

function safeDisplayName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 32) || 'عضو';
}

function safeHeaderName(value: string): string {
  return value.replace(/[<>&\"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 64);
}

function safeHeaderPicture(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function updateLegacyHeader(user?: { name: string; email: string; picture: string; bio?: string }): void {
  try {
    if (!user) {
      LEGACY_HEADER_KEYS.forEach((key) => localStorage.removeItem(key));
    } else {
      // هذه القيم موجودة فقط لتحديث قائمة الحساب القديمة في قالب Blogger.
      // لا تقرأها واجهة التطبيق لاتخاذ قرار دخول أو صلاحية.
      localStorage.setItem('userLoggedIn', 'true');
      localStorage.setItem('userName', safeHeaderName(user.name));
      localStorage.setItem('userEmail', user.email);
      localStorage.setItem('userPicture', safeHeaderPicture(user.picture));
      localStorage.setItem('userBio', user.bio || '');
    }
  } catch (error) {
    console.warn('تعذر تحديث عرض الحساب في قالب Blogger:', error);
  }
  if (typeof (window as any).updateAccountUI === 'function') (window as any).updateAccountUI();
}

function clearUser(): void {
  setIsLoggedIn(false);
  setUserId('');
  setUserName('');
  setUserEmail('');
  setUserPicture('');
  setJoinDate('');
  setUserBio('');
  setLoginCount(0);
  setLastVisitedArticle(null);
  setSheetView('dashboard');
  setIsSheetOpen(false);
  try { sessionStorage.removeItem('modweeb:session-start'); } catch { /* storage قد يكون معطلاً */ }
  updateLegacyHeader();
}

function setUserFromAuth(user: User): void {
  const metadata = user.user_metadata || {};
  const email = user.email || '';
  setIsLoggedIn(true);
  setUserId(user.id);
  setUserEmail(email);
  setUserName(safeDisplayName(String(metadata.full_name || metadata.name || email)));
  setUserPicture(String(metadata.avatar_url || metadata.picture || ''));
  setJoinDate(user.created_at || '');
  updateLegacyHeader({
    name: safeDisplayName(String(metadata.full_name || metadata.name || email)),
    email,
    picture: String(metadata.avatar_url || metadata.picture || ''),
  });
}

async function hydrateProfile(user: User, countLogin: boolean, expectedRevision: number): Promise<void> {
  const email = user.email || '';
  const metadata = user.user_metadata || {};
  let profile = await supabaseService.getProfile(user.id);
  if (expectedRevision !== revision) return;
  if (!profile) {
    try {
      profile = await supabaseService.createProfile({
        user_id: user.id,
        email,
        name: safeDisplayName(String(metadata.full_name || metadata.name || email)),
        picture: String(metadata.avatar_url || metadata.picture || ''),
      });
    } catch (error) {
      profile = await supabaseService.getProfile(user.id);
      if (!profile) throw error;
      if (expectedRevision !== revision) return;
    }
  }

  if (countLogin) {
    await supabaseService.recordLogin();
    if (expectedRevision !== revision) return;
    const start = new Date().toISOString();
    try { sessionStorage.setItem('modweeb:session-start', start); } catch { /* optional display data */ }
    await supabaseService.setSessionStart(user.id, start);
    if (expectedRevision !== revision) return;
    profile = await supabaseService.getProfile(user.id) || profile;
    if (expectedRevision !== revision) return;
  }

  if (expectedRevision !== revision) return;
  setUserName(profile.name || String(metadata.full_name || metadata.name || email));
  setUserPicture(profile.picture || String(metadata.avatar_url || metadata.picture || ''));
  setUserEmail(profile.email || email);
  setUserBio(profile.bio || '');
  setJoinDate(profile.created_at || user.created_at || '');
  setLoginCount(profile.login_count || 0);
  setLastVisitedArticle(profile.last_visited_article || null);

  await supabaseService.upsertCommunityMember({
    user_id: user.id,
    display_name: profile.name || email,
    picture_url: profile.picture || '',
    bio: profile.bio || '',
    last_seen_at: new Date().toISOString(),
    joined_at: profile.created_at,
  });
  if (expectedRevision !== revision) return;
  updateLegacyHeader({
    name: profile.name || email,
    email: profile.email || email,
    picture: profile.picture || '',
    bio: profile.bio || '',
  });
}

async function acceptSession(session: Session | null, countLogin = false): Promise<void> {
  const currentRevision = ++revision;
  if (!session?.user) {
    clearUser();
    return;
  }

  try {
    // getSession يقرأ التخزين المحلي؛ getUser يتحقق من الرمز لدى Supabase قبل إظهار حالة الدخول.
    const { data, error } = await supabase.auth.getUser(session.access_token);
    if (currentRevision !== revision) return;
    if (error || !data.user || !data.user.email_confirmed_at) {
      clearUser();
      return;
    }
    const shouldCountLogin = countLogin || pendingLoginUserId === data.user.id;
    if (shouldCountLogin) pendingLoginUserId = '';
    setUserFromAuth(data.user);
    try {
      await hydrateProfile(data.user, shouldCountLogin, currentRevision);
    } catch (error) {
      console.error('تعذر تحميل بيانات الحساب من الخادم:', error);
    }
  } catch (error) {
    if (currentRevision === revision) clearUser();
    console.error('تعذر التحقق من جلسة Supabase:', error);
  }
}

async function initialize(): Promise<void> {
  if (initialized) return;
  initialized = true;
  clearUser();

  supabase.auth.onAuthStateChange((event, session) => {
    const shouldCount = event === 'SIGNED_IN' && !!session?.user;
    if (shouldCount && session?.user) pendingLoginUserId = session.user.id;
    if (event === 'SIGNED_OUT') pendingLoginUserId = '';
    const hasPendingLogin = !!session?.user && pendingLoginUserId === session.user.id;
    // نفّذ استدعاءات Auth API بعد انتهاء callback لتجنب حبس قفل جلسة Supabase.
    window.setTimeout(() => { void acceptSession(session, shouldCount || hasPendingLogin); }, 0);
  });

  const { data, error } = await supabase.auth.getSession();
  if (error) { clearUser(); throw error; }
  const hasPendingSignIn = !!data.session?.user && data.session.user.id === pendingLoginUserId;
  await acceptSession(data.session, hasPendingSignIn);
}

async function logout(): Promise<void> {
  const logoutRevision = ++revision;
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    if (logoutRevision === revision) {
      const { data } = await supabase.auth.getSession();
      const hasPendingSignIn = !!data.session?.user && data.session.user.id === pendingLoginUserId;
  await acceptSession(data.session, hasPendingSignIn);
    }
    throw error;
  }
  clearUser();
}

async function updateProfile(name: string, picture: string, bio: string): Promise<void> {
  const id = userId();
  if (!id) throw new Error('انتهت جلسة تسجيل الدخول');
  const normalizedName = Array.from(name.replace(/\s+/g, ' ').trim()).slice(0, 32).join('');
  const normalizedBio = Array.from(bio.trim()).slice(0, 280).join('');
  if (!normalizedName) throw new Error('الاسم مطلوب');
  const normalizedPicture = picture ? safeHeaderPicture(picture) : '';
  if (picture && (!normalizedPicture || normalizedPicture.length > 2048)) throw new Error('رابط الصورة غير صالح');
  const profile = await supabaseService.updateProfile(id, { name: normalizedName, picture: normalizedPicture, bio: normalizedBio });
  if (!isLoggedIn() || userId() !== id) throw new Error('انتهت جلسة تسجيل الدخول');
  await supabaseService.upsertCommunityMember({
    user_id: id,
    display_name: profile.name,
    picture_url: profile.picture,
    bio: profile.bio,
    last_seen_at: new Date().toISOString(),
    joined_at: profile.created_at,
  });
  if (!isLoggedIn() || userId() !== id) throw new Error('انتهت جلسة تسجيل الدخول');
  setUserName(profile.name);
  setUserPicture(profile.picture);
  setUserBio(profile.bio);
  setJoinDate(profile.created_at);
  updateLegacyHeader({ name: profile.name, email: profile.email, picture: profile.picture, bio: profile.bio });
}

function openSheet(view: SheetView = 'dashboard'): void {
  setSheetView(view);
  setIsSheetOpen(true);
}

function closeSheet(): void {
  setIsSheetOpen(false);
}

export const authStore = {
  isLoggedIn,
  userId,
  userName,
  userEmail,
  userPicture,
  userBio,
  joinDate,
  loginCount,
  lastVisitedArticle,
  sheetView,
  isSheetOpen,
  initialize,
  logout,
  updateProfile,
  openSheet,
  closeSheet,
  setSheetView,
};
