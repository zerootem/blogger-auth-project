import { render } from 'solid-js/web';
import { App } from './App';
import { authStore } from '@/stores/auth.store';
import { supabaseService } from '@/services/supabase.service';
import { toastService } from '@/services/toast.service';
import '@/styles/auth.css';

(window as any).openAccountSheet = () => authStore.openSheet('dashboard');
(window as any).closeAccountSheet = () => authStore.closeSheet();
(window as any).openCommunityMembers = () => authStore.openSheet('members');
(window as any).openStatsPage = () => authStore.openSheet('stats');
(window as any).openProductsPage = () => authStore.openSheet('products');
(window as any).handleLogout = async () => {
  try {
    await authStore.logout();
    toastService.show('تم تسجيل الخروج بنجاح');
  } catch (error) {
    console.error('Sign out failed:', error);
    toastService.show('تعذر تسجيل الخروج. حاول مجددًا.');
  }
};

async function trackArticleVisit(): Promise<void> {
  if (!authStore.isLoggedIn() || !authStore.userId()) return;
  const titleElement = document.querySelector('h1.post-title, h1.entry-title, h3.post-title a');
  const title = titleElement?.textContent?.trim() || document.title.split('|')[0].trim();
  const url = window.location.href;
  if (!title || !(window.location.pathname.includes('/p/') || window.location.pathname.includes('.html'))) return;
  try {
    await supabaseService.setLastVisitedArticle(authStore.userId(), { title, url });
  } catch (error) {
    console.warn('تعذر حفظ آخر مقال على الحساب:', error);
  }
}

let presenceTimer: number | undefined;

function touchCommunityPresence(): void {
  if (document.visibilityState !== 'visible' || !authStore.isLoggedIn() || !authStore.userId()) return;
  void supabaseService.touchCommunityPresence(authStore.userId()).catch((error) => {
    console.warn('تعذر تحديث حالة النشاط:', error);
  });
}

function startPresenceTracking(): void {
  touchCommunityPresence();
  if (presenceTimer !== undefined) window.clearInterval(presenceTimer);
  presenceTimer = window.setInterval(touchCommunityPresence, 60_000);
  document.addEventListener('visibilitychange', touchCommunityPresence);
}

async function initToastSystem(): Promise<void> {
  if (!document.getElementById('vue-toast-root')) {
    const container = document.createElement('div');
    container.id = 'vue-toast-root';
    document.body.appendChild(container);
  }
  if (!(window as any).toast) await import('./toast-main');
}

async function initApp(): Promise<void> {
  const root = document.getElementById('modpro-auth-root');
  if (root) render(() => <App />, root);

  try {
    await authStore.initialize();
  } catch (error) {
    console.error('Supabase Auth initialization failed:', error);
    toastService.show('تعذر استعادة جلسة الدخول. تحقق من الاتصال.');
  }

  startPresenceTracking();
  await trackArticleVisit();
  await initToastSystem();
  if (typeof (window as any).updateAccountUI === 'function') (window as any).updateAccountUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { void initApp(); }, { once: true });
} else {
  void initApp();
}
