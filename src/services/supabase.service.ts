import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/config/supabase';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export interface MemberProfile {
  user_id: string;
  email: string;
  name: string;
  picture: string;
  bio: string;
  login_count: number;
  session_start: string | null;
  last_visited_article: { title: string; url: string } | null;
  created_at: string;
  updated_at: string;
}

export interface CommunityMemberRecord {
  user_id: string;
  display_name: string;
  picture_url: string;
  bio: string;
  joined_at: string;
  last_seen_at: string;
}

export interface CommunityMessageRecord {
  id: string;
  sender_id: string;
  text: string;
  created_at: string;
  sender?: { display_name: string } | null;
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export const supabaseService = {
  async getProfile(userId: string): Promise<MemberProfile | null> {
    const { data, error } = await supabase
      .from('member_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    throwIfError(error);
    return data as MemberProfile | null;
  },

  async createProfile(profile: Pick<MemberProfile, 'user_id' | 'email' | 'name' | 'picture'>): Promise<MemberProfile> {
    const { data, error } = await supabase
      .from('member_profiles')
      .insert({ ...profile, bio: '' })
      .select('*')
      .single();
    throwIfError(error);
    return data as MemberProfile;
  },

  async updateProfile(userId: string, updates: { name?: string; picture?: string; bio?: string }): Promise<MemberProfile> {
    const { data, error } = await supabase
      .from('member_profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .select('*')
      .single();
    throwIfError(error);
    return data as MemberProfile;
  },

  async recordLogin(): Promise<void> {
    const { error } = await supabase.rpc('record_my_login');
    throwIfError(error);
  },

  async getLoginEvents(since: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('member_login_events')
      .select('logged_at')
      .gte('logged_at', since)
      .order('logged_at', { ascending: true });
    throwIfError(error);
    return (data || []).map((event: { logged_at: string }) => event.logged_at);
  },

  async setSessionStart(userId: string, startedAt: string): Promise<void> {
    const { error } = await supabase
      .from('member_profiles')
      .update({ session_start: startedAt })
      .eq('user_id', userId);
    throwIfError(error);
  },

  async setLastVisitedArticle(userId: string, article: { title: string; url: string }): Promise<void> {
    const { error } = await supabase
      .from('member_profiles')
      .update({ last_visited_article: article, updated_at: new Date().toISOString() })
      .eq('user_id', userId);
    throwIfError(error);
  },

  async upsertCommunityMember(member: Omit<CommunityMemberRecord, 'joined_at'> & { joined_at?: string }): Promise<void> {
    const { error: insertError } = await supabase.from('community_members').insert(member);
    if (!insertError) return;
    if (insertError.code !== '23505') throw new Error(insertError.message);

    const { error: updateError } = await supabase
      .from('community_members')
      .update({
        display_name: member.display_name,
        picture_url: member.picture_url,
        bio: member.bio,
        last_seen_at: member.last_seen_at,
      })
      .eq('user_id', member.user_id);
    throwIfError(updateError);
  },

  async touchCommunityPresence(userId: string): Promise<void> {
    const { error } = await supabase
      .from('community_members')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('user_id', userId);
    throwIfError(error);
  },

  async getCommunityMembers(): Promise<CommunityMemberRecord[]> {
    const { data, error } = await supabase
      .from('community_members')
      .select('user_id, display_name, picture_url, bio, joined_at, last_seen_at')
      .order('last_seen_at', { ascending: false });
    throwIfError(error);
    return (data || []) as CommunityMemberRecord[];
  },

  async getCommunityMember(userId: string): Promise<CommunityMemberRecord | null> {
    const { data, error } = await supabase
      .from('community_members')
      .select('user_id, display_name, picture_url, bio, joined_at, last_seen_at')
      .eq('user_id', userId)
      .maybeSingle();
    throwIfError(error);
    return data as CommunityMemberRecord | null;
  },

  async getCommunityMessages(): Promise<CommunityMessageRecord[]> {
    const { data, error } = await supabase
      .from('community_messages')
      .select('id, sender_id, text, created_at, sender:community_members(display_name)')
      .order('created_at', { ascending: true })
      .limit(100);
    throwIfError(error);
    return (data || []) as unknown as CommunityMessageRecord[];
  },

  async sendCommunityMessage(text: string): Promise<void> {
    const { data: userResult, error: userError } = await supabase.auth.getUser();
    throwIfError(userError);
    if (!userResult.user) throw new Error('يجب تسجيل الدخول لإرسال رسالة');
    const { error } = await supabase.from('community_messages').insert({
      sender_id: userResult.user.id,
      text: text.trim(),
    });
    throwIfError(error);
  },
};
