import { createSignal, onMount } from 'solid-js';
import { communityService } from '@/services/community.service';
import { authStore } from '@/stores/auth.store';
import { toastService } from '@/services/toast.service';
import type { CommunityMember } from '@/types';

export function MembersPage() {
  const [membersList, setMembersList] = createSignal<CommunityMember[]>([]);
  const [loading, setLoading] = createSignal(true);

  onMount(async () => {
    try {
      setMembersList(await communityService.getMembers());
    } catch (error) {
      console.error('Failed to load community members:', error);
      toastService.show('تعذر تحميل الأعضاء. تحقق من الاتصال وحاول مجددًا.');
    } finally {
      setLoading(false);
    }
  });

  const handleViewProfile = (userId: string) => {
    sessionStorage.setItem('modweeb:view-profile-user-id', userId);
    authStore.openSheet('profile');
  };

  const truncateBio = (bio: string, maxLength = 40) => {
    if (!bio) return 'لا يوجد وصف';
    return bio.length > maxLength ? bio.slice(0, maxLength) + '...' : bio;
  };

  return (
    <div style="padding:4px 0;">
      {loading() ? (
        <div role="status" style="text-align:center;padding:20px 0;color:var(--bodyCa);font-size:.8rem">جارٍ تحميل الأعضاء…</div>
      ) : membersList().length === 0 ? (
        <div style="text-align:center;padding:20px 0;color:var(--bodyCa);font-size:.8rem">لا يوجد أعضاء بعد</div>
      ) : (
        <>
          <div style="font-size:.7rem;color:var(--bodyCa);margin-bottom:8px;text-align:center">{membersList().length} عضو</div>
          {membersList().map((member) => {
            const pic = member.picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=0D8ABC&color=fff`;
            const statusClass = member.online ? 'online' : 'offline';
            const statusText = member.online ? 'نشط مؤخرًا' : 'غير نشط الآن';
            return (
              <button class="memberItem" type="button" onClick={() => handleViewProfile(member.userId)}>
                <span class="avatar"><img src={pic} alt="" loading="lazy" referrerpolicy="no-referrer" /></span>
                <span class="info">
                  <span class="name">{member.name}</span>
                  <span class={`status ${statusClass}`}>{statusText} • {truncateBio(member.bio)}</span>
                </span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
