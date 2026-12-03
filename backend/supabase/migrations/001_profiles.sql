-- 001_profiles.sql
-- Core user profiles (linked 1:1 with auth.users), user workspace settings,
-- helper functions, and login identifier resolution.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper function to compute 2-letter initials from a display name
CREATE OR REPLACE FUNCTION public.compute_initials(p_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_trimmed TEXT := btrim(COALESCE(p_name, ''));
  v_parts TEXT[];
BEGIN
  IF v_trimmed = '' THEN
    RETURN 'AU';
  END IF;
  v_parts := regexp_split_to_array(v_trimmed, '\s+');
  IF array_length(v_parts, 1) >= 2 THEN
    RETURN upper(substr(v_parts[1], 1, 1) || substr(v_parts[array_length(v_parts, 1)], 1, 1));
  END IF;
  RETURN upper(substr(v_trimmed, 1, 2));
END;
$$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Sequence for generating sequential user codes when not explicitly provided
CREATE SEQUENCE IF NOT EXISTS public.user_code_seq START WITH 30;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) > 0),
  initials TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL CHECK (position('@' IN email) > 1),
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Analyst', 'Viewer')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Deactivated')),
  status_detail TEXT NOT NULL DEFAULT 'Active · MFA Enforced',
  department TEXT NOT NULL DEFAULT 'Threat Operations',
  last_login TIMESTAMPTZ,
  last_login_label TEXT NOT NULL DEFAULT 'Pending first login',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_user_code ON public.profiles(user_code);

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  hardware_mfa BOOLEAN NOT NULL DEFAULT true,
  session_timeout TEXT NOT NULL DEFAULT '30 minutes'
    CHECK (session_timeout IN ('15 minutes', '30 minutes', '60 minutes', '4 hours')),
  critical_alerts BOOLEAN NOT NULL DEFAULT true,
  timestamp_standard TEXT NOT NULL DEFAULT 'UTC (ISO 8601)'
    CHECK (timestamp_standard IN ('UTC (ISO 8601)', 'Local Operator Time', 'RFC 2822')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keep initials & status_detail synchronized automatically
CREATE OR REPLACE FUNCTION public.sync_profile_derived_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.user_code IS NULL OR btrim(NEW.user_code) = '' THEN
    NEW.user_code := format(
      'USR-%s-%s',
      CASE NEW.role
        WHEN 'Admin' THEN 'ADM'
        WHEN 'Analyst' THEN 'ANL'
        ELSE 'VWR'
      END,
      lpad(nextval('public.user_code_seq')::TEXT, 3, '0')
    );
  END IF;

  NEW.name := btrim(NEW.name);
  NEW.email := lower(btrim(NEW.email));
  NEW.initials := public.compute_initials(NEW.name);

  IF NEW.status = 'Deactivated' THEN
    NEW.status_detail := 'Deactivated · Access Revoked';
  ELSIF NEW.status = 'Active' AND (NEW.status_detail IS NULL OR NEW.status_detail LIKE 'Deactivated%') THEN
    NEW.status_detail := CASE NEW.role
      WHEN 'Viewer' THEN 'Active · SSO Verified'
      ELSE 'Active · MFA Enforced'
    END;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_sync ON public.profiles;
CREATE TRIGGER trg_profiles_sync
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_derived_fields();

DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Ensure every profile gets a default user_settings row
CREATE OR REPLACE FUNCTION public.create_default_user_settings()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_default_settings ON public.profiles;
CREATE TRIGGER trg_profiles_default_settings
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_default_user_settings();

-- Resolve User ID (e.g., USR-ADM-014) or email to the auth email prior to signInWithPassword.
-- Only exposes email lookup for login; never exposes deactivated accounts as valid login targets.
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT)
RETURNS TABLE (
  email TEXT,
  user_code TEXT,
  role TEXT,
  status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := lower(btrim(COALESCE(p_identifier, '')));
BEGIN
  IF v_clean = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.email, p.user_code, p.role, p.status
  FROM public.profiles p
  WHERE lower(p.user_code) = v_clean
     OR lower(p.email) = v_clean
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT) TO anon, authenticated;

-- Record successful sign-in timestamp on the authenticated user's profile
CREATE OR REPLACE FUNCTION public.record_user_login()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_profile public.profiles;
BEGIN
  UPDATE public.profiles
  SET last_login = v_now,
      last_login_label = to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"')
  WHERE id = auth.uid()
    AND status = 'Active'
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_login() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_user_login() TO authenticated;
