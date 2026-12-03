-- 006_rls_policies.sql
-- Base Row Level Security (RLS) helper functions and SELECT/INSERT/UPDATE policies
-- for profiles, user_settings, threats, incidents, relationships, activity_logs, and notifications.

-- Returns TRUE only if the authenticated user exists in profiles and is Active.
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.status = 'Active'
  );
$$;

-- Returns the authoritative role of the current user iff their account is Active.
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.status = 'Active'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- Enable RLS on all core tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.record_timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_notifications ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    (auth.uid() = id AND status = 'Active')
    OR public.current_user_role() = 'Admin'
  );

DROP POLICY IF EXISTS profiles_insert_deny_client ON public.profiles;
CREATE POLICY profiles_insert_deny_client
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
CREATE POLICY profiles_update_self_or_admin
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    (auth.uid() = id AND public.is_active_user())
    OR public.current_user_role() = 'Admin'
  )
  WITH CHECK (
    (auth.uid() = id AND public.is_active_user())
    OR public.current_user_role() = 'Admin'
  );

-- USER SETTINGS
DROP POLICY IF EXISTS user_settings_select_own ON public.user_settings;
CREATE POLICY user_settings_select_own
  ON public.user_settings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS user_settings_insert_own ON public.user_settings;
CREATE POLICY user_settings_insert_own
  ON public.user_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS user_settings_update_own ON public.user_settings;
CREATE POLICY user_settings_update_own
  ON public.user_settings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.is_active_user())
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

-- THREATS (All active roles can read; Admin & Analyst can insert/update)
DROP POLICY IF EXISTS threats_select_active ON public.threats;
CREATE POLICY threats_select_active
  ON public.threats
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS threats_insert_editor ON public.threats;
CREATE POLICY threats_insert_editor
  ON public.threats
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS threats_update_editor ON public.threats;
CREATE POLICY threats_update_editor
  ON public.threats
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'))
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- INCIDENTS (All active roles can read; Admin & Analyst can insert/update)
DROP POLICY IF EXISTS incidents_select_active ON public.incidents;
CREATE POLICY incidents_select_active
  ON public.incidents
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS incidents_insert_editor ON public.incidents;
CREATE POLICY incidents_insert_editor
  ON public.incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS incidents_update_editor ON public.incidents;
CREATE POLICY incidents_update_editor
  ON public.incidents
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'))
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- THREAT_INCIDENTS
DROP POLICY IF EXISTS threat_incidents_select_active ON public.threat_incidents;
CREATE POLICY threat_incidents_select_active
  ON public.threat_incidents
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS threat_incidents_insert_editor ON public.threat_incidents;
CREATE POLICY threat_incidents_insert_editor
  ON public.threat_incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS threat_incidents_update_editor ON public.threat_incidents;
CREATE POLICY threat_incidents_update_editor
  ON public.threat_incidents
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'))
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- THREAT_RELATIONS
DROP POLICY IF EXISTS threat_relations_select_active ON public.threat_relations;
CREATE POLICY threat_relations_select_active
  ON public.threat_relations
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS threat_relations_insert_editor ON public.threat_relations;
CREATE POLICY threat_relations_insert_editor
  ON public.threat_relations
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- INCIDENT_RELATIONS
DROP POLICY IF EXISTS incident_relations_select_active ON public.incident_relations;
CREATE POLICY incident_relations_select_active
  ON public.incident_relations
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS incident_relations_insert_editor ON public.incident_relations;
CREATE POLICY incident_relations_insert_editor
  ON public.incident_relations
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- RECORD_TIMELINES
DROP POLICY IF EXISTS record_timelines_select_active ON public.record_timelines;
CREATE POLICY record_timelines_select_active
  ON public.record_timelines
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS record_timelines_insert_editor ON public.record_timelines;
CREATE POLICY record_timelines_insert_editor
  ON public.record_timelines
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- ACTIVITY_LOGS (Admin & Analyst can read; Viewer cannot; immutable against UPDATE/DELETE)
DROP POLICY IF EXISTS activity_logs_select_privileged ON public.activity_logs;
CREATE POLICY activity_logs_select_privileged
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS activity_logs_insert_active ON public.activity_logs;
CREATE POLICY activity_logs_insert_active
  ON public.activity_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND (actor_profile_id IS NULL OR actor_profile_id = auth.uid())
  );

DROP POLICY IF EXISTS activity_logs_update_deny ON public.activity_logs;
CREATE POLICY activity_logs_update_deny
  ON public.activity_logs
  FOR UPDATE
  TO authenticated
  USING (false);

-- SECURITY_NOTIFICATIONS
DROP POLICY IF EXISTS security_notifications_select_active ON public.security_notifications;
CREATE POLICY security_notifications_select_active
  ON public.security_notifications
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS security_notifications_insert_editor ON public.security_notifications;
CREATE POLICY security_notifications_insert_editor
  ON public.security_notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));
