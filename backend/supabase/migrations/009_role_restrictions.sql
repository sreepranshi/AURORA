-- 009_role_restrictions.sql
-- RLS policies for organisations, organisation relationships, and report dispatches,
-- plus database triggers enforcing Admin-role lock, self-escalation prevention,
-- and activity log immutability.

ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_threats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organisation_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_dispatches ENABLE ROW LEVEL SECURITY;

-- ORGANISATIONS (All active roles can read; Admin & Analyst can create/edit)
DROP POLICY IF EXISTS organisations_select_active ON public.organisations;
CREATE POLICY organisations_select_active
  ON public.organisations
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS organisations_insert_editor ON public.organisations;
CREATE POLICY organisations_insert_editor
  ON public.organisations
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS organisations_update_editor ON public.organisations;
CREATE POLICY organisations_update_editor
  ON public.organisations
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'))
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- ORGANISATION_THREATS (All active roles can read; Admin & Analyst can link)
DROP POLICY IF EXISTS org_threats_select_active ON public.organisation_threats;
CREATE POLICY org_threats_select_active
  ON public.organisation_threats
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS org_threats_insert_editor ON public.organisation_threats;
CREATE POLICY org_threats_insert_editor
  ON public.organisation_threats
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- ORGANISATION_INCIDENTS (All active roles can read; Admin & Analyst can link)
DROP POLICY IF EXISTS org_incidents_select_active ON public.organisation_incidents;
CREATE POLICY org_incidents_select_active
  ON public.organisation_incidents
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS org_incidents_insert_editor ON public.organisation_incidents;
CREATE POLICY org_incidents_insert_editor
  ON public.organisation_incidents
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- REPORT_DISPATCHES (Admin & Analyst can view and record dispatches; Viewer cannot email)
DROP POLICY IF EXISTS report_dispatches_select_privileged ON public.report_dispatches;
CREATE POLICY report_dispatches_select_privileged
  ON public.report_dispatches
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS report_dispatches_insert_privileged ON public.report_dispatches;
CREATE POLICY report_dispatches_insert_privileged
  ON public.report_dispatches
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_user_role() IN ('Admin', 'Analyst'));

-- Enforce Admin-role lock & prevent non-Admin self-escalation at the DB trigger level
CREATE OR REPLACE FUNCTION public.enforce_profile_role_restrictions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_uid UUID := auth.uid();
  v_caller_role TEXT;
BEGIN
  -- Lock existing Admin roles from being changed by anyone (including another Admin)
  IF OLD.role = 'Admin' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Admin role cannot be modified by another Admin.';
  END IF;

  -- When invoked via authenticated client JWT, enforce strict field-level guards
  IF v_caller_uid IS NOT NULL THEN
    SELECT role INTO v_caller_role
    FROM public.profiles
    WHERE id = v_caller_uid AND status = 'Active';

    IF v_caller_role IS NULL THEN
      RAISE EXCEPTION 'Inactive or unknown user cannot update profiles.';
    END IF;

    IF v_caller_role <> 'Admin' THEN
      -- Non-Admin users may only update their own display name/email, never role/status/user_code
      IF v_caller_uid <> OLD.id THEN
        RAISE EXCEPTION 'Only Admins can update other user profiles.';
      END IF;
      IF NEW.role IS DISTINCT FROM OLD.role
         OR NEW.status IS DISTINCT FROM OLD.status
         OR NEW.user_code IS DISTINCT FROM OLD.user_code THEN
        RAISE EXCEPTION 'Insufficient privileges to modify role, status, or user ID.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_role_restrictions ON public.profiles;
CREATE TRIGGER trg_enforce_profile_role_restrictions
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_role_restrictions();

-- Enforce immutability of activity_logs even against direct SQL updates/deletes
CREATE OR REPLACE FUNCTION public.prevent_activity_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Activity logs are immutable and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_logs_immutable ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_immutable
  BEFORE UPDATE OR DELETE ON public.activity_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_activity_log_mutation();
