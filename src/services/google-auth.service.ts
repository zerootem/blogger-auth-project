import { supabase } from '@/services/supabase.service';

function currentReturnUrl(): string {
  const url = new URL(window.location.href);
  url.hash = '';
  return url.toString();
}

export const googleAuthService = {
  async loginWithGoogle(): Promise<void> {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: currentReturnUrl(),
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
  },

  async loginWithEmail(email: string): Promise<void> {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: currentReturnUrl(),
        shouldCreateUser: true,
      },
    });
    if (error) throw error;
  },
};
