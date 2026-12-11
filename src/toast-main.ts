import { createApp, h, defineComponent } from 'vue';
import { Toaster, toast } from 'vue-sonner';
import 'vue-sonner/style.css';
import '@/styles/toast-custom.css';
import { CONFIG } from '@/config';

const CloseIcon = () => h('svg', {
  class: 'line',
  viewBox: '0 0 24 24',
  width: '14',
  height: '14',
  stroke: 'currentColor',
  'stroke-width': '2',
  fill: 'none',
}, [h('path', { d: 'M18 6L6 18M6 6l12 12' })]);

const CustomToast = defineComponent({
  props: {
    title: { type: String, default: 'تحديث متوفر' },
    message: { type: String, default: '' },
    onReload: { type: Function, default: () => {} },
    onClose: { type: Function, default: () => {} },
  },
  setup(props) {
    return () => h('div', { class: 'pwa-toast-wrapper', role: 'status', 'aria-live': 'polite' }, [
      h('div', { class: 'pwa-toast-message' }, [
        h('div', { class: 'pwa-toast-title' }, props.title),
        h('div', { class: 'pwa-toast-desc' }, props.message),
      ]),
      h('div', { class: 'pwa-toast-buttons' }, [
        h('button', {
          class: 'pwa-toast-refresh',
          type: 'button',
          onClick: (e) => { e.stopPropagation(); e.preventDefault(); props.onReload(); },
        }, 'تحديث'),
        h('button', {
          class: 'pwa-toast-close',
          type: 'button',
          'aria-label': 'إغلاق',
          onClick: (e) => { e.stopPropagation(); e.preventDefault(); props.onClose(); },
        }, [CloseIcon()]),
      ]),
    ]);
  },
});

let container = document.getElementById('vue-toast-root');
if (!container) {
  container = document.createElement('div');
  container.id = 'vue-toast-root';
  document.body.appendChild(container);
}

const app = createApp({
  render() {
    return h(Toaster, {
      position: 'bottom-left',
      richColors: true,
      closeButton: false,
      expand: true,
      visibleToasts: 5,
      duration: 8000,
    });
  },
});
app.mount(container);

let notifiedBuildId = '';

function showUpdateToast(buildId = 'manual'): void {
  if (notifiedBuildId === buildId) return;
  notifiedBuildId = buildId;
  toast.custom((t) => h(CustomToast, {
    title: 'تحديث متوفر',
    message: 'نُشرت نسخة جديدة. حدّث الصفحة لتحميلها.',
    onReload: () => {
      const url = new URL(window.location.href);
      url.searchParams.set('_refresh', String(Date.now()));
      window.location.replace(url.toString());
    },
    onClose: () => {
      toast.dismiss(t.id);
    },
  }), {
    duration: Infinity,
    position: 'bottom-left',
  });
}

function showActionToast(message: string, actionLabel: string, actionOnClick: () => void): void {
  toast(message, {
    action: { label: actionLabel, onClick: actionOnClick },
    position: 'bottom-left',
  });
}

(window as any).toast = toast;
(window as any).showUpdateToast = showUpdateToast;
(window as any).showActionToast = showActionToast;

const versionUrl = new URL('assets/version.json', CONFIG.assetsBaseUrl).toString();
const VERSION_CHECK_INTERVAL = 5 * 60 * 1000;
let versionCheckInFlight = false;

async function checkForUpdate(): Promise<void> {
  if (versionCheckInFlight || document.visibilityState === 'hidden') return;
  versionCheckInFlight = true;
  try {
    const response = await fetch(`${versionUrl}?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return;
    const data = await response.json() as { buildId?: string };
    if (data.buildId && data.buildId !== __BUILD_ID__) showUpdateToast(data.buildId);
  } catch (error) {
    console.warn('تعذر التحقق من وجود تحديث:', error);
  } finally {
    versionCheckInFlight = false;
  }
}

void checkForUpdate();
window.setInterval(() => { void checkForUpdate(); }, VERSION_CHECK_INTERVAL);
window.addEventListener('focus', () => { void checkForUpdate(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void checkForUpdate();
});
