import { createSignal, createEffect } from 'solid-js';
import { authStore } from '@/stores/auth.store';
import { toastService } from '@/services/toast.service';

export function DashboardPage() {
  const [showSettings, setShowSettings] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  let nameInput: HTMLInputElement | undefined;
  let picUrlInput: HTMLInputElement | undefined;
  let bioInput: HTMLTextAreaElement | undefined;

  createEffect(() => {
    if (!authStore.isSheetOpen()) setShowSettings(false);
  });

  const handleEditSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    const name = nameInput?.value.trim() || authStore.userName();
    const bio = bioInput?.value.trim() || '';
    const rawPicture = picUrlInput?.value.trim();
    let picture = authStore.userPicture();

    if (rawPicture) {
      try {
        const parsed = new URL(rawPicture);
        if (parsed.protocol !== 'https:') throw new Error('HTTPS is required');
        picture = parsed.toString();
      } catch {
        toastService.show('رابط الصورة يجب أن يكون صالحًا ويبدأ بـ HTTPS');
        return;
      }
    }

    setSaving(true);
    try {
      await authStore.updateProfile(name, picture, bio);
      toastService.show('تم حفظ التعديلات على الحساب');
      setShowSettings(false);
    } catch (error) {
      console.error('Profile update failed:', error);
      toastService.show('تعذر حفظ الملف الشخصي. حاول مجددًا.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style="display:flex; flex-direction:column; min-height:100%;">
      <div style="flex:1;">
        <p style="font-size:0.9rem;font-weight:500;margin-bottom:10px;color:var(--headC)">ملفك الشخصي المرتبط بحساب موثّق.</p>
        <div class="acctCard">
          <div class="acctUser">
            <div class="acctAvatar" style="border-radius:8px;">
              <img src={authStore.userPicture() || `https://ui-avatars.com/api/?name=${encodeURIComponent(authStore.userName())}&background=0D8ABC&color=fff`} alt={authStore.userName()} referrerpolicy="no-referrer" />
            </div>
            <div class="acctInfo">
              <div class="acctName">{authStore.userName()}</div>
              <div class="acctEmail">{authStore.userEmail()}</div>
              {authStore.userBio() && <div style="font-size:0.7rem;color:var(--bodyCa);margin-top:4px;">{authStore.userBio()}</div>}
              <div class="acctMeta">انضم: {authStore.joinDate() ? new Date(authStore.joinDate()).toLocaleDateString('ar-EG', { day: '2-digit', month: 'short', year: 'numeric' }) : 'غير محدد'}</div>
            </div>
            <button class="settingsTrigger" onClick={() => setShowSettings(!showSettings())} title="إعدادات الملف الشخصي" aria-expanded={showSettings()}>
              <svg class="line" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"/>
                <path d="M2 12.8799V11.1199C2 10.0799 2.85 9.21994 3.9 9.21994C5.71 9.21994 6.45 7.93994 5.54 6.36994C5.02 5.46994 5.33 4.29994 6.24 3.77994L7.97 2.78994C8.76 2.31994 9.78 2.59994 10.25 3.38994L10.36 3.57994C11.26 5.14994 12.74 5.14994 13.65 3.57994L13.76 3.38994C14.23 2.59994 15.25 2.31994 16.04 2.78994L17.77 3.77994C18.68 4.29994 18.99 5.46994 18.47 6.36994C17.56 7.93994 18.3 9.21994 20.11 9.21994C21.15 9.21994 22.01 10.0699 22.01 11.1199V12.8799C22.01 13.9199 21.16 14.7799 20.11 14.7799C18.3 14.7799 17.56 16.0599 18.47 17.6299C18.99 18.5399 18.68 19.6999 17.77 20.2199L16.04 21.2099C15.25 21.6799 14.23 21.3999 13.76 20.6099L13.65 20.4199C12.75 18.8499 11.27 18.8499 10.36 20.4199L10.25 20.6099C9.78 21.3999 8.76 21.6799 7.97 21.2099L6.24 20.2199C5.33 20.5299 5.02 20.0799 5.54 17.6299C6.45 16.0599 5.71 14.7799 3.9 14.7799C2 13.9199 2 12.8799Z"/>
              </svg>
            </button>
          </div>
          <div class="acctSessions">
            <label>الجلسة</label>
            <div style="font-size:.7rem;color:var(--bodyCa)">تدار الجلسة عبر Supabase Auth. لا تُعرض معلومات IP أو سجلات محلية غير موثقة.</div>
          </div>
          <div class="editPanel" style={{ display: showSettings() ? 'block' : 'none' }}>
            <form onSubmit={handleEditSubmit}>
              <label for="editName">الاسم:</label>
              <input type="text" id="editName" name="name" autocomplete="name" ref={nameInput} class="input" value={authStore.userName()} maxlength="32" required />
              <label for="editBio">النبذة:</label>
              <textarea id="editBio" name="bio" autocomplete="off" ref={bioInput} class="input" style="height:60px;resize:vertical;" maxlength="280" placeholder="أضف نبذة قصيرة عنك">{authStore.userBio()}</textarea>
              <label for="editPicUrl">رابط صورة آمن (HTTPS):</label>
              <input type="url" id="editPicUrl" name="pictureUrl" autocomplete="url" ref={picUrlInput} class="input" placeholder="https://example.com/avatar.jpg" />
              <button type="submit" class="button primary w-full mt-2" disabled={saving()}>{saving() ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
