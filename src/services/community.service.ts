import type { CommunityMember, ChatMessage } from '@/types';
import { supabaseService } from './supabase.service';

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

function mapMember(record: Awaited<ReturnType<typeof supabaseService.getCommunityMembers>>[number]): CommunityMember {
  const lastSeenMs = new Date(record.last_seen_at).getTime();
  return {
    userId: record.user_id,
    name: record.display_name,
    picture: record.picture_url,
    bio: record.bio,
    joinDate: record.joined_at,
    lastSeen: record.last_seen_at,
    online: Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs < ONLINE_WINDOW_MS,
  };
}

export const communityService = {
  async getMembers(): Promise<CommunityMember[]> {
    const members = await supabaseService.getCommunityMembers();
    return members.map(mapMember);
  },

  async getMemberById(userId: string): Promise<CommunityMember | null> {
    const member = await supabaseService.getCommunityMember(userId);
    return member ? mapMember(member) : null;
  },

  async getMessages(): Promise<ChatMessage[]> {
    const messages = await supabaseService.getCommunityMessages();
    return messages.map((message) => ({
      id: message.id,
      senderId: message.sender_id,
      senderName: message.sender?.display_name || 'عضو',
      text: message.text,
      time: message.created_at,
    }));
  },

  async sendMessage(text: string): Promise<void> {
    const normalized = text.trim();
    if (!normalized || normalized.length > 2000) throw new Error('يجب أن تكون الرسالة بين حرف واحد و2000 حرف');
    await supabaseService.sendCommunityMessage(normalized);
  },
};
