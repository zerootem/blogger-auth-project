import { createSignal } from 'solid-js';
import { googleAuthService } from '@/services/google-auth.service';
import { toastService } from '@/services/toast.service';
import { CONFIG } from '@/config';

export function LoginPage() {
  const [email, setEmail] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  const handleEmailLogin = async (event: SubmitEvent) => {
    event.preventDefault();
    const normalizedEmail = email().trim().toLowerCase();
    if (!normalizedEmail) {
      toastService.show('أدخل بريدك الإلكتروني أولاً');
      return;
    }
    setBusy(true);
    try {
      await googleAuthService.loginWithEmail(normalizedEmail);
      toastService.show('أرسلنا رابط تسجيل الدخول إلى بريدك الإلكتروني');
    } catch (error) {
      console.error('Email authentication failed:', error);
      toastService.show('تعذر إرسال الرابط. تحقق من البريد وحاول مجددًا.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      await googleAuthService.loginWithGoogle();
    } catch (error) {
      console.error('Google authentication failed:', error);
      toastService.show('تعذر بدء تسجيل الدخول عبر Google. حاول مجددًا.');
      setBusy(false);
    }
  };

  return (
    <div class="guestCard">
      <div class="gTitle">تسجيل الدخول إلى حسابك</div>
      <div class="gSub">أدخل بريدك لتصلك رسالة تحقق، أو تابع باستخدام Google.</div>
      <form onSubmit={handleEmailLogin}>
        <div class="gField">
          <label for="guestEmail" class="sr-only">البريد الإلكتروني</label>
          <input
            type="email"
            id="guestEmail"
            name="email"
            autocomplete="email"
            required
            value={email()}
            onInput={(event) => setEmail(event.currentTarget.value)}
            placeholder="البريد الإلكتروني"
            disabled={busy()}
          />
        </div>
        <button class="gBtn" type="submit" disabled={busy()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">
            <path d="M5 12h14" />
            <path d="M12 5l7 7-7 7" />
          </svg>
          {busy() ? 'جارٍ الإرسال…' : 'إرسال رابط الدخول'}
        </button>
      </form>
      <div class="gDivider">أو</div>
      <button class="gBtn gBtn-outline" type="button" onClick={handleGoogleLogin} disabled={busy()}>
        <svg aria-hidden="true" viewBox="0 0 24 24" style="width:18px;height:18px">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        متابعة مع Google
      </button>
      <div class="gFooter">ستنشأ لك جلسة موثقة عند إكمال التحقق.</div>
      <div class="gSecured">بواسطة <span>{CONFIG.projectName}</span></div>
    </div>
  );
}
