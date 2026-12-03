-- 010_delete_policies.sql
-- Authoritative Deletion Permission Matrix enforced via PostgreSQL RLS & triggers:
--   - Admin and Analyst can delete threats and incidents (and unlink org relationships).
--   - ONLY Admin can delete organisations.
--   - Viewer cannot delete anything.
--   - Profiles, user_settings, activity_logs, report_dispatches, and notifications
--     cannot be deleted by client queries.

-- THREATS: Admin & Analyst
DROP POLICY IF EXISTS threats_delete_admin_analyst ON public.threats;
CREATE POLICY threats_delete_admin_analyst
  ON public.threats
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

-- INCIDENTS: Admin & Analyst
DROP POLICY IF EXISTS incidents_delete_admin_analyst ON public.incidents;
CREATE POLICY incidents_delete_admin_analyst
  ON public.incidents
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

-- THREAT / INCIDENT RELATIONSHIPS & TIMELINES: Admin & Analyst
DROP POLICY IF EXISTS threat_incidents_delete_admin_analyst ON public.threat_incidents;
CREATE POLICY threat_incidents_delete_admin_analyst
  ON public.threat_incidents
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS threat_relations_delete_admin_analyst ON public.threat_relations;
CREATE POLICY threat_relations_delete_admin_analyst
  ON public.threat_relations
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS incident_relations_delete_admin_analyst ON public.incident_relations;
CREATE POLICY incident_relations_delete_admin_analyst
  ON public.incident_relations
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS record_timelines_delete_admin_analyst ON public.record_timelines;
CREATE POLICY record_timelines_delete_admin_analyst
  ON public.record_timelines
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

-- ORGANISATIONS: ONLY Admin can delete organisations
DROP POLICY IF EXISTS organisations_delete_admin_only ON public.organisations;
CREATE POLICY organisations_delete_admin_only
  ON public.organisations
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() = 'Admin');

-- ORGANISATION LINK JUNCTION TABLES (unlinking threats/incidents is an edit operation: Admin & Analyst)
DROP POLICY IF EXISTS org_threats_delete_admin_analyst ON public.organisation_threats;
CREATE POLICY org_threats_delete_admin_analyst
  ON public.organisation_threats
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

DROP POLICY IF EXISTS org_incidents_delete_admin_analyst ON public.organisation_incidents;
CREATE POLICY org_incidents_delete_admin_analyst
  ON public.organisation_incidents
  FOR DELETE
  TO authenticated
  USING (public.current_user_role() IN ('Admin', 'Analyst'));

-- NON-DELETABLE CLIENT TABLES (Viewer, Analyst, and Admin blocked from direct client deletes)
DROP POLICY IF EXISTS profiles_delete_deny ON public.profiles;
CREATE POLICY profiles_delete_deny
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (false);

DROP POLICY IF EXISTS user_settings_delete_deny ON public.user_settings;
CREATE POLICY user_settings_delete_deny
  ON public.user_settings
  FOR DELETE
  TO authenticated
  USING (false);

DROP POLICY IF EXISTS activity_logs_delete_deny ON public.activity_logs;
CREATE POLICY activity_logs_delete_deny
  ON public.activity_logs
  FOR DELETE
  TO authenticated
  USING (false);

DROP POLICY IF EXISTS report_dispatches_delete_deny ON public.report_dispatches;
CREATE POLICY report_dispatches_delete_deny
  ON public.report_dispatches
  FOR DELETE
  TO authenticated
  USING (false);

DROP POLICY IF EXISTS security_notifications_delete_deny ON public.security_notifications;
CREATE POLICY security_notifications_delete_deny
  ON public.security_notifications
  FOR DELETE
  TO authenticated
  USING (false);

-- Defense-in-depth database trigger enforcing deletion permissions even if invoked
-- from SECURITY DEFINER contexts when auth.uid() is present.
CREATE OR REPLACE FUNCTION public.enforce_deletion_matrix()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RETURN OLD;
  END IF;

  SELECT role INTO v_role
  FROM public.profiles
  WHERE id = v_uid AND status = 'Active';

  IF v_role IS NULL OR v_role = 'Viewer' THEN
    RAISE EXCEPTION 'Deletion denied: role "%" is not permitted to delete % records.', COALESCE(v_role, 'Inactive'), TG_TABLE_NAME;
  END IF;

  IF TG_TABLE_NAME = 'organisations' AND v_role <> 'Admin' THEN
    RAISE EXCEPTION 'Deletion denied: only Admin can delete organisations.';
  END IF;

  IF TG_TABLE_NAME IN ('threats', 'incidents') AND v_role NOT IN ('Admin', 'Analyst') THEN
    RAISE EXCEPTION 'Deletion denied: only Admin or Analyst can delete %.', TG_TABLE_NAME;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_delete_organisations ON public.organisations;
CREATE TRIGGER trg_enforce_delete_organisations
  BEFORE DELETE ON public.organisations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_deletion_matrix();

DROP TRIGGER IF EXISTS trg_enforce_delete_threats ON public.threats;
CREATE TRIGGER trg_enforce_delete_threats
  BEFORE DELETE ON public.threats
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_deletion_matrix();

DROP TRIGGER IF EXISTS trg_enforce_delete_incidents ON public.incidents;
CREATE TRIGGER trg_enforce_delete_incidents
  BEFORE DELETE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_deletion_matrix();
