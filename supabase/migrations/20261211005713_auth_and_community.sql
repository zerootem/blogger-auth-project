-- مصادقة وبيانات مجتمع مع سياسات RLS.
-- تُطبّق هذه الترحيلة بعد إعداد Google provider وروابط العودة في Supabase Auth.

DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated';
  END IF;
  IF to_regclass('public.sessions') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.sessions FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.member_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 32),
  picture text NOT NULL DEFAULT '' CHECK (picture = '' OR (char_length(picture) <= 2048 AND picture ~ '^https://')),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 280),
  login_count integer NOT NULL DEFAULT 0 CHECK (login_count >= 0),
  session_start timestamptz,
  last_visited_article jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 32),
  picture_url text NOT NULL DEFAULT '' CHECK (picture_url = '' OR (char_length(picture_url) <= 2048 AND picture_url ~ '^https://')),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 280),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.community_members(user_id) ON DELETE CASCADE,
  text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_messages_created_at_idx
  ON public.community_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS community_messages_sender_id_idx
  ON public.community_messages (sender_id);

CREATE TABLE IF NOT EXISTS public.member_login_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  logged_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_login_events_user_logged_at_idx
  ON public.member_login_events (user_id, logged_at DESC);

ALTER TABLE public.member_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_login_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.member_profiles, public.community_members,
  public.community_messages, public.member_login_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.member_profiles TO authenticated;
GRANT INSERT (user_id, email, name, picture, bio) ON public.member_profiles TO authenticated;
GRANT UPDATE (name, picture, bio, session_start, last_visited_article, updated_at)
  ON public.member_profiles TO authenticated;
GRANT SELECT ON TABLE public.community_members TO authenticated;
GRANT INSERT (user_id, display_name, picture_url, bio, joined_at, last_seen_at)
  ON public.community_members TO authenticated;
GRANT UPDATE (display_name, picture_url, bio, last_seen_at)
  ON public.community_members TO authenticated;
GRANT SELECT, DELETE ON TABLE public.community_messages TO authenticated;
GRANT INSERT (sender_id, text) ON public.community_messages TO authenticated;
GRANT SELECT ON TABLE public.member_login_events TO authenticated;

DROP POLICY IF EXISTS member_profiles_select_self ON public.member_profiles;
CREATE POLICY member_profiles_select_self ON public.member_profiles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS member_profiles_insert_self ON public.member_profiles;
CREATE POLICY member_profiles_insert_self ON public.member_profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS member_profiles_update_self ON public.member_profiles;
CREATE POLICY member_profiles_update_self ON public.member_profiles
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS community_members_select_authenticated ON public.community_members;
CREATE POLICY community_members_select_authenticated ON public.community_members
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS community_members_insert_self ON public.community_members;
CREATE POLICY community_members_insert_self ON public.community_members
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS community_members_update_self ON public.community_members;
CREATE POLICY community_members_update_self ON public.community_members
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS community_messages_select_authenticated ON public.community_messages;
CREATE POLICY community_messages_select_authenticated ON public.community_messages
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS community_messages_insert_self ON public.community_messages;
CREATE POLICY community_messages_insert_self ON public.community_messages
  FOR INSERT TO authenticated WITH CHECK (sender_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS community_messages_delete_self ON public.community_messages;
CREATE POLICY community_messages_delete_self ON public.community_messages
  FOR DELETE TO authenticated USING (sender_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS member_login_events_select_self ON public.member_login_events;
CREATE POLICY member_login_events_select_self ON public.member_login_events
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.record_my_login()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.member_login_events
    WHERE user_id = current_user_id AND logged_at > now() - interval '1 minute'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.member_login_events (user_id) VALUES (current_user_id);
  UPDATE public.member_profiles
  SET login_count = login_count + 1,
      updated_at = now()
  WHERE user_id = current_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_my_login() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_my_login() TO authenticated;
